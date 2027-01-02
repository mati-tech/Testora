import { createHash } from "node:crypto";
import { Router, type Request } from "express";
import type { Pool } from "pg";
import { z } from "zod";

const COOKIE = "testora_session";
const responseSchema = z.object({ response: z.record(z.string(), z.unknown()).or(z.array(z.unknown())).or(z.string()).or(z.number()).or(z.boolean()).nullable() });
const idSchema = z.string().uuid();
type Queryable = Pick<Pool, "query" | "connect">;

function tokenFrom(request: Request): string | null {
  const part = request.headers.cookie?.split(";").map((item) => item.trim()).find((item) => item.startsWith(COOKIE + "="));
  if (!part) return null;
  try { return decodeURIComponent(part.slice(COOKIE.length + 1)); } catch { return null; }
}
function hash(token: string): string { return createHash("sha256").update(token).digest("hex"); }

export function examRouter(db: Queryable | null): Router {
  const router = Router();
  async function learner(request: Request): Promise<string | null> {
    const token = tokenFrom(request);
    if (!db || !token) return null;
    const result = await db.query<{ learner_id: string }>(
      "SELECT learner_id FROM learner_sessions WHERE token_hash = $1 AND expires_at > now() LIMIT 1", [hash(token)],
    );
    return result.rows[0]?.learner_id ?? null;
  }

  router.get("/exams", async (_request, response) => {
    if (!db) { response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Exams are temporarily unavailable." } }); return; }
    try {
      const result = await db.query(
        "SELECT e.id, e.exam_number, e.title, e.format_version, COUNT(s.id)::int AS section_count, COALESCE(SUM(s.duration_seconds),0)::int AS duration_seconds FROM mock_exams e LEFT JOIN exam_sections s ON s.exam_id=e.id WHERE e.status='published' GROUP BY e.id ORDER BY e.exam_number",
      );
      response.json({ exams: result.rows, scoring: "practice_estimates_only" });
    } catch { response.status(500).json({ error: { code: "EXAM_CATALOGUE_FAILED", message: "The exam catalogue could not be loaded." } }); }
  });

  router.get("/exam-attempts", async (request, response) => {
    if (!db) { response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Exam history is temporarily unavailable." } }); return; }
    try {
      const learnerId = await learner(request);
      if (!learnerId) { response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to view exam history." } }); return; }
      const result = await db.query(
        "SELECT a.id,a.status,a.started_at,a.submitted_at,e.title,e.exam_number FROM exam_attempts a JOIN mock_exams e ON e.id=a.exam_id WHERE a.learner_id=$1 ORDER BY a.started_at DESC LIMIT 20",
        [learnerId],
      );
      response.json({ attempts: result.rows, scoring: "practice_estimates_only" });
    } catch { response.status(500).json({ error: { code: "EXAM_HISTORY_FAILED", message: "Exam history could not be loaded." } }); }
  });

  router.post("/exams/:examId/attempts", async (request, response) => {
    const examId = idSchema.safeParse(request.params.examId);
    if (!examId.success) { response.status(400).json({ error: { code: "INVALID_EXAM", message: "Choose a valid exam." } }); return; }
    if (!db) { response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Exams are temporarily unavailable." } }); return; }
    try {
      const learnerId = await learner(request);
      if (!learnerId) { response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to start an exam." } }); return; }
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        const exam = await client.query<{ id: string }>("SELECT id FROM mock_exams WHERE id=$1 AND status='published' FOR SHARE", [examId.data]);
        if (!exam.rows[0]) { await client.query("ROLLBACK"); response.status(404).json({ error: { code: "EXAM_NOT_FOUND", message: "This published exam was not found." } }); return; }
        const attempt = await client.query<{ id: string; started_at: Date }>(
          "INSERT INTO exam_attempts (learner_id, exam_id, status) VALUES ($1,$2,'in_progress') RETURNING id, started_at", [learnerId, examId.data],
        );
        await client.query(
          "INSERT INTO exam_attempt_sections (attempt_id,section_id) SELECT $1,id FROM exam_sections WHERE exam_id=$2 ORDER BY position",
          [attempt.rows[0]?.id, examId.data],
        );
        const firstSection = await client.query<{ id: string }>("SELECT id FROM exam_sections WHERE exam_id=$1 ORDER BY position LIMIT 1", [examId.data]);
        await client.query("COMMIT");
        response.status(201).json({ attempt: { id: attempt.rows[0]?.id, status: "in_progress", startedAt: attempt.rows[0]?.started_at, firstSectionId: firstSection.rows[0]?.id ?? null } });
      } catch { await client.query("ROLLBACK"); throw new Error("Exam attempt transaction failed."); } finally { client.release(); }
    } catch { response.status(500).json({ error: { code: "EXAM_START_FAILED", message: "The exam could not be started." } }); }
  });

  router.get("/exam-attempts/:attemptId", async (request, response) => {
    const parsed = idSchema.safeParse(request.params.attemptId);
    if (!parsed.success) { response.status(400).json({ error: { code: "INVALID_ATTEMPT", message: "Choose a valid attempt." } }); return; }
    if (!db) { response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Exam attempts are temporarily unavailable." } }); return; }
    try {
      const learnerId = await learner(request);
      if (!learnerId) { response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to view this attempt." } }); return; }
      const attempt = await db.query(
        "SELECT a.id,a.status,a.started_at,a.submitted_at,e.title,e.exam_number,COALESCE(json_agg(json_build_object('id',s.id,'skill',s.skill,'position',s.position,'durationSeconds',s.duration_seconds,'startedAt',asx.started_at,'submittedAt',asx.submitted_at,'questions',(SELECT COALESCE(json_agg(json_build_object('id',q.id,'type',q.question_type,'prompt',q.prompt,'points',q.points,'position',q.position) ORDER BY q.position),'[]'::json) FROM questions q WHERE q.section_id=s.id AND q.is_published=true AND asx.started_at IS NOT NULL),'responses',(SELECT COALESCE(json_agg(json_build_object('questionId',r.question_id,'response',r.response) ORDER BY r.question_id),'[]'::json) FROM responses r WHERE r.attempt_id=a.id AND r.question_id IN (SELECT id FROM questions WHERE section_id=s.id) AND asx.started_at IS NOT NULL)) ORDER BY s.position) FILTER (WHERE s.id IS NOT NULL),'[]'::json) AS sections FROM exam_attempts a JOIN mock_exams e ON e.id=a.exam_id LEFT JOIN exam_attempt_sections asx ON asx.attempt_id=a.id LEFT JOIN exam_sections s ON s.id=asx.section_id WHERE a.id=$1 AND a.learner_id=$2 GROUP BY a.id,e.id",
        [parsed.data, learnerId],
      );
      if (!attempt.rows[0]) { response.status(404).json({ error: { code: "ATTEMPT_NOT_FOUND", message: "This exam attempt was not found." } }); return; }
      response.json({ attempt: attempt.rows[0], scoring: "practice_estimates_only" });
    } catch { response.status(500).json({ error: { code: "ATTEMPT_LOAD_FAILED", message: "The exam attempt could not be loaded." } }); }
  });

  router.post("/exam-attempts/:attemptId/sections/:sectionId/start", async (request, response) => {
    const attemptId = idSchema.safeParse(request.params.attemptId);
    const sectionId = idSchema.safeParse(request.params.sectionId);
    if (!attemptId.success || !sectionId.success) { response.status(400).json({ error: { code: "INVALID_SECTION", message: "Choose a valid exam section." } }); return; }
    if (!db) { response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Exam sections are temporarily unavailable." } }); return; }
    try {
      const learnerId = await learner(request);
      if (!learnerId) { response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to start this section." } }); return; }
      const result = await db.query(
        "UPDATE exam_attempt_sections x SET started_at=COALESCE(x.started_at,now()) FROM exam_attempts a WHERE x.attempt_id=a.id AND x.attempt_id=$1 AND x.section_id=$2 AND a.learner_id=$3 AND a.status='in_progress' AND x.submitted_at IS NULL RETURNING x.started_at",
        [attemptId.data, sectionId.data, learnerId],
      );
      if (!result.rows[0]) { response.status(404).json({ error: { code: "SECTION_NOT_FOUND", message: "This active exam section was not found." } }); return; }
      response.json({ started: true, startedAt: result.rows[0].started_at });
    } catch { response.status(500).json({ error: { code: "SECTION_START_FAILED", message: "The exam section could not be started." } }); }
  });

  router.put("/exam-attempts/:attemptId/responses/:questionId", async (request, response) => {
    const attemptId = idSchema.safeParse(request.params.attemptId);
    const questionId = idSchema.safeParse(request.params.questionId);
    const body = responseSchema.safeParse(request.body);
    if (!attemptId.success || !questionId.success || !body.success) { response.status(400).json({ error: { code: "INVALID_RESPONSE", message: "Provide a valid exam response." } }); return; }
    if (!db) { response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Responses are temporarily unavailable." } }); return; }
    try {
      const learnerId = await learner(request);
      if (!learnerId) { response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to save responses." } }); return; }
      const saved = await db.query(
        "WITH active_attempt AS (SELECT id FROM exam_attempts WHERE id=$1 AND learner_id=$2 AND status='in_progress' FOR UPDATE), active_section AS (SELECT x.attempt_id,x.section_id,x.started_at FROM exam_attempt_sections x JOIN active_attempt a ON a.id=x.attempt_id WHERE x.submitted_at IS NULL AND x.started_at IS NOT NULL AND ((SELECT duration_seconds FROM exam_sections WHERE id=x.section_id) IS NULL OR (x.started_at + make_interval(secs => (SELECT duration_seconds FROM exam_sections WHERE id=x.section_id))) > now()) FOR UPDATE OF x) INSERT INTO responses (attempt_id,question_id,response) SELECT x.attempt_id,q.id,$3::jsonb FROM active_section x JOIN questions q ON q.section_id=x.section_id WHERE q.id=$4 AND q.is_published=true ON CONFLICT (attempt_id,question_id) DO UPDATE SET response=EXCLUDED.response,submitted_at=now() RETURNING id",
        [attemptId.data, learnerId, JSON.stringify(body.data.response), questionId.data],
      );
      if (!saved.rows[0]) { response.status(409).json({ error: { code: "SECTION_CLOSED", message: "This response cannot be saved because the attempt or section is closed or timed out." } }); return; }
      response.json({ saved: true });
    } catch { response.status(500).json({ error: { code: "RESPONSE_SAVE_FAILED", message: "Your response could not be saved." } }); }
  });

  router.post("/exam-attempts/:attemptId/submit", async (request, response) => {
    const parsed = idSchema.safeParse(request.params.attemptId);
    if (!parsed.success) { response.status(400).json({ error: { code: "INVALID_ATTEMPT", message: "Choose a valid attempt." } }); return; }
    if (!db) { response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Exam submission is temporarily unavailable." } }); return; }
    try {
      const learnerId = await learner(request);
      if (!learnerId) { response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to submit an exam." } }); return; }
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        const result = await client.query<{ id: string; status: string; submitted_at: Date }>(
          "UPDATE exam_attempts SET status='submitted',submitted_at=COALESCE(submitted_at,now()),updated_at=now() WHERE id=$1 AND learner_id=$2 AND status IN ('in_progress','submitted') RETURNING id,status,submitted_at",
          [parsed.data, learnerId],
        );
        if (!result.rows[0]) {
          await client.query("ROLLBACK");
          response.status(404).json({ error: { code: "ATTEMPT_NOT_FOUND", message: "This active exam attempt was not found." } });
          return;
        }
        await client.query("UPDATE exam_attempt_sections SET submitted_at=COALESCE(submitted_at,now()) WHERE attempt_id=$1", [parsed.data]);
        await client.query("COMMIT");
        response.json({ submitted: true, attempt: result.rows[0], scoring: "practice_estimates_only" });
      } catch {
        await client.query("ROLLBACK");
        throw new Error("Exam submission transaction failed.");
      } finally { client.release(); }
    } catch { response.status(500).json({ error: { code: "EXAM_SUBMIT_FAILED", message: "The exam could not be submitted." } }); }
  });

  return router;
}
