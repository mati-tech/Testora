# Improvement register

Open findings only. Remove an item when its underlying issue is fixed; this file is not a changelog.

## IMP-001 — Product workflows are still preview-only
- **Severity:** High
- **Where:** `apps/web/src/App.tsx`
- **Risk:** Dashboard, skill lessons, and ten exam cards are currently a frontend preview; learner state and course content are not persisted.
- **Fix idea:** Implement identity, curriculum APIs, practice attempts, and exam workflows in T-02 through T-05.
- **Status:** Open

## IMP-002 — Production service configuration is not verified
- **Severity:** Medium
- **Where:** GitHub Pages, Render, Neon
- **Risk:** No Testora-specific Render service or Neon project was found in the connected accounts. Deployment URLs, environment variables, and hosted schema are not configured.
- **Fix idea:** Owner confirms whether to create a dedicated Neon project and Render service, then configure the approved deployment path.
- **Status:** Open · owner approval required

## IMP-003 — Exam content and scoring calibration are not yet available
- **Severity:** High
- **Where:** Curriculum, question bank, scoring modules
- **Risk:** The ten mock exam slots are placeholders. No full exam content or calibrated speaking/writing rubric exists.
- **Fix idea:** Build a content review workflow and calibrate estimates using educator-reviewed responses; label every result unofficial.
- **Status:** Open · planned for T-03 through T-06

## IMP-004 — API readiness does not verify a live database connection
- **Severity:** Medium
- **Where:** `apps/api/src/app.ts`
- **Risk:** Readiness currently checks whether `DATABASE_URL` is present, not whether Neon is reachable.
- **Fix idea:** Add a bounded PostgreSQL connection check and health semantics with integration tests when the database layer is introduced.
- **Status:** Open · planned for T-02

## IMP-005 — Dependency audit reports vulnerabilities
- **Severity:** High
- **Where:** npm workspace dependency graph
- **Risk:** The initial CI install reported seven npm audit findings (three moderate, one high, three critical). The install output did not identify affected packages.
- **Fix idea:** Run a full `npm audit --json`, identify direct versus transitive findings, and update or pin affected dependencies without blindly applying breaking upgrades.
- **Status:** Open · security review required
