import { createHash } from "node:crypto";
import { Router, type Request } from "express";
import type { Pool } from "pg";
type Queryable = Pick<Pool, "query">;
const COOKIE = "testora_session";
function tokenFrom(request: Request): string | null {
 const part=request.headers.cookie?.split(";").map(item=>item.trim()).find(item=>item.startsWith(COOKIE+"="));
 if(!part)return null; try{return decodeURIComponent(part.slice(COOKIE.length+1));}catch{return null;}
}
export function learnerAnalyticsRouter(db: Queryable | null): Router {
 const router=Router();
 router.get("/analytics",async(request,response)=>{
  const token=tokenFrom(request);
  if(!db){response.status(503).json({error:{code:"DATABASE_UNAVAILABLE",message:"Learning analytics are temporarily unavailable."}});return;}
  if(!token){response.status(401).json({error:{code:"UNAUTHENTICATED",message:"Sign in to view your learning analytics."}});return;}
  try{
   const session=await db.query<{learner_id:string}>("SELECT learner_id FROM learner_sessions WHERE token_hash=$1 AND expires_at>now() LIMIT 1",[createHash("sha256").update(token).digest("hex")]);
   const learnerId=session.rows[0]?.learner_id;
   if(!learnerId){response.status(401).json({error:{code:"UNAUTHENTICATED",message:"Sign in to view your learning analytics."}});return;}
   const [skillsResult,activityResult]=await Promise.all([
    db.query<{skill:string;total_lessons:number;completed_lessons:number;attempts:number;correct:number;last_practiced_at:Date|null}>(`WITH published AS (
      SELECT m.skill,COUNT(l.id)::int AS total_lessons FROM learning_modules m
      LEFT JOIN lessons l ON l.module_id=m.id AND l.is_published=true
      WHERE m.is_published=true AND m.skill IN ('reading','listening','writing','speaking') GROUP BY m.skill
     ), completions AS (SELECT skill,COUNT(*)::int AS completed_lessons FROM lesson_completions WHERE learner_id=$1 GROUP BY skill),
     attempts AS (SELECT m.skill,COUNT(*)::int AS attempts,COUNT(*) FILTER(WHERE a.is_correct)::int AS correct,MAX(a.attempted_at) AS last_practiced_at
      FROM lesson_attempts a JOIN lessons l ON l.id=a.lesson_id JOIN learning_modules m ON m.id=l.module_id
      WHERE a.learner_id=$1 GROUP BY m.skill)
     SELECT p.skill,p.total_lessons,COALESCE(c.completed_lessons,0)::int AS completed_lessons,
      COALESCE(a.attempts,0)::int AS attempts,COALESCE(a.correct,0)::int AS correct,a.last_practiced_at
     FROM published p LEFT JOIN completions c ON c.skill=p.skill LEFT JOIN attempts a ON a.skill=p.skill ORDER BY p.skill`,[learnerId]),
    db.query<{day:string;activities:number}>(`SELECT series.day::date::text AS day,COUNT(activity.activity_day)::int AS activities
     FROM generate_series(current_date-interval '13 days',current_date,interval '1 day') AS series(day)
     LEFT JOIN (
      SELECT attempted_at AS activity_day FROM lesson_attempts WHERE learner_id=$1 AND attempted_at>=current_date-interval '13 days'
      UNION ALL SELECT completed_at AS activity_day FROM lesson_completions WHERE learner_id=$1 AND completed_at>=current_date-interval '13 days'
     ) activity ON activity.activity_day::date=series.day::date
     GROUP BY series.day ORDER BY series.day`,[learnerId])
   ]);
   const skills=skillsResult.rows.map(item=>({skill:item.skill,totalLessons:item.total_lessons,completedLessons:item.completed_lessons,attempts:item.attempts,correct:item.correct,accuracy:item.attempts?Math.round(item.correct/item.attempts*100):null,lastPracticedAt:item.last_practiced_at}));
   const recommendations:Array<{skill:string;title:string;reason:string;basis:string}>=[];
   const weakest=skills.filter(item=>item.attempts>=3&&item.accuracy!==null).sort((a,b)=>(a.accuracy??100)-(b.accuracy??100))[0];
   const leastPracticed=skills.filter(item=>item.attempts===0&&item.completedLessons<item.totalLessons).sort((a,b)=>a.completedLessons-b.completedLessons)[0];
   if(weakest)recommendations.push({skill:weakest.skill,title:`Review ${weakest.skill} fundamentals`,reason:`Saved lesson practice accuracy is ${weakest.accuracy}% across ${weakest.attempts} attempts. Revisit explanations and retry a few questions.`,basis:"lesson_quick_check_accuracy"});
   if(leastPracticed)recommendations.push({skill:leastPracticed.skill,title:`Start a ${leastPracticed.skill} lesson`,reason:"There are no saved quick-check attempts for this skill yet.",basis:"no_saved_attempts"});
   if(!recommendations.length){const next=skills.find(item=>item.completedLessons<item.totalLessons);if(next)recommendations.push({skill:next.skill,title:`Continue ${next.skill} practice`,reason:"Continue with an unfinished lesson to build a more complete progress record.",basis:"incomplete_lessons"});}
   response.json({windowDays:14,skills,activity:activityResult.rows,recommendations,limitations:[
    "Accuracy is based only on saved lesson multiple-choice quick checks, not full TOEFL performance.",
    "Activity counts include saved lesson answers and lesson completions; time-on-task is not independently verified.",
    "Recommendations are simple rules based on available practice history, not AI or calibrated score predictions."
   ]});
  }catch{response.status(500).json({error:{code:"ANALYTICS_LOAD_FAILED",message:"Your learning analytics could not be loaded."}});}
 });
 return router;
}
