# Final Local Checks — Evidence Summary

**Date:** 2026-12-28 (UTC)  
**Branch:** `work/mission52b-final-visual-remediation`  
**Final implementation SHA:** `b7d76eb2ad751a43fe2411d5ddfd41d6d55b343a` (on merge `be9e14d`; follow-up `25b4bbd` carried the merged-head local checks; `b7d76eb` changes font fallback CSS and stability evidence only).  
**Environment:** local private workspace, Linux, Playwright 1.65.2, Chromium/Firefox/WebKit; Firebase Auth emulator `demo-bursyar` for auth suites; Chromium CDP throttling for benchmark.

This file summarizes observed local runs. See `../../VERIFICATION-RESULTS.md` for scope, result provenance and limits. Local passes do not change report-level `NOT VERIFIED` statuses or `INCOMPLETE` DOC-01/DOC-02 status (missing audit reports and recovery package).

| Check | Command | Observed result |
|---|---|---|
| Full Node suite (merged head) | `npm test` | 1572 tests, 1567 pass, 0 fail, 5 skipped (exit 0) |
| Mission 52B units (merged head) | `npm run test:mission52b` | 53 tests, 53 pass, 0 fail (five files incl. recovery) |
| Recovery units | `node --test tests/mission52b-documents-recovery.test.js` | 10 tests, 10 pass, 0 fail |
| Auth surface + recovery | `node --test tests/auth-feedback-surface.test.js tests/mission52b-documents-recovery.test.js` | 15/15 pass (after adding `identityEndsSession` to doc-recovery browser mock) |
| Build (merged head) | `npm run build` | exit 0, `✓ built in 8.34s` |
| Auth env contract | `npm run validate:auth-env` | exit 0, `Auth environment contract checks passed.` |
| Localization (merged head) | `npm run test:mission52b-localization` | exit 0; 175 changed/new strings; 553 pending rows (37 added by DOC-01/02); 267 verified registered rows; 0 placeholder drift; 0 Pashto Latin digits; `PENDING_HUMAN_REVIEW` |
| Dependency audit | `npm audit --omit=dev` | exit 0, `found 0 vulnerabilities` |
| Final matrix (pre-DOC-merge `78f55d1`) | `verification/mission52b-final-matrix-browser.mjs` | Chromium 819/819 (24 combos, 198 s); Firefox 819/819 (24 combos, 244 s); WebKit 819/819 (24 combos, 317 s); 0 fail each |
| Responsive / RTL / reflow (pre-DOC-merge `78f55d1`) | `verification/mission52b-responsive-browser.mjs` | Chromium 559/559; Firefox 559/559; WebKit 559/559; 0 fail each |
| Stability / CLS (pre-DOC-merge `78f55d1`; Chromium rerun on final code) | `verification/mission52b-stability-browser.mjs` | Chromium 186/186 on final code with default DejaVu fonts (max CLS 0.0757, limit 0.10; metric fallback ratio 0.502) and 186/186 with CI-like Liberation Serif fonts (`mission52b-stability-chromium-liberation.json`); earlier `78f55d1` Chromium max CLS 0.0755; WebKit 156/156 geometry pass (metric fallback verified); Firefox 84/84 geometry checks, **font-swap geometry NOT VERIFIED** (engine ignores `size-adjust` on `local()` fallback faces) |
| Document loss / workspace (rerun on merged head) | `verification/mission52b-document-loss-browser.mjs` | Chromium 56/56; Firefox 56/56; WebKit 56/56; 0 fail each |
| DOC-01/DOC-02 recovery browser (merged head) | `node verification/mission52b-doc-recovery-browser.mjs` | 69/69 checks pass, 0 fail (Chromium, EN/FA/PS; mocked auth/extraction, real engine API + SQLite) |
| Dashboard geometry (pre-DOC-merge `78f55d1`) | `verification/mission52b-dashboard-browser.mjs` | 4/4 combinations passed (`en@320`, `fa@320`, `ps@320`, `fa@1280`), 8 checks, 0 fail; report timestamp `2026-12-28T08:39:21Z` |
| Auth UX (Mission 52B, merged head) | `npm run test:mission52b-auth` (Chromium, Firefox, WebKit sequentially) | Chromium 4/130; Firefox 4/130; WebKit 4/130; 0 fail each |
| Auth security (Mission 50, merged head) | `npm run test:mission50-auth` Chromium/WebKit | Chromium 11 scenarios/104 checks; WebKit 11 scenarios/104 checks; 0 fail each |
| CSP (merged head) | `npm run test:mission50-csp` Chromium/WebKit | Chromium 22 checks/0 CSP violations; WebKit 22 checks/0 CSP violations; exit 0 |
| Auth linking / feedback / Mission 22 / Mission 33 email / auth experience (pre-DOC-merge) | emulator suites | linking 3 scenarios/40 checks; feedback 3/27; Mission 22 37 checks/20 screenshots; Mission 33 email 58 checks; auth experience 105 checks + 24 axe scans + 39 screenshots; all pass |
| Low-bandwidth benchmark (pre-DOC-merge `78f55d1`) | `node verification/mission52b-low-bandwidth.mjs --label=final-reconcile --runs=2 --langs=en,fa,ps` | 19/19 checks pass, 0 fail; cold 400 kbit/s first visible text median EN 478 / FA 480 / PS 512 ms, worst 488 / 488 / 540 ms (limit 2500 ms); `final-reconcile.json` completed `2026-12-28T08:41:39Z` |

## Notes

- **Concurrent remote DOC work:** the remote branch advanced with commits `1c4842b..fd4ea6b` while this reconciliation ran. The first push was rejected; the remote commits were fetched and merged in `be9e14d` without discarding either side. Conflicts in `VERIFICATION-RESULTS.md` and `INDEPENDENT-REVIEW-HANDOFF.md` were resolved in favor of the final packet with remote results recorded.
- **Merged-head test fix:** the first full `npm test` after the merge failed one `auth-feedback-surface` check because the new `verification/mission52b-doc-recovery-browser.mjs` auth mock lacked `identityEndsSession`; after adding the export, targeted tests passed 15/15 and full suite passed 1572/1567/0/5.
- **CI font-swap fix:** the first CI run on commit `25b4bbd` passed responsive checks but failed stability. Reproduction with Liberation Serif fonts installed (the Ubuntu CI font set) showed the English desktop hero wrapped to 2 lines with the Georgia-tuned `Newsreader Fallback` face (96.5% on Liberation Serif) and to 3 lines with Newsreader, giving 52.3-69.4px vertical reflow at 1024/1440/1920. A dedicated `Newsreader Liberation Fallback` face at 100% size-adjust was added before the Georgia/DejaVu faces; Chromium stability then passed 186/186 with Liberation fonts and with the default DejaVu font set.
- **Firefox auth test-only fix:** the first Firefox auth run failed one `RTL_EMAIL` check because Firefox `innerText` strips bidi control characters (LRI/PDI), while Chromium and WebKit retain them. The test now reads DOM `textContent` for isolates and `innerText` for visible email characters; no application code changed. Firefox rerun passed 130/130.
- **Earlier full test failures fixed:** (1) `engine/server.js` startup log race before `server.listen` was ready; (2) auth mocks in dashboard/document-loss verification scripts missing `identityEndsSession`.
- **Provenance:** matrix, responsive, pre-merge stability, dashboard, low-bandwidth and non-emulator auth regression results were observed on `78f55d1` before the remote DOC merge. Merged-head full suite, DOC recovery unit/browser suites, document-loss suite, localization, build, Mission 52B auth 3-browser rerun and Mission 50 auth/CSP reruns were executed on merge `be9e14d` plus `25b4bbd`. Final `b7d76eb` was revalidated locally with build and Chromium stability in both font sets and by fresh CI, which passed all four push/pull_request workflow runs (`52265671609`, `52265671692`, `52265681713`, `52265681657`) and covers the complete regression set.
- **Evidence files:**
  - `mission52b-final-matrix-{chromium,firefox,webkit}.json`; `mission52b-responsive-{chromium,firefox,webkit}.json`; `mission52b-stability-{chromium,firefox,webkit}.json`; `mission52b-stability-chromium-liberation.json`
  - `final-matrix/` (18 Chromium key-width PNGs); `auth/` (7 PNGs); `dashboard/` (12 PNGs + `report.json`); `documents/` (18 PNGs across 3 browsers); `doc-recovery/` (report + 4 screenshots)
  - `../benchmarks/final-reconcile.json`
- Fresh CI run IDs for the final implementation SHA are recorded in `../../INDEPENDENT-REVIEW-HANDOFF.md` and `../../VERIFICATION-RESULTS.md`.
