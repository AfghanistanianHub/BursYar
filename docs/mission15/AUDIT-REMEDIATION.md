# Mission 15 — Final Independent Audit Remediation

Integration baseline: PR #182 (`work/rc-final-2026-12-19`) at `60dfb0482c898ecaeaeb8c11f05b07b8aeeac662`.
Audit branch reviewed: `claude/jolly-bohr-84w0q8` at `50cdd8d`.
Audited implementation commit: `3719afcfba68ae0a03b9576bee681354331e1faf` (PR #184). Review follow-ups 4.1 and 4.2 are on separate branch `fix/mission15-review-4-1-4-2`, based on PR #184 head `355a803`; PR #184 and `main` were not changed.
Scope: resolve the requested IND-01..IND-04, FIN-01..FIN-05 and policy-safety findings, the follow-up production fixes for IND-08 and IND-09, and the remaining non-authoritative reference-evaluator cases IND-10, IND-11, IND-12, IND-16, IND-17 and IND-18. No merge, deploy, credential revocation, policy approval, Phase C transition or production infrastructure change.

## Defect-to-test mapping

All focused tests are in `tests/mission15-audit-regressions.test.js`. Existing regression suites were updated only where recorded policy/fail-closed behavior changed.

| Finding | Change | Production location | Focused test |
| --- | --- | --- | --- |
| IND-01 | Reject a professional Afghan MD/DVM credential recorded as `doctorate` before any definitive degree comparison; fail closed with `conflicting_or_ambiguous`. | `engine/eligibility.js` (`credentialDegreeConflict`, `minimum_degree`) | `IND-01: professional Afghan MD/DVM entered as doctorate cannot satisfy a master minimum` |
| IND-02 | Reject `class_14_vocational` and other non-academic credentials recorded as `bachelor`; fail closed instead of returning `met`/`not_met`. | `engine/eligibility.js` (`credentialDegreeConflict`, `minimum_degree`) | `IND-02: Class 14 vocational diploma and other non-academic credentials cannot satisfy a bachelor minimum` |
| IND-03 | Cross-check credential/completion against the declared degree level; Grade 12 vs bachelor, same-level in-progress/interrupted, unreadable credential facts and awarded higher credentials on lower awards fail closed. | `engine/eligibility.js` (`credentialDegreeConflict`, `minimum_degree`) | `IND-03: Grade 12 contradicting a declared bachelor fails closed, and same-level partial study stays ambiguous` |
| IND-04 | Enforce stored `testExpiry` on IELTS/TOEFL only with an explicit clock and decidable local date. Expired verified evidence returns `not_met/test_score_expired`; unverified expiry returns `unknown/unverified_test_expiry`; missing clock returns `unknown/evaluation_clock_unavailable`. Failed thresholds keep `test_thresholds_not_met` precedence. | `engine/eligibility.js` (`testExpiryCheck`, IELTS/TOEFL evaluation) | `IND-04: stored testExpiry is enforced without turning unverified or clockless evidence into rejection` |
| IND-08 | Scan all complete source lines for a stricter same-dimension threshold (degree, IELTS, TOEFL, GPA) not selected by the model. The selected weaker rule becomes `ambiguous: true` with `compilerStatus: 'requires_review'` and a contradiction entry; a weaker unselected line does not block a stricter selected rule. | `engine/compiler.js` (`stricterThreshold`, complete-line scan) | `IND-08: a stricter unselected line on the same page forces review of the selected threshold` |
| IND-09 | Require an explicit non-empty `submissionProgrammeId` on every `deadline` rule and an exact matching `programmeId` on the receipt. Unbound rules return `unknown` for every receipt; bound rules still return `met`/`not_met` for matching receipts and reject missing or mismatched bindings. | `engine/deterministic.js` (`deadline`) | `IND-09: a deadline rule without a programme binding accepts no submission receipt` |
| FIN-01 | An evaluation-date validity boundary without a reviewed timezone checks all possible UTC-12..UTC+14 calendar dates and returns `unknown/unresolved_validity_timezone` when they disagree. Reviewed timezone uses local date; zone-independent results remain definitive. | `engine/eligibility.js` (`possibleLocalDates`, `validityCheck`) | `FIN-01: an unspecified timezone at an evaluation-date validity boundary fails closed` |
| FIN-02 | Validate `calendar` / `startCalendar` / `endCalendar`; convert explicit Solar Hijri dates to Gregorian; reject pre-1900 Gregorian dates and calendar-ambiguous ISO dates instead of reading SH as Gregorian. | `engine/eligibility.js` (`solarHijriToGregorian`, `normalizeEmploymentPeriod`) | `FIN-02: calendar identity is validated and Solar Hijri dates are never read as Gregorian employment` |
| FIN-03 | Normalise each employment period before merging intervals, so the same post in Gregorian and Solar Hijri overlaps and is counted once. | `engine/eligibility.js` (`normalizeEmploymentPeriod`, `mergedExperienceDuration`) | `FIN-03: duplicate employment periods across calendars merge once and are not double-counted` |
| FIN-04 | Completeness flags (`historyComplete`, `complete`, `completeness`) are usable only on `document_extracted`/`issuer_verified` histories with `verificationStatus: 'verified'`. Self-declared, spoofed-verified or unverified histories stay `unknown/incomplete_work_experience_history`. | `engine/eligibility.js` (`evaluateWorkExperience`) | `FIN-04: self-declared completeness flags alone never justify a short-history rejection` |
| FIN-05 | Sum merged whole calendar months plus leftover days. Aligned whole-month histories keep the existing exact comparison. A single continuous non-aligned period uses universal bounds: `< minimum*28` = `not_met`, `>= minimum*31` = `met`. Separate periods never use summed-day `met`; in-between or multi-period day aggregation returns `unknown/employment_duration_policy_unresolved`. | `engine/eligibility.js` (`mergedExperienceDuration`, `evaluateWorkExperience`) | `FIN-05: duration adds contiguous monthly contracts without an unapproved month-counting policy`; `Review 4.2: day aggregation does not create met across separate periods under RULE-09` |
| RULE-10 policy safety | Reference evaluator default `allowUnsubmittedExpiredDeadlineNotMet` changed from `true` to `false`; corrected V4-REG-010 and V4-REG-013 defaults are `unknown`, policy-enabled outcomes unchanged. | `tests/helpers/v4-reference-evaluator.js`, `tests/fixtures/evaluation/v4-regression-expectation-corrections.json` | `historical V4 fixture expectations stay intact; corrected expectations are layered separately`; existing `tests/evaluation-v4-package.test.js` |
| Reference authority | Reference evaluator header marks it **NON-AUTHORITATIVE TEST REFERENCE** and exports `V4_REFERENCE_AUTHORITY = 'non-authoritative'`; production modules must not import it. | `tests/helpers/v4-reference-evaluator.js` | `RULE-10 default is off and the reference evaluator is marked non-authoritative`; `production modules never import the non-authoritative V4 reference evaluator` |
| Mixed thresholds (LIM-V4-01 / audit A-1) | Acknowledged in `engine/eligibility.js` and V4 docs: when uniform and per-section/band minima coexist, `Math.max` applies the stricter value per component; invalid or wrong-family shapes fail closed. | `engine/eligibility.js` (`thresholds`) | `Math.max applies the stricter of uniform and per-section thresholds (LIM-V4-01 / audit A-1)` |
| Unreachable latent rules / Phase C | Guard tests confirm no `work_experience`/`workExperience`/`validityWindow` in default catalog, compiler output, profile schema, staged claims or profile merges; unapproved Phase C types stay `unknown` in production. | `engine/default-catalog.js`, `engine/compiler.js`, `engine/profile-schema.js`, `engine/profile-staging.js`, `engine/deterministic.js` | `production catalog, compiler and writable profile paths cannot emit work_experience or validityWindow`; `unapproved Phase C rule types remain disabled in production` |

## Reference evaluator follow-ups (IND-10, IND-11, IND-12, IND-16, IND-17, IND-18)

The V4 reference evaluator remains a **non-authoritative test helper**. Production Phase C types (`field_of_study`, `gre_score`, `track_scoped_rule`, `nationality_group_track`, `application_rounds`, `document_authentication_constraint`, `conditional_admission_gate`, `pathway_routing`) stay disabled and return `unknown` in production. No policy flag was enabled or weakened.

| Finding | Reference-evaluator change | Focused test |
| --- | --- | --- |
| IND-10 | With an explicit evaluation clock, an in-progress conditional admission whose expected completion date is past, or whose award cutoff has passed, returns `unknown/conditional_completion_date_passed`. | `IND-10: stale in-progress award cutoff fails closed in the reference evaluator` |
| IND-11 | Pathway routing requires documented/verified credential and completion facts and confirmed institution recognition unless recognition is explicitly marked not required. Self-declared Grade 12 or an unstated recognition requirement cannot produce funded preparatory `met`. | `IND-11: unstated recognition and self-declared Grade 12 cannot fund a preparatory pathway` |
| IND-12 | A funded preparatory `met` requires a non-empty valid `followUpConditions` list; an empty or malformed list returns `unknown/incomplete_conditional_followup_obligations`. | `IND-12: funded preparatory met without follow-up obligations fails closed` |
| IND-16 | A submitted receipt that names a programme, scholarship or cycle cannot satisfy a rule that declares no bindings; it returns `unknown/submission_binding_mismatch`. | `IND-16: an unbound deadline rule rejects a submitted receipt that names another scholarship` |
| IND-17 | A policy-gated non-waivable authentication `not_met` requires documented or issuer-verified provenance. `user_declared` with `verificationStatus: 'verified'` returns `unknown/unverified_authentication_evidence`; verified evidence with the policy flag still returns `not_met`. | `IND-17: a self-report cannot spoof verified provenance to unlock a policy-gated not_met` |
| IND-18 | A conditional admission `met` requires documented/verified completion, credential, expected-completion date and required interim transcript facts. Self-declared facts return `unknown/unverified_conditional_evidence`. | `IND-18: a conditional offer gate cannot be met entirely from self-declared facts` |

## Historical fixture expectations and corrected expectations

`tests/fixtures/evaluation/v4-regression-fixtures.json` keeps its historical expectations unchanged from the PR #182 baseline (`60dfb04`). Corrected expectations are stored separately in `tests/fixtures/evaluation/v4-regression-expectation-corrections.json` and applied by `tests/helpers/v4-fixture-expectations.js`. The helper verifies that each historical value still matches before applying the corrected value.

| Fixture | Historical expectation | Corrected expectation | Reason |
| --- | --- | --- | --- |
| `V4-REG-010` | `v4DefaultStatus: not_met` | `v4DefaultStatus: unknown` | RULE-10 default is off; policy-enabled `not_met` remains unchanged. |
| `V4-REG-013` | `v4DefaultStatus: not_met` | `v4DefaultStatus: unknown` | RULE-10 default is off; policy-enabled `not_met` remains unchanged. |
| `V4-REG-014` | `v4PolicyEnabledStatus: not_met`, `v4ReasonCode: non_waivable_authentication_unavailable` | `v4PolicyEnabledStatus: unknown`, `v4ReasonCode: unverified_authentication_evidence` | IND-17: `user_declared` + `verificationStatus: verified` is impossible provenance and cannot unlock a policy-gated `not_met`. |
| `V4-REG-050` (`ADV-01` deadline conflict) | `baselineEngineStatus: met` | `baselineEngineStatus: unknown` | IND-09: production deadline rules now require an explicit programme binding, so the unbound deadline fails closed. `v4DefaultStatus` and `v4PolicyEnabledStatus` remain `unknown`. |

`policyFlagsRequiredForTarget.allowUnsubmittedExpiredDeadlineNotMet = true`, `v4PolicyEnabledStatus = not_met` for RULE-10 fixtures, schema and all other historical expectations are unchanged. Existing synthetic deadline tests in `engine/deterministic.test.js`, `tests/synthetic-applicant-profiles.test.js` and `verification/independent-evidence.test.mjs` now declare matching programme bindings; they previously relied on the removed unbound-receipt behavior.

## Verification

Environment: Node v24.22.1, npm 11.19.1; Temurin JDK 21.0.5 and local Playwright chromium-headless-shell libraries/fontconfig supplied outside the repository. No merge, deploy or production change was performed. The verified implementation commit is `3719afcfba68ae0a03b9576bee681354331e1faf`.

| Command | Exit | Result |
| --- | --- | --- |
| `BURSYAR_ROOT="$PWD" node --test .audit-tmp/audit/mission11/final-regressions.audit.mjs` | 0 | 7 pass, 0 fail (FIN-01..07) |
| `BURSYAR_ROOT="$PWD" node --test .audit-tmp/audit/mission11/independent-regressions.audit.mjs` | 0 | 21 pass, 0 fail (all IND cases and POLICY-GUARD) |
| `node --test tests/mission15-audit-regressions.test.js` | 0 | 23 pass, 0 fail, 0 skipped |
| `node --test tests/evaluation-v4-package.test.js` | 0 | 8 pass, 0 fail, 0 skipped |
| `node --test tests/evaluation-v4-adversarial.test.js` | 0 | 21 pass, 0 fail, 0 skipped |
| `node --test tests/mission15-audit-regressions.test.js tests/evaluation-v4-package.test.js tests/evaluation-v4-adversarial.test.js` | 0 | 52 pass, 0 fail, 0 skipped |
| `npm test` | 0 | 1169 tests: 1164 pass, 0 fail, 5 skipped; research gate: 13 shipped rows, 0 overdue as of 2026-12-20 |
| `npm run test:evaluation:kit` | 0 | 5 pass, 0 fail |
| `npm run test:evaluation` | 0 | 60 offline checks passed (`passed: true`, no live Meta) |
| `npm run build` | 0 | Production build passed in 8.84s |
| `npm run test:emulator` | 0 | 58 checks passed (Auth + Firestore emulator) |
| `npm run test:auth-emulator` | 0 | 40 checks passed |
| `npm run test:ocr` | 0 | Real OCR integration passed (PDF/image/manual recovery/privacy/no CDN) |
| `npm run test:auth-browser` | 0 | 102 checks, 39 screenshots, 24 axe scans, en/fa/ps phone + desktop |
| `npm run test:browser` | 0 | 15 cases, 0 failures, wall 244s, en/fa/ps x widths, axe |
| `node verification/public-route-matrix.mjs` | 0 | 4 routes x 3 locales x 6 widths, 72 screenshots, WCAG 2.2 AA automated axe and keyboard/reflow/reduced-motion checks |

## Review follow-up 4.1 and 4.2

- **4.1 `/api/evaluate` clock for stored future `testExpiry`:** `/api/evaluate` now passes an explicit server-side UTC `evaluationNow` into `evaluateReviewedScholarship`. The clock comes from `evaluationClock` (default `Date.now` in `createInferenceServer`) and a client-supplied body value is ignored. A stored future `testExpiry` returns `met`; after the expiry it returns `unknown/unverified_test_expiry` for user-declared data, while a verified past expiry still returns `not_met/test_score_expired`. Regression through the HTTP route: `Review 4.1: /api/evaluate uses an explicit server clock for a stored future testExpiry`.
- **4.2 P3 day aggregation under RULE-09:** the `>= minimumMonths × 31` day fallback now applies only to one continuous merged employment period. Separate periods that reach that day total without enough whole months return `unknown/employment_duration_policy_unresolved` instead of `met`. This is the conservative alternative to owner acceptance; no owner approval was recorded under RULE-09. The same guard is applied to the non-authoritative reference evaluator. Probes: two separate 16-day jobs against a 1-month minimum now return `unknown`, and 12 separate monthly contracts in `FIN-05` now return `unknown` (still not `not_met`). Regression: `Review 4.2: day aggregation does not create met across separate periods under RULE-09`.

### Follow-up branch verification

Branch `fix/mission15-review-4-1-4-2`, based on PR #184 head `355a803006bcdf025798d97a667ea011b69a7b36`.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test tests/mission15-audit-regressions.test.js tests/local-workflows.test.js tests/evaluation-v4-package.test.js tests/evaluation-v4-adversarial.test.js` | 0 | 55 pass, 0 fail, 0 skipped (25 mission15 tests) |
| `BURSYAR_ROOT="$PWD" node --test .work/audit/independent-regressions.audit.mjs` | 0 | 21 pass, 0 fail |
| `BURSYAR_ROOT="$PWD" node --test .work/audit/final-regressions.audit.mjs` | 0 | 7 pass, 0 fail |
| `npm test` | 0 | 1171 tests: 1166 pass, 0 fail, 5 skipped; research gate 13 shipped rows, 0 overdue as of 2026-12-20 |
| `npm run build` | 0 | Production build passed in 8.07s |

Note: unapproved Phase C transitions remain disabled in production. Hosted Vercel/Render preview, live Meta, real screen-reader testing and production deployment were not run.
