# PR #184 — Independent review against the Mission 11 audit (2026-12-20)

- **Reviewed SHA:** `76b1e7897b9195338b91b2b2697d9857eaaa7cdb`, head of `security/mission15-audit-fixes-2026-12-20` (1 commit).
- **Prior baseline:** `60dfb0482c898ecaeaeb8c11f05b07b8aeeac662` (`work/rc-final-2026-12-19`, PR #182).
- **Type:** independent COMMENT review. It is not a formal GitHub approval or request for changes.

## Decision: NO-GO as closure of the Mission 11 audit

What the PR fixes, it fixes correctly. But **8 of the 21 IND cases still fail at the head**: IND-08 and IND-09 in the production engine, and the six reference-evaluator cases IND-10, IND-11, IND-12, IND-16, IND-17 and IND-18. Their failures are byte-for-byte the same on the baseline and on the head. The PR's own description says so. None of these was resolved, so I cannot show that the corrected implementation resolves them.

The changes the PR does deliver have no weakened assertions and no policy bypass. They introduce one new P2 production regression (section 4.1).

## 1. Reproduction: baseline vs head

Commands (synthetic data only):
- `BURSYAR_ROOT=<checkout> node --test audit/mission11/{independent,final}-regressions.audit.mjs`
- Raw output is in `results/pr184-*.txt`.

| Case | Layer | 60dfb04 | 76b1e78 |
|---|---|---|---|
| IND-01 MD/DVM as doctorate | prod | fail | **pass** |
| IND-02 Class 14 as bachelor | prod | fail | **pass** |
| IND-03 Grade 12 vs declared bachelor | prod | fail | **pass** |
| IND-04 stored past testExpiry | prod | fail | **pass** (see 4.1) |
| IND-05, 06, 07, 14, 19 | prod | pass | pass |
| **IND-08 stricter unselected same-dimension line → false met** | prod | fail | **fail** (unchanged) |
| **IND-09 unbound deadline accepts any receipt** | prod | fail | **fail** (unchanged) |
| **IND-10 award cutoff passed, still in progress → conditional met** | V4 ref | fail | **fail** |
| **IND-11 recognition unstated + self-declared Grade 12 → funded met** | V4 ref | fail | **fail** |
| **IND-12 conditional met with no obligations** | V4 ref | fail | **fail** |
| IND-13 Solar Hijri dates read as Gregorian | V4 ref | fail | **pass** |
| IND-15 | V4 ref | pass | pass |
| **IND-16 unbound deadline, receipt for another scholarship → met** | V4 ref | fail | **fail** |
| **IND-17 `user_declared` + `verified` unlocks not_met** | V4 ref | fail | **fail** |
| **IND-18 conditional gate met from self-declared facts** | V4 ref | fail | **fail** |
| IND-20 unknown validity anchor kind | V4 ref | fail | **pass** |
| POLICY-GUARD (RULE-10 default) | V4 ref | fail | **pass** |
| FIN-01..05 | prod | fail | **pass** |
| FIN-06, FIN-07 (controls) | prod | pass | pass |

Totals:
- Independent suite: 6/21 → **13/21** (7 newly fixed, **8 still failing**).
- Final suite: 2/7 → **7/7**.

Why each open case still fails at head, with the same assertion message as at the baseline:
- **IND-08:** "same-dimension contradiction with a retained (unselected) line was not detected". The production engine still returns `met` while a stricter line on the same page sets the same dimension. This is the audit's AUD-D3 **false met**.
- **IND-09:** "unbound receipt (any programme, any cycle) satisfied the deadline". Today this is latent: every catalog deadline rule is bound, so it fails closed. A future unbound rule would accept any receipt.
- **IND-10, 11, 18:** `met / conditional_application_gate_met` or `preparatory_pathway_funded_met`.
- **IND-12:** a conditional met with an empty obligation list.
- **IND-16:** `met / submitted_before_deadline` on an unbound rule.
- **IND-17:** `not_met / non_waivable_authentication_unavailable` from the impossible provenance `user_declared` + `verified`. Fixture V4-REG-014 still models that provenance.

My final audit rated these P2-6 (IND-08/09) and P2-4 (reference evaluator). They are not P0/P1 release blockers. But they remain unresolved, and IND-08 is a false met in the production engine.

## 2. Weakened assertions and historical baselines

I reviewed every change to the existing test files and fixtures. None is a weakening. Each one tightens toward fail-closed:

- **`v4-regression-fixtures.json`:**
  - Only V4-REG-010 and V4-REG-013 changed, and only in `v4DefaultStatus` (`not_met` → `unknown`).
  - `baselineEngineStatus` and `v4PolicyEnabledStatus` are unchanged.
  - Justified: RULE-10 is not owner-approved, so its default must be off (POLICY-GUARD).
- **`mission10-v4-safety.test.js`:**
  - The UTC boundary-day case `not_met` → `unknown/unresolved_validity_timezone` (FIN-01).
  - A zone-independent expired date still asserts `not_met`, and the Vancouver assertions are unchanged.
- **`evaluation-v4-adversarial.test.js`:** adds `allowUnsubmittedExpiredDeadlineNotMet === false`.
- **`journey-real-paths.test.js`:** the old "statuses equal" assertion was replaced with explicit expectations. This change is what exposes the regression in 4.1.
- **Mission 11 audit files:** not modified by the PR. They live on the audit branch and were run unchanged.

## 3. Required checks

- **Full suite at head:** `node --test` gives 1161 tests, 1156 pass, 0 fail, 5 skipped, run independently on Node 22.23.5.
- **CI on 76b1e78:**
  - Both workflow runs pass (verify, emulator, browser, macos-helper, docling, trafilatura, presidio).
  - The Vercel preview passes; Amplify was skipped.
- **Phase C reachability:**
  - Outside `engine/eligibility.js`, no production module (`engine/`, `src/`) emits `work_experience` or `validityWindow`.
  - `PROFILE_FIELDS` has no `workExperience`.
  - The PR's reachability test passes.
  - `work_experience` appears in `deterministic.js` only as an accepted type list, with no producer.
- **Reference vs production:**
  - No file in `engine/`, `src/`, `scripts/` or `server*` imports `v4-reference-evaluator`.
  - The reference exports `V4_REFERENCE_AUTHORITY = 'non-authoritative'`.
  - The RULE-10 default is `false`, and the docs say the same.
- **Evidence provenance:**
  - An unverified `testExpiry` never rejects (`unverified_test_expiry` → unknown).
  - Work-history completeness flags count only on document- or issuer-verified histories (FIN-04).
  - IND-17 (provenance escalation in the reference) is still open.
- **Immutable unknown semantics:** every new production branch returns `unknown` on missing, ambiguous, unverified, clockless or timezone-unresolved input. The only new `met` path is described in 4.2.

## 4. New findings at head

### 4.1 P2: a regression in production, where the server passes no clock

`/api/evaluate` (`engine/http.js:181`) calls `evaluateReviewedScholarship(scholarship, profile)` without an `evaluationNow`. The new `testExpiryCheck` returns `unknown/evaluation_clock_unavailable` whenever a `testExpiry` value is stored and no clock is passed.

`testExpiry` is a field any student can write: it is the optional "Certificate expiry date as reported on your document" in the profile form, and documents can map it too. Probe results (`pr184-probes.mjs`):

| Case | 60dfb04 | 76b1e78 |
|---|---|---|
| IELTS pass, no testExpiry, no clock | met | met |
| IELTS pass, user-declared **future** expiry 2030-01-01, no clock (production path) | met | **unknown** `evaluation_clock_unavailable` |
| same, with clock | met | met |
| user-declared past expiry, with clock | met | unknown `unverified_test_expiry` |
| verified past expiry, with clock | met | not_met `test_score_expired` |

Effects in production:
- A student who fills in a valid, future expiry loses `met` on every IELTS and TOEFL rule.
- The expiry check itself is never enforced, because production never passes a clock.

This fails closed rather than producing a false met, but it changes what real users see and the PR doesn't say so.

Fix options:
- pass a server clock (`evaluationNow`) in `/api/evaluate`; or
- skip the clock requirement when the stored expiry is clearly in the future for every possible timezone. That decision is safe to make in either direction.

### 4.2 P3: day aggregation creates a new `met` path

For a verified, complete history, `totalDays >= minimumMonths × 31` now returns `met`, summed across separate jobs. Probe: two separate 16-day jobs against a 1-month minimum went from `not_met` (baseline) to `met` (head).

31 days is an upper bound for any calendar month, so this is defensible. But it is a way of counting months by days, which the PR says it avoids. Record the owner's acceptance under RULE-09, or limit the `>= 31m` rule to one continuous period.

### 4.3 Observations, not defects

- `credentialDegreeConflict` makes `doctorate` + any listed credential `unknown`, because no credential maps to level 3, and a completed higher credential under a lower declared degree is also `unknown`. Both fail closed.
- `possibleLocalDates` covers UTC−12..+14, which is correct for every real timezone.

## 5. What is needed for GO

1. Resolve **IND-08** in the production engine: detect a same-dimension contradiction with retained, unselected lines and return `requires_review` or `unknown`.
2. Resolve **IND-09**: a `deadline` rule with no programme binding must fail closed.
3. Resolve or formally retire IND-10, 11, 12, 16, 17 and 18 in the reference evaluator. For IND-17, also fix fixture V4-REG-014. If the owner accepts any of them as deferred, record that decision explicitly. A recommendation does not count as approval.
4. Fix 4.1 (server clock, or deciding clearly future expiries without one), with a regression test through `/api/evaluate`.
5. Get the owner's acceptance of 4.2, or narrow it.

No merge, deploy, production change or policy approval was made by this review.
