import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";

describe("Testora API", () => {
  afterEach(() => {
    delete process.env.WEB_ORIGIN;
    delete process.env.NODE_ENV;
  });

  it("serves health without database credentials", async () => {
    const response = await request(createApp({ database: null })).get("/healthz");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", service: "testora-api" });
  });

  it("reports readiness only when the database is reachable", async () => {
    const response = await request(createApp({ database: null })).get("/readyz");
    expect(response.status).toBe(503);
    expect(response.body.database).toBe("unavailable");
  });

  it("labels scores as unofficial practice estimates", async () => {
    const response = await request(createApp({ database: null })).get("/api/v1/meta");
    expect(response.body.scoring).toBe("practice_estimates_only");
  });

  it("validates registration before attempting a database write", async () => {
    const response = await request(createApp({ database: null }))
      .post("/api/v1/auth/register")
      .send({ email: "not-an-email", password: "short", displayName: "A" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_INPUT");
  });

  it("does not allow dashboard access without a database", async () => {
    const response = await request(createApp({ database: null })).get("/api/v1/dashboard");
    expect(response.status).toBe(503);
  });

  it("returns an anonymous session response when no cookie is present", async () => {
    const response = await request(createApp({ database: null })).get("/api/v1/auth/me");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ learner: null });
  });

  it("returns a structured 404", async () => {
    const response = await request(createApp({ database: null })).get("/missing");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
