# Project status

**As of:** 2027-01-02  
**Repository:** `mati-tech/Testora`

## Snapshot

T-01 through T-05 are implemented in source in the dependent pull-request chain (#1 → #2 → #3 → #4 → #5), all open and unmerged. T-05's latest CI run #58 passed lint, typecheck, unit tests, PostgreSQL 16 integration tests, and build on head `75ab423982587f8f2b66de655bfb9b622d9dcccb`. T-06 PR #6 passed CI runs #59–#64; T-07 PR #7 passed CI run #66 on head `e062345e43511c6cbedf64a3e324c1a882fe8d10`. T-08 is in progress on `feat/T-08-release-hardening`. No release is deployed and the product is not production-ready.

## What works in source

- Responsive React/Vite learner workspace, account panel, dashboard, study roadmap, and four skill modules.
- Eight original starter lessons and published-curriculum API endpoints.
- Learner registration/login, opaque HttpOnly sessions, profile updates, and authenticated dashboard queries.
- Authenticated lesson quick-check attempts, deterministic grading, idempotent lesson completion, and per-skill progress summaries.
- Mock exam catalogue, authenticated attempt creation/retrieval/resume, section timing, safe question delivery, response saving, and atomic submission.
- Exam library and attempt workspace with section navigation, countdown, save feedback, attempt history, resume, accessible MCQ controls, and open-ended response fields.
- PostgreSQL-backed exam lifecycle tests cover section start, response persistence, submission/retry, timeout rejection, and concurrent response-save/submission races.
- T-06 formative writing/speaking feedback foundation: explicit consent, learner-owned storage, feedback history/deletion, and responsive workspace. The current feedback is transparent heuristic coaching, not AI evaluation or TOEFL scoring.

## Database and hosting

- Neon migrations 001 and 002 were applied to the dedicated project with owner approval.
- Migrations 003, 004, 005, and 006 are committed in feature branches but have NOT been applied to Neon.
- Render API service `testora-api-eu` remains on T-01 foundation code. No T-02 through T-06 deployment has been triggered.
- No GitHub Pages frontend deployment has been run.

## In flight

- **T-05:** PR #5 open against T-04. Latest head `75ab423982587f8f2b66de655bfb9b622d9dcccb`; CI run #58 passed all five quality stages including PostgreSQL integration tests. Migration 005 remains unapplied. Reviewed exam content and scoring are not included.
- **T-06:** Branch `feat/T-06-writing-speaking-feedback`. Adds opt-in formative writing and speaking transcript feedback, persistence, history, deletion, and tests. Migration 006 is unapplied. A real AI provider and reviewed scoring rubric are deliberately not included yet.

## Known limitations and risks

- PRs #1–#6 remain unmerged; dependent PR order must be respected.
- No reviewed full-length exam content, audio assets, calibrated scoring, or detailed answer review.
- T-06's current feedback is a small transparent text-structure heuristic, not AI evaluation, educator grading, or a TOEFL estimate. Speaking feedback is transcript-only and cannot assess pronunciation or delivery.
- Curriculum lesson quick-check payloads include instructional answer keys and rationales; this is acceptable only for low-stakes instructional practice.
- Completion minutes are measured client-side from the current lesson-view session; reload restarts the timer.
- No listening media pipeline or speaking audio recorder.
- Cross-site session cookies between GitHub Pages and Render may be blocked by browser third-party-cookie policies.
- npm install previously reported seven audit findings (3 moderate, 1 high, 3 critical); a targeted dependency security review is still required.

## Owner approval required

- Merge PRs #1–#6 in dependency order after review.
- Apply hosted migrations 003–006 only after review and explicit approval.
- Deploy the integrated API and frontend only after explicit approval and end-to-end checks.
- Production configuration, secrets, paid AI providers, external integrations, and data retention decisions remain gated.

## Next

Complete T-08 CI and code review, then close the remaining release blockers in `SECURITY.md`: dependency audit remediation, durable shared authentication throttling, account recovery/verification, same-site session validation, backup/restore, observability, reviewed exam content, and staging end-to-end checks. Keep all scoring clearly labeled as unofficial practice estimates. Hosted migrations and deployment remain owner-gated.


## T-07 in progress

- Authenticated analytics summarize saved lesson quick-check accuracy and lesson completion by skill, recent activity, and rules-based next steps.
- No new migration is needed; queries use existing T-04 tables.
- Metrics explicitly exclude mock-exam scoring and do not claim TOEFL prediction.


## T-08 release hardening in progress

- API responses under `/api/v1` now send `Cache-Control: no-store` and `Pragma: no-cache` to prevent private learner data from being cached.
- Malformed JSON and oversized request bodies now return safe structured 400 and 413 responses rather than generic internal errors.
- Added API tests for cache policy and invalid/oversized request handling.
- Added keyboard skip navigation, navigation landmark labels, current-page semantics, visible focus styles, and reduced-motion support in the web app.
- Analytics now returns a complete 14-day calendar series, including zero-activity days; its loading effect has stable dependencies and the chart has an accessible description.
- Still release-blocking: dependency vulnerability audit/remediation, persistent shared auth rate limiting, account recovery and email verification, cross-site cookie compatibility, backup/restore verification, production observability, reviewed exam content, and approved end-to-end production configuration. These cannot be honestly marked complete from source-only checks.


### T-08 follow-up: shared authentication throttling

- Added PostgreSQL-backed, atomic fixed-window buckets for login and registration, shared across API instances.
- Login limits: 5 per email and 30 per IP per 15 minutes. Registration limits: 3 per email and 20 per IP per 15 minutes.
- Only SHA-256 bucket identifiers are persisted; expired rows are cleaned during checks. If the limiter is unavailable, auth requests fail closed with 503.
- Added migration 007, unit tests for 429/Retry-After and fail-closed behavior, and PostgreSQL integration coverage for repeated login requests.
- Added explicit trusted-proxy-hop configuration; Render Blueprint specifies one edge hop. Verify actual hosting topology before rollout.
- Migration 007 is not applied to any hosted database. Rate limiting is therefore implemented in source but not active in production until owner-approved migration and deployment.
