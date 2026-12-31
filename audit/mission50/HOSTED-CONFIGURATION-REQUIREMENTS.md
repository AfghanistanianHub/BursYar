# Mission 50: Hosted configuration requirements

- **Candidate branch:** `freebuff/1d09fea0330eb392051ec84a`
- **Candidate code commit:** `a41da092d0362792dbcd11f99378fdba7488712f`
- **Date:** 27 December 2026
- **Important:** This document records required owner actions. Mission 50 did **not** deploy staging, change cloud settings, add secrets, merge to `main` or authorize public release.

## 1. Required values before a production deployment build

`npm run build` runs `scripts/build.mjs`. A Vercel build (`VERCEL=1`) or any build with `VITE_AUTH_ENVIRONMENT` set must satisfy the contract in `config/auth-environments.json` or stop.

| Variable | Environment | Requirement |
|---|---|---|
| `VITE_AUTH_ENVIRONMENT` | Vercel production/staging/preview | `production`, `staging`, `preview` or `local` matching the contract. |
| `VITE_FIREBASE_API_KEY` | Vercel front end | Firebase web API key for the matching Firebase project. |
| `VITE_FIREBASE_PROJECT_ID` | Vercel front end | `afghanistanian-scholarships` for production; a separate non-production project for staging/preview. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Vercel front end | `afghanistanian-scholarships.firebaseapp.com` for production. |
| `VITE_AUTH_HANDLER_MODE` | Vercel front end | Reviewed mode: `same-origin` for production and staging per the contract; preview uses the default `firebase-hosted` only when explicitly configured. |
| `VITE_PUBLIC_SITE_URL` | Vercel front end | `https://bursyar.vercel.app` for production; `https://staging.borsiyeh.com` for staging; none for preview. |
| `VITE_AUTH_AUTHORIZED_HOSTS` | Vercel front end | Exact hosts only: `bursyar.vercel.app` (production); `staging.borsiyeh.com` (staging); never wildcard or temporary `*.vercel.app` hosts. |
| `BURSYAR_ORIGIN` | Vercel build validation and Render backend | Exact site origin (`https://bursyar.vercel.app` production; `https://staging.borsiyeh.com` staging). |
| `FIREBASE_PROJECT_ID` | Vercel build validation and Render backend | Same Firebase project as the front end. |
| `FIREBASE_WEB_API_KEY` | Vercel build validation and Render backend | Web API key for the same project. Declared `sync: false` in `render.yaml`; value must be set by the owner and never committed. |
| `BURSYAR_STORAGE_SCOPE` | Render backend | `production` for production; `review` for staging/preview. |
| `BURSYAR_ENROLLMENT_MODE` | Render backend | `closed_pilot` for production and staging unless separately approved. |
| `RENDER_EXTERNAL_URL` | Staging deployment validation and Render review backend | Must equal `https://bursyar-release-review.onrender.com`; required by staging validation. |
| `BURSYAR_REVIEW_PILOT_UIDS_JSON` | Staging deployment validation and Render review backend | Bounded unique JSON array of synthetic review UIDs (at most 100, no wildcard, no duplicates); required by staging validation and never set in production. |

The deployment guard fails closed with variable names only when a value is missing or malformed. It never invents a credential and never prints a secret value. A hosted Vercel build refuses `VITE_AUTH_ENVIRONMENT=local` and requires the declared environment to match Vercel's own report (`production` needs `VERCEL_ENV=production`; `staging` needs `VERCEL_ENV=preview` with `VERCEL_TARGET_ENV=staging`, because Vercel reports a custom environment's name only there; `preview` needs `VERCEL_ENV=preview` with no other target. A contradictory or unknown pair stops the build), so a production deployment cannot be relabelled as preview or local to skip required values. A hosted Render build (`RENDER` present) also runs the deployment guard and fails closed without a valid non-local `VITE_AUTH_ENVIRONMENT`. The backend verifier also fails closed when `FIREBASE_WEB_API_KEY` is absent: it cannot check the active provider, so it refuses authenticated requests instead of accepting an unchecked session.

## 2. Firebase Authentication settings

### Production

- Firebase project: `afghanistanian-scholarships`.
- Firebase Authentication Authorized domains must contain the exact production host `bursyar.vercel.app`. Do not add a wildcard or temporary Vercel deployment URL.
- Google and Email/Password providers must be enabled as approved for the pilot.
- The production site uses the reviewed `same-origin` auth handler mode. Vercel must keep the host-scoped `/__/auth/:path*` and `/__/firebase/init.json` rewrites to the exact production Firebase host. Vercel must apply the separate helper CSP rule to proxied `/__/auth/*` responses; this was not verified against live Vercel because the login wall answers first.
- `vercel.json` application CSP allows the exact Firebase helper origin `https://afghanistanian-scholarships.firebaseapp.com`, exact Google sources and `'self'`. The helper CSP allows the Firebase inline bootstrap only on `/__/auth/*` with `frame-ancestors 'self'`.
- Email templates and the project's email quota must be checked by the owner. The free Firebase plan has daily verification and reset limits; the application now enforces cooldowns but cannot increase the plan limit.

### Staging

- **Owner action open (A49-08 and contract staging status):** staging is recorded as `owner_action_required`. It currently names no separate Firebase project and must not reuse production Firebase.
- The owner must create/select a separate non-production Firebase project, set `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_AUTH_DOMAIN` in the contract and Vercel staging environment, add `staging.borsiyeh.com` as an exact Authorized domain, add staging host-scoped auth rewrites, and set the staging project's `FIREBASE_WEB_API_KEY` on the review Render service and in deployment validation.
- `node scripts/configure-staging-firebase.mjs PROJECT_ID --write` makes the contract, rewrite and CSP changes in one checked step (Mission 57). The CSP is per host.
- The separate helper CSP origin for staging must be reviewed and added to the contract and `vercel.json` through a normal reviewed change. No wildcard is allowed.

### Preview

- **Updated in Mission 57:** the preview contract is `auth_disabled`. Every sign-in method is off, and a preview build passes only when no Firebase variable reaches it; otherwise it fails closed. **Owner action open:** limit `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN` and `VITE_FIREBASE_PROJECT_ID` to Production in Vercel. Turning preview sign-in on needs a separate owner decision.
- Do not set a production Firebase project, production authDomain, production origin or preview hostname values to try to pass the guard. Temporary preview hosts must not be added to Authorized domains, `VITE_AUTH_AUTHORIZED_HOSTS` or the contract.
- Keep Vercel deployment protection enabled for preview and staging deployments.

## 3. Owner and infrastructure actions still open

| ID | Owner/infrastructure action | Current state |
|---|---|---|
| A49-07 | Check AWS Amplify (us-east-2, app `bursyar`) automatic preview triggers and preview access control. | Open; no AWS change made. |
| A49-08 | Give staging and previews a separate non-production Firebase project and matching backend secrets. | Open; production and previews still share Firebase outside this candidate. |
| A49-10 | Check the Supabase/Postgres secrets added to the Vercel front-end project. Disconnect the integration if unintended and replace exposed keys. | Open; no Vercel setting read or changed. |
| A49-11 | Decide whether the public `bursyar.amplify.app`, `bursyar-web-preview.onrender.com` and old preview copies should exist; remove or protect them. | Open; no hosting change made. |
| A49-18 | Enable GitHub branch protection on `main` with required checks and pull request review. | Open; no GitHub setting changed. |
| A49-19 | Remove unused old branch variables and the public `bursyar-9router-private-test` Render service. | Open; no Render or Vercel cleanup made. |
| Hosted acceptance | Approve synthetic accounts/test inboxes and run all hosted authentication rows, including the live A49-09 merge check, live CSP header check, live Google popup/redirect, and real email delivery. | Not started; not authorised by this mission. |
| Hosted secrets | Set `FIREBASE_WEB_API_KEY` on the Render production and review services (matching each Firebase project) and in deployment validation. Missing values now fail the deployment build and make the backend verifier fail closed. | Open owner action; no real secret value was written or changed. |

## 4. Build and hosting safety checks

1. Before a Vercel production deploy, the owner must set the production variables above. A build without them exits non-zero.
2. A local non-deployment build with no `VERCEL`, `RENDER` or `VITE_AUTH_ENVIRONMENT` still works; it runs static checks and does not connect to a Firebase emulator in production bundles.
3. Hosted Vercel builds reject `VITE_AUTH_ENVIRONMENT=local` and require the declared environment to match `VERCEL_ENV` and `VERCEL_TARGET_ENV` (section 1). Hosted Render builds (`RENDER` present) also run the deployment guard and fail closed on missing or invalid `VITE_AUTH_ENVIRONMENT`. The public Render static site on `main` must still be disabled or removed by the owner (A49-11).
4. The Firebase Auth emulator is reachable only when `import.meta.env.DEV` is true and `VITE_FIREBASE_AUTH_EMULATOR` is set. A production bundle cannot be redirected to an emulator by environment variable.
5. No public release is authorized until owner actions are complete, hosted tests pass separately, and a new independent review approves release.

## 5. Verification after owner setup

Suggested commands for the owner or rechecker after hosted settings exist:

- `npm run validate:auth-env` — static contract checks and owner-action list.
- `VERCEL=1 VERCEL_ENV=production npm run build` — fail-closed deployment check (with real production values in the deployment environment).
- `npm run test:mission50` and `npm run test:mission48` — local release gates.
- `npm run test:mission50-csp` and `BROWSER=webkit npm run test:mission50-csp` — real production-build CSP checks.
- The CI workflow `BursYar web checks` — real SDK/Auth emulator, Chromium, WebKit, browser, OCR, eligibility and localization jobs.

## 6. Explicit non-actions

- No staging deployment was performed.
- No Vercel, Render, Firebase, AWS Amplify, Supabase or GitHub setting was changed.
- No merge to `main` was performed.
- No Admin or Research Studio change was made.
- No secret value was written to the repository, logs or this document.
- No public release was authorized.
