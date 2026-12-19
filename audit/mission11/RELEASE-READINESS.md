# Mission 11: Release Readiness

> **Superseded on 2026-12-19** by `FINAL-INDEPENDENT-AUDIT.md`, `OWNER-POLICY-APPROVAL.md` and `RELEASE-BLOCKERS.md`. Kept for the record. The rule titles in `PRODUCT-POLICY-DECISIONS.md` do not match the repository register.

**Decision: NO-GO** for the current release candidate (PR #160 `c60dee3`, with #177 `de9e10e`, #179 `d0172b4` and #178 `9b81c94` stacked on it).
Main (`07a3c59`) is separately **not releasable**: it fails CI and lacks the email verification gate.

GO is ruled out while P0/P1 findings are open, while policy transitions are enabled without approval, and while required release gates are unverified. All three hold today.

## 1. Release gates: independently verified

| Gate | Evidence obtained by this audit | Status |
|---|---|---|
| GitHub CI on RC `c60dee3` (#160) | check-runs API: verify, browser, emulator, docling, presidio, trafilatura, macos-helper, Vercel all `success` | ✅ verified |
| GitHub CI on `de9e10e` (#177), `d0172b4` (#179), `9b81c94` (#178) | same job set `success`. Amplify was still `in_progress` on `d0172b4` and `9b81c94` at audit time | ✅ (Amplify pending) |
| CI artefacts | run 50406724498 (`d0172b4` web checks): `browser-evidence` artefact present (≈102 MB, not expired); no skipped steps | ✅ verified |
| GitHub CI on main `07a3c59` | `verify` **failed**, job 154985186206: "an unverified email/password session is never enrolled, even with the pilot claim" and "the capability probe reports an unverified address without granting a private route" | ❌ |
| Local full suite on `d0172b4` | 1121 tests: 1115 pass / 5 optional skips / 1 environment failure (OCR assets), which passes after `scripts/prepare-ocr-assets.mjs` | ✅ (Node 22 locally; repo requires ≥24.12, matches CI on 24) |
| `verification/evaluate.mjs` | 60/60 | ✅ |
| evaluation-kit + V4 package + adversarial | 34/34 | ✅ |
| `scripts/release-check.mjs` | pass | ✅ |
| Independent regressions (this audit) | RC/#178: 5 independent production cases fail; #179: 8 more V4 cases and the policy guard fail | ❌ |
| Live backend parity / smoke against the deployed app | **not run** (network policy; credentials not used) | ⛔ unverified |
| Deployed backend SHA | `render.yaml` `autoDeploy:false`; no evidence of which SHA serves production | ⛔ unverified |
| Owner policy approvals RULE-02..13 | none recorded | ⛔ missing |
| Fluent human translation review (fa, ps) | `TRANSLATION-REVIEW.json`: `PENDING_HUMAN_REVIEW`, `reviewers: []`, 254 strings; the file was deleted on main | ⛔ missing |
| Branch protection on main | main accepted a direct push that turned CI red | ❌ |

## 2. Findings by priority

### P0 — critical blocker
- **P0-01 Main without email verification, red CI, direct push.** `07a3c59` removes the `email_verified` enforcement in `engine/auth.js` and the client account actions. It deletes `docs/TRANSLATION-REVIEW.json` and rewrites `package.json`, and it was pushed without a PR. If production is deployed from main, unverified email/password accounts holding the pilot claim can reach private routes. *Owner action:* confirm the deployed backend SHA; do not deploy main; revert or supersede `07a3c59` through a reviewed PR; enable branch protection with required checks. (The RC restores the gate, so this blocks main/production, not the RC code itself.)

### P1 — high-priority blockers
- **P1-01 False met on degree level (AUD-D1).** `minimum_degree` has no credential cross-check. Students reach it through "My eligibility". Tests: IND-01/02/03.
- **P1-02 False met on expired tests (AUD-D2 / DEF-V4-03).** `testExpiry` is collected and then ignored. Test: IND-04.
- **P1-03 Unapproved policy transitions in the V4 package.** RULE-10 is on by default. RULE-07/11/12/13 positive outcomes are encoded as expected fixture results. V4-REG-014 relies on impossible `user_declared+verified` provenance. Mission 09 docs claim the opposite. Test: POLICY-GUARD.
- **P1-04 False outcomes in the V4 reference evaluator.** IND-10, 11, 12, 13, 16, 17, 18, 20. This blocks treating #177/#179 as the authoritative reference and blocks any Freebuff port of V4 semantics until fixed.
- **P1-05 No fluent Dari/Pashto review, and a live mistranslation.** fa and ps met status says "*sample* conditions are met". There are 254 unreviewed strings.
- **P1-06 Required release gates unverified.** Live smoke/parity, deployed SHA, owner approvals (above).

### P2 — important, non-blocking (with justification)
- **P2-01 Same-dimension contradiction with unselected lines (AUD-D3, IND-08).** It is a false met, but it needs the model to pick the weaker of two verbatim lines on one page. Rated P2 only because the compiler's verbatim gate limits it to real source text. *Promote to P1 if any catalogued source page has competing thresholds.*
- **P2-02 DEF-V4-01** (`usableProfileFact` accepts unreviewed/missing/pending). Latent: no writer produces those states.
- **P2-03 DEF-V4-02** (`documented_exemption` met on self-declaration, IND-06). Latent: no rule emits the type.
- **P2-04 Unbound / never-matching deadline receipts (AUD-L1, IND-09).** It fails closed today, but the feature is dead.
- **P2-05 Auth provider deny-list.** Move to an allowlist, and require `email_verified===true` for every email-bearing provider.
- **P2-06 Implicit server clock and stale UBC window (AUD-D4), ETH post-submission expiry (AUD-D5).** UBC fails closed; ETH is a narrow false not_met.
- **P2-07 Per-item labels reuse summary strings** ("One or more requirements not met" on a single item).
- **P2-08 Source authenticity.** No funder-domain allowlist for poisoned or look-alike pages.
- **P2-09 Residual gates INT-09-TZ / INT-09-CLOCK** from Mission 09 remain open.

### P3 — optional
- **P3-01 DEF-V4-04 harness lag** (`tests/evaluation-kit.test.js:119` still uses `plan.steps`).
- **P3-02** Run the local toolchain on Node 24 to match CI and `engines`.

## 3. Path to CONDITIONAL GO (RC only)

CONDITIONAL GO for the **RC (#160 + #178)** becomes possible once **all** of the following hold:

1. P0-01 resolved: deployed SHA confirmed as a commit that enforces email verification; main repaired through a PR; branch protection on.
2. P1-01 and P1-02 fixed in the production engine by its owner. IND-01..04 pass, and the full suite plus `verification/evaluate.mjs` stay green.
3. P1-05: the "sample" strings corrected, and a named fluent reviewer for fa and for ps has signed off at least the eligibility, auth and document-mapping strings.
4. P1-06: live smoke and backend parity run against the exact RC deployment, with output attached.
5. #177/#179 are **not** merged as authoritative behaviour (or are merged as test-only with P1-03/P1-04 recorded as known failures and RULE-10 default flipped to `false`).

A full **GO** additionally requires owner decisions on RULE-02..RULE-13 and closure of P1-03/P1-04.

## 4. Prioritised remediation (actionable)

| # | Owner | Action | Acceptance |
|---|---|---|---|
| 1 | Repo owner | Identify the production backend SHA (Render dashboard / `/api/health` version field). If it lacks the email gate, redeploy from a gated commit. | Written confirmation with SHA |
| 2 | Repo owner | Open a PR that reverts `07a3c59`'s auth and translation-file changes on main (or fast-forwards main to the reviewed RC). Enable branch protection: required `verify`, `browser`, `emulator`; no direct pushes. | main CI green; protection visible in settings |
| 3 | Freebuff (engine owner) | `minimum_degree`: derive the allowed maximum level from `credentialType`; unknown when the credential is absent, non-standard (Class 13/14, MD, Grade 12) or contradicts the declared degree. | IND-01, IND-02, IND-03 pass |
| 4 | Freebuff | `ielts_academic`/`toefl_ibt`: when `testExpiry` is present and earlier than the evaluation anchor → unknown with an "expired, check validity" reason. Pass the anchor explicitly. | IND-04 passes; no not_met introduced |
| 5 | Freebuff | Compiler: after selection, scan all complete lines on the page for the same dimension with a stricter threshold → `requires_review`. | IND-08 passes; IND-19 still passes |
| 6 | V4 package author | Set `allowUnsubmittedExpiredDeadlineNotMet:false`. Mark RULE-07/11/12/13 positive fixtures `pendingOwnerApproval`. Reject `user_declared` + `verified` provenance at evaluator entry. Fix V4-REG-014. | POLICY-GUARD and IND-17 pass |
| 7 | V4 package author | Fix IND-10 (cutoff vs today), IND-11/12 (recognition basis and mandatory follow-ups), IND-13 (explicit calendar), IND-16 (programme+round binding), IND-18 (self-declared-only gate → unknown), IND-20 (unknown anchor → unknown). | Each named case passes |
| 8 | Content owner | Replace the fa/ps "sample" strings. Recruit named fluent reviewers. Restore `TRANSLATION-REVIEW.json` on main. Add an en/fa/ps glossary for verified / declared / unknown / requires review. Clarify the Pashto `testExpiry` label. | Reviewer names and dates recorded |
| 9 | Frontend | Give per-requirement labels their own strings; show the credential each degree result was compared against. | Browser test asserting per-item copy |
| 10 | Engine owner | Replace the hard-coded UBC window with reviewed-source dates. Make `asOf` mandatory. Evaluate ETH validity at the submission anchor. | Unit tests with fixed clocks |
| 11 | Auth owner | Provider allowlist (`password`, `google.com`, …) plus `email_verified===true` for all email-bearing providers. | Auth unit tests per provider |
| 12 | Owner | Record RULE-02..RULE-13 decisions (see `PRODUCT-POLICY-DECISIONS.md`). | Signed entries |

## 5. How to reproduce this audit

```bash
BURSYAR_ROOT=/path/to/checkout node --test audit/mission11/independent-regressions.audit.mjs
```

Expected on the RC before remediation: 7 production failures (IND-01, 02, 03, 04, 08 independent; IND-06, 09 latent analogues). On #179: those 7, plus IND-10, 11, 12, 13, 16, 17, 18, 20 and POLICY-GUARD. After remediation every case should pass. Then move the cases into `tests/` under the engine owner's review.

## 6. Scope limits of this audit

- Mission 10 branch not found; not audited.
- No live deployment was exercised; no credentials were used; no real student data was opened.
- Translation quality was judged from specific strings only. That is not a substitute for a fluent reviewer.
- Local runs used Node 22.23.5. CI evidence covers Node 24.
