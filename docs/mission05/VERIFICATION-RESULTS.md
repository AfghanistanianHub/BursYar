# Mission 05 — Verification results matrix

Evidence levels: **executed and observed locally/emulator** only. No hosted staging, production, live Firebase/Google/email/TOTP, physical device, real screen reader, real student document or real account was used. Local tests use synthetic fixtures under `demo-bursyar`/local temporary stores. Dates are 2026-12-26 UTC.

Environment: Linux cloud workspace (Ubuntu 24.04), Node `v24.22.1`, npm `11.19.1`, Temurin JRE `21.0.13.1+2`, Chromium headless `159.0.8154.6`, extracted Ubuntu 24.04 PostgreSQL `16.16` binaries in ignored `.work/pg` (no system install), local Firebase emulators (`demo-bursyar`) with synthetic accounts. Logs referenced as `.work/...` are ignored scratch evidence; all checks are reproducible from committed scripts/tests/commands.

## 1. Build, unit, integration, supply chain, localization

| Command | Result | Detail / evidence |
| --- | --- | --- |
| `npm test` | **PASS** exit 0 (rerun after `8c3b3a8`) | **1,455 tests, 1,450 pass, 0 fail, 5 skipped** (pre-existing environment-gated skips); research freshness: 13 shipped rows, 0 overdue |
| `npm run test:evaluation` | **PASS** exit 0 | **60/60 checks** passed; `OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`; liveMetaVerified false; no semantic model accuracy claim |
| `npm run build` | **PASS** exit 0 | Vite production build + OCR asset preparation |
| `npm run studio:build` | **PASS** exit 0 | Admin Studio bundle build |
| `npm audit` | **PASS** exit 0 | 0 vulnerabilities (info/low/moderate/high/critical all 0); 852 dependencies (246 prod, 474 dev, 147 optional) |
| `npm audit --omit=dev` | **PASS** exit 0 | 0 vulnerabilities; same dependency metadata |
| `npm run localization:audit` | **PASS** exit 0 | 371 worksheet rows, 27 annotated, 12/12 patches verified, 27 findings checked (0 unregistered), 0 placeholder drift, 0 Latin-digit Pashto strings; 0 approved |
| `node scripts/mission05-localization-workflow.mjs export --check` | **PASS** exit 0 | 371 canonical + 80 supplement = 451 pending; 0 approved; packets up to date |
| `node --test tests/mission05-localization-workflow.test.js` | **PASS** exit 0 | 4/4 tests (coverage, blank fail, machine/partial/placeholder rejections, full human fixture + policy-owner requirement for all 80 supplementary rows) |
| `node --test admin/research-architecture.test.js admin/research.test.js tests/document-extraction.test.js tests/mission05-ocr-language-fallback.test.js tests/mission05-localization-workflow.test.js` | **PASS** exit 0 | 51/51 tests; includes widened architecture boundary test and 3 OCR fallback tests |
| `node --test tests/document-extraction.test.js tests/mission05-ocr-language-fallback.test.js` | **PASS** exit 0 | 27/27 tests |
| `npm run test:mission38` | **PASS** exit 0 | 18/18 document intelligence/parser tests |
| `npm run studio:staging:check` | **FAIL-CLOSED as required** exit 1 | `Staging configuration rejected: Staging not approved` (manifest remains `approved:false`; no provisioning) |

## 2. OCR and multilingual verification

| Command / check | Result | Detail / evidence |
| --- | --- | --- |
| Pre-fix probe (fa/ps defaults) | Defect reproduced | English PNG preview `""` for `fas` and `pus`; explicit `eng` returned full English text (`.work/m05-probe-ocr.log`) |
| Post-fix probe (fa/ps defaults) | **PASS** | Both defaults return `SYNTHETIC ENGLISH TRANSCRIPT\nDegree: bachelor\nGPA: 3.4/4` (`.work/m05-probe-ocr-after.log`) |
| `node verification/mission05-multilingual-ocr.mjs` | **PASS** exit 0 | **30 checks** across `fa`/`ps` interfaces (script prints each check live + final summary, hence 60 `PASS` lines): RTL, default selector, text PDF no OCR, scanned PNG fallback `fas|pus -> eng` first-party, saved photo `local_image_ocr`/`not_verified`/pending claims, upload body 186 bytes with no image preview, retained single-photo original page + dialog localized control, scanned PDF fallback under default selector (English model cached), local Dari/Pashto synthetic OCR, first-party-only requests, zero page errors, explicit `eng` in ps loads only eng model (`.work/m05-multilingual-ocr-final.log`) |
| `npm run test:ocr` | **PASS** exit 0 | `OCR REAL-INTEGRATION PASSED` — real first-party assets, synthetic fixtures, text/scanned PDF, PNG/JPEG, Dari/Pashto, privacy, offline, retries (`.work/m05-test-ocr.log`) |
| `npm run test:mission41-browser` | **PASS** exit 0 | PR #203 D-15 tabs, enlargement, mobile dialog, retained PDF and single-photo source previews passed in EN/FA/PS (`.work/m05-test-mission41-browser.log`) |
| `npm run test:mission25-pdf` | **PASS** exit 0 | `MISSION 25 PDF REGRESSIONS PASSED` — mixed text/scan pages, provenance, rotated, 50-page cap, >48 KB rejection, privacy/no console errors |
| `npm run test:mission38-browser` | **PASS** exit 0 | Review, high-accuracy mode, per-page reprocess, edit protection, RTL layout passed en/fa/ps |
| `npm run test:mission39-browser` | **PASS** exit 0 | `MISSION 39 SCAN FIXES PASSED` — reprocess idempotency, edits, unreadable empty manual input, interrupted scans (en/fa/ps) |
| `npm run test:mission40-browser` | **PASS** exit 0 | `MISSION 40 SCAN RECOVERY PASSED [chromium 159.0.8154.6]` — omitted lines, large phone photos, model replacement, no pre-save storage/upload, warning persistence |
| `node verification/document-preview-browser.mjs` | **PASS** exit 0 | PDF/image preview consent gate passed across en/fa/ps |
| `node verification/document-library-browser.mjs` | **PASS** exit 0 | `LIBRARY REGRESSION PASSED` — privacy/no exfiltration |
| `node verification/document-review-browser.mjs` | **PASS** exit 0 | Review flows + axe passed en/fa/ps (invalid files blocked, correction/rejection/acceptance, provenance, reload, delete, duplicate guard) |
| `node verification/local-pdf-browser.mjs` | **PASS** exit 0 | 5/6/10/20/50-page PDF.js extraction, selection, partial provenance, rotation, >48 KB reject, 50-page cap/51 reject, signature limits, zero external requests |
| `node verification/document-production-gate-browser.mjs` | **PASS** exit 0 | `PRODUCTION GATE PASSED` — text PDF, same-origin worker load, saved state, bad image/extension negatives, no write on negative |
| `node verification/document-ocr-integration.mjs` (existing `test:ocr`) | **PASS** exit 0 | `OCR REAL-INTEGRATION PASSED` |

**Observed limitation:** Pashto local OCR read the clean synthetic word `لېسانس` as `لبسانس` in browser verification (accepted known misread); synthetic only, no real-document accuracy claim.

## 3. Browser, accessibility and emulator matrix

| Command | Result | Detail / evidence |
| --- | --- | --- |
| `npm run test:browser` | **PASS** exit 0 | Public browser EN/FA/PS parallel: 15 cases, all passed, `wallSeconds: 423` (slower local VM; budget 22 min); mocked auth/API; no live Meta claim |
| `npm run studio:research-browser` | **PASS** exit 0 | 30 researcher EN/FA/PS × 10 view × 6-width checks; 61 axe runs; lead read-only boundary; expired session/in-flight logout; owner approve/publish/reverify/archive; notification/unread flows (`RESEARCH_BROWSER_OK`) |
| `npm run studio:auth` | **PASS** exit 0 | Local Auth emulator: browser sign-in/out, role-claim gate, verified email, privileged second-factor MFA, role matrix, suspension, role removal, revocation, lead source review, dual-control account lifecycle |
| `npm run studio:firestore` | **PASS** exit 0 | Local Firestore rules: **252 checks passed**; `liveFirebaseVerified:false`; anonymous/student/researcher/lead/owner/forged-claim contexts |
| `npm run studio:storage` | **PASS** exit 0 | Local Storage rules: **10 checks passed** (anonymous/authenticated contexts); deny-all media/private docs; `liveFirebaseVerified:false` |
| `npm run test:emulator` | **PASS** exit 0 | Generic local emulator suite: **58 checks passed**; `liveFirebaseVerified:false`, `liveMetaVerified:false` |
| `npm run test:auth-browser` | **PASS** exit 0 | **102 checks, 24 axe scans, 39 screenshots**; EN/FA/PS phone + desktop, local Auth emulator only (`LOCAL_AUTH_EMULATOR_BROWSER`) |
| `npm run test:mission34-public-beta` | **PASS** exit 0 | **88 checks, 30 axe scans, 0 violations**; EN/FA/PS; local Auth emulator (`liveFirebaseVerified:false`) |
| `npm run test:mission34-capacity` | **PASS** exit 0 | Idle 86 MiB; 25 students: 225 requests, p95 241 ms, 496 rps, 92 MiB; 100: 900 req, p95 957 ms, 112 MiB; 200: 1800 req, p95 1097 ms, 136 MiB; one account 300 requests → 240×200 + 60×429 |

## 4. Database rehearsal (SQLite + PostgreSQL local disposable)

| Command | Result | Detail / evidence |
| --- | --- | --- |
| `PG_BIN="$PWD/.work/pg/bin" npm run test:mission34-storage` | **PASS** exit 0 | `REHEARSAL PASSED`: SQLite 1,500 accounts, 39 MiB, backup during writes 379 ms, restore identical, later deletions kept, restart-after-kill, PR194 rollback compatibility; PostgreSQL 16.16 schema migration/self-test, backup/restore `dumpMs:73 restoreMs:50`, deletion replay, privileges intact, avg stored row 1105 bytes (`.work/m05-postgres-rehearsal.log`) |

## 5. Final-head gates

| Gate | Result / status |
| --- | --- |
| `npm run release:check` on clean docs commit | Run after docs commit; see hand-off result (requires clean tree). |
| PR #204 required GitHub Actions on final pushed head | **Pending until push; must be observed green on final head.** Local matrix above is on code commits through `8c3b3a8` + docs. Any red required check blocks local GO acceptance. |
| Hosted staging ten acceptance checks | **NOT RUN** — no approval/provisioning; NO-GO |
| Live Firebase/Google/email/TOTP | **NOT RUN** |
| Physical devices and real screen readers | **NOT RUN** (automated Chromium/axe only; separate evidence) |
| Hosted PostgreSQL/backup/rollback/retention | **NOT RUN** (local disposable only) |
| Load test on hosted topology / D-13 per-address limits | **NOT RUN**; `BURSYAR_CLIENT_ADDRESS_MODE=off` |
| Real student/researcher accounts, real data | **NOT USED / DISABLED** |

## 6. Not rerun in Mission 05 (covered by Mission 04 evidence and/or final PR CI only)

These Mission 04 suites were not rerun in Mission 05 because Mission 05 did not modify their areas beyond the shared document-extraction fallback, which was exercised by the OCR/document suites above: public-route-matrix/dashboard screenshots, Mission 24 journey/browser/widths, Mission 27 hosted-functional, Mission 31 320px, Mission 33 two-tab/email, Mission 22 auth, auth-feedback/linking, workspace visual, signed-out, semantic-search, pathfinder/plan-tasks, and Studio general browser. They remain recorded at Mission 04 commit/history; final PR CI may rerun them on the pushed head. No unexecuted Mission 05 claim is made for them. Mission 34 public-beta, auth-browser, OCR, Research browser, Studio auth/Firestore/Storage and generic emulator suites WERE rerun and passed above.

## 7. Issues found and resolved during verification

- OCR browser script initially asserted a PNG data URL for the retained original preview; actual preview is `data:image/jpeg` (or PNG depending on fixture) — assertion corrected to accept either `png|jpeg`; browser checks passed. PDF fallback model request is cached after the first image fallback; check records selector + text correctness and first-party-only model paths.
- Localization workflow self-review found `src/research-status.js` copy was not in the policy-owner set; fixed in `8c3b3a8`, packets regenerated, test asserts all 80 supplementary policy rows require an owner reference.
- No unresolved failures in executed checks. Earlier transient `ECONNREFUSED 127.0.0.1:8080` proxy warnings in browser logs are the existing harness startup readiness noise (same as Mission 04); all suites exited 0.
