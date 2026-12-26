# Mission 10 Integration Notes (`#179` → `#177` → `work/rc-integration-2026-12-16`)

## Branch order

1. `review/mission07-v4-intake-2026-12-18` (`#177`) is the intake review branch.
2. `work/mission09-v4-reference-hardening` (`#179`) contains `#177` (`de9e10e`) plus reference-evaluator hardening (`d0172b4`).
3. This integration branch merges `#179` into `work/mission10-production-v4-integration` (`f2e8400`).

## Merge resolution

- Only conflict: `tests/evaluation-v4-package.test.js` around the `DEF-V4-03` / `LIM-V4-01` block.
- Resolution keeps the hardened Phase A/B assertions from `f2e8400` and the reference-evaluator, schema, trilingual and adversarial coverage from `#179`.
- `V4-REG-023`, `V4-REG-037`, `V4-REG-039` and `V4-REG-055` recorded `baselineEngineStatus: "met"` in `#177/#179` because those fixtures were written against the pre-hardening engine. The hardened `f2e8400` engine returns `unknown` for all four (`missing_test_date` / `unsupported_test_rule`). Their `expected.v4DefaultStatus` is already `unknown`; only the baseline metadata was aligned.
- `V4-REG-024` (LIM-V4-01) combines `eachSectionMin` with `sectionMins: {writing: 22}`. `engine/eligibility.js` previously rejected any rule that set both, so the fixture failed on the baseline engine. `thresholds()` now applies `Math.max(uniform, perSection)` as documented in `docs/ELIGIBILITY-INTELLIGENCE-V4.md` §5.8 / LIM-V4-01. Invalid maps still return `unknown`.

## Phase C gating

- `work_experience` (`RULE-09`) is implemented in `#180` (`engine/eligibility.js`, `evaluateWorkExperience`) with fail-closed handling for incomplete histories, ambiguous hours, unreviewed evidence and future dates.
- All other Phase C rule types (`field_of_study`, `gre_score`, `nationality_group_track`, `document_authentication_constraint`, `conditional_admission_gate`, `pathway_routing`, `derivedBenefits`, `application_rounds`, `not_submitted`) remain unimplemented/disabled. `validRequirement()` only accepts `minimum_degree`, `ielts_academic`, `boolean_exclusion`, `minimum_gpa`, `toefl_ibt`, `work_experience`.
- No Phase C transition is enabled beyond the already-implemented `work_experience` gate; enabling the remaining rules requires explicit owner approval.

## Verification (integration worktree)

- `npm run test:evaluation` — 60/60 checks pass.
- `node --test tests/evaluation-v4-package.test.js tests/evaluation-v4-adversarial.test.js tests/evaluation-kit.test.js tests/mission10-v4-safety.test.js engine/deterministic.test.js tests/synthetic-applicant-profiles.test.js` — 57/57 pass.
