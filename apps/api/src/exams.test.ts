import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";
import type { Pool } from "pg";
import { createHash } from "node:crypto";

const token = "test-exam-session";
const cookie = "testora_session=" + token;
const tokenHash = createHash("sha256").update(token).digest("hex");

describe("mock exam API", () => {
  it("does not expose a catalogue when the database is unavailable", async () => {
    const response = await request(createApp({ database: null })).get("/api/v1/exams");
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("DATABASE_UNAVAILABLE");
  });

  it("validates exam identifiers before database access", async () => {
    const response = await request(createApp({ database: null })).post("/api/v1/exams/not-a-uuid/attempts");
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_EXAM");
  });

  it("returns unavailable when exam storage is not configured", async () => {
    const response = await request(createApp({ database: null })).post("/api/v1/exams/00000000-0000-4000-8000-000000000001/attempts");
    expect(response.status).toBe(503);
  });

  it("validates section identifiers before database access", async () => {
    const response = await request(createApp({ database: null })).post("/api/v1/exam-attempts/no/sections/no/start");
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_SECTION");
  });

  it("rejects malformed response payloads before database access", async () => {
    const response = await request(createApp({ database: null }))
      .put("/api/v1/exam-attempts/00000000-0000-4000-8000-000000000001/responses/00000000-0000-4000-8000-000000000002")
      .send({ unexpected: true });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_RESPONSE");
  });

  it("validates attempt identifiers before database access", async () => {
    const response = await request(createApp({ database: null })).post("/api/v1/exam-attempts/no/submit");
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_ATTEMPT");
  });
  it("requires authentication before returning exam history", async () => {
    const query = vi.fn(async () => ({ rows: [], rowCount: 0 }));
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .get("/api/v1/exam-attempts");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("returns only the authenticated learner's attempt", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("SELECT learner_id FROM learner_sessions")) return { rows: [{ learner_id: "learner-1" }], rowCount: 1 };
      if (sql.includes("FROM exam_attempts a JOIN mock_exams")) return { rows: [{ id: "attempt-1", status: "in_progress", sections: [] }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .get("/api/v1/exam-attempts/00000000-0000-4000-8000-000000000001")
      .set("Cookie", cookie);
    expect(response.status).toBe(200);
    expect(response.body.attempt.id).toBe("attempt-1");
    expect(query).toHaveBeenCalledWith(expect.stringContaining("token_hash = $1"), [tokenHash]);
    const attemptQuery = query.mock.calls.find(([sql]) => String(sql).includes("FROM exam_attempts a JOIN mock_exams"));
    expect(String(attemptQuery?.[0])).toContain("a.learner_id=$2");
    expect(String(attemptQuery?.[0])).toContain("asx.started_at IS NOT NULL");
    expect(String(attemptQuery?.[0])).not.toMatch(/answer_key|rubric/i);
  });

  it("saves a response only for an active, started, non-expired section", async () => {
    const query = vi.fn(async (sql: string, params?: unknown[]) => {
      void params;
      if (sql.includes("SELECT learner_id FROM learner_sessions")) return { rows: [{ learner_id: "learner-1" }], rowCount: 1 };
      if (sql.includes("INSERT INTO responses")) return { rows: [{ id: "response-1" }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .put("/api/v1/exam-attempts/00000000-0000-4000-8000-000000000001/responses/00000000-0000-4000-8000-000000000002")
      .set("Cookie", cookie)
      .send({ response: "Choice B" });
    expect(response.status).toBe(200);
    expect(response.body.saved).toBe(true);
    const saveCall = query.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO responses"));
    expect(String(saveCall?.[0])).toContain("x.started_at IS NOT NULL");
    expect(String(saveCall?.[0])).toContain("make_interval");
    expect(String(saveCall?.[0])).toContain("q.is_published=true");
    expect(saveCall?.[1]).toEqual(expect.arrayContaining(["learner-1", '"Choice B"']));
  });

  it("submits an attempt and its sections in one transaction", async () => {
    const statements: string[] = [];
    const clientQuery = vi.fn(async (sql: string) => {
      statements.push(sql);
      if (sql.includes("UPDATE exam_attempts")) {
        return { rows: [{ id: "attempt-1", status: "submitted", submitted_at: new Date("2027-01-02T00:00:00Z") }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    });
    const client = { query: clientQuery, release: vi.fn() };
    const poolQuery = vi.fn(async () => ({ rows: [{ learner_id: "learner-1" }], rowCount: 1 }));
    const connect = vi.fn(async () => client);
    const response = await request(createApp({ database: { query: poolQuery, connect } as unknown as Pool }))
      .post("/api/v1/exam-attempts/00000000-0000-4000-8000-000000000001/submit")
      .set("Cookie", cookie);
    expect(response.status).toBe(200);
    expect(response.body.submitted).toBe(true);
    expect(statements[0]).toBe("BEGIN");
    expect(statements.some((sql) => sql.includes("UPDATE exam_attempts"))).toBe(true);
    expect(statements.some((sql) => sql.includes("UPDATE exam_attempt_sections"))).toBe(true);
    expect(statements.at(-1)).toBe("COMMIT");
    expect(statements).not.toContain("ROLLBACK");
    expect(client.release).toHaveBeenCalledOnce();
  });

  it("rolls back attempt submission if section finalization fails", async () => {
    const statements: string[] = [];
    const clientQuery = vi.fn(async (sql: string) => {
      statements.push(sql);
      if (sql.includes("UPDATE exam_attempts")) {
        return { rows: [{ id: "attempt-1", status: "submitted", submitted_at: new Date() }], rowCount: 1 };
      }
      if (sql.includes("UPDATE exam_attempt_sections")) throw new Error("section update failed");
      return { rows: [], rowCount: 1 };
    });
    const client = { query: clientQuery, release: vi.fn() };
    const poolQuery = vi.fn(async () => ({ rows: [{ learner_id: "learner-1" }], rowCount: 1 }));
    const connect = vi.fn(async () => client);
    const response = await request(createApp({ database: { query: poolQuery, connect } as unknown as Pool }))
      .post("/api/v1/exam-attempts/00000000-0000-4000-8000-000000000001/submit")
      .set("Cookie", cookie);
    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe("EXAM_SUBMIT_FAILED");
    expect(statements).toContain("ROLLBACK");
    expect(statements).not.toContain("COMMIT");
    expect(client.release).toHaveBeenCalledOnce();
  });

  it("rolls back when the attempt is not owned by the learner", async () => {
    const statements: string[] = [];
    const clientQuery = vi.fn(async (sql: string) => {
      statements.push(sql);
      return { rows: [], rowCount: 0 };
    });
    const client = { query: clientQuery, release: vi.fn() };
    const poolQuery = vi.fn(async () => ({ rows: [{ learner_id: "learner-1" }], rowCount: 1 }));
    const connect = vi.fn(async () => client);
    const response = await request(createApp({ database: { query: poolQuery, connect } as unknown as Pool }))
      .post("/api/v1/exam-attempts/00000000-0000-4000-8000-000000000001/submit")
      .set("Cookie", cookie);
    expect(response.status).toBe(404);
    expect(statements).toContain("ROLLBACK");
    expect(statements).not.toContain("UPDATE exam_attempt_sections SET submitted_at=COALESCE(submitted_at,now()) WHERE attempt_id=$1");
    expect(client.release).toHaveBeenCalledOnce();
  });

});