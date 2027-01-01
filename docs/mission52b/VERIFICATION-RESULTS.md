# Mission 52B — Verification Results

**Date:** 2026-12-28  
**Repository:** `AfghanistanianHub/BursYar`  
**Branch:** `work/mission52b-final-visual-remediation`  
**Final implementation SHA:** `b7d76eb2ad751a43fe2411d5ddfd41d6d55b343a` (follow-ups `25b4bbd`, `b7d76eb` on merge `be9e14d`)  
**Draft PR:** [#207](https://github.com/AfghanistanianHub/BursYar/pull/207) (draft; targets `work/mission34-public-beta-readiness` at `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b`)  
**Mission 50 corrective head integrated:** `af27f5fe0a019ee8c186977a3db3c7c122f62337` (merge commit `efc45f2`)  
**Concurrent remote DOC-01/DOC-02 work merged:** commits `1c4842b`..`fd4ea6b`; merge commit `be9e14d4f62e0500c69a880857fb84f6b9c07af7`

All results below are local, private-workspace observations unless an actual CI run ID is cited. Local passing tests are not report-level defect closure: the seven authoritative audit reports and the DOC-01/DOC-02 recovery package were absent, so all 24 report-level findings remain `NOT VERIFIED` and DOC-01/DOC-02 remain `INCOMPLETE` (see `FINAL-DEFECT-CLOSURE.md` and `DOCUMENT-WORKSPACE-STATUS.md`).

## Unit, build, localization and security checks

| Check | Command | Observed result |
|---|---|---|
| Full Node test suite | `npm test` | 1572 tests: 1567 pass, 0 fail, 5 skipped (exit 0) on merged head `25b4bbd`; log `/tmp/full-test-merged2.log`; final `b7d76eb` is CSS/evidence-only and fresh CI `verify` passed its `npm test` |
| Mission 52B unit suites | `npm run test:mission52b` | 53 tests, 53 pass, 0 fail across five files (auth, dashboard, documents, documents-recovery, public) |
| DOC-01/DOC-02 recovery unit suite | `node --test tests/mission52b-documents-recovery.test.js` | 10 tests, 10 pass, 0 fail (also included in full suite) |
| Targeted start-up/mock fixes | `node --test tests/auth-feedback-surface.test.js tests/mission52b-documents-recovery.test.js` | 15/15 pass after adding `identityEndsSession` to the doc-recovery browser auth mock (earlier `mission34-enrollment` targeted run passed 12/12 after server-startup fix) |
| Production build | `npm run build` | exit 0 on merged head `25b4bbd` (`✓ built in 8.34s`) and after final CSS fix `b7d76eb` (`✓ built in 10.68s`); includes fail-closed auth/deployment guard |
| Auth environment contract | `npm run validate:auth-env` | exit 0; `Auth environment contract checks passed.` |
| Localization registry and audit | `npm run test:mission52b-localization` | exit 0; 175 changed/new strings from pinned baseline; 0 rows added / 0 refreshed in rerun; 553 total pending rows (37 added by merged DOC-01/DOC-02 work); 267 verified registered rows (verified against source: true); 0 placeholder drift; 0 Pashto strings with Latin digits |
| Translation status | `docs/TRANSLATION-REVIEW.json` | `status: PENDING_HUMAN_REVIEW`; `دانشگاه` (Dari) / `پوهنتون` (Pashto) and all new/changed strings await fluent human review |
| Production dependency audit | `npm audit --omit=dev` | exit 0, `found 0 vulnerabilities` (log `/tmp/audit-final.log`) |
| Mission 50 CSP browser | `npm run test:mission50-csp` (Chromium and WebKit) | Chromium 22 checks, 0 CSP violations; WebKit 22 checks, 0 CSP violations; exit 0 each; merged-head reruns also pass |
| Mission 50/48 auth contracts | included in `npm test`; `npm run validate:auth-env` | pass in full suite and separate contract check |

### Earlier intermittent `verify` failure investigation

- An earlier local parallel `npm test` run (`/tmp/full-test-1.log`, 1562 tests) had 1555 pass, 2 fail, 5 skipped. The two failing tests were:
  1. `tests/mission34-enrollment.test.js` — race: `engine/server.js` printed `Enrollment mode:` immediately after the async `server.listen(...)` call, so a test that waited for that log could issue a request before the socket was listening. Fixed by moving startup logs inside the `listen` callback. Targeted test then passed 9/9, and the clean full rerun passed.
  2. `tests/auth-feedback-surface.test.js` — scans `src/auth.js` exports against auth mocks in verification scripts; the mocks in `verification/mission52b-dashboard-browser.mjs` and `verification/mission52b-document-loss-browser.mjs` lacked the new `identityEndsSession` export. Added it to both mocks. Targeted test then passed.
- Historical CI run `52230732675` (push, earlier head) failed `verify` at `npm test`; public logs did not expose the failing test name (GitHub logs endpoint returned 403). That exact CI failure cannot be attributed with certainty. The clean full local rerun after the two fixes is recorded above, and fresh CI runs for the final SHA `b7d76eb` are recorded below.

## Dedicated Mission 52B browser suites

| Suite | Browser | Observed result |
|---|---|---|
| Final matrix (`verification/mission52b-final-matrix-browser.mjs`) | Chromium | 819 / 819 checks passed, 0 failed, 24 combinations (EN/FA/PS × 8 widths), 198 s |
| Final matrix | Firefox | 819 / 819 checks passed, 0 failed, 24 combinations, 244 s |
| Final matrix | WebKit (desktop Linux) | 819 / 819 checks passed, 0 failed, 24 combinations, 317 s |
| Responsive / RTL / reflow (`mission52b-responsive-browser.mjs`) | Chromium | 559 / 559 checks passed, 0 failed |
| Responsive / RTL / reflow | Firefox | 559 / 559 checks passed, 0 failed |
| Responsive / RTL / reflow | WebKit (desktop Linux) | 559 / 559 checks passed, 0 failed |
| Stability / CLS / font-swap (`mission52b-stability-browser.mjs`) | Chromium | 186 / 186 checks passed, 0 failed on final code `b7d76eb` with default DejaVu fonts (max CLS 0.0757, en-360; `mission52b-stability-chromium.json`) and with CI-like Liberation Serif fonts (max CLS 0.0307, ps-390 normal load; `mission52b-stability-chromium-liberation.json`); Layout Instability API available; metric fallback supported (ratio 0.502); pre-DOC-merge `78f55d1` Chromium also passed 186/186 with max CLS 0.0755 |
| Stability / CLS / font-swap | WebKit (desktop Linux) | 156 / 156 checks passed, 0 failed; Layout Instability API unavailable, geometry-diff checks used; metric fallback verified |
| Stability / CLS / font-swap | Firefox | 84 / 84 checks passed, 0 failed; Layout Instability API unavailable; **font-swap geometry NOT VERIFIED** because this Playwright Firefox engine ignores `size-adjust` on `local()` fallback faces |
| Document workspace / loss prevention (`mission52b-document-loss-browser.mjs`, rerun on merged head) | Chromium | 56 / 56 checks passed, 0 failed |
| Document workspace / loss prevention (rerun on merged head) | Firefox | 56 / 56 checks passed, 0 failed |
| Document workspace / loss prevention (rerun on merged head) | WebKit (desktop Linux) | 56 / 56 checks passed, 0 failed |
| DOC-01/DOC-02 recovery browser (`mission52b-doc-recovery-browser.mjs`, merged head) | Chromium | 69 / 69 checks passed, 0 failed (EN/FA/PS; mocked auth/extraction, real engine API + SQLite) |
| Dashboard geometry (`mission52b-dashboard-browser.mjs`) | Chromium | 4/4 combinations passed (`en@320`, `fa@320`, `ps@320`, `fa@1280`), 8 checks, 0 fail; report timestamp `2026-12-28T08:39:21Z`; 12 screenshots + `report.json` copied to `docs/mission52b/evidence/after/dashboard/` |
| Auth UX emulator (`mission52b-auth-browser.mjs`) | Chromium / Firefox / WebKit | Chromium 4 scenarios/130 checks pass; Firefox 4 scenarios/130 checks pass after test-only fix; WebKit 4 scenarios/130 checks pass; 0 fail each; merged-head rerun passed 130 checks in all three browsers |
| Low-bandwidth benchmark | Chromium, CDP throttling | `final-reconcile` 19/19 checks pass, 0 fail, 2 runs; cold 400 kbit/s first visible text median EN 478 / FA 480 / PS 512 ms, worst 488 / 488 / 540 ms (limit 2500 ms); `docs/mission52b/evidence/benchmarks/final-reconcile.json` |

### Result provenance

- Full Node suite, Mission 52B units, DOC recovery unit/browser suites, document-loss suite, localization, merged-head build and merged-head auth/CSP reruns were executed on merge `be9e14d` plus follow-up `25b4bbd`.
- Final implementation commit `b7d76eb` changed only `src/fonts.css`, `src/design-system.css`, `src/editorial-design.css`, stability evidence and the local evidence summary. It was revalidated locally with build and Chromium stability (186/186 under DejaVu and Liberation font sets) and by fresh CI on `b7d76eb`, whose `verify` job passed `npm test`; local unit/emulator suites were not rerun after this CSS-only change.
- The 3-browser matrix, responsive rows and pre-merge stability rows above were observed on `78f55d12cdb7669aab5e3dce8fcbea8e0a0da2b3` before merging the concurrent remote DOC-01/DOC-02 commits. Remote changes touched `src/documents.js`, `engine/documents.js`, `src/mission52b-documents.css` and `src/main.js` identity dispatch; fresh CI on `b7d76eb` re-ran responsive, stability, matrix, dashboard, documents, doc recovery and low-bandwidth in Chromium, plus existing browser/emulator/WebKit jobs, and is the authoritative final confirmation.

### Final matrix coverage (72 browser/language/width targets)

For each browser, all 24 combinations of `en` (LTR), `fa` (RTL), `ps` (RTL) at `320, 360, 390, 430, 768, 1024, 1440, 1920` px cover:

- **Auth dialog:** opens with focus inside modal, fits viewport width/height, no page overflow, email/password/submit present, heading spacing below tabs, text floor, touch targets, create-account order email → password → optional names, recovery form shows email and hides tabs; Tab/Shift+Tab focus stays inside the modal with a visible focus indicator; Escape closes dialog and account details and returns focus to the account summary; no page/client errors.
- **Signed-in dashboard:** mock sign-in, plan card rendered, evidence-specific H4 task headings, English scholarship title isolated LTR, date-only deadline keeps calendar day and label wraps inside card, dashboard text floor, touch targets, long email intact and isolated LTR without overflow, first Tab stop is visible skip link, skip link moves focus to `#dashboard-title`, and reflow at 1440→1152/960/720 px has no horizontal overflow (except where the project rule records 24 px target minimum above 760 px / 44 px at ≤760 px).
- Text-floor checks apply at ≤768 px for auth dialogs and at all widths for dashboard. Touch checks assert 44 px at ≤760 px and 24 px minimum above (project M52-17 breakpoint).
- Chromium key-width screenshots are in `docs/mission52b/evidence/after/final-matrix/` (18 PNG files: EN/FA/PS at 320, 390, 1440 px for auth and plan states).
- Evidence JSON: `docs/mission52b/evidence/after/mission52b-final-matrix-{chromium,firefox,webkit}.json`.
- The final matrix script was tightened after evidence collection to require `focusOnSummary === true`; the saved evidence shows `activeTag: "SUMMARY"` and `focusOnSummary: true` in all three browsers for the checked combinations.

## Existing auth, document and regression suites

| Suite | Observed result |
|---|---|
| `npm run test:mission52b-auth` (Chromium, Auth emulator) | 4 scenarios, 130 checks pass, 0 fail; rerun also passed 130 checks on merged head |
| `npm run test:mission52b-auth` (Firefox, Auth emulator) | 4 scenarios, 130 checks pass, 0 fail on test-only fix rerun; merged-head rerun also passed 130 checks |
| `npm run test:mission52b-auth` (WebKit, Auth emulator) | 4 scenarios, 130 checks pass, 0 fail; merged-head rerun also passed 130 checks |
| `npm run test:mission50-auth` (Chromium, Auth emulator) | 11 scenarios, 104 checks pass, 0 fail; merged-head rerun also 11/104 pass |
| `BROWSER=webkit npm run test:mission50-auth` (WebKit, Auth emulator) | 11 scenarios, 104 checks pass, 0 fail; merged-head rerun also 11/104 pass |
| `npm run test:mission50-csp` (Chromium / WebKit) | Chromium 22 checks, 0 CSP violations; WebKit 22 checks, 0 CSP violations; exit 0 each; merged-head reruns also pass |
| `npm run test:auth-linking` | 3 scenarios, 40 checks pass, 0 fail |
| `npm run test:auth-feedback` | 3 scenarios, 27 checks pass, 0 fail |
| `npm run test:auth-mission22-browser` | 37 checks, 20 screenshots, passed |
| `npm run test:mission33-email` | 58 checks, `MISSION 33 EMAIL DELIVERY REGRESSION PASSED` |
| `npm run test:auth-browser` (auth experience + axe scans) | 105 checks, 24 axe scans, 39 screenshots, passed |
| Earlier local observations (prior candidates; CI re-runs browser/emulator suites on final merged SHA) | `visual-ux-fixes` 345; `mission27-hosted-functional` 67/17 screenshots; `mission34-public-beta` 88 checks/30 axe/0 violations; `document-production-gate` passed; `public-route-matrix` 108 screenshots; `dashboard-browser`, `document-preview`, `mission25-pdf`, `mission31-erasure`, `mission33-two-tab` 54 checks, `mission38`, `mission39`, `mission40`, `mission41`, `mission42` OCR language/transcript tables, `animation-accessibility`, `responsive-probe`, `audit-remediation`, `pathfinder-map`, `signed-out-browser`, `dashboard-visual` passed; remote DOC workstream reported `document-library`, `document-review`, `mission24-journey`, `mission42-browser` and `test:ocr` passed on its candidate |

Firefox auth test note: the first Firefox run failed one `RTL_EMAIL` check because Firefox `innerText` strips bidi control characters (LRI/PDI) while Chromium and WebKit keep them. The assertion was changed to check DOM `textContent` for the isolate characters and `innerText` for visible email characters; no application code changed. The Firefox rerun passed 4 scenarios/130 checks.

Merged-head test note: the first full `npm test` after merging the remote DOC work failed one `auth-feedback-surface` check because the new `verification/mission52b-doc-recovery-browser.mjs` auth mock lacked `identityEndsSession`. Added the export to the mock; targeted test and full suite then passed (1572 tests, 1567 pass, 0 fail, 5 skipped).

Local environment note from the earlier pass: `verification/document-ocr-integration.mjs` reproduced one Pashto OCR glyph misread (`06-ps-ocr`) under local fonts on the unmodified baseline `ede8a74` as well; CI passed that suite on `c494ba5`. OCR recognition code was not changed by this reconciliation.

## CI results for the final candidate

Final implementation SHA **`b7d76eb2ad751a43fe2411d5ddfd41d6d55b343a`**: all four workflow runs completed with conclusion `success`.

| Event | Workflow | Run ID | Conclusion | Run URL |
|---|---|---:|---|---|
| push | BursYar web checks | 52265671609 | success | https://github.com/AfghanistanianHub/BursYar/actions/runs/52265671609 |
| push | Visual and UX checks | 52265671692 | success | https://github.com/AfghanistanianHub/BursYar/actions/runs/52265671692 |
| pull_request | BursYar web checks | 52265681713 | success | https://github.com/AfghanistanianHub/BursYar/actions/runs/52265681713 |
| pull_request | Visual and UX checks | 52265681657 | success | https://github.com/AfghanistanianHub/BursYar/actions/runs/52265681657 |

**CI iteration on earlier follow-up `25b4bbd`:** the first CI attempt (`BursYar web checks` push [52262576859](https://github.com/AfghanistanianHub/BursYar/actions/runs/52262576859) and pull_request [52262585153](https://github.com/AfghanistanianHub/BursYar/actions/runs/52262585153)) failed the `mission52b` job at `npm run test:mission52b-stability`; `Visual and UX checks` push `52262576899` and pull_request `52262585222` passed. Reproduction with Liberation Serif fonts installed (the Ubuntu CI font set) showed the English desktop hero fitting 2 lines in the 96.5% `Newsreader Fallback` face and 3 lines in Newsreader, producing 52.3-69.4px vertical reflow at 1024/1440/1920. Commit `b7d76eb` added a dedicated `Newsreader Liberation Fallback` face at 100%; Chromium stability then passed 186/186 under Liberation fonts and 186/186 under DejaVu fonts, and all four CI runs on `b7d76eb` passed.

**Docs-only handoff head:** a docs-only commit on top of `b7d76eb` triggers fresh push/pull_request CI. Its run IDs and conclusions are reported on draft PR #207 checks and in the final review message; they cannot be known before that commit is created.

## Not verified / limits

- **Authoritative audit reports and DOC-01/DOC-02 recovery package absent:** all 24 report-level findings `NOT VERIFIED`; DOC-01 and DOC-02 `INCOMPLETE`. No recovery evidence was fabricated.
- **Firefox font-swap geometry:** NOT VERIFIED in Playwright Firefox because `size-adjust` on `local()` fallback faces is ignored by that engine. Firefox CLS API is also unavailable; Firefox still passed 84 geometry checks and 559 responsive checks and 819 matrix checks.
- **Desktop WebKit on Linux** is not iOS Safari or a physical phone.
- **Real devices and screen readers** were not tested; automated axe/keyboard checks are not manual WCAG 2.2 AA conformance.
- **Hosted authentication/live staging** was not tested; auth evidence is local emulator/unit evidence.
- **Protected preview / deployment protection:** recorded owner confirmation in `docs/mission48/OWNER-ACTIONS.md` (OA-01) remains the basis; no fresh Vercel/AWS API query was available. One legacy Amplify URL remains an owner follow-up and is not claimed secure. No deployment configuration was changed.
- **Low-bandwidth benchmark** uses local Chromium CDP throttling, not real mobile hardware; see `LOW-BANDWIDTH-BENCHMARKS.md`.
- **Human translation review** pending for 553 rows; `PENDING_HUMAN_REVIEW`. `دانشگاه` and `پوهنتون` terms remain as required and are not human-approved by tests.
- **DOC-01/DOC-02:** the recovery package remains absent; both stay `INCOMPLETE` for report-level/recovery reconciliation even though the merged remote implementation and local checks are recorded in `DOCUMENT-WORKSPACE-STATUS.md` and `DOCUMENT-MANAGEMENT-READER.md`.
