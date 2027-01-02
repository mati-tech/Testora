# Testora security and release checklist

This document records the minimum checks required before public production use. A checked item means evidence has been reviewed; source code alone is not evidence that hosted controls are configured.

## Implemented in application source

- [x] Helmet security headers are enabled by the Express app.
- [x] The API accepts only the configured browser origin through CORS.
- [x] Mutating browser requests with a different Origin are rejected.
- [x] Passwords are stored as scrypt hashes; session tokens are opaque and only SHA-256 hashes are persisted.
- [x] Session cookies are HttpOnly; production cookies use Secure and SameSite=None.
- [x] JSON request bodies are limited to 1 MB.
- [x] Malformed JSON and oversized bodies return structured 400/413 responses.
- [x] Versioned API responses use Cache-Control: no-store.
- [x] SQL queries use parameters for learner-provided values.
- [x] Learner-owned feedback deletion and analytics are scoped to the authenticated learner.
- [x] Registration and login use shared PostgreSQL-backed rate-limit buckets; raw email/IP values are not stored in the buckets.
- [x] Rate-limit decisions fail closed with a safe 503 if the shared limiter cannot be reached.
- [x] The web app includes keyboard skip navigation, visible focus, navigation landmarks, and reduced-motion handling.

## Required before public launch

- [x] Run a full `npm audit --json`, identify direct and transitive findings, upgrade Vitest and Zod to patched major lines, and confirm the resolved graph is clean (CI run #86: zero vulnerabilities). CI now fails if a future audit reports vulnerabilities.
- [ ] Commit a generated npm lockfile and move CI from `npm install` to `npm ci` so the clean dependency graph is reproducible.
- [ ] Apply migration 007 to the target database after owner approval, then verify shared login/registration throttling across multiple API instances and restarts. The code uses bounded 15-minute windows and hashed email bucket identifiers; IP buckets are added only when trusted proxy hops are explicitly configured. Expired buckets are cleaned opportunistically.
- [ ] Decide and test the browser session topology. Separate GitHub Pages and Render site domains may be affected by third-party-cookie blocking. Prefer a same-site custom domain/reverse proxy and test sign-in, session restoration, authenticated requests, and logout in current browsers.
- [ ] Add email verification, password reset/recovery, and expired-session cleanup with documented abuse controls.
- [ ] Configure production secrets only in the hosting provider; verify least privilege and rotate any credentials that may have been exposed.
- [ ] Verify automated database backups and perform a restore rehearsal into a non-production environment.
- [ ] Add structured operational logs, error monitoring, uptime alerts, and a documented incident/rollback procedure. Never log passwords, cookies, session tokens, or learner response text.
- [ ] Review accessibility with keyboard-only use and screen readers; test contrast, zoom, mobile layouts, and actual exam workflows.
- [ ] Review all exam and lesson content for originality, rights, accuracy, completeness, and alignment with the current TOEFL format.
- [ ] Verify database migrations in a disposable database first. Hosted migrations 003–007 remain unapplied and require owner approval.
- [ ] Run end-to-end checks against an approved staging environment with production-like cookie, CORS, and database configuration.
- [ ] Obtain explicit owner approval before production migrations, secrets/configuration changes, deployment, or release.

## Deployment sequence (owner-approved only)

1. Review and merge the dependent PR chain in order; do not merge a child branch before its base work.
2. Back up the target database and verify the restore procedure.
3. Apply reviewed migrations 003–007 to the intended environment only after explicit approval.
4. Configure API and web origins, secure secrets, database connectivity, monitoring, and same-site cookie strategy.
5. Deploy the API, verify `/healthz` and `/readyz`, then deploy the static frontend through the approved workflow.
6. Verify registration/login/session restoration/logout, lesson attempts/completion, mock exam lifecycle, feedback consent/history/deletion, and analytics.
7. Monitor errors and database health; retain a rollback path.

## Known limitations

- Shared login/registration throttling is implemented in source, but it is not active in hosted environments until migration 007 and the corresponding code are deployed with owner approval.
- Email verification and password recovery are not implemented.
- Cross-site cookie behavior has not been verified in real browsers or a production-like same-site domain.
- This checklist does not certify compliance, penetration-test completion, backup success, or production readiness.


## T-08 authentication throttling implementation

- Migration: `apps/api/db/migrations/007_auth_rate_limits.sql` creates a shared PostgreSQL bucket table and expiry index.
- Login: 5 attempts per email and, only when trusted proxy hops are explicitly configured, 30 per IP per 15-minute window.
- Registration: 3 attempts per email and, only when trusted proxy hops are explicitly configured, 20 per IP per 15-minute window.
- Bucket identifiers are SHA-256 hashes; raw email addresses and IP addresses are not persisted.
- Expired bucket rows are cleaned during limiter checks; rate-limit failures fail closed with a generic 503 response.
- The API trusts only the explicitly configured reverse-proxy hop count. The active Render service currently has no `TRUST_PROXY_HOPS` setting, so IP buckets are intentionally disabled there until the proxy topology is verified and the setting is explicitly added to the active service. Do not sync the current Blueprint blindly: it names the suspended `testora-api` service, while `testora-api-eu` is active. Reconcile resource names and Dockerfile configuration before any Blueprint sync.
- Unit coverage checks 429/Retry-After and fail-closed behavior; PostgreSQL integration coverage checks persistence across repeated requests.
- This is not active in any hosted environment until migration 007 is applied and the corresponding code is deployed with owner approval.


## Dependency audit findings (CI run 84)

The audited npm install reported seven findings: three moderate, one high, and three critical. Affected packages were `@vitest/mocker`, `esbuild`, `tinypool`, `vite`, `vite-node`, `vitest`, and `zod`. npm reported a major-version remediation path through Vitest 4.1.12 and Zod 4.6.7. T-08 updates the direct Vitest and Zod dependencies to those patched major lines. CI run #86 audited the updated resolved graph and reported **zero vulnerabilities**. The CI audit step is now a required gate. A committed lockfile is still required for reproducible installs and reliable local audit reproduction.


## Render configuration reconciliation

A read-only inspection found two Testora API services: `testora-api-eu` is active and `testora-api` is suspended. The current `render.yaml` names `testora-api`, so a Blueprint sync must not be assumed to update the active service. The active service uses `apps/api/Dockerfile`; the suspended service currently has a different Dockerfile path. Reconcile the intended resource identity and build configuration with the owner before syncing. The current Blueprint does not set `TRUST_PROXY_HOPS`; this is deliberate because proxy trust must be configured on the active service only after verifying the exact trusted hop count.
