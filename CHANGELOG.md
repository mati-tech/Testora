# Changelog

Notable user-facing changes, grouped by reviewed project increments.

## Unreleased — T-01 platform foundation

- Added a responsive Testora learner workspace with a study roadmap, four skill-module previews, ten mock-exam placeholders, and an original interactive sample reading question.
- Added a Render-ready Express API with health, readiness, and metadata endpoints, plus a reviewable Render blueprint.
- Added an initial PostgreSQL schema migration for learners, lessons, mock exams, questions, attempts, and responses.
- Added CI checks, a manual-only GitHub Pages deployment workflow, and local development instructions.
- Corrected the GitHub Actions Node setup to run without an npm cache dependency on a lockfile.
- Fixed the unused Express error-middleware parameter found by CI lint.
- Consolidated Vite and the React plugin at the workspace root to avoid duplicate Vite type definitions.
- Verified green CI for lint, typecheck, tests, and build on PR #1.

This is a development preview. It does not yet provide authentication, persisted learner data, complete exams, or official TOEFL scoring.


## Unreleased — T-02 learner accounts

- Added API registration and login with scrypt password hashing, normalized email addresses, and opaque server-side sessions.
- Added HttpOnly session cookies, logout, session restoration, profile display-name updates, and authenticated dashboard queries.
- Added a learner progress schema and ordered migration 002 (not applied to Neon).
- Replaced configuration-only readiness with a bounded live PostgreSQL connectivity check.
- Connected the frontend account panel and dashboard metrics to the authenticated API.
- Added origin validation for credentialed browser mutations and expanded API tests.

The hosted migration and Render database/browser-origin configuration remain owner-gated; the T-02 branch is not deployed.


## Unreleased — T-03 guided curriculum

- Added eight original starter lessons (two per skill) with objectives, strategy explanations, and interactive quick checks.
- Added versioned curriculum and lesson APIs backed by published Neon rows.
- Added a responsive lesson viewer with lesson navigation and answer feedback.
- Added migration 003 to seed the curriculum; it is not applied to the hosted database.
\n\n## Unreleased — T-04 practice and progress engine\n\n- Added authenticated quick-check attempt storage with deterministic objective grading from published lesson answer keys.\n- Added idempotent lesson completion records and per-skill learner progress/time updates.\n- Connected the curriculum viewer to save answers and mark lessons complete; dashboard refreshes after completion.\n- Added migration 004 and API tests for answer validation, grading, completion, and duplicate-completion protection. Migration 004 is not applied to Neon; no hosted deployment has occurred.\n