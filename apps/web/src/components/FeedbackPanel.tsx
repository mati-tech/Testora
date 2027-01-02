import { useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, Trash2 } from "lucide-react";

type Skill = "writing" | "speaking";
type Feedback = {
  kind: string;
  wordCount: number;
  sentenceCount: number;
  paragraphCount: number;
  strengths: string[];
  nextSteps: string[];
  limitations: string[];
  score: null;
  scoreLabel: string;
  disclaimer: string;
};
type Entry = { id: string; skill: Skill; created_at: string; feedback: Feedback };

export function FeedbackPanel({ apiBase, skill, isAuthenticated, onSignIn }: {
  apiBase?: string;
  skill: Skill;
  isAuthenticated: boolean;
  onSignIn: () => void;
}) {
  const [text, setText] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [history, setHistory] = useState<Entry[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);

  const loadHistory = async () => {
    if (!apiBase || !isAuthenticated) return;
    setHistoryBusy(true);
    try {
      const response = await fetch(`${apiBase}/api/v1/feedback`, { credentials: "include" });
      if (!response.ok) throw new Error("Feedback history is unavailable.");
      const data = await response.json() as { submissions: Entry[] };
      setHistory(data.submissions);
    } catch { setMessage("Feedback history could not be loaded."); }
    finally { setHistoryBusy(false); }
  };
  useEffect(() => { void loadHistory(); }, [apiBase, isAuthenticated]);

  const submit = async () => {
    if (!apiBase || !isAuthenticated || !consent || text.trim().length < 40) return;
    setBusy(true);
    setMessage("");
    setFeedback(null);
    try {
      const response = await fetch(`${apiBase}/api/v1/feedback`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skill, responseText: text.trim(), consent: true }),
      });
      const data = await response.json() as { submission?: { feedback: Feedback }; error?: { message?: string } };
      if (!response.ok || !data.submission) throw new Error(data.error?.message ?? "Feedback could not be created.");
      setFeedback(data.submission.feedback);
      setText("");
      setConsent(false);
      await loadHistory();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Feedback could not be created."); }
    finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    if (!apiBase) return;
    try {
      const response = await fetch(`${apiBase}/api/v1/feedback/${id}`, { method: "DELETE", credentials: "include" });
      if (!response.ok) throw new Error();
      setHistory((items) => items.filter((item) => item.id !== id));
      setMessage("Feedback submission deleted.");
    } catch { setMessage("That submission could not be deleted."); }
  };

  return <section className="feedback-panel panel">
    <div className="kicker">REFLECT AND IMPROVE</div>
    <h2>Writing &amp; speaking feedback</h2>
    <p className="feedback-intro">Submit a written response or a speaking transcript for transparent, formative structure observations. This first version uses simple text heuristics, not an AI model or TOEFL scoring.</p>
    {!isAuthenticated ? <div className="feedback-gate"><p>Sign in to save and manage your feedback submissions.</p><button className="button primary" onClick={onSignIn}>Sign in to continue</button></div> : <>
      <label className="feedback-label" htmlFor={`feedback-${skill}`}>Your {skill} response or transcript</label>
      <textarea id={`feedback-${skill}`} value={text} onChange={(event) => setText(event.target.value)} minLength={40} maxLength={10000} placeholder={skill === "writing" ? "Paste your original written response here…" : "Paste a transcript of your spoken response here…"} />
      <div className="feedback-compose-meta"><span>{text.trim().length} / 10,000 characters · minimum 40</span><span>{skill === "speaking" ? "Transcript only; no audio analysis" : "Text structure review"}</span></div>
      <label className="feedback-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> I consent to storing this response and its formative feedback in my account. I can delete this submission later.</label>
      <button className="button primary" disabled={busy || !consent || text.trim().length < 40} onClick={() => void submit()}>{busy ? <><LoaderCircle size={15}/> Reviewing…</> : "Review my response"}</button>
      {message && <p className="feedback-status" role="status">{message}</p>}
      {feedback && <div className="feedback-result" aria-live="polite"><div className="feedback-result-head"><CheckCircle2 size={18}/><b>Formative observations</b></div><p>{feedback.wordCount} words · {feedback.sentenceCount} sentences · {feedback.paragraphCount} paragraphs</p><h3>What is working</h3><ul>{feedback.strengths.map((item) => <li key={item}>{item}</li>)}</ul><h3>Next steps</h3><ul>{feedback.nextSteps.map((item) => <li key={item}>{item}</li>)}</ul>{feedback.limitations.map((item) => <p className="feedback-limitation" key={item}>{item}</p>)}<small>{feedback.disclaimer} {feedback.scoreLabel}</small></div>}
      <div className="feedback-history"><div className="feedback-history-head"><h3>Previous submissions</h3><button className="link-button" onClick={() => void loadHistory()} disabled={historyBusy}>{historyBusy ? "Loading…" : "Refresh"}</button></div>
        {history.filter((item) => item.skill === skill).length === 0 ? <p className="feedback-empty">No saved {skill} feedback yet.</p> : history.filter((item) => item.skill === skill).map((item) => <article className="feedback-history-item" key={item.id}><span><b>{new Date(item.created_at).toLocaleString()}</b><small>{item.feedback.wordCount} words · formative only</small></span><button aria-label="Delete feedback submission" title="Delete submission" onClick={() => void remove(item.id)}><Trash2 size={15}/></button></article>)}
      </div>
    </>}
  </section>;
}
