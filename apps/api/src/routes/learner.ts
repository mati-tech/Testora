import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Router, type Request, type Response } from "express";
import type { Pool } from "pg";
import { z } from "zod";

const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = "testora_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

type Learner = { id: string; email: string; display_name: string; created_at: Date };
type Queryable = Pick<Pool, "query">;

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
});
const registrationSchema = credentialsSchema.extend({
  displayName: z.string().trim().min(2).max(60),
});
const profileSchema = z.object({ displayName: z.string().trim().min(2).max(60) });

function cookieToken(request: Request): string | null {
  const header = request.headers.cookie;
  if (!header) return null;
  const entry = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  if (!entry) return null;
  try {
    return decodeURIComponent(entry.slice(SESSION_COOKIE.length + 1));
  } catch {
    return null;
  }
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, salt, expectedHex] = stored.split(":");
  if (algorithm !== "scrypt" || !salt || !expectedHex || !/^[a-f0-9]{128}$/i.test(expectedHex)) return false;
  const expected = Buffer.from(expectedHex, "hex");
  const actual = (await scrypt(password, salt, expected.length)) as Buffer;
  return timingSafeEqual(expected, actual);
}

type AuthRateLimit = { allowed: boolean; retry_after: number };

async function checkAuthRateLimit(
  db: Queryable,
  request: Request,
  route: "login" | "register",
  email: string,
): Promise<AuthRateLimit> {
  // Store only SHA-256 bucket identifiers, never raw email addresses or IP addresses.
  const buckets: string[] = [];
  const limits: number[] = [];
  // Do not count the Render edge proxy as a shared client IP. Enable IP buckets
  // only when the operator has explicitly configured the trusted proxy hop count.
  const trustedProxyHops = request.app.get("trust proxy");
  if (typeof trustedProxyHops === "number" && trustedProxyHops > 0) {
    const ip = request.ip || request.socket.remoteAddress || "unknown";
    buckets.push(createHash("sha256").update(`testora:auth:v1:${route}:ip:${ip}`).digest("hex"));
    limits.push(route === "login" ? 30 : 20);
  }
  buckets.push(createHash("sha256").update(`testora:auth:v1:${route}:email:${email}`).digest("hex"));
  limits.push(route === "login" ? 5 : 3);
  // Keep cleanup separate from the upsert: PostgreSQL data-modifying CTEs share a
  // snapshot, so deleting and re-inserting the same expired bucket in one statement
  // can produce surprising conflict behavior under concurrency.
  await db.query("DELETE FROM auth_rate_limits WHERE expires_at < now()");
  const result = await db.query<AuthRateLimit>(
    `WITH input AS (
       SELECT * FROM unnest($1::text[], $2::int[]) AS item(bucket_hash, max_requests)
     ), updated AS (
       INSERT INTO auth_rate_limits (bucket_hash, window_started_at, request_count, expires_at)
       SELECT bucket_hash, now(), 1, now() + interval '15 minutes' FROM input
       ON CONFLICT (bucket_hash) DO UPDATE SET
         window_started_at = CASE
           WHEN auth_rate_limits.window_started_at <= now() - interval '15 minutes' THEN now()
           ELSE auth_rate_limits.window_started_at
         END,
         request_count = CASE
           WHEN auth_rate_limits.window_started_at <= now() - interval '15 minutes' THEN 1
           ELSE auth_rate_limits.request_count + 1
         END,
         expires_at = now() + interval '15 minutes'
       RETURNING bucket_hash, request_count, window_started_at
     )
     SELECT bool_and(updated.request_count <= input.max_requests) AS allowed,
       GREATEST(1, COALESCE(
         MAX(CEIL(EXTRACT(EPOCH FROM (updated.window_started_at + interval '15 minutes' - now())))
           ) FILTER (WHERE updated.request_count > input.max_requests), 1
       ))::int AS retry_after
     FROM updated JOIN input USING (bucket_hash)`,
    [buckets, limits],
  );
  const row = result.rows[0];
  if (!row || typeof row.allowed !== "boolean") throw new Error("Authentication rate limiter returned no decision");
  return row;
}

function rateLimited(response: Response, retryAfter: number): void {
  response.setHeader("Retry-After", String(Math.max(1, retryAfter)));
  response.status(429).json({
    error: { code: "AUTH_RATE_LIMITED", message: "Too many sign-in attempts. Please wait before trying again." },
  });
}

function setSessionCookie(response: Response, token: string): void {
  response.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
    maxAge: SESSION_TTL_MS,
  });
}

function clearSessionCookie(response: Response): void {
  response.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
  });
}

function unavailable(response: Response): void {
  response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Learner accounts are temporarily unavailable." } });
}

async function createSession(db: Queryable, learnerId: string, response: Response): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.query(
    "INSERT INTO learner_sessions (learner_id, token_hash, expires_at) VALUES ($1, $2, $3)",
    [learnerId, tokenHash(token), expiresAt],
  );
  setSessionCookie(response, token);
}

export function learnerRouter(db: Queryable | null): Router {
  const router = Router();

  router.post("/auth/register", async (request, response) => {
    const parsed = registrationSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: { code: "INVALID_INPUT", message: "Enter a valid email, a password of at least 12 characters, and a display name between 2 and 60 characters." } });
      return;
    }
    if (!db) return unavailable(response);

    let limit: AuthRateLimit;
    try {
      limit = await checkAuthRateLimit(db, request, "register", parsed.data.email);
    } catch {
      response.status(503).json({ error: { code: "AUTH_PROTECTION_UNAVAILABLE", message: "Account creation is temporarily unavailable. Please try again shortly." } });
      return;
    }
    if (!limit.allowed) return rateLimited(response, limit.retry_after);

    try {
      const passwordHash = await hashPassword(parsed.data.password);
      const result = await db.query<Learner>(
        "INSERT INTO learners (email, display_name, password_hash) VALUES ($1, $2, $3) RETURNING id, email, display_name, created_at",
        [parsed.data.email, parsed.data.displayName, passwordHash],
      );
      const learner = result.rows[0];
      if (!learner) throw new Error("Learner insert returned no row");
      await createSession(db, learner.id, response);
      response.status(201).json({ learner: { id: learner.id, email: learner.email, displayName: learner.display_name, createdAt: learner.created_at } });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
        response.status(409).json({ error: { code: "EMAIL_IN_USE", message: "An account with this email already exists." } });
        return;
      }
      response.status(500).json({ error: { code: "ACCOUNT_CREATE_FAILED", message: "The account could not be created." } });
    }
  });

  router.post("/auth/login", async (request, response) => {
    const parsed = credentialsSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: { code: "INVALID_INPUT", message: "Enter a valid email and password." } });
      return;
    }
    if (!db) return unavailable(response);

    let limit: AuthRateLimit;
    try {
      limit = await checkAuthRateLimit(db, request, "login", parsed.data.email);
    } catch {
      response.status(503).json({ error: { code: "AUTH_PROTECTION_UNAVAILABLE", message: "Sign in is temporarily unavailable. Please try again shortly." } });
      return;
    }
    if (!limit.allowed) return rateLimited(response, limit.retry_after);

    try {
      const result = await db.query<Learner & { password_hash: string }>(
        "SELECT id, email, display_name, created_at, password_hash FROM learners WHERE email = $1 LIMIT 1",
        [parsed.data.email],
      );
      const learner = result.rows[0];
      if (!learner || typeof learner.password_hash !== "string" || !(await verifyPassword(parsed.data.password, learner.password_hash))) {
        response.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." } });
        return;
      }
      await createSession(db, learner.id, response);
      response.json({ learner: { id: learner.id, email: learner.email, displayName: learner.display_name, createdAt: learner.created_at } });
    } catch {
      response.status(500).json({ error: { code: "LOGIN_FAILED", message: "Sign in is temporarily unavailable." } });
    }
  });

  router.post("/auth/logout", async (request, response) => {
    const token = cookieToken(request);
    if (db && token) {
      try {
        await db.query("DELETE FROM learner_sessions WHERE token_hash = $1", [tokenHash(token)]);
      } catch {
        response.status(503).json({ error: { code: "LOGOUT_FAILED", message: "Sign out could not be completed. Please try again." } });
        return;
      }
    }
    clearSessionCookie(response);
    response.status(204).end();
  });

  router.get("/auth/me", async (request, response) => {
    const token = cookieToken(request);
    if (!token) {
      response.status(200).json({ learner: null });
      return;
    }
    if (!db) return unavailable(response);
    try {
      const result = await db.query<Learner>(
        "SELECT l.id, l.email, l.display_name, l.created_at FROM learner_sessions s JOIN learners l ON l.id = s.learner_id WHERE s.token_hash = $1 AND s.expires_at > now() LIMIT 1",
        [tokenHash(token)],
      );
      const learner = result.rows[0];
      if (!learner) {
        clearSessionCookie(response);
        response.status(200).json({ learner: null });
        return;
      }
      response.json({ learner: { id: learner.id, email: learner.email, displayName: learner.display_name, createdAt: learner.created_at } });
    } catch {
      response.status(503).json({ error: { code: "SESSION_LOOKUP_FAILED", message: "Your session could not be checked." } });
    }
  });

  router.patch("/profile", async (request, response) => {
    const parsed = profileSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: { code: "INVALID_INPUT", message: "Display name must be between 2 and 60 characters." } });
      return;
    }
    const token = cookieToken(request);
    if (!db) return unavailable(response);
    if (!token) {
      response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to update your profile." } });
      return;
    }
    try {
      const result = await db.query<Learner>(
        "UPDATE learners SET display_name = $1, updated_at = now() WHERE id = (SELECT learner_id FROM learner_sessions WHERE token_hash = $2 AND expires_at > now()) RETURNING id, email, display_name, created_at",
        [parsed.data.displayName, tokenHash(token)],
      );
      const learner = result.rows[0];
      if (!learner) {
        clearSessionCookie(response);
        response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to update your profile." } });
        return;
      }
      response.json({ learner: { id: learner.id, email: learner.email, displayName: learner.display_name, createdAt: learner.created_at } });
    } catch {
      response.status(500).json({ error: { code: "PROFILE_UPDATE_FAILED", message: "Your profile could not be updated." } });
    }
  });

  router.get("/dashboard", async (request, response) => {
    const token = cookieToken(request);
    if (!db) return unavailable(response);
    if (!token) {
      response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to view your dashboard." } });
      return;
    }
    try {
      const session = await db.query<{ learner_id: string }>(
        "SELECT learner_id FROM learner_sessions WHERE token_hash = $1 AND expires_at > now() LIMIT 1",
        [tokenHash(token)],
      );
      const learnerId = session.rows[0]?.learner_id;
      if (!learnerId) {
        clearSessionCookie(response);
        response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to view your dashboard." } });
        return;
      }
      const [progress, exams] = await Promise.all([
        db.query<{ completed_lessons: number; minutes_studied: number; skills: Array<{ skill: string; lessons_completed: number; minutes_studied: number }> }>(
          "SELECT COALESCE(SUM(lessons_completed), 0)::int AS completed_lessons, COALESCE(SUM(minutes_studied), 0)::int AS minutes_studied, COALESCE(json_agg(json_build_object('skill', skill, 'lessonsCompleted', lessons_completed, 'minutesStudied', minutes_studied) ORDER BY skill), '[]'::json) AS skills FROM learner_progress WHERE learner_id = $1",
          [learnerId],
        ),
        db.query<{ completed_exams: number; in_progress_exams: number }>(
          "SELECT COUNT(*) FILTER (WHERE status IN ('submitted', 'evaluated'))::int AS completed_exams, COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress_exams FROM exam_attempts WHERE learner_id = $1",
          [learnerId],
        ),
      ]);
      response.json({
        progress: {
          completedLessons: progress.rows[0]?.completed_lessons ?? 0,
          minutesStudied: progress.rows[0]?.minutes_studied ?? 0,
          skills: progress.rows[0]?.skills ?? [],
        },
        exams: {
          completed: exams.rows[0]?.completed_exams ?? 0,
          inProgress: exams.rows[0]?.in_progress_exams ?? 0,
        },
        scoring: "practice_estimates_only",
      });
    } catch {
      response.status(500).json({ error: { code: "DASHBOARD_LOAD_FAILED", message: "Your learning dashboard could not be loaded." } });
    }
  });

  return router;
}
