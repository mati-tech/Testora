# Project status

**As of:** 2027-01-01  
**Repository:** `mati-tech/Testora`

## Snapshot

T-01 is under owner review on PR #1. T-02 learner identity and dashboard implementation is ready for owner review on [PR #2](https://github.com/mati-tech/Testora/pull/2). GitHub Actions run 14 passed on the PR head. The product is not yet production-ready.

## What works in the codebase

- Responsive React/Vite learner workspace with overview, study roadmap, four skill previews, ten mock-exam placeholders, and one original interactive reading sample.
- Express API health check, live PostgreSQL readiness check, learner registration/login, session restoration/logout, profile updates, and authenticated dashboard queries.
- Ordered Neon-compatible migrations for learning/exam entities and learner credentials/sessions/progress (neither migration applied to the hosted database).
- Dockerfile and Render blueprint committed; the corrected Render API service is live at https://testora-api-eu.onrender.com on the T-01 foundation.
- GitHub Actions CI and manual-only GitHub Pages deployment workflow.
- Lint, typecheck, tests, and build all pass in GitHub Actions. The API has nine passing tests; the web workspace currently has no dedicated test files.

## In flight

- **T-01:** Awaiting owner review on [PR #1](https://github.com/mati-tech/Testora/pull/1).
- **T-02:** Ready for owner review on [PR #2](https://github.com/mati-tech/Testora/pull/2); CI run 14 green.

## Known limitations

- Learner account and dashboard code is implemented on the T-02 branch but cannot be used against Neon until migrations 001 and 002 are approved and applied.
- Learning modules and ten exam blueprints are placeholders, not complete exam content.
- No listening media, speaking recorder, writing editor, or calibrated AI scoring.
- API queries Neon only when DATABASE_URL is configured; Render currently has not been configured with that credential. Readiness now checks a live database query.
- npm install reported seven audit findings (3 moderate, 1 high, 3 critical); affected packages have not yet been identified.

## Owner approval required

- Merge PR #1, then retarget/merge dependent PR #2.
- Hosted Neon migrations 001 and 002 and Render environment variables (DATABASE_URL, WEB_ORIGIN).
- Production GitHub Pages/Render deployments and hosted configuration changes.
- Neon database migrations, secrets, paid APIs, and external integrations.

## Next

Review T-01 and T-02 pull requests, approve/apply the hosted database migrations, configure Render's database connection and browser origin, then run end-to-end account checks before enabling the GitHub Pages frontend.
