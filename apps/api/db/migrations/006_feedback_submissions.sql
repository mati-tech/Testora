-- T-06: learner-consented formative writing/speaking feedback records.
-- Feedback is heuristic coaching only; this schema does not store or imply TOEFL scores.
CREATE TABLE IF NOT EXISTS feedback_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  skill TEXT NOT NULL CHECK (skill IN ('writing','speaking')),
  response_text TEXT NOT NULL CHECK (char_length(response_text) BETWEEN 40 AND 10000),
  consented_at TIMESTAMPTZ NOT NULL,
  feedback JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_feedback_learner_created
  ON feedback_submissions (learner_id, created_at DESC);
