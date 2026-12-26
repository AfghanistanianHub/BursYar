# Mission 27 Verification Results

## Exact commit references

| Item | SHA |
| --- | --- |
| Remediation branch base (PR #191, checked out) | `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` |
| Reviewed PR #190 head | `691bc002e412ad19a5eba8ce337f627cccdd4911` |
| Mission 27 remediation commit (code, tests, verification gate, evidence, closure and data-integrity reports) | `3df660a7bd4aa8dce0c8bcb785827bfdce76ee03` |
| Documentation commit (initial verification results and handoff) | `a811866938574e5a21217392071c41dca1d07242` |
| Hardening commit (account-switch isolation, rate-limited check cooldown, localized page verbs, registered-loopback allowlist) | `53ab8cca019c14a7273eb4c0d3dfd5e6ce8dbb5b` |
| Documentation follow-up commit (previous verified HEAD; all seven CI jobs passed) | `19b82fed95a28d3d782e18dc6b5892670b9b92f8` |
| M27-02 server-authoritative reconciliation + Mission 26 reconciliation commit | `5207c9ca011e21e36309bc6f5c1c3ad6a2a2d82c` (clock-independent erasure confirmation flow, D09 continue-URL fallback, access/profile-refresh race fix, expanded tests, browser evidence, and report updates) |
| Snapshot-binding hardening + final docs commit | Follows `5207c9c`; binds keep/discard to the exact local-id snapshot, re-prompts on list changes/races, keeps the prompt after failed discard writes, and adds the corresponding tests/report updates. Exact final HEAD and CI run IDs are reported on draft PR #192 and in the final handoff message. |

Branch: `work/mission27-hosted-functional-fixes`. Draft PR #192 target: `mission24/functional-remediation`.

## Test environment and honesty notes

- All checks ran in the isolated cloud workspace for this branch. No production, main, Firebase claims, authorization boundaries, eligibility policy gates, hosting settings, or active review backend were modified or contacted.
- The workspace container initially lacked Chromium runtime libraries, fontconfig/fonts, and a Java runtime. For local verification only, Ubuntu noble library `.deb`s and DejaVu fonts were extracted to `/tmp/m27libs` / `/tmp/m27fonts.conf`, Playwright chromium was installed in the workspace cache, and a Temurin JRE 21 was unpacked to `/tmp/jre21`. These are outside the repository. Browser runs used `LD_LIBRARY_PATH` / `FONTCONFIG_FILE` and emulator runs used `JAVA_HOME=/tmp/jre21 PATH=/tmp/jre21/bin:$PATH`; CI's existing `ubuntu-24.04` + `setup-java@v4` (temurin 21) + `npx playwright install chromium` setup provides the same prerequisites.
- Unit/evaluation/build/emulator suites exercise real application code; browser suites use the real Vite app, local engine and real PDF.js/Tesseract where specified, with synthetic fixtures and mocked auth/API only where the suite's mode says so. No live hosted/Meta/Firebase production verification was performed.
- Mission 26 evidence was read from `git show FETCH_HEAD:docs/mission26/<report>` after fetching branch `audit/mission26-hosted-acceptance` at commit `9e831f03c937c578bb612c9c826aa3dd368a393d`: `DEFECT-REGISTER.md`, `HOSTED-ACCEPTANCE.md`, `PDF-VERIFICATION.md`, `AUTHENTICATION-RESULTS.md`, `PERSISTENCE-PROOF.md`, `STUDENT-JOURNEY.md`.

## Current-head verification (M27-02 redesign + Mission 26 reconciliation)

`npm test`, `npm run build` and `npm run test:mission27-browser` were rerun after the final snapshot-binding source fix. The other current-head suites in this table were rerun earlier in this update before that focused erasure-prompt fix; they do not exercise erasure confirmation and are revalidated by the branch CI matrix.

| Command | Result | Evidence summary |
| --- | --- | --- |
| `npm test` | PASS | **1255 tests: 1250 passed, 0 failed, 5 skipped**; research freshness gate: **13 shipped rows, 0 overdue** as of 2026-12-22. Includes 19 `tests/saved-sync-races.test.js` M27-02/race cases (including changed-list snapshot races), HTTP saved-sync route test, expanded `tests/auth-email.test.js`, and updated `tests/mission27-regressions.test.js`. |
| `npm run build` | PASS | Vite production build completed in 4.97s; all assets emitted. |
| `npm run test:mission27-browser` | PASS | **61 checks, 0 failures, 16 screenshots**; mode `REAL_VITE_REAL_ENGINE_REAL_PDFJS_MOCKED_AUTH_SYNTHETIC_FIXTURES`; report `docs/mission27/evidence/mission27-browser-report.json`. |
| `npm run test:auth-browser` | PASS | `LOCAL_AUTH_EMULATOR_BROWSER`: **102 checks, 39 screenshots, 24 axe scans**, EN/FA/PS phone/desktop, passed. Rerun after fixing the profile-refresh access race; emulator continue URLs use registered `http://127.0.0.1:5173/#dashboard/account`. |
| `node verification/dashboard-browser.mjs` | PASS | `Dashboard browser checks passed` (dashboard data, saved list account scope, cross-device plan sync/tombstone, privacy flows). |
| `npm run test:journey` | PASS | `journey-audit.mjs`: **40 passed, 0 failed, 4 observations, 0 console errors**. |
| `npm run test:mission24-journey` | PASS | `MISSION 24 STUDENT JOURNEY PASSED` (synthetic student journey, real Auth emulator, local engine, persistence/reopen/deletion/isolation, 0 axe violations, 0 console errors). |
| `npm run test:emulator` | PASS | `LOCAL_EMULATORS_WITH_FAKE_MODEL`: **58 checks passed**, `liveFirebaseVerified:false`, `liveMetaVerified:false`. |
| `npm run test:auth-emulator` | PASS | `LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS`: **40 checks passed**, `liveFirebaseVerified:false`. |
| `npm run test:auth-mission22-browser` | PASS | **37 checks, 20 screenshots**, scenarios `registration-banner-remount-verification-signin`, `failed-verification-email-resend`, `server-authoritative-pilot-access`, `preview-host-inline-note`, EN/FA/PS, passed. |
| `npm run test:workspace` | PASS | Workspace visual inspection passed for **32 scenes** (Auth emulator real SDK, axe). |
| `npm run test:mission25-persistence` | PASS | `MISSION 25 BROWSER-PROCESS PERSISTENCE PASSED`; persisted task, saved scholarship item and document text survived browser-process close/reopen; 0 console errors. |

## Earlier broader verification retained from prior Mission 27 commits

These suites were run and passed on earlier Mission 27 commits (`3df660a` / `53ab8cc` / `19b82fe`) and were **not all rerun locally** on this update; they are covered by the branch's GitHub CI matrix on the new head. Results are retained for release evidence:

| Command | Result on prior head | Evidence summary |
| --- | --- | --- |
| `npm run test:evaluation` | PASS | `verification/evaluate.mjs`: 60 offline fixture/synthetic checks; report explicitly `OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`, `liveMetaVerified:false`, `semanticModelAccuracyEvaluated:false` |
| `npm run test:browser` | PASS | `browser_parallel` 15 cases (3 widths × EN/FA/PS), wall 284s |
| `npm run test:mission24-browser` | PASS | `MISSION 24 PDF UI CHECKS PASSED` |
| `npm run test:mission24-widths` | PASS | 9 widths (320–1920) × EN/FA/PS, no overflow, axe 0, RTL/LTR and page-input direction |
| `npm run test:mission25-pdf` | PASS | `MISSION 25 PDF REGRESSIONS PASSED`: real PDF.js/Tesseract mixed PDF, encrypted PDF rejection, low-quality/illegible scan, 50-page save/retrieve/reopen, zero console errors |
| `node verification/document-ocr-integration.mjs` (`npm run test:ocr`) | PASS | `OCR REAL-INTEGRATION PASSED`: real first-party Tesseract/PDF.js assets, EN/FA/PS OCR, corrupt vs encrypted distinction, offline-without-CDN OCR, limits/privacy |
| `node verification/document-preview-browser.mjs` | PASS | PDF/image preview consent gate across EN/FA/PS |
| `npm run test:ai-consent-browser` | PASS | Mission 21 AI consent browser: 48 checks, 11 screenshots, EN/FA/PS, mocked capabilities, no external AI provider |
| `node verification/dashboard-visual.mjs` | PASS | `dashboard_visual_matrix`: 108 shots, failures `[]`, errors `[]` |
| `node verification/typography-probe.mjs` | PASS | 6 cases, `externalFontRequests: []`, passed true |
| `node verification/auth-feedback-browser.mjs` | PASS | 24 localized sign-in feedback cases with simulated Firebase outcomes |
| `node verification/auth-linking-browser.mjs` | PASS | 36 linking/collision recovery checks in English and Dari |
| `node verification/signed-out-browser.mjs` | PASS | signedOut / notConfigured / offline × EN/FA/PS |
| `node verification/research-browser.mjs` | PASS | EN/FA/PS search/save/reload/export/clear/filters/mobile/axe passed; zero POST requests |
| `node verification/semantic-search-cancellation.mjs` | PASS | Cancellation on query/filter/language changes, immediate retry, keyword fallback |
| `node verification/document-review-browser.mjs` | PASS | EN/FA/PS extraction/review/correction/provenance/reload/deletion/duplicate/errors/axe passed; no inference |
| `node verification/document-library-browser.mjs` | PASS | `LIBRARY REGRESSION PASSED` (library delete/gone/privacy/no-exfil) |
| `node verification/local-pdf-browser.mjs` | PASS | Page selection/provenance/invalid selection, rotated pages, >48 KB rejection, 50-page cap/51-page rejection/signature limits; zero external requests |
| `node verification/public-route-matrix.mjs` | PASS | 4 routes × 3 locales × 9 widths, zoom200, 108 screenshots, WCAG 2.2 AA automated axe and manual checks noted |
| `node verification/animation-accessibility.mjs` | PASS | `animation_accessibility`: passed true, 6 cases |
| `node verification/responsive-probe.mjs` | PASS | All viewport/locale combinations passed (no overflow, nav, errors) |
| `node verification/document-production-gate-browser.mjs` | PASS | `PRODUCTION GATE PASSED` (negative file cases, no-write checks) |
| `node verification/audit-remediation-browser.mjs` | PASS | `audit_remediation_browser`: passed true |
| `node verification/pathfinder-map-browser.mjs` | PASS | EN/FA/PS: 5 nodes, lazy loading, linked disclosure |
| `node verification/plan-tasks-browser.mjs` | PASS | `Plan task browser checks passed` (EN/FA/PS desktop/mobile, typing during sync) |
| `node verification/empty-plan-browser.mjs` | PASS | `Empty plan browser checks passed` (EN/FA/PS 320/390, typing during sync) |

## Mission 27 browser gate detail (`verification/mission27-hosted-functional-browser.mjs`)

**61/61 checks passed and 16 screenshots were written.** Coverage per defect:

- **M27-01:** server empty before dashboard work; account scope not started before Saved; account scope not initialized before Saved; Saved-first route syncs `chevening-2027`; identity resolves without visiting Assessments; no errors.
- **M27-02:** two locally saved ids on a device synced; real engine erase `status=200` with server `erasedAt`; stale device saves another record after erasure, reloads Saved and gets the explicit confirmation prompt **before any write** (server still `[]`); Sync hidden while prompt pending; all three local rows preserved; explicit keep syncs exactly the listed three ids for the current watermark; fresh device auto-acknowledges a prior erasure and later syncs only its new `nyuad-2027` save without prompt or old rows; Persian RTL prompt shows localized title/buttons with 16px gap, server still empty and two local rows intact; explicit discard clears local list/storage only while server stays empty; no errors/external writes.
- **M27-03:** EN/FA/PS localized cooldown title/body/status for the send-failure notice, no `Firebase` provider name, direction parity, no errors; plus the rate-limited verification-check path (`actionMessage` `tooMany`) shows the same cooldown title/body, withholds resend, and keeps the check action.
- **M27-04/M27-07:** held render shows `Rendering scan page 1 of 1…`; cancel cleans `getPage/render/cleanup/destroy`; held OCR shows `Reading scan page 1 of 1…`; cancel terminates worker and cleans up; zero writes on cancel; duplicate preview notice count = 1 and not in status; preview actions share flex wrapper; plural English `Extracted 2 of 2 pages (2 text layer, 0 OCR).`; FA/PS RTL direction, gap = 8.0px, localized singular provenance; OCR success cleanup; no errors.
- **M27-05:** real password-protected PDF shows localized password-protected instruction in EN/FA/PS distinct from `invalidPdf`; broken PDF shows corrupt/unsupported in EN and not password instruction; zero private writes and no errors.
- **M27-06:** authenticated-unverified and authenticated-not-enrolled accounts receive zero private writes, distinct access state/copy, no private-workspace actions; Account route shows only security + access note. Account-switch checks switch an enrolled account to a closed-pilot account while a capability probe is in flight (on Saved and on Account routes) and confirm private saved controls, lists, personal details, privacy blocks and private nav links stay absent during `checking` and after `not_enrolled` settles, with zero writes and no errors.
- **M27-07 return URL:** registered loopback origin passes with `/#dashboard/account`; foreign host with `authorized:true` rejected; credentialed URL rejected; unregistered HTTPS/localhost and HTTP/127.0.0.1 loopback URLs rejected; insecure remote HTTP rejected.

### Screenshots (all under `docs/mission27/evidence/screenshots/`)

| File | Evidence |
| --- | --- |
| `01-saved-first-route-sync.png` | Saved-first dashboard route synchronized before Assessments |
| `02-erasure-confirmation.png` | Stale device shows explicit localized keep/discard prompt with preserved local rows and server still erased |
| `02b-explicit-keep-synced.png` | After explicit keep, chosen local saves are synced and prompt clears |
| `02c-erasure-confirmation-fa.png` | Persian RTL erasure confirmation prompt with localized choice labels and spacing |
| `03-fresh-device-after-erasure.png` | Fresh device sees only the post-erasure new save after automatic erasure acknowledgement |
| `04-toomany-en.png`, `04-toomany-fa.png`, `04-toomany-ps.png` | Localized rate-limit cooldown banner, EN/FA/PS |
| `05-unverified-account.png`, `05-not_enrolled-account.png` | Unverified vs not-enrolled account security-only views with access note |
| `06-ocr-render-progress.png` | Render/OCR progress feedback during scan extraction |
| `07-preview-fa-rtl.png`, `07-preview-ps-rtl.png` | RTL preview actions spacing and localized singular provenance |
| `08-password-en.png`, `08-password-fa.png`, `08-password-ps.png` | Localized password-protected PDF error and corrupt-file distinction preserved |

## Intentional test updates

These existing tests encoded old or defective behavior and were updated to the Mission 27 contract:

- `tests/saved-sync-races.test.js`: rewritten around server-authoritative erasure acknowledgement and explicit keep/discard confirmation; 19 cases cover clocks ahead/behind, stale/fresh devices, offline saves, multiple devices, concurrent erase/PUT/GET, changed local lists between prompt/click or during discard GET, failed requests and retries, account switching during GET/PUT, legacy metadata, local edits during confirmed keep PUT, and prevention of deleted-data resurrection.
- `tests/auth-email.test.js`: expects `actionCodeSettings` to require registered `hosts` (including loopback hosts), rejects credentialed/foreign/insecure origins; loopback HTTP allowed only when registered; new `sendWithContinueFallback` matrix covers both Firebase unauthorized continue/domain codes, single retry without settings, accepted/no-settings single calls, non-fallback error propagation, and source pins on create/resend/reset send paths.
- `tests/document-extraction.test.js`: expects `pdfPasswordProtected` for a `PasswordException` and covers progress stages.
- `tests/mission24-document-pipeline.test.js`: expects new open/render/ocr progress events and working page counts.
- `verification/auth-experience-browser.mjs`: expects localized access panel/copy for unverified/not-enrolled accounts instead of private workspace controls.
- `verification/mission25-pdf-regressions-browser.mjs`: expects password-specific localized message and singular `1 of 1 page` wording.
- `verification/document-ocr-integration.mjs`: expects password-specific message for the encrypted fixture and waits for the preview panel (not the duplicated status notice) as the OCR completion signal.
- `tests/mission27-regressions.test.js` and `verification/mission27-hosted-functional-browser.mjs`: executable regressions. Additions include M27-02 localized reconcile copy/control/timestamp-independence pins, profile-refresh access gating pins, and the updated M27-02 browser flow.

## Observed and fixed during verification

- **M27-06 profile-refresh race:** `npm run test:auth-browser` failed during the Persian unverified-account scenario because a late `subscribeProfile()` callback called `renderHome()` for `view === 'home'` without an access check, overwriting the unverified access panel with private home content. `subscribeProfile` now checks `alive()` and `visibleAccess() !== 'enrolled'` and re-runs `renderCurrentView()` when not enrolled; unit source pins were added in `tests/mission27-regressions.test.js`. `npm run test:auth-browser` was rerun and passed (102 checks, 39 screenshots, 24 axe scans).
- **M27-02 explicit-confirmation browser flow:** the gate was updated from the old automatic post-erasure save behavior to the new explicit keep/discard flow, including the stale-device zero-write prompt check, fresh-device acknowledged-generation save check, and Persian RTL discard check. The final rerun after the snapshot-binding fix passed all 61 checks and wrote 16 screenshots.
- **M27-02 concurrent discard snapshot race:** final review found that a save arriving after the prompt or during a discard GET could be cleared by the previously unbound discard choice. Keep/discard now require the exact local-id snapshot the student saw; changed lists, failed discard writes, stale keep markers and newer watermarks all re-prompt without writing. Added unit cases for discard-during-GET, a local change between prompt and click (both choices), stale marker snapshots, and failed discard write; all 19 saved-sync race cases pass.
- **Earlier fixes retained:** `verification/dashboard-browser.mjs` capability re-check plan-sync detach fixed via `visibleAccess()`; hardening narrowed deferral to the same account. Auth-browser and Mission 24 journey reruns after the current changes passed.

## CI status and not-run items

- **Verified starting HEAD `19b82fed95a28d3d782e18dc6b5892670b9b92f8`:** push run `51184230582` and pull_request run `51184242709` both completed **success** across all seven jobs.
- **M27-02 redesign + Mission 26 reconciliation commit `5207c9ca011e21e36309bc6f5c1c3ad6a2a2d82c`:** push run `51194181974` and pull_request run `51194193021` both completed **success** across all seven jobs.
- **Snapshot-binding hardening + final docs commit:** CI is triggered on this follow-up head after push; its exact run IDs/status are reported on PR #192 and in the final handoff message. `.github/workflows/web-checks.yml` includes `npm run test:mission27-browser` after the Mission 25 PDF step and before `document-preview-browser.mjs`, inside the chromium browser job, and triggers on push and pull_request.
- **Not run locally in this environment:** optional Python-extractor workflows (`trafilatura-source-integration.mjs`, `tests/research-pdf-snapshot.test.js` with Docling, `tests/presidio.test.js`/`provider-gateway.test.js` with Presidio venv), macOS helper compilation/self-test, live hosted smoke (`test:live`, `verify:live-verification`), `release:check`/rehearsal against stamped build, `performance-regression.mjs`, `motion-bundle-budget.mjs`, `motion-story-smoke.mjs`, `full-page-cls.mjs`; the broader browser suites listed above under prior commits were not all repeated locally after this update and rely on GitHub CI. These need optional external toolchains, live services, or clean-tree release pre-flight after push. No result is claimed for them.
- No public release, merge, redeploy, or review-backend mutation was performed.
