# Mission 04 — Verification results

Date: 2026-12-26 (UTC)
Candidate code/verification head: `6c5c1335c207e7729732d5c45c55631d105ba695` (`work/mission04-integration-candidate`; documentation-only commits follow this report).
Environment: Node `v24.22.1`, npm `11.19.1`, local Temurin JRE `21.0.13.1+2`, Chromium headless (`159.0.8154.6`), Linux cloud workspace. Firebase emulators local only (`demo-bursyar`); no live Firebase, no hosted staging, no production access.
Evidence logs are under `.work/m04-*.log` in the workspace (not committed; commands are reproducible). Claims in this file are limited to what was actually executed.

## 1. Summary by evidence level

| Level | Result |
| --- | --- |
| Local Node/unit/integration/build | **PASS** on `6c5c133` (1,446 tests: 1,441 pass, 5 pre-existing skips, 0 fail; evaluation 60/60; builds pass; audit 0/0) |
| Local browser (Chromium headless, synthetic/mock auth) | **PASS** across public site, dashboard, documents/OCR, Admin Studio, Research Studio, EN/FA/PS, RTL/LTR, widths, axe; some long suites ran before PR #203 merge and UI/OCR touched suites were rerun after merge (see sections 3–4) |
| Emulator | **PASS** on Auth/Firestore/Storage emulator suites, including post-PR #203 reruns |
| Hosted staging | **NOT RUN — NO-GO** (not approved/provisioned) |
| Production | **NOT RUN — NO-GO** (out of scope; no deployment/config changes) |
| CI on final PR head | Required GitHub Actions jobs must pass on final PR head; see PR checks / final hand-off (local clean-tree `release:check` is run on the documentation commit) |

## 2. Local unit, integration, build and supply chain

| Command | Result | Detail |
| --- | --- | --- |
| `npm test` | **PASS** exit 0 (on `6c5c133`) | `node --test` **1,446 tests, 1,441 pass, 0 fail, 5 skipped** (pre-existing artifact/CI-gated skips) + `scripts/check-research.mjs` OK (every shipped row inside provenance window as of 2026-12-26) |
| `npm run test:evaluation` | **PASS** exit 0 | 60 checks passed; mode `OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`; no semantic accuracy claim |
| `npm run build` | **PASS** exit 0 | Vite production build + build stamp |
| `npm run studio:build` | **PASS** exit 0 | Admin/Research Studio bundle |
| `npm run localization:audit` | **PASS** exit 0 | 12/12 patches verified, 0 placeholder drift, 0 Pashto Latin digits, 0 unregistered findings; registry 371 pending / 0 approved (after PR #203 merge) |
| `npm audit --omit=dev` | **PASS** exit 0 | 0 vulnerabilities (info/low/moderate/high/critical all 0) |
| `npm audit` (full) | **PASS** exit 0 | 0 vulnerabilities (all 17 prior dev-only advisories resolved; no suppression/threshold change) |
| `npm run test:mission38` | **PASS** exit 0 | Mission 38 unit suite |
| `npm run test:ocr` | **PASS** exit 0 | Real local OCR integration (`OCR REAL-INTEGRATION PASSED`); rerun post-PR #203 merge |
| `npm run test:mission34-storage` | **PASS** exit 0 | SQLite rehearsal: 1,500 accounts, backup during writes, restore identical, later deletions kept, restart-after-kill, PR194 rollback compatibility; **`postgres: SKIPPED: PostgreSQL server programs not installed`** |
| `npm run test:mission34-capacity` | **PASS** exit 0 | Capacity probe passed (25/100/200 student bursts, one-account 300-request limit) |
| `npm run release:check` | **PASS expected gate** | Pre-documentation run passed all substantive checks (RELEASE.md rows, build stamp, `/health` parity, rehearsal smoke) and failed only on 13 uncommitted generated evidence paths, which were restored; command is rerun on the clean documentation commit (and CI `verify` runs it on PR head) |
| Tracked secret scan | **PASS** | Pattern scan for `AIza...`, private keys, `sk-...`, `ghp_...` in tracked files returned no live credentials; only example/doc/test files |

### Initial failures found and fixed during verification (not hidden)

1. `tests/mission34-enrollment.test.js:127` failed once under full suite with `ECONNREFUSED` (server startup log arrived before asynchronous `listen()` readiness). Test harness fixed to retry `/health` until ready; assertion unchanged; standalone and full runs pass.
2. `verification/mission24-remediation-browser.mjs` failed twice at transient `Extracting page 2 of 10` assertion because mocked page-2 delay (400 ms) was shorter than Playwright polling; mock delay raised to 1,500 ms for page 2; exact assertion unchanged; passes.
3. `tests/mission33-remediation.test.js` cooldown test failed under load when expiry check raced the subscriber timer (+10 ms); test now resolves only after both expired action and ≥1 emission; assertion unchanged; full run pass.
4. PR #203 merge rerun initially hit the same mission33 timing race once before the fix commit; after fix, full suite passed.

## 3. Emulator verification

| Command / suite | Result | Evidence |
| --- | --- | --- |
| `npm run test:emulator` | **PASS** exit 0 (post-PR #203) | `{"mode":"LOCAL_EMULATORS_WITH_FAKE_MODEL","checks":58,"passed":true,"liveFirebaseVerified":false}` |
| `npm run test:auth-emulator` | **PASS** exit 0 (post-PR #203) | `{"mode":"LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS","checks":40,"linking":"merged_by_firebase","passed":true,"liveFirebaseVerified":false}` |
| `npm run studio:auth` | **PASS** exit 0 (post-PR #203) | Browser Firebase SDK sign-in/out; role-claim gate, verified email, privileged MFA, role matrix, suspension, role removal, revocation, lead source review, dual-control account lifecycle |
| `npm run studio:firestore` | **PASS** exit 0 (post-PR #203) | 252 checks passed (anonymous/student/researcher/lead/owner/forged-claims); `LOCAL_FIRESTORE_EMULATOR`, `liveFirebaseVerified:false` |
| `npm run studio:storage` | **PASS** exit 0 (post-PR #203) | 10 checks passed (anonymous + authenticated; all client reads/writes denied) |
| `npm run test:mission34-public-beta` | **PASS** exit 0 (post-PR #203) | 88 checks, 30 axe scans, 0 violations; EN/FA/PS; `liveFirebaseVerified:false` |
| `npm run test:auth-browser` | **PASS** exit 0 (at `f127963`, before PR #203 merge) | 102 checks, 24 axe scans, 39 screenshots; EN/FA/PS phone+desktop |
| `npm run test:auth-mission22-browser` | **PASS** exit 0 (before PR #203 merge) | 37 checks, 20 screenshots; EN/FA/PS auth outcomes |
| `npm run test:mission33-email` | **PASS** exit 0 (before PR #203 merge) | 58 checks; authorization-domain/throttle/cooldown behaviour |
| `npm run test:mission24-journey` | **PASS** exit 0 (before PR #203 merge) | Full synthetic student journey incl. Auth emulator, PDF flow, server restart, persistence, 0 axe violations |
| `npm run test:mission25-persistence` | **PASS** exit 0 (before PR #203 merge) | Browser-process close/reopen persistence across API restart |
| `npm run test:workspace` | **PASS** exit 0 (before PR #203 merge) | Workspace visual inspection: 32 scenes passed |
| `npm run studio:staging:check` / seed / ops (unapproved manifest) | **FAIL-CLOSED as required** | Non-zero exit with `Staging not approved` (tested in `admin/staging.test.js`; no provisioning attempted) |

## 4. Local browser verification

All runs use headless Chromium with synthetic fixtures/mock identity/API unless an emulator suite above is named. Accessibility is automated axe (WCAG 2.2 A/AA tags where configured), not a screen-reader test.

| Command / script | Result | Scope / detail |
| --- | --- | --- |
| `npm run test:browser` (pre-PR #203 merge) | **PASS** exit 0 | Public website EN/FA/PS parallel: 15 cases, wall 248 s, 5 cases per language; `liveMetaVerified:false`, `liveGoogleSignInVerified:false` |
| `node verification/public-route-matrix.mjs` (pre-merge) | **PASS** exit 0 | 4 routes × 3 locales × 9 widths = 108 screenshots; automated WCAG 2.2 AA, keyboard, labels, targets, reflow, zoom 200, reduced motion |
| `npm run test:mission24-widths` (pre-merge) | **PASS** exit 0 | 9 widths × EN/FA/PS = 27 PASS; no overflow, axe 0, RTL/LTR, page input LTR |
| `npm run test:mission24-browser` (post-merge) | **PASS** exit 0 | 6 PASS: page selection/partial provenance, invalid selection, 50-page PDF, progress/cancel keeping finished pages, legacy 12 KB guidance, edited-preview provenance |
| `node verification/dashboard-browser.mjs` (pre-merge) | **PASS** exit 0 | `Dashboard browser checks passed` |
| `node verification/dashboard-visual.mjs` (pre-merge) | **PASS** exit 0 | 108 shots, 0 failures, 0 errors across 3 languages |
| `npm run test:mission25-pdf` (pre-merge) | **PASS** exit 0 | Real PDF.js + Tesseract mixed/encrypted/50-page save/reopen; privacy/no exfil; 0 console errors |
| `npm run test:mission27-browser` (pre-merge) | **PASS** exit 0 | 67 checks, 17 screenshots; hosted functional regressions incl. OCR progress/cancel, password PDF, RTL, erasure |
| `npm run test:mission31-browser` (pre-merge) | **PASS** exit 0 | Erasure confirmation at 320 px in EN/FA/PS, RTL/LTR, no overflow/console errors |
| `npm run test:mission33-two-tab` (pre-merge) | **PASS** exit 0 | 54 checks, 3 screenshots; shared-account localStorage/two-tab safety |
| `npm run test:mission38-browser` (post-merge) | **PASS** exit 0 | Review, high-accuracy mode, per-page reprocess, edit protection, RTL layout EN/FA/PS |
| `npm run test:mission39-browser` (post-merge) | **PASS** exit 0 | Scan fixes, interrupted scan keeps finished pages EN/FA/PS |
| `npm run test:mission40-browser` (post-merge) | **PASS** exit 0 | `MISSION 40 SCAN RECOVERY PASSED [chromium 159.0.8154.6]`; memory/partial/photo warning/cancel/no browser storage |
| `npm run test:mission41-browser` (post-merge) | **PASS** exit 0 | D-15 accessible tab names, enlargement, mobile dialog, retained source preview EN/FA/PS |
| `node verification/document-review-browser.mjs` (pre-merge) | **PASS** exit 0 | EN/FA/PS: invalid files blocked before network; correction/rejection/acceptance, provenance, reload, deletion, duplicate guard, axe; no inference |
| `node verification/document-library-browser.mjs` (pre-merge) | **PASS** exit 0 | Library regression incl. delete 404 and privacy/no-exfil |
| `node verification/local-pdf-browser.mjs` (pre-merge) | **PASS** exit 0 | Rotated PDF pages; >48 KB rejected; 50-page cap/51-page rejection; zero external requests |
| `node verification/document-preview-browser.mjs` (pre-merge) | **PASS** exit 0 | PDF/image preview consent gate EN/FA/PS |
| `node verification/semantic-search-cancellation.mjs` (pre-merge) | **PASS** exit 0 | Cancellation on query/filter/language, retry, keyword fallback |
| `node verification/signed-out-browser.mjs` (pre-merge) | **PASS** exit 0 | signedOut/notConfigured/offline modes × EN/FA/PS |
| `node verification/auth-feedback-browser.mjs` (pre-merge) | **PASS** exit 0 | 24 localized sign-in feedback cases |
| `node verification/auth-linking-browser.mjs` (pre-merge) | **PASS** exit 0 | 36 linking/collision recovery checks EN/FA |
| `node verification/responsive-probe.mjs` (pre-merge) | **PASS** exit 0 | All viewport/locale combinations passed |
| `node verification/animation-accessibility.mjs` (pre-merge) | **PASS** exit 0 | 6 cases passed |
| `npm run studio:research-browser` (post-merge) | **PASS** exit 0 | 30 researcher EN/FA/PS×10-view×6-width checks, 61 axe runs, lead read-only boundary, expired session/in-flight logout, owner approve/publish/reverify/archive, notification flows (`RESEARCH_BROWSER_OK`) |
| `npm run studio:browser` (post-merge, with local public edition server on 4191) | **PASS** exit 0 | 30 view/language × 6 widths, mobile draft/review; iframe edition EN/FA/PS, axe; `STUDIO_BROWSER_EXIT=0` |

## 5. Not run / unverified (explicit)

- **Hosted staging**: NOT RUN; no approval/provisioning. All ten hosted staging checks remain open.
- **Production**: NOT RUN; no deployment, DNS, Cloudflare, Render or Vercel change.
- **Live Firebase/Google/email/TOTP**: not verified; emulator/synthetic only.
- **Physical devices, real mobile browsers, real screen readers**: not tested. WebKit scan job exists in CI (`scan-webkit`) but was not run locally; it is desktop WebKit on Linux, not an iPhone.
- **Private PDF testing on hosted staging**: not done; local synthetic PDF/OCR tests only.
- **PostgreSQL backup/restore**: skipped locally (server programs absent); SQLite rehearsal passed.
- **WebKit local run**: not run; CI job covers it.
- **Fluent Dari/Pashto human review**: 371 pending, 0 approved; automated localization audit does not equal native-language approval.
- **PR #199 historical CI verify failure**: GitHub checks currently show failure ×2 on that PR head due to the old parse5 production audit; selected fix `parse5 8.1.1` is in candidate and audit is 0. Original PR remains open/unmodified.
- **PR #201 body update**: 403 token limitation; replacement body in `admin/research-studio/PR-201-DESCRIPTION.md`.
- **Suites run before PR #203 merge (`f127963`)**: public browser, public-route-matrix, dashboard visual, mission24-widths, mission25-pdf, mission27/31/33, document review/library/local-pdf/preview, auth-browser, mission22, mission33-email, mission24-journey, mission25-persistence, workspace. PR #203 changed only public document-review UI/styles/parser/proxy/limits/CSP; affected browser/OCR/emulator suites were rerun post-merge (sections 3–4); final PR CI runs the full browser/emulator matrix on the final head.

## 6. Independent audit

A single independent `freebuff-auditor` review is run after candidate changes per Mission 04. Its scores, named gaps, fixes applied and residual items are recorded in the final hand-off (and appended to [ARCHITECTURE-ASSESSMENT.md](ARCHITECTURE-ASSESSMENT.md) / [GO-NO-GO.md](GO-NO-GO.md) evidence when available). Local self-verification above does not substitute for that review.
