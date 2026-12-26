# Mission 04 — Consolidated release-blocker register

Status date: 2026-12-26 (UTC). Candidate code head: `6c5c133...` (plus docs commits). **No item below was hidden or waived by Mission 04.** Owner/auditor must assign acceptance decisions; unresolved items keep the affected environment NO-GO.

## A. Mission 04 integration gates

| ID | Blocker / gate | Status | Evidence / exit condition | Owner |
| --- | --- | --- | --- | --- |
| M04-B01 | Hosted staging approval/provisioning absent: project `bursyar-studio-staging-m04`, hostname `studio-staging.borsiyeh.com`, Cloudflare Tunnel/Access, credentials, budget ≤ USD 10 | **OPEN — NO-GO** | Manifest `approved: false`; `studio:staging:check` exits non-zero; ten hosted checks NOT RUN. Exit: owner approves manifest/env + provisioning, all hosted checks pass | Project Owner |
| M04-B02 | Live Firebase/Google/email/TOTP verification not done: only emulator/synthetic auth evidence | **OPEN** | Live auth, TOTP enrollment, verification/reset email delivery and Firebase quotas NOT RUN. Exit: hosted staging pass + recorded evidence | Owner/operator |
| M04-B03 | Fluent Dari/Pashto review incomplete: **371 registered rows pending, 0 approved** | **OPEN** | Localization registry/worksheets; audit passes with zero drift but human approval absent. Exit: fluent reviewers fill decisions or owner formally accepts unreviewed status | Owner/reviewers |
| M04-B04 | Physical-device performance/memory and real screen-reader testing not done | **OPEN / accepted limitation** | WebKit CI is desktop Linux only; no iPhone/Android; no real assistive-technology test; automated axe only. Exit: target-device tests or documented risk acceptance | Owner/tester |
| M04-B05 | Private PDF/document testing on hosted staging not done | **OPEN** | Local PDF/OCR/privacy suites pass; no hosted private-storage test. Exit: hosted synthetic document upload/review/delete with consent | Owner/operator |
| M04-B06 | PostgreSQL backup/restore rehearsal SKIPPED locally | **OPEN — verify before production** | `verification/mission34-storage-rehearsal.mjs` says `postgres: SKIPPED: PostgreSQL server programs not installed`; SQLite rehearsal passed. Exit: CI/operator Postgres backup/restore drill | Operator |
| M04-B07 | Hosted load test and per-address address trust not measured (D-13) | **OPEN / dispositioned** | `BURSYAR_CLIENT_ADDRESS_MODE=off`; no trusted CIDRs/ingress secret configured; D-14..D-19 code fixed. Exit: owner approves topology measurement per `docs/mission37/HOSTED-VALIDATION-PROCEDURE.md` | Owner/operator |
| M04-B08 | External immutable audit export, hash chaining/signing, independent audit review not implemented | **OPEN** | Local append-only triggers only; required before single-owner/real account administration. Exit: owner chooses sink/retention/reviewer + separate reviewed implementation | Owner |
| M04-B09 | Single-owner alternative not approved; dual-control stays; real collaborator accounts disabled | **OPEN — decision required** | `admin/accounts.js` emulator-only; proposal in [SINGLE-OWNER-ADMIN-REFINEMENT.md](SINGLE-OWNER-ADMIN-REFINEMENT.md). Exit: owner decision + separate reviewed change + staging verification | Owner |
| M04-B10 | Final PR CI and clean-tree `release:check` on final PR head | **GATE (CI)** | Local verification passed (`6c5c133`, clean-tree `release:check` at `dea33d9`, post-audit reruns on `fcf456a` + remediation); GitHub Actions/`release:check` must pass on final PR #204 head. Any red required job blocks acceptance | Auditor/owner |
| M04-B11 | PR #203 inclusion confirmation | **DECISION** | Clean merges `e346971` (`d1591a8`) and `fcf456a` (current head `4e03bf3`, includes `c93ebee` saved single-photo fix); initial #203 Actions green, integrated verification via PR #204 CI. PR #203 adds accessible review UI controls (defect closure) and is fixed at the pinned `4e03bf3` snapshot; owner/auditor must confirm inclusion or revert merges. | Owner/auditor |
| M04-B12 | PR body update limitation for original #201 (Mission 03 token 403) and keeping draft PR #204 body synchronized after audit remediation | **KNOWN TOOL LIMITATION** | Replacement #201 body in `admin/research-studio/PR-201-DESCRIPTION.md`. If PR #204 body cannot be edited with available credentials, committed `docs/mission04/PR-DESCRIPTION.md` and `INDEPENDENT-AUDIT.md` are authoritative and contain current pinned refs (`4e03bf3`/`fcf456a`). Not a runtime blocker | Operator |
| M04-B13 | Mission 34/41 owner questions still open: data export/deletion when beta closes, account deletion semantics, backup retention, expected first-week load, monitoring/alert owner | **OPEN** | `docs/mission34/PUBLIC-BETA-RELEASE-BLOCKERS.md`, `docs/mission41/REMAINING-RELEASE-GATES.md`. Exit: owner written decisions | Owner |

## B. Inherited release gates carried forward (not resolved by Mission 04)

| ID / gate | Status | Source / exit |
| --- | --- | --- |
| B34-01 Legal/public-beta policy text approval (`engine/legal-status.js` approved true + approved version) | **Closed by default** | Do not enable public beta here; separate approved change + owner checklist |
| B34-04 Trusted client-address source for per-address limits (D-13) | **Open/dispositioned off** | See M04-B07; keep `off` until measured |
| B34-05 Hosted load test | **NOT RUN** | Owner/operator with approval |
| B34-06 Reviewed scholarship coverage (three open reviewed rows) | **OPEN** | Owner/source reader |
| M26-B01 Protected preview human sign-in check | **NOT CHECKED** | Owner manual test |
| M26-B02 Real Google sign-in/account linking | **NOT TESTED LIVE** | Emulator only; hosted staging/auth gate |
| M26-B03 Fluent Dari/Pashto review | **OPEN** | 371 pending rows, 0 approved (M04-B03) |
| M26-B04 Real screen-reader test | **OPEN** | M04-B04 |
| M28-D01 Real verification/reset email + daily quotas | **NOT TESTED LIVE** | M04-B02 |
| Mission 28 cleanup: review UID list, synthetic accounts, temporary authorized domain/branch setting | **OPEN** | Clean before production promotion |
| Independent verification + written launch approval | **PENDING** | This candidate + auditor + owner; no production deploy authorized |
| Accepted OCR limits (digit/token confusion, high-accuracy time/memory, synthetic benchmarks not real-doc guarantees) | **ACCEPTED / DOCUMENTED** | Mission 38–41 docs; reviewers must not treat OCR as verified evidence |
| Dev-only npm advisories (old 17; Mission 41 saw 12) | **CLOSED in candidate** | `npm audit` and `npm audit --omit=dev` both 0 after scoped overrides; future `firebase-tools` upgrades should remove overrides when compatible |

## C. Explicit scope restrictions (reaffirmed)

- No merge into `main`; no merge/close of original PRs; no public deployment; no production changes; no paid infrastructure; no DNS/Cloudflare changes; no real collaborator accounts; no security/privacy weakening; no new product features.
- Hosted staging: **NO-GO**. Production: **NO-GO**. Local/emulator candidate: **GO** for owner acceptance/draft review only.
