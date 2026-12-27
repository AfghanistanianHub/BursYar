# Mission 50: Authentication regression results

- **Candidate branch:** `freebuff/1d09fea0330eb392051ec84a`
- **Candidate code commit:** `PENDING_CANDIDATE_SHA`
- **Mission 48B documentation base:** `e39946897867d01fa00797ef0a2289e3f0f2ed91`
- **Mission 49 audit:** `dff3e771a4ef2b5df62452525034c9146a07f262`
- **CI run:** `PENDING_CI_RUN_ID` (workflow `BursYar web checks`)
- **Date:** 27 December 2026
- **Data boundary:** Synthetic accounts and documents only. No live Firebase project, Google account, inbox, Vercel deployment or Render service was used.

## Local checks on the candidate code

All commands below ran in the candidate worktree before the candidate commit was pushed. Logs are summarized here; the commands are reproducible.

| Check | Command | Result |
|---|---|---|
| Auth environment contract | `npm run validate:auth-env` | **Pass.** 2 owner actions printed for staging and preview. |
| Mission 48 reliability and environment | `npm run test:mission48` | **Pass.** 27 tests, 27 pass, 0 fail. |
| Mission 50 remediation unit tests | `npm run test:mission50` | **Pass.** 15 tests, including deliverable and owner-dependent checks. |
| Auth, account and status unit tests | `node --test tests/mission48-auth-reliability.test.js tests/mission48-environment.test.js tests/mission22-auth-status.test.js tests/firebase-account-check.test.js tests/mission50-auth-remediation.test.js` | **Pass** on re-run after the final edits. |
| Engine, privacy and localization unit batch | `node --test tests/mission50-auth-remediation.test.js tests/auth-quota.test.js tests/firebase-account-check.test.js tests/hosted-startup.test.js tests/mission42-localization.test.js tests/mission41-localization.test.js tests/mission32-release-candidate.test.js tests/mission34-copy.test.js` | **Pass.** 57 tests, 57 pass, 0 fail. |
| Full unit suite | `npm test` | **Pass.** 1510 tests, 1505 pass, 0 fail, 5 skipped; `check-research` also passed. |
| Eligibility, localization and OCR unit tests | `node --test tests/eligibility-condition-visible.test.js tests/mission31-localization.test.js tests/mission41-localization.test.js tests/mission42-c42-09-uncertain-rule-facts.test.js tests/mission42-ocr-language.test.js tests/mission42-localization.test.js tests/ocr-selfhosted.test.js tests/ocr-vendor-candidate.test.js tests/mission18-evaluate-clock.test.js tests/localized-date.test.js` | **Pass.** 59 tests, 59 pass, 0 fail. |
| Localization reconciliation | `npm run localization:audit` | **Pass.** 408 registered pending rows; 122 Mission 31/32/41/42/48 rows verified verbatim (including 22 Mission 48 rows: 14 earlier plus 8 new/updated Mission 50 copy rows), 12/12 patches, 0 placeholder drift, 0 Pashto strings with Latin digits. All rows remain `PENDING_HUMAN_REVIEW`. |
| Research freshness | `node scripts/check-research.mjs` | **Pass.** 13 shipped rows, 0 overdue as of 2026-12-27. |
| Build guard: local build | `env -u VERCEL -u VERCEL_ENV -u VITE_AUTH_ENVIRONMENT npm run build` | **Pass.** Static guard: 137 checks; Vite build succeeded. |
| Build guard: fail closed | `VERCEL=1 VERCEL_ENV=production npm run build` with no deployment settings | **Exit 1.** 11 name-only failures, no secret values printed. |
| Build guard: production contract | `VERCEL=1 VERCEL_ENV=production` with synthetic non-secret production values | **Pass.** 156 checks; Vite build succeeded. |
| Real OCR browser integration | `node verification/document-ocr-integration.mjs` | 64 PASS checks, 1 FAIL check in this local Linux runner (`06-ps-ocr`); see the OCR note below. The same script and CI job are part of the pushed workflow run. |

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
- Final local run on the final worktree: **1510 tests, 1505 pass, 0 fail, 5 skipped, exit 0**; `scripts/check-research.mjs` passed (13 shipped rows, 0 overdue as of 2026-12-27).

## CI results

The pushed candidate runs `.github/workflows/web-checks.yml`. The workflow includes the existing `verify`, `auth-release-gate`, `emulator`, `browser`, `auth-webkit`, `scan-webkit`, integration and helper jobs.

- **Workflow run ID:** `PENDING_CI_RUN_ID`
- **Job summary:** `PENDING_CI_JOB_SUMMARY`

## OCR and preserved regressions

- The Mission 49 OCR clearance is preserved: no OCR engine, OCR model or scholarship data was changed by Mission 50. Changed files are authentication, build guard, tests, verification mocks and documentation/translation registry.
- The full browser job in CI runs the real OCR suites (`document-ocr-integration.mjs`, `mission42-browser`, `mission42-tables`) and eligibility/localization suites. Local targeted unit checks passed 59 of 59.
- Local OCR integration note: `06-ps-ocr` read the synthetic Pashto word differently in this Linux runner (OCR output `"تحصيلي کچه: لسائس\tددد"` instead of the expected `لېسانس` token) in two runs, with 64 other checks passing. No OCR code changed; the script's only Mission 50 edit is the synthetic verified-email claim fixture. CI status for the real OCR job is recorded in the workflow run above.

## Limits

- Chromium and WebKit runs use desktop Linux browser engines, not physical phones or Safari on iOS.
- Emulator and synthetic Google tokens do not prove live Firebase/Google behavior, live email delivery, live CSP header behavior on Vercel, or live Render configuration.
- Hosted configuration and owner-dependent items remain open as listed in `HOSTED-CONFIGURATION-REQUIREMENTS.md` and `DEFECT-CLOSURE-MATRIX.md`.
