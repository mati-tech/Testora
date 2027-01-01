import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, LoaderCircle } from "lucide-react";

type Practice = { prompt: string; options: string[]; correctIndex: number; rationale: string };
type Lesson = { slug: string; title: string; content: { summary: string; body: string; objectives: string[]; practice: Practice } };
type Props = { apiBase: string | undefined; skill: string; onBack: () => void };
const slugs: Record<string, string> = { Reading: "reading", Listening: "listening", Writing: "writing", Speaking: "speaking" };

export function CurriculumPanel({ apiBase, skill, onBack }: Props) {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selected, setSelected] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [apiBase, skill]);

  const lesson = lessons[selected];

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
              <button key={item.slug} className={selected === index ? "active" : ""} onClick={() => { setSelected(index); setAnswer(null); }}>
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
                  <button key={option} className={answer === index ? "selected" : ""} onClick={() => setAnswer(index)}>
                    <b>{String.fromCharCode(65 + index)}</b>{option}
                  </button>
                ))}
              </div>
              {answer !== null && (
                <p className={answer === lesson.content.practice.correctIndex ? "lesson-feedback correct" : "lesson-feedback"}>
                  <CheckCircle2 size={16} />{answer === lesson.content.practice.correctIndex ? "Correct. " : "Not quite. "}{lesson.content.practice.rationale}
                </p>
              )}
            </div>
          </article>
          <div className="lesson-controls">
            <span>{selected + 1} / {lessons.length} lessons</span>
            <button className="button primary" disabled={selected === lessons.length - 1} onClick={() => { setSelected((value) => value + 1); setAnswer(null); }}>
              Next lesson <ArrowRight size={15} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
