# Mission 48 — Regression Results

- **Date:** 2026-12-27 (updated after Mission 48B controlled integration)
- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Implementation/test candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Original preserved candidate HEAD:** `0d80c887f0ad83a28f22826b3c30bbc4f85f7bb0`
- **PR #203 head merged:** `f092f78063df9b1d89c173f1f5c3bce0915dd593`
- **Merge commit:** `fea5e2468cd6b664c60f2f3f140989c44b08d2cd`
- **Reconciliation fixture fix:** `1f5146f2d3941c98e4b613e27db83b56dd413e50`
- **Verification/CI fix commit:** `6d04bb8b8a01683b71b0b67881005235a1024b1b`
- **Current code candidate / verified HEAD:** `c353127664383896e704422373be9fc7ca82a42d`
- **Branch:** `freebuff/bff9ce68e1ab45694c2ac88c` (only branch pushed; no merge to `main`/base)
- **CI on code candidate `c353127…`: PASS**
  - **BursYar web checks run `52090281668`** — completed `success`:
    `verify` `161067211521`, `auth-release-gate` `161067211459`,
    `trafilatura-integration` `161067211122`, `docling-integration` `161067211413`,
    `presidio-integration` `161067211490`, `emulator` `161067211730`,
    `browser` `161067211433`, `scan-webkit` `161067211400`, `macos-helper` `161067211734`.
  - **Visual and UX checks run `52090281646`** — completed `success`; `visual-ux`
    `161067210449`.
  - **Vercel Preview Comments** check `161067375009` passed; Vercel commit status `success`.
  - **Mission 31 localization audit:** not triggered for `c353127…` (no registry/worksheet
    paths changed); prior run `52085450344` on `1f5146f…` was `success`.
- **Documentation-only commit:** the documentation commit's own CI run IDs are reported in the
  Mission 48B final coordinator message; they do not change the verified code candidate
  `c353127…`.

## 1. Local commands and observed results

| Command | Exit | Observed result |
|---|---|---|
| `npm ci` | 0 | Dependencies installed from lockfile (lockfile unchanged). |
| `npm run prepare:ocr` | 0 | OCR assets prepared; also ran as `pretest`. |
| `npm test` (local, `6d04bb8…` content) | 0 | Full local run after CI fixes: `tests 1494`, `pass 1489`, `fail 0`, `skipped 5`, `cancelled 0`; includes research freshness check (13 rows, 0 overdue as of 2026-12-27). |
| `node --test` focused auth/account-panel set (local, `c353127…`) | 0 | `tests 56`, `pass 56`, `fail 0` (`mission48-auth-reliability`, `mission48-environment`, `mission22-auth-status`, `mission33-remediation`, `auth-feedback-surface`, `account-panel`). |
| `npm run test:mission48` | 0 | 27 tests, 27 pass (18 reliability + 9 environment). |
| `npm run validate:auth-env` | 0 | Static PASS: `{passed:true, checks:113, failures:[], ownerActions:2}` (staging and preview Firebase configuration). Deployment-mode validation remains fail-closed locally (missing env/separate Firebase), as documented in `ENVIRONMENT-CONTRACT.md`. |
| `npm run build` | 0 | Local PASS at `a23e2db…`; CI browser job step 34 on `c353127…` PASS. |
| `npm run release:check` | 0 | Local PASS at `a23e2db…`; CI verify job on `c353127…` PASS; `RELEASE.md` untouched. |
| `npm run test:evaluation` / `test:evaluation:kit` | 0 | 60 checks / 5 tests PASS; offline fixture mode (`liveMetaVerified:false`). Also run in CI verify job. |
| `npm run test:auth-emulator` | 0 | Local PASS 40 checks (`LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS`, `liveFirebaseVerified:false`, `linking:"merged_by_firebase"`). CI emulator job PASS on `c353127…`. |
| `npm run test:emulator` | 0 in CI | Local earlier blocked by missing Java; CI emulator job `161067211730` runs Firestore + Auth emulators with Java 21 and passed on `c353127…`. |
| `npm run localization:audit` | 0 | 401 pending rows, 0 placeholder drift, 12/12 patches, 0 unregistered; no human approval. |
| `npm run check:research` | 0 | 13 shipped rows inside windows; 0 overdue as of 2026-12-27. |
| `npm audit --omit=dev` | 0 | 0 vulnerabilities (also run in CI verify job). |
| `verification/mission33-email-delivery-browser.mjs` | 0 | Local PASS 58 checks with Chromium runtime workaround; CI emulator job on `c353127…` PASS. |
| `verification/mission40-scan-recovery-browser.mjs` | 0 | Local Chromium 159 PASS (`MISSION 40 SCAN RECOVERY PASSED`); CI browser (Chromium) and `scan-webkit` (WebKit) on `c353127…` PASS. |
| `verification/browser.mjs` | 0 | Local single case `en:320` PASS; full EN/FA/PS × widths matrix passed in CI browser job (`Run the multilingual browser suite`, `success`). |
| `verification/auth-linking-browser.mjs` | 0 | Local PASS 36 checks (English + Dari) at `c353127…`; CI browser step 13 PASS. |
| `verification/signed-out-browser.mjs`, `research-browser`, `semantic-search-cancellation`, `document-review-browser`, `document-preview-browser`, `document-library-browser` | 0 | Local PASS; CI browser job also PASS on `c353127…`. |
| Remaining browser/OCR suites (`dashboard`, `auth-feedback`, `local-pdf`, Mission 24/25/27/31/33/38/39/40/41/42 + tables, public-route matrix, animation, responsive, production gate, audit remediation, pathfinder map) | 0 in CI | All steps of browser job `161067211433` and `scan-webkit` `161067211400` succeeded on `c353127…`. |
| Hosted acceptance (30 rows) | — | **NOT RUN** — preconditions unmet (see `HOSTED-ACCEPTANCE-RESULTS.md`). |

### Local browser environment note

The VM initially lacked Chromium shared libraries and Java. For local debugging, the needed
runtime libraries were extracted under `/tmp/sysroot` with `/tmp/fonts.conf`; this made local
Chromium 159 runs possible (browser case, `mission33-email`, Mission 40 Chromium, and the scripts
listed above). WebKit was not installed locally; CI `scan-webkit` covers desktop WebKit on Linux.
Local results are supplementary; the CI run on `c353127…` is the full verification.

## 2. GitHub Actions CI results

### 2a. Final code candidate `c353127664383896e704422373be9fc7ca82a42d` — PASS

| Workflow / run | Job (ID) | Result | Coverage |
|---|---|---|---|
| BursYar web checks `52090281668` | `verify` (`161067211521`) | success | `npm audit --omit=dev`, `validate:auth-env`, full `npm test`, evaluation, Mission 34 storage/capacity, `release:check`. |
| same | `auth-release-gate` (`161067211459`) | success | validator, `test:mission48`, auth/session/release/localization Node tests. |
| same | `trafilatura-integration` (`161067211122`) | success | real Python extractor integration. |
| same | `docling-integration` (`161067211413`) | success | Docling PDF evidence/dry-run boundary. |
| same | `presidio-integration` (`161067211490`) | success | real privacy scanner and gateway boundary. |
| same | `emulator` (`161067211730`) | success | `test:emulator` (Auth+Firestore), `test:auth-emulator`, `test:auth-browser`, `test:auth-mission22-browser`, `test:mission33-email`, `test:mission34-public-beta`, `test:mission24-journey`, `test:mission25-persistence`, `test:workspace`. |
| same | `browser` (`161067211433`) | success | all 41 steps succeeded: multilingual browser suite, dashboard/visual, auth feedback/linking/signed-out, research/semantic cancellation, document review/library/local PDF/OCR integration, Mission 24/25/27/31/33/38/39/40/41/42 + transcript/table OCR regressions, document preview/build/public route matrix/animation/responsive/production gate/audit remediation/pathfinder map. |
| same | `scan-webkit` (`161067211400`) | success | `test:mission40-browser` with `BROWSER=webkit` (desktop WebKit on Linux). |
| same | `macos-helper` (`161067211734`) | success | Swift native helper compile + self-test. |
| Visual and UX checks `52090281646` | `visual-ux` (`161067210449`) | success | visual/UX checks. |
| Status/check | Vercel Preview Comments `161067375009`; Vercel status | success | protected preview check; target `https://vercel.com/afghan-hub-s-projects/bursyar/FkMeXcurHtZAQPkQW4umtiaHjBDb`. |

No Amplify check run was created for `c353127…` (11 check runs total: nine web-checks jobs,
`visual-ux`, Vercel Preview Comments).

### 2b. Intermediate CI history (fixed on the same branch)

| SHA | Workflow run | Result | Cause / action |
|---|---|---|---|
| `1f5146f…` | web checks `52085450382` | failure | browser, scan-webkit, emulator failed. Browser verification server fixtures lacked the provider claim; Mission 33 reset flow logged an expected origin-rejection as a client error. Fixed in `6d04bb8…`. |
| `1f5146f…` | Visual and UX `52085450327`; Mission 31 `52085450344` | success | — |
| `6d04bb8…` | web checks `52088664899` | failure | only browser job failed, at step `Run node verification/auth-linking-browser.mjs` (step 13); the emulator job and all other jobs succeeded. Mission 48's stale-mount guard consumed the one-shot redirect issue on a superseded startup panel. Fixed in `c353127…`. |
| `6d04bb8…` | Visual and UX `52088664805` | success | — |

## 3. Mission 27 / Mission 33 / OCR regressions

- Mission 27 and Mission 33 regression tests are included in full `npm test` and the CI
  `auth-release-gate` job and pass locally; `test:mission33-email` passes locally (58 checks) and
  in CI emulator job `161067211730`.
- Mission 22/24/34/41/42 journal, auth-status, enrollment, OCR language/damage/JPEG-guard/
  uncertain-evidence unit tests are included in full `npm test` and pass.
- **Preserved PR #203 OCR fixes:** C42-09 uncertain-rule facts fix (`engine/deterministic.js`,
  `38beaa1…`) and flaky stalled-OCR test fix (`1596fef…`) are ancestors of `c353127…` through the
  merge commit `fea5e24…`. The M42-01–06 second review found no blocker. Mission 48 did not modify
  OCR pipeline logic; OCR browser suites (Mission 38/39/40/41/42 + tables, document OCR
  integration) passed in CI browser job and WebKit `scan-webkit` on `c353127…` (mocked/local
  fixtures, not hosted).
- Independent OCR clearance remains tied to `ff7f45a…`; remaining open items: multilingual
  conflicting GPA feedback, JPEG dimension guard edge, translation human review, and M42-07
  physical-device verification. Hosted Phase 14 remains NOT RUN.

## 4. Test integrity notes

- No assertions were weakened to make CI pass. Updated expectations are deliberate:
  provider fixtures declare `google.com` for legitimate synthetic tokens; github/unsupported
  providers still expect 401; origin rejection maps to `emailOriginNotAuthorized`; localization
  registry counts updated from 387 to 401 exact rows reflecting the 14 new Mission 48 pending
  strings; `M28-D01` cooldown timer test waits for the emitted state instead of polling at a
  fixed 25 ms boundary.
- Mission 48B fixture changes:
  - `1f5146f…`: only the new C42-09 test fixture token gained `firebase.sign_in_provider:
    "google.com"` (server policy unchanged; unsupported/missing provider still 401).
  - `6d04bb8…`: synthetic `verify` callbacks in 25 browser verification scripts now declare the
    same legitimate provider claim; `src/account-panel.js` excludes the expected
    `emailOriginNotAuthorized` outcome from password-reset client-error reporting, matching the
    verify flow.
  - `c353127…`: real product fix in `src/account-panel.js`; `auth-linking-browser.mjs` (existing
    regression test, not weakened) verifies the redirect-collision prompt opens and links one UID.
- `tests/auth-feedback-surface.test.js` still requires mocked `src/auth.js` surface parity; no new
  exports were added to `src/auth.js`. `src/auth.js` still has exactly three
  `sendWithContinueFallback(` occurrences.

## 5. CI status

**PASS on code candidate `c353127664383896e704422373be9fc7ca82a42d`**: web checks run
`52090281668` and Visual and UX checks run `52090281646` completed `success`, with Vercel
Preview Comments passed. Shared-Firebase owner-decision conflict, hosted acceptance, genuine
OAuth/email receipt, browser physical devices, translation review, and independent audit remain
open as listed in `INDEPENDENT-AUDIT-HANDOFF.md`. The documentation-only commit's CI run ID is
reported in the final coordinator message.
