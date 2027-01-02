# Testora — Project Master Plan

## Project inputs

- **Project idea:** Guided TOEFL iBT preparation with structured learning resources, practice activities, ten planned full-length demo exams, estimated scoring, and learner progress tracking.
- **GitHub repo(s):** `mati-tech/Testora`
- **Owner:** `mati-tech` (repository owner; approval required for gated actions).
- **Stack:** React + TypeScript + Vite static frontend on GitHub Pages; Node.js + TypeScript + Express API on Render; PostgreSQL on Neon. Vitest, GitHub Actions CI, Docker.

## Product principles

1. Build for the current TOEFL iBT format; version exam content as the format evolves.
2. Label practice scores as estimates, never official TOEFL scores or ETS endorsements.
3. Keep the frontend static. Never put secrets or privileged database credentials in browser code.
4. The API owns authentication, authorization, scoring orchestration, and database access.
5. Use original or appropriately licensed content; do not copy protected ETS questions or recordings.
6. Build accessible, responsive, keyboard-friendly learning and exam interfaces.
7. Ship a useful MVP before advanced AI evaluation, subscriptions, or large content libraries.

## Architecture

- **Web:** React, TypeScript, Vite, accessible CSS; static GitHub Pages build with repository base path.
- **API:** Node.js, TypeScript, Express, validation, structured errors; hosted on Render using the Dockerfile and `render.yaml` blueprint. Learner credentials are scrypt-hashed and sessions are opaque, HttpOnly cookies backed by hashed tokens in PostgreSQL.
- **Data:** Neon PostgreSQL. SQL migrations are version-controlled and reviewed; never apply to hosted production without owner approval. T-02 adds learner sessions and per-skill progress summaries. T-03 adds versioned published curriculum modules and lesson content with original quick-check questions. T-04 adds authenticated lesson attempt records, deterministic quick-check grading, idempotent completion records, and learner progress updates. Its CI passed on PR #4; the PR remains open in the dependent chain. T-05's initial API slice adds published exam catalogue delivery, authenticated attempts, per-section timing records, question delivery without answer keys, response saving, and submission. Migration 005 is committed but not applied; the initial responsive frontend exam library, attempt workspace, recent-attempt history, and resume flow are now implemented. Question delivery is gated until a learner starts the relevant section. Accessible MCQ radio controls and open-ended text responses are implemented. PostgreSQL-backed lifecycle, timeout, retry, and concurrent response/submission tests are now included; CI run #58 passed all stages on the latest T-05 head. Reviewed published content and scoring remain pending. T-06 adds consent-based formative writing/speaking feedback with explicit heuristic limitations; migration 006 is committed on its feature branch and is not applied.
- **Tests:** Vitest for API and future web/shared logic.
- **CI:** GitHub Actions runs install, lint, typecheck, tests, and build. A separate manual-only Pages workflow is available for owner-triggered deployment.
- **Local development:** npm workspaces: `apps/web` and `apps/api`; introduce a shared package when shared runtime contracts are needed.

## Owner-gated actions

Do not deploy, alter hosted Render/Neon/GitHub Pages configuration, create or rotate secrets, spend money, enable paid services, apply hosted database migrations, or delete data without explicit owner approval. The Pages workflow is manual-only; do not run it on the owner's behalf.

## Release boundaries

The initial implementation is a development foundation, not a production-ready exam platform. Authentication is implemented in T-02 source but requires hosted migrations and environment configuration before it can be used. Real exam content, audio storage, AI scoring, payments, production secrets, hosted migrations, and deployments require explicit implementation and review.

## Collaboration

Follow `AGENT.md`, `improvement.md`, and `PROJECT_STATUS.md` before each session. Work one task per feature branch and PR, use Conventional Commits, keep changes cohesive, and update every affected Markdown document in place.
\n\n### T-04 — Practice and learner progress\n\n- Persist each signed-in learner's lesson quick-check answer, correctness, duration, and timestamp.\n- Record lesson completion once per learner/lesson; update per-skill completion and study-time summaries only on the first completion.\n- Keep the initial scope to instructional multiple-choice quick checks; it is not a full TOEFL question bank or mock exam.\n- Migration 004 remains a reviewed artifact until the owner approves applying it to Neon.\n

### T-06 — Writing and speaking feedback foundation

- Add authenticated, explicit-consent submission for writing responses and speaking transcripts.
- Store response text, consent timestamp, and structured feedback under the learner's account; provide learner-scoped history and deletion.
- The first implementation is deliberately heuristic and formative: it reports simple structure observations only, never a TOEFL score, and explains that transcript-only speaking review cannot assess delivery.
- A real AI provider, educator-reviewed rubric, opt-in provider disclosure, retention policy, and calibrated evaluation remain future work; no external model is called in this slice.
- Migration 006 is committed but not applied to Neon.
