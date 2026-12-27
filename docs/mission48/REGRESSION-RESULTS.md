# Mission 48 — Regression Results

- **Date:** 2026-12-27
- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Implementation/test candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Branch:** `freebuff/bff9ce68e1ab45694c2ac88c`
- **CI:** **CI NOT RUN** — branch not pushed. No GitHub Actions run IDs or conclusions exist.
  Reason: deployment safety (confirming a push can only create a protected preview) could not be
  verified from this workspace, and the mission says to stop before pushing when uncertain.

## 1. Required commands and observed results

| Command | Exit | Observed result |
|---|---|---|
| `npm ci` | 0 | Dependencies installed from lockfile (run before implementation checks; lockfile unchanged). |
| `npm run prepare:ocr` | 0 | OCR assets prepared; also ran as `pretest`. |
| `npm test` | 0 | Final full run after audit fixes: `tests 1486`, `pass 1481`, `fail 0`, `skipped 5`, `cancelled 0`, `todo 0`, duration 48.0 s; includes research freshness check (13 shipped rows, 0 overdue as of 2026-12-27). Ran on the exact code candidate content; committed without content changes. |
| `npm run build` | 0 | Final Vite build succeeded (`✓ built in 5.75s`); build stamp at candidate SHA verified by `release:check`. |
| `npm run release:check` | 0 | Pass at candidate SHA on clean tree after fetching `origin/main` ref. Steps 1–6 pass: tree clean; RELEASE.md rows valid/exist; hostname agreement; research freshness; build stamped HEAD; rehearsal smoke passes all four scenarios (`passed:true`, `failures:[]`). First run before `origin/main` existed failed only `the recorded branch main is available to compare against`; rerun after fetch passed. `RELEASE.md` not modified. |
| `npm run test:evaluation` | 0 | `passed:true`, 60 checks; mode `OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`, `liveMetaVerified:false`, `semanticModelAccuracyEvaluated:false` (fixture/mocked evidence, not live model accuracy). |
| `npm run test:evaluation:kit` | 0 | 5 tests, 5 pass, 0 fail. |
| `npm run test:auth-emulator` | 0 | Firebase Auth emulator synthetic suite PASS: `checks:40`, `linking:"merged_by_firebase"`, `passed:true`, mode `LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS`, `liveFirebaseVerified:false`. |
| `npm run test:auth-browser` | 1 (environment) | **NOT RUN**: Firebase Auth emulator started; `auth-experience-browser.mjs` failed at Chromium launch: `libglib-2.0.so.0: cannot open shared object file`. |
| `npm run test:auth-mission22-browser` | 1 (environment) | **NOT RUN**: same Chromium shared-library failure. |
| `npm run test:emulator` | 1 (environment) | **NOT RUN**: Firestore emulator requires Java: `Could not spawn 'java -version'` (Auth-only emulator is Node-based and worked). |
| `npm run test:browser` | 1 (environment) | **NOT RUN**: browser parallel children (en/fa/ps) exited code 1; Chromium shared-library failure (`libglib-2.0.so.0`). |
| `npm run localization:audit` | 0 | 401 registered pending entries; 401 worksheet rows; annotated 27; patches verified 12/12; unregistered findings 0; placeholder drift 0; Pashto Latin digits 0; generated `docs/mission31/*` regenerated without human approval. |
| `npm run check:research` | 0 | 13 shipped rows inside recheck windows; 0 overdue as of 2026-12-27. |
| `npm audit --omit=dev` | 0 | `found 0 vulnerabilities`. |
| `npm run test:mission48` | 0 | 27 tests, 27 pass, 0 fail (`tests/mission48-auth-reliability.test.js` 18 + `tests/mission48-environment.test.js` 9), including post-audit behavioral linking and staging-rewrite regression tests. |
| `npm run validate:auth-env` | 0 | Static PASS: `{passed:true, checks:113, failures:[], ownerActions:2}`; two `OWNER ACTION` lines for staging and preview Firebase configuration. |
| `node --test` focused auth/release/localization set (pre-audit-fix baseline run) | 0 | 89 tests, 89 pass, 0 fail (auth-host, auth-email, auth-email-verification, auth-feedback-surface, mission22-auth-status, mission27-regressions, mission33-remediation, firebase-account-check, review-pilot-policy, review-pilot-integration, release-check, mission31-localization). All files also pass in the final full `npm test`. |
| `node --test` post-audit focused auth set | 0 | 103 tests, 103 pass, 0 fail (auth-host, auth-email, auth-feedback-surface, mission22-auth-status, mission33-remediation, firebase-account-check, mission27-regressions, account-capability, server, mission48-auth-reliability, mission48-environment). |
| `node --test` 20 patched API/engine files | 0 | 134 tests, 134 pass (run with `--test-concurrency=4` before final commit; folded into full `npm test` final result). |
| `node verification/auth-feedback-browser.mjs` | 1 (environment) | **NOT RUN**: Chromium launch failed (`libglib-2.0.so.0`). |
| `node verification/auth-linking-browser.mjs` | 1 (environment) | **NOT RUN**: same. |
| `node verification/signed-out-browser.mjs` | 1 (environment) | **NOT RUN**: same. |
| `npm run test:mission33-email` | 1 (environment) | **NOT RUN**: emulator started; browser script failed at Chromium launch (`libglib-2.0.so.0`). |
| `npm run test:mission27-browser`, `test:mission33-two-tab`, `test:mission24-browser`, `test:mission31-browser`, `test:mission38-browser`, `test:mission40-browser`, `test:mission41-browser`, `test:mission42-browser`, `test:mission42-tables`, `test:mission39-browser`, `test:ocr` | — | **NOT RUN**: all require Chromium/WebKit browser; VM lacks Chromium shared libraries and WebKit binaries. No emulator/mock/local proxy substituted for protected-hosted evidence. |

### Validator deployment-mode checks (fail-closed observed)

| Command | Exit | Observed failures |
|---|---|---|
| `node scripts/validate-auth-environment.mjs --env production` | 1 | 10 failures: target Vercel env vars not present locally (`VITE_AUTH_ENVIRONMENT`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_AUTH_HANDLER_MODE`, `VITE_PUBLIC_SITE_URL`, `VITE_AUTH_AUTHORIZED_HOSTS`, `VITE_FIREBASE_API_KEY` presence, `BURSYAR_ORIGIN`, `FIREBASE_PROJECT_ID`). Fail-closed expected outside deployment. |
| `--env staging` | 1 | 18 failures: staging Firebase project/authDomain null (`owner_action_required`), contract status not active, unset deployment env vars. |
| `--env preview` | 1 | 5 failures: preview Firebase unconfigured, contract not active, unset deployment env. |
| `--env local` | 1 | 7 failures: local deployment env vars absent in workspace. |

Production alignment with proper env values is covered by `tests/mission48-environment.test.js`:
production validation passes when aligned and fails on each drift (wrong host/Firebase/backend/
storage/handler/CSP/rewrite).

## 2. Browser/emulator environment limits (observed, not PASS)

- **Chromium/WebKit:** Playwright Chromium headless shell installed, but launch fails:
  `/workspace/homes/.../.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell: error while loading shared libraries: libglib-2.0.so.0: cannot open shared object file`.
  VM user is non-root; system libraries were not installed, and WebKit was not available. All
  Chromium/WebKit coverage is **NOT RUN** in this environment and must run in CI or an environment
  with browser dependencies.
- **Java/Firestore emulator:** `java` is absent from PATH; `test:emulator` fails at
  `Could not spawn 'java -version'`. The Auth-only emulator (`test:auth-emulator`) does not require
  Java and passed 40 checks.

## 3. Mission 27 / Mission 33 / OCR regressions

- Mission 27 and Mission 33 regression tests are included in the focused auth sets (89/89
  pre-audit baseline, 103/103 post-audit) and in full `npm test`; all pass locally. Mission 33 copy/browser scripts were updated to the new origin copy
  expectations but the browser script itself could not execute (Chromium library failure).
- Mission 22/24/34/41/42 journal, auth-status, enrollment, OCR language/damage/JPEG-guard/
  uncertain-evidence unit tests are included in full `npm test` and pass locally.
- Browser OCR suites (`mission42-browser`, `mission42-tables`, `mission38/40/41` browsers) are
  **NOT RUN** because Chromium cannot launch; Mission 42 clearance remains tied to `ff7f45a…` and
  its open items (C42-09, multilingual GPA conflict, JPEG guard edge, translation human review,
  M42-07 physical device) remain open.

## 4. Test integrity notes

- No assertions were weakened to make CI pass. Updated expectations are deliberate:
  provider fixtures declare `google.com` for legitimate tokens; github/unsupported providers now
  expect 401; origin rejection maps to `emailOriginNotAuthorized`; localization registry counts
  updated from 387 to 401 exact rows and worksheet lines 388→402 reflecting the 14 new Mission 48
  pending strings; `M28-D01` cooldown timer test now waits for the emitted state instead of polling
  at a fixed 25 ms boundary (still requires subscriber emission within 2 s and resend action
  visible), removing a load-dependent race without weakening the assertion.
- `tests/auth-feedback-surface.test.js` still requires mocked `src/auth.js` surface parity; no new
  exports were added to `src/auth.js`.
- `src/auth.js` still has exactly three `sendWithContinueFallback(` occurrences; Mission 33 source
  wiring assertions preserved/updated intentionally.

## 5. CI status

**CI NOT RUN.** `web-checks.yml` configures `validate:auth-env` in the verify job and adds the
`auth-release-gate` job running validator, `test:mission48`, and authentication node tests, but no
GitHub Actions run was triggered because the branch was not pushed. Hosted acceptance remains
blocked until CI runs on the exact pushed SHA and passes. Do not declare Mission 48 complete
because local tests are green.
