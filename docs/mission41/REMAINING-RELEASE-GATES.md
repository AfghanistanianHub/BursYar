# Mission 41 — Remaining release gates

**Verdict: ready for independent verification and draft-PR review as a protected
release candidate. NOT ready for public beta launch.** No production config,
deployment, `main` merge, paid service or public-beta setting was changed.

## 1. Current blocker matrix

| ID / gate | State after Mission 41 | Owner / next action |
| --- | --- | --- |
| D-13 / B34-04 — trustworthy client-address source for per-address limits | **Dispositioned: per-address limiting stays OFF** (`BURSYAR_CLIENT_ADDRESS_MODE=off`). Ingress and proxy code paths are hardened and tested, but hosted topology was not measured and no secret/CIDRs were configured. | Operator with owner approval: measure on the isolated review service per `docs/mission37/HOSTED-VALIDATION-PROCEDURE.md`; select `proxied` or `ingress` only after review; keep `off` until then. |
| D-14, D-17, D-18, D-19 — proxy/ingress trust boundaries | **Fixed in code** (403 ingress requirement on every path including `/health`; explicit client header only; IPv6 /64 bucket; post-auth address limits). | Independent security review; enable only with D-13 gate. |
| D-20 — environment CSP | **Fixed in repository config** (`connect-src` same-origin plus Firebase token hosts; no `onrender` backend host); release-check rejects backend host. | Owner/operator review before production promotion; no production header changed here. |
| D-15 — tab accessibility, enlargement, source visibility | **Fixed and browser-verified** in en/fa/ps at desktop and 320 px; Save/Discard contract preserved. | Independent accessibility review; real screen reader remains M26-B04. |
| D-16 — image dimension allocation guard | **Fixed** for PNG/JPEG upload headers before `createImageBitmap`; post-decode check retained. | Independent review; no known open item. |
| D-21 — OCR identifiers/uncertainty/benchmark | **Fixed** normalized localized GPA flag, inconsistent IELTS/TOEFL uncertainty, bidi-safe benchmark IDs and metadata, regenerated 50-run results and docs. | Residual OCR limits accepted below; review new benchmark numbers. |
| Mission 40 D-01 to D-12 | **Preserved/fixed** by merged PR #198; full unit and browser suites pass. D-07 single missing word remains a documented limitation; D-06 residual OCR risk remains disclosed. | Independent review; Mission 40 low-memory evidence remains in `docs/mission40/`. |
| M30-PUB-02 — final Privacy Policy and Terms in three languages | **Unresolved** (draft text in code; `legal-status.js` not approved). | Owner legal review and approval; then set approved version and `BURSYAR_PUBLIC_BETA_POLICY_VERSION`. |
| B34-01 — production backup | **Unresolved** (Supabase Free plan has no backup). | Owner plan + operator procedure. |
| B34-02 — backend sleeps on free plan | **Unresolved** (`bursyar-api` free plan). | Owner plan. |
| B34-03 — uptime alert and named responder | **Unresolved**. | Owner. |
| B34-05 — hosted load test | **Unresolved** (not run in this mission). | Operator with owner approval. |
| B34-06 — reviewed scholarship coverage | **Unresolved** (three open reviewed rows; no owner for source reading). | Owner. |
| M26-B01 — protected preview sign-in check | **Unresolved** (not checked by a person). | Owner. |
| M26-B02 — real Google sign-in/account linking | **Unresolved** (emulator only; no live Google test). | Owner. |
| M28-D01 — real verification/reset email and daily Firebase quotas | **Unresolved** (not tested live). | Owner. |
| M26-B03 — fluent Dari/Pashto review | **Unresolved**: **382 registered rows pending human review, 0 approved** (317 earlier + 54 Mission 38–41 rows + 11 Mission 42 OCR-language rows; worksheets and manifest refreshed; `docs/mission40/TRANSLATION-REVIEW.md` lists the Mission 38–41 messages and `docs/mission42/TRANSLATION-REVIEW.md` lists the 11 Mission 42 messages). | Fluent Dari/Pashto reviewers; fill decisions in `docs/mission31/*-HUMAN-REVIEW.tsv` (all 382 rows) and review the Mission 40/42 worksheets; all rows are in `docs/TRANSLATION-REVIEW.json`. |
| M26-B04 — real screen reader test | **Unresolved**. | Tester. |
| Mission 28 cleanup — review UID list, synthetic accounts, temporary authorized domain and branch setting | **Unresolved** (must be cleaned before launch). | Owner. |
| Independent verification + written launch approval | **Pending**: Mission 41 candidate plus Mission 42 final code head commit `6cf3b896d28f678a2ced187de2e73723ecd1e6ab` (on top of merge `9d59829`; implementation `5906c42`, reconciled audit fixes M42-01 to M42-06 via merge `25b8c8f`, PNG/race test merge `dff3bbb`, readability fix `7327813`, wordless-noise gate `17f5829`/`189205a`, manual OCR readability and manual mixed unmarked-Arabic fix in `6cf3b89`; M42-07 open); full GitHub CI must be green on the exact final commit, and the focused Claude re-audit requested for Mission 42 must be reviewed before staging. | Auditor + owner. |
| Mission 42 staging gate | **Not performed**: staging awaits the focused independent re-audit on final code head `6cf3b896d28f678a2ced187de2e73723ecd1e6ab` and green CI; no merge, deploy, public-beta or production change. | Auditor + owner; see `docs/mission42/REMAINING-RELEASE-GATES.md`. |
| Mission 31/34/40 accepted limitations | **Accepted / documented**: OCR can misread digits and merge tightly spaced tokens (blurry transcript loses four TOEFL section tokens); missing single words are not detected; benchmarks are synthetic, not real-document guarantees; high-accuracy mode uses more time/memory; per-address limiter off leaves global/account limits only; dev-only npm advisories remain in `firebase-tools`; WebKit/Safari is desktop Linux only in CI, not an iPhone memory test. | Reviewers accept or schedule follow-up; no silent promotion of OCR output to verified evidence. |

## 2. Owner decisions still open

1. How can students export or delete data if the beta is closed again?
2. Should deleting data also delete the sign-in account?
3. How long are backups kept?
4. How many students are expected in the first weeks?

## 3. Settings that remain unchanged (enable only after approval)

All on `bursyar-api`, never changed by Mission 41:

| Setting | Value / rule |
| --- | --- |
| `engine/legal-status.js` | `approved: true`, a version without "draft", `approvedBy`, `approvedAt`, together with approved text — by reviewed pull request only |
| `BURSYAR_PUBLIC_BETA_POLICY_VERSION` | Exactly that approved version |
| `BURSYAR_ENROLLMENT_MODE` | `closed_pilot` now; `public_beta` only after approval |
| `BURSYAR_CLIENT_ADDRESS_MODE` (+ CIDR or ingress secret settings) | `off` now; only the source approved after the Mission 37 hosted measurement |
| `BURSYAR_LIMIT_*`, `BURSYAR_ROUTE_CONCURRENCY` | Only if the hosted load test shows a need |

Firebase needs no new claim; keep email/password and Google as the only
providers. No Admin Studio or Research Studio change was requested or made.
