import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import { z } from "zod";
import { database, checkDatabase } from "./lib/database.js";
import { learnerRouter } from "./routes/learner.js";
import { curriculumRouter } from "./routes/curriculum.js";
import { practiceRouter } from "./routes/practice.js";
import { examRouter } from "./routes/exams.js";
import { feedbackRouter } from "./routes/feedback.js";
import { learnerAnalyticsRouter } from "./routes/analytics.js";
import type { Pool } from "pg";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
});

export function createApp(options: { database?: Pool | null } = {}) {
  const env = envSchema.parse({ NODE_ENV: process.env.NODE_ENV, WEB_ORIGIN: process.env.WEB_ORIGIN, TRUST_PROXY_HOPS: process.env.TRUST_PROXY_HOPS });
  const db = options.database === undefined ? database : options.database;
  const app = express();

  // Trust only the explicitly configured number of reverse-proxy hops.
  app.set("trust proxy", env.TRUST_PROXY_HOPS);
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true, methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"], allowedHeaders: ["Content-Type"] }));
  app.use(express.json({ limit: "1mb" }));
  // Learner-specific API responses must never be stored by browsers or shared caches.
  app.use("/api/v1", (_request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Pragma", "no-cache");
    next();
  });
  app.use((request, response, next) => {
    const isMutation = ["POST", "PATCH", "PUT", "DELETE"].includes(request.method);
    const origin = request.headers.origin;
    if (isMutation && origin && origin !== env.WEB_ORIGIN) {
      response.status(403).json({ error: { code: "ORIGIN_NOT_ALLOWED", message: "This request origin is not allowed." } });
      return;
    }
    next();
  });
  app.get("/healthz", (_request, response) => response.status(200).json({ status: "ok", service: "testora-api" }));
  app.get("/readyz", async (_request, response) => {
    const ready = db ? (db === database ? await checkDatabase() : await db.query("SELECT 1").then(() => true).catch(() => false)) : false;
    response.status(ready ? 200 : 503).json({ status: ready ? "ready" : "not_ready", database: ready ? "connected" : "unavailable" });
  });
  app.get("/api/v1/meta", (_request, response) => response.json({ name: "Testora API", version: "0.3.0", scoring: "practice_estimates_only", examContent: "not_yet_published" }));
  app.use("/api/v1", learnerRouter(db));
  app.use("/api/v1", curriculumRouter(db));
  app.use("/api/v1", practiceRouter(db));
  app.use("/api/v1", examRouter(db));
  app.use("/api/v1", feedbackRouter(db));
  app.use("/api/v1", learnerAnalyticsRouter(db));
  app.use((_request, response) => response.status(404).json({ error: { code: "NOT_FOUND", message: "The requested resource was not found." } }));

  const errors: ErrorRequestHandler = (error, _request, response, _next) => {
    void _next;
    if (typeof error === "object" && error !== null && "type" in error && error.type === "entity.too.large") {
      response.status(413).json({ error: { code: "REQUEST_TOO_LARGE", message: "The request body exceeds the 1 MB limit." } });
      return;
    }
    if (typeof error === "object" && error !== null && "type" in error && error.type === "entity.parse.failed") {
      response.status(400).json({ error: { code: "INVALID_JSON", message: "The request body must contain valid JSON." } });
      return;
    }
    if (env.NODE_ENV !== "production") console.error(error);
    response.status(500).json({ error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred." } });
  };
  app.use(errors);
  return app;
}
