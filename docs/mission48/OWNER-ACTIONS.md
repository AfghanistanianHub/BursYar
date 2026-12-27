# Mission 48 — Owner Actions

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Implementation/test candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Status:** no cloud/Firebase/Vercel/Render/DNS/production setting was changed. All items below
  require owner action or owner approval. Never paste passwords, private tokens, OAuth credentials,
  or email action links into chat.

## A. Blocking hosted staging and CI

### OA-01 — Confirm protected-preview-only deployment behavior before any push

- **Why:** Mission 48 branch is not pushed because the workspace cannot verify that automatic
  deployment can only create a protected preview. Pushing without that confirmation violates the
  strict constraint.
- **Action:** In Vercel/GitHub, confirm the BursYar project's Git integration cannot auto-deploy
  this branch to production, preview deployments remain protected, and production deploys only from
  the approved production branch. Confirm no unprotected preview URL can be treated as authorized.
- **Done when:** Owner confirms protected-preview-only behavior in writing/workspace; then push
  `freebuff/bff9ce68e1ab45694c2ac88c` (or authorized equivalent), record exact CI run IDs and require
  all jobs green on the exact SHA before hosted work.
- **Evidence:** currently CI NOT RUN; no run IDs.

### OA-02 — Provide a separate staging/review Firebase project

- **Why:** staging and preview are `owner_action_required` with `firebaseProjectId:null` /
  `firebaseAuthDomain:null`; they must never share production Firebase/storage.
- **Action:** Create or select a non-production Firebase project for staging and preview. Register
  exact Authorized domains: `staging.borsiyeh.com` (staging) and no temporary `*.vercel.app`
  hostnames. For protected previews, either use this review project or leave Firebase unconfigured
  (offline features only; Google hidden).
- **Contract update:** In `config/auth-environments.json`, set staging `firebaseProjectId`,
  `firebaseAuthDomain`, status `active`, and aligned preview values (keep preview `origin:null`,
  `continueUrlBase:null`, `authorizedHosts:[]`, `trustTemporaryVercelUrls:false`, `googleSignIn:false`).
  Run `npm run validate:auth-env`; deployment validation must pass in target environments.
- **Done when:** validator has no staging/preview owner-action failures; staging project is
  distinct from `afghanistanian-scholarships`.

### OA-03 — Configure Vercel environment variables per environment

- **Why:** deployment-mode validator fails closed locally because target env vars are absent.
- **Action (Vercel env, never committed):**
  - production: `VITE_AUTH_ENVIRONMENT=production`, `VITE_AUTH_HANDLER_MODE=same-origin`,
    `VITE_AUTH_AUTHORIZED_HOSTS=bursyar.vercel.app`,
    `VITE_PUBLIC_SITE_URL=https://bursyar.vercel.app`,
    `VITE_FIREBASE_PROJECT_ID=afghanistanian-scholarships`,
    `VITE_FIREBASE_AUTH_DOMAIN=afghanistanian-scholarships.firebaseapp.com`,
    `VITE_FIREBASE_API_KEY` (existing), `BURSYAR_ORIGIN=https://bursyar.vercel.app`,
    `FIREBASE_PROJECT_ID=afghanistanian-scholarships`;
  - staging: `VITE_AUTH_ENVIRONMENT=staging`, `VITE_AUTH_HANDLER_MODE=same-origin`,
    `VITE_AUTH_AUTHORIZED_HOSTS=staging.borsiyeh.com`,
    `VITE_PUBLIC_SITE_URL=https://staging.borsiyeh.com`, staging `VITE_FIREBASE_*`,
    `BURSYAR_ORIGIN=https://staging.borsiyeh.com`, `FIREBASE_PROJECT_ID=<staging project>`;
  - preview: `VITE_AUTH_ENVIRONMENT=preview`, `VITE_AUTH_HANDLER_MODE=firebase-hosted` (or
    same-origin only if review handler rewrites are verified), review Firebase config or unset, no
    temporary authorized host.
- **Do not** put production Firebase config in staging/preview.

### OA-04 — Add host-scoped staging auth handler rewrites and Firebase OAuth/action settings

- **Why:** production rewrites are host-gated to `bursyar.vercel.app`; staging needs its own
  non-production handler rewrites before same-origin auth works.
- **Action:** First complete OA-02 (staging contract active with its own authDomain). Then add
  `has: host = staging.borsiyeh.com` rewrites for `/__/auth/:path*` and `/__/firebase/init.json`
  to the staging Firebase project only; never production. The validator permits these rows only
  for active configured contract hosts and requires each destination to match that host's own
  authDomain. In Firebase
  staging project: Authorized domain `staging.borsiyeh.com`; OAuth redirect URI
  `https://staging.borsiyeh.com/__/auth/handler`; email verification/password-reset continue URL
  base `https://staging.borsiyeh.com`; email templates/action handler reviewed. In production
  Firebase: exact Authorized domain `bursyar.vercel.app` and OAuth redirect
  `https://bursyar.vercel.app/__/auth/handler`; no wildcard/temp entries.
- **Verify:** validator static passes; deployment headers/CSP checked on staging; no
  `https://*.firebaseapp.com` in `frame-src`.

### OA-05 — Align staging Render backend and storage; keep protection on

- **Action:** Ensure staging uses `https://bursyar-release-review.onrender.com` with review storage
  scope and review enrollment policy, never production storage/backend. Keep Vercel deployment
  protection enabled for staging and preview. Confirm backend deployed SHA matches frontend
  candidate (release smoke `/health` build commit).
- **Do not** change production storage/database, disable protection, or grant production pilot
  claims.

### OA-06 — Approve synthetic identities and owner-controlled test inboxes

- **Action:** Prepare approved synthetic Gmail and non-Gmail accounts plus owner-controlled test
  inboxes for staging only. Do not use production accounts or real student documents. Provide
  approval/instructions without pasting passwords, tokens, OAuth credentials, or action links into
  chat. Define cleanup list for synthetic accounts/data/enrollment after acceptance.

## B. Hosted Phase 14 and production rollout (after A)

### OA-07 — Independent review and CI gate

- **Action:** Review `docs/mission48/*` and the candidate commit; resolve or accept audit findings.
  After OA-01, ensure GitHub Actions run on the exact final candidate SHA and all required jobs
  (including `auth-release-gate`) pass. Record exact CI run IDs/conclusions and final SHA.

### OA-08 — Authorize and run protected staging acceptance

- **Action:** After independent review, CI, OA-01–OA-06, authorize Phase 14 on
  `https://staging.borsiyeh.com` only. Execute all 30 rows in `HOSTED-ACCEPTANCE-RESULTS.md` with
  genuine provider authentication and real test inboxes; record unavailable tests as NOT RUN, never
  PASS. Include Chromium/WebKit and physical-device tests in an environment with browser
  dependencies. Clean up synthetic accounts/data/enrollment afterward and record evidence without
  secrets.

### OA-09 — Production activation decision

- **Action:** Only after Phase 14 passes and owner explicitly approves: align production frontend
  and backend SHAs, activate production `VITE_AUTH_HANDLER_MODE=same-origin` rollout, monitor
  error categories/quota under closed pilot, and run production synthetic smoke without touching
  real student data. Do not merge to `main` or publish publicly as part of Mission 48.

### OA-10 — Planned public domains (not now)

- **Action:** Do not activate `borsiyeh.com`, `www.borsiyeh.com`, or `borsiyeh.org` until explicit
  future approval. Activation requires DNS ownership, exact Firebase Authorized domains, production
  Vercel domain entries, matching host-scoped rewrites, and contract/validator updates. Keep them
  `planned_not_active` and fail closed.

## C. Localization, monitoring, and Mission 42

### OA-11 — Human review of new/changed strings

- **Action:** Human translator review of Mission 48 strings in `docs/TRANSLATION-REVIEW.json` and
  `docs/mission31/DARI-HUMAN-REVIEW.tsv` / `PASHTO-HUMAN-REVIEW.tsv` (401 total pending rows;
  Mission 48 added 14). Keep status `PENDING_HUMAN_REVIEW` until actual approval; do not claim
  approval early.

### OA-12 — Approve any monitoring tooling or paid service

- **Action:** Review `MONITORING-AND-ROLLBACK.md`; no paid monitoring service was enabled. Approve
  budget/tooling explicitly before adding paid services. Use privacy-preserving aggregate logging
  (no passwords, tokens, action links, personal emails).

### OA-13 — Translation/Mission 42 open items

- **Action:** Keep Mission 42 open items tracked: C42-09 uncertain evidence, multilingual
  conflicting GPA feedback, remaining JPEG dimension guard edge, translation registry human review,
  and M42-07 physical-device verification. Keep OCR clearance tied to `ff7f45a…` until a focused
  independent recheck of any changed OCR candidate. Do not redesign OCR in Mission 48.

## D. Environment secrets handling

- A project secret `CONVEX_DEPLOY_KEY` is not relevant to this mission; no key exists in repo.
- Deployment environment variables (Firebase API keys, origins, etc.) belong in Vercel/Render
  environment settings, never in commits or chat. The validator prints only API key presence.
- If an auth credential is accidentally pasted into chat, do not use it; rotate/revoke through the
  provider and store new values in the proper environment settings.

## Owner sign-off checklist

- [ ] OA-01 protected-preview-only confirmed before push
- [ ] OA-02 separate staging/review Firebase project in contract
- [ ] OA-03 Vercel env configured per environment
- [ ] OA-04 staging auth rewrites + Firebase Authorized domains/OAuth settings
- [ ] OA-05 staging Render/storage aligned; protection enabled
- [ ] OA-06 synthetic identities/test inboxes approved
- [ ] OA-07 independent review + CI green on exact SHA
- [ ] OA-08 hosted staging acceptance 30 rows executed or explicitly NOT RUN
- [ ] OA-09 production activation decision (not yet)
- [ ] OA-10 planned public domains remain inactive
- [ ] OA-11 translation human review
- [ ] OA-12 monitoring/paid tooling decision
- [ ] OA-13 Mission 42 open items tracked
