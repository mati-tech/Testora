# Testora

Testora is a guided TOEFL iBT preparation platform. It helps learners understand the exam, build skills across all four sections, practice with realistic activities, and review transparent estimated performance feedback.

> Testora is an independent preparation project. It is not affiliated with or endorsed by ETS. Practice scores are estimates, not official TOEFL scores.

## What's in this repository

- `apps/web`: responsive React + TypeScript + Vite frontend. It builds to static files for GitHub Pages and includes a dashboard preview, study roadmap, skill-module previews, ten mock-exam slots, and an original interactive sample reading question.
- `apps/api`: Express + TypeScript API for Render, with health/readiness endpoints and versioned metadata.
- `apps/api/db/migrations`: initial PostgreSQL schema for learners, modules, lessons, mock exams, sections, questions, attempts, and responses.
- `.github/workflows/ci.yml`: install, lint, typecheck, test, and build checks. The current T-01 pull request passes all four CI stages.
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

Set `VITE_API_BASE_URL` to the API origin for the browser app. Set `DATABASE_URL` only in the API environment. Never expose database credentials or private API keys through `VITE_*` variables.

## Deployment model

- GitHub Pages serves the static web build. Vite uses `/Testora/` in GitHub Actions builds. The deployment workflow is manual-only and requires GitHub Pages to be configured for Actions by the owner.
- Render runs the API service using `render.yaml` and the API Dockerfile. Review the blueprint and set `WEB_ORIGIN` and `DATABASE_URL` securely in Render before deployment.
- Neon hosts PostgreSQL; only the API should connect to it. The SQL migration is not automatically applied.

No production deployment has been run. No Testora-specific Render service or Neon project was found during the read-only account inventory. Hosted service creation/configuration, secrets, database migrations, and deployments require explicit owner approval.

## Current limitations

This is the first application foundation, not a production-ready exam platform. Authentication, persistent learner progress, full lesson content, ten exam question sets, audio recording/storage, calibrated speaking/writing evaluation, and billing are future tasks. The ten exam cards are roadmap placeholders; only one original sample reading item is interactive today.

## Content and scoring integrity

Use original or appropriately licensed study material. Do not copy protected TOEFL exam questions, recordings, or official materials. Clearly label automated writing/speaking feedback and all practice scores as unofficial estimates.
