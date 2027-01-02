# Project status

**As of:** 2027-01-01  
**Repository:** `mati-tech/Testora`

## Snapshot

T-01 through T-04 are implemented in a dependent pull-request chain (#1 → #2 → #3 → #4), and T-05 is in progress on PR #5. All five PRs remain open and unmerged. PR #4's implementation CI run (run 22, head `0e0c5c9e50a237e62763b21e2e33e383e6bf4530`) passed. T-05 implementation/test head passed all four CI stages in run #50; subsequent documentation-only commits are being validated. The product is not production-ready.

## What works in source

- Responsive React/Vite learner workspace, account panel, dashboard, study roadmap, and four skill modules.
- Eight original starter lessons (two per skill), served by published-curriculum API endpoints.
- Learner registration/login, opaque HttpOnly sessions, profile updates, and authenticated dashboard queries.
- Authenticated lesson quick-check attempts saved to PostgreSQL and graded deterministically by the API.
- Idempotent lesson completion records and per-skill completed-lesson/study-minute summaries.
- Curriculum UI supports saving answers and marking lessons complete; dashboard refreshes after completion.
- GitHub Actions CI and manual-only GitHub Pages deployment workflow.

## Database and hosting

- Neon migrations 001 and 002 were applied to the dedicated project with owner approval.
- Migrations 003 (curriculum), 004 (practice/progress), and 005 (mock exam engine) are committed in feature branches but have NOT been applied to Neon.
- Render API service `testora-api-eu` remains on T-01 foundation code. Environment variables are configured; no T-02/T-03/T-04/T-05 deployment has been triggered.
- No GitHub Pages frontend deployment has been run.

## In flight

- **T-05:** Initial API and responsive learner UI implemented on `feat/T-05-mock-exam-engine`, PR #5 open against T-04. Includes published exam catalogue, authenticated attempt start/load, per-section timers, safe question delivery only after section entry, response saving, attempt history/resume, accessible MCQ radio controls, and open-ended text responses. Migration 005 is committed but NOT applied. No reviewed exams are published yet; scoring, reviewed content, and full PostgreSQL-backed lifecycle/concurrency tests remain outstanding. Implementation/test head passed all four CI stages in run #50; subsequent documentation-only commits are being validated.

- **T-01:** PR #1 open.
- **T-02:** PR #2 open; depends on PR #1.
- **T-03:** PR #3 open; depends on PR #2.
- **T-04:** PR #4 open; depends on PR #3. CI run 22 passed all configured stages.

## Known limitations and risks

- PRs #1–#5 remain unmerged; dependent PR order must be respected.
- Practice attempts currently cover lesson quick-check multiple-choice items, not the full TOEFL question bank or timed mock exams.
- Curriculum responses include instructional answer keys and rationales in the lesson payload. This is acceptable only for low-stakes learning quick checks, not secure assessment.
- Completion minutes are measured client-side from the current lesson-view session and capped; a reload restarts the timer.
- No listening media, speaking recorder, writing editor, or calibrated AI scoring.
- Cross-site session cookies between GitHub Pages and Render may be blocked by browser third-party-cookie policies.
- npm install reported seven audit findings (3 moderate, 1 high, 3 critical); dependencies still need a targeted security review.

## Owner approval required

- Merge PRs #1–#4 in dependency order after review.
- Apply hosted migrations 003 and 004 only after review and explicit approval.
- Deploy the integrated API and frontend only after explicit approval and end-to-end checks.
- Production configuration, secrets, paid APIs, and external integrations remain gated.

## Next

Continue T-05 with PostgreSQL-backed lifecycle/timing/concurrency tests, then plan reviewed original exam content and scoring/review workflows. Keep all mock exam content original or appropriately licensed and label any future scores as unofficial estimates. Hosted migration and deployment remain owner-gated.
