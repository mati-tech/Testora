import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { Pool } from "pg";
import { readFile } from "node:fs/promises";
import { createHash, randomBytes } from "node:crypto";
import { createApp } from "./app.js";

const connectionString = process.env.TEST_DATABASE_URL;
const integration = describe.skipIf(!connectionString);
const pool = connectionString ? new Pool({ connectionString }) : null;

integration("mock exam PostgreSQL lifecycle", () => {
  const token = randomBytes(32).toString("hex");
  const cookie = "testora_session=" + token;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const app = pool ? createApp({ database: pool }) : null;
  let learnerId = "";
  let examId = "";
  let sectionId = "";
  let questionId = "";
  let attemptId = "";

  beforeAll(async () => {
    if (!pool) throw new Error("TEST_DATABASE_URL is required");
    for (const migration of [
      "001_initial_schema.sql",
      "002_learner_accounts.sql",
      "003_guided_curriculum.sql",
      "004_practice_progress.sql",
      "005_mock_exam_engine.sql",
      "006_feedback_submissions.sql",
      "007_auth_rate_limits.sql",
    ]) {
      const sql = await readFile(new URL("../db/migrations/" + migration, import.meta.url), "utf8");
      await pool.query(sql);
    }

    const learner = await pool.query(
      "INSERT INTO learners (email,display_name) VALUES ($1,'Integration learner') RETURNING id",
      [`exam-integration-${randomBytes(8).toString("hex")}@test.invalid`],
    );
    learnerId = learner.rows[0].id;
    await pool.query(
      "INSERT INTO learner_sessions (learner_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '1 hour')",
      [learnerId, tokenHash],
    );
    const exam = await pool.query(
      "INSERT INTO mock_exams (exam_number,title,format_version,status) VALUES (10,'Integration exam','test-v1','published') RETURNING id",
    );
    examId = exam.rows[0].id;
    const section = await pool.query(
      "INSERT INTO exam_sections (exam_id,skill,position,duration_seconds) VALUES ($1,'reading',1,600) RETURNING id",
      [examId],
    );
    sectionId = section.rows[0].id;
    const question = await pool.query(
      "INSERT INTO questions (section_id,question_type,prompt,answer_key,points,position,content_version,is_published) VALUES ($1,'multiple_choice','{}','{}',1,1,'test-v1',true) RETURNING id",
      [sectionId],
    );
    questionId = question.rows[0].id;
    const attempt = await pool.query(
      "INSERT INTO exam_attempts (learner_id,exam_id,status) VALUES ($1,$2,'in_progress') RETURNING id",
      [learnerId, examId],
    );
    attemptId = attempt.rows[0].id;
    await pool.query("INSERT INTO exam_attempt_sections (attempt_id,section_id) VALUES ($1,$2)", [attemptId, sectionId]);
  }, 30_000);

  afterAll(async () => {
    if (!pool) return;
    if (learnerId) await pool.query("DELETE FROM learners WHERE id=$1", [learnerId]);
    await pool.end();
  });

  it("persists responses and atomically finalizes the attempt and sections, including retry", async () => {
    if (!app || !pool) throw new Error("Database setup did not complete");
    const start = await request(app)
      .post(`/api/v1/exam-attempts/${attemptId}/sections/${sectionId}/start`)
      .set("Cookie", cookie);
    expect(start.status).toBe(200);

    const save = await request(app)
      .put(`/api/v1/exam-attempts/${attemptId}/responses/${questionId}`)
      .set("Cookie", cookie)
      .send({ response: "Choice B" });
    expect(save.status).toBe(200);

    const firstSubmit = await request(app)
      .post(`/api/v1/exam-attempts/${attemptId}/submit`)
      .set("Cookie", cookie);
    expect(firstSubmit.status).toBe(200);
    const firstSubmittedAt = firstSubmit.body.attempt.submitted_at;

    const retry = await request(app)
      .post(`/api/v1/exam-attempts/${attemptId}/submit`)
      .set("Cookie", cookie);
    expect(retry.status).toBe(200);
    expect(retry.body.attempt.submitted_at).toBe(firstSubmittedAt);

    const persisted = await pool.query(
      "SELECT a.status,a.submitted_at,x.submitted_at AS section_submitted_at,r.response FROM exam_attempts a JOIN exam_attempt_sections x ON x.attempt_id=a.id JOIN responses r ON r.attempt_id=a.id WHERE a.id=$1",
      [attemptId],
    );
    expect(persisted.rows[0].status).toBe("submitted");
    expect(persisted.rows[0].section_submitted_at).not.toBeNull();
    expect(persisted.rows[0].response).toBe("Choice B");
  });

  it("rejects a response after the section deadline", async () => {
    if (!app || !pool) throw new Error("Database setup did not complete");
    const expired = await pool.query(
      "INSERT INTO exam_attempts (learner_id,exam_id,status) VALUES ($1,$2,'in_progress') RETURNING id",
      [learnerId, examId],
    );
    const expiredAttemptId = expired.rows[0].id;
    await pool.query(
      "INSERT INTO exam_attempt_sections (attempt_id,section_id,started_at) VALUES ($1,$2,now()-interval '11 minutes')",
      [expiredAttemptId, sectionId],
    );
    const response = await request(app)
      .put(`/api/v1/exam-attempts/${expiredAttemptId}/responses/${questionId}`)
      .set("Cookie", cookie)
      .send({ response: "Too late" });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("SECTION_CLOSED");
    await pool.query("DELETE FROM exam_attempts WHERE id=$1", [expiredAttemptId]);
  });
  it("serializes concurrent response saves with submission", async () => {
    if (!app || !pool) throw new Error("Database setup did not complete");
    for (let index = 0; index < 8; index += 1) {
      const created = await pool.query(
        "INSERT INTO exam_attempts (learner_id,exam_id,status) VALUES ($1,$2,'in_progress') RETURNING id",
        [learnerId, examId],
      );
      const concurrentAttemptId = created.rows[0].id;
      await pool.query(
        "INSERT INTO exam_attempt_sections (attempt_id,section_id,started_at) VALUES ($1,$2,now())",
        [concurrentAttemptId, sectionId],
      );

      const [save, submit] = await Promise.all([
        request(app)
          .put(`/api/v1/exam-attempts/${concurrentAttemptId}/responses/${questionId}`)
          .set("Cookie", cookie)
          .send({ response: "Concurrent answer" }),
        request(app)
          .post(`/api/v1/exam-attempts/${concurrentAttemptId}/submit`)
          .set("Cookie", cookie),
      ]);

      expect(submit.status).toBe(200);
      expect([200, 409]).toContain(save.status);
      const persisted = await pool.query(
        "SELECT a.status, r.id AS response_id FROM exam_attempts a LEFT JOIN responses r ON r.attempt_id=a.id AND r.question_id=$2 WHERE a.id=$1",
        [concurrentAttemptId, questionId],
      );
      expect(persisted.rows[0].status).toBe("submitted");
      if (save.status === 200) expect(persisted.rows[0].response_id).toBeTruthy();
      else expect(persisted.rows[0].response_id).toBeNull();
      await pool.query("DELETE FROM exam_attempts WHERE id=$1", [concurrentAttemptId]);
    }
  });


  it("stores consented formative feedback and lets the learner delete it", async () => {
    if (!app || !pool) throw new Error("Database setup did not complete");
    const text = "Public libraries are important because they provide access to books and learning. For example, students can study in a quiet place. In addition, libraries help neighbors share resources.";
    const created = await request(app)
      .post("/api/v1/feedback")
      .set("Cookie", cookie)
      .send({ skill: "writing", responseText: text, consent: true });
    expect(created.status).toBe(201);
    expect(created.body.submission.feedback.score).toBeNull();
    expect(created.body.submission.feedback.kind).toBe("formative_heuristic");
    const stored = await pool.query(
      "SELECT learner_id,skill,response_text,consented_at,feedback FROM feedback_submissions WHERE id=$1",
      [created.body.submission.id],
    );
    expect(stored.rows[0].learner_id).toBe(learnerId);
    expect(stored.rows[0].skill).toBe("writing");
    expect(stored.rows[0].response_text).toBe(text);
    expect(stored.rows[0].consented_at).not.toBeNull();
    expect(stored.rows[0].feedback.score).toBeNull();

    const otherToken = randomBytes(32).toString("hex");
    const otherLearner = await pool.query(
      "INSERT INTO learners (email,display_name) VALUES ($1,'Other learner') RETURNING id",
      [`other-feedback-${randomBytes(8).toString("hex")}@test.invalid`],
    );
    await pool.query(
      "INSERT INTO learner_sessions (learner_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '1 hour')",
      [otherLearner.rows[0].id, createHash("sha256").update(otherToken).digest("hex")],
    );
    const forbiddenDelete = await request(app)
      .delete(`/api/v1/feedback/${created.body.submission.id}`)
      .set("Cookie", "testora_session=" + otherToken);
    expect(forbiddenDelete.status).toBe(404);
    await pool.query("DELETE FROM learners WHERE id=$1", [otherLearner.rows[0].id]);

    const deleted = await request(app)
      .delete(`/api/v1/feedback/${created.body.submission.id}`)
      .set("Cookie", cookie);
    expect(deleted.status).toBe(204);
    const remaining = await pool.query("SELECT id FROM feedback_submissions WHERE id=$1", [created.body.submission.id]);
    expect(remaining.rows).toHaveLength(0);
  });


  it("persists login throttling across requests using shared PostgreSQL buckets", async () => {
    if (!app || !pool) throw new Error("Database setup did not complete");
    const email = `rate-limit-${randomBytes(8).toString("hex")}@test.invalid`;
    const attempts = [];
    for (let index = 0; index < 6; index += 1) {
      attempts.push(await request(app)
        .post("/api/v1/auth/login")
        .send({ email, password: "a-secure-passphrase-2027" }));
    }
    expect(attempts.slice(0, 5).every((item) => item.status === 401)).toBe(true);
    const sixthAttempt = attempts[5];
    expect(sixthAttempt).toBeDefined();
    if (!sixthAttempt) throw new Error("Sixth rate-limit attempt was not recorded");
    expect(sixthAttempt.status).toBe(429);
    expect(sixthAttempt.headers["retry-after"]).toBeDefined();
    expect(sixthAttempt.body.error.code).toBe("AUTH_RATE_LIMITED");

    const emailBucket = await pool.query(
      "SELECT count(*)::int AS total FROM auth_rate_limits WHERE bucket_hash=$1",
      [createHash("sha256").update(`testora:auth:v1:login:email:${email}`).digest("hex")],
    );
    expect(emailBucket.rows[0].total).toBe(1);
  });

  it("returns learner-scoped analytics derived from saved practice and completion rows", async () => {
    if (!app || !pool) throw new Error("Database setup did not complete");
    const result = await request(app).get("/api/v1/analytics").set("Cookie", cookie);
    expect(result.status).toBe(200);
    expect(result.body.skills).toBeInstanceOf(Array);
    expect(result.body.activity).toBeInstanceOf(Array);
    expect(result.body.activity).toHaveLength(14);
    expect(result.body.recommendations).toBeInstanceOf(Array);
    expect(result.body.limitations.join(" ")).toContain("not full TOEFL performance");
    expect(result.body.skills.every((item: { skill: string }) => ["reading","listening","writing","speaking"].includes(item.skill))).toBe(true);
  });

});
