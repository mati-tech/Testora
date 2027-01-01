-- T-02 learner identity and dashboard state.
-- Review and apply manually only after the owner approves the hosted migration.
ALTER TABLE learners ADD COLUMN IF NOT EXISTS password_hash TEXT;

CREATE TABLE IF NOT EXISTS learner_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_learner_sessions_expiry ON learner_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_learner_sessions_learner ON learner_sessions(learner_id);

CREATE TABLE IF NOT EXISTS learner_progress (
  learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  skill TEXT NOT NULL CHECK (skill IN ('reading', 'listening', 'writing', 'speaking')),
  lessons_completed INTEGER NOT NULL DEFAULT 0 CHECK (lessons_completed >= 0),
  minutes_studied INTEGER NOT NULL DEFAULT 0 CHECK (minutes_studied >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (learner_id, skill)
);
