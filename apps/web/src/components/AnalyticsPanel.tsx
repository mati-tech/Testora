import { useEffect,useState } from "react";
import { ArrowRight,BarChart3,Lightbulb,RefreshCw } from "lucide-react";
type SkillMetric={skill:string;totalLessons:number;completedLessons:number;attempts:number;correct:number;accuracy:number|null};
type Analytics={skills:SkillMetric[];activity:Array<{day:string;activities:number}>;recommendations:Array<{skill:string;title:string;reason:string;basis:string}>;limitations:string[]};
export function AnalyticsPanel({apiBase,isAuthenticated,onOpenSkill}:{apiBase?:string;isAuthenticated:boolean;onOpenSkill:(skill:string)=>void}){
 const[data,setData]=useState<Analytics|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const load=async()=>{if(!apiBase||!isAuthenticated)return;setBusy(true);setError("");try{const response=await fetch(`${apiBase}/api/v1/analytics`,{credentials:"include"});if(!response.ok)throw new Error("Analytics are temporarily unavailable.");setData(await response.json() as Analytics);}catch(reason){setError(reason instanceof Error?reason.message:"Analytics could not be loaded.");}finally{setBusy(false);}};
 useEffect(()=>{void load();},[apiBase,isAuthenticated]);
 if(!isAuthenticated)return <section className="panel analytics-panel"><div className="kicker">YOUR LEARNING DATA</div><h3>Progress insights</h3><p>Sign in to see practice trends and suggestions based on your saved learning activity.</p></section>;
 return <section className="panel analytics-panel"><div className="analytics-heading"><div><div className="kicker">YOUR LEARNING DATA</div><h3>Progress insights</h3></div><button className="link-button" onClick={()=>void load()} disabled={busy}><RefreshCw size={13}/>{busy?"Updating…":"Refresh"}</button></div>
 {error&&<p className="analytics-error" role="status">{error}</p>}
 {data&&<><div className="analytics-skill-grid">{data.skills.map(item=><article className="analytics-skill" key={item.skill}><div><b>{item.skill}</b><span>{item.completedLessons}/{item.totalLessons} lessons</span></div><div className="analytics-bar"><i style={{width:`${item.totalLessons?Math.min(100,item.completedLessons/item.totalLessons*100):0}%`}}/></div><small>{item.attempts?`${item.accuracy}% quick-check accuracy · ${item.attempts} attempts`:"No saved quick-check attempts yet"}</small></article>)}</div>
 <div className="analytics-recommendations"><div className="analytics-subhead"><Lightbulb size={16}/><b>Suggested next steps</b></div>{data.recommendations.length?data.recommendations.map(item=><article className="analytics-recommendation" key={item.skill}><span><b>{item.title}</b><small>{item.reason}</small></span><button aria-label={`Open ${item.skill} lessons`} onClick={()=>onOpenSkill(item.skill)}><ArrowRight size={16}/></button></article>):<p className="analytics-empty">Complete a few lessons to unlock useful practice suggestions.</p>}</div>
 <p className="analytics-note"><BarChart3 size={13}/> Activity and accuracy use saved lesson practice only. These are learning signals, not TOEFL score predictions.</p></>}
 {!data&&!error&&<p className="analytics-empty">Loading your learning insights…</p>}
 </section>;
}
