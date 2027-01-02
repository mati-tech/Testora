import { afterEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import request from "supertest";
import type { Pool } from "pg";
import { createApp } from "./app.js";

describe("Testora API", () => {
  afterEach(() => {
    delete process.env.WEB_ORIGIN;
    delete process.env.NODE_ENV;
    delete process.env.TRUST_PROXY_HOPS;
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

  it("creates a learner with a hashed password and secure production session cookie", async () => {
    process.env.NODE_ENV = "production";
    let storedHash = "";
    const learner = { id: "learner-1", email: "reader@example.com", display_name: "Reader", created_at: new Date() };
    const query = vi.fn(async (sql: string, values?: unknown[]) => {
      if (sql.startsWith("DELETE FROM auth_rate_limits")) return { rows: [], rowCount: 0 };
      if (sql.includes("WITH input AS")) return { rows: [{ allowed: true, retry_after: 1 }], rowCount: 1 };
      if (sql.startsWith("INSERT INTO learners")) {
        storedHash = String(values?.[2]);
        return { rows: [learner], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    });
    const database = { query } as unknown as Pool;
    const response = await request(createApp({ database }))
      .post("/api/v1/auth/register")
      .send({ email: "Reader@Example.com", password: "a-secure-passphrase-2027", displayName: "Reader" });

    expect(response.status).toBe(201);
    expect(response.body.learner.email).toBe("reader@example.com");
    expect(storedHash).toMatch(/^scrypt:/);
    expect(storedHash).not.toContain("a-secure-passphrase-2027");
    expect(String(response.headers["set-cookie"])).toContain("HttpOnly");
    expect(String(response.headers["set-cookie"])).toContain("Secure");
    expect(String(response.headers["set-cookie"])).toContain("SameSite=None");
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO learner_sessions"),
      expect.arrayContaining(["learner-1", expect.any(String), expect.any(Date)]),
    );
  });


  it("throttles repeated login attempts and returns Retry-After", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.startsWith("DELETE FROM auth_rate_limits")) return { rows: [], rowCount: 0 };
      if (sql.includes("WITH input AS")) return { rows: [{ allowed: false, retry_after: 240 }], rowCount: 1 };
      throw new Error("The password lookup must not run after throttling");
    });
    const database = { query } as unknown as Pool;
    const response = await request(createApp({ database }))
      .post("/api/v1/auth/login")
      .send({ email: "reader@example.com", password: "a-secure-passphrase-2027" });
    expect(response.status).toBe(429);
    expect(response.headers["retry-after"]).toBe("240");
    expect(response.body.error.code).toBe("AUTH_RATE_LIMITED");
    expect(query).toHaveBeenCalledTimes(2);
  });


  it("throttles repeated account registrations before password hashing", async () => {
    const query = vi.fn(async (sql: string) => {
      if (sql.startsWith("DELETE FROM auth_rate_limits")) return { rows: [], rowCount: 0 };
      if (sql.includes("WITH input AS")) return { rows: [{ allowed: false, retry_after: 600 }], rowCount: 1 };
      throw new Error("The learner insert must not run after throttling");
    });
    const database = { query } as unknown as Pool;
    const response = await request(createApp({ database }))
      .post("/api/v1/auth/register")
      .send({ email: "reader@example.com", password: "a-secure-passphrase-2027", displayName: "Reader" });
    expect(response.status).toBe(429);
    expect(response.headers["retry-after"]).toBe("600");
    expect(response.body.error.code).toBe("AUTH_RATE_LIMITED");
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("fails closed when the shared authentication limiter is unavailable", async () => {
    const query = vi.fn(async () => { throw new Error("rate limit table unavailable"); });
    const database = { query } as unknown as Pool;
    const response = await request(createApp({ database }))
      .post("/api/v1/auth/login")
      .send({ email: "reader@example.com", password: "a-secure-passphrase-2027" });
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("AUTH_PROTECTION_UNAVAILABLE");
  });

  it("uses only the explicitly configured reverse-proxy hop count", async () => {
    process.env.TRUST_PROXY_HOPS = "1";
    const response = await request(createApp({ database: null }))
      .get("/api/v1/meta")
      .set("X-Forwarded-For", "203.0.113.10, 10.0.0.1");
    expect(response.status).toBe(200);
  });



  it("uses email-only throttling until a trusted reverse proxy is explicitly configured", async () => {
    let bucketHashes: string[] = [];
    const query = vi.fn(async (sql: string, values?: unknown[]) => {
      if (sql.startsWith("DELETE FROM auth_rate_limits")) return { rows: [], rowCount: 0 };
      if (sql.includes("WITH input AS")) {
        bucketHashes = (values?.[0] as string[]) ?? [];
        return { rows: [{ allowed: true, retry_after: 1 }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    });
    const database = { query } as unknown as Pool;
    const response = await request(createApp({ database }))
      .post("/api/v1/auth/login")
      .send({ email: "reader@example.com", password: "a-secure-passphrase-2027" });
    expect(response.status).toBe(401);
    expect(bucketHashes).toHaveLength(1);
    expect(bucketHashes[0]).toBe(
      createHash("sha256").update("testora:auth:v1:login:email:reader@example.com").digest("hex"),
    );
  });

  it("uses the configured trusted proxy address for the IP rate-limit bucket", async () => {
    process.env.TRUST_PROXY_HOPS = "1";
    let bucketHashes: string[] = [];
    const query = vi.fn(async (sql: string, values?: unknown[]) => {
      if (sql.includes("WITH input AS")) {
        bucketHashes = (values?.[0] as string[]) ?? [];
        return { rows: [{ allowed: true, retry_after: 1 }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    });
    const database = { query } as unknown as Pool;
    const response = await request(createApp({ database }))
      .post("/api/v1/auth/login")
      .set("X-Forwarded-For", "203.0.113.10")
      .send({ email: "reader@example.com", password: "a-secure-passphrase-2027" });
    expect(response.status).toBe(401);
    expect(bucketHashes[0]).toBe(
      createHash("sha256").update("testora:auth:v1:login:ip:203.0.113.10").digest("hex"),
    );
  });

  it("rejects a write from an untrusted browser origin", async () => {
    process.env.WEB_ORIGIN = "https://mati-tech.github.io";
    const response = await request(createApp({ database: null }))
      .post("/api/v1/auth/register")
      .set("Origin", "https://untrusted.example")
      .send({ email: "reader@example.com", password: "a-secure-passphrase-2027", displayName: "Reader" });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("ORIGIN_NOT_ALLOWED");
  });

  it("allows authenticated feedback deletion through the configured cross-origin API", async () => {
    process.env.WEB_ORIGIN = "https://mati-tech.github.io";
    const response = await request(createApp({ database: null }))
      .options("/api/v1/feedback/00000000-0000-4000-8000-000000000001")
      .set("Origin", "https://mati-tech.github.io")
      .set("Access-Control-Request-Method", "DELETE");
    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-methods"]).toContain("DELETE");
  });



  it("sends baseline security headers and suppresses the Express signature", async () => {
    const response = await request(createApp({ database: null })).get("/healthz");
    expect(response.headers["x-powered-by"]).toBeUndefined();
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBeDefined();
  });

  it("prevents caching of learner API responses", async () => {
    const response = await request(createApp({ database: null })).get("/api/v1/meta");
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers.pragma).toBe("no-cache");
  });

  it("returns a safe client error for malformed JSON", async () => {
    const response = await request(createApp({ database: null }))
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send("{invalid");
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_JSON");
  });

  it("rejects request bodies larger than the documented limit", async () => {
    const response = await request(createApp({ database: null }))
      .post("/api/v1/auth/login")
      .send({ payload: "x".repeat(1_048_600) });
    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe("REQUEST_TOO_LARGE");
  });

  it("returns a structured 404", async () => {
    const response = await request(createApp({ database: null })).get("/missing");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
