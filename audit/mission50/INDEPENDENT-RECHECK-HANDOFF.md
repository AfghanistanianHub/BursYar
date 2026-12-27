# Mission 50: Independent recheck handoff

- **Candidate branch:** `freebuff/1d09fea0330eb392051ec84a`
- **Candidate code commit:** `a41da092d0362792dbcd11f99378fdba7488712f`
- **Worktree lineage:** Mission 48B documentation head `e39946897867d01fa00797ef0a2289e3f0f2ed91`; merged staging lineage `316c0d2`; Mission 49 audit imported from `dff3e771a4ef2b5df62452525034c9146a07f262`.
- **CI run for the candidate code commit:** `52186616978` (`BursYar web checks`, completed success): https://github.com/AfghanistanianHub/BursYar/actions/runs/52186616978
- **CI job summary:** all 10 jobs completed success (`verify`, `auth-release-gate`, `emulator`, `browser`, `auth-webkit`, `scan-webkit`, `trafilatura-integration`, `docling-integration`, `presidio-integration`, `macos-helper`). `Visual and UX checks` run `52186617002` completed success on the same commit. Full job and step evidence is in `AUTHENTICATION-REGRESSION-RESULTS.md`.
- **Date:** 27 December 2026

## 1. What changed

The candidate implements all code-level Mission 49 authentication and security remediations and adds real Firebase SDK, real production-build CSP and Auth-emulator coverage.

Main areas:

- **CSP and environment guard:** `vercel.json`, `scripts/build.mjs`, `scripts/validate-auth-environment.mjs`, `config/auth-environments.json`, `package.json`, `.env.example`, `docs/mission48/ENVIRONMENT-CONTRACT.md`, `docs/mission48/OWNER-ACTIONS.md`.
- **Authentication core:** `src/auth.js`, `src/auth-sync.js`, `src/auth-linking.js`, `src/auth-operation.js`, `src/auth-email.js`, `src/auth-registration.js`.
- **Feedback and panel:** `src/auth-status.js`, `src/auth-copy.js`, `src/auth-feedback.js`, `src/account-panel.js`, `src/account-security.js`, `src/main.js`, `src/sign-in-action.js`.
- **Backend account validation:** `engine/auth.js`, `engine/firebase-account-check.js`.
- **Tests:** `tests/mission50-auth-remediation.test.js`, updated Mission 48/auth/browser-fixture tests, `verification/mission50-auth-emulator-browser.mjs`, `verification/mission50-csp-browser.mjs`, rewritten `verification/auth-linking-browser.mjs` and `verification/auth-feedback-browser.mjs`, updated `verification/auth-email-emulator.mjs`, and all browser-suite `src/auth.js` mocks updated with the new `recheckIdentity` export and verified synthetic claims.
- **CI:** `.github/workflows/web-checks.yml` adds Mission 50 gates and a WebKit authentication job.
- **Documentation and localization registry:** Mission 50 deliverables in this folder; updated pending translation registry rows and regenerated Mission 31 reconciliation files. All translations remain pending human review.

## 2. Claims to recheck

1. **A49-01:** Confirm the app CSP applies to application and asset routes only, helper CSP applies to `/__/auth/*`, exact authorized origins have no wildcard, app inline scripts are blocked, helper inline bootstrap works, and both same-origin and firebase-hosted production builds pass in Chromium and WebKit.
2. **A49-02:** Confirm a pending Google credential survives the initial signed-out Firebase event and panel remount, and is cleared on genuine sign-out, cancellation, expiry or account mismatch.
3. **A49-03:** Confirm every redirect error code survives remount and language switch; collision opens the password prompt; disabled and unauthorized-domain messages are localized.
4. **A49-04:** Confirm two-tab sign-out, shared-account switch reload, and focus/visibility recheck remove stale private access; confirm identity broadcast carries no credentials.
5. **A49-05:** Confirm `npm run build` runs the deployment guard for `VERCEL=1` or declared `VITE_AUTH_ENVIRONMENT`, fails closed with variable names only, and does not invent settings.
6. **A49-06:** Confirm no authentication browser suite replaces `src/auth.js` with a mock in the Mission 50 path; confirm real SDK, real Auth emulator, real Vite production builds and real `vercel.json` headers; confirm CI runs both browsers.
7. **A49-09:** Confirm active-provider validation rejects a stale password token after a Google merge in unit tests, the synthetic emulator check, and the real HTTP backend (401 `unauthorized`); confirm the backend verifier fails closed when `FIREBASE_WEB_API_KEY` is missing. Note that live Firebase confirmation is still required.
8. **A49-12 through A49-17:** Confirm link outcome separation and retry rules; email lease, success cooldown and quota cooldown; abandoned popup cancellation and the secondary in-memory popup Auth instance so a late result cannot disturb a newer email session (LATE_POPUP); verified-email enforcement for all providers; backend environment variable requirement in contract, validator, docs, `render.yaml` and backend fail-closed verifier.
9. **A49-20:** Confirm neutral duplicate registration copy in EN, FA and PS with correct layout and RTL/LTR at mobile width.
10. **A49-07, A49-08, A49-10, A49-11, A49-18, A49-19:** Confirm these remain owner/infrastructure-dependent open findings and were not silently closed or changed in cloud settings.

## 3. Reproduction commands

```bash
# Contract and unit gates
npm run validate:auth-env
npm run test:mission48
npm run test:mission50
npm test
npm run localization:audit
node scripts/check-research.mjs

# Real production-build CSP
npm run test:mission50-csp
BROWSER=webkit npm run test:mission50-csp

# Real Firebase SDK and Auth emulator (Java 21 required by Firebase CLI)
npm run test:mission50-auth
npm run test:auth-linking
npm run test:auth-feedback
npm run test:auth-emulator

# WebKit Auth emulator
BROWSER=webkit npm run test:mission50-auth

# Build guard checks
env -u VERCEL -u VERCEL_ENV -u VITE_AUTH_ENVIRONMENT npm run build
VERCEL=1 VERCEL_ENV=production npm run build   # must fail closed when settings are missing
```

## 4. Evidence from the candidate worktree

- Unit: Mission 50 16 tests; Mission 48 27 tests; auth/account/status, localization count and fail-closed verifier suites pass; full `npm test` result (1511 tests, 1506 pass, 0 fail, 5 skipped) is recorded in `AUTHENTICATION-REGRESSION-RESULTS.md`.
- Localization: 408 pending rows; 122 Mission 31/32/41/42/48 rows verified verbatim (including 22 Mission 48 rows: 14 earlier plus 8 new/updated Mission 50 copy rows), 12/12 patches, 0 placeholder drift; all pending human review.
- Auth emulator: Chromium 10 scenarios / 98 checks pass; WebKit 10 scenarios / 98 checks pass; auth-linking wrapper 3 scenarios / 38 checks; auth-feedback wrapper 3 scenarios / 27 checks; auth-email-emulator 43 checks.
- CSP: Chromium 22 checks, WebKit 22 checks, 3 production cases each, 0 CSP violations.
- Build guard: local static 137 checks pass; Vercel missing-settings run fails with 11 name-only failures; synthetic production settings pass 156 checks.
- Full unit suite: 1511 tests, 1506 pass, 0 fail, 5 skipped; `check-research` pass. Target localization and OCR batch: 59/59 pass.
- OCR/eligibility/localization: OCR integration browser check has a local synthetic Pashto recognition note (64 PASS, 1 FAIL `06-ps-ocr`) recorded in the regression results; CI runs the full OCR browser suites.
- Local existing browser checks: `npm run test:auth-browser` 105 checks, `npm run test:auth-mission22-browser` 37 checks, production document gate passed, and Mission 33/34/24/25/workspace emulator scripts passed after the cooldown fixes.
- CI: first run `52184439965` on `c99be3e` exposed two existing-test incompatibilities, fixed in `a41da09`; final run `52186616978` completed success with all 10 jobs passing. See `AUTHENTICATION-REGRESSION-RESULTS.md` for the job breakdown.

## 5. Limits and open items for the rechecker

- No live Firebase, Google, Vercel, Render, AWS Amplify or inbox test was run or authorized.
- No cloud setting, branch protection, deployment, staging release, merge to `main`, Admin/Research Studio area or public release was changed or authorized.
- Live confirmation of A49-09 and real hosted CSP header behavior remains required before release.
- A49-07, A49-08, A49-10, A49-11, A49-18 and A49-19 remain open owner/infrastructure actions.
- Chromium and WebKit tests are desktop Linux engines, not physical devices; synthetic accounts and documents only.
- Translation rows are pending human review; the candidate did not approve translations.

## 6. Decision requested from independent recheck

Confirm whether the code-level remediations and the automated evidence are sufficient to accept the candidate branch for the next controlled step. Do not treat this handoff as approval to merge to `main`, deploy staging, change cloud settings or authorize public release.
