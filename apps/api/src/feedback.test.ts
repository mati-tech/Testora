import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { Pool } from "pg";
import { createApp } from "./app.js";
import { buildFormativeFeedback } from "./routes/feedback.js";

const token = "feedback-session";
const cookie = "testora_session=" + token;
const tokenHash = createHash("sha256").update(token).digest("hex");
const responseText = "I believe public libraries are valuable because they provide access to learning. For example, students can use books and computers. In addition, libraries create quiet spaces for study. Therefore, communities should continue supporting them.";

describe("formative writing and speaking feedback", () => {
  it("returns transparent, non-scored writing observations", () => {
    const result = buildFormativeFeedback("writing", responseText);
    expect(result.kind).toBe("formative_heuristic");
    expect(result.wordCount).toBeGreaterThan(20);
    expect(result.strengths.length).toBeGreaterThan(0);
    expect(result.score).toBeNull();
    expect(result.disclaimer).toContain("not AI evaluation");
  });

  it("warns that transcript-only speaking review cannot assess delivery", () => {
    const result = buildFormativeFeedback("speaking", responseText);
    expect(result.limitations.join(" ")).toContain("pronunciation");
  });

  it("requires explicit consent and validates the response before database access", async () => {
    const query = vi.fn();
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .post("/api/v1/feedback").set("Cookie", cookie)
      .send({ skill: "writing", responseText, consent: false });
    expect(response.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it("stores an opted-in submission for the authenticated learner", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("SELECT learner_id FROM learner_sessions")) return { rows: [{ learner_id: "learner-1" }], rowCount: 1 };
      if (sql.includes("INSERT INTO feedback_submissions")) return { rows: [{ id: "feedback-1", created_at: new Date("2027-01-02T00:00:00Z") }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .post("/api/v1/feedback").set("Cookie", cookie)
      .send({ skill: "writing", responseText, consent: true });
    expect(response.status).toBe(201);
    expect(response.body.submission.id).toBe("feedback-1");
    expect(response.body.submission.feedback.score).toBeNull();
    expect(query).toHaveBeenCalledWith(expect.stringContaining("token_hash=$1"), [tokenHash]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO feedback_submissions"), expect.arrayContaining(["learner-1", "writing", responseText]));
  });

  it("lists only the authenticated learner's feedback", async () => {
    const query = vi.fn(async (sql: string) => sql.includes("SELECT learner_id FROM learner_sessions")
      ? { rows: [{ learner_id: "learner-1" }], rowCount: 1 }
      : { rows: [{ id: "feedback-1", skill: "speaking" }], rowCount: 1 });
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .get("/api/v1/feedback").set("Cookie", cookie);
    expect(response.status).toBe(200);
    expect(response.body.submissions).toHaveLength(1);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("WHERE learner_id=$1"), ["learner-1"]);
  });

  it("deletes only the signed-in learner's own feedback submission", async () => {
    const query = vi.fn(async (sql: string) => sql.includes("SELECT learner_id FROM learner_sessions")
      ? { rows: [{ learner_id: "learner-1" }], rowCount: 1 }
      : { rows: [{ id: "feedback-1" }], rowCount: 1 });
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .delete("/api/v1/feedback/00000000-0000-4000-8000-000000000001").set("Cookie", cookie);
    expect(response.status).toBe(204);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("DELETE FROM feedback_submissions"), ["00000000-0000-4000-8000-000000000001", "learner-1"]);
  });
});
