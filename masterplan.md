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


### T-07 — Learner analytics and recommendations

- Add an authenticated analytics endpoint using existing lesson attempt and completion records.
- Show completion and saved quick-check accuracy by skill, 14-day activity, and simple next-step recommendations.
- Clearly disclose data coverage and avoid treating lesson quick-check accuracy as TOEFL performance.
- No database migration or external provider is required.


### T-08 — Release hardening

- Prevent browser/shared-cache storage of private API responses and return safe client errors for malformed or oversized JSON.
- Improve keyboard navigation, focus visibility, landmark/current-page semantics, and reduced-motion behavior.
- Add operational security and release checklists without claiming that owner-controlled hosting, backups, rate limiting, or production readiness are complete.
- Release acceptance remains blocked on a committed reproducible lockfile, owner-approved activation of migration 007, cross-site session validation, recovery/verification flows, backup/restore, observability, reviewed exam content, and owner-approved deployment.


- T-08 implementation update: shared PostgreSQL-backed login/registration throttling added with migration 007, hashed bucket identifiers, 15-minute windows, optional IP buckets gated on explicit trusted-proxy-hop configuration, and unit/integration coverage. Hosted activation remains gated on owner approval.
