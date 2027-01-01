-- T-04: durable lesson practice attempts and idempotent lesson completion.
-- Review and apply manually only after explicit owner approval.
CREATE TABLE IF NOT EXISTS lesson_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  selected_index INTEGER NOT NULL CHECK (selected_index BETWEEN 0 AND 25),
  is_correct BOOLEAN NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds BETWEEN 0 AND 7200),
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_lesson_attempts_learner_date ON lesson_attempts(learner_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_lesson_attempts_lesson ON lesson_attempts(lesson_id);
CREATE TABLE IF NOT EXISTS lesson_completions (
  learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  skill TEXT NOT NULL CHECK (skill IN ('reading', 'listening', 'writing', 'speaking')),
  minutes_spent INTEGER NOT NULL DEFAULT 0 CHECK (minutes_spent BETWEEN 0 AND 600),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (learner_id, lesson_id)
);
CREATE INDEX IF NOT EXISTS idx_lesson_completions_learner ON lesson_completions(learner_id, completed_at DESC);
