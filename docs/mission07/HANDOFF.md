# Mission 07 — Freebuff Integration Handoff (`BursYar-Mission07-Eligibility-V4`)

- **Repository**: `AfghanistanianHub/BursYar`
- **Target Integration Branch**: `work/rc-integration-2026-12-16` (PR #160)
- **Audit Checkpoint Reference**: Integration HEAD `9e256046e7d450f39e059406eae2474d943c22e8` / Main HEAD `36c853ccfaddbe82cef1a54d1feb913aaac6e9c1`
- **Export Timestamp**: `2026-12-18` (UTC)
- **Archive Name**: `BursYar-Mission07-Eligibility-V4.zip`
- **Ownership Boundary**: Zero modifications to existing `engine/*`, `src/*`, `tests/evaluation-kit.test.js`, `tests/helpers/evaluation-adapter.js`, or `tests/fixtures/evaluation/bursyar-evaluation-cases.json`. All five repository deliverables land in dedicated non-overlapping V4 paths.

---

## 1. Archive Manifest & Repository Paths

Extracting the repository paths from this archive into a clean checkout of `work/rc-integration-2026-12-16` adds exactly five new files with zero merge conflicts:

| Archive Path | Purpose |
| --- | --- |
| `docs/ELIGIBILITY-INTELLIGENCE-V4.md` | Full V4 specification: 19-case 4-way audit matrix (`BY-EVAL-001`–`BY-EVAL-019` + `PAIR-01`–`PAIR-03`), deep-dive diagnostics for the 6 unsupported-status cases and 5 additional domains, ISCED-F 2013 reviewed academic taxonomy slice, implementation-ready rule contracts, `RULE-01`–`RULE-13` policy register, and reference evaluator mapping. |
| `tests/fixtures/evaluation/v4-regression-fixtures.schema.json` | Draft 2020-12 JSON Schema enforcing synthetic-only fixtures, trilingual EN/FA/PS (`ltr`/`rtl`) parity, and immutable `unknown` semantics (`preservesUnknownSemantics: true`). |
| `tests/fixtures/evaluation/v4-regression-fixtures.json` | 30 synthetic trilingual regression fixtures (`V4-REG-001`–`V4-REG-030`) with positive examples, counterexamples, and defect reproductions across all 6 unsupported-status cases, all 5 additional domains, and `LIM-V4-01`. |
| `tests/helpers/v4-reference-evaluator.js` | Pure, offline, zero-dependency V4 reference evaluator (`evaluateV4Rule`, `usableProfileFactV4`, `DEFAULT_POLICY_FLAGS`, `isConflictingFact`) implementing every V4 rule contract and defect fix without weakening `unknown` or reading implicit `Date.now()`. |
| `tests/evaluation-v4-package.test.js` | Automated `node:test` verification suite validating Draft 2020-12 schema compliance, EN/FA/PS RTL parity, baseline fidelity on all 30 fixtures, reproducible baseline defects (`DEF-V4-01`–`DEF-V4-04`, `LIM-V4-01`), end-to-end execution of all 30 fixtures against `evaluateV4Rule` in both default fail-closed and policy-enabled modes, and unit edge cases. |
| `HANDOFF.md` | This Freebuff integration guide and exact Phase A / B / C implementation sequence (package metadata, outside PR tree unless desired). |
| `POLICY-DECISIONS.md` | Complete `RULE-01` through `RULE-13` policy decision register identifying every unresolved owner/product decision blocking Phase C transitions. |
| `VERIFICATION-RESULTS.md` | Fresh `2026-12-18` test and build verification results with exact commands, exit codes, and counts. |
| `SHA256SUMS` | SHA-256 checksums for all 8 files in the archive (`sha256sum -c SHA256SUMS`). |

---

## 2. Applying the Five Repository Files onto PR #160

From the root of a checked-out `work/rc-integration-2026-12-16` branch:

```bash
# 1. Verify archive integrity before extraction
mkdir -p /tmp/bursyar-v4-verify && unzip -q BursYar-Mission07-Eligibility-V4.zip -d /tmp/bursyar-v4-verify
(cd /tmp/bursyar-v4-verify && sha256sum -c SHA256SUMS)

# 2. Copy ONLY the five repository deliverables into the repo tree
cp /tmp/bursyar-v4-verify/docs/ELIGIBILITY-INTELLIGENCE-V4.md docs/
cp /tmp/bursyar-v4-verify/tests/fixtures/evaluation/v4-regression-fixtures.schema.json tests/fixtures/evaluation/
cp /tmp/bursyar-v4-verify/tests/fixtures/evaluation/v4-regression-fixtures.json tests/fixtures/evaluation/
cp /tmp/bursyar-v4-verify/tests/helpers/v4-reference-evaluator.js tests/helpers/
cp /tmp/bursyar-v4-verify/tests/evaluation-v4-package.test.js tests/

# 3. Verify all baseline & V4 checks pass before starting Phase A edits
node --test tests/evaluation-v4-package.test.js
npm run test:evaluation:kit
node --test verification/independent-evidence.test.mjs
npm run test:evaluation
node scripts/check-research.mjs
```

---

## 3. Non-Negotiable Integration Invariants

1. **Never weaken `unknown`**: `unknown` strictly means insufficient, unreviewed, ambiguous, conflicting, or unsupported evidence or policy. Never treat missing pre-deadline evidence as `not_met`, never guess missing fields, and never force fixture parity by loosening fail-closed gates.
2. **Pure offline determinism**: Every clock-dependent rule (`deadline`, `application_rounds`, `validityWindow` with `anchorKind: 'evaluation_date'`) must take an explicit caller-supplied ISO-8601 UTC `evaluationNow` string. If absent, return `unknown` (`missing_evaluation_clock`). Never call `Date.now()` inside rule evaluation.
3. **Preserve trilingual EN / Dari (`fa`) / Pashto (`ps`) & RTL parity**: All new reason codes, guidance strings, conditional follow-up prompts, and conflict disclosures must ship with EN (`ltr`), FA (`rtl`), and PS (`rtl`) localization.
4. **No new AI providers or real PII**: Keep Amazon Bedrock as the sole approved production AI provider; never add Gemini as a production provider; use only synthetic profiles/documents in tests.

---

## 4. Exact Phased Implementation Sequence (Phases A, B, and C)

### Phase A — Defect Hardening (Zero Policy Risk — Implement Immediately)

Phase A fixes confirmed baseline defects and parameter gaps without altering any unresolved product-policy behavior.

| Step | ID | Target File(s) | Exact Change (Reference Helper in `v4-reference-evaluator.js`) | Acceptance Gate |
| --- | --- | --- | --- | --- |
| **A1** | `DEF-V4-01` | `engine/eligibility.js` (`usableProfileFact`, lines 15–27) | Reject `verificationStatus` in `['unreviewed','missing','pending','rejected','conflicting','disputed']` and `readability` in `['illegible','partial']`, plus `isConflictingFact(f)` checks (`usableProfileFactV4`, `isConflictingFact`). Preserve usability of `verificationStatus: 'not_verified'` when `reviewStatus` is user-confirmed and `requireVerified !== true`. | `usableProfileFact` returns `null` for `unreviewed`, `missing`, `pending`, `illegible`, `partial`; `verification/independent-evidence.test.mjs` stays 41/41 green. |
| **A2** | `DEF-V4-04` | `tests/evaluation-kit.test.js` (lines 118–120) & `tests/helpers/evaluation-adapter.js` (lines 16, 22, 32) | Seed `beforeCase.existingPrepPlan` entries where `relatedToRequirement === false` into `createPlanRecord` via `addTask(record, {title, state}, {now, id: task.taskId})` and assert task preservation via `tasksOf(updated)` instead of `updated.plan.steps`. (`src/plan-record.js` already preserves 2/2 tasks.) | `npm run test:evaluation:kit` reports `2/2` preserved unrelated task IDs on `PAIR-01`, `PAIR-02`, and `PAIR-03`. |
| **A3** | `LIM-V4-01` | `engine/eligibility.js` (`ielts_academic`, `toefl_ibt`, lines 64–95) | Add optional per-section `sectionMins` (`toefl_ibt`) and `bandMins` (`ielts_academic`) maps alongside `eachSectionMin`/`eachBandMin`, taking `Math.max(eachMin, perSectionMin)` when both are present (`evaluateToefl`, `evaluateIelts`). Update `evaluation-adapter.js` for `BY-EVAL-002` to emit `sectionMins: { writing: 22 }`, `eachSectionMin: 0`. | `V4-REG-024` (`Total 91, S=21, W=23`) returns `met`; `Total 91, S=23, W=21` returns `not_met`; `BY-EVAL-002` remains `not_met`. |
| **A4** | `RULE-02` / `RULE-03` payload | `engine/deterministic.js` | When `rule.conflicting === true` and `Array.isArray(rule.conflictingSources)`, preserve the full `conflictingSources[]` array on the returned requirement result instead of truncating to a single `sourceExcerpt`; likewise preserve `conflictingEvidenceCount` / `conflicts[]` when `isConflictingFact` triggers. | `V4-REG-021` and `V4-REG-027` return `unknown` with conflict count `2` surfaced for UI/PathFinder rendering. |

### Phase B — Provenance & Validity Hardening (Coordinate Existing Synthetic Tests)

Phase B closes the two false-`met` risks (`DEF-V4-02` and `DEF-V4-03`). Because some pre-existing synthetic tests in the repo pass `user_declared` for `languageExemption` or omit `testDate` on `languageTest`, coordinate updates to those test fixtures explicitly in the same PR review.

| Step | ID | Target File(s) | Exact Change (Reference Helper in `v4-reference-evaluator.js`) | Acceptance Gate |
| --- | --- | --- | --- | --- |
| **B1** | `DEF-V4-02` | `engine/deterministic.js` (`documented_exemption`, line 60) | Gate `documented_exemption` via `usableProfileFactV4` with `allowedOrigins: ['document_extracted', 'issuer_verified']` when `requireDocumentedOrigin !== false`, plus optional `requireVerifiedStatus: true` (`evaluateDocumentedExemption`). Reject `user_declared` claims as `unknown` (`unverified_exemption_claim`). Attach `conditionality: 'conditional_followup_required'` and `followUpConditions` when `postExemptionObligation` is present. | `V4-REG-019` (`BY-EVAL-014` self-report) changes from baseline false-`met` to `unknown`; `V4-REG-020` (`BY-EVAL-015`) returns `met` with `conditionality: 'conditional_followup_required'` and `followUpConditions: ['english_placement_interview']`. |
| **B2** | `DEF-V4-03` | `engine/profile-schema.js` (lines 1, 18, 20–21) & `engine/eligibility.js` (`ielts_academic`, `toefl_ibt`) | Accept optional ISO `YYYY-MM-DD` `testDate` inside `languageTest` schema (`validProfileValue('languageTest')`). Add `checkValidityWindow` + `subtractCalendarMonths` to `ielts_academic` and `toefl_ibt` when `rule.validityWindow` is specified. Missing `testDate` or missing `anchorDate` MUST fail closed to `unknown`; expired `testDate` returns `not_met` (`test_score_expired`). | `V4-REG-016` (expired IELTS) changes from baseline false-`met` to `not_met`; `V4-REG-023` (undated IELTS) changes from baseline false-`met` to `unknown`; `V4-REG-017` (`BY-EVAL-001`) returns `met`. |

### Phase C — Policy-Gated V4 Rule Types (After Owner Sign-Off on `RULE-06`–`RULE-13`)

Do **not** enable policy-flagged `met`/`not_met` transitions in Phase C until the corresponding rule in `POLICY-DECISIONS.md` is explicitly signed off by the project owner. All rules ship fail-closed by default (`DEFAULT_POLICY_FLAGS`).

| Step | Policy Gate | Target File(s) | Exact Rule Contract(s) & Reference Helper | Target Cases Unlocked |
| --- | --- | --- | --- | --- |
| **C1** | `RULE-07` | `engine/profile-schema.js`, `engine/eligibility.js`, `engine/deterministic.js` | Add `fieldOfStudy` profile fact + versioned ISCED-F 2013 reviewed taxonomy table + `field_of_study` rule (`evaluateFieldOfStudy`). Free-text/unmapped titles stay `unknown`. | `BY-EVAL-008`, `V4-REG-001`–`003`. |
| **C2** | `RULE-01`, `RULE-08` | `engine/profile-schema.js`, `engine/eligibility.js`, `engine/deterministic.js` | Add `targetTrack` + `greTest` facts and `gre_score` + `track_scoped_rule` (`evaluateGreScore`, `evaluateTrackScopedRule`). Mere missing GRE stays `unknown`; declared unavailability returns `not_met` ONLY when `policyFlags.allowDeclaredUnavailabilityNotMet === true` AND `noSubstitution === true` AND valid `submissionCutoff`. | `BY-EVAL-011`, `BY-EVAL-012`, `V4-REG-004`–`006`. |
| **C3** | `RULE-09` | `engine/profile-schema.js`, `engine/eligibility.js`, `engine/deterministic.js` | Add `nationality` (strict ISO 3166-1 alpha-2, NEVER derived from `educationCountry`) + `workExperience` periods and `nationality_group_track` + `work_experience` + `mergedExperienceMonths` + `derivedBenefits` (`evaluateNationalityGroupTrack`, `evaluateWorkExperience`). Fee waivers emit as `derivedBenefits`, never as pass/fail gates. | `BY-EVAL-009`, `BY-EVAL-013`, `V4-REG-007`–`009`. |
| **C4** | `RULE-10`, `RULE-11` | `engine/profile-schema.js`, `engine/deterministic.js`, UI/PathFinder adapters | Add `applicationSubmission` + `applicantCohort` facts, explicit `evaluationNow` parameter to `evaluateReviewedScholarship`, extended `deadline` (explicit `not_submitted` expiry), and `application_rounds` (`evaluateDeadline`, `evaluateApplicationRounds`). Keep `windowStatus: 'open'` strictly separate from `submissionComplete: false` (`RULE-11`). | `BY-EVAL-016`, `BY-EVAL-017`, `BY-EVAL-018`, `V4-REG-010`–`013`. |
| **C5** | `RULE-06` | `engine/profile-schema.js`, `engine/deterministic.js` | Add `documentAuthentication` fact + `document_authentication_constraint` (`evaluateDocumentAuthentication`). Gated behind `policyFlags.allowDeclaredUnavailabilityNotMet` + `waiverPolicy: 'explicitly_prohibited'` + empty `acceptedSubstitutes`. Never recommend `excludedSubstitutes`. | `BY-EVAL-019`, `V4-REG-014`–`015`. |
| **C6** | `RULE-03`, `RULE-12`, `RULE-13` | `engine/deterministic.js`, `engine/afghan-qualification.js`, `engine/profile-schema.js` | Add `conditional_admission_gate` (`evaluateConditionalAdmissionGate`), `precedenceConfirmation` guard for resolved official conflicts (`evaluateV4Rule`), and `pathway_routing` separating `directStatus`, `preparatoryStatus`, and `fundingCoversPreparatory` (`evaluatePathwayRouting`). | `BY-EVAL-010` (resolved), `V4-REG-018`, `021`–`022`, `025`–`030`. |
| **C7** | Final Validation | `tests/evaluation-kit.test.js`, `tests/evaluation-v4-package.test.js`, `tests/helpers/evaluation-adapter.js` | Wire `evaluation-adapter.js` to the integrated engine, retire the 6 `KNOWN_STATUS_MISMATCHES` once Phase C policies are approved, and verify all 30 V4 fixtures (`V4-REG-001`–`V4-REG-030`) directly against the production deterministic engine without weakening `unknown` or any existing test. | 19/19 kit status match + 30/30 V4 fixtures green + 41/41 independent-evidence + 60/60 `test:evaluation` + `npm run build` green. |
