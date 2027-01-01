import { Router } from "express";
import type { Pool } from "pg";
import { z } from "zod";
type Queryable = Pick<Pool, "query">;
const slugSchema = z.string().regex(/^[a-z-]{2,40}$/);
export function curriculumRouter(db: Queryable | null): Router {
 const router = Router();
 router.get("/curriculum", async (_request,response) => {
  if (!db) { response.status(503).json({error:{code:"DATABASE_UNAVAILABLE",message:"Curriculum is temporarily unavailable."}}); return; }
  try { const result=await db.query("SELECT m.slug,m.title,m.skill,m.description,COUNT(l.id)::int AS lesson_count FROM learning_modules m LEFT JOIN lessons l ON l.module_id=m.id AND l.is_published=true WHERE m.is_published=true GROUP BY m.id ORDER BY m.position,m.title"); response.json({curriculumVersion:"2027.1",modules:result.rows}); }
  catch { response.status(500).json({error:{code:"CURRICULUM_LOAD_FAILED",message:"Curriculum could not be loaded."}}); }
 });
 router.get("/curriculum/:moduleSlug/lessons", async (request,response) => {
  const parsed=slugSchema.safeParse(request.params.moduleSlug);
  if (!parsed.success) { response.status(400).json({error:{code:"INVALID_MODULE",message:"Choose a valid learning module."}}); return; }
  if (!db) { response.status(503).json({error:{code:"DATABASE_UNAVAILABLE",message:"Lessons are temporarily unavailable."}}); return; }
  try { const result=await db.query("SELECT l.slug,l.title,l.content,l.position FROM lessons l JOIN learning_modules m ON m.id=l.module_id WHERE m.slug=$1 AND m.is_published=true AND l.is_published=true ORDER BY l.position",[parsed.data]); response.json({moduleSlug:parsed.data,lessons:result.rows}); }
  catch { response.status(500).json({error:{code:"LESSONS_LOAD_FAILED",message:"Lessons could not be loaded."}}); }
 });
 return router;
}
