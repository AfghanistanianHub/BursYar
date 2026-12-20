# Mission 15 — Final Independent Audit Remediation

Integration baseline: PR #182 (`work/rc-final-2026-12-19`) at `60dfb0482c898ecaeaeb8c11f05b07b8aeeac662`.
Audit branch reviewed: `claude/jolly-bohr-84w0q8` at `50cdd8d`.
Scope: resolve the requested IND-01..IND-04, FIN-01..FIN-05 and policy-safety findings only. No merge, deploy, credential revocation, policy approval or unrelated functionality.

## Defect-to-test mapping

All focused tests are in `tests/mission15-audit-regressions.test.js`. Existing regression suites were updated only where recorded policy/fail-closed behavior changed.

| Finding | Change | Production location | Focused test |
| --- | --- | --- | --- |
| IND-01 | Reject a professional Afghan MD/DVM credential recorded as `doctorate` before any definitive degree comparison; fail closed with `conflicting_or_ambiguous`. | `engine/eligibility.js` (`credentialDegreeConflict`, `minimum_degree`) | `IND-01: professional Afghan MD/DVM entered as doctorate cannot satisfy a master minimum` |
| IND-02 | Reject `class_14_vocational` and other non-academic credentials recorded as `bachelor`; fail closed instead of returning `met`/`not_met`. | `engine/eligibility.js` (`credentialDegreeConflict`, `minimum_degree`) | `IND-02: Class 14 vocational diploma and other non-academic credentials cannot satisfy a bachelor minimum` |
| IND-03 | Cross-check credential/completion against the declared degree level; Grade 12 vs bachelor, same-level in-progress/interrupted, unreadable credential facts and awarded higher credentials on lower awards fail closed. | `engine/eligibility.js` (`credentialDegreeConflict`, `minimum_degree`) | `IND-03: Grade 12 contradicting a declared bachelor fails closed, and same-level partial study stays ambiguous` |
| IND-04 | Enforce stored `testExpiry` on IELTS/TOEFL only with an explicit clock and decidable local date. Expired verified evidence returns `not_met/test_score_expired`; unverified expiry returns `unknown/unverified_test_expiry`; missing clock returns `unknown/evaluation_clock_unavailable`. Failed thresholds keep `test_thresholds_not_met` precedence. | `engine/eligibility.js` (`testExpiryCheck`, IELTS/TOEFL evaluation) | `IND-04: stored testExpiry is enforced without turning unverified or clockless evidence into rejection` |
| FIN-01 | An evaluation-date validity boundary without a reviewed timezone checks all possible UTC-12..UTC+14 calendar dates and returns `unknown/unresolved_validity_timezone` when they disagree. Reviewed timezone uses local date; zone-independent results remain definitive. | `engine/eligibility.js` (`possibleLocalDates`, `validityCheck`) | `FIN-01: an unspecified timezone at an evaluation-date validity boundary fails closed` |
| FIN-02 | Validate `calendar` / `startCalendar` / `endCalendar`; convert explicit Solar Hijri dates to Gregorian; reject pre-1900 Gregorian dates and calendar-ambiguous ISO dates instead of reading SH as Gregorian. | `engine/eligibility.js` (`solarHijriToGregorian`, `normalizeEmploymentPeriod`) | `FIN-02: calendar identity is validated and Solar Hijri dates are never read as Gregorian employment` |
| FIN-03 | Normalise each employment period before merging intervals, so the same post in Gregorian and Solar Hijri overlaps and is counted once. | `engine/eligibility.js` (`normalizeEmploymentPeriod`, `mergedExperienceDuration`) | `FIN-03: duplicate employment periods across calendars merge once and are not double-counted` |
| FIN-04 | Completeness flags (`historyComplete`, `complete`, `completeness`) are usable only on `document_extracted`/`issuer_verified` histories with `verificationStatus: 'verified'`. Self-declared, spoofed-verified or unverified histories stay `unknown/incomplete_work_experience_history`. | `engine/eligibility.js` (`evaluateWorkExperience`) | `FIN-04: self-declared completeness flags alone never justify a short-history rejection` |
| FIN-05 | Sum merged whole calendar months plus leftover days. Aligned whole-month histories keep the existing exact comparison. Non-aligned histories use only universal bounds: `< minimum*28` = `not_met`, `>= minimum*31` = `met`, in-between = `unknown/employment_duration_policy_unresolved`. | `engine/eligibility.js` (`mergedExperienceDuration`, `evaluateWorkExperience`) | `FIN-05: duration adds contiguous monthly contracts without an unapproved month-counting policy` |
| RULE-10 policy safety | Reference evaluator default `allowUnsubmittedExpiredDeadlineNotMet` changed from `true` to `false`; V4-REG-010 and V4-REG-013 defaults now `unknown`, policy-enabled outcomes unchanged. | `tests/helpers/v4-reference-evaluator.js`, `tests/fixtures/evaluation/v4-regression-fixtures.json` | `RULE-10 default is off and the reference evaluator is marked non-authoritative`; `only the two documented RULE-10 fixture defaults changed; policy-enabled outcomes remain not_met`; existing `tests/evaluation-v4-package.test.js` |
| Reference authority | Reference evaluator header marks it **NON-AUTHORITATIVE TEST REFERENCE** and exports `V4_REFERENCE_AUTHORITY = 'non-authoritative'`; production modules must not import it. | `tests/helpers/v4-reference-evaluator.js` | `RULE-10 default is off and the reference evaluator is marked non-authoritative`; `production modules never import the non-authoritative V4 reference evaluator` |
| Mixed thresholds (LIM-V4-01 / audit A-1) | Acknowledged in `engine/eligibility.js` and V4 docs: when uniform and per-section/band minima coexist, `Math.max` applies the stricter value per component; invalid or wrong-family shapes fail closed. | `engine/eligibility.js` (`thresholds`) | `Math.max applies the stricter of uniform and per-section thresholds (LIM-V4-01 / audit A-1)` |
| Unreachable latent rules / Phase C | Guard tests confirm no `work_experience`/`workExperience`/`validityWindow` in default catalog, compiler output, profile schema, staged claims or profile merges; unapproved Phase C types stay `unknown` in production. | `engine/default-catalog.js`, `engine/compiler.js`, `engine/profile-schema.js`, `engine/profile-staging.js`, `engine/deterministic.js` | `production catalog, compiler and writable profile paths cannot emit work_experience or validityWindow`; `unapproved Phase C rule types remain disabled in production` |

## Explicitly documented fixture corrections

Only two fixture expectations changed, both in `tests/fixtures/evaluation/v4-regression-fixtures.json`:

- `V4-REG-010` (`deadline_passed_unsubmitted`): `expected.v4DefaultStatus` changed `not_met` -> `unknown` because the unresolved RULE-10 flag default is now `false`.
- `V4-REG-013` (`all_eligible_rounds_closed`): `expected.v4DefaultStatus` changed `not_met` -> `unknown` for the same reason.

`policyFlagsRequiredForTarget.allowUnsubmittedExpiredDeadlineNotMet = true`, `v4PolicyEnabledStatus = not_met`, `v4ReasonCode`, schema and all other fixtures are unchanged. `V4-REG-011` already defaulted to `unknown` because submission state is not explicit.

## Reference evaluator alignment and remaining audit cases

The test reference evaluator also mirrors the IND/FIN safety fixes so V4 fixture and edge tests do not contradict production. It remains non-authoritative. The independent audit script's additional cases outside Mission 15's requested set (IND-08, IND-09, IND-10..12, IND-16..18) still fail in the reference or production code where those unapproved transitions or out-of-scope defects remain; they are intentionally not converted into approvals or expanded here. Phase C transitions remain disabled in production.

## Verification

Environment: Node v24.22.1, npm 11.19.1; Temurin JDK 21.0.5 and local Playwright chromium-headless-shell libraries/fontconfig supplied outside the repository. No merge, deploy or production change was performed.

| Command | Exit | Result |
| --- | --- | --- |
| `BURSYAR_ROOT="$PWD" node --test .audit-tmp/audit/mission11/final-regressions.audit.mjs` | 0 | 7/7 pass (FIN-01..07) |
| `BURSYAR_ROOT="$PWD" node --test .audit-tmp/audit/mission11/independent-regressions.audit.mjs` | 0 | 13/21 pass, 8 failures outside the requested IND-01..04/FIN-01..05 set: IND-08, IND-09, IND-10, IND-11, IND-12, IND-16, IND-17, IND-18. All required IND-01..04 and IND-13..15, IND-19..20, POLICY-GUARD pass. |
| `node --test tests/mission15-audit-regressions.test.js tests/evaluation-v4-package.test.js tests/evaluation-v4-adversarial.test.js tests/mission10-v4-safety.test.js tests/journey-real-paths.test.js` | 0 | 58 pass, 0 fail, 0 skipped (15 focused Mission 15 tests) |
| `npm test` | 0 | 1161 tests: 1156 pass, 0 fail, 5 skipped; research gate: 13 rows, 0 overdue |
| `npm run test:evaluation:kit` | 0 | 5 pass, 0 fail |
| `npm run test:evaluation` | 0 | 60 offline checks passed (`passed: true`, no live Meta) |
| `npm run build` | 0 | Production build passed in 6.76s |
| `npm run test:emulator` | 0 | 58 checks passed (Auth + Firestore emulator) |
| `npm run test:auth-emulator` | 0 | 40 checks passed |
| `npm run test:ocr` | 0 | Real OCR integration passed (PDF/image/manual recovery/privacy/no CDN) |
| `npm run test:auth-browser` | 0 | 102 checks, 39 screenshots, 24 axe scans, en/fa/ps phone + desktop |
| `npm run test:browser` | 0 | 15 cases, 0 failures, wall 253s, en/fa/ps x widths, axe |
| `node verification/public-route-matrix.mjs` | 0 | 4 routes x 3 locales x 6 widths, 72 screenshots, WCAG 2.2 AA automated axe and keyboard/reflow/reduced-motion checks |

Note: the independent audit script still reports its out-of-scope cases (listed above) as failures; those cases were not part of Mission 15's requested defect set, and unapproved Phase C transitions remain disabled in production. Hosted Vercel/Render preview, live Meta, real screen-reader testing and production deployment were not run.
