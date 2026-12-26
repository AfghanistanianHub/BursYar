# Mission 06 — Protected Staging Deployment & Hosted Acceptance Testing

Status date: 2026-12-26 (UTC). Starting head: draft PR #204 (`work/mission04-integration-candidate` → `main`), commit `994d6d282a3683c91ce7f85db93d57d01188ce13`. Mission 06 code commit: `116d3a928049501a0f2bf45fc234768761da379f` (fail-closed WebAuthn gate for future real privileged staging identities). Final head: the head commit of PR #204 containing this package; see the live PR body for the exact SHA.

PR #204 remains a **draft** and was not merged. `main` was not changed. No production deployment, public release, hosted staging provisioning, DNS/Cloudflare change, real account creation, dual-control relaxation or real data use was performed.

## Outcome summary

| Area | Outcome |
| --- | --- |
| Phase 1 — final candidate validation | **Executed locally at the starting head and after the Mission 06 code commit.** Full suite, evaluation, builds, security audits, localization checks, OCR regressions, Studio RTL/axe suites, Auth/Firestore/Storage emulator suites, public-beta browser, capacity probe and SQLite/PostgreSQL rehearsal passed. Starting-head CI was green for all GitHub Actions jobs. No material regression found. |
| Phase 2 — protected staging provisioning | **Stopped before provisioning.** No Firebase/Google Cloud authorization, Cloudflare authorization or staging host is available in this environment. Owner authorization for the exact project, origin and USD 10/month ceiling is recorded, but credentials are needed as instructed by the mission. The manifest stays `approved: false` and `npm run studio:staging:check` exits 1. |
| DNS check | Public DNS shows `borsiyeh.com` on Cloudflare nameservers and **no existing record** for `studio-staging.borsiyeh.com` (NXDOMAIN for A/AAAA/CNAME/TXT/NS/SOA/MX/CAA). No DNS/Cloudflare change was made. |
| Coordination — live PR #203 | PR #204 verifies the integrated PR #203 snapshot `4e03bf3`. Live PR #203 (draft) has since advanced to `3b34a6ab`, 18 commits ahead, adding Mission 42 OCR-language work (`src/ocr-language.js`, `src/document-extraction.js` overlap) and an 11-row registry increase (**382 pending / 0 approved** on that branch). It is **not in PR #204** and was not verified here. No source PR was modified. Recorded as M06-B14; owner reconciliation is required before merge or staging. |
| Phase 3 — hosted checks | **All hosted checks 1–15 are NOT RUN** (the ten documented Mission 05 checks plus five added Mission 06 checks: Google sign-in/verified email, audit export/integrity, rate-limit/D-13, hosted load, hosted accessibility/private-document/TOTP/email). They require the staging project, host, tunnel/Access, credentials and identities that are not provisioned. Local/emulator supporting checks are recorded separately and never presented as hosted results. |
| WebAuthn preparation | **Added a checked, fail-closed server guard.** Non-synthetic `super`/`lead` staging identities are refused until a reviewed WebAuthn verifier exists. Synthetic test identities keep TOTP. Real accounts and dual control are unchanged. |
| Phase 4 — localization and accessibility | **451 rows remain PENDING, 0 approved.** 80 policy rows need owner references. Reviewer packets and workflow remain ready. OCR regressions pass. Admin Studio and Research Studio automated RTL/LTR and axe suites pass locally. Physical devices and real screen readers were not run. |
| Phase 5 — deliverables | This package, including the independent audit report ([INDEPENDENT-AUDIT-REPORT.md](INDEPENDENT-AUDIT-REPORT.md)). |

## GO / NO-GO

| Environment | Decision |
| --- | --- |
| Local integration candidate (draft PR only) | **GO** — conditional on final-head CI and clean-tree `release:check` being green and owner acceptance of documented limits |
| Emulator | **GO** — emulator evidence only |
| Hosted staging | **NO-GO** — not provisioned; credentials/accounts/host needed; all hosted checks 1–15 NOT RUN; PR #203 live divergence (M06-B14) must be resolved before staging/merge |
| Production / public release | **NO-GO** — explicitly prohibited and blocked |

See [GO-NO-GO.md](GO-NO-GO.md) for details.

## Deliverables by Phase 5 item

| Phase 5 deliverable | File |
| --- | --- |
| 1. Exact final commit and CI evidence | [FINAL-CANDIDATE-VALIDATION.md](FINAL-CANDIDATE-VALIDATION.md) · live PR body |
| 2. Protected staging URL and access instructions | [INFRASTRUCTURE-PLAN.md](INFRASTRUCTURE-PLAN.md) · [HOSTED-ACCEPTANCE-RESULTS.md](HOSTED-ACCEPTANCE-RESULTS.md) — URL inactive; access plan only |
| 3. Infrastructure and monthly cost inventory | [INFRASTRUCTURE-PLAN.md](INFRASTRUCTURE-PLAN.md) |
| 4. Hosted acceptance-test results | [HOSTED-ACCEPTANCE-RESULTS.md](HOSTED-ACCEPTANCE-RESULTS.md) |
| 5. Security and privacy assessment | [SECURITY-PRIVACY-ASSESSMENT.md](SECURITY-PRIVACY-ASSESSMENT.md) · [WEBAUTHN-PREPARATION.md](WEBAUTHN-PREPARATION.md) |
| 6. Backup, recovery and rollback evidence | [BACKUP-RECOVERY-EVIDENCE.md](BACKUP-RECOVERY-EVIDENCE.md) |
| 7. Consolidated blocker register | [BLOCKER-REGISTER.md](BLOCKER-REGISTER.md) |
| 8. Updated owner acceptance checklist | [OWNER-ACCEPTANCE-CHECKLIST.md](OWNER-ACCEPTANCE-CHECKLIST.md) |
| 9. Independent audit report | [INDEPENDENT-AUDIT-REPORT.md](INDEPENDENT-AUDIT-REPORT.md) |
| 10. Explicit GO/NO-GO decisions | [GO-NO-GO.md](GO-NO-GO.md) |
| Owner credentials and approvals needed | [CREDENTIALS-AND-APPROVALS-REQUEST.md](CREDENTIALS-AND-APPROVALS-REQUEST.md) |
| Localization and accessibility verification | [LOCALIZATION-AND-ACCESSIBILITY.md](LOCALIZATION-AND-ACCESSIBILITY.md) |
| PR description snapshot | [PR-DESCRIPTION.md](PR-DESCRIPTION.md) — live PR #204 body is authoritative |

## Owner authorizations recorded in Mission 06

- Staging creation/deployment is authorized only for isolated, invitation-only access with project `bursyar-studio-staging-m04`, origin `https://studio-staging.borsiyeh.com`, maximum recurring cost USD 10/month, synthetic test identities and documents only, separate authentication/database/storage/credentials/backups, and no production secrets or data.
- DNS and Cloudflare changes are authorized only for the exact staging subdomain after confirming no existing records or production routing will be affected.
- PR #203 inclusion is approved for the snapshot integrated in PR #204 (`4e03bf3`). Live PR #203 has advanced to `3b34a6ab` with Mission 42 changes not included or verified; owner reconciliation is required before merge/staging (M06-B14). PR #204 must remain a draft. Public release remains prohibited.
- Provisioning stops for additional owner approval if the cost ceiling cannot be met, credentials are needed, or production resources would be affected. Credentials are needed, so provisioning stopped before any resource creation.

## Mandatory restrictions confirmed

No merge into `main`; no production deployment; no public release; no original source PR modification; no real student or researcher accounts; no dual-control removal; no machine approval of translations; no real student documents or personal data; no unexecuted test reported as passed; staging is not published publicly.
