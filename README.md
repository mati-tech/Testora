# Testora

Testora is a guided TOEFL iBT preparation platform. It helps learners understand the exam, build skills across all four sections, practice with realistic activities, and review transparent estimated performance feedback.

> Testora is an independent preparation project. It is not affiliated with or endorsed by ETS. Practice scores are estimates, not official TOEFL scores.

## Product direction

- A step-by-step preparation path.
- Reading, Listening, Writing, and Speaking learning resources.
- Practice activities and a planned set of ten full-length mock exams.
- Timed exam workflows and saved attempts.
- Transparent feedback and learner progress.

## Architecture

- `apps/web`: React + TypeScript + Vite static frontend for GitHub Pages.
- `apps/api`: Express + TypeScript API for Render.
- `packages/shared`: shared domain types and validation.
- PostgreSQL hosted on Neon; only the API accesses the database.

See [AGENT.md](./AGENT.md) for architecture, commands, workflow, and backlog. See [masterplan.md](./masterplan.md) for project constraints and release boundaries.

## Local development

Requirements: Node.js 20+ and npm 10+.

```bash
npm install
cp .env.example .env
npm run dev
```

The web app is available at `http://localhost:5173`; the API is available at `http://localhost:4000`.

Useful commands:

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

- GitHub Pages serves the static web build.
- Render runs the API service.
- Neon hosts PostgreSQL.

Deployment workflows and hosted service configuration must be reviewed and explicitly enabled by the owner. Do not apply database migrations to a hosted database without approval.

## Content and scoring integrity

Use original or appropriately licensed study material. Do not copy protected TOEFL exam questions, recordings, or official materials. Clearly label automated writing/speaking feedback and all practice scores as unofficial estimates.
