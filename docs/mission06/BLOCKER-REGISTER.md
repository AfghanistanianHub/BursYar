# Mission 06 — Consolidated blocker register

Status date: 2026-12-26 (UTC). Starting head `994d6d282a3683c91ce7f85db93d57d01188ce13`; Mission 06 code commit `116d3a928049501a0f2bf45fc234768761da379f`; docs/final head is the PR #204 branch head. No blocker below was hidden or waived. No unexecuted test is reported as passed.

## A. Mission 06 blockers (hosted staging NO-GO)

| ID | Blocker / gate | Status | Evidence / exit condition | Owner |
| --- | --- | --- | --- | --- |
| M06-B01 | No Firebase/Google Cloud authorization, Cloudflare authorization or staging host/VPS for provisioning | **OPEN — blocks provisioning** | `firebase-tools login:list` → no authorized accounts; no `gcloud`; no Cloudflare/tunnel; workspace ephemeral; no billing. Exit: owner supplies provider authority/host or operates provisioning per [CREDENTIALS-AND-APPROVALS-REQUEST.md](CREDENTIALS-AND-APPROVALS-REQUEST.md) | Owner/operator |
| M06-B02 | Staging manifest unapproved (`approved:false`, `allowedEmails:[]`, `ownerApprovalRef:""`) | **OPEN — fail-closed** | `npm run studio:staging:check` exits 1 `Staging not approved`. Exit: only after project, credentials, host, exact allowlist and owner reference exist; reviewed commit sets `approved:true` | Owner/operator |
| M06-B03 | Exact staging test identities, verified-email method and `ownerApprovalRef` not confirmed; `test-*@*.invalid` addresses are non-deliverable | **OPEN — owner decision** | Mission 06 instruction approved synthetic identities generally but did not name `allowedEmails`/ref or how live email verification is satisfied. Exit: owner confirms identities + Admin-SDK verified-synthetic runbook or approved owner-domain test aliases | Owner |
| M06-B04 | Google sign-in hosted check cannot use `.invalid` synthetic identities | **OPEN — owner decision** | Validator accepts only `test-*@*.invalid|*.test`; Google accounts need real addresses. Exit: approve dedicated test Google accounts + reviewed allowlist change, or mark Google sign-in NOT RUN for this scope | Owner |
| M06-B05 | Firebase TOTP MFA requires Identity Platform upgrade; billing/plan and USD 10 ceiling unverified | **OPEN — Console confirmation** | TOTP MFA is an Identity Platform feature (paid service with daily no-billing limits); exact plan/tier/quote not checked. Exit: confirm plan and set budget alert ≤ USD 10/month before enabling billing; request approval if quote exceeds ceiling | Owner |
| M06-B06 | Hosted acceptance checks 1–15 (all ten Mission 05 checks + Google sign-in, audit export, D-13/rate-limit, hosted load, hosted accessibility/private-document/TOTP/email checks) | **NOT RUN — NO-GO** | No staging environment exists. Local/emulator evidence only. Exit: provision and pass all hosted checks on exact candidate SHA with recorded evidence | Owner/operator |
| M06-B07 | Hosted backup/restore/rollback drill and audit-history preservation | **NOT RUN** | Local SQLite 1,500-account + PostgreSQL 16.16 rehearsal passed; no staging host. Exit: hosted drill with commands/exit codes | Owner/operator |
| M06-B08 | External immutable audit export/hash-chain/signing and independent audit reviewer | **OPEN — not implemented** | Local append-only SQLite triggers tested; no WORM/object-lock export, hash chain, signing or reviewer. Required before real accounts/single-owner; blocks hosted audit-export check | Owner |
| M06-B09 | WebAuthn verifier/identity provider not implemented for real privileged administrators | **OPEN — guard only** | New fail-closed guard refuses non-synthetic `super`/`lead` staging identities; synthetic test identities keep TOTP; no verifier/credential registry/IdP/recovery. Real accounts disabled. Exit: reviewed WebAuthn/IdP design, implementation, tests and owner approval | Owner/operator |
| M06-B10 | Rate limiting / trusted client-address topology / D-13 measurement and hosted load test | **NOT RUN** | `BURSYAR_CLIENT_ADDRESS_MODE=off`; local capacity probe passes; hosted proxy measurement not run. Studio behind tunnel needs socket-peer rate-limit review | Owner/operator |
| M06-B11 | Real student/researcher accounts and single-owner administration | **DISABLED / DUAL CONTROL KEPT** | `admin/accounts.js` dual control emulator-only; no real accounts; single-owner not approved | Owner |
| M06-B12 | Final-head CI and clean-tree `release:check` on Mission 06 head | **GATE** | `release:check` passed at `994d6d2`; final-head `release:check` and CI must be observed after push and recorded in the live PR body/hand-off; any failed required check blocks local GO acceptance | Operator/auditor |
| M06-B13 | PR #204 remains draft; Mission 43 coordination | **OPEN — recheck before merge** | PR #204 draft open, base `main`; no Mission 43 branch/PR found at start or hand-off recheck; original PRs untouched. Recheck remote before any future merge | Owner/operator |
| M06-B14 | **Live PR #203 advanced 18 commits past the integrated snapshot** | **OPEN — blocks merge/staging until owner decision** | PR #204 integrates PR #203 at `4e03bf3`; live PR #203 head `3b34a6ab` (Mission 42) adds `src/ocr-language.js`, changes `src/document-extraction.js` (overlap with PR #204 OCR fallback), changes localization audit script and raises canonical registry to 382 pending/0 approved (vs 371 in PR #204). Live head is not in PR #204 and was not verified here. Exit: owner decides (a) keep verified PR #204 snapshot and treat Mission 42 as a separate future integration, or (b) authorize a Mission 42-integrated descendant and rerun affected Phase 1 validation (OCR, localization workflow/audit, Studio/OCR browser, full suite, evaluation, audits, release check, CI on new head) before merge/staging. No source PR modified | Owner/operator |

## B. Inherited open blockers (from Mission 05)

| ID | Blocker / gate | Status | Exit condition |
| --- | --- | --- | --- |
| M04-B02 / M05-B05 | Live Firebase/Google/email/TOTP, hosted private document/storage | **OPEN — NOT RUN** | Hosted staging pass |
| M04-B03 / M26-B03 | Fluent Dari/Pashto human review incomplete (451 pending, 0 approved; 80 policy rows need owner refs) | **OPEN** | Human review or formal owner risk acceptance; for production, complete review |
| M04-B04 / M26-B04 | Physical-device and real screen-reader verification | **OPEN — NOT RUN** | Device/AT pass or formal risk acceptance (local only) |
| M04-B07 | Trusted client-address topology / D-13; hosted load | **OPEN — NOT RUN** | Hosted measurement and owner decision; remains `off` |
| M04-B08 | External immutable audit export / independent audit review | **OPEN — NOT RUN** | Implemented sink/process; required before real accounts/single-owner |
| M04-B09 | Single-owner alternative / real accounts | **OPEN — keep dual control** | Separate reviewed implementation and owner approval |
| M04-B13 | Mission 34/41 owner questions (export/deletion at beta close, account deletion semantics, backup retention, first-week load, monitoring/alert owner, three coverage rows) | **OPEN** | Owner answers |
| M05-B06 | Hosted PostgreSQL/managed database drill | **NOT RUN for hosted** | Operator drill; local PG 16.16 rehearsal passed |
| M05-B07 | Residual architecture debt (`research.js` 934 lines, shared mutable view ctx, single origin per process) | **DOCUMENTED — non-blocking** | Future work only if owner values it |
| Release gates | Legal/public-beta policy approval closed by default; cleanup of review UIDs/synthetic accounts/temporary domain; independent launch verification and written production approval | **OPEN / PROHIBITED** | Separate approved change; public release remains prohibited |

## C. Resolved / verified in Mission 06

| Item | Status | Evidence |
| --- | --- | --- |
| Localization proposal-language fix | **VERIFIED (PR #204 snapshot)** | `994d6d2` code; 5/5 focused tests; independent fixture check for canonical/supplement Dari and Pashto; `export --check` exit 0; 451 pending/0 approved (PR #204 snapshot; live PR #203 has separate 382-row registry, M06-B14) |
| Mission 06 WebAuthn fail-closed guard | **ADDED / PASS** | `116d3a9`; 17/17 targeted tests; full suite 1,458 tests/1,453 pass; Auth emulator pass |
| Local SQLite/PostgreSQL backup/restore/rollback rehearsal | **PASS** | `test:mission34-storage` exit 0, `REHEARSAL PASSED`; dump 77 ms/restore 75 ms |
| Full local suite, evaluation, builds, npm audits, localization audit | **PASS** | `npm test` 1,458/1,453/0 fail/5 skipped; evaluation 60/60; builds exit 0; npm audit 0; localization audit exit 0 |
| OCR regression and Studio RTL/axe suites | **PASS locally** | OCR 27/27, browser 30 checks, `test:ocr`, Mission 41; Admin Studio and Research Studio browser/axe; Auth browser 102/24 axe; public beta 88/30 axe |
| Starting-head CI (`994d6d2`) | **PASS for GitHub Actions** | 16 GitHub Actions runs + Vercel Preview Comments success; Amplify preview in progress; PR draft |
| DNS conflict check for exact staging subdomain | **DONE (read-only)** | `studio-staging.borsiyeh.com` NXDOMAIN; no change made |

## D. Known observation (not a blocker)

- One combined targeted test run had a timing flake in the existing OCR deadline test (`tests/document-extraction.test.js` “OCR worker arriving after deadline…”); the test passed 24/24 in three isolated runs, 27/27 with the fallback tests, and in both full suite runs. No code was changed for it. Watch for flakiness; do not treat as a product regression.
- Pashto OCR misread of synthetic `لېسانس` as `لبسانس` remains a documented probabilistic limitation; not a release-pass claim.
