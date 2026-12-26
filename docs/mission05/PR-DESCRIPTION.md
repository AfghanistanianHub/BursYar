# Mission 05: Independent final validation and protected staging readiness

> Draft integration PR — **do not merge into `main`, do not deploy to production, do not provision hosted staging without explicit owner approval**. Base `main` `c0b52e9`; branch `work/mission04-integration-candidate`. Public release is prohibited. PR #203 inclusion is approved by the owner subject to independent OCR regression verification, which Mission 05 completed.

## Current candidate

- **Branch:** `work/mission04-integration-candidate` (PR #204, draft) → `main` `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (unchanged)
- **Starting head:** `dc9782845ba9d03aa7367a378966ef000f8e0d59` (Mission 04 audit remediation)
- **Mission 05 code commits:**
  - `2f030c5` — bounded English OCR fallback for English documents processed under Dari/Pashto interfaces; unit tests + independent browser verification script.
  - `118b9ed` — human localization review workflow + deterministic packets for 371 canonical + 80 supplementary = 451 pending rows; validator/tests; registries remain 0 approved.
  - `cde2d76` — stronger Research Studio persistence/architecture boundary test, architecture/staging/worksheet doc corrections, unused view binding removed.
  - `8c3b3a8` — require owner approval reference for `research-status.js` policy copy (all 80 supplementary policy rows); packets/tests regenerated.
- **Docs commit:** this Mission 05 package (`docs/mission05/`). The exact current head is the head commit of PR #204; CI checks run on that SHA.

## Integrated PRs (all original PRs remain open and unmodified)

| PR | Snapshot | Role |
| --- | --- | --- |
| #197 | `ae8b848` | Mission 37 trusted-proxy hardening |
| #198 (incl. #200/#202) | `cfc9098` | Mission 38–40 OCR/document intelligence |
| #199 | `1e91743` | Admin Studio |
| #201 | `e619041` | Research Studio + Mission 03 |
| #203 | `4e03bf3` | Mission 41 closure (security/OCR/accessibility/saved single-photo preview), merged at `e346971`/`fcf456a`; owner-approved inclusion subject to OCR regression verification (verified in Mission 05) |

Mission 34 baseline remains integrated. Mission 43 coordination: no Mission 43 branch/PR was present at start; only minimal `src/document-extraction.js` fallback change, Mission 43-owned docs/scripts untouched; re-check remote before merge.

## Mission 05 changes and evidence

1. **Candidate verification:** full diff review since `dc97828`; targeted and complete local/emulator/browser matrix executed; see [VERIFICATION-RESULTS.md](docs/mission05/VERIFICATION-RESULTS.md) and [CANDIDATE-VERIFICATION.md](docs/mission05/CANDIDATE-VERIFICATION.md).
2. **PR #203 OCR regression closure:** `npm run test:mission41-browser` passed (saved single-photo source preview/tabs/enlargement/mobile dialog EN/FA/PS), `npm run test:ocr` passed, localized saved-photo checks passed.
3. **Multilingual OCR fix + verification:** before fix, English PNG returned empty under `fa` default `fas` and `ps` default `pus`; after fix both extract full English text. Unit tests 27/27 (incl. 3 new); independent browser script 30 unique checks across fa/ps (RTL, text PDF no OCR, scanned PNG fallback with `fas|pus -> eng` first-party requests, saved photo `local_image_ocr`/`not_verified`, privacy upload body 186 bytes with no preview, retained original page, scanned PDF fallback, local-script OCR, first-party-only, zero page errors, explicit `eng` in ps). Pashto OCR remains probabilistic (observed `لېسانس` misread as `لبسانس`); synthetic fixtures only.
4. **Human localization workflow:** 451 rows (371 canonical + 80 Mission 34 supplement) exported as deterministic TSV packets + manifest; validator requires named human reviewer, qualification, ISO timestamp, `I_CONFIRM_FLUENT_HUMAN_REVIEW`, corrections/placeholder integrity and policy-owner ref for 80 policy rows (legal, public-beta, rate-limit, research-status); rejects machine/blank reviewers; never edits registries. 4/4 tests pass; `export --check` passes; **all 451 rows remain PENDING, 0 approved**. Details: [LOCALIZATION-REVIEW-WORKFLOW.md](docs/mission05/LOCALIZATION-REVIEW-WORKFLOW.md).
5. **PostgreSQL rehearsal:** isolated disposable PostgreSQL 16.16 + SQLite rehearsal passed: production/review/quota schema applied, storage self-test passed, dump 73 ms / restore 50 ms, later deletion replayed, privileges intact; SQLite 1,500-account backup/restore/rollback compatibility passed. Closes M04-B06 locally; hosted DB drill still open. Details: [POSTGRES-REHEARSAL.md](docs/mission05/POSTGRES-REHEARSAL.md).
6. **Research Studio architecture review:** no material correctness/security defect requiring restructuring found; widened boundary test covers all research server modules, DDL ownership and append-only audit SQL scope; updated ARCHITECTURE.md/STAGING.md/worksheet; removed unused view-context binding. Residual debt documented (934-line `research.js`, shared mutable view context, single-origin per process). Details: [ARCHITECTURE-REVIEW.md](docs/mission05/ARCHITECTURE-REVIEW.md).
7. **Protected staging readiness:** manifest stays fail-closed (`approved: false`, allowedEmails `[]`, project `bursyar-studio-staging-m04`, origin `https://studio-staging.borsiyeh.com`, owner-domain only, storage/credentials outside repo, test-only identities, USD 10/month ceiling, security/session/CSP controls, rollback runbook). Ten hosted acceptance checks documented and **NOT RUN**; hosted staging remains NO-GO. Details: [STAGING-READINESS.md](docs/mission05/STAGING-READINESS.md), [HOSTED-ACCEPTANCE-PLAN.md](docs/mission05/HOSTED-ACCEPTANCE-PLAN.md).
8. **Single-owner admin review:** dual control stays; real accounts disabled. Emergency recovery, privilege escalation, MFA, audit integrity/revocation assessed; WebAuthn/passkey, 120 s reauth/nonce/cooling-off, external immutable audit export and independent review are not implemented — single-owner not approved. Details: [SINGLE-OWNER-ADMIN-REVIEW.md](docs/mission05/SINGLE-OWNER-ADMIN-REVIEW.md).
9. **Device/screen-reader plans:** automated Chromium/axe results explicitly separated from real devices/AT. No physical device or real screen reader was run; plans for iOS VoiceOver/Android TalkBack/Windows NVDA/macOS VoiceOver plus mobile flows documented. Details: [DEVICE-AND-SCREEN-READER-TEST-PLAN.md](docs/mission05/DEVICE-AND-SCREEN-READER-TEST-PLAN.md).

## Verification snapshot (actual executed results at Mission 05)

| Check | Result |
| --- | --- |
| `npm test` | **PASS** exit 0 — 1,455 tests, 1,450 pass, 0 fail, 5 pre-existing skipped; research freshness 13 rows, 0 overdue |
| `npm run test:evaluation` | **PASS** exit 0 — 60 checks passed (`OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`) |
| `npm run build` / `npm run studio:build` | **PASS** exit 0 |
| `npm run localization:audit` | **PASS** exit 0 — 371 worksheet rows, 0 placeholder drift, 0 Latin-digit Pashto strings; 0 approved |
| `npm audit` / `npm audit --omit=dev` | **PASS** exit 0 — 0 vulnerabilities (852 dependencies: 246 prod, 474 dev, 147 optional) |
| `npm run studio:staging:check` | **FAIL-CLOSED as required** exit 1 — `Staging configuration rejected: Staging not approved` |
| `npm run test:ocr` | **PASS** exit 0 — `OCR REAL-INTEGRATION PASSED` |
| `npm run test:mission41-browser` | **PASS** exit 0 — saved single-photo source preview, tabs, enlargement/mobile dialog EN/FA/PS |
| `npm run studio:research-browser` | **PASS** exit 0 — 30 view/width checks, 61 axe runs, lead/owner/researcher flows (`RESEARCH_BROWSER_OK`) |
| Mission 05 multilingual OCR script | **PASS** exit 0 — 30 checks across fa/ps (script prints live checks + final summary, so log has 60 PASS lines) |
| Emulator: `studio:auth`, `studio:firestore`, `studio:storage`, `test:emulator` | **PASS** — Studio auth emulator lifecycle; Firestore 252 checks; Storage 10 checks; generic emulator 58 checks (all local `demo-bursyar`, `liveFirebaseVerified:false`) |
| `test:auth-browser` | **PASS** exit 0 — 102 checks, 24 axe scans, 39 screenshots, EN/FA/PS phone+desktop |
| `test:mission34-public-beta` | **PASS** exit 0 — 88 checks, 30 axe scans, 0 violations |
| `test:mission34-capacity` | **PASS** exit 0 — 25/100/200 student bursts + one-account 429 limit |
| `test:mission38` | **PASS** exit 0 — 18/18 |
| `npm run test:browser` + affected document/OCR browser suites | **PASS** exit 0 all — public browser 15 cases (wall 423s); Mission 25 PDF regressions; Mission 38 review/high-accuracy/RTL; Mission 39 scan fixes; Mission 40 scan recovery; document preview consent; document library; document review+axe; local PDF; production gate; `test:ocr`; Mission 41 closure. Exact details in [VERIFICATION-RESULTS.md](docs/mission05/VERIFICATION-RESULTS.md) |
| Hosted staging ten checks | **NOT RUN** |
| Physical devices / real screen readers | **NOT RUN** |
| Live Firebase/Google/email/TOTP | **NOT RUN** |

## GO / NO-GO summary

- **Local integration candidate (draft PR review/controlled owner acceptance): GO**, conditional on final PR #204 required CI and clean-tree `release:check` being green on the final pushed head, and owner acceptance of documented residual limits.
- **Emulator evidence: GO (emulator only; no live Firebase claim).**
- **Hosted staging: NO-GO** — owner approval/provisioning absent; all ten hosted checks NOT RUN.
- **Production / public release: NO-GO** — explicitly prohibited; live/hosted checks, human localization (451 pending/0 approved), real-device/screen-reader evidence, hosted DB backup/retention, single-owner/audit export decisions and launch approval remain open.

Exact owner decisions and blockers: [OWNER-DECISIONS.md](docs/mission05/OWNER-DECISIONS.md), [RELEASE-BLOCKERS.md](docs/mission05/RELEASE-BLOCKERS.md), [GO-NO-GO.md](docs/mission05/GO-NO-GO.md).

## Mandatory restrictions confirmed

No merge into `main`; no deploy to production; no public release; no hosted staging provisioning/activation without explicit owner approval; no DNS/Cloudflare/production Firebase changes; no real student/researcher accounts; no removal of dual-control security; no real student documents/personal information; no modification of original source PRs; no claim of tests not actually executed.
