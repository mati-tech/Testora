import { createHash, randomUUID } from "node:crypto";
import { Router, type Request } from "express";
import type { Pool } from "pg";
import { z } from "zod";

type Queryable = Pick<Pool, "query">;
const COOKIE = "testora_session";
const submissionSchema = z.object({
  skill: z.enum(["writing", "speaking"]),
  responseText: z.string().trim().min(40).max(10000),
  consent: z.literal(true),
});
const idSchema = z.string().uuid();
const CONNECTORS = ["however", "therefore", "for example", "in addition", "because", "although", "as a result", "first", "finally"];

function tokenFrom(request: Request): string | null {
  const part = request.headers.cookie?.split(";").map((item) => item.trim()).find((item) => item.startsWith(COOKIE + "="));
  if (!part) return null;
  try { return decodeURIComponent(part.slice(COOKIE.length + 1)); } catch { return null; }
}
function hash(token: string): string { return createHash("sha256").update(token).digest("hex"); }

export function buildFormativeFeedback(skill: "writing" | "speaking", source: string) {
  const text = source.trim();
  const words = text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [];
  const sentences = text.split(/[.!?]+/u).map((part) => part.trim()).filter(Boolean);
  const paragraphs = text.split(/\n\s*\n/u).map((part) => part.trim()).filter(Boolean);
  const lower = text.toLocaleLowerCase();
  const connectors = CONNECTORS.filter((term) => new RegExp(`\\\\b${term.replaceAll(" ", "\\\\s+")}\\\\b`, "u").test(lower));
  const strengths: string[] = [];
  const nextSteps: string[] = [];

  if (sentences.length >= 3) strengths.push("Your response contains multiple complete thought units.");
  else nextSteps.push("Develop the response with several complete sentences, each adding a distinct idea.");
  if (connectors.length >= 2) strengths.push("You use linking language to signal relationships between ideas.");
  else nextSteps.push("Make relationships between claims and examples explicit with precise transitions.");
  if (skill === "writing") {
    if (paragraphs.length >= 2) strengths.push("Paragraph breaks help separate parts of the response.");
    else nextSteps.push("Consider separating the main point, supporting explanation, and conclusion into readable paragraphs.");
  } else {
    if (words.length >= 90) strengths.push("The transcript contains enough material to inspect development of ideas.");
    else nextSteps.push("Develop each point with a reason or concrete example; this transcript is relatively brief.");
  }
  if (words.length < 70) nextSteps.push("Add specific support so the reader or listener can follow how your ideas connect.");
  if (words.length > 650) nextSteps.push("Review for concision and remove repeated points that do not add new support.");
  if (strengths.length === 0) strengths.push("You have a starting response that can be developed with clearer structure and supporting detail.");

  return {
    kind: "formative_heuristic",
    skill,
    wordCount: words.length,
    sentenceCount: sentences.length,
    paragraphCount: paragraphs.length,
    strengths,
    nextSteps: [...new Set(nextSteps)],
    limitations: skill === "speaking"
      ? ["This text-only review cannot assess pronunciation, pace, pauses, intonation, or audio quality."]
      : ["This automated structure check does not verify factual accuracy, task relevance, grammar quality, or rubric-level performance."],
    score: null,
    scoreLabel: "No TOEFL score is generated.",
    disclaimer: "Formative coaching only. These heuristic observations are not AI evaluation, educator grading, or an official or estimated TOEFL score.",
  };
}

export function feedbackRouter(db: Queryable | null): Router {
  const router = Router();
  async function learnerId(request: Request): Promise<string | null> {
    const token = tokenFrom(request);
    if (!db || !token) return null;
    const result = await db.query<{ learner_id: string }>(
      "SELECT learner_id FROM learner_sessions WHERE token_hash=$1 AND expires_at>now() LIMIT 1",
      [hash(token)],
    );
    return result.rows[0]?.learner_id ?? null;
  }

  router.post("/feedback", async (request, response) => {
    const parsed = submissionSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ error: { code: "INVALID_FEEDBACK_REQUEST", message: "Choose writing or speaking, provide 40–10,000 characters, and explicitly consent to processing." } });
      return;
    }
    if (!db) {
      response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Feedback is temporarily unavailable." } });
      return;
    }
    try {
      const id = await learnerId(request);
      if (!id) {
        response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to request feedback." } });
        return;
      }
      const feedback = buildFormativeFeedback(parsed.data.skill, parsed.data.responseText);
      const saved = await db.query<{ id: string; created_at: Date }>(
        "INSERT INTO feedback_submissions (learner_id,skill,response_text,consented_at,feedback) VALUES ($1,$2,$3,now(),$4::jsonb) RETURNING id,created_at",
        [id, parsed.data.skill, parsed.data.responseText, JSON.stringify(feedback)],
      );
      response.status(201).json({ submission: { id: saved.rows[0]?.id, skill: parsed.data.skill, createdAt: saved.rows[0]?.created_at, feedback } });
    } catch {
      response.status(500).json({ error: { code: "FEEDBACK_SAVE_FAILED", message: "Your feedback request could not be saved." } });
    }
  });

  router.get("/feedback", async (request, response) => {
    if (!db) {
      response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Feedback history is temporarily unavailable." } });
      return;
    }
    try {
      const id = await learnerId(request);
      if (!id) {
        response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to view feedback history." } });
        return;
      }
      const result = await db.query(
        "SELECT id,skill,feedback,created_at FROM feedback_submissions WHERE learner_id=$1 ORDER BY created_at DESC LIMIT 20",
        [id],
      );
      response.json({ submissions: result.rows });
    } catch {
      response.status(500).json({ error: { code: "FEEDBACK_HISTORY_FAILED", message: "Feedback history could not be loaded." } });
    }
  });

  router.delete("/feedback/:submissionId", async (request, response) => {
    const parsed = idSchema.safeParse(request.params.submissionId);
    if (!parsed.success) {
      response.status(400).json({ error: { code: "INVALID_FEEDBACK_ID", message: "Choose a valid feedback submission." } });
      return;
    }
    if (!db) {
      response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Feedback storage is temporarily unavailable." } });
      return;
    }
    try {
      const id = await learnerId(request);
      if (!id) {
        response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Sign in to delete feedback." } });
        return;
      }
      const deleted = await db.query(
        "DELETE FROM feedback_submissions WHERE id=$1 AND learner_id=$2 RETURNING id",
        [parsed.data, id],
      );
      if (!deleted.rows[0]) {
        response.status(404).json({ error: { code: "FEEDBACK_NOT_FOUND", message: "This feedback submission was not found." } });
        return;
      }
      response.status(204).end();
    } catch {
      response.status(500).json({ error: { code: "FEEDBACK_DELETE_FAILED", message: "The feedback submission could not be deleted." } });
    }
  });
  return router;
}
