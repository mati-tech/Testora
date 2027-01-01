# Project status

**As of:** 2027-01-01  
**Repository:** `mati-tech/Testora`

## Snapshot

T-01 is implemented on the feature branch and its GitHub Actions CI is green. The pull request is ready for owner review. The product is a working UI/API scaffold, not yet a production-ready learning platform.

## What works in the codebase

- Responsive React/Vite learner workspace with overview, study roadmap, four skill previews, ten mock-exam placeholders, and one original interactive reading sample.
- Express API health check, readiness configuration check, and versioned metadata endpoint.
- Initial Neon-compatible PostgreSQL schema migration (not applied to any hosted database).
- Dockerfile and Render blueprint for review; neither has been deployed.
- GitHub Actions CI and manual-only GitHub Pages deployment workflow.
- Lint, typecheck, tests, and build all pass in GitHub Actions. The API has three passing tests; the web workspace currently has no dedicated test files.

## In flight

- **T-01:** Awaiting owner review on [PR #1](https://github.com/mati-tech/Testora/pull/1).

## Known limitations

- No learner authentication or persisted progress.
- Learning modules and ten exam blueprints are placeholders, not complete exam content.
- No listening media, speaking recorder, writing editor, or calibrated AI scoring.
- API does not yet query Neon; readiness checks only for the presence of configuration.
- npm install reported seven audit findings (3 moderate, 1 high, 3 critical); affected packages have not yet been identified.

## Owner approval required

- Merge PR #1.
- Creation/configuration of a dedicated Testora Render service and Neon project.
- Production GitHub Pages/Render deployments and hosted configuration changes.
- Neon database migrations, secrets, paid APIs, and external integrations.

## Next

After owner review, create or confirm the dedicated Neon project and Render service, wire the API to PostgreSQL, then implement T-02 learner identity and persisted dashboard state.
