import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { Pool } from "pg";
import { createHash } from "node:crypto";
import { createApp } from "./app.js";

const token = "test-session-token";
const cookie = "testora_session=" + token;
const tokenHash = createHash("sha256").update(token).digest("hex");

describe("lesson practice and progress", () => {
  it("requires a signed-in learner before saving an answer", async () => {
    const response = await request(createApp({ database: null }))
      .post("/api/v1/lessons/reading-1/attempts").send({ selectedIndex: 0 });
    expect(response.status).toBe(503);
  });

  it("validates answer indexes", async () => {
    const query = vi.fn();
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .post("/api/v1/lessons/reading-1/attempts").set("Cookie", cookie).send({ selectedIndex: -1 });
    expect(response.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it("grades and stores a published lesson answer", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("SELECT learner_id FROM learner_sessions")) return { rows: [{ learner_id: "learner-1" }], rowCount: 1 };
      if (sql.includes("SELECT l.id, (l.content")) return { rows: [{ id: "lesson-1", correct_index: 0 }], rowCount: 1 };
      if (sql.includes("INSERT INTO lesson_attempts")) return { rows: [{ id: "attempt-1", attempted_at: new Date() }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .post("/api/v1/lessons/reading-1/attempts").set("Cookie", cookie).send({ selectedIndex: 0, durationSeconds: 30 });
    expect(response.status).toBe(201);
    expect(response.body.attempt.correct).toBe(true);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("token_hash = $1"), [tokenHash]);
  });

  it("counts a completion only once and updates skill progress", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("SELECT learner_id FROM learner_sessions")) return { rows: [{ learner_id: "learner-1" }], rowCount: 1 };
      if (sql.includes("SELECT l.id, m.skill")) return { rows: [{ id: "lesson-1", skill: "reading" }], rowCount: 1 };
      if (sql.includes("INSERT INTO lesson_completions")) return { rows: [{ lesson_id: "lesson-1" }], rowCount: 1 };
      if (sql.includes("SELECT COUNT(*)::int")) return { rows: [{ completed_lessons: 1, minutes_studied: 4 }], rowCount: 1 };
      return { rows: [], rowCount: 1 };
    });
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .post("/api/v1/lessons/reading-1/complete").set("Cookie", cookie).send({ minutesSpent: 4 });
    expect(response.status).toBe(201);
    expect(response.body.newlyCompleted).toBe(true);
    expect(query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO learner_progress"), ["learner-1", "reading", 4]);
  });

  it("does not inflate progress for a repeated completion", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("SELECT learner_id FROM learner_sessions")) return { rows: [{ learner_id: "learner-1" }], rowCount: 1 };
      if (sql.includes("SELECT l.id, m.skill")) return { rows: [{ id: "lesson-1", skill: "reading" }], rowCount: 1 };
      if (sql.includes("INSERT INTO lesson_completions")) return { rows: [], rowCount: 0 };
      if (sql.includes("SELECT COUNT(*)::int")) return { rows: [{ completed_lessons: 1, minutes_studied: 4 }], rowCount: 1 };
      return { rows: [], rowCount: 1 };
    });
    const response = await request(createApp({ database: { query } as unknown as Pool }))
      .post("/api/v1/lessons/reading-1/complete").set("Cookie", cookie).send({ minutesSpent: 8 });
    expect(response.status).toBe(200);
    expect(response.body.newlyCompleted).toBe(false);
    expect(query.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO learner_progress"))).toBe(false);
  });
});
