# Mission 48 — Environment Contract

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Contract file:** `config/auth-environments.json` (schemaVersion 1)
- **Validator:** `scripts/validate-auth-environment.mjs`
- **Mission 48B code candidate / CI:** `c353127664383896e704422373be9fc7ca82a42d`; web checks
  run `52090281668` and Visual and UX run `52090281646` completed `success`.
- **No cloud, Firebase, Vercel, Render, AWS, or DNS settings were changed in Mission 48 or 48B.**

## 1. Contract table

| Field | Production | Staging | Preview | Local | Planned public |
|---|---|---|---|---|---|
| Status | `active` | `owner_action_required` | `auth_disabled` | `active` | `planned_not_active` |
| Site / origin | `https://bursyar.vercel.app` | `https://staging.borsiyeh.com` | none (no stable host) | `http://localhost:5173` | none; hosts `borsiyeh.com`, `www.borsiyeh.com`, `borsiyeh.org` |
| Authorized hosts | `bursyar.vercel.app` only | `staging.borsiyeh.com` only | none; temporary `*.vercel.app` never trusted | `localhost`, `127.0.0.1` | none until activated |
| Firebase project | `afghanistanian-scholarships` | **null (owner action)** | null (sign-in off) | `demo-bursyar` | `afghanistanian-scholarships` declared, inactive |
| Firebase authDomain | `afghanistanian-scholarships.firebaseapp.com` | **null (owner action)** | null (sign-in off) | `127.0.0.1:9099` | same project declared, inactive |
| Auth handler mode | `same-origin` | `same-origin` (contract; project pending) | `firebase-hosted` (unused while sign-in is off) | `firebase-hosted` (emulator only) | not active |
| Backend URL | `https://bursyar-api.onrender.com` | `https://bursyar-release-review.onrender.com` | `https://bursyar-release-review.onrender.com` | `http://127.0.0.1:8787` | not declared |
| Storage scope | `production` | `review` | `review` | `local` | not declared |
| Enrollment | `closed_pilot`, `reviewEnrollment:false` | `closed_pilot`, review enrollment allowed by backend policy | `closed_pilot`, no review enrollment in contract | `closed_pilot` | not declared |
| Continue URL base | production origin | staging origin | null | local origin | null |

Because staging and preview Firebase values are `null`, staging/preview cannot silently fall back to
the production project. The validator reports `OWNER ACTION` and deployment validation fails until
the owner supplies a separate non-production Firebase project.

**Mission 48B conflict note:** `docs/mission42/OWNER-DECISIONS-2026-12-27.md` (merged from PR
#203 history) records an owner decision to keep the shared production Firebase project
`afghanistanian-scholarships` for staging. That conflicts with this checked-in isolation contract.
Mission 48B did not change the contract because it must not modify Firebase configuration; owner
and independent auditor must resolve the conflict before staging activation.

**Resolved, Mission 57 (31 December 2026):** the owner approved a separate non-production Firebase
project, which replaces the 27 December decision to share the production one. Preview sign-in stays
off until the owner authorizes it.

## 2. Required Vercel / Render / Firebase / DNS settings by environment

### Production (`bursyar.vercel.app`)

- Vercel project: `afghanistanian-scholarships` (existing), production branch/deployment only.
- Vercel env:
  - `VITE_AUTH_ENVIRONMENT=production`
  - `VITE_AUTH_HANDLER_MODE=same-origin`
  - `VITE_AUTH_AUTHORIZED_HOSTS=bursyar.vercel.app`
  - `VITE_PUBLIC_SITE_URL=https://bursyar.vercel.app`
  - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID=afghanistanian-scholarships`,
    `VITE_FIREBASE_AUTH_DOMAIN=afghanistanian-scholarships.firebaseapp.com`
  - `BURSYAR_ORIGIN=https://bursyar.vercel.app`, `FIREBASE_PROJECT_ID=afghanistanian-scholarships`
  - Backend-only: `FIREBASE_WEB_API_KEY` for the Firebase `accounts:lookup` account check
    (`render.yaml` declares it `sync: false`; the value is a dashboard secret and is never committed).
- Vercel routing (repository checked in): host-scoped rewrites for `bursyar.vercel.app` only:
  - `/__/auth/:path*` → `https://afghanistanian-scholarships.firebaseapp.com/__/auth/:path*`
  - `/__/firebase/init.json` → `https://afghanistanian-scholarships.firebaseapp.com/__/firebase/init.json`
  - `/api/:path*` and `/health` → `https://bursyar-api.onrender.com/...`
  - Preview/other hosts stay on review backend; unknown hosts do not get production auth handler.
- Firebase Console: Authorized domains must contain `bursyar.vercel.app`; OAuth redirect URI
  `https://bursyar.vercel.app/__/auth/handler`; email action continue URL base
  `https://bursyar.vercel.app`. No wildcard domains. No temporary deployment URLs.
- CSP (checked in, Mission 50 A49-01): two non-overlapping rules. The app rule
  `/((?!__/auth/).*)` has `frame-src 'self' https://accounts.google.com
  https://afghanistanian-scholarships.firebaseapp.com` and no `'unsafe-inline'` script; the
  `/__/auth/(.*)` helper rule allows the helper inline bootstrap and keeps `frame-ancestors 'self'`.
  No wildcard `https://*.firebaseapp.com`; `connect-src 'self' https://identitytoolkit.googleapis.com
  https://securetoken.googleapis.com https://www.googleapis.com`.
- Render: production backend with `BURSYAR_ORIGIN=https://bursyar.vercel.app`,
  storage scope production, enrollment `closed_pilot`. Backend SHA must match frontend candidate
  before hosted acceptance.

### Staging (`staging.borsiyeh.com`)

- **Blocked until owner action:** create/select a separate non-production Firebase project and
  register `staging.borsiyeh.com` in Authorized domains; write its project ID and authDomain into
  the contract (replacing `null`).
- Vercel env: `VITE_AUTH_ENVIRONMENT=staging`, `VITE_AUTH_HANDLER_MODE=same-origin`,
  `VITE_AUTH_AUTHORIZED_HOSTS=staging.borsiyeh.com`,
  `VITE_PUBLIC_SITE_URL=https://staging.borsiyeh.com`, staging `VITE_FIREBASE_*`,
  `BURSYAR_ORIGIN=https://staging.borsiyeh.com`, `FIREBASE_PROJECT_ID=<staging project>`,
  `FIREBASE_WEB_API_KEY=<staging project web API key>` for the staging backend account check,
  `RENDER_EXTERNAL_URL=https://bursyar-release-review.onrender.com` and
  `BURSYAR_REVIEW_PILOT_UIDS_JSON=<bounded unique synthetic review UID JSON array>`;
  the last two are required by staging deployment validation.
- Vercel auth rewrites for staging host must target the staging Firebase project handler and
  `/__/firebase/init.json`, never production. Validator currently requires staging contract active
  and separate; deployment validation fails until configured.
- Once the project exists, `node scripts/configure-staging-firebase.mjs PROJECT_ID --write` fills the
  contract and adds the staging rewrites and staging-only CSP rules in one checked step. Each host is
  served a CSP that names only its own Firebase project; the validator refuses a shared one.
- Backend: `https://bursyar-release-review.onrender.com` with review storage scope and review
  enrollment policy; never production storage or production backend.
- DNS: keep `staging.borsiyeh.com` stable and protected; do not activate public domains.
- Vercel deployment protection must remain enabled for staging and preview.

### Protected preview

- No stable host; `origin: null`, `continueUrlBase: null`, `authorizedHosts: []`.
- Never add temporary `*.vercel.app` hostnames to Firebase Authorized domains,
  `VITE_AUTH_AUTHORIZED_HOSTS`, or the contract.
- Preview is `auth_disabled`: every sign-in method is off and it has no Firebase project. A preview
  build passes only when no Firebase variable reaches it, and fails closed otherwise. The bundle is
  built with `VITE_AUTH_DISABLED`, set by `scripts/build.mjs` from the contract and never from a
  dashboard, so the app starts no sign-in service and says that sign-in is unavailable.
- Until `VITE_FIREBASE_*` is limited to Production in Vercel, every preview build is refused.
- Preview hostnames route to the review backend/storage; Vercel protection stays on.

### Local (`localhost` / `127.0.0.1`)

- Auth emulator project `demo-bursyar`, `firebaseAuthDomain: 127.0.0.1:9099`,
  `backendUrl: http://127.0.0.1:8787`, `storageScope: local`, `emulatorOnly: true`.
- `VITE_AUTH_HANDLER_MODE=firebase-hosted`; loopback continue URLs allowed only in emulator mode
  (`allowLoopback`); live builds omit loopback continue URLs.
- A production build never connects to an emulator; validator fails if local points at production.
- `VITE_AUTH_ENVIRONMENT=local` is refused in hosted Vercel (`VERCEL=1`) and Render (`RENDER`) builds.

### Planned public domains (`borsiyeh.com`, `www.borsiyeh.com`, `borsiyeh.org`)

- `status: planned_not_active`, `siteUrl: null`, `origin: null`, `continueUrlBase: null`,
  `authorizedHosts: []`; fail closed.
- Activation requires explicit owner approval, DNS ownership, exact Firebase Authorized domains, a
  production Vercel domain entry, matching host-scoped auth handler rewrites, and validator updates.
- No wildcard authentication domains, ever.

## 3. Validator behavior

Commands (from `package.json`):

```bash
npm run validate:auth-env
node scripts/validate-auth-environment.mjs --env production|staging|preview|local [--json]
```

Static mode validates the checked-in contract and repository wiring without deployment secrets:

- contract schema and reviewed auth handler modes;
- production exact host/project/authDomain/backend/storage/closed-pilot/authorized hosts;
- staging isolation (never names production Firebase/backend/storage/host; records owner actions);
- preview never trusts temporary Vercel URLs and has every sign-in method off;
- local loopback/emulator-only;
- planned domains inactive and no wildcard/temporary hosts;
- `vercel.json` has host-gated auth rewrites, auth rewrites target the exact production handler,
  CSP has no wildcard `frame-src`, and `/firebase/init.json` rewrite exists;
- workflow runs the validator and has the dedicated Mission 48 authentication job;
- `.env.example` documents `VITE_AUTH_ENVIRONMENT`, `VITE_AUTH_HANDLER_MODE`,
  `VITE_AUTH_AUTHORIZED_HOSTS`;
- API keys are never printed (only presence checks).

Deployment mode (`--env <name>`) additionally checks deployment environment variables
(`VITE_AUTH_ENVIRONMENT`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_AUTH_DOMAIN`,
`VITE_AUTH_HANDLER_MODE`, `VITE_PUBLIC_SITE_URL`, `VITE_AUTH_AUTHORIZED_HOSTS`,
`VITE_FIREBASE_API_KEY` presence without value, `BURSYAR_ORIGIN`, `FIREBASE_PROJECT_ID`,
`FIREBASE_WEB_API_KEY` presence without value), matching
contract values, and build/storage/enrollment isolation. A hosted Vercel build (`VERCEL=1`) refuses
`local` and requires the declared environment to match Vercel's own report:
`production` needs `VERCEL_ENV=production`; `staging` needs `VERCEL_ENV=preview` with `VERCEL_TARGET_ENV=staging`, because Vercel reports a custom environment's name only there; `preview` needs `VERCEL_ENV=preview` with no other target. A contradictory or unknown pair stops the build. A hosted Render build (`RENDER` present) requires a valid non-local
`VITE_AUTH_ENVIRONMENT`. `npm run build` (`scripts/build.mjs`) runs the static checks always and
this deployment validation whenever `VERCEL=1`, `RENDER` is present or `VITE_AUTH_ENVIRONMENT` is
set; it stops the build before Vite on any failure.

## 4. Observed local validator results (2026-12-27)

| Command | Exit | Observed result |
|---|---|---|
| `npm run validate:auth-env` | 0 | 113 checks pass; 2 `OWNER ACTION` lines (staging, preview Firebase configuration). |
| `node scripts/validate-auth-environment.mjs --env production` | 1 | Fail closed: 10 deployment failures because target Vercel env vars are not present locally (e.g. `VITE_AUTH_ENVIRONMENT`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_AUTH_HANDLER_MODE`, `VITE_PUBLIC_SITE_URL`, `VITE_AUTH_AUTHORIZED_HOSTS`, API key presence, `BURSYAR_ORIGIN`, `FIREBASE_PROJECT_ID`). |
| `node scripts/validate-auth-environment.mjs --env staging` | 1 | Fail closed: 18 failures; staging Firebase project/authDomain are null and staging contract status is `owner_action_required`, plus unset deployment env vars. |
| `node scripts/validate-auth-environment.mjs --env preview` | 1 | Fail closed: 5 failures; preview Firebase project/authDomain unconfigured and preview contract not active. |
| `node scripts/validate-auth-environment.mjs --env local` | 1 | Fail closed: 7 failures; local deployment env vars absent in this workspace. |

`tests/mission48-environment.test.js` (9 tests) proves production deployment validation passes when
given aligned env values and fails on each drift; staging/preview reject production contamination;
preview rejects temporary hosts; a configured active staging host may own host-scoped auth rewrites
that target its own Firebase authDomain but never production or an unknown/temporary host; contract
mutations and repository drift fail closed.

## 5. Exact cloud changes still required (not applied)

See [`OWNER-ACTIONS.md`](OWNER-ACTIONS.md). Summary: resolve the shared-Firebase owner decision
conflict and configure a separate staging/review Firebase project and Authorized domains; Vercel
env per environment and host-scoped staging auth rewrites; staging backend/storage alignment;
protection kept enabled; resolve the unresolved legacy Amplify URL; DNS/public domains only after
explicit approval; production Vercel `VITE_AUTH_HANDLER_MODE=same-origin` rollout after review. The
isolated candidate branch was pushed after protected-preview-only behavior was verified; CI on
code candidate `c353127…` passed (runs `52090281668`, `52090281646`).
