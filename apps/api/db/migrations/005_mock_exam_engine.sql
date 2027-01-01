-- T-05: secure, resumable mock exam attempts. Review and apply manually only after explicit owner approval.
CREATE TABLE IF NOT EXISTS exam_attempt_sections (
  attempt_id UUID NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
  section_id UUID NOT NULL REFERENCES exam_sections(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  PRIMARY KEY (attempt_id, section_id)
);
CREATE INDEX IF NOT EXISTS idx_exam_attempt_sections_attempt ON exam_attempt_sections(attempt_id);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_status_started ON exam_attempts(status, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_responses_question ON responses(question_id);
ALTER TABLE exam_attempts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
