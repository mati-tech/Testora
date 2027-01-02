import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, FileText, LockKeyhole, Play, Send, ShieldCheck } from "lucide-react";

type Exam = { id: string; exam_number: number; title: string; format_version: string; section_count: number; duration_seconds: number };
type Question = { id: string; type: string; prompt: unknown; points: number | null; position: number };
type SavedResponse = { questionId: string; response: unknown };
type Section = { id: string; skill: string; position: number; durationSeconds: number | null; startedAt: string | null; submittedAt: string | null; questions: Question[]; responses: SavedResponse[] };
type AttemptSummary = { id: string; status: string; started_at: string; submitted_at: string | null; title: string; exam_number: number };
type Attempt = { id: string; status: string; started_at: string; submitted_at: string | null; title: string; exam_number: number; sections: Section[] };
type Props = { apiBase: string | undefined; isAuthenticated: boolean; onSignIn: () => void };
const questionOptions = (value: unknown): string[] => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const prompt = value as Record<string, unknown>;
  const raw = Array.isArray(prompt.options) ? prompt.options : Array.isArray(prompt.choices) ? prompt.choices : [];
  return raw.map(option => {
    if (typeof option === "string") return option;
    if (option && typeof option === "object") {
      const item = option as Record<string, unknown>;
      return String(item.text ?? item.label ?? item.content ?? "");
    }
    return "";
  }).filter(Boolean);
};
const questionStem = (value: unknown): unknown => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const prompt = value as Record<string, unknown>;
  return Object.fromEntries(Object.entries(prompt).filter(([key]) => key !== "options" && key !== "choices"));
};
const pretty = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(pretty).filter(Boolean).join("\n");
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const preferred = ["text", "instruction", "passage", "question", "title", "content", "description"];
    const parts = preferred.filter(k => obj[k] !== undefined).map(k => pretty(obj[k]));
    return parts.length ? parts.join("\n\n") : JSON.stringify(value, null, 2);
  }
  return String(value);
};
const duration = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2,"0")}:${Math.max(0,seconds % 60).toString().padStart(2,"0")}`;

export function ExamPanel({ apiBase, isAuthenticated, onSignIn }: Props) {
  const [exams, setExams] = useState<Exam[]>([]);
  const [history, setHistory] = useState<AttemptSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string,string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string,boolean>>({});
  const [remaining, setRemaining] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [finished, setFinished] = useState(false);
  const [notice, setNotice] = useState("");

  const loadExams = async () => {
    if (!apiBase) { setError("The exam service is not configured yet."); setLoading(false); return; }
    try {
      const response = await fetch(`${apiBase}/api/v1/exams`, { credentials:"include" });
      if (!response.ok) throw new Error(response.status===503 ? "The exam service is temporarily unavailable." : "Could not load the exam library.");
      const data = await response.json() as { exams: Exam[] };
      setExams(data.exams);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load exams."); }
    finally { setLoading(false); }
  };
  const loadHistory = async () => {
    if (!apiBase || !isAuthenticated) { setHistory([]); return; }
    try {
      const response = await fetch(`${apiBase}/api/v1/exam-attempts`, { credentials:"include" });
      if (!response.ok) return;
      const data = await response.json() as { attempts: AttemptSummary[] };
      setHistory(data.attempts);
    } catch { setHistory([]); }
  };
  useEffect(() => { void loadExams(); void loadHistory(); }, [apiBase, isAuthenticated]);

  const section = attempt?.sections[sectionIndex];
  const questions = section?.questions ?? [];
  const answeredCount = questions.filter(q => (answers[q.id] ?? "").trim().length > 0).length;
  const timedOut = Boolean(section?.durationSeconds && section.startedAt && remaining === 0);

  useEffect(() => {
    if (!section?.startedAt || !section.durationSeconds || section.submittedAt) { setRemaining(0); return; }
    const tick = () => setRemaining(Math.max(0, Math.ceil((new Date(section.startedAt as string).getTime() + section.durationSeconds! * 1000 - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [section?.id, section?.startedAt, section?.durationSeconds, section?.submittedAt]);

  const resumeAttempt = async (attemptId: string) => {
    setError("");
    try {
      const response = await fetch(`${apiBase}/api/v1/exam-attempts/${attemptId}`, { credentials:"include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Could not resume this attempt.");
      const loaded = data.attempt as Attempt;
      setAttempt(loaded);
      const firstStarted = loaded.sections.findIndex(s => Boolean(s.startedAt));
      setSectionIndex(firstStarted >= 0 ? firstStarted : 0);
      setAnswers(Object.fromEntries(loaded.sections.flatMap(s => s.responses.map(r => [r.questionId, typeof r.response === "string" ? r.response : JSON.stringify(r.response)]))));
      setSaved(Object.fromEntries(loaded.sections.flatMap(s => s.responses.map(r => [r.questionId,true]))));
      setFinished(loaded.status === "submitted");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not resume attempt."); }
  };
  const startAttempt = async (exam: Exam) => {
    if (!isAuthenticated) { onSignIn(); return; }
    setError(""); setNotice(""); setAnswers({}); setSaved({}); setFinished(false);
    try {
      const response = await fetch(`${apiBase}/api/v1/exams/${exam.id}/attempts`, { method:"POST", credentials:"include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Could not start this exam.");
      const attemptId = data.attempt.id as string;
      if (data.attempt.firstSectionId) {
        await startSection(attemptId, data.attempt.firstSectionId as string);
      } else {
        const loaded = await fetch(`${apiBase}/api/v1/exam-attempts/${attemptId}`, { credentials:"include" });
        const payload = await loaded.json();
        if (!loaded.ok) throw new Error(payload.error?.message ?? "Could not open this attempt.");
        setAttempt(payload.attempt as Attempt);
      }
      setSectionIndex(0);
      void loadHistory();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not start the exam."); }
  };
  const startSection = async (attemptId: string, sectionId: string) => {
    const response = await fetch(`${apiBase}/api/v1/exam-attempts/${attemptId}/sections/${sectionId}/start`, { method:"POST", credentials:"include" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message ?? "Could not start section.");
    const loaded = await fetch(`${apiBase}/api/v1/exam-attempts/${attemptId}`, { credentials:"include" });
    const payload = await loaded.json();
    if (!loaded.ok) throw new Error(payload.error?.message ?? "Could not load section questions.");
    const loadedAttempt = payload.attempt as Attempt;
    setAttempt(loadedAttempt);
    setAnswers(current => ({ ...Object.fromEntries(loadedAttempt.sections.flatMap(s => s.responses.map(r => [r.questionId, typeof r.response === "string" ? r.response : JSON.stringify(r.response)]))), ...current }));
    setSaved(current => ({ ...Object.fromEntries(loadedAttempt.sections.flatMap(s => s.responses.map(r => [r.questionId,true]))), ...current }));
  };
  const saveAnswer = async (questionId: string) => {
    if (!attempt) return;
    setSaving(questionId); setNotice("");
    try {
      const response = await fetch(`${apiBase}/api/v1/exam-attempts/${attempt.id}/responses/${questionId}`, { method:"PUT", credentials:"include", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ response: answers[questionId] ?? "" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Could not save your response.");
      setSaved(current => ({ ...current, [questionId]:true }));
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not save response."); }
    finally { setSaving(null); }
  };
  const goSection = async (nextIndex: number) => {
    if (!attempt || nextIndex<0 || nextIndex>=attempt.sections.length) return;
    try {
      const next = attempt.sections[nextIndex];
      if (!next) return;
      if (!next.startedAt) await startSection(attempt.id, next.id);
      setSectionIndex(nextIndex); setNotice("");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not open section."); }
  };
  const submit = async () => {
    if (!attempt) return;
    setSubmitting(true); setNotice("");
    try {
      const response = await fetch(`${apiBase}/api/v1/exam-attempts/${attempt.id}/submit`, { method:"POST", credentials:"include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Could not submit exam.");
      setFinished(true); setAttempt(current => current ? { ...current, status:"submitted", submitted_at:data.attempt.submitted_at } : current); void loadHistory();
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not submit exam."); }
    finally { setSubmitting(false); }
  };

  if (attempt && finished) return <section className="exam-workspace"><div className="exam-finish"><CheckCircle2 size={42}/><div className="kicker">ATTEMPT SUBMITTED</div><h2>Nice work. Your practice attempt is saved.</h2><p>Your answers have been stored. Scoring and detailed review will be added in a later milestone. This is not an official TOEFL score.</p><button className="button primary" onClick={()=>{setAttempt(null);setFinished(false);setAnswers({});setSaved({});}}>Back to exam library</button></div></section>;

  if (attempt && !section && !finished) return <section className="exam-workspace"><div className="exam-empty"><LockKeyhole size={25}/><b>This exam has no available sections yet.</b><p>The exam blueprint needs reviewed sections before learners can take it.</p><button className="button outline" onClick={()=>setAttempt(null)}>Back to exam library</button></div></section>;

  if (attempt && section) return <section className="exam-workspace">
    <div className="exam-work-head"><button className="link-button" onClick={()=>{setAttempt(null);setAnswers({});setSaved({});setNotice("");}}><ArrowLeft size={15}/> Exam library</button><span className="exam-attempt-state">Attempt in progress · Practice only</span></div>
    <div className="exam-session-title"><div><div className="kicker">PRACTICE TEST {String(attempt.exam_number).padStart(2,"0")}</div><h2>{attempt.title}</h2><p>Section {sectionIndex+1} of {attempt.sections.length} · {section.skill}</p></div><div className={remaining<=60?"exam-timer urgent":"exam-timer"}><Clock3 size={17}/><span><b>{duration(remaining)}</b><small>{section.durationSeconds ? (remaining===0?"Time expired":"Time remaining") : "No time limit"}</small></span></div></div>
    <div className="exam-section-tabs">{attempt.sections.map((s,i)=><button key={s.id} className={i===sectionIndex?"active":""} onClick={()=>void goSection(i)}>{s.skill}<span>{s.startedAt?"Started":"Not started"}</span></button>)}</div>
    <div className="exam-question-panel"><div className="exam-question-head"><span>QUESTIONS · {questions.length}</span><span>{answeredCount} answered</span></div>
      {questions.length===0?<div className="exam-empty"><LockKeyhole size={23}/><b>No published questions in this section yet.</b><p>Exam questions will appear here after the content has been reviewed and published.</p></div>:questions.map((q,i)=><article className="exam-question" key={q.id}><div className="exam-question-label">QUESTION {i+1} <span>{q.type}</span></div><div className="exam-prompt">{pretty(questionStem(q.prompt))}</div>{questionOptions(q.prompt).length>0?<fieldset className="exam-choice-list" aria-label={`Answer choices for question ${i+1}`}>{questionOptions(q.prompt).map((option,optionIndex)=><label className={answers[q.id]===option?`exam-choice selected`:"exam-choice"} key={optionIndex}><input type="radio" name={q.id} value={option} checked={answers[q.id]===option} onChange={()=>{setAnswers(current=>({...current,[q.id]:option}));setSaved(current=>({...current,[q.id]:false}));}}/><span className="exam-choice-letter">{String.fromCharCode(65+optionIndex)}</span><span>{option}</span></label>)}</fieldset>:<textarea value={answers[q.id]??""} onChange={e=>{setAnswers(current=>({...current,[q.id]:e.target.value}));setSaved(current=>({...current,[q.id]:false}));}} placeholder="Write your response here…" rows={4}/>}<div className="exam-answer-actions"><span>{saved[q.id]?"Saved to your attempt":"Not saved yet"}</span><button className="button outline" disabled={saving===q.id || !apiBase || !section.startedAt || timedOut} onClick={()=>void saveAnswer(q.id)}>{saving===q.id?"Saving…":"Save response"}</button></div></article>)}
    </div>
    {notice&&<p className="exam-notice" role="alert">{notice}</p>}
    <div className="exam-controls"><button className="button outline" disabled={sectionIndex===0} onClick={()=>void goSection(sectionIndex-1)}>Previous section</button>{sectionIndex<attempt.sections.length-1?<button className="button primary" onClick={()=>void goSection(sectionIndex+1)}>Next section <ArrowRight size={15}/></button>:<button className="button primary" disabled={submitting} onClick={()=>void submit()}>{submitting?"Submitting…":"Submit attempt"} <Send size={15}/></button>}</div>
    <p className="disclaimer"><ShieldCheck size={15}/> Practice experience only. No official TOEFL score is provided.</p>
  </section>;

  return <section className="exam-library"><div className="exam-hero"><div><div className="kicker">YOUR PRACTICE LIBRARY</div><h2>Ten steps closer to ready.</h2><p>Start a published practice exam. Your attempt and saved responses are linked to your learner account.</p></div><div className="exam-count"><FileText size={28}/><b>{exams.length||"—"}</b></div></div>
    {isAuthenticated&&history.length>0&&<div className="exam-history"><div className="exam-history-head"><b>Recent attempts</b><span>Resume an unfinished practice test</span></div>{history.map(item=><div className="exam-history-row" key={item.id}><span><b>Practice test {String(item.exam_number).padStart(2,"0")}</b><small>{new Date(item.started_at).toLocaleDateString()} · {item.status==="in_progress"?"In progress":item.status}</small></span>{item.status==="in_progress"?<button className="button outline" onClick={()=>void resumeAttempt(item.id)}>Resume <ArrowRight size={14}/></button>:<span className="exam-history-status">{item.status==="submitted"?"Submitted":item.status}</span>}</div>)}</div>}
    {!isAuthenticated&&<div className="exam-auth-note"><LockKeyhole size={17}/> Sign in to start an exam and save your answers. <button className="link-button" onClick={onSignIn}>Sign in</button></div>}
    {loading?<p className="exam-loading">Loading published exams…</p>:error?<div className="exam-empty"><p>{error}</p><button className="button outline" onClick={()=>{setLoading(true);setError("");void loadExams();}}>Try again</button></div>:exams.length===0?<div className="exam-empty"><LockKeyhole size={25}/><b>No exams have been published yet.</b><p>The exam library will show available tests after original practice content is reviewed and published.</p></div>:<div className="exam-grid">{exams.map(e=><article className="exam-card ready" key={e.id}><div><b>{String(e.exam_number).padStart(2,"0")}</b><label>Published</label></div><h3>{e.title}</h3><p>{e.section_count} sections · {Math.round(e.duration_seconds/60)} min</p><footer><span>Practice estimate only</span><button aria-label={`Start ${e.title}`} onClick={()=>void startAttempt(e)}><Play size={16}/></button></footer></article>)}</div>}
    <p className="disclaimer"><ShieldCheck size={15}/> Independent practice resources and estimated scores, not official TOEFL content or scores.</p>
  </section>;
}
