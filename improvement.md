# Improvement register

Open findings only. Remove an item when its underlying issue is fixed; this file is not a changelog.

## IMP-001 — Product workflows are still preview-only
- **Severity:** High
- **Where:** `apps/web/src/App.tsx`
- **Risk:** Dashboard and skill modules have working learner APIs, while the exam catalogue remains empty until reviewed original content is published.
- **Fix idea:** Implement identity, curriculum APIs, practice attempts, and exam workflows in T-02 through T-05.
- **Status:** Partially addressed in T-02 through T-04; full workflow still in progress.

## IMP-002 — Hosted database and API environment are not connected
- **Severity:** High
- **Where:** Render testora-api-eu, Neon project testora
- **Risk:** The Render API service is live on T-01 code but has no verified Neon connection or configured browser origin. T-02 authentication requires migrations 001 and 002.
- **Fix idea:** Owner approves both migrations, then configure DATABASE_URL and WEB_ORIGIN securely in Render and verify /readyz plus end-to-end registration/login.
- **Status:** Open · owner approval required

## IMP-003 — Exam content and scoring calibration are not yet available
- **Severity:** High
- **Where:** Curriculum, question bank, scoring modules
- **Risk:** The ten mock exam slots are placeholders. No full exam content or calibrated speaking/writing rubric exists.
- **Fix idea:** Build a content review workflow and calibrate estimates using educator-reviewed responses; label every result unofficial.
- **Status:** Open · planned for T-03 through T-06

## IMP-004 — Learner progress writes await curriculum and practice workflows
- **Severity:** Medium
- **Where:** `apps/api/src/routes/learner.ts`, learner_progress
- **Risk:** Dashboard reads per-skill progress but there is not yet a lesson completion workflow to write verified progress.
- **Fix idea:** Add progress writes as lessons and practice attempts are implemented in T-03 and T-04.
- **Status:** Addressed in source by T-04; hosted migration/deployment remain owner-gated

## IMP-005 — Dependency audit reports vulnerabilities
- **Severity:** High
- **Where:** npm workspace dependency graph
- **Risk:** CI run #84 identified seven findings (three moderate, one high, three critical): `@vitest/mocker`, `esbuild`, `tinypool`, `vite`, `vite-node`, `vitest`, and `zod`.
- **Fix idea:** Upgrade Vitest to 4.1.12 and Zod to 4.6.7 based on npm audit remediation metadata, then rerun the full audit, tests, and build. Commit a generated lockfile and move CI to `npm ci` for reproducibility.
- **Status:** Audit remediation successful in CI run #86 (zero vulnerabilities); CI now gates on audit failure. Reproducible committed lockfile remains open

## IMP-006 — Authentication needs production abuse and recovery controls
- **Severity:** High
- **Where:** apps/api/src/routes/learner.ts
- **Risk:** Shared login/registration throttling is implemented in T-08 source but is not active in hosted environments until migration 007 is approved and deployed. Email verification, password reset, expired-session cleanup, and cross-site cookie reliability remain unresolved; browser third-party-cookie policies can block sessions across separate Pages and Render site domains.
- **Fix idea:** Apply migration 007 after owner approval, add verified-email and password-recovery flows, implement expired-session cleanup, and validate a same-site custom-domain/proxy strategy before public launch.
- **Status:** Partially addressed in T-08 source: shared DB-backed login/register throttling added; email verification, password recovery, session cleanup, and cookie topology remain release blockers


## IMP-007 — Curriculum starter content needs expert review and expansion
- **Severity:** Medium
- **Where:** `apps/api/db/migrations/003_guided_curriculum.sql`
- **Risk:** The first eight original lessons establish the learning flow but are not a comprehensive or educator-reviewed TOEFL preparation course.
- **Fix idea:** Expand the curriculum against the current exam specification, add expert review, accessibility checks, and additional varied practice items.
- **Status:** Open · curriculum expansion and content review


## IMP-008 — Quick-check answer keys are exposed to the browser
- **Severity:** Medium
- **Where:** `apps/api/db/migrations/003_guided_curriculum.sql`, curriculum lesson API
- **Risk:** T-03 lesson payloads include the correct answer index and rationale, so a learner can inspect the key before answering. This is acceptable only for low-stakes instructional quick checks, not secure assessment.
- **Fix idea:** For scored practice, move grading fully server-side and return only correctness and feedback after submission; separate public lesson content from answer keys.
- **Status:** Open · before high-stakes practice or mock exams


## IMP-009 — Full mock exam content and scoring are not implemented
- **Severity:** High
- **Where:** `apps/api/src/routes/`, `apps/web/src/App.tsx`, exam schema
- **Risk:** The ten mock exam cards remain placeholders; learners cannot start, time, answer, resume, or submit a full exam.
- **Fix idea:** T-05 should add versioned exam blueprints, section timing, safe question delivery, response capture, attempt lifecycle, and tests before publishing reviewed original content.
- **Status:** T-05 implementation and PostgreSQL lifecycle/concurrency coverage are in source on PR #5; latest CI run #58 passed. Reviewed exam content and scoring remain open


## IMP-010 — Feedback is formative heuristics, not AI or rubric scoring
- **Severity:** High before marketing or scoring claims
- **Where:** `apps/api/src/routes/feedback.ts`, T-06 feedback workspace
- **Risk:** The first feedback slice counts basic text features and offers structure prompts. It does not evaluate task fulfillment, language quality, pronunciation, delivery, or rubric-level performance.
- **Fix idea:** Before introducing AI evaluation, approve a transparent rubric with educators, add an opt-in provider disclosure and data-retention policy, validate model output against a strict schema, test provider failures and privacy boundaries, and calibrate any estimated score against reviewed examples.
- **Status:** Open · T-06 foundation explicitly avoids AI and TOEFL score claims


## IMP-011 — Learners lack a transparent view of skill-level practice signals
- **Severity:** Medium
- **Where:** Overview dashboard and persisted lesson attempts/completions
- **Risk:** Overall completion totals do not show where practice is concentrated or which skills could use attention.
- **Fix idea:** Summarize saved lesson activity by skill and provide explainable next steps without implying calibrated test performance.
- **Status:** Addressed in T-07 source; CI run #66 passed. Hosted data validation remains pending until approved migrations and deployment.


## IMP-012 — Authentication abuse controls are not yet production-grade
- **Severity:** High
- **Where:** `apps/api/src/routes/learner.ts`
- **Risk:** Registration and login do not have a shared persistent rate limiter. An in-memory limiter would be bypassable across multiple Render instances and restarts.
- **Fix idea:** Add a shared-store limiter with account and optional IP dimensions, bounded retention, safe Retry-After responses, and tests; enable IP buckets only after verifying trusted proxy configuration.
- **Status:** Addressed in T-08 source by IMP-014 shared PostgreSQL throttling; hosted activation remains owner-gated on migration 007 and deployment.

## IMP-013 — Cross-site session cookie reliability needs deployment validation
- **Severity:** High
- **Where:** GitHub Pages frontend and Render API
- **Risk:** Production cookies use Secure and SameSite=None, but browser third-party-cookie restrictions can still block sessions across unrelated site domains.
- **Fix idea:** Prefer a same-site custom domain/reverse proxy, then test registration, refresh, authenticated reads, and logout in supported browsers.
- **Status:** Open · owner-controlled hosting decision and end-to-end verification required


## IMP-014 — Authentication endpoints lacked shared abuse throttling
- **Severity:** High
- **Where:** `apps/api/src/routes/learner.ts`, migration 007
- **Risk:** Automated login and registration abuse could consume database and password-hashing resources.
- **Fix:** Add atomic PostgreSQL-backed per-email and optional per-IP fixed-window limits, hash bucket identifiers, expire old buckets, and fail closed if the shared limiter is unavailable.
- **Status:** Implemented in T-08 source with unit and PostgreSQL integration tests; hosted activation remains pending owner-approved migration 007 and deployment.
