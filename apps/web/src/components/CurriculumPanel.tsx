import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, LoaderCircle } from "lucide-react";

type Practice = { prompt: string; options: string[]; correctIndex: number; rationale: string };
type Lesson = { slug: string; title: string; content: { summary: string; body: string; objectives: string[]; practice: Practice } };
type Props = { apiBase: string | undefined; skill: string; isAuthenticated: boolean; onProgressChanged: () => void; onBack: () => void };
const slugs: Record<string, string> = { Reading: "reading", Listening: "listening", Writing: "writing", Speaking: "speaking" };

export function CurriculumPanel({ apiBase, skill, isAuthenticated, onProgressChanged, onBack }: Props) {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selected, setSelected] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    if (!apiBase) {
      setLoading(false);
      setError(true);
      return;
    }
    fetch(apiBase + "/api/v1/curriculum/" + slugs[skill] + "/lessons")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load lessons");
        return await response.json() as { lessons: Lesson[] };
      })
      .then((data) => {
        if (active) {
          setLessons(data.lessons);
          setSelected(0);
          setAnswer(null);
          setFeedback(null);
          setCompleted(false);
          startedAt.current = Date.now();
        }
      })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [apiBase, skill]);

  const lesson = lessons[selected];
  const chooseLesson = (index: number) => {
    setSelected(index);
    setAnswer(null);
    setFeedback(null);
    setCompleted(false);
    startedAt.current = Date.now();
  };

  const saveAnswer = async () => {
    if (!apiBase || !lesson || answer === null || !isAuthenticated) return;
    setSaving(true);
    setFeedback(null);
    try {
      const response = await fetch(apiBase + "/api/v1/lessons/" + encodeURIComponent(lesson.slug) + "/attempts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedIndex: answer, durationSeconds: Math.min(7200, Math.floor((Date.now() - startedAt.current) / 1000)) }),
      });
      const data = await response.json() as { attempt?: { correct: boolean }; error?: { message: string } };
      if (!response.ok || !data.attempt) throw new Error(data.error?.message ?? "Answer could not be saved.");
      setFeedback(data.attempt.correct ? "Correct — your answer has been saved." : "Answer saved. Review the explanation and try another lesson.");
    } catch (cause) {
      setFeedback(cause instanceof Error ? cause.message : "Answer could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const completeLesson = async () => {
    if (!apiBase || !lesson || !isAuthenticated) return;
    setSaving(true);
    setFeedback(null);
    try {
      const minutesSpent = Math.min(600, Math.floor((Date.now() - startedAt.current) / 60000));
      const response = await fetch(apiBase + "/api/v1/lessons/" + encodeURIComponent(lesson.slug) + "/complete", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minutesSpent }),
      });
      const data = await response.json() as { completed?: boolean; newlyCompleted?: boolean; error?: { message: string } };
      if (!response.ok || !data.completed) throw new Error(data.error?.message ?? "Completion could not be saved.");
      setCompleted(true);
      setFeedback(data.newlyCompleted ? "Lesson completed and progress saved." : "This lesson was already marked complete.");
      onProgressChanged();
    } catch (cause) {
      setFeedback(cause instanceof Error ? cause.message : "Completion could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="panel curriculum-panel">
      <div className="curriculum-heading">
        <span>
          <div className="kicker">GUIDED {skill.toUpperCase()} CURRICULUM</div>
          <h2>{skill}: learn and practice</h2>
          <p>Original learning resources · Curriculum 2027.1</p>
        </span>
        <button className="button outline" onClick={onBack}><ArrowLeft size={15} /> Study plan</button>
      </div>
      {loading ? (
        <p className="curriculum-state"><LoaderCircle size={18} /> Loading lessons…</p>
      ) : error ? (
        <div className="notice"><BookOpen size={18} /> Lessons could not be loaded. Check the API connection and try again.</div>
      ) : lessons.length === 0 ? (
        <div className="notice">No published lessons are available in this module yet.</div>
      ) : !lesson ? (
        <div className="notice">This lesson is unavailable. Choose another lesson.</div>
      ) : (
        <>
          <div className="lesson-tabs" aria-label="Lessons">
            {lessons.map((item, index) => (
              <button key={item.slug} className={selected === index ? "active" : ""} onClick={() => chooseLesson(index)}>
                <span>{index + 1}</span>{item.title}
              </button>
            ))}
          </div>
          <article className="lesson-content">
            <div className="kicker">LESSON {selected + 1} OF {lessons.length}</div>
            <h3>{lesson.title}</h3>
            <p className="lesson-summary">{lesson.content.summary}</p>
            <p>{lesson.content.body}</p>
            <h4>What you will practice</h4>
            <ul>{lesson.content.objectives.map((item) => <li key={item}>{item}</li>)}</ul>
            <div className="lesson-practice">
              <div className="kicker">QUICK CHECK</div>
              <h4>{lesson.content.practice.prompt}</h4>
              <div className="lesson-options">
                {lesson.content.practice.options.map((option, index) => (
                  <button key={option} className={answer === index ? "selected" : ""} onClick={() => { setAnswer(index); setFeedback(null); }}>
                    <b>{String.fromCharCode(65 + index)}</b>{option}
                  </button>
                ))}
              </div>
              {answer !== null && (
                <p className={answer === lesson.content.practice.correctIndex ? "lesson-feedback correct" : "lesson-feedback"}>
                  <CheckCircle2 size={16} />{answer === lesson.content.practice.correctIndex ? "Correct. " : "Not quite. "}{lesson.content.practice.rationale}
                </p>
              )}
              {isAuthenticated ? (
                <button className="button outline" disabled={answer === null || saving} onClick={() => void saveAnswer()}>{saving ? "Saving…" : "Save answer"}</button>
              ) : <p className="lesson-summary">Sign in to save practice answers and track progress.</p>}
              {feedback && <p className="lesson-summary" role="status">{feedback}</p>}
            </div>
          </article>
          <div className="lesson-controls">
            <span>{selected + 1} / {lessons.length} lessons</span>
            {isAuthenticated && <button className="button outline" disabled={saving || completed} onClick={() => void completeLesson()}>{completed ? "Completed" : saving ? "Saving…" : "Mark complete"}</button>}
            <button className="button primary" disabled={selected === lessons.length - 1} onClick={() => chooseLesson(selected + 1)}>
              Next lesson <ArrowRight size={15} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
