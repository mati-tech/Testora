# Project status

**As of:** 2027-01-01  
**Repository:** `mati-tech/Testora`

## Snapshot

The first application foundation is on the T-01 feature branch and ready for review. The product is a working UI/API scaffold, not yet a production-ready learning platform.

## What works in the codebase

- Responsive React/Vite learner workspace with overview, study roadmap, four skill previews, ten mock-exam placeholders, and one original interactive reading sample.
- Express API health check, readiness configuration check, and versioned metadata endpoint.
- Initial Neon-compatible PostgreSQL schema migration (not applied to any hosted database).
- Dockerfile and Render blueprint for review; neither has been deployed.
- GitHub Actions CI and manual-only GitHub Pages deployment workflow.
- Developer setup and project coordination documentation.

## In flight

- **T-01:** First CI run was blocked by the npm cache expecting a lockfile; after removing that cache setting, the next run reached lint and failed on one unused Express middleware parameter. That parameter is now explicitly consumed; a fresh CI run is pending.

## Known limitations

- No learner authentication or persisted progress.
- Learning modules and ten exam blueprints are placeholders, not complete exam content.
- No listening media, speaking recorder, writing editor, or calibrated AI scoring.
- API does not yet query Neon; readiness checks only for the presence of configuration.
- npm install reported seven audit findings (3 moderate, 1 high, 3 critical); affected packages have not yet been identified.
- Local lint, typecheck, tests, and build have not been executed in this hosted editing session; CI must verify them.

## Owner approval required

- Production GitHub Pages/Render deployments and hosted configuration changes.
- Neon production migrations, secrets, paid APIs, and external integrations.

## Next

Verify the corrected T-01 CI run; then review and merge the foundation before implementing T-02 learner identity and persisted dashboard state.
