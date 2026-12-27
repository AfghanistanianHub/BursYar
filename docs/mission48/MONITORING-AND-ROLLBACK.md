# Mission 48 — Monitoring and Rollback Plan

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Mission 48B code candidate / CI:** `c353127664383896e704422373be9fc7ca82a42d`; web checks
  run `52090281668` and Visual and UX run `52090281646` completed `success`.
- **No paid monitoring service was purchased or enabled. No production setting was changed.**

## 1. Permanent authentication release gate

Configured in the repository and verified in GitHub Actions on code candidate `c353127…` (web
checks run `52090281668`, Visual and UX run `52090281646`, both `success`):

1. **`.github/workflows/web-checks.yml`**
   - Verify step runs `npm run validate:auth-env` so environment-contract/repository drift fails
     before build/checks.
   - Dedicated `auth-release-gate` job runs `npm run validate:auth-env`, `npm run test:mission48`,
     and the authentication node tests (plus existing web-check jobs remain).
2. **`npm run validate:auth-env`** — `scripts/validate-auth-environment.mjs`, contract
   `config/auth-environments.json`:
   - static contract + repository checks (113 checks at handoff; 2 owner actions);
   - deployment mode `--env production|staging|preview|local` using target environment variables;
   - fails closed on wrong host, production contamination of staging/preview, wildcard/temporary
     host, CSP wildcard, missing host-scoped auth rewrites, missing workflow gate, or drift.
3. **Mandatory authentication regression tests:** `tests/mission48-auth-reliability.test.js`,
   `tests/mission48-environment.test.js`, plus existing Mission 22/27/33 auth tests, auth-email,
   verification, feedback surface, enrollment/review-policy, release-check tests.
4. **Stable staging hostname policy:** `staging.borsiyeh.com` only; no temporary Vercel hostname in
   Authorized domains/env/contract; staging never uses production Firebase/backend/storage.
5. **Firebase Authorized Domains checklist (before each environment activation):**
   - exact host(s) only: production `bursyar.vercel.app`, staging `staging.borsiyeh.com`;
   - OAuth redirect URI `https://<host>/__/auth/handler` registered;
   - continue URL base matches environment origin;
   - no wildcard, no temporary `*.vercel.app`, planned public hosts inactive until approved;
   - separate staging/review Firebase project from production.
6. **Frontend/backend SHA alignment:** `npm run release:check` (clean tree, RELEASE.md rows,
   hostname agreement, research freshness, build stamp HEAD, rehearsal) and
   `node scripts/release-smoke.mjs https://<host>` (frontend/backend `/health` build commits).
   Hosted parity is proven only by smoke against the real hostname, never by bookkeeping rows.
7. **Email quota and delivery monitoring plan:**
   - track verification/reset send outcomes by classified reason (accepted, origin/config fault,
     rate-limit/quota, in-flight duplicate, network) — no email addresses, passwords, or action
     links in logs;
   - alert on sustained origin/config rejections or quota/rate-limit spikes on staging, then
     production after approval;
   - confirm real inbox delivery rate on approved synthetic accounts during acceptance; provider
     request acceptance is not delivery;
   - preserve 60 s cooldown, 15 s cross-tab lease, no auto-retry loop;
   - no paid service enabled; use existing provider/Vercel/Render logs focused on aggregate
     counts until owner approves paid tooling.
8. **Provider availability monitoring plan:** synthetic smoke checks for Firebase Auth/Google
   endpoints, Vercel `/__/auth*` proxy/headers, backend `/health`, and review backend; diagnose by
   classified error (configuration vs provider outage vs network) without logging identity data.
9. **Privacy-preserving error classification:** log only stable error codes/categories and
   request/operation ids; exclude passwords, OAuth credentials, email action tokens, personal email
   addresses, and raw provider messages. Client uses mapped copy; account/UID binding prevents
   cross-account notices.
10. **Backend cold-start handling:** existing bounded first-request budget/timeout; UI shows
    recoverable backend-unavailable state and never grants private access until server capability
    confirms; monitoring tracks cold-start/first-request latency in aggregate.
11. **Account security monitoring:** monitor repeated failed sign-ins/resets/verification requests by
    aggregate rate (not raw personal identifiers), revoked/disabled token 401 rates, cross-tab
    in-flight collisions, and account-switch binding failures. Account actions remain UID/mount
    bound; pending Google credentials memory-only.
12. **Hosted synthetic smoke-test procedure (only after Phase 14 authorization):**
    - use `https://staging.borsiyeh.com` only, approved synthetic identities/test inboxes;
    - check `/health` + frontend build SHA parity, CSP header (no wildcard frame-src, exact
      frame/connect hosts), `/__/auth/handler` reachable on exact staging host, email/password
      register → verification receipt → verify → fresh token → authorized → sign-out/sign-in →
      reset, real Google sign-in/link one UID, unverified/unenrolled refusal, review enrollment;
    - clean up synthetic accounts/data and record evidence without secrets.
13. **Operational incident response plan:**
    - classify: configuration/origin fault, provider outage, quota/rate limit, backend cold start/
      outage, auth regression/security;
    - contain: keep closed pilot, do not weaken gates, do not add temporary domains, do not
      disable Vercel protection;
    - communicate: student-facing mapped copy/status; owner notified with stable error categories
      only;
    - escalate security/account integrity concerns immediately; preserve logs without secrets;
    - post-incident: add reproduction test, update contract/validator/monitoring, verify rollback
      state and SHA alignment.

## 2. Safe rollback procedure

Rollback requires owner authorization; do not perform in Mission 48.

### Frontend (Vercel)

1. Identify current deployment and last known good protected deployment SHA from Vercel deployment
   metadata (frontend build stamp `bursyar-build` must match the intended SHA).
2. Roll back production frontend only if owner authorizes; prefer **promoting last good deployment**
   over rebuilding from an untrusted branch. Keep Vercel protection enabled.
3. Re-run validator in deployment context (`validate:auth-env --env production` with target env),
   release smoke for SHA parity, and synthetic smoke (staging first where applicable).
4. If the same-origin auth handler rollout is the cause, roll back the Vercel env
   (`VITE_AUTH_HANDLER_MODE`) or host-scoped rewrites/CSP to the last reviewed configuration; never
   restore wildcard `*.firebaseapp.com` frames or temporary host trust.

### Backend (Render)

1. Roll back backend to the last verified SHA that matches the frontend contract; confirm `/health`
   build commit and `BURSYAR_ORIGIN`/storage/enrollment isolation.
2. Keep production storage intact; do not run destructive database/storage rollback or migration.
3. Verify 401/403 distinction, unverified refusal, provider allowlist, and review enrollment
   isolation after rollback.

### Firebase / DNS / domains

- Do not remove existing production Authorized domains unless investigating an incident with owner
  approval; never add wildcard/temp hosts as a rollback shortcut.
- Roll back staging Firebase contract/rewrites to previous reviewed state if a staging test causes
  drift; never point staging at production project.
- DNS changes require explicit owner permission; planned domains remain inactive.
- Do not roll back by disabling authentication, verification, enrollment, or Vercel protection.

### Rollback acceptance

- Validator passes for target environment; frontend/backend SHA parity proven by smoke; synthetic
  smoke passes; privacy-preserving logs show no recurrence; incident record updated with root cause
  and regression test.

## 3. Current status

- Release gate verified in CI on code candidate `c353127…`: `verify` job `161067211521`,
  `auth-release-gate` job `161067211459`, browser `161067211433`, emulator `161067211730`,
  `scan-webkit` `161067211400`, and all other web-checks jobs succeeded.
- No hosted synthetic smoke run yet; Phase 14 **NOT RUN**. Shared-Firebase conflict, legacy
  Amplify URL, and hosted authentication requirements remain open as listed in
  `INDEPENDENT-AUDIT-HANDOFF.md`.
- Monitoring plan is documentation only; no paid tools enabled.
