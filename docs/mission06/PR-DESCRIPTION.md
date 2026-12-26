# Mission 06: Protected staging deployment & hosted acceptance (draft — do not merge)

> Draft PR — **do not merge into `main`, do not deploy to production, do not publish staging publicly**. Public release is prohibited. PR #203 inclusion was approved for the snapshot integrated in PR #204 (`4e03bf3`); live PR #203 has since advanced to `3b34a6ab` (Mission 42) with 18 commits not in PR #204 — owner reconciliation is required before merge/staging (M06-B14). PR #204 must remain a draft. Base `main` `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (unchanged); branch `work/mission04-integration-candidate`.

## Current candidate

- **Starting head:** `994d6d282a3683c91ce7f85db93d57d01188ce13` (Mission 05 follow-up, parent `a61fc58f84354e5e58b62e018947b7dc0caf9175`)
- **Mission 06 code commit:** `116d3a928049501a0f2bf45fc234768761da379f` — fail-closed WebAuthn gate for future real privileged staging administrators; synthetic test identities keep TOTP; dual control unchanged; real accounts disabled.
- **Mission 06 docs/final commit:** this package under `docs/mission06/`; exact final head is the head commit of PR #204 (see live PR body). PR #204 remains a draft.
- **PR #203 live head (NOT integrated):** `3b34a6ab72afc7568a93eb554722b86d8ec77605` — draft, 35 commits, 18 commits ahead of snapshot `4e03bf3`; adds Mission 42 OCR-language work (`src/ocr-language.js`, `src/document-extraction.js` overlap) and raises the canonical registry to 382 pending / 0 approved. Not in PR #204; not verified here. See M06-B14.

## Mission 06 outcome

- **Phase 1 executed and passed locally:** full suite (`npm test` exit 0 — 1,458 tests, 1,453 pass, 0 fail, 5 pre-existing skipped; research freshness 13 rows, 0 overdue), evaluation 60/60, builds exit 0, `npm audit` and `npm audit --omit=dev` 0 vulnerabilities (852 dependencies), localization audit pass, localization workflow 5/5 + `export --check` (371 + 80 = 451 pending, 0 approved), independent proposal-language verification for Dari/Pashto on canonical and supplement rows, OCR unit 27/27, Mission 38 18/18, multilingual OCR browser script 30 checks, `test:ocr`, Mission 41 browser, both Studio browser/axe suites, Auth browser 102 checks/24 axe scans/39 screenshots, public-beta 88 checks/30 axe scans, Studio auth/Firestore 252/Storage 10/generic emulator 58, capacity probe, and local SQLite/PostgreSQL 16.16 rehearsal `REHEARSAL PASSED` (dump 77 ms/restore 75 ms). Starting-head CI `994d6d2`: 16 GitHub Actions runs + Vercel Preview Comments success; Amplify preview in progress. Mission 43: no Mission 43 branch/PR found at start or hand-off recheck; only PR #204 branch edited; original source PRs untouched. Coordination gap: live PR #203 advanced to `3b34a6ab` with 18 Mission 42 commits overlapping OCR/localization (`src/document-extraction.js`, `src/ocr-language.js`, 382-row registry); not integrated. Owner decision under M06-B14 is required before merge or staging.
- **Phase 2 stopped before provisioning:** owner authorization recorded for `bursyar-studio-staging-m04`, origin `https://studio-staging.borsiyeh.com`, USD 10/month ceiling, invitation-only access and synthetic-only data. **Credentials are needed:** no Firebase/Google Cloud account (`login:list` no accounts), no Cloudflare credentials/tunnel/Access, no staging host/VPS, no staging credentials/web API key. Manifest stays `approved:false`, `allowedEmails:[]`, `ownerApprovalRef:""`; `studio:staging:check` exits 1 `Staging configuration rejected: Staging not approved`. No hosted resource, DNS record or production setting was changed.
- **DNS check:** public DoH shows `borsiyeh.com` on Cloudflare nameservers; `studio-staging.borsiyeh.com` is NXDOMAIN for A/AAAA/CNAME/TXT/NS/SOA/MX/CAA (no existing record); origin does not resolve. No conflict; no change made.
- **Phase 3:** all hosted checks 1–15 (the ten documented Mission 05 checks plus Google sign-in/verified email, hosted audit export/integrity, rate-limit/D-13, hosted load, hosted accessibility/private-document/TOTP/email) are **NOT RUN**; hosted staging is **NO-GO**. Identity gaps documented: `.invalid` synthetic test emails cannot receive live verification emails or be Google accounts; owner must confirm the verified-email runbook and Google sign-in approach or mark Google sign-in NOT RUN. WebAuthn guard added and tested (17 targeted tests); actual WebAuthn verifier/IdP not implemented; real accounts remain disabled.
- **Phase 4:** 451 pending rows preserved, 0 approved; 80 policy rows identified (legal-copy 43, legal-routes 5, public-beta-copy 21, rate-limit-copy 1, research-status 10); reviewer packets/workflow ready; OCR regressions pass; Admin Studio and Research Studio automated RTL/LTR and axe pass locally; physical devices and real screen readers NOT RUN.
- **Phase 5 deliverables:** `docs/mission06/` — README, final candidate validation, infrastructure plan and cost inventory, WebAuthn preparation, hosted acceptance results, security/privacy assessment, backup/recovery evidence, localization/accessibility report, consolidated blocker register, owner acceptance checklist, credentials/approvals request, independent audit report, GO/NO-GO, PR description snapshot.
- **No production data, real student documents, real accounts, real personal data, hosted secrets or dual-control changes.**

## Verification snapshot (Mission 06)

| Check | Result |
| --- | --- |
| `npm test` after `116d3a9` | PASS exit 0 — 1,458 tests, 1,453 pass, 0 fail, 5 skipped; research freshness 13/0 overdue |
| `npm run test:evaluation` | PASS exit 0 — 60/60 |
| `npm run build` / `npm run studio:build` | PASS exit 0 |
| `npm audit` / `npm audit --omit=dev` | PASS exit 0 — 0 vulnerabilities (852 deps) |
| `npm run localization:audit` | PASS exit 0 — 371 rows, 0 placeholder drift, 0 Latin-digit Pashto |
| Localization workflow | 5/5 tests pass; `export --check` exit 0; 451 pending / 0 approved; independent proposal-language check pass |
| Targeted tests after WebAuthn guard | 17/17 pass |
| OCR unit / browser / integration | 27/27 pass; browser script 30 checks pass; `test:ocr` pass; Mission 41 pass; Mission 38 18/18 |
| Studio RTL/axe | Admin Studio browser pass (30 view/lang × 6 widths, axe, mobile draft/review); Research Studio pass (30 view/lang × 6 widths, 61 axe runs); Auth browser 102/24 axe/39 shots; public beta 88/30 axe, 0 violations |
| Emulator | Studio auth pass; Firestore 252; Storage 10; generic emulator 58 (liveFirebaseVerified:false) |
| Capacity | Local pass — 200-student burst p95 1,041 ms; per-account 240×200 + 60×429 |
| Storage rehearsal | PASS — SQLite 1,500 accounts + PostgreSQL 16.16; dump 77 ms/restore 75 ms; `REHEARSAL PASSED` |
| `studio:staging:check` | FAIL-CLOSED exit 1 — `Staging configuration rejected: Staging not approved` |
| `npm run release:check` | PASS at clean tree `994d6d2`; final-head run reported in live PR body/hand-off |
| Starting-head CI (`994d6d2`) | 16 GitHub Actions jobs + Vercel Preview Comments success; Amplify preview in_progress; PR draft; final-head CI after push |
| PR #203 live head (not integrated) | `3b34a6ab` — 18 Mission 42 commits ahead of `4e03bf3`; `src/ocr-language.js` added, `src/document-extraction.js` overlaps, registry 382 pending/0 approved; NOT in PR #204, NOT verified here; M06-B14 open |
| Hosted staging checks | **NOT RUN** — staged environment not provisioned |
| Physical devices / real screen readers | **NOT RUN** |
| Live Firebase/Google/email/TOTP | **NOT RUN** |

## GO / NO-GO

- **Local integration candidate:** GO for the verified PR #204 snapshot (conditional on final-head required CI and clean-tree `release:check` green, owner acceptance of limits, and M06-B14 resolution before merge/staging). **Emulator:** GO (emulator only).
- **Hosted staging:** NO-GO — credentials/accounts/host needed; all hosted checks 1–15 NOT RUN; M06-B14 unresolved.
- **Production / public release:** NO-GO — prohibited; open release gates and human localization remain.

Owner actions needed: [CREDENTIALS-AND-APPROVALS-REQUEST.md](CREDENTIALS-AND-APPROVALS-REQUEST.md). Blockers: [BLOCKER-REGISTER.md](BLOCKER-REGISTER.md). Decisions: [GO-NO-GO.md](GO-NO-GO.md). Audit: [INDEPENDENT-AUDIT-REPORT.md](INDEPENDENT-AUDIT-REPORT.md). (When copying this snapshot into the GitHub PR body, prefix these relative links with `docs/mission06/`.)

## Mandatory restrictions confirmed

No merge into `main`; no production deployment; no public release; no original source PR modification; no real student/researcher accounts; no dual-control removal; no machine approval of translations; no real student documents or personal information; no unexecuted test claimed as passed; staging not published publicly.
