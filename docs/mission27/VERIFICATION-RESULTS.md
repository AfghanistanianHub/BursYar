# Mission 27 Verification Results

## Exact commit references

| Item | SHA |
| --- | --- |
| Remediation branch base (PR #191, checked out) | `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` |
| Reviewed PR #190 head | `691bc002e412ad19a5eba8ce337f627cccdd4911` |
| Mission 27 remediation commit (code, tests, verification gate, evidence, closure and data-integrity reports) | `3df660a7bd4aa8dce0c8bcb785827bfdce76ee03` |
| Documentation commit (initial verification results and handoff) | `a811866938574e5a21217392071c41dca1d07242` |
| Hardening commit (account-switch isolation, rate-limited check cooldown, localized page verbs, registered-loopback allowlist; regression tests, gate and evidence update) | `53ab8cca019c14a7273eb4c0d3dfd5e6ce8dbb5b` |
| Documentation follow-up commit (this update and `INTEGRATION-HANDOFF.md`) | Follows `53ab8cc`; exact branch HEAD is reported on the draft PR and in the final handoff message. |

Branch: `work/mission27-hosted-functional-fixes`. Draft PR target: `mission24/functional-remediation`.

## Test environment and honesty notes

- All checks ran in the isolated cloud workspace for this branch. No production, main, Firebase claims, authorization boundaries, eligibility policy gates, hosting settings, or active review backend were modified or contacted.
- The workspace container initially lacked Chromium runtime libraries, fontconfig/fonts, and a Java runtime. For local verification only, Ubuntu noble library `.deb`s and DejaVu fonts were extracted to `/tmp/m27libs` / `/tmp/m27fonts.conf`, Playwright chromium was installed in the workspace cache, and a Temurin JRE 21 was unpacked to `/tmp/jre21`. These are outside the repository. Browser runs used `LD_LIBRARY_PATH` / `FONTCONFIG_FILE` and emulator runs used `JAVA_HOME=/tmp/jre21 PATH=/tmp/jre21/bin:$PATH`; CI's existing `ubuntu-24.04` + `setup-java@v4` (temurin 21) + `npx playwright install chromium` setup provides the same prerequisites.
- Unit/evaluation/build/emulator suites exercise real application code; browser suites use the real Vite app, local engine and real PDF.js/Tesseract where specified, with synthetic fixtures and mocked auth/API only where the suite's mode says so. No live hosted/Meta/Firebase production verification was performed.
- After hardening commit `53ab8cc`, `npm test` (including all new unit assertions), `npm run build`, `npm run test:mission27-browser`, `npm run test:auth-browser`, `node verification/dashboard-browser.mjs`, and the focused auth-email/mission27 unit files were rerun. A final no-behavior-change cleanup of `actionCodeSettings` syntax was unit-tested with `tests/auth-email.test.js` and `tests/mission27-regressions.test.js`; the browser results for the same allowlist contract were recorded before that syntax-only cleanup. The broader browser matrix recorded below was run after remediation commit `3df660a` and before the hardening commit; post-hardening focused browser runs are listed in the table and the added hardening note.

## Required suites

| Command | Result | Evidence summary |
| --- | --- | --- |
| `npm test` (rerun after hardening `53ab8cc`) | PASS | 1245 tests: 1240 passed, 0 failed, 5 skipped; research freshness gate: 13 shipped rows, 0 overdue as of 2026-12-22 (includes `tests/mission27-regressions.test.js` and new `tests/saved-sync-races.test.js` M27-02 cases) |
| `npm run test:evaluation` | PASS | `verification/evaluate.mjs`: 60 offline fixture/synthetic checks passed; report explicitly `OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`, `liveMetaVerified:false`, `semanticModelAccuracyEvaluated:false` |
| `npm run build` (rerun after hardening `53ab8cc`) | PASS | Vite production build completed (5.98s); all assets emitted |
| `npm run test:mission27-browser` (rerun after hardening `53ab8cc`) | PASS | 55 checks, 0 failures, 14 full-page screenshots; mode `REAL_VITE_REAL_ENGINE_REAL_PDFJS_MOCKED_AUTH_SYNTHETIC_FIXTURES`; report at `docs/mission27/evidence/mission27-browser-report.json` |
| `npm run test:browser` | PASS | `browser_parallel` passed on remediation commit `3df660a`, 15 cases (3 widths × EN/FA/PS), wall 284s; merged report `verification/artifacts/browser-report.json` (gitignored); post-hardening focused runs are `test:mission27-browser`, `test:auth-browser`, and `dashboard-browser.mjs` |
| `npm run test:emulator` | PASS | `LOCAL_EMULATORS_WITH_FAKE_MODEL`, 58 checks passed |
| `npm run test:auth-emulator` | PASS | `LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS`, 40 checks passed |
| `npm run test:auth-browser` (rerun after hardening `53ab8cc`) | PASS | `LOCAL_AUTH_EMULATOR_BROWSER`, 102 checks, 39 screenshots, 24 axe scans, EN/FA/PS phone/desktop, passed; emulator continue URLs use registered `http://127.0.0.1:5173/#dashboard/account` |
| `npm run test:auth-mission22-browser` | PASS | 37 checks, 20 screenshots, EN/FA/PS scenarios passed |
| `npm run test:mission24-journey` | PASS | Full synthetic student journey passed (real Auth emulator, test:emulator local engine, SQLite restart, fresh-context sign-in, deletion/isolation, 0 axe violations, 0 console errors) |
| `npm run test:mission25-persistence` | PASS | Browser-process close/reopen + backend restart persistence passed; 0 console errors |
| `npm run test:workspace` | PASS | Workspace visual inspection passed for 32 scenes (Auth emulator real SDK, axe) |
| `npm run test:mission24-browser` | PASS | `MISSION 24 PDF UI CHECKS PASSED` (page selection/provenance, invalid pages, 50-page PDF, progress/cancel, legacy limit, edited-preview provenance) |
| `npm run test:mission24-widths` | PASS | `MISSION 24 WIDTHS AND ACCESSIBILITY PASSED`: 9 widths (320–1920) × EN/FA/PS, no overflow, axe 0, RTL/LTR and page-input direction checks |
| `npm run test:mission25-pdf` | PASS | `MISSION 25 PDF REGRESSIONS PASSED`: real PDF.js/Tesseract mixed PDF, encrypted PDF rejection, low-quality/illegible scan, 50-page save/retrieve/reopen, zero console errors |
| `node verification/document-ocr-integration.mjs` (`npm run test:ocr`) | PASS | `OCR REAL-INTEGRATION PASSED`: real first-party Tesseract/PDF.js assets, EN/FA/PS OCR, corrupt vs encrypted distinction, offline-without-CDN OCR, 50-page/limits/privacy |
| `node verification/document-preview-browser.mjs` | PASS | PDF/image preview consent gate passed across EN/FA/PS |
| `npm run test:journey` | PASS | `journey-audit.mjs`: 40 passed, 0 failed, 4 observations, 0 console errors |
| `npm run test:ai-consent-browser` (extra) | PASS | Mission 21 AI consent browser: 48 checks, 11 screenshots, EN/FA/PS, mocked capabilities, no external AI provider |
| `node verification/dashboard-browser.mjs` (rerun after hardening `53ab8cc`) | PASS | `Dashboard browser checks passed` (dashboard data, saved list account scope, cross-device plan sync/tombstone, privacy flows) |
| `node verification/dashboard-visual.mjs` | PASS | `dashboard_visual_matrix`: 108 shots, failures `[]`, errors `[]`, files 122 |
| `node verification/typography-probe.mjs` | PASS | 6 cases, `externalFontRequests: []`, passed true |
| `node verification/auth-feedback-browser.mjs` | PASS | 24 localized sign-in feedback cases passed with simulated Firebase outcomes |
| `node verification/auth-linking-browser.mjs` | PASS | 36 linking/collision recovery checks in English and Dari passed |
| `node verification/signed-out-browser.mjs` | PASS | signedOut / notConfigured / offline × EN/FA/PS passed |
| `node verification/research-browser.mjs` | PASS | EN/FA/PS search/save/reload/export/clear/filters/mobile/axe passed; zero POST requests |
| `node verification/semantic-search-cancellation.mjs` | PASS | Cancellation on query/filter/language changes, immediate retry, keyword fallback passed |
| `node verification/document-review-browser.mjs` | PASS | EN/FA/PS extraction/review/correction/provenance/reload/deletion/duplicate/errors/axe passed; no inference |
| `node verification/document-library-browser.mjs` | PASS | `LIBRARY REGRESSION PASSED` (library delete/gone/privacy/no-exfil) |
| `node verification/local-pdf-browser.mjs` | PASS | Page selection/provenance/invalid selection, rotated pages, >48 KB rejection, 50-page cap/51-page rejection/signature limits; zero external requests |
| `node verification/public-route-matrix.mjs` | PASS | 4 routes × 3 locales × 9 widths, zoom200, 108 screenshots, WCAG 2.2 AA automated axe and manual checks noted |
| `node verification/animation-accessibility.mjs` | PASS | `animation_accessibility`: passed true, 6 cases |
| `node verification/responsive-probe.mjs` | PASS | All viewport/locale combinations passed (no overflow, nav, errors) |
| `node verification/document-production-gate-browser.mjs` | PASS | `PRODUCTION GATE PASSED` (negative file cases, no-write checks) |
| `node verification/audit-remediation-browser.mjs` | PASS | `audit_remediation_browser`: passed true |
| `node verification/pathfinder-map-browser.mjs` | PASS | EN/FA/PS: 5 nodes, lazy loading, linked disclosure |
| `node verification/plan-tasks-browser.mjs` (extra) | PASS | `Plan task browser checks passed` (EN/FA/PS desktop/mobile, typing during sync) |
| `node verification/empty-plan-browser.mjs` (extra) | PASS | `Empty plan browser checks passed` (EN/FA/PS 320/390, typing during sync) |

## Mission 27 browser gate detail (`verification/mission27-hosted-functional-browser.mjs`)

55/55 checks passed and 14 screenshots were written. Coverage per defect:

- **M27-01:** server empty before dashboard work; account scope not started before Saved; account scope not initialized before Saved; Saved-first route syncs `chevening-2027`; identity resolves without visiting Assessments; no errors.
- **M27-02:** two locally saved ids on device A; real engine erase `status=200` with `erasedAt`; new legitimate post-erasure save survives stale-browser reload/auto-sync with server ending at `["nyuad-2027"]`; previously erased ids never resurrected; later sync stays clean; fresh device sees only the post-erasure record; no errors.
- **M27-03:** EN/FA/PS localized cooldown title/body/status for the send-failure notice, no `Firebase` provider name, direction parity, no errors; plus the rate-limited verification-check path (`actionMessage` `tooMany`) shows the same cooldown title/body, withholds resend, and keeps the check action.
- **M27-04/M27-07:** held render shows `Rendering scan page 1 of 1…`; cancel cleans `getPage/render/cleanup/destroy`; held OCR shows `Reading scan page 1 of 1…`; cancel terminates worker and cleans up; zero writes on cancel; duplicate preview notice count = 1 and not in status; preview actions share flex wrapper; plural English `Extracted 2 of 2 pages (2 text layer, 0 OCR).`; FA/PS RTL direction, gap = 8.0px, localized singular provenance; OCR success cleanup; no errors.
- **M27-05:** real password-protected PDF shows localized password-protected instruction in EN/FA/PS distinct from `invalidPdf`; broken PDF shows corrupt/unsupported in EN and not password instruction; zero private writes and no errors.
- **M27-06:** authenticated-unverified and authenticated-not-enrolled accounts receive zero private writes, distinct access state/copy, no private-workspace actions; Account route shows only security + access note. Account-switch checks switch an enrolled account to a closed-pilot account while a capability probe is in flight (on Saved and on Account routes) and confirm private saved controls, lists, personal details, privacy blocks and private nav links stay absent during `checking` and after `not_enrolled` settles, with zero writes and no errors.
- **M27-07 return URL:** registered loopback origin passes with `/#dashboard/account`; foreign host with `authorized:true` rejected; credentialed URL rejected; unregistered HTTPS/localhost and HTTP/127.0.0.1 loopback URLs rejected; insecure remote HTTP rejected.

### Screenshots (all under `docs/mission27/evidence/screenshots/`)

| File | Evidence |
| --- | --- |
| `01-saved-first-route-sync.png` | Saved-first dashboard route synchronized before Assessments |
| `02-post-erasure-new-saved.png` | Post-erasure new record survives stale-device sync; erased ids absent |
| `03-fresh-device-after-erasure.png` | Fresh device sees only post-erasure record |
| `04-toomany-en.png`, `04-toomany-fa.png`, `04-toomany-ps.png` | Localized rate-limit cooldown banner, EN/FA/PS |
| `05-unverified-account.png`, `05-not_enrolled-account.png` | Unverified vs not-enrolled account security-only views with access note |
| `06-ocr-render-progress.png` | Render/OCR progress feedback during scan extraction |
| `07-preview-fa-rtl.png`, `07-preview-ps-rtl.png` | RTL preview actions spacing and localized singular provenance |
| `08-password-en.png`, `08-password-fa.png`, `08-password-ps.png` | Localized password-protected PDF error and corrupt-file distinction preserved |

## Intentional test updates

These existing tests encoded the old, defective behavior and were updated to the Mission 27 contract:

- `tests/document-extraction.test.js`: expects `pdfPasswordProtected` for a `PasswordException` and covers progress stages.
- `tests/mission24-document-pipeline.test.js`: expects new open/render/ocr progress events and working page counts.
- `tests/auth-email.test.js`: expects `actionCodeSettings` to require registered `hosts` (including loopback hosts), reject credentialed/foreign/insecure origins; loopback HTTP allowed only when registered.
- `tests/saved-sync-races.test.js`: adds M27-02 fresh/stale/multi-device/concurrent/newer-erasure cases while retaining existing race/isolation cases.
- `verification/auth-experience-browser.mjs`: expects localized access panel/copy for unverified/not-enrolled accounts instead of private workspace controls.
- `verification/mission25-pdf-regressions-browser.mjs`: expects password-specific localized message and singular `1 of 1 page` wording.
- `verification/document-ocr-integration.mjs`: expects password-specific message for the encrypted fixture and waits for the preview panel (not the duplicated status notice) as the OCR completion signal.
- `tests/mission27-regressions.test.js` and `verification/mission27-hosted-functional-browser.mjs` are new executable regressions. Hardening additions cover action-message `tooMany` cooldown in EN/FA/PS, rendered Persian/Pashto empty-page notes with no English verb tokens, and the account-switch/capability-owner browser cases.

Observed and fixed during verification: `verification/dashboard-browser.mjs` initially failed because a capability re-check after confirmed enrolment (`enrolled → checking → enrolled`) detached the assessment plan section while its sync was in flight, leaving a stale local plan card and blocking a tombstone pull. `visibleAccess()` now defers transient `checking` only when the current mount was already confirmed enrolled, while any settled non-enrolled/unverified/error/session-expired result still replaces the view immediately. Dashboard browser, mission24 journey, mission25 persistence and workspace visual all passed afterward. The hardening commit narrows that deferral to the same account: the dashboard records the account that owned the capability answer and the account last rendered, so an enrolled answer never carries to a different account; identity/account-change handlers also re-render the access boundary instead of refreshing private account details before a probe settles. The same commit handles rate-limited verification checks, localizes the English `is/are` verb out of Persian/Pashto page notes, and requires loopback return-URL hosts to be registered.

## CI status and not-run items

- **CI status at hardening documentation commit:** GitHub Actions has run on earlier branch HEAD `a811866938574e5a21217392071c41dca1d07242`: push run `51178870497` completed **success** (all seven jobs passed); pull_request run `51178958485` completed **failure** in the `emulator` job (`npm run test:auth-browser` step exited 1), while the same SHA's push run and local `test:auth-browser` passed (102 checks, 24 axe scans), so this is recorded as an unresolved CI rerun/flake to verify on the new head. CI has not yet run on hardening commit `53ab8cc` or the documentation follow-up when this file was written; exact run status/URL must be read from the draft PR's checks after push. `.github/workflows/web-checks.yml` includes `npm run test:mission27-browser` after the Mission 25 PDF step and before `document-preview-browser.mjs`, inside the chromium browser job, and triggers on push and pull_request.
- **Not run in this environment:** optional Python-extractor workflows (`trafilatura-source-integration.mjs`, `tests/research-pdf-snapshot.test.js` with Docling, `tests/presidio.test.js`/`provider-gateway.test.js` with Presidio venv), macOS helper compilation/self-test, live hosted smoke (`test:live`, `verify:live-verification`), `release:check`/rehearsal against stamped build, `performance-regression.mjs`, `motion-bundle-budget.mjs`, `motion-story-smoke.mjs`, `full-page-cls.mjs`. These were not required by the web functional defect scope and/or need optional external toolchains, live services, or clean-tree release pre-flight after push. No result is claimed for them.
- No public release, merge, redeploy, or review-backend mutation was performed.
