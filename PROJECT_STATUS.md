# Project status

**As of:** 2027-01-01  
**Repository:** `mati-tech/Testora`

## Snapshot

The first application foundation has been committed to the T-01 feature branch and submitted for review. The product is a working UI/API scaffold, not yet a production-ready learning platform.

## What works in the codebase

- Responsive React/Vite learner workspace with overview, study roadmap, four skill previews, ten mock-exam placeholders, and one original interactive reading sample.
- Express API health check, readiness configuration check, and versioned metadata endpoint.
- Initial Neon-compatible PostgreSQL schema migration (not applied to any hosted database).
- Dockerfile and GitHub Actions quality workflow.
- Developer setup and project coordination documentation.

## In flight

- **T-01:** Review and verify CI for the application foundation.

## Known limitations

- No learner authentication or persisted progress.
- Learning modules and ten exam blueprints are placeholders, not complete exam content.
- No listening media, speaking recorder, writing editor, or calibrated AI scoring.
- API does not yet query Neon; readiness checks only for the presence of configuration.

## Owner approval required

- Production GitHub Pages/Render deployments and hosted configuration changes.
- Neon production migrations, secrets, paid APIs, and external integrations.

## Next

Review and merge T-01 after CI passes; then implement T-02 learner identity and persisted dashboard state.
