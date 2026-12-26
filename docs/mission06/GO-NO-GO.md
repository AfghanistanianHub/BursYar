# Mission 06 — Explicit GO / NO-GO decisions

Date: 2026-12-26 (UTC). Branch `work/mission04-integration-candidate`, draft PR #204 (base `main` `c0b52e9`). Starting head `994d6d282a3683c91ce7f85db93d57d01188ce13`; Mission 06 code commit `116d3a928049501a0f2bf45fc234768761da379f`; final head = head commit of PR #204 containing this package (exact SHA in live PR body). **No merge into `main`, production deployment, public release, hosted staging activation, DNS/Cloudflare/production change, real account creation, dual-control relaxation or original PR modification is authorized.**

## Local integration candidate (draft PR review + controlled owner acceptance) — **GO**

**Scope:** draft PR review, independent validation and controlled owner acceptance testing on a developer machine only.

**Basis (executed in Mission 06):**
- `npm test` after WebAuthn commit: **1,458 tests, 1,453 pass, 0 fail, 5 pre-existing skipped**, exit 0; research freshness 13 shipped rows, 0 overdue.
- Evaluation **60/60**; production and Studio builds pass; `npm audit` and `npm audit --omit=dev` **0 vulnerabilities** (852 dependencies); localization audit passes.
- Localization workflow: **5/5** focused tests, `export --check` exit 0, **451 pending / 0 approved**; proposal-language fix independently verified for Dari/Pashto on canonical and supplement rows.
- OCR: unit **27/27**, Mission 38 **18/18**, multilingual browser script **30 checks**, `test:ocr` pass, Mission 41 browser pass; saved-photo privacy and English fallback under Dari/Pashto defaults verified with synthetic fixtures.
- Studios accessibility/RTL: Admin Studio browser **3 languages × 10 kinds × 6 widths** + axe + mobile draft/review pass; Research Studio browser **30 view/language × 6-width checks, 61 axe runs** pass; Auth browser **102 checks/24 axe scans/39 screenshots**; public-beta browser **88 checks/30 axe scans, 0 violations**.
- Emulator: Studio auth lifecycle pass; Firestore **252 checks**; Storage **10 checks**; generic emulator **58 checks** (`liveFirebaseVerified:false`).
- Local capacity probe pass; SQLite/PostgreSQL 16.16 rehearsal `REHEARSAL PASSED` (dump 77 ms / restore 75 ms).
- Starting-head CI at `994d6d2`: 16 GitHub Actions jobs + Vercel Preview Comments success; Amplify preview in progress; PR draft.
- WebAuthn fail-closed guard added and covered: **17/17** targeted tests; real privileged staging identities denied; synthetic test identities keep TOTP; dual control unchanged.

**Scope caveat:** this validation covers the PR #204 snapshot of PR #203 at `4e03bf3`. Live PR #203 (`3b34a6ab`, 18 commits ahead) adds Mission 42 OCR-language changes and an 11-row registry increase (382 pending) that are not in PR #204. Owner decision and any required revalidation under M06-B14 are required before merge or staging.

**Conditions:** final Mission 06 head must have green required CI and clean-tree `npm run release:check`; owner accepts documented residual limits (probabilistic Pashto OCR, no real-device/screen-reader evidence, pending human localization, no hosted/live verification, no external immutable audit export, dual-control/single-owner decisions) and resolves M06-B14 before merge/staging. This GO does not extend to hosted staging, production or public release.

## Emulator verification — **GO (emulator evidence only)**

**Basis:** local Firebase emulators (`demo-bursyar`) with synthetic accounts/projects: Studio auth lifecycle, Firestore 252, Storage 10, generic emulator 58, Auth browser 102 checks/24 axe scans, public-beta 88 checks/30 axe scans, capacity probe pass. `liveFirebaseVerified:false` in reports.

**Limits:** not live Firebase, not real Google/email/TOTP, not hosted network/storage; 5 pre-existing unit skips; PostgreSQL/SQLite rehearsal local disposable.

## Hosted staging — **NO-GO (not provisioned; checks NOT RUN)**

**Basis:**
- Owner authorized exact project `bursyar-studio-staging-m04`, origin `https://studio-staging.borsiyeh.com`, USD 10/month ceiling, invitation-only access, synthetic-only data and isolated resources, conditional on DNS/no production impact.
- **Provisioning stopped at the credentials gate:** no Firebase/Google Cloud authorization (`login:list` no accounts), no Cloudflare credentials/tunnel/Access, no staging host/VPS, no filled credentials/web API key. Credentials are needed, which triggers the mission's stop and request-approval rule.
- Manifest `admin/staging.approval.json` remains `approved:false`, `allowedEmails:[]`, `ownerApprovalRef:""`; `npm run studio:staging:check` exits 1 `Staging configuration rejected: Staging not approved`.
- Public DNS confirms `studio-staging.borsiyeh.com` is NXDOMAIN (no existing record; no conflict) and `borsiyeh.com` uses Cloudflare nameservers; the staging origin does not resolve. No DNS/Cloudflare change was made.
- **All hosted checks 1–15 are NOT RUN** (the ten documented Mission 05 checks plus Google sign-in/verified email, hosted audit export/integrity, rate-limit/D-13, hosted load, hosted accessibility/private-document/TOTP/email).
- **Live PR #203 / Mission 42 divergence (M06-B14) is unresolved:** staging must not be built from an unapproved candidate; owner must decide whether PR #204 snapshot or a Mission 42-integrated, revalidated descendant is deployed.
- Proposed synthetic test identities are not created; `.invalid` emails cannot receive live verification emails and cannot be Google accounts. Owner decisions needed for verified-email runbook and Google sign-in scope.
- Firebase TOTP requires Identity Platform (paid service); exact plan/tier and USD 10 ceiling confirmation are not verified.
- Real privileged admins are blocked by the fail-closed WebAuthn guard; actual WebAuthn verifier/IdP is not implemented. Real accounts remain disabled.

**To move to GO:** owner resolves the PR #203 live divergence / candidate SHA (M06-B14), supplies provider authority/host/billing confirmation and exact identities (`allowedEmails`, `ownerApprovalRef`), resolves verified-email/Google sign-in decisions, provisions the separate project/host/tunnel/credentials/backups, approves the manifest only after resources exist, executes and records all hosted checks 1–15 on the exact commit with no failures and no production/real data. Any failure or missing evidence keeps NO-GO.

## Production / public release — **NO-GO (prohibited)**

**Basis:**
- Public release and production deployment explicitly prohibited; no merge to `main`.
- Hosted staging not provisioned or verified; live Firebase/Google/email/TOTP, hosted private storage/document tests and hosted backup/rollback NOT RUN.
- Fluent Dari/Pashto human review incomplete: **451 pending rows, 0 approved**; 80 policy rows need owner approval references; public beta/legal policy closed.
- Physical-device and real screen-reader verification NOT RUN (automated Chromium/axe does not replace it).
- External immutable audit export, hash chain/signing, independent audit review, single-owner approval and real-account enablement are not implemented/approved; dual control stays.
- WebAuthn verifier for future real privileged administrators is not implemented (fail-closed guard only).
- Trusted client-address topology / D-13 measurement and hosted load test NOT RUN (`BURSYAR_CLIENT_ADDRESS_MODE=off`); rate-limit behavior behind tunnel unmeasured; monitoring/alert owner not named.
- Mission 34/41 owner questions, cleanup of review UIDs/synthetic accounts/temporary domain and independent launch approval remain open.

**To move to GO:** separate future mission and written production approval after all blockers in [BLOCKER-REGISTER.md](BLOCKER-REGISTER.md) are resolved or explicitly accepted, hosted staging passes, human localization and real-device/screen-reader evidence are completed or accepted, hosted backup/rollback is rehearsed, and exact release SHA/window is approved.

## Bottom line

| Environment | Decision |
| --- | --- |
| Local integration candidate (draft PR / owner acceptance) | **GO for the verified PR #204 snapshot** — conditional on final-head CI + clean-tree `release:check`, owner acceptance of documented limits, and M06-B14 resolution before merge/staging |
| Emulator | **GO** — emulator evidence only |
| Hosted staging | **NO-GO** — not provisioned; credentials/accounts/host needed; all hosted checks NOT RUN |
| Production / public release | **NO-GO** — prohibited and blocked |

The local candidate is verified for controlled draft review, not for hosted staging activation, merge to `main`, production deployment or public release.
