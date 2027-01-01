# Testora

Testora is a guided TOEFL iBT preparation platform. It helps learners understand the exam, build skills across all four sections, practice with realistic activities, and review transparent estimated performance feedback.

> Testora is an independent preparation project. It is not affiliated with or endorsed by ETS. Practice scores are estimates, not official TOEFL scores.

## What's in this repository

- `apps/web`: responsive React + TypeScript + Vite frontend. It builds to static files for GitHub Pages and includes a dashboard preview, study roadmap, skill modules with eight original starter lessons, ten mock-exam slots, and an original interactive sample reading question.
- `apps/api`: Express + TypeScript API for Render, with health/readiness endpoints, learner registration/login, session management, profile updates, curriculum delivery, saved practice attempts, idempotent lesson completion, and learner progress.
- `apps/api/db/migrations`: ordered PostgreSQL migrations. Migration 001 defines learning/exam entities; migration 002 adds password hashes, opaque sessions, and learner progress; migration 003 seeds the original starter curriculum and migration 004 adds practice attempts and lesson completion (neither is applied to Neon).
- `.github/workflows/ci.yml`: install, lint, typecheck, test, and build checks. T-02 PR #2 passed lint, typecheck, API tests, and build on its application-code commit; the latest documentation-only commit is awaiting CI.
- `.github/workflows/deploy-pages.yml`: manual-only GitHub Pages deployment workflow.
- `render.yaml`: Render service blueprint; it does not provision or change hosted services by itself.
- `masterplan.md`, `AGENT.md`: product constraints, architecture, backlog, and collaboration workflow.

## Local development

Requirements: Node.js 20+ and npm 10+.

```bash
npm install
cp .env.example .env
npm run dev
```

Web: `http://localhost:5173`; API: `http://localhost:4000`.

```bash
npm run dev:web
npm run dev:api
npm run lint
npm run typecheck
npm test
npm run build
```

Set `VITE_API_BASE_URL` to the API origin for the browser app. Set `DATABASE_URL` only in the API environment. Set `WEB_ORIGIN` to the exact browser origin (for GitHub Pages, `https://mati-tech.github.io`). Never expose database credentials or private API keys through `VITE_*` variables. Account sessions use HttpOnly cookies; production cross-origin cookies require HTTPS and browser third-party-cookie support.

## Deployment model

- GitHub Pages serves the static web build. Vite uses `/Testora/` in GitHub Actions builds. The deployment workflow is manual-only and requires GitHub Pages to be configured for Actions by the owner.
- Render service `testora-api-eu` is live on the T-01 foundation at `https://testora-api-eu.onrender.com`. It uses the API Dockerfile; has `WEB_ORIGIN` and `DATABASE_URL` configured; T-02 source is not deployed yet.
- Neon hosts PostgreSQL; only the API should connect to it. The SQL migration is not automatically applied.

No production frontend deployment has been run. The dedicated Neon project `testora` and Render API service `testora-api-eu` have been created with owner approval. The Render environment variables are saved but will take effect on the next deployment. Hosted environment changes, secrets, database migrations, and production deployments remain separate approval steps.

## Current limitations

This is the first application foundation, not a production-ready exam platform. T-02 account and dashboard code is implemented; migrations 001 and 002 have been applied to the dedicated Neon project and Render now has DATABASE_URL and WEB_ORIGIN configured (no T-02 deployment has been triggered). T-03 adds eight original starter lessons across four skills; migration 003 remains review-only. T-04 adds authenticated saved quick-check attempts and idempotent lesson completion with per-skill progress updates; migration 004 remains review-only. No T-04 deployment has occurred. Full lesson content, ten exam question sets, audio recording/storage, calibrated speaking/writing evaluation, and billing remain future tasks. The ten exam cards are roadmap placeholders; the T-03 lesson viewer is available in source but awaits migration 003 and deployment.

## Content and scoring integrity

Use original or appropriately licensed study material. Do not copy protected TOEFL exam questions, recordings, or official materials. Clearly label automated writing/speaking feedback and all practice scores as unofficial estimates.
