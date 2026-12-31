# Mission 48 — Owner Actions

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Implementation/test candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Mission 48B code candidate / CI:** `c353127664383896e704422373be9fc7ca82a42d`; web checks run
  `52090281668` and Visual and UX run `52090281646` completed `success`; Vercel Preview Comments
  passed. Documentation commit CI run ID is reported in the final coordinator message.
- **Status:** no cloud/Firebase/Vercel/Render/AWS/DNS/production setting was changed. All items below
  require owner action or owner approval. Never paste passwords, private tokens, OAuth credentials,
  or email action links into chat.

## A. Blocking hosted staging and CI

### OA-01 — Confirm protected-preview-only deployment behavior before any push

- **Status:** push safety verified for the isolated candidate branch on 2026-12-27. The coordinator
  confirmed AWS Amplify Gen 3 preview push/PR triggers are disabled, preview access control is
  enabled for ALL_DEPLOYMENTS with IAM Identity Center restricted to BursYar-Preview-Reviewers,
  production is unchanged, and one historical Amplify URL remains unresolved. Recorded Vercel
  facts: production branch `main`, staging bound to `work/mission34-public-beta-readiness`, branch
  pushes create protected previews.
- **Evidence:** before/after live probes show `bursyar.amplify.app` serving production build
  `c0b52e95…`; the unresolved legacy URL `https://pr-155-gaz4--bursyar.amplify.app/` still serves
  old build `7a3bb729…` (not claimed secure); two other preview URLs return HTTP 403; no Amplify
  check run was created for the pushes; Vercel production, staging, and PR #203 preview return
  HTTP 302 to Vercel SSO. Vercel MCP required sign-in, so no fresh Vercel API query was possible.
  CI on code candidate `c353127…`: runs `52090281668` and `52090281646` passed.
- **Remaining owner action:** resolve or remove the unresolved legacy Amplify URL; keep all
  deployment protection enabled. Do not claim all legacy URLs are secured.
- **Historical note:** the branch was not pushed earlier because deployment safety was not yet
  confirmed; it was pushed only after the coordinator's verification above.

### OA-02 — Provide a separate staging/review Firebase project

- **Why:** staging and preview are `owner_action_required` with `firebaseProjectId:null` /
  `firebaseAuthDomain:null`; they must never share production Firebase/storage.
- **Unresolved conflict (2026-12-27):** `docs/mission42/OWNER-DECISIONS-2026-12-27.md` (merged
  from PR #203 history) records the owner choosing to keep the shared production Firebase project
  `afghanistanian-scholarships` for staging. The Mission 48 isolation contract was not changed
  (Mission 48B does not modify Firebase configuration). Owner and independent auditor must
  resolve this conflict before staging Firebase configuration or hosted acceptance.
- **Resolved 31 December 2026 (Mission 57):** the owner approved a separate project on the free plan.
  The single current checklist is `docs/mission57/OWNER-CHECKLIST.md`; it replaces OA-02 to OA-06 for
  staging and preview. Preview sign-in stays off, so preview needs no project.
- **Action:** Create or select a non-production Firebase project for staging and preview. Register
  exact Authorized domains: `staging.borsiyeh.com` (staging) and no temporary `*.vercel.app`
  hostnames. For protected previews, configure this review project and mark preview active;
  an unconfigured preview fails closed at the build guard.
  (offline features only; Google hidden).
- **Contract update:** In `config/auth-environments.json`, set staging `firebaseProjectId`,
  `firebaseAuthDomain`, status `active`, and aligned preview values (keep preview `origin:null`,
  `continueUrlBase:null`, `authorizedHosts:[]`, `trustTemporaryVercelUrls:false`, `googleSignIn:false`).
  Run `npm run validate:auth-env`; deployment validation must pass in target environments.
- **Done when:** validator has no staging/preview owner-action failures; staging project is
  distinct from `afghanistanian-scholarships`.

### OA-03 — Configure Vercel environment variables per environment

- **Why:** deployment-mode validator fails closed locally because target env vars are absent.
  Actual Vercel builds (`VERCEL=1`) and builds with a declared `VITE_AUTH_ENVIRONMENT` now run
  this deployment validation before Vite starts and stop on missing or invalid values. The
  guard prints variable names only, never values, and never invents a credential. `FIREBASE_WEB_API_KEY`
  (A49-17) is the backend `accounts:lookup` key; it is required in the deployment contract and
  in `render.yaml` as a dashboard secret instead of a committed value.
- **Action (Vercel env, never committed):**
  - production: `VITE_AUTH_ENVIRONMENT=production`, `VITE_AUTH_HANDLER_MODE=same-origin`,
    `VITE_AUTH_AUTHORIZED_HOSTS=bursyar.vercel.app`,
    `VITE_PUBLIC_SITE_URL=https://bursyar.vercel.app`,
    `VITE_FIREBASE_PROJECT_ID=afghanistanian-scholarships`,
    `VITE_FIREBASE_AUTH_DOMAIN=afghanistanian-scholarships.firebaseapp.com`,
    `VITE_FIREBASE_API_KEY` (existing), `BURSYAR_ORIGIN=https://bursyar.vercel.app`,
    `FIREBASE_PROJECT_ID=afghanistanian-scholarships`,
    `FIREBASE_WEB_API_KEY=afghanistanian-scholarships` web API key for the backend account check
    (also required on the production Render backend; `render.yaml` keeps it `sync: false` so the
    value is set only in the dashboard, never committed);
  - staging: `VITE_AUTH_ENVIRONMENT=staging`, `VITE_AUTH_HANDLER_MODE=same-origin`,
    `VITE_AUTH_AUTHORIZED_HOSTS=staging.borsiyeh.com`,
    `VITE_PUBLIC_SITE_URL=https://staging.borsiyeh.com`, staging `VITE_FIREBASE_*`,
    `BURSYAR_ORIGIN=https://staging.borsiyeh.com`, `FIREBASE_PROJECT_ID=<staging project>`,
    `FIREBASE_WEB_API_KEY=<staging project web API key>` (staging Render backend too),
    `RENDER_EXTERNAL_URL=https://bursyar-release-review.onrender.com`,
    `BURSYAR_REVIEW_PILOT_UIDS_JSON=<bounded unique synthetic review UID JSON array>`;
  - preview: no Firebase variable at all while sign-in is off (Mission 57). Limit the shared
    `VITE_FIREBASE_*` variables to Production.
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

- **CI status:** PASS on exact code candidate `c353127664383896e704422373be9fc7ca82a42d` — web
  checks run `52090281668` (all nine jobs, including Chromium, desktop WebKit, Firebase
  emulators, auth release gate, OCR/browser/localization suites) and Visual and UX run
  `52090281646` completed `success`; Vercel Preview Comments passed. Exact commits and job IDs
  are in `INDEPENDENT-AUDIT-HANDOFF.md` and `REGRESSION-RESULTS.md`.
- **Action:** Independent Claude review of `docs/mission48/INDEPENDENT-AUDIT-HANDOFF.md` and code
  candidate `c353127…`; resolve or accept audit findings. The documentation commit CI run ID is
  reported in the final coordinator message.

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

- **Action:** Keep Mission 42 open items tracked: multilingual conflicting GPA feedback,
  remaining JPEG dimension guard edge, translation registry human review, and M42-07
  physical-device verification. C42-09 was fixed in PR #203 (`38beaa1…`) and preserved by merge
  commit `fea5e24…`; the flaky stalled-OCR test was fixed in `1596fef…` and M42-01–06 second review
  found no blocker. Independent OCR clearance remains tied to `ff7f45a…`; a focused independent
  recheck is still needed before relying on that clearance for changed OCR/eligibility content.
  Mission 48 did not redesign OCR.

## D. Environment secrets handling

- A project secret `CONVEX_DEPLOY_KEY` is not relevant to this mission; no key exists in repo.
- Deployment environment variables (Firebase API keys, origins, etc.) belong in Vercel/Render
  environment settings, never in commits or chat. The validator prints only API key presence.
- If an auth credential is accidentally pasted into chat, do not use it; rotate/revoke through the
  provider and store new values in the proper environment settings.

## Owner sign-off checklist

- [x] OA-01 protected-preview-only push verified (CI runs `52090281668`, `52090281646`; unresolved legacy Amplify URL remains owner follow-up)
- [ ] OA-02 separate staging/review Firebase project in contract (shared-Firebase conflict must be resolved)
- [ ] OA-03 Vercel env configured per environment
- [ ] OA-04 staging auth rewrites + Firebase Authorized domains/OAuth settings
- [ ] OA-05 staging Render/storage aligned; protection enabled
- [ ] OA-06 synthetic identities/test inboxes approved
- [ ] OA-07 independent review complete (CI green on code candidate `c353127…`)
- [ ] OA-08 hosted staging acceptance 30 rows executed or explicitly NOT RUN
- [ ] OA-09 production activation decision (not yet)
- [ ] OA-10 planned public domains remain inactive
- [ ] OA-11 translation human review
- [ ] OA-12 monitoring/paid tooling decision
- [ ] OA-13 Mission 42 open items tracked
