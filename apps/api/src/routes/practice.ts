import { createHash } from "node:crypto";
import { Router, type Request } from "express";
import type { Pool } from "pg";
import { z } from "zod";

type Queryable = Pick<Pool, "query">;
const attemptSchema = z.object({
  selectedIndex: z.number().int().min(0).max(25),
  durationSeconds: z.number().int().min(0).max(7200).default(0),
});
const completionSchema = z.object({
  minutesSpent: z.number().int().min(0).max(600).default(0),
});
const COOKIE = "testora_session";

function sessionToken(request: Request): string | null {
  const value = request.headers.cookie?.split(";").map((part) => part.trim()).find((part) => part.startsWith(COOKIE + "="));
  if (!value) return null;
  try { return decodeURIComponent(value.slice(COOKIE.length + 1)); } catch { return null; }
}
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function practiceRouter(db: Queryable | null): Router {
  const router = Router();

  async function learnerId(request: Request): Promise<string | null> {
    const token = sessionToken(request);
    if (!db || !token) return null;
    const result = await db.query<{ learner_id: string }>(
      "SELECT learner_id FROM learner_sessions WHERE token_hash = $1 AND expires_at > now() LIMIT 1",
      [hashToken(token)],
    );
    return result.rows[0]?.learner_id ?? null;
  }

  router.post("/lessons/:lessonSlug/attempts", async (request, response) => {
    const parsed = attemptSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: { code: "INVALID_ATTEMPT", message: "Choose a valid answer and duration." } });
      return;
    }
    if (!db) {
      response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Practice is temporarily unavailable." } });
      return;
    }
    try {
      const id = await learnerId(request);
      if (!id) {
        response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to save practice." } });
        return;
      }
      const lesson = await db.query<{ id: string; correct_index: number }>(
        "SELECT l.id, (l.content->'practice'->>'correctIndex')::int AS correct_index FROM lessons l JOIN learning_modules m ON m.id = l.module_id WHERE l.slug = $1 AND l.is_published = true AND m.is_published = true LIMIT 1",
        [request.params.lessonSlug],
      );
      const item = lesson.rows[0];
      if (!item || !Number.isInteger(item.correct_index)) {
        response.status(404).json({ error: { code: "LESSON_NOT_FOUND", message: "This published lesson was not found." } });
        return;
      }
      const correct = parsed.data.selectedIndex === item.correct_index;
      const saved = await db.query<{ id: string; attempted_at: Date }>(
        "INSERT INTO lesson_attempts (learner_id, lesson_id, selected_index, is_correct, duration_seconds) VALUES ($1, $2, $3, $4, $5) RETURNING id, attempted_at",
        [id, item.id, parsed.data.selectedIndex, correct, parsed.data.durationSeconds],
      );
      response.status(201).json({ attempt: { id: saved.rows[0]?.id, correct, correctIndex: item.correct_index, attemptedAt: saved.rows[0]?.attempted_at } });
    } catch {
      response.status(500).json({ error: { code: "ATTEMPT_SAVE_FAILED", message: "Your answer could not be saved." } });
    }
  });

  router.post("/lessons/:lessonSlug/complete", async (request, response) => {
    const parsed = completionSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      response.status(400).json({ error: { code: "INVALID_COMPLETION", message: "Enter a valid study duration." } });
      return;
    }
    if (!db) {
      response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Progress is temporarily unavailable." } });
      return;
    }
    try {
      const id = await learnerId(request);
      if (!id) {
        response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to save lesson completion." } });
        return;
      }
      const lesson = await db.query<{ id: string; skill: string }>(
        "SELECT l.id, m.skill FROM lessons l JOIN learning_modules m ON m.id = l.module_id WHERE l.slug = $1 AND l.is_published = true AND m.is_published = true LIMIT 1",
        [request.params.lessonSlug],
      );
      const item = lesson.rows[0];
      if (!item) {
        response.status(404).json({ error: { code: "LESSON_NOT_FOUND", message: "This published lesson was not found." } });
        return;
      }
      const inserted = await db.query<{ lesson_id: string }>(
        "INSERT INTO lesson_completions (learner_id, lesson_id, skill, minutes_spent) VALUES ($1, $2, $3, $4) ON CONFLICT (learner_id, lesson_id) DO NOTHING RETURNING lesson_id",
        [id, item.id, item.skill, parsed.data.minutesSpent],
      );
      if (inserted.rowCount) {
        await db.query(
          "INSERT INTO learner_progress (learner_id, skill, lessons_completed, minutes_studied, updated_at) VALUES ($1, $2, 1, $3, now()) ON CONFLICT (learner_id, skill) DO UPDATE SET lessons_completed = learner_progress.lessons_completed + 1, minutes_studied = learner_progress.minutes_studied + EXCLUDED.minutes_studied, updated_at = now()",
          [id, item.skill, parsed.data.minutesSpent],
        );
      }
      const totals = await db.query<{ completed_lessons: number; minutes_studied: number }>(
        "SELECT COUNT(*)::int AS completed_lessons, COALESCE(SUM(minutes_spent), 0)::int AS minutes_studied FROM lesson_completions WHERE learner_id = $1",
        [id],
      );
      response.status(inserted.rowCount ? 201 : 200).json({
        completed: true,
        newlyCompleted: Boolean(inserted.rowCount),
        progress: { completedLessons: totals.rows[0]?.completed_lessons ?? 0, minutesStudied: totals.rows[0]?.minutes_studied ?? 0 },
      });
    } catch {
      response.status(500).json({ error: { code: "COMPLETION_SAVE_FAILED", message: "Lesson completion could not be saved." } });
    }
  });

  return router;
}
