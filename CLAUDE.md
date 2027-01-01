# Instructions for coding agents

Read `AGENT.md` before doing anything, then read `improvement.md` and `PROJECT_STATUS.md`.

Follow the hard rules and owner approval gates. Claim one backlog task per branch, use Conventional Commits, update all affected Markdown files in place, run lint/typecheck/tests/build, and open a PR. For T-02, keep the Neon migration unapplied until the owner explicitly approves the hosted migration; do not place database credentials in frontend configuration. Never deploy or change hosted infrastructure, secrets, or production data without explicit owner approval.
\n\nT-04 adds authenticated saved quick-check attempts and idempotent lesson completion. Migration `004_practice_progress.sql` is review-only until the owner explicitly approves applying it to Neon. Do not deploy the T-04 API or frontend without explicit approval.\n