# Improvement register

Open findings only. Remove an item when its underlying issue is fixed; this file is not a changelog.

## IMP-001 — Application code does not exist yet
- **Severity:** High
- **Where:** Repository root / application packages
- **Risk:** The repository was empty at project start; no runnable product exists.
- **Fix idea:** Complete T-01 foundation and deliver learner and exam workflows incrementally.
- **Status:** Open · addressed by T-01 in progress

## IMP-002 — Production service configuration is not verified
- **Severity:** Medium
- **Where:** GitHub Pages, Render, Neon
- **Risk:** Deployment URLs, environment variables, database branch, and hosted schema have not been inspected or verified.
- **Fix idea:** Inspect existing service configuration with owner-connected integrations; document exact required settings before any production change.
- **Status:** Open · owner review required

## IMP-003 — Exam content and scoring calibration are not yet available
- **Severity:** High
- **Where:** Curriculum, question bank, scoring modules
- **Risk:** A practice platform without original/licensed content and validated rubrics cannot credibly estimate TOEFL readiness.
- **Fix idea:** Build a content review workflow and calibrate estimates using educator-reviewed responses; label every result unofficial.
- **Status:** Open · planned for T-03 through T-06
