# Mission 05 — Explicit GO / NO-GO decisions

Date: 2026-12-26 (UTC). Candidate branch `work/mission04-integration-candidate` (draft PR #204, base `main` `c0b52e9`). Mission 05 code commits `2f030c5`, `118b9ed`, `cde2d76`, `8c3b3a8`, plus this docs commit. Decisions are separated by evidence level. **No merge into `main`, production deployment, public release, hosted staging provisioning/activation, DNS/Cloudflare/production Firebase change, paid infrastructure, real collaborator account, dual-control relaxation or closure/modification of original PRs is authorized.**

## Local integration candidate (draft PR review + controlled owner acceptance) — **GO**

**Scope:** draft PR review, independent validation and controlled owner acceptance testing on a developer machine only.

**Basis (executed in Mission 05):**
- Full local suite passes: `npm test` → **1,455 tests, 1,450 pass, 0 fail, 5 pre-existing skipped**; research freshness 13 shipped rows, 0 overdue.
- Evaluation 60/60 (`OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`); production build and Studio build pass; localization audit passes (371 worksheet rows, 0 placeholder drift, 0 Latin-digit Pashto; 0 approved).
- `npm audit` and `npm audit --omit=dev` both exit 0: 0 vulnerabilities across 852 dependencies (246 prod, 474 dev, 147 optional).
- Multilingual OCR fix verified: targeted unit 27/27 (incl. 3 new fallback tests); independent browser script 30 checks pass across Dari/Pashto defaults, saved photo privacy/retained original preview, scanned PDF fallback, local-script OCR, first-party-only and explicit English; `npm run test:ocr` passed; pre/post probe confirms English text now extracts under both defaults.
- PR #203 OCR regression closure verified: `npm run test:mission41-browser` passed (saved single-photo source preview, tabs, enlargement/mobile dialog EN/FA/PS).
- Localization workflow 4/4 tests + `export --check` pass; 451 pending rows (371 canonical + 80 supplementary), 0 approved; validator rejects machine/blank approvals.
- PostgreSQL 16.16 isolated rehearsal `REHEARSAL PASSED` (schema/self-test, backup/restore, deletion replay, privileges intact, SQLite 1,500-account backup/restore/rollback compatibility). Closes M04-B06 locally.
- Research architecture boundary test widened and passing; 51/51 targeted tests; `studio:research-browser` 30 view/width checks + 61 axe runs (`RESEARCH_BROWSER_OK`); architecture/staging/worksheet docs corrected.
- Emulator/browser security/accessibility reruns: Studio auth emulator pass; Firestore 252 checks; Storage 10 checks; generic emulator 58 checks; Auth browser 102 checks/24 axe scans/39 screenshots; Mission 34 public-beta 88 checks/30 axe scans/0 violations; capacity probe pass; Mission 38 unit 18/18; affected public/document browser suites as recorded in [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md).
- Hosted staging check fails closed as required (`Staging configuration rejected: Staging not approved`).

**Conditions:** required GitHub Actions checks and clean-tree `npm run release:check` must be green on the final pushed PR #204 head; owner accepts the documented residual limitations (probabilistic Pashto OCR, no real-device/screen-reader evidence, pending human localization, no hosted/live verification, residual architecture debt, dual control/single-owner decisions). This GO does **not** extend to hosted staging, production or public release.

## Emulator verification — **GO (emulator evidence only)**

**Basis:** local Firebase emulators (`demo-bursyar`) with synthetic accounts/projects: Auth emulator Studio lifecycle pass; Firestore rules 252 checks; Storage rules 10 checks; generic emulator 58 checks; Auth browser 102 checks/24 axe; public-beta 88 checks/30 axe; capacity probe pass. `liveFirebaseVerified:false` in emulator reports.

**Limits:** not live Firebase, not real Google/email/TOTP, not hosted network/storage; 5 unit skips remain (pre-existing environment-gated skips); PostgreSQL rehearsal is local disposable, not hosted.

## Hosted staging — **NO-GO**

**Basis:**
- Owner approval absent; manifest `admin/staging.approval.json` has `approved:false`, `allowedEmails:[]`, empty `ownerApprovalRef`; `studio:staging:check` exits 1.
- No Firebase project, host/VPS, Cloudflare Tunnel/Access, credentials, storage or backup path provisioned; no DNS/Cloudflare/Firebase/Render/Vercel change.
- All ten hosted staging acceptance checks are **NOT RUN**.
- Test identities are proposed only (`test-*@example.invalid`), not created.

**To move to GO:** owner written approval of exact project `bursyar-studio-staging-m04` (or reviewed variant), exact origin `https://studio-staging.borsiyeh.com` (or owner-selected exact owner-domain host), hosting option/cost within USD 10/month, named test identities + `ownerApprovalRef`; reviewed commit `approved:true`; provisioning of isolated host/project/credentials; execute and record all ten checks in [HOSTED-ACCEPTANCE-PLAN.md](HOSTED-ACCEPTANCE-PLAN.md) with no failures and no production/real data. Any failure keeps NO-GO.

## Production / public release — **NO-GO (prohibited)**

**Basis:**
- Public release explicitly prohibited by Mission 05; deployment and merge to `main` not authorized.
- Hosted staging not verified; live Firebase/Google/email/TOTP not tested; hosted private document/storage test not run.
- Fluent Dari/Pashto review incomplete: **451 pending rows, 0 approved** (371 canonical + 80 supplementary); 80 policy rows (legal, public-beta, rate-limit, research-status) need owner approval references.
- Physical-device and real screen-reader verification not run; automated Chromium/axe evidence does not replace it.
- Hosted PostgreSQL backup/restore/retention/encryption and rollback drill not done; trusted client-address topology (D-13) off/unmeasured; hosted load test not run; monitoring/alert owner not named.
- External immutable audit export/hash chain/signing and independent audit review not implemented; single-owner administration not approved; dual control remains; real accounts disabled.
- Mission 34/41 owner questions (data export/deletion at beta close, account deletion semantics, backup retention, first-week load, cleanup of review UIDs/synthetic accounts/temporary domain) open.
- Legal/public-beta policy approval closed by default; public beta stays closed.

**To move to GO (separate future mission/approval):** resolve or formally accept all items in [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md), pass hosted staging checks, complete owner decisions in [OWNER-DECISIONS.md](OWNER-DECISIONS.md), complete human localization and real-device/screen-reader verification or documented risk acceptance, rehearse hosted backup/rollback, and obtain explicit written production release approval on the exact release commit.

## Bottom line

| Environment | Decision |
| --- | --- |
| Local integration candidate (draft PR / owner acceptance) | **GO** — conditional on final-head PR CI + clean-tree `release:check` green and owner acceptance of documented limits |
| Emulator | **GO** — emulator evidence only |
| Hosted staging | **NO-GO** — approval/provisioning absent; all ten checks NOT RUN |
| Production / public release | **NO-GO** — prohibited and blocked |

The candidate is a verified local/emulator package for controlled draft review and owner acceptance, not an authorization to merge to `main`, activate hosted staging, deploy to production or release publicly.
