# Mission 32 — Verification Results

Date: 2026-12-23 (UTC)
Repository: `AfghanistanianHub/BursYar`
Candidate branch: `work/mission32-final-release-candidate`
Integration base: `9e85380f027d2b862bfc622f6564771c23a45700`
Implementation commits: `6148818cc448a50ef5e72517227d6cb0952d57bd` (localization closure, generator, tests), `d0fcdb631be8dd233d48211b73e617a9e8aadb73` (erasure confirmation heading focus target)
Documentation/evidence commits: `32ac1b78cdc545c935fb5762cce6a082dd94629a`, `757c935c09bd469c11840a4ca0e9f1cc6b669a49`, plus a docs-only delivery commit (application tree stays `d0fcdb6`). Consolidated draft PR: **#194** — https://github.com/AfghanistanianHub/BursYar/pull/194. CI results for `757c935` are in section 7; the docs-only delivery commit triggers its own runs, reported on PR #194/final handoff.

Status categories used here:

- **Verified locally** — run in this workspace against the candidate tree with synthetic accounts/fixtures, local emulators/engine and Playwright Chromium.
- **Verified in GitHub CI** — executed by GitHub Actions on pushed head `757c935` (section 7; push run `51256413131` and pull_request run `51256460838`, all jobs green). The docs-only delivery commit after that run triggers its own checks; read the live PR #194 checks for the exact final head.
- **Verified in hosted environment** — **not performed by Mission 32** (Vercel SSO and interactive Google OAuth are owner/Mission 28 gates).
- **Human approval required** — open; see `HUMAN-ACCEPTANCE-CHECKLIST.md` and `RELEASE-BLOCKERS.md`.

## 1. Environment and method

| Item | Value |
| --- | --- |
| Host | Linux `7.0.0-38-generic`, Node `v24.22.1`, npm `11.19.1` |
| Install | `npm ci --no-audit --no-fund` from the lockfile (not committed) |
| Browsers | Playwright Chromium downloaded to the workspace cache; local Chromium libraries/fonts supplied from a temporary environment script (not committed) |
| Firebase | Local Firebase Auth/Firestore emulators (`demo-bursyar`, synthetic accounts) |
| Engine | Real local `engine/http.js` + SQLite `DocumentStore`; mocked identity/AI provider only where the suite's mode says so; no inference, no paid service |
| Long suites | Run through a temporary sequential script in `/tmp` (not committed); per-suite logs and final re-run logs are in `evidence/raw/` |
| Evidence | `docs/mission32/evidence/raw/` (logs, JSON, ancestry/diff, provenance), `evidence/reports/` (machine-readable reports), `evidence/screenshots/` (16 selected fresh screenshots) |

No assertion was removed or weakened, no expected value was changed to get green, and no test was skipped to get green. Findings were fixed in source (one 2-line accessibility fix, `d0fcdb6`) and re-run; environment collisions were re-run cleanly and are documented in section 6.

## 2. Discovered commands — core results

All commands were read from `package.json` plus the Mission 17/24 audit checks named in the mission brief.

| Command | Result | Evidence |
| --- | --- | --- |
| `npm ci --no-audit --no-fund` | exit 0 (lockfile install) | environment step |
| `npm test` | exit 0; **1,266 tests, 1,261 passed, 0 failed, 5 skipped**; research gate 13 rows, 0 overdue. Re-run after `d0fcdb6`. | `raw/npm-test.log` |
| `npm run build` | exit 0; built in 10.54 s. Re-run after `d0fcdb6`. | `raw/build.log` |
| `npm run test:evaluation` | exit 0; **60 checks passed**; mode `OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`; `liveMetaVerified: false`, `semanticModelAccuracyEvaluated: false` | `raw/eval.log`, `reports/evaluation-report.json` |
| `npm run test:evaluation:kit` | exit 0; **5 tests, 5 passed**, 0 skipped | `raw/eval-kit.log` |
| `npm run check:research` | exit 0; **13 shipped rows, 0 overdue** as of 2026-12-23 | `raw/research.log` |
| `node --test verification/independent-evidence.test.mjs` | exit 0; **41 tests, 41 passed**, 0 skipped | `raw/independent-evidence.log` |
| `npm run localization:audit` | exit 0; 317 registered pending entries; 30 added Mission 31/32 rows verified against source (`true`); 317 worksheet rows; 27 annotated; 12/12 patches verified; 27 unregistered findings checked (0 unregistered, 27 captured); 0 placeholder drift; 0 Pashto strings with Latin digits | `raw/localization-audit.log` |
| `node --test tests/mission32-release-candidate.test.js tests/mission31-localization.test.js` | exit 0; **11 tests, 11 passed** (4 new Mission 32 + 7 Mission 31) | `raw/mission31-32-localization-tests.log`, `raw/registry-summary.json` |
| Focused unit group (`tests/saved-sync-races`, `mission27-regressions`, `mission18-evaluate-clock`, `mission10-v4-safety`, `mission15-audit-regressions`, `mission-17-analysis-workspace`, `auth-email`, `auth-email-verification`) | exit 0; **84 tests, 84 passed**, 0 skipped | `raw/focused-unit.log` |
| `npm audit --omit=dev` | exit 0; **0 vulnerabilities** | `raw/npm-audit-prod.log` |
| `npm audit` (full) | 17 advisories, all in dev tooling (14 moderate, 2 high, 1 critical: `cross-spawn`, `tar`, `ws`, etc.); production tree clean; no `--force` upgrade applied | `raw/npm-audit-all.json` |
| Mission 17 audit scripts (read-only, extracted from `227c87e:audit/mission17/evidence/scripts/`) | independent **21/21**, final **7/7**, auth-probe and pr184-probes exit 0 and byte-identical to Mission 21 baselines, layout sweep **18 locale/width cases, 0 failed**, consent contrast **0 of 6 violations** | `raw/m17-*.log`, `raw/mission17-audit-provenance.txt` |

The 5 skipped unit tests are the pre-existing optional real-toolchain tests: Presidio (2), Crawl4AI (1), Docling (2). Their separate CI integration jobs are listed in section 7.

## 3. Emulator, authentication and workspace suites (verified locally)

| Suite | Result | Evidence |
| --- | --- | --- |
| `npm run test:emulator` | 58 checks, passed; mode `LOCAL_EMULATORS_WITH_FAKE_MODEL`; `liveFirebaseVerified: false`, `liveMetaVerified: false` | `raw/test-emulator.log` |
| `npm run test:auth-emulator` | 40 checks, passed; mode `LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS`; account linking merged by Firebase | `raw/test-auth-emulator.log` |
| `npm run test:auth-browser` | 102 checks, 39 screenshots, 24 axe scans, passed; EN/FA/PS, phone/desktop, local Auth emulator | `raw/test-auth-browser.log` |
| `npm run test:auth-mission22-browser` | 37 checks, 20 screenshots, passed; scenarios: registration banner remount/verification/sign-in, failed verification email resend, server-authoritative pilot access, preview-host inline note | `raw/test-auth-mission22-browser.log` |
| `npm run test:ai-consent-browser` | 48 checks, 11 screenshots, passed; 8 consent states in EN/FA/PS; external AI provider `none`, `/api/analyze` refused, external requests aborted | `raw/test-ai-consent-browser.log` |
| `npm run test:mission24-journey` | `MISSION 24 STUDENT JOURNEY PASSED`; 19 PASS lines (steps 01–03 and 05–20; 03–04 combined), real local engine, synthetic student and second-account isolation; 0 axe violations, 0 page/console errors | `raw/test-mission24-journey.log` |
| `npm run test:mission25-persistence` | 9 checks, `MISSION 25 BROWSER-PROCESS PERSISTENCE PASSED`: browser-process close/reopen session, backend restart against same SQLite file, data preserved, 0 console errors | `raw/test-mission25-persistence.log`, `reports/m25-persistence.json` |
| `npm run test:workspace` | 32 visual scenes passed; 6 expected `503` resource errors from mocked `/api/verifications*`; no other errors or failed checks | `raw/test-workspace.log`, `reports/workspace-report.json` |

These suites use synthetic accounts and mocked/emulated identity as stated. They cover email/password registration, mandatory email verification, resend/cooldown copy, password reset, unauthorized continue-URL fallback, wrong credentials/network failures, visible outcome messages, Google credential linking and collision recovery in the emulator, session persistence, sign-out, server-authoritative pilot enrollment, unverified/unenrolled refusal, cross-account isolation and late profile-refresh race prevention. **Live Google OAuth popup/consent, hosted Firebase email delivery and the protected preview were not exercised** (M26-B01/M26-B02).

## 4. Browser, PDF/OCR, data-integrity, eligibility and accessibility matrix (verified locally)

All runs use synthetic fixtures, Playwright Chromium and the local app; reports state their modes. Suite total below excludes re-runs and duplicates.

| Suite / check | Result | Evidence |
| --- | --- | --- |
| Typography probe | passed; 6 cases; no external font requests | `raw/typography-probe.log` |
| `npm run test:browser` (`browser-parallel`) | passed; **15 cases** (EN/FA/PS × 320/390/1280), wall 271 s; mode `BROWSER_WITH_MOCK_AUTH_AND_API`; `liveMetaVerified: false`, `liveGoogleSignInVerified: false` | `raw/test-browser.log` |
| Dashboard browser | passed | `raw/dashboard-browser.log` |
| Dashboard visual matrix | 108 screenshots across 6 widths (320/390/768/1024/1280/1440) × 3 languages × routes; 0 failures, 0 errors; re-run after `d0fcdb6` (report mtime 2026-12-23T05:25:32Z) | `raw/dashboard-visual.log`, `reports/dashboard-matrix-report.json` |
| Auth feedback browser | 24 localized sign-in feedback cases passed with simulated Firebase outcomes | `raw/auth-feedback-browser.log` |
| Auth linking browser | 36 linking/collision-recovery checks passed in English and Dari with simulated Firebase outcomes | `raw/auth-linking-browser.log` |
| Signed-out browser | passed in signedOut/notConfigured/offline modes, EN/FA/PS, 3 disabled text buttons | `raw/signed-out-browser.log` |
| Research browser | EN/FA/PS: search, save, reload, export, clear, strict filters, mobile layout, axe passed; zero POST requests | `raw/research-browser.log` |
| Semantic search cancellation | query/filter/language cancellation, immediate retry and keyword fallback passed | `raw/semantic-search-cancellation.log` |
| Document review browser | EN/FA/PS: invalid files blocked before network; correction/rejection/acceptance, provenance, reload, deletion, duplicate guard, errors, axe passed; no inference | `raw/document-review-browser.log` |
| Document library browser | 19 PASS checks; deletion 404, no off-origin writes, library regression passed | `raw/document-library-browser.log` |
| Local PDF browser | 13 PASS checks: rotated pages, >48 KB text rejection without truncation, 50-page cap / 51-page rejection / signature limits, zero external requests | `raw/local-pdf-browser.log` |
| `npm run test:mission24-browser` | 6 PASS checks; real PDF.js + real local engine, 50-page UI extraction, sparse selection/provenance, cancellation, legacy 12 KB guidance, edited-preview provenance; `liveBackendVerified: false`. The `legacy-backend-guidance` case builds a real 25-page PDF and asserts `Extracted 3 of 25 pages` and `PDF: 25 pages · extracted 3` (`verification/mission24-remediation-browser.mjs` lines 245–275); the one-line PASS summary does not repeat the page count. | `raw/test-mission24-browser.log`, `reports/mission24-pdf-ui.json` |
| `npm run test:mission24-widths` | 27 PASS checks; 9 widths (320–1920) × EN/FA/PS, no overflow, axe 0, RTL/LTR, page input LTR | `raw/test-mission24-widths.log`, `reports/mission24-widths.json` |
| `npm run test:ocr` | 66 PASS checks; real integration with local Tesseract assets, first-party language data, offline TXT; `OCR REAL-INTEGRATION PASSED` | `raw/test-ocr.log` |
| `npm run test:mission25-pdf` | 26 PASS checks; real PDF.js + Tesseract + real engine, mocked auth, synthetic fixtures; privacy/no-exfil and no-console-errors; `MISSION 25 PDF REGRESSIONS PASSED` | `raw/test-mission25-pdf.log`, `reports/mission25-pdf-regressions.json` |
| `npm run test:mission27-browser` | **67 checks, 17 screenshots**, passed; re-run after `d0fcdb6`: saved-sync/erasure confirmation EN/FA/PS, keep/discard, cooldowns, gating, OCR progress/cleanup, preview RTL, password-protected PDFs | `raw/test-mission27-browser.log`, `reports/mission27-browser-report.json` |
| `npm run test:mission31-browser` | **39 checks, 0 failures**, passed in EN/FA/PS after `d0fcdb6` (first run failed focus-order; section 6) | `raw/test-mission31-browser.log`, `reports/mission31-erasure-320.json`, `raw/browser-group.log` |
| Document preview browser | PDF/image preview consent gate passed across EN/FA/PS | `raw/document-preview-browser.log` |
| Public route matrix | **114 entries, 108 screenshots, 0 failures, 0 axe violations**: 4 routes (home/find/check/prepare) × 3 languages × 9 widths (320, 360, 390, 430, 768, 1024, 1280, 1440, 1920) plus 200% text zoom at 1024/1440; keyboard, labels, 24 px targets, reflow, reduced motion, heading wrapping, filter labels, manual-profile Back and dialog focus. Clean re-run (section 6). | `raw/public-route-matrix.log`, `reports/public-route-matrix-report.json` |
| Animation/accessibility | 6 cases passed | `raw/animation-accessibility.log` |
| Responsive probe | 33 locale/viewport cases passed (11 viewports × EN/FA/PS; 320–1920 incl. 375/1728), no overflow, RTL/LTR, transcript fits | `raw/responsive-probe.log` |
| Document production gate | 21 PASS checks; page limit, oversize, bad image/extension, negative no-write; `PRODUCTION GATE PASSED` | `raw/document-production-gate-browser.log` |
| Audit remediation browser | passed (local API mock base 3006) | `raw/audit-remediation-browser.log` |
| Pathfinder map browser | EN/FA/PS: 5 nodes, lazy loading, linked disclosure | `raw/pathfinder-map-browser.log` |
| Account-dialog focus | passed: focus, late-rerender, Escape restoration, keyboard focus-ring in EN/FA/PS × 390/1440 | `raw/account-dialog-focus.log` |
| Journey audit (`npm run test:journey`) | 40 passed, 0 failed, 4 observations; 0 console errors | `raw/journey-audit.log`, `reports/journey-audit.json` |
| Plan tasks browser (`npm run test:plan-tasks`) | 6 PASS checks, passed; student-owned tasks and mobile/desktop | `raw/plan-tasks-browser.log` |
| Empty plan browser (`npm run test:empty-plan`) | 10 PASS checks (EN/FA/PS × 320/390/1440 + typing during sync), passed | `raw/empty-plan-browser.log`, `reports/empty-plan-report.json` |
| Mission 17 layout sweep (`layout-sweep.mjs dist m32 --axe`) | 18 locale/width cases, 0 failed checks | `raw/m17-layout-sweep.log` |
| Mission 17 consent contrast (`consent-contrast-repro.mjs dist m32`) | 0 of 6 locale/width cases show a contrast violation | `raw/m17-consent-contrast.log` |

Coverage notes by requirement:

- **Documents/PDF/OCR:** 1/5/6/10/25/50-page coverage across the PDF/OCR suites and journey (25 pages: the generated 25-page PDF in `test:mission24-browser` `legacy-backend-guidance` selecting pages 1–3; `local-pdf-browser` separately covers 20 pages plus 50 allowed/51 rejected); 51-page and >48 KB extracted-text rejection without truncation; mixed scanned/selectable, page selection/provenance; password-protected, corrupt/unsupported and over-limit errors; degraded/illegible scan and sparse-page/OCR fixtures; manual transcription/TXT; preview editing; save/retrieve/reload/reopen; browser-process and backend restart persistence; storage limits/deletion/cross-account isolation. OCR output is treated as unverified evidence. A calibrated real-world low-quality scan benchmark is not claimed.
- **User data integrity:** server-watermark erasure confirmation EN/FA/PS, explicit keep/discard, no write before choice, new saves during reconciliation, new erasures during pending confirmation, failed writes/retries, no resurrection; unit/focused and Mission 27 browser suites cover sync/account switching/cross-device logic and the late profile-refresh race.
- **Eligibility:** server-authoritative evaluation clock, validity/degree/work-experience/unknown/evidence semantics verified in unit/focused tests and Mission 17 probes; engine is unchanged since `72d32c6`; no Phase C gate was enabled and no rule type was added.
- **Visual/accessibility:** automated axe (WCAG 2.2 AA), overflow, touch targets, RTL/LTR, focus, contrast, reduced motion, zoom/reflow, typography and screenshots pass where recorded; this is **not** a manual screen-reader test.

## 5. Research freshness

`npm run check:research` on 2026-12-23 reports **13 shipped rows, 0 overdue**:

- 8 rows checked `2026-12-16` (`automated_source_read`, 14-day window) are due `2026-12-30`: chevening-2027, gates-cambridge-2027, nyuad-2027, auaf-online, mespom-2027, kaust-2027, yenching-2027, mmeg-us-canada.
- 5 rows checked `2026-12-20` are due `2027-01-03`: auw-bachelor, uts-twente-2027, adb-jsp, radboud-2027, sfu-communication-phd-2027.

No record was changed and no timestamp was altered. A fresh official-source re-read remains a release-day gate (item 8 of `RELEASE-BLOCKERS.md`); the earlier `docs/RESEARCH-RECHECK-2026-12-20.md` remains the dated record for the five rows checked then.

## 6. Resolved failures and re-runs (no green-washing)

1. **Erasure confirmation heading focus (source fix `d0fcdb6`).** First `test:mission31-browser` run: 3 failures (`focus-order-keep-then-discard`, EN/FA/PS). The test focuses the prompt heading and expects Tab → Keep → Discard; the heading had no `tabindex`, so `.focus()` did nothing and focus stayed at the top of the page. `src/student-dashboard.js` now sets `heading.tabIndex = -1` (programmatic focus only; not in the Tab order). This is a test/programmatic-focus fix only: no production code automatically moves focus to the prompt when it appears, so the real keyboard arrival path and screen-reader announcement remain open human acceptance gates (M26-B04). No test was changed. Re-runs: `test:mission31-browser` 39/39 pass; `test:mission27-browser` 67/67 pass; `dashboard-browser` pass; `dashboard-visual` 108 screenshots / 0 failures / 0 errors (report mtime 2026-12-23T05:25:32Z); `npm test` 1,266 tests (1,261 pass, 0 fail, 5 skipped); `npm run build` pass. `raw/browser-group.log` retains the initial `EXIT=1`; `raw/test-mission31-browser.log` and `reports/mission31-erasure-320.json` hold the passing re-run.
2. **Public route matrix collision (environment).** First `public-route-matrix` run (`EXIT=1` in `raw/browser-group.log`) timed out waiting for `#bx-hero-title` because a concurrent `npm run build` emptied and rewrote `dist/` while the preview server was serving it. Clean re-run with no build running: `PUBLIC_ROUTE_EXIT=0`, 114 entries, 108 screenshots, 0 failures, 0 axe violations. This was a harness collision, not an application defect.
3. **Mission 17 scripts module resolution (environment).** Direct execution from `/tmp/m17audit` failed to resolve `playwright`/`@axe-core/playwright` because Node resolves from the script directory. A symlink `/tmp/m17audit/node_modules → <workspace>/node_modules` was added to the temporary extraction; all six scripts then ran with the results in section 2. Scripts and hashes are recorded in `raw/mission17-audit-provenance.txt`; they are not committed to the candidate.

## 7. GitHub CI results (verified in GitHub CI)

**Verified on candidate head `757c935c09bd469c11840a4ca0e9f1cc6b669a49`** (docs/evidence commit; application tree equals `d0fcdb6`). Raw record: `docs/mission32/evidence/raw/ci-results.md`. All GitHub Actions jobs below completed **success**; none was cancelled or skipped.

| Workflow | Event | Run ID | Conclusion | Jobs (job ID → conclusion) |
| --- | --- | ---: | --- | --- |
| BursYar web checks | push | `51256413131` | **success** | `verify` `158327823087` → success; `emulator` `158327822723` → success; `browser` `158327823185` → success; `trafilatura-integration` `158327823426` → success; `docling-integration` `158327823207` → success; `presidio-integration` `158327823140` → success; `macos-helper` `158327823129` → success |
| BursYar web checks | pull_request | `51256460838` | **success** | `verify` `158327982439` → success; `emulator` `158327982312` → success; `browser` `158327981966` → success; `trafilatura-integration` `158327982445` → success; `docling-integration` `158327982591` → success; `presidio-integration` `158327982287` → success; `macos-helper` `158327982574` → success |
| Mission 31 localization audit | push | `51256413153` | **success** | `reconcile` `158327822630` → success; no bot commit (remote head stayed `757c935`) |

The `verify` job includes `npm audit --omit=dev`, `npm test`, `test:evaluation` and `release:check`; the `browser` job runs the full browser/PDF/OCR/width/accessibility matrix (incl. build and public-route matrix); the `emulator` job runs the emulator/auth/workspace suites; the three real-toolchain jobs run the optional Presidio/Docling/Trafilatura checks skipped in unit tests.

**Other checks on `757c935`:** Vercel commit status **success** (status `62356580931`, deployment completed 05:28:19Z); Vercel Preview Comments check `158328064682` **success**. Amplify Gen 3 preview check `158328035833` was still `in_progress` at 05:42Z (15 minutes after start) and is an AWS infrastructure check, not an application-test job. Known repository state is that Amplify Gen 3 previews hit the AWS account preview-branch limit (`BRANCH_LIMIT_EXCEEDED`); that is an infrastructure limit, not an application failure. It does not affect the Vercel protected preview. Final state is on the PR #194 checks.

**Final docs-only head:** after these runs, a docs-only delivery commit records PR #194, CI IDs and the preview deployment; it triggers fresh `web-checks` runs on the new head without changing application source. Its run/job IDs are reported on PR #194/final handoff. Hosted verification is not claimed from CI.

**CI scope note.** `.github/workflows/web-checks.yml` runs on all pushes/PRs with jobs `verify`, `emulator`, `browser`, `trafilatura-integration`, `docling-integration`, `presidio-integration` and `macos-helper`. The following brief-required checks are **not wired into `web-checks.yml`** and are therefore local-only for this candidate unless another workflow triggers on this branch: `test:ai-consent-browser` (48 checks/11 screenshots), `account-dialog-focus`, `journey-audit` (`npm run test:journey`), `plan-tasks` and `empty-plan` (present only in the branch-specific `functional-coherence-release.yml`, which triggers only on `work/release-coherence-functional-2026-12-16` or manual dispatch), independent-evidence tests (run locally, 41 tests), and Mission 17 layout-sweep/consent-contrast (run read-only from extracted audit-branch scripts; not in CI). `test:evaluation:kit` also runs locally; its test file is included in `npm test`.

## 8. Screenshots (fresh evidence from this candidate)

All images are in `docs/mission32/evidence/screenshots/` and were captured during the local runs above on the candidate tree (synthetic data only).

| Screenshot | What it shows |
| --- | --- |
| ![Home EN 320](evidence/screenshots/01-home-en-320.png) | Homepage, English LTR, 320 px |
| ![Home FA 390](evidence/screenshots/02-home-fa-390.png) | Homepage, Dari RTL, 390 px |
| ![Home PS 320](evidence/screenshots/03-home-ps-320.png) | Homepage, Pashto RTL, 320 px |
| ![Research FA 390](evidence/screenshots/04-research-fa-390.png) | Research filters/cards, Dari RTL, 390 px |
| ![Document upload PS 320](evidence/screenshots/05-document-upload-ps-320.png) | Document upload/prepare, Pashto RTL, 320 px |
| ![Sign-in FA phone](evidence/screenshots/06-sign-in-fa-phone.png) | Sign-in dialog, Dari, phone width |
| ![Auth outcome PS](evidence/screenshots/07-auth-outcome-ps-enrolled.png) | Enrolled sign-in outcome, Pashto RTL |
| ![Erasure EN 320](evidence/screenshots/08-erasure-confirmation-en-320.png) | Saved-scholarship erasure confirmation, English, 320 px |
| ![Erasure FA 320](evidence/screenshots/09-erasure-confirmation-fa-320.png) | Erasure confirmation with localized Dari date, 320 px |
| ![Erasure PS 320](evidence/screenshots/10-erasure-confirmation-ps-320.png) | Erasure confirmation with Pashto date/numerals, 320 px |
| ![Documents FA 320](evidence/screenshots/11-documents-fa-320.png) | Documents workspace, Dari, 320 px |
| ![Reader provenance EN 1280](evidence/screenshots/12-reader-provenance-en-1280.png) | PDF reader with page-provenance mapping, English, 1280 px |
| ![Saved dashboard FA 390](evidence/screenshots/13-saved-dashboard-fa-390.png) | Saved scholarships dashboard, Dari, 390 px |
| ![Application plan PS 320](evidence/screenshots/14-application-plan-ps-320.png) | Application plan, Pashto, 320 px |
| ![AI consent not enrolled](evidence/screenshots/15-ai-consent-not-enrolled.png) | AI consent blocked state for an unenrolled account |
| ![Dashboard PS 768](evidence/screenshots/16-dashboard-ps-768x1024.png) | Responsive dashboard, Pashto RTL, 768×1024 |

These are automated local captures, not a manual visual or screen-reader acceptance. Human acceptance remains open (M26-B03/M26-B04 and owner visual acceptance).
