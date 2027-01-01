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
