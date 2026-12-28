# Mission 50: Authentication regression results

- **Candidate branch:** `freebuff/1d09fea0330eb392051ec84a`
- **Candidate code commit:** `a41da092d0362792dbcd11f99378fdba7488712f`
- **Mission 48B documentation base:** `e39946897867d01fa00797ef0a2289e3f0f2ed91`
- **Mission 49 audit:** `dff3e771a4ef2b5df62452525034c9146a07f262`
- **CI run:** `52186616978` (workflow `BursYar web checks`, completed success)
- **Date:** 27 December 2026
- **Data boundary:** Synthetic accounts and documents only. No live Firebase project, Google account, inbox, Vercel deployment or Render service was used.

## Local checks on the candidate code

All commands below ran in the candidate worktree before the candidate commit was pushed. Logs are summarized here; the commands are reproducible.

| Check | Command | Result |
|---|---|---|
| Auth environment contract | `npm run validate:auth-env` | **Pass.** 2 owner actions printed for staging and preview. |
| Mission 48 reliability and environment | `npm run test:mission48` | **Pass.** 27 tests, 27 pass, 0 fail. |
| Mission 50 remediation unit tests | `npm run test:mission50` | **Pass.** 16 tests, including deliverable and owner-dependent checks. |
| Auth, account and status unit tests | `node --test tests/mission48-auth-reliability.test.js tests/mission48-environment.test.js tests/mission22-auth-status.test.js tests/firebase-account-check.test.js tests/mission50-auth-remediation.test.js` | **Pass** on re-run after the final edits. |
| Engine, privacy and localization unit batch | `node --test tests/mission50-auth-remediation.test.js tests/auth-quota.test.js tests/firebase-account-check.test.js tests/hosted-startup.test.js tests/mission42-localization.test.js tests/mission41-localization.test.js tests/mission32-release-candidate.test.js tests/mission34-copy.test.js` | **Pass.** 57 tests, 57 pass, 0 fail. |
| Full unit suite | `npm test` | **Pass.** 1511 tests, 1506 pass, 0 fail, 5 skipped; `check-research` also passed. |
| Eligibility, localization and OCR unit tests | `node --test tests/eligibility-condition-visible.test.js tests/mission31-localization.test.js tests/mission41-localization.test.js tests/mission42-c42-09-uncertain-rule-facts.test.js tests/mission42-ocr-language.test.js tests/mission42-localization.test.js tests/ocr-selfhosted.test.js tests/ocr-vendor-candidate.test.js tests/mission18-evaluate-clock.test.js tests/localized-date.test.js` | **Pass.** 59 tests, 59 pass, 0 fail. |
| Localization reconciliation | `npm run localization:audit` | **Pass.** 408 registered pending rows; 122 Mission 31/32/41/42/48 rows verified verbatim (including 22 Mission 48 rows: 14 earlier plus 8 new/updated Mission 50 copy rows), 12/12 patches, 0 placeholder drift, 0 Pashto strings with Latin digits. All rows remain `PENDING_HUMAN_REVIEW`. |
| Research freshness | `node scripts/check-research.mjs` | **Pass.** 13 shipped rows, 0 overdue as of 2026-12-27. |
| Build guard: local build | `env -u VERCEL -u VERCEL_ENV -u VITE_AUTH_ENVIRONMENT npm run build` | **Pass.** Static guard: 137 checks; Vite build succeeded. |
| Build guard: fail closed | `VERCEL=1 VERCEL_ENV=production npm run build` with no deployment settings | **Exit 1.** 11 name-only failures, no secret values printed. |
| Build guard: production contract | `VERCEL=1 VERCEL_ENV=production` with synthetic non-secret production values | **Pass.** 156 checks; Vite build succeeded. |
| Real OCR browser integration | `node verification/document-ocr-integration.mjs` | 64 PASS checks, 1 FAIL check in this local Linux runner (`06-ps-ocr`); see the OCR note below. The same script and CI job are part of the pushed workflow run. |
| Existing auth experience browser | `npm run test:auth-browser` | **Pass.** 105 checks, 39 screenshots, 24 axe scans in EN/FA/PS at phone and desktop widths. The recovery-flow check uses a fresh browser context for the known address so the per-address reset cooldown from the settings change-password mail does not contaminate the neutral-reset comparison. |
| Mission 22 auth regression browser | `npm run test:auth-mission22-browser` | **Pass.** 37 checks, 20 screenshots in EN/FA/PS. Banner checks now expect the resend action to be withheld during the successful-send cooldown. |
| Production document gate | `npm run build && node verification/document-production-gate-browser.mjs` | **Pass.** Local static build plus the built bundle with the split application CSP, self-hosted OCR and zero off-origin requests. |
| Remaining emulator browser scripts | Mission 33 email delivery, Mission 34 public beta, Mission 24 journey, Mission 25 persistence, workspace visual (`node verification/...` inside Auth emulator) | **Pass** locally after the cooldown/UI changes (workspace inspected 32 scenes). |

## Real Firebase SDK and Auth emulator checks

The suite runs the real `src/auth.js`, real `firebase/auth` SDK, Auth emulator, test Vite dev server and real BursYar HTTP server. Google's own pages are simulated only to relay a synthetic Google ID token; no `src/` module is mocked.

| Browser | Suite | Scenarios | Checks | Result |
|---|---|---|---|---|
| Chromium | `verification/mission50-auth-emulator-browser.mjs` (`npm run test:mission50-auth`) | 10 | 98 | **Pass.** POPUP_LINK, REDIRECT_ISSUES, LINK_OUTCOME, POPUP_RECOVERY, LATE_POPUP, EMAIL_LIMITS, TWO_TAB, STALE_SESSION, LOCALIZED_FEEDBACK, SLOW_NETWORK. |
| WebKit | `BROWSER=webkit node verification/mission50-auth-emulator-browser.mjs` (`npm run test:mission50-auth`) | 10 | 98 | **Pass.** Same 10 scenarios. |
| Chromium | `verification/auth-linking-browser.mjs` (`npm run test:auth-linking`) | 3 | 38 | **Pass.** POPUP_LINK, REDIRECT_ISSUES, LINK_OUTCOME. |
| Chromium | `verification/auth-feedback-browser.mjs` (`npm run test:auth-feedback`) | 3 | 27 | **Pass.** POPUP_RECOVERY, EMAIL_LIMITS, LOCALIZED_FEEDBACK. |
| Chromium | `verification/auth-email-emulator.mjs` (`npm run test:auth-emulator`) | real SDK email/password, verification, reset and direct linking checks | 43 | **Pass.** Reported `emulator_merge_path_not_collision_proof` for the emulator merge path; collision proof is covered by the Mission 50 scenarios. |

### Scenario coverage

- **POPUP_LINK:** popup sign-in creates a Google-only synthetic account; a collision keeps the password prompt and pending Google credential; password sign-in links Google to the same UID; a different account password sign-in clears the pending credential.
- **REDIRECT_ISSUES:** redirect success; redirect collision opens the password prompt and links the same UID; disabled and unauthorized-domain redirect errors survive remount and language switch; Dari panel becomes RTL.
- **LINK_OUTCOME:** refused link shows "Signed in, but Google was not linked" and the credential conflict; transient network failure keeps the credential and `retryLink` succeeds; permanent conflict offers no retry; pending prompt survives panel remount.
- **POPUP_RECOVERY:** email sign-in closes an abandoned Google popup and completes in about 1.7 to 2.5 seconds, below the 20-second timeout.
- **LATE_POPUP:** Google popup runs on a secondary in-memory Auth instance. While its network answer is delayed, email sign-in completes in the main instance; releasing the late Google answer afterwards leaves the email session signed in and does not replace or sign out it.
- **EMAIL_LIMITS:** verification success cooldown, quota-exceeded cooldown, and an 18-second reset send across two tabs: one send request only.
- **TWO_TAB:** shared keep-signed-in sign-out propagates; account switch reloads the first tab; focus/visibility recheck signs out an account disabled by an admin; private capability is removed.
- **STALE_SESSION:** synthetic unverified password sign-up then Google merge; old password refresh token still refreshes and claims `password`, active-provider validation rejects it, and the real HTTP backend returns 401 `unauthorized` for that stale token; the backend also refuses an unverified password token with 403 `email_not_verified`; verified account becomes enrolled after refresh.
- **LOCALIZED_FEEDBACK:** neutral duplicate registration copy in EN, FA and PS at 390x844; correct LTR/RTL direction; no sideways dialog overflow.
- **SLOW_NETWORK:** a sign-in answer after the 20-second timeout still settles the session and updates the UI.

## Real production-build CSP checks

| Browser | Command | Cases | Checks | Result |
|---|---|---|---|---|
| Chromium | `npm run test:mission50-csp` | production same-origin desktop, production firebase-hosted desktop, production same-origin mobile | 22 | **Pass.** 0 CSP violations; helper inline bootstrap ran. |
| WebKit | `BROWSER=webkit npm run test:mission50-csp` | same 3 cases | 22 | **Pass.** 0 CSP violations; helper inline bootstrap ran. |

The script builds two real Vite production bundles (`same-origin` and `firebase-hosted`), compiles the shipped `vercel.json` header rules with the validator's path matcher, serves the bundle with those headers, loads the real Firebase SDK and exercises the helper iframe and handler popup. Helper requests use only the exact configured origin in each mode.

## Full unit suite

`npm test` runs `node --test` and `scripts/check-research.mjs` after preparing OCR assets.

- Initial full run on the worktree exposed fixture gaps from the stricter A49-16 rule (engine and browser-mock synthetic claims lacked `email_verified: true`) and two stale localization registry strings. The fixtures and registry were corrected.
- Final local run on the final worktree: **1511 tests, 1506 pass, 0 fail, 5 skipped, exit 0**; `scripts/check-research.mjs` passed (13 shipped rows, 0 overdue as of 2026-12-27).

## CI results

The pushed candidate runs `.github/workflows/web-checks.yml`. The workflow includes the existing `verify`, `auth-release-gate`, `emulator`, `browser`, `auth-webkit`, `scan-webkit`, integration and helper jobs.

### First candidate run

- Commit `c99be3e7b182f7bef42a20d208bff82289b08f87`, workflow run `52184439965` (BursYar web checks), run `52184439962` (Visual and UX checks) and run `52184440017` (Mission 31 localization audit).
- Passed: `verify` (including full unit suite and release pre-flight), `auth-release-gate`, `auth-webkit`, `scan-webkit`, all integration/helper jobs, Visual and UX checks and Mission 31 localization audit. Mission 50 `test:mission50-auth`, `test:auth-linking` and `test:auth-feedback` passed in the emulator job.
- Failed before the fix: `emulator` at existing `test:auth-browser` because its recovery test sent a second reset for the same address during the new 60-second cooldown, and `browser` at `document-production-gate-browser.mjs` because it still looked for the old single `/(.*)` CSP header rule. A further local Mission 22 check showed the verification-required banner mislabeled a still-unverified check during the successful-send cooldown as "too many requests".
- Fixed in commit `a41da092d0362792dbcd11f99378fdba7488712f`: separate local checks for the cooldown flow, split CSP route matching in the production gate, correct verification-required guidance during a successful-send cooldown, and a Mission 50 regression test for that guidance.

### Final candidate run

- **Commit:** `a41da092d0362792dbcd11f99378fdba7488712f`
- **Workflow run ID:** `52186616978` (`BursYar web checks`, completed success, attempt 1): https://github.com/AfghanistanianHub/BursYar/actions/runs/52186616978
- **Job summary:** all 10 jobs completed success: `verify` (full `npm test`, evaluation, storage/capacity, release pre-flight), `auth-release-gate`, `emulator`, `browser`, `auth-webkit`, `scan-webkit`, `trafilatura-integration`, `docling-integration`, `presidio-integration`, `macos-helper`.
- **Authentication and browser evidence in that run:** the emulator job passed `test:emulator`, `test:auth-emulator`, `test:mission50-auth` (Chromium 10 scenarios / 98 checks), `test:auth-linking` (38 checks), `test:auth-feedback` (27 checks), `test:auth-browser` (105 checks), `test:auth-mission22-browser` (37 checks), `test:mission33-email`, `test:mission34-public-beta`, `test:mission24-journey`, `test:mission25-persistence` and `test:workspace`; the browser job passed the full multilingual browser suite, all real OCR suites including `document-ocr-integration.mjs` and Mission 42 tables (so the local `06-ps-ocr` recognition note did not reproduce on CI), the Mission 50 CSP check, the production document gate, public-route matrix, visual/accessibility checks and the final build; `auth-webkit` passed the real production-build CSP check and the 10-scenario / 98-check Auth emulator suite in WebKit.
- **Other workflows on `a41da09`:** `Visual and UX checks` run `52186617002` completed success. The Mission 31 localization audit run `52184440017` completed success on the preceding commit `c99be3e`; `a41da09` only changes the verification-check guidance logic and test expectations, with no translation string or registry change.

## OCR and preserved regressions

- The Mission 49 OCR clearance is preserved: no OCR engine, OCR model or scholarship data was changed by Mission 50. Changed files are authentication, build guard, tests, verification mocks and documentation/translation registry.
- The full browser job in CI runs the real OCR suites (`document-ocr-integration.mjs`, `mission42-browser`, `mission42-tables`) and eligibility/localization suites. Local targeted unit checks passed 59 of 59.
- Local OCR integration note: `06-ps-ocr` read the synthetic Pashto word differently in this Linux runner (OCR output `"تحصيلي کچه: لسائس\tددد"` instead of the expected `لېسانس` token) in two runs, with 64 other checks passing. No OCR code changed; the script's only Mission 50 edit is the synthetic verified-email claim fixture. CI status for the real OCR job is recorded in the workflow run above.

## Final correction verification (28 December 2026)

Run locally on the final correction commit `5ff990558139fc74304f34a1c914884b5c30ef70` applied on base `ede8a74552b70f33e400b4a86ad0aac15caecc73` with pinned Playwright browsers (Chromium 1255 / Chrome for Testing 159.0.8154.6, WebKit 2388 / WebKit 27.2). Synthetic accounts and documents only. No push, deployment, cloud setting change, merge or hosted test was performed during these checks.

| Check | Command | Observed result |
|---|---|---|
| Auth environment contract | `npm run validate:auth-env` | **Pass.** Staging and preview owner actions printed with updated fail-closed preview wording. |
| Mission 50 unit suite | `npm run test:mission50` | **Pass.** 24 tests (16 existing + 8 new C50/guard/diagnostic tests), 0 fail. |
| Mission 48 suite | `npm run test:mission48` | **Pass.** 27 tests, 0 fail. |
| Full unit suite | `npm test` | **Pass.** 1519 tests: 1514 passed, 5 skipped, 0 failed; `check:research` passed. |
| Evaluation | `npm run test:evaluation` | **Pass.** 60 checks, offline fixtures only; no live Meta claim. |
| Localization | `npm run localization:audit` | **Pass.** 408 registered pending rows verified against source, 12/12 patches, 0 placeholder drift, 0 Pashto Latin-digit findings; human review still pending. |
| Research freshness | `npm run check:research` | **Pass.** All shipped rows inside their window as of 2026-12-28. |
| Local production build | `env -u VERCEL -u VERCEL_ENV -u VITE_AUTH_ENVIRONMENT -u RENDER npm run build` | **Pass.** Static guard passed; Vite production build completed. |
| Build guard: Vercel missing settings | `VERCEL=1 VERCEL_ENV=production npm run build` | **Exit 1.** 11 name-only failures; no secret values printed. |
| Build guard: Vercel local declaration | `VERCEL=1 VERCEL_ENV=production VITE_AUTH_ENVIRONMENT=local ... npm run build` | **Exit 1.** `local environment is refused in hosted Vercel or Render builds` and `VITE_AUTH_ENVIRONMENT matches VERCEL_ENV (production)` failed. |
| Build guard: Render unconfigured | `RENDER=true npm run build` | **Exit 1.** Hosted Render build stopped for missing `VITE_AUTH_ENVIRONMENT`/`VERCEL_ENV`. |
| Mission 50 real-SDK Auth emulator suite (Chromium) | `npm run test:mission50-auth` | **Pass.** 11 scenarios, 104 checks, 0 fail. Includes phone-width REDIRECT_ISSUES visibility and C50_02 delayed-Firebase input retention. |
| Mission 50 production CSP (Chromium) | `node verification/mission50-csp-browser.mjs` | **Pass.** 22 checks, 3 production cases, 0 CSP violations. |
| Account-linking wrapper (Chromium) | `npm run test:auth-linking` | **Pass.** 3 scenarios, 40 checks. |
| Auth feedback wrapper (Chromium) | `npm run test:auth-feedback` | **Pass.** 3 scenarios, 27 checks. |
| Email emulator (real SDK) | `npm run test:auth-emulator` | **Pass.** 43 checks; `emulator_merge_path_not_collision_proof`; live Firebase not verified. |
| Mission 22 auth regression (Chromium) | `npm run test:auth-mission22-browser` | **Pass.** 37 checks, 20 screenshots. |
| Auth experience browser (Chromium) | `npm run test:auth-browser` | **Pass.** 105 checks, 39 screenshots, 24 axe scans. |
| Real OCR browser integration (Chromium 1255) | `node verification/document-ocr-integration.mjs` | **Pass.** 66 PASS, 0 FAIL, including Pashto `06-ps-ocr`. |
| Production document gate (Chromium) | `node verification/document-production-gate-browser.mjs` | **Pass.** Production gate passed with no CSP violations or off-origin requests. |

### Status recorded separately

- **Corrected code commit:** `b8d17a9ec78a7412841f67a639df16f55f0406ba` (adds a 20-second startup wait in `tests/mission50-final-correction.test.js` after the CI `verify` `npm test` timeout; focused test 8/8 pass and local `CI=true npm test` passed 1519 tests, 1514 pass, 5 skip, 0 fail).
- **Vercel deployment status for `b8d17a9`:** **failure** (`Deployment has failed`) from the fail-closed hosted-build guard; Vercel Preview Comments check success. No hosted build success or hosted acceptance is claimed.
- **GitHub Actions status for `b8d17a9`:** run `52214400444` completed success for `verify`, `auth-release-gate`, `emulator`, `browser`, `auth-webkit`, `scan-webkit`, `docling-integration`, `presidio-integration`, `trafilatura-integration` and `macos-helper`; `visual-ux` run `52214400437` success. The emulator job passed Mission 50 Auth (including C50_02), auth-linking, auth-feedback, auth-browser and Mission 22; the browser job passed OCR, production document gate, responsive and accessibility checks; the `auth-webkit` and `scan-webkit` jobs passed in GitHub Actions. A green GitHub workflow is not a hosted build.
- **WebKit suites locally:** pinned WebKit 27.2 was installed, but this VM could not create an EGL display for the headless WebKit process (`Could not create EGL display: no supported platform available`). Local WebKit Mission 50 Auth and CSP suites did **not** run here and are **not** claimed as passing; the GitHub Actions WebKit jobs did complete success.
- **Hosted authentication acceptance:** **NOT VERIFIED**. Live Google, real email, real phones, live Vercel headers and live Firebase project settings were not tested.
- **Public release:** remains **NO-GO** and unauthorized.

## Limits

- Chromium and WebKit runs use desktop Linux browser engines, not physical phones or Safari on iOS.
- Emulator and synthetic Google tokens do not prove live Firebase/Google behavior, live email delivery, live CSP header behavior on Vercel, or live Render configuration.
- Hosted configuration and owner-dependent items remain open as listed in `HOSTED-CONFIGURATION-REQUIREMENTS.md` and `DEFECT-CLOSURE-MATRIX.md`.
