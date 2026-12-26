# Mission 05 — Release-blocker register

Status date: 2026-12-26 (UTC). Candidate branch `work/mission04-integration-candidate`; starting head `dc97828`, Mission 05 code commits `2f030c5`, `118b9ed`, `cde2d76`, `8c3b3a8`, plus this docs commit. **No blocker below was hidden, waived or resolved by claiming an unexecuted test.** Supersedes the Mission 04 snapshot for the current head.

## A. Mission 05 status changes

| ID | Blocker / gate | Status | Evidence / exit condition | Owner |
| --- | --- | --- | --- | --- |
| M04-B06 | PostgreSQL migration/backup/restore/rollback rehearsal skipped locally | **CLOSED — LOCAL REHEARSAL PASS** | PostgreSQL 16.16 isolated rehearsal `REHEARSAL PASSED`: schema/self-test, backup/restore, deletion replay, privileges intact, SQLite rollback compatibility. Hosted/managed Postgres still needs operator drill (see M05-B07) | Operator |
| M04-B11 | PR #203 inclusion / independent OCR regression | **VERIFIED — closed by Mission 05 evidence** | Owner approved inclusion subject to independent OCR regression; `npm run test:mission41-browser` passed (retained single-photo source preview EN/FA/PS), `npm run test:ocr` passed, new localized saved-photo checks passed. PR #203 untouched at `4e03bf3`; merges `e346971`/`fcf456a` remain reversible | Owner (decision recorded) |
| M05-B01 | English scans/PDFs empty under Dari/Pashto defaults | **FIXED — verified** | `src/document-extraction.js` bounded fallback; 3 unit tests; browser script 30 unique checks pass; pre/post probes | Auditor/owner |
| M05-B02 | Human localization review workflow incomplete | **WORKFLOW READY — review still OPEN** | 451 pending rows (371 canonical + 80 supplemental), 0 approved; packets + validator + tests committed. Exit: named fluent reviewers complete rows or owner formally accepts unreviewed status | Owner/reviewers |
| M05-B03 | Persistence-boundary test shallow / architecture docs drift | **FIXED** | Widened architecture test passes; ARCHITECTURE.md/STAGING.md/worksheet corrected | Auditor |
| M05-B04 | Mission 43 shared-file coordination | **COORDINATED AT START — recheck before merge** | No Mission 43 branch/PR found remotely; only minimal `src/document-extraction.js` edit, no Mission 43 docs/scripts changed. Re-check remote before any merge | Owner/operator |

## B. Open blockers / gates (affected environments stay NO-GO)

| ID | Blocker / gate | Status | Evidence / exit condition | Owner |
| --- | --- | --- | --- | --- |
| M04-B01 / M05-B05 | Hosted staging approval/provisioning absent: project `bursyar-studio-staging-m04`, origin `https://studio-staging.borsiyeh.com`, Cloudflare Tunnel/Access or Tailscale, credentials/storage/backup, budget ≤ USD 10/month | **OPEN — NO-GO** | Manifest `approved: false`; `studio:staging:check` exits 1; all ten hosted checks NOT RUN. Exit: owner approves items in [OWNER-DECISIONS.md](OWNER-DECISIONS.md), provisioning + hosted checks pass | Owner |
| M04-B02 | Live Firebase/Google/email/TOTP verification | **OPEN — NOT RUN** | Emulator-only evidence (Auth 102 browser checks/24 axe, Firestore 252, Storage 10, Studio auth emulator pass, public-beta 88/30 axe, generic emulator 58). Exit: hosted staging pass | Owner/operator |
| M04-B03 / M26-B03 | Fluent Dari/Pashto human review incomplete | **OPEN** | 451 pending rows, 0 approved; workflow/validator only. Exit: human review or formal risk acceptance | Owner/reviewers |
| M04-B04 / M26-B04 | Physical-device and real screen-reader testing | **OPEN / accepted limitation for local only** | No physical device or real VoiceOver/TalkBack/NVDA/JAWS run; automated Chromium+axe only. Plan in [DEVICE-AND-SCREEN-READER-TEST-PLAN.md](DEVICE-AND-SCREEN-READER-TEST-PLAN.md). Exit: device/AT tests or owner risk acceptance | Owner/tester |
| M04-B05 | Hosted private PDF/document/storage testing | **OPEN — NOT RUN** | Local synthetic OCR/privacy suites pass; no hosted private storage. Exit: hosted synthetic upload/review/delete | Owner/operator |
| M04-B07 | Trusted client-address topology / D-13 per-address limits off; hosted load test | **OPEN / dispositioned** | `BURSYAR_CLIENT_ADDRESS_MODE=off`; no trusted CIDRs/ingress secret configured; local capacity probe passes, hosted load NOT RUN | Owner/operator |
| M04-B08 | External immutable audit export, hash chain/signing, independent audit review | **OPEN** | Local append-only triggers only; required before single-owner/real accounts | Owner |
| M04-B09 | Single-owner alternative / real accounts | **OPEN — keep dual control** | `admin/accounts.js` emulator-only dual control intact; review recommends keeping dual control; no real accounts enabled | Owner |
| M04-B10 | Final PR CI and clean-tree `release:check` on final pushed head | **GATE** | Local `release:check` run on final docs commit; GitHub Actions required checks must pass on final PR #204 head (see PR hand-off). Any red required check blocks acceptance | Auditor/owner |
| M04-B12 | PR description synchronization | **ADDRESSED at hand-off** | PR #204 body updated to actual current commit, integrated PRs, results, blockers; `docs/mission05/PR-DESCRIPTION.md` is committed snapshot. Original PR bodies untouched | Operator |
| M04-B13 | Mission 34/41 owner questions: export/deletion at beta close, account deletion semantics, backup retention, first-week load, monitoring/alert owner | **OPEN** | `docs/mission34/PUBLIC-BETA-RELEASE-BLOCKERS.md`, `docs/mission41/REMAINING-RELEASE-GATES.md` | Owner |
| M05-B06 | Hosted PostgreSQL/managed database backup-restore-retention drill | **OPEN for hosted — local closed** | Local PostgreSQL 16 rehearsal passed; no hosted DB provisioned or drilled | Owner/operator |
| M05-B07 | Reviewer/owner acceptance of remaining residual architecture debt (`research.js` 934 lines, shared mutable view ctx, single-origin per process) | **DOCUMENTED — non-blocking for local** | See [ARCHITECTURE-REVIEW.md](ARCHITECTURE-REVIEW.md); no material defect found; future work only if owner values it | Owner |

## C. Inherited release gates carried forward (not resolved)

| Gate | Status | Source / exit |
| --- | --- | --- |
| Legal/public-beta policy text approval (`engine/legal-status.js` approved true/version) | **Closed by default; public beta stays closed** | Separate approved change + owner checklist |
| B34-05 Hosted load test | **NOT RUN** | Owner/operator with approval |
| B34-06 Reviewed scholarship coverage (three open rows) | **OPEN** | Owner/source reader |
| M26-B01 Protected preview human sign-in | **NOT CHECKED** | Owner manual test |
| M26-B02 Real Google sign-in/account linking | **NOT TESTED LIVE** | Hosted staging |
| M28-D01 Real verification/reset email + daily quotas | **NOT TESTED LIVE** | Hosted staging |
| Mission 28 cleanup: review UID list, synthetic accounts, temporary domain/branch setting | **OPEN** | Before production |
| Independent launch verification + written approval | **PENDING** | Separate owner sign-off; public release prohibited |
| Accepted OCR limits (probabilistic, synthetic benchmarks, no real-document guarantee, Pashto misread observed) | **ACCEPTED / DOCUMENTED** | Mission 38–41 + Mission 05 docs; not verified evidence |
| Dev-only npm advisories | **CLOSED in candidate** | `npm audit` and `npm audit --omit=dev` both 0 (852 dependencies, 0 vulnerabilities) |

## D. Explicit scope restrictions (reaffirmed)

No merge into `main`; no production deploy; no public release; no merge/close/modify original source PRs; no hosted staging provisioning/activation without explicit owner approval; no DNS/Cloudflare/production Firebase changes; no real student/researcher accounts; no dual-control relaxation; no real student documents or personal information; no claim of unexecuted tests.
