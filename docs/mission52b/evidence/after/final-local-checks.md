# Final Local Checks — Evidence Summary

**Date:** 2026-12-28 (UTC)  
**Branch:** `work/mission52b-final-visual-remediation`  
**Environment:** local private workspace, Linux, Playwright 1.65.2, Chromium/Firefox/WebKit; Firebase Auth emulator `demo-bursyar` for auth suites; Chromium CDP throttling for benchmark.

This file summarizes observed local runs. See `../../VERIFICATION-RESULTS.md` for scope and limits. Local passes do not change report-level `NOT VERIFIED` statuses (missing audit reports and DOC-01/DOC-02 recovery package).

| Check | Command | Observed result |
|---|---|---|
| Full Node suite | `npm test` | 1562 tests, 1557 pass, 0 fail, 5 skipped (exit 0) |
| Mission 52B units | `npm run test:mission52b` | 43 tests in four files, pass (included in full suite) |
| Targeted fixes | `node --test tests/auth-feedback-surface.test.js tests/mission34-enrollment.test.js` | 12/12 pass |
| Build | `npm run build` | exit 0, `✓ built in 23.73s` |
| Auth env contract | `npm run validate:auth-env` | exit 0, `Auth environment contract checks passed.` |
| Localization | `npm run test:mission52b-localization` | exit 0; 138 changed/new strings; 516 pending rows; 0 added/0 refreshed on rerun; 230 verified registered rows; 0 placeholder drift; 0 Pashto Latin digits; `PENDING_HUMAN_REVIEW` |
| Dependency audit | `npm audit --omit=dev` | exit 0, `found 0 vulnerabilities` |
| Final matrix | `verification/mission52b-final-matrix-browser.mjs` (3 browsers) | Chromium 819/819 (24 combos, 198 s); Firefox 819/819 (24 combos, 244 s); WebKit 819/819 (24 combos, 317 s); 0 fail each |
| Responsive / RTL / reflow | `verification/mission52b-responsive-browser.mjs` | Chromium 559/559; Firefox 559/559; WebKit 559/559; 0 fail each |
| Stability / CLS | `verification/mission52b-stability-browser.mjs` | Chromium 186/186 (max CLS 0.0755, limit 0.10; metric fallback ratio 0.502); WebKit 156/156 geometry pass (metric fallback verified); Firefox 84/84 geometry checks, **font-swap geometry NOT VERIFIED** (engine ignores `size-adjust` on `local()` fallback faces) |
| Document loss / workspace | `verification/mission52b-document-loss-browser.mjs` | Chromium 56/56; Firefox 56/56; WebKit 56/56; 0 fail each |
| Dashboard geometry | `verification/mission52b-dashboard-browser.mjs` | 4/4 combinations passed (`en@320`, `fa@320`, `ps@320`, `fa@1280`), 8 checks, 0 fail; report timestamp `2026-12-28T08:39:21Z` |
| Auth UX (Mission 52B) | `npm run test:mission52b-auth` (Chromium, WebKit); Firefox rerun after test-only fix | Chromium 4 scenarios/130 checks; Firefox 4/130; WebKit 4/130; 0 fail |
| Auth security (Mission 50) | `npm run test:mission50-auth`; `BROWSER=webkit npm run test:mission50-auth` | Chromium 11 scenarios/104 checks; WebKit 11 scenarios/104 checks; 0 fail |
| CSP | `npm run test:mission50-csp`; `BROWSER=webkit npm run test:mission50-csp` | Chromium 22 checks/0 CSP violations; WebKit 22 checks/0 CSP violations; exit 0 |
| Auth linking | `npm run test:auth-linking` | 3 scenarios, 40 checks pass |
| Auth feedback | `npm run test:auth-feedback` | 3 scenarios, 27 checks pass |
| Mission 22 auth regression | `npm run test:auth-mission22-browser` | 37 checks, 20 screenshots, passed |
| Mission 33 email delivery | `npm run test:mission33-email` | 58 checks, `MISSION 33 EMAIL DELIVERY REGRESSION PASSED` |
| Auth experience + axe | `npm run test:auth-browser` | 105 checks, 24 axe scans, 39 screenshots, passed |
| Low-bandwidth benchmark | `node verification/mission52b-low-bandwidth.mjs --label=final-reconcile --runs=2 --langs=en,fa,ps` | 19/19 checks pass, 0 fail; cold 400 kbit/s first visible text median EN 478 / FA 480 / PS 512 ms, worst 488 / 488 / 540 ms (limit 2500 ms); `final-reconcile.json` completed `2026-12-28T08:41:39Z` |

## Notes

- **Firefox auth test-only fix:** the first Firefox auth run failed one `RTL_EMAIL` check because Firefox `innerText` strips bidi control characters (LRI/PDI), while Chromium and WebKit retain them. The test now reads DOM `textContent` for isolate characters and `innerText` for visible email characters; no application code changed. Firefox rerun passed 130/130.
- **Earlier full test failures fixed:** (1) `engine/server.js` startup log race before `server.listen` was ready; (2) auth mocks in dashboard/document-loss verification scripts missing `identityEndsSession`. Clean full rerun passed 1557/0/5.
- **Evidence files:**
  - `mission52b-final-matrix-{chromium,firefox,webkit}.json`
  - `mission52b-responsive-{chromium,firefox,webkit}.json`
  - `mission52b-stability-{chromium,firefox,webkit}.json`
  - `final-matrix/` (18 Chromium key-width PNGs)
  - `auth/` (7 PNGs), `dashboard/` (12 PNGs + `report.json`), `documents/` (18 PNGs across 3 browsers)
  - `../benchmarks/final-reconcile.json`
- Fresh CI run IDs for the final implementation SHA are recorded in `../../INDEPENDENT-REVIEW-HANDOFF.md` and `../../VERIFICATION-RESULTS.md`.
