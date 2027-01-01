import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";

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

  it("validates section identifiers before database access", async () => {\n    const response = await request(createApp({ database: null })).post("/api/v1/exam-attempts/no/sections/no/start");\n    expect(response.status).toBe(400);\n    expect(response.body.error.code).toBe("INVALID_SECTION");\n  });\n\n  it("rejects malformed response payloads before database access", async () => {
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
});
