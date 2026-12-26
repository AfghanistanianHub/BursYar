# Mission 25 Final Verification

Date: 2026-12-22 (UTC)
Baseline: `21f500006bd097d9f5d71526ead1eab3cf32da4c`
Branch: `mission24/functional-remediation`
Final implementation commit: `1936b2137c5d125937fcd362ad24570fbb6879aa`
Draft PR: https://github.com/AfghanistanianHub/BursYar/pull/190 (**draft; not merged; no public deployment; no production DB changes**)

The final documentation commit adds `docs/mission25/` and evidence only; it does not change the verified application tree. GitHub Actions results for the verified implementation commit are listed below; the documentation-only branch head run is recorded in the PR #190 handoff message.

## Required CI failures — status

| Baseline failure | Job ID (run `50932434585`) | Fix | Local verification | Remote CI on final implementation `1936b21…` |
| --- | --- | --- | --- | --- |
| `npm audit --omit=dev` parse5 HIGH | verify `157228091097` | `parse5@8.1.0 → 8.1.1` (exact), lockfile `entities@8.1.0 → 9.0.0` | 0 vulnerabilities; exit 0 | verify passed push `157308219496` / PR `157308246328` (`npm audit --omit=dev` step success) |
| `verification/document-review-browser.mjs` ambiguous button locator | browser `157228091029` | semantic `button[type="submit"]` selectors; assertions unchanged | EN/FA/PS passed | browser passed push `157308219626` / PR `157308246445` (step 17 `document-review-browser` success) |
| Mission 24 journey step 11 `not.toHaveText` | emulator `157228091310` | wait for open-document `aria-busy` release, assert URL value, assert exact evidence copy | `MISSION 24 STUDENT JOURNEY PASSED` | emulator passed push `157308219604` / PR `157308246478` (step `test:mission24-journey` success) |

Latent failures found locally and fixed before push:

- `verification/document-preview-browser.mjs` — added missing `progressSummary` export to the mocked `src/document-extraction.js`; passed EN/FA/PS.
- `verification/dashboard-browser.mjs` — preserved keyboard focus in `src/student-dashboard.js` `renderSaved()` across async sync re-renders; passed.

## Local verification (final implementation commit `1936b21…`, plus working-tree docs)

Environment: Linux cloud sandbox, Node 24.x, local Vite/engine, Firebase Auth/Firestore emulators where noted, real Playwright Chromium, synthetic data only; no external AI provider, no hosted preview.

| Suite / check | Result | Evidence |
| --- | --- | --- |
| `npm audit --omit=dev` | `found 0 vulnerabilities`, exit 0 | [evidence/raw/logs/npm-audit-prod.log](evidence/raw/logs/npm-audit-prod.log) |
| `npm test` | 1231 tests: **1226 pass, 0 fail, 5 skipped** (includes 10 new Mission 25 tests) | [evidence/raw/logs/npm-test.log](evidence/raw/logs/npm-test.log) |
| `npm run build` | Passed | [evidence/raw/logs/build.log](evidence/raw/logs/build.log) |
| `npm run test:evaluation` | 60 checks, `passed: true` | [evidence/raw/reports/evaluation-report.json](evidence/raw/reports/evaluation-report.json) |
| `npm run test:journey` | 40 passed, 0 failed, 4 observations; 0 console errors | [evidence/raw/logs/journey-audit.log](evidence/raw/logs/journey-audit.log) |
| `npm run test:mission24-journey` | `MISSION 24 STUDENT JOURNEY PASSED` (21 checks incl. step 11; Auth emulator + backend restart + fresh context) | [evidence/raw/logs/mission24-student-journey.log](evidence/raw/logs/mission24-student-journey.log) |
| `npm run test:mission25-persistence` | 9/9 checks pass: browser process close/reopen + API restart on same SQLite file; persistent Chromium profile restores session and all data | [evidence/raw/reports/m25-persistence.json](evidence/raw/reports/m25-persistence.json), log [logs/mission25-persistence.log](evidence/raw/logs/mission25-persistence.log) |
| `npm run test:mission25-pdf` | **26/26 checks pass** on three consecutive runs after the final reload/library race fix: mixed text+scanned PDF, real RC4-128 password PDF (PDF.js `PasswordException` code 1, decrypts with password), degraded readable scan, illegible scan manual fallback, full 50-page save + API retrieval + reload reopen (waits for the auto-loaded library option, checks the 50-page selection before Open, waits for the selected reader); 0 off-origin writes; 0 console errors | [evidence/raw/reports/m25-pdf-regressions.json](evidence/raw/reports/m25-pdf-regressions.json), log [logs/mission25-pdf-regressions.log](evidence/raw/logs/mission25-pdf-regressions.log) |
| `npm run test:browser` | 15/15 cases passed, wall 276 s (EN/FA/PS × 5 widths; harness Vite proxy warnings for unintercepted `/api/*` only) | [evidence/raw/reports/browser-report.json](evidence/raw/reports/browser-report.json), log [logs/browser-parallel.log](evidence/raw/logs/browser-parallel.log) |
| `node verification/document-review-browser.mjs` | Passed EN/FA/PS | [logs/suite-summary.log](evidence/raw/logs/suite-summary.log) |
| `node verification/document-library-browser.mjs` | `LIBRARY REGRESSION PASSED` | same |
| `node verification/local-pdf-browser.mjs` | Passed: 1/5/6/10/20/50 pages, rotated pages, >48 KB rejection, 50-page cap/51 rejection, zero external requests | same |
| `node verification/document-ocr-integration.mjs` | `OCR REAL-INTEGRATION PASSED` | same |
| `node verification/document-preview-browser.mjs` | `PDF/image preview consent gate passed across en/fa/ps` | same |
| `node verification/dashboard-browser.mjs` | `Dashboard browser checks passed` | same |
| `node verification/dashboard-visual.mjs` | 108 shots, 0 failures, 0 errors | same |
| `npm run test:mission24-browser` | 6/6 PDF UI cases passed | same |
| `npm run test:mission24-widths` | 27/27 width × language combinations passed, axe 0 | same |
| `node verification/public-route-matrix.mjs` | 4 routes × 3 locales × 9 widths, 108 screenshots, WCAG 2.2 AA automated checks | same |
| `node verification/animation-accessibility.mjs` | 6 cases passed | same |
| `node verification/responsive-probe.mjs` | All viewport/locale combinations passed | same |
| `node verification/document-production-gate-browser.mjs` | `PRODUCTION GATE PASSED` | same |
| `node verification/audit-remediation-browser.mjs` | Passed | same |
| `node verification/pathfinder-map-browser.mjs` | EN/FA/PS passed | same |
| `node verification/typography-probe.mjs` | 6 cases, 0 external font requests | same |
| `node verification/auth-feedback-browser.mjs` | 24 localized cases passed | same |
| `node verification/auth-linking-browser.mjs` | 36 checks passed | same |
| `node verification/signed-out-browser.mjs` | Passed (`signedOut`, `notConfigured`, `offline`; EN/FA/PS) | same |
| `node verification/research-browser.mjs` | EN/FA/PS passed; zero POST requests | same |
| `node verification/semantic-search-cancellation.mjs` | Passed | same |
| `npm run test:plan-tasks` | `Plan task browser checks passed` | same |
| `npm run test:empty-plan` | `Empty plan browser checks passed` | same |
| `npm run test:workspace` | `Workspace visual inspection passed for 32 scenes` (Auth/Firestore emulators) | same |
| `npm run test:emulator` | 58 checks, `passed: true` | same |
| `npm run test:auth-emulator` | 40 checks, `passed: true` | same |
| `npm run test:auth-browser` | 102 checks, 39 screenshots, 24 axe scans, `passed: true` | same |
| `npm run test:auth-mission22-browser` | 37 checks, 20 screenshots, `passed: true` | same |
| `npm run test:ai-consent-browser` | 48 checks, 11 screenshots, passed (exit 0) | same |
| `npm run release:check` | Passed in CI `verify` jobs on `18fc5dfe…`, `f4a6c7f…` and `1936b21…` (requires clean committed tree; not run separately on the uncommitted docs tree) | GitHub Actions verify jobs below |

Local runs wrote ignored `verification/artifacts/` reports; tracked Mission 24 evidence files overwritten by local runs were restored with `git checkout -- docs/mission24/evidence` and are unchanged.

## GitHub Actions CI on implementation commit `1936b2137c5d125937fcd362ad24570fbb6879aa`

- Push run: `50956448549` — https://github.com/AfghanistanianHub/BursYar/actions/runs/50956448549
- Pull-request run: `50956456743` — https://github.com/AfghanistanianHub/BursYar/actions/runs/50956456743
- **All 7 jobs succeeded in both runs.** Push run ran 02:42:42–02:55:38 UTC; PR run ran 02:42:45–02:55:35 UTC.

| Job | Push job ID / result | PR job ID / result |
| --- | --- | --- |
| verify (`npm audit --omit=dev`, `npm test`, `test:evaluation`, `release:check`) | `157308219496` — **success** | `157308246328` — **success** |
| emulator (`test:emulator`, `test:auth-emulator`, `test:auth-browser`, `test:auth-mission22-browser`, `test:mission24-journey`, `test:mission25-persistence`, `test:workspace`) | `157308219604` — **success** | `157308246478` — **success** |
| browser (all browser suites incl. `document-review-browser`, `test:mission24-*`, `test:mission25-pdf`, `document-preview-browser`, full public matrix) | `157308219626` — **success** | `157308246445` — **success** |
| macos-helper | `157308219217` — **success** | `157308245894` — **success** |
| trafilatura-integration | `157308219570` — **success** | `157308246437` — **success** |
| docling-integration | `157308219564` — **success** | `157308246303` — **success** |
| presidio-integration | `157308219635` — **success** | `157308246273` — **success** |

On the push run, `npm run test:mission25-pdf` succeeded in 10 s (02:51:16–02:51:26 UTC) and `npm run test:mission25-persistence` succeeded in `emulator`; both also passed on the PR run.

### Earlier CI iterations (kept for honesty)

- `18fc5dfe50837b98c0e990190d8f4e5a1411ef59` — push run `50951094782` and PR run `50951102518`: `verify`, `emulator`, `macos-helper`, `trafilatura-integration`, `docling-integration` and `presidio-integration` all passed; `browser` failed at step `npm run test:mission25-pdf` (push `157290386148`, PR `157290411753`) with 25/26 checks passed and `11-fifty-page-reload-reopen` reading the 3-page mixed provenance.
- `f4a6c7f6d953ccfd293fa367dd7e4824fb66beea` — push run `50953986898` passed six jobs but `browser` failed at `npm run test:mission25-pdf` (job `157300084522`) with a 30 s `toContainText` timeout that still received `PDF: 3 pages · extracted 3 (text layer + OCR)`; PR run `50953994160` passed all seven jobs (browser `157300107248`). The assertion wait did not remove the reload/library-selection race; the deterministic fix is in `1936b21` (see [CI-FAILURE-ANALYSIS.md](CI-FAILURE-ANALYSIS.md)).

## New Mission 25 regression coverage

- **Genuine mixed scanned + selectable-text PDF** (`verification/mission25-pdf-regressions-browser.mjs`): 3-page PDF with 2 text-layer pages and 1 JPEG image page generated from a canvas; real PDF.js + real self-hosted Tesseract; extracted 3/3 pages `(2 text layer, 1 OCR)`; claims on pages 1 and 2; saved, API-retrieved and reader-provenance validated.
- **Real password-protected PDF fixture** (`verification/fixtures/synthetic-pdf.mjs` `passwordProtectedPdf`): genuine PDF Standard Security Handler V=2/R=3 RC4-128 with real `/Encrypt` dictionary; PDF.js rejects missing password (`PasswordException`, code 1) and wrong password (code 2, unit test), opens with user or owner password; UI rejects it safely as invalid/unsupported with no preview and no write.
- **Low-quality scan tests**: degraded readable scan (blur 0.4 px, JPEG quality 0.6, 1500 noise speckles, grey text) still OCRs and saves as `not_verified` OCR provenance with page 1 claim; illegible faint scan produces empty OCR (no invented text), explicit manual-transcription fallback (`manual_transcription_from_pdf`), and accepted fact stored as `user_declared`/`not_verified` with empty `claimIds`.
- **Browser-process close and reopen persistence** (`verification/mission25-persistence-browser.mjs`): real Auth emulator, real Vite/API, persistent SQLite `DocumentStore`, persistent Chromium profile; signs in with keep-signed-in, reviews document facts, saves profile, saved scholarship, plan task completed; closes the whole browser process and restarts API/store on same DB; reopens profile without credentials and verifies dashboard/API data preserved; 0 console errors.
- **Full 50-page save and retrieval**: real 50-page synthetic text PDF extracted completely (1483 chars), saved through the UI, retrieved via `/api/documents/:id` byte-for-byte equal text, provenance 50/50 pages `(50 text layer, 0 OCR)`, claims on pages 1 and 50, then page reload and library reopen shows saved provenance and text. The reload test waits for the automatically loaded library option, releases `aria-busy`, verifies the 50-page chooser value, then opens it; it does not click Refresh during the mount load.
- **Unit tests**:
  - `tests/mission25-pdf-fixtures.test.js` — fixture structure/encryption/padding/PDF.js behavior checks.
  - `tests/mission25-storage-boundaries.test.js` — write ceiling and exact JSONB-spacing helper, atomic 413 + recovery, 10-doc 429 limit, review-scope CAS concurrency/restart/isolation/export/erase, 413 client mapping and EN/FA/PS pending copy.
- **CI wiring** (`.github/workflows/web-checks.yml`): `npm run test:mission25-persistence` after journey in `emulator`; `npm run test:mission25-pdf` after OCR integration in `browser`.
- **Storage capacity safeguard**: `engine/remote-documents.js` now checks both compact write ceiling (`1,032,192` bytes) and exact Postgres `jsonb::text` byte size (`<= 1 MiB`) before CAS; 413 is mapped to `storageLimitError` with EN/FA/PS copy registered for human review in `docs/TRANSLATION-REVIEW.json`.

## Remaining blockers and owner actions

1. **Hosted preview verification not performed** (unchanged from Mission 24): Vercel SSO protects the preview (`302`); no authorized Vercel session, no owner-authorized synthetic hosted accounts/pilot claims, and no protection bypass used. Local/CI passes do not prove the hosted journey.
2. **Review backend not redeployed**: live `bursyar-release-review` still runs `fbf4ab6` with Mission 22 origin (causes `403 Origin denied` for Mission 24 preview origins), old 12 KB/56 KB limits, and ephemeral `/tmp` SQLite. ChatGPT/owner must update `BURSYAR_ORIGIN`, storage env, and deploy `1936b21…` per [HOSTED-DEPLOYMENT-HANDOFF.md](HOSTED-DEPLOYMENT-HANDOFF.md).
3. **Review storage migration not applied live**: `database/durable-review-documents.sql` is prepared and unit-verified but needs owner approval and an isolated review Supabase project (no production database changes). See [PERSISTENT-STORAGE-READINESS.md](PERSISTENT-STORAGE-READINESS.md).
4. **Dari/Pashto human translation review**: 287 pending strings in `docs/TRANSLATION-REVIEW.json`, including the new `storageLimitError` copy; approval requires a fluent human reviewer.
5. **Manual screen-reader testing** of the new PDF controls/progress/partial/provenance states remains outstanding.
6. **Hosted Google OAuth** requires separate owner configuration (Firebase authorized domain + branch-scoped `VITE_AUTH_AUTHORIZED_HOSTS`) if needed for the pilot; inline gating remains intact otherwise.
7. **Production release not authorized**: no merge to `main`, no public deployment, production backend/DB untouched.

## Rollback instructions

- **Code/branch:** all Mission 25 work is confined to draft PR #190 (`mission24/functional-remediation`); previous baseline is `21f500006bd097d9f5d71526ead1eab3cf32da4c`. Do not merge to `main`.
- **Dependency:** revert `parse5` to `8.0.1` and restore lockfile entries only if prepared to reintroduce GHSA-wp8c-jm64-5g84 (will fail the production audit); otherwise keep `8.1.1`.
- **Preview/frontend:** keep PR unmerged; Vercel protection remains enabled; roll back preview deployments only through Vercel without weakening SSO.
- **Review backend:** roll back Render `bursyar-release-review` to deployment `dep-dckq6qe1egvs73aj74cg` (commit `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`) and restore the previous `BURSYAR_ORIGIN` (`https://bursyar-git-security-mission22-hos-dea21f-afghan-hub-s-projects.vercel.app`). Note the old backend reverts to `/tmp` ephemeral storage and old text limits; export/delete synthetic review rows first if needed.
- **Review Supabase schema (only isolated review project, if applied):**
  ```sql
  BEGIN;
  DROP FUNCTION IF EXISTS public.bursyar_review_document_read(text);
  DROP FUNCTION IF EXISTS public.bursyar_review_document_compare(text,bigint,jsonb);
  DROP SCHEMA IF EXISTS bursyar_review_documents CASCADE;
  COMMIT;
  ```
  Then remove/replace review storage env values; production `bursyar_documents` and its RPCs are untouched.
- **Production:** no production action is needed or authorized; production backend `bursyar-api` and database were never changed.

## Final-head status

Verified implementation commit `1936b2137c5d125937fcd362ad24570fbb6879aa` passed all seven `BursYar web checks` jobs in both push run `50956448549` and pull-request run `50956456743` on 2026-12-22 (verify, emulator, browser, macos-helper, trafilatura-integration, docling-integration, presidio-integration).

The documentation-only commit that follows this file contains only `docs/mission25/` and leaves the verified application and backend tree unchanged. Its own branch-head Actions run is recorded in the PR #190 handoff message because a file cannot contain its own commit SHA. Do not merge to `main`; deploying `1936b2137c5d125937fcd362ad24570fbb6879aa` (or an identical backend tree) remains an owner/ChatGPT action.
