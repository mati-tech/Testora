# Project status

**As of:** 2027-01-01  
**Repository:** `mati-tech/Testora`

## Snapshot

T-01, T-02, and T-03 remain open in a dependent PR chain (#1 → #2 → #3). T-03's latest CI failure was traced to an unsafe optional lesson access in the curriculum viewer; a guard fix has been committed and a new CI run is queued. T-04 is implemented on `feat/T-04-practice-progress`; CI has not yet been run on this branch. The product is not production-ready.

## What works in source

- Responsive React/Vite learner workspace, account panel, dashboard, study roadmap, and four skill modules.
- Eight original starter lessons (two per skill), served by published-curriculum API endpoints.
- Learner registration/login, opaque HttpOnly sessions, profile updates, and authenticated dashboard queries.
- T-04 API endpoints save authenticated quick-check attempts, grade objective answers deterministically, record lesson completion once, and update per-skill progress and study time.
- Curriculum UI offers Save answer and Mark complete to signed-in learners; completion refreshes the dashboard.
- GitHub Actions CI and manual-only GitHub Pages deployment workflow.

## Database and hosting

- Neon migrations 001 and 002 were applied to the dedicated project with owner approval.
- Migration 003 (curriculum) and migration 004 (practice/progress) are committed in feature branches but have NOT been applied to Neon.
- Render API service `testora-api-eu` remains on T-01 foundation code. Environment variables are configured; no T-02/T-03/T-04 deployment has been triggered.
- No GitHub Pages frontend deployment has been run.

## In flight

- **T-03:** PR #3; latest CI run after the optional-lesson guard fix is queued. The prior run passed lint but failed web typecheck due `lesson` possibly being undefined.
- **T-04:** Feature branch `feat/T-04-practice-progress`; implementation and tests committed, CI pending.

## Known limitations and risks

- PRs #1–#4 are not merged; dependent PR order must be respected.
- Practice attempts currently cover lesson quick-check multiple-choice items, not the full TOEFL question bank or timed mock exams.
- Completion minutes are measured client-side from the current lesson-view session and capped; a reload restarts the timer.
- Objective answer keys are stored in the lesson JSON served to the browser in T-03, so this is a learning quick-check flow, not a secure high-stakes assessment.
- No listening media, speaking recorder, writing editor, or calibrated AI scoring.
- Cross-site session cookies between GitHub Pages and Render may be blocked by browser third-party-cookie policies.
- npm install reported seven audit findings (3 moderate, 1 high, 3 critical); dependencies still need a targeted security review.

## Owner approval required

- Merge PR #1, then retarget/merge dependent PRs in order.
- Apply hosted migrations 003 and 004 only after review and explicit approval.
- Deploy the integrated API and frontend only after explicit approval and end-to-end checks.
- Production configuration, secrets, paid APIs, and external integrations remain gated.

## Next

Finish CI for T-03 and T-04, review the PR chain, then obtain approval for migrations 003/004 and integrated deployments. Build the next practice layer only after the learner progress lifecycle is verified.
