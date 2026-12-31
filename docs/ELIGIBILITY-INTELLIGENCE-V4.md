# Evidence-Grounded Eligibility Intelligence V4 — Evaluation & Handoff Package

- **Mission**: Mission 07 — Evidence-Grounded Eligibility Intelligence V4
- **Target Repository**: `AfghanistanianHub/BursYar`
- **Target Integration Branch**: `work/rc-integration-2026-12-16` (PR #160)
- **Audit Checkpoint Reference**: Integration HEAD `9e256046e7d450f39e059406eae2474d943c22e8` / Main HEAD `36c853ccfaddbe82cef1a54d1feb913aaac6e9c1` (workspace snapshot has no `.git` directory; verified directly against in-tree source and test suites on `2026-12-17`)
- **Delivery Target**: Freebuff (for reviewed integration into the existing deterministic engine)
- **Data Policy**: 100% synthetic profiles, scholarships, and documents. Zero real applicant PII. Zero paid inference or new AI providers.

---

## 1. Executive Summary & Core Invariants

This package audits the existing BursYar Evaluation Kit (19 synthetic cases, 3 reassessment pairs), `tests/evaluation-kit.test.js`, `tests/helpers/evaluation-adapter.js`, `engine/eligibility.js`, `engine/deterministic.js`, `engine/profile-schema.js`, `engine/afghan-qualification.js`, and `src/plan-record.js`.

### Non-Negotiable V4 Invariants

1. **`unknown` semantics are immutable.** `unknown` strictly means *insufficient, unreviewed, ambiguous, conflicting, or unsupported evidence or policy*—neither proven eligible (`met`) nor proven ineligible (`not_met`). Never force a fixture to match by weakening `unknown`, treating absent evidence as `not_met`, or guessing missing fields.
2. **Evidence provenance gates every rule.** A user self-report (`user_declared`) never proves issuer verification or satisfies a *documented* exemption. Unreviewed, missing, pending, disputed, rejected, illegible, or conflicting evidence must always fail closed to `unknown`.
3. **Pure offline determinism.** Every rule executes offline with zero network calls, zero LLM calls, and an explicit caller-supplied `evaluationNow` timestamp (never implicit `Date.now()` inside rule evaluation).
4. **Separation of orthogonal states.** Do not overload a single boolean `met` to mean incompatible things:
   - *Open application window* (`windowStatus: 'open'`) is distinct from *application submitted on time* (`submissionStatus: 'submitted_on_time'`).
   - *Derived track benefit* (e.g., automatic fee waiver) is distinct from an *eligibility gate*.
   - *Conditional application-stage clearance* (`conditionality: 'conditional_followup_required'`) is distinct from *unconditional completion*.
   - *Preparatory pathway eligibility* (`pathwayKind: 'preparatory'`) is distinct from *direct degree admission* (`pathwayKind: 'direct'`).
5. **File ownership & non-destructive delivery.** Existing engine modules and `tests/evaluation-kit.test.js` remain untouched in this delivery so Freebuff can review and integrate V4 without merge conflicts. All V4 contracts, schemas, fixtures, and executable baseline/invariant checks ship in dedicated V4 files:
   - `docs/ELIGIBILITY-INTELLIGENCE-V4.md` (this specification)
   - `tests/fixtures/evaluation/v4-regression-fixtures.schema.json` (Draft 2020-12 schema)
   - `tests/fixtures/evaluation/v4-regression-fixtures.json` (30 synthetic trilingual `en`/`fa`/`ps` regression cases, counterexamples & defect reproductions)
   - `tests/helpers/v4-reference-evaluator.js` (pure offline, zero-dependency V4 reference evaluator implementing every V4 rule contract)
   - `tests/evaluation-v4-package.test.js` (automated verification suite validating baseline fidelity, defect reproductions, and all 30 fixtures against the V4 reference evaluator)

---

## 2. Confirmed Baseline Defects (Reproduced Against Existing Code)

Four concrete defects were confirmed by direct code audit and reproduced in `tests/evaluation-v4-package.test.js`. None of the six known unsupported-status mismatches (`BY-EVAL-008`, `012`, `013`, `017`, `018`, `019`) is caused by a silent false-`met` bug—the baseline engine properly fails closed to `unknown` on all six. However, the audit uncovered **three genuine engine defects** affecting evidence gating and validity windows, plus **one test-harness lag** affecting all three reassessment pairs, plus **one rule-parameter limitation** on `toefl_ibt`:

| Defect ID | Location | Classification | Reproducible Behavior | Required Freebuff Fix |
| --- | --- | --- | --- | --- |
| **DEF-V4-01** | `engine/eligibility.js:15-27` (`usableProfileFact`) | **Confirmed engine defect** | Rejects `verificationStatus` only for `['rejected','conflicting','disputed']`, omitting `'unreviewed'`, `'missing'`, and `'pending'`. A `document_extracted` fact with `{ verificationStatus: 'unreviewed' }` (or `'missing'`) and no `reviewStatus` passes into rule evaluation instead of returning `null`. Also ignores `readability: 'illegible' \| 'partial'`. (Explains why `evaluation-adapter.js:260` had to inject a synthetic `reviewStatus: 'pending'` on `BY-EVAL-003`.) | Extend `usableProfileFact` to reject `verificationStatus` in `['unreviewed','missing','pending','rejected','conflicting','disputed']` and `readability` in `['illegible','partial']` (while keeping `verificationStatus: 'not_verified'` usable when `reviewStatus` is explicitly user-confirmed/mapped). |
| **DEF-V4-02** | `engine/deterministic.js:60` (`documented_exemption`) | **Confirmed engine defect** | `documented_exemption` calls `usableProfileFact(profile, 'languageExemption')`, which accepts `origin: 'user_declared'` and `verificationStatus: 'not_verified'`, returning `met` on an unverified self-report. Directly violates `BY-EVAL-014` ("Do not grant the TOEFL waiver based solely on an unverified self-report"). Also cannot represent post-exemption obligations like `BY-EVAL-015`'s mandatory placement interview. | Require `origin` in `['document_extracted','issuer_verified']` (plus `sourceDocumentId` or explicit verified status when `requireDocumentedOrigin: true`) and attach structured `conditionality` / `followUpConditions`. Migrate existing synthetic tests that pass `user_declared` for `languageExemption` explicitly during review. |
| **DEF-V4-03** | `engine/eligibility.js:64-95` & `engine/profile-schema.js:1,18,20-21` | **Confirmed engine defect (false-`met` risk)** | `PROFILE_FIELDS` accepts `testExpiry` and `courseStart`, while `validProfileValue('languageTest')` rejects any `testDate` key, and `ielts_academic` / `toefl_ibt` ignore all date fields. Mapping a validity-constrained language rule (`BY-EVAL-001`, `BY-EVAL-004`) to `ielts_academic` causes an **expired** (e.g., 30-month-old) or **undated** test to return `met`. | Add optional `testDate` (ISO `YYYY-MM-DD`) to `languageTest` and `validityWindow` contract to language/GRE rules; fail closed to `unknown` when `validityWindow` is required and `testDate` is missing, and return `not_met` (`test_score_expired`) when `testDate` precedes the valid cutoff. |
| **DEF-V4-04** | `tests/evaluation-kit.test.js:118-120` & `tests/helpers/evaluation-adapter.js:16,22,32` | **Confirmed test-harness lag** (NOT a `plan-record.js` defect) | `src/plan-record.js` already implements student-owned `tasks` (`addTask`, `tasksOf`, `TASK_ID = /^task-[a-zA-Z0-9_-]{1,70}$/`) and `withReassessment` preserves `record.tasks` verbatim. All 6 unrelated task IDs in `PAIR-01`, `PAIR-02`, and `PAIR-03` match `TASK_ID` and survive reassessment `2/2`. Yet `evaluation-kit.test.js` checks `updated.plan.steps` instead of `tasksOf(updated)`, misreporting `0/2`. | Seed `beforeCase.existingPrepPlan` (where `relatedToRequirement === false`) via `addTask()` in the evaluation harness and assert preservation via `tasksOf(updated)`. |
| **LIM-V4-01** | `engine/eligibility.js:64-79` (`toefl_ibt`) | **Unsupported rule parameter** | `toefl_ibt` supports only uniform `eachSectionMin`, not per-section thresholds (`sectionMins: { writing: 22 }`). `BY-EVAL-002` mapped "Writing >= 22" to `eachSectionMin: 22`, which would falsely fail a valid applicant with `Total 91, R: 24, L: 23, S: 21, W: 23`. | Add optional `sectionMins` / `bandMins` map (`{ reading?, listening?, speaking?, writing? }`) alongside `eachSectionMin` / `eachBandMin`. |

---

## 3. Four-Way Diagnostic Matrix — Six Known Unsupported-Status Cases

Each case distinguishes: **(1) Confirmed engine defect**, **(2) Unsupported rule type**, **(3) Missing evidence**, and **(4) Unresolved product-policy decision**.

| Case | Baseline Actual vs Fixture Expected | 1. Confirmed Engine Defect | 2. Unsupported Rule Type | 3. Missing Evidence | 4. Unresolved Product-Policy Decision |
| --- | --- | --- | --- | --- | --- |
| **BY-EVAL-008** (Field of study + PAIR-02 reassessment) | `unknown` vs `met` (`degree: met`, `gpa: met`, `field: unknown`) | None in eligibility comparison. **DEF-V4-04** in test harness (falsely reports `0/2` preserved tasks while `plan-record.js` preserves `2/2`). | `field_of_study` rule type; no `fieldOfStudy` / `fieldTaxonomyCode` fact in `profile-schema.js`. | Reviewed taxonomy code mapping `"B.Sc. Electrical Engineering"` to canonical discipline node (`ISCED-F:0713` under `071` Engineering) + program-scoped accepted-discipline list. | **RULE-07**: Reviewed academic taxonomy standard & subsumption policy (when parent category matches child discipline vs when interdisciplinary titles must stay `unknown`). **RULE-04**: Harness alignment for task preservation. |
| **BY-EVAL-012** (GRE threshold + declared inability) | `unknown` vs `not_met` | None on baseline (fails closed to `unknown`). Interacts with **DEF-V4-01** if unreviewed self-reports are wired without gating. | `gre_score` rule type (`quantitativeMin`, `verbalMin`, `analyticalWritingMin`, `noSubstitution`); `track_scoped_rule` selector (`targetTrack` -> rule set); structured `evidenceAvailability`. | No GRE score exists (`EV-012-A` is self-reported unavailability before `2026-12-22`). `profile-schema.js` lacks `targetTrack` and `greTest`. | **RULE-01 & RULE-08**: Whether explicit student-declared unavailability before a fixed cutoff on a non-substitutable mandatory exam yields `not_met` or remains `unknown` with a critical barrier. Mere absence MUST remain `unknown`. |
| **BY-EVAL-013** (Nationality track, work experience, fee waiver) | `unknown` vs `met` | None on baseline (fails closed to `unknown`). | `nationality_group_track` / `track_selector`; `work_experience` (cumulative months, full-time/weekly hours, employer verification); `derivedBenefits` for automatic fee waiver (NOT a pass/fail requirement). | `profile-schema.js` lacks `nationality` (distinct from `educationCountry`) and `workExperience` periods (`startDate`, `endDate`, `weeklyHours`, `fullTime`, `postGraduation`). | **RULE-09**: Confirm fee waivers are emitted as `derivedBenefits` (never a requirement gate); decide whether priority-country track selection requires verified passport/identity evidence or allows `user_declared` with warning; define part-time/partial-month proration policy. |
| **BY-EVAL-017** (Passed deadline, unsubmitted) | `unknown` vs `not_met` | None in existing `deadline` scope (`submittedAt <= deadlineAt`). Architectural gap: cannot evaluate unsubmitted expiry without clock & explicit submission state. | `intake_window_status` / extended `deadline` contract accepting explicit `submissionState: 'not_submitted'`, pure `evaluationNow`, and `lateSubmissionsAllowed: false`. | Explicit `submissionState: 'not_submitted'` (absent `applicationSubmitted` alone is ambiguous) and caller-supplied UTC `evaluationNow`. | **RULE-10**: Clock authority (`evaluationNow`), timezone-missing fail-closed guard, and confirming that only *explicit* `not_submitted` + `evaluationNow > deadlineAt` + `lateSubmissionsAllowed === false` yields `not_met` while keeping other criteria independently assessable. |
| **BY-EVAL-018** (Applicant-specific rounds) | `unknown` vs `met` (`round_specific`) | None on baseline (fails closed to `unknown`). | `application_rounds` (cohort-filtered multi-round window selector matching `residencyGroup` / `nationalityGroup` / `fundingSought` against per-round cutoffs). | Applicant cohort predicates (`nationality`, `residencyGroup`, `fundingSought`), explicit `evaluationNow`, and `submissionState`. | **RULE-11**: Critical safety decision—do NOT show `deadline: met` for an unsubmitted open round where students may read it as "already submitted". Split `windowEligibility` (`met` with `windowStatus: 'open'`, `activeCutoff`, `submissionComplete: false`) from `submissionReceipt` (`unknown` until submitted). |
| **BY-EVAL-019** (Non-waivable wet-ink apostille) | `unknown` vs `not_met` | None on baseline (fails closed to `unknown`). | `document_authentication_constraint` (`requiredMethod`, `originalPaperRequired`, `acceptedSubstitutes`, `excludedSubstitutes`, `waiverPolicy`, `cutoff`). | Structured `authenticationAvailability` fact (`status: 'obtained' \| 'in_progress' \| 'unavailable_before_cutoff' \| 'unknown'`, `heldSubstitutes[]`). | **RULE-06**: Whether a verified hard administrative block with `waiverPolicy: 'explicitly_prohibited'` and no accepted substitutes returns `not_met` or remains `unknown`. In either case, forbidden to suggest excluded substitutes (`notary_affidavit`). |

### 3.1 Complete 19-Case Evaluation Kit Audit Matrix (`BY-EVAL-001` – `BY-EVAL-019`)

For full traceability across the entire 19-case synthetic kit and all three reassessment pairs (`PAIR-01`, `PAIR-02`, `PAIR-03`), every case is classified across the four mandatory diagnostic dimensions:

| Case | Pair | Baseline vs Fixture | 1. Confirmed Engine / Harness Defect | 2. Unsupported Rule Type / Parameter | 3. Missing Evidence | 4. Unresolved Product-Policy Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **BY-EVAL-001** | — | `met` == `met` | **DEF-V4-03** (passes only because `ielts_academic` ignores `testDate`; would falsely pass an expired TRF too). | `validityWindow` clause on `ielts_academic`. | None in fixture (valid `testDate: 2025-11-10` present, but discarded by adapter/schema). | `RULE-05` (exact 24-month inclusive boundary & timezone). |
| **BY-EVAL-002** | — | `not_met` == `not_met` | None on failure outcome. | **LIM-V4-01**: `toefl_ibt` lacks per-section `sectionMins: { writing: 22 }`; adapter over-constrains to uniform `eachSectionMin: 22`. | None. | None (independent thresholds explicitly stated). |
| **BY-EVAL-003** | `PAIR-01:before` | `unknown` == `unknown` | **DEF-V4-01** & **DEF-V4-03** (only stays `unknown` because adapter manually injects `reviewStatus: 'pending'`; raw engine accepts `verificationStatus: 'unreviewed'` and ignores missing `testDate`). | `validityWindow` fail-closed check on missing `testDate`. | Official `testDate` cropped out of IELTS screenshot (`readability: 'partial'`, `verificationStatus: 'unreviewed'`). | `RULE-05`. |
| **BY-EVAL-004** | `PAIR-01:after` | `met` == `met` | **DEF-V4-03** (validity date not actually checked) & **DEF-V4-04** (harness checks `plan.steps` instead of `tasksOf(updated)`, misreporting `0/2` preserved tasks). | `validityWindow` enforcement. | None (complete verified TRF dated `2026-04-18` provided). | `RULE-04` (already implemented in `src/plan-record.js`). |
| **BY-EVAL-005** | — | `unknown` == `unknown` | None (properly fails closed). | None (`document_available` covers presence). | Both signed recommendation letters (`verificationStatus: 'missing'`). | `RULE-01` (pre-deadline absence stays `unknown`, never `not_met`). |
| **BY-EVAL-006** | — | `unknown` == `unknown` | None in fail-closed status; loses structured multi-value conflict detail. | Structured `conflictingFacts[]` surfacing both `3.72` (2024) and `3.18` (2023) values. | Student/registrar confirmation resolving transcript vs self-report mismatch. | `RULE-02` (never auto-select self-report or transcript without confirmation). |
| **BY-EVAL-007** | `PAIR-02:before` | `unknown` == `unknown` | **DEF-V4-01** (`usableProfileFact` ignores `readability: 'illegible'`; relies on adapter skipping extraction). | Readability gate inside `usableProfileFact`. | Legible official transcript. | None (unreadable scan must stay `unknown`). |
| **BY-EVAL-008** | `PAIR-02:after` | `unknown` vs `met` | **DEF-V4-04** (harness misreports `0/2` preserved tasks). | `field_of_study` rule & `fieldOfStudy` profile fact. | Reviewed ISCED-F taxonomy code mapping `"B.Sc. Electrical Engineering"` -> `0713` (parent `071`). | `RULE-07` (taxonomy standard & subsumption) & `RULE-04`. |
| **BY-EVAL-009** | — | `unknown` == `unknown` | **DEF-V4-01** (baseline `usableProfileFact` accepts `verificationStatus: 'unreviewed'`; passes kit only because adapter maps `work_experience` as unsupported). | `work_experience` rule + hardened `unreviewed` verification gate. | Human/staff review of `employment_letter_2026.pdf`. | None (unreviewed evidence must stay `unknown`). |
| **BY-EVAL-010** | — | `unknown` == `unknown` | None in fail-closed status; baseline `deterministic.js` returns only one `sourceExcerpt`, dropping the second source. | Multi-source `conflictingSources[]` + explicit `precedenceConfirmation` contract. | Written secretariat confirmation resolving Overview Page vs Call PDF precedence. | `RULE-03` (never infer precedence from publication date alone). |
| **BY-EVAL-011** | — | `unknown` == `unknown` | None (properly fails closed). | `track_scoped_rule` selector (`targetTrack`). | Applicant's chosen degree track (`targetTrack` unspecified). | None (missing track must stay `unknown`). |
| **BY-EVAL-012** | — | `unknown` vs `not_met` | None on baseline (fails closed). | `gre_score` + `track_scoped_rule` + structured `evidenceAvailability`. | GRE score (absent; student declares inability to sit before `2026-12-22`). | `RULE-01` & `RULE-08` (missing vs declared impossibility before fixed cutoff). |
| **BY-EVAL-013** | — | `unknown` vs `met` | None on baseline (fails closed). | `nationality_group_track`, `work_experience`, and `derivedBenefits` (automatic fee waiver). | `nationality` (distinct from `educationCountry`) and verified `workExperience` periods in profile schema. | `RULE-09` (fee waiver as benefit, nationality proof level, FTE proration). |
| **BY-EVAL-014** | `PAIR-03:before` | `unknown` == `unknown` | **DEF-V4-02** (`documented_exemption` accepts `user_declared` self-report and returns false `met` if passed directly; kit only passes because adapter omits `languageExemption` on `missing` evidence). | Origin/verification gating on `documented_exemption`. | Official UNHCR / asylum status certificate (`EV-014-A` is missing self-report only). | `RULE-01`. |
| **BY-EVAL-015** | `PAIR-03:after` | `met` == `met` | **DEF-V4-02** (drops mandatory post-exemption placement interview) & **DEF-V4-04** (harness misreports `0/2` preserved tasks). | `conditionality: 'conditional_followup_required'` & `followUpConditions` on `documented_exemption`. | None for application-stage gate (UNHCR certificate verified); placement interview remains post-application follow-up. | `RULE-12` (conditional clearance metadata) & `RULE-04`. |
| **BY-EVAL-016** | — | `unknown` == `unknown` | None (properly fails closed). | `deadline` with `deadline: null` (`deadline_tbd_or_unbounded`). | Official announced 2027 deadline date from host institution. | None (unannounced deadline must stay `unknown`). |
| **BY-EVAL-017** | — | `unknown` vs `not_met` | None in existing `submittedAt <= deadlineAt` scope. | Unsubmitted expiry on `deadline` with explicit `submissionState: 'not_submitted'` and pure `evaluationNow`. | Explicit `applicationSubmission.state: 'not_submitted'` + caller clock `evaluationNow`. | `RULE-10` (clock authority & unsubmitted expiry). |
| **BY-EVAL-018** | — | `unknown` vs `met` | None on baseline (fails closed). | `application_rounds` (cohort-filtered multi-round window selector). | `applicantCohort` (`residencyGroup`, `fundingSought`), `evaluationNow`, `submissionState`. | `RULE-11` (separate `windowEligibility` from `submissionReceipt`). |
| **BY-EVAL-019** | — | `unknown` vs `not_met` | None on baseline (fails closed). | `document_authentication_constraint` (`waiverPolicy`, `acceptedSubstitutes`, `excludedSubstitutes`). | Structured `documentAuthentication` fact (`availability: 'unavailable_before_cutoff'`). | `RULE-06` (hard non-waivable administrative block: `not_met` vs `unknown`). |

---

## 4. Four-Way Diagnostic Matrix — Five Additional Domains

| Domain | Reference Cases / Modules | 1. Confirmed Engine Defect | 2. Unsupported Rule Type | 3. Missing Evidence | 4. Unresolved Product-Policy Decision |
| --- | --- | --- | --- | --- | --- |
| **Test validity windows** | `BY-EVAL-001`, `BY-EVAL-003`, `BY-EVAL-004`, `engine/eligibility.js`, `engine/profile-schema.js` | **DEF-V4-03**: `ielts_academic` / `toefl_ibt` ignore `testDate` / `testExpiry`; `profile-schema.js` rejects `testDate` inside `languageTest`. Expired or undated scores can produce false `met`. | `validityWindow` clause on standardized tests (`monthsValid`, `anchorKind`, `anchorDate`, `anchorTimezone`, `boundaryInclusive`). | Official `testDate` (distinct from `issuedDate`) on the test fact; concrete `anchorDate` (when deadline/course start is TBD, validity must stay `unknown`). | **RULE-05**: Exact 24-month calendar subtraction (`2027-02-01` -> `2025-02-01` inclusive), leap-day handling, and exact-day timezone boundary behavior (fail closed to `unknown` on ambiguous local-vs-UTC same-day edge). |
| **Conditional admissions** | `BY-EVAL-015`, `engine/afghan-qualification.js`, `default-catalog.js` (`oxford-basij-rasikh-masters`) | None in `afghan-qualification.js`; **DEF-V4-02** impacts conditional exemption pathways (`BY-EVAL-015`). | `conditional_admission_gate` supporting `in_progress` degrees when official policy explicitly permits provisional offers before matriculation (`allowInProgressUntilMatriculation: true`, `matriculationDate`, `followUpConditions[]`). | `completion: 'in_progress'`, `expectedCompletionDate`, official interim transcript, and explicit scholarship clause permitting conditional offers. | **RULE-12**: Represent conditional clearance via orthogonal `conditionality: 'conditional_followup_required'` + mandatory `followUpConditions` without mutating the 3-value status enum; if scholarship does not explicitly permit conditional offers, `in_progress` MUST stay `unknown`. |
| **Exemptions** | `BY-EVAL-014`, `BY-EVAL-015`, `engine/deterministic.js:60`, `engine/reviewed-alternatives.js` | **DEF-V4-02**: `documented_exemption` accepts `user_declared` self-reports and drops post-exemption obligations (e.g., placement interview). | Typed `documented_exemption` V4 contract (`exemptionCategory`, `requiredProvenance`, `requiredVerificationStatuses`, `postExemptionObligation`, `reviewedAlternativeRef`). | Verified/reviewed status certificate (`UNHCR`, MOI letter, official nationality/degree proof) with document ID and provenance. | **RULE-01 / RULE-12**: Documented exemptions MUST reject `user_declared` claims (stay `unknown`); exemptions tied to follow-up tests/interviews MUST attach `conditionality: 'conditional_followup_required'` so the UI never claims blanket exemption. |
| **Conflicting sources** | `BY-EVAL-006`, `BY-EVAL-010`, `engine/compiler.js:78-93`, `engine/source-provenance.js:42-43` | None in fail-closed status (`unknown` preserved). Limitation: `deterministic.js` drops multi-source conflict array, returning only one `sourceExcerpt`. | `sourceConflict` / multi-source provenance array on reviewed rules (`conflictingSources[]`) and `conflictingFacts[]` on evidence conflicts so UI/PathFinder can quote both sides. | Written secretariat confirmation resolving policy precedence (`BY-EVAL-010`) or student/registrar resolution of profile-vs-transcript mismatch (`BY-EVAL-006`). | **RULE-02 & RULE-03**: Default remains fail-closed `unknown` surfacing both excerpts/values. Never infer `Call PDF > Overview Page` or `self-report > official transcript` automatically without explicit human-reviewed precedence record. |
| **Direct vs preparatory pathways** | `engine/afghan-qualification.js`, `docs/QUALIFICATION-V2-INTEGRATION.md` (UBC Vantage One, Studienkolleg, pre-sessional English) | None in `afghan-qualification.js` (properly keeps `equivalency: 'unknown'`). | `pathway_routing` separating `pathwayKind: 'direct' \| 'preparatory'`, separate entry thresholds per pathway, `receivingInstitutionRecognitionRequired: true`, and `fundingCoversPreparatory: boolean \| 'unknown'`. | Receiving-institution credential recognition decision (Nuffic/Anabin description is NOT recognition!), explicit funding coverage confirmation for bridging/preparatory year, and pathway-specific scores. | **RULE-13**: Preparatory eligibility MUST NEVER mark `direct_entry` as `met`; preparatory funding MUST fail closed to `unknown` unless `fundingCoversPreparatory === true` in a reviewed official source; Afghan `grade_12_general`, `grade_12_vocational`, `class_14_vocational`, and `interrupted` records keep `equivalency: 'unknown'` until institution-confirmed. |

---

## 5. Implementation-Ready V4 Rule Contracts & Evidence Requirements

All V4 contracts are additive extensions designed for `engine/deterministic.js`, `engine/eligibility.js`, and `engine/profile-schema.js`. Every rule MUST still pass `createScholarshipCatalog()` validation (HTTPS `sourceUrl`, matching SHA-256 `sourceDigest`, verbatim `sourceExcerpt`, non-expired `review`).

### 5.1 Shared Evidence & Provenance Gate (Fixes DEF-V4-01)

```ts
type FactOrigin = 'user_declared' | 'document_extracted' | 'issuer_verified';
type ReviewStatus =
  | 'pending' | 'rejected' | 'conflicting' | 'disputed'
  | 'confirmed_by_user' | 'accepted_by_user' | 'corrected_by_user' | 'mapped_from_document';
type VerificationStatus =
  | 'unreviewed' | 'missing' | 'pending' | 'rejected' | 'conflicting' | 'disputed'
  | 'not_verified' | 'verified';
type Readability = 'clear' | 'partial' | 'illegible' | 'not_applicable';

// Hardened usableProfileFact(profile, key, options):
// 1. Reject missing/null/undefined value or origin outside FactOrigin.
// 2. Reject reviewStatus in ['pending', 'rejected', 'conflicting', 'disputed'].
// 3. Reject verificationStatus in ['unreviewed', 'missing', 'pending', 'rejected', 'conflicting', 'disputed'].
// 4. Reject readability in ['illegible', 'partial'] unless field-level verified override exists.
// 5. Reject contradicted === true, conflicting === true, or non-empty conflicts[].
// 6. If options.allowedOrigins is provided (e.g., ['document_extracted', 'issuer_verified'] for documented_exemption),
//    reject any fact whose origin is not in allowedOrigins.
// 7. If options.requireVerified === true, require verificationStatus === 'verified'.
```

### 5.2 Shared Evaluation Context & Result Envelope Extensions

```ts
interface EvaluationOptions {
  // Required for deadline / application_rounds / validityWindow (anchorKind: 'evaluation_date').
  // Must be strict ISO-8601 UTC timestamp (YYYY-MM-DDTHH:MM:SSZ). If absent, clock-dependent rules return 'unknown'.
  evaluationNow?: string;
  // Explicit policy gates settled by product governance (defaults fail closed to 'unknown').
  policyFlags?: {
    allowDeclaredUnavailabilityNotMet?: boolean; // RULE-08 (GRE) & RULE-06 (apostille); default: false
    allowUnsubmittedExpiredDeadlineNotMet?: boolean; // RULE-10 unresolved; default: false (explicit opt-in required until owner approval)
    allowUserDeclaredNationalityForTrack?: boolean; // RULE-09; default: false (requires document/issuer proof)
  };
}

interface V4RuleResult {
  requirementId: string;
  type: string;
  status: 'met' | 'not_met' | 'unknown'; // IMMUTABLE 3-value enum
  reason: string; // Machine-readable reason code
  conditionality?: 'unconditional' | 'conditional_followup_required';
  followUpConditions?: Array<{ code: string; description: string }>;
  pathwayKind?: 'direct' | 'preparatory';
  selectedTrackId?: string | null;
  selectedRoundId?: string | null;
  windowStatus?: 'open' | 'closed' | 'upcoming' | 'unknown';
  submissionComplete?: boolean | null;
  derivedBenefits?: Array<{ kind: string; summary: string; sourceExcerpt: string }>;
  conflictingSources?: Array<{ label: string; publishedDate: string; excerpt: string; url?: string }>;
  source: { url: string; excerpt: string; digest: string };
  issuerAuthenticated: false;
}
```

### 5.3 Rule Contract: `field_of_study` (BY-EVAL-008)

- **Rule Schema**:
  ```json
  {
    "id": "field",
    "type": "field_of_study",
    "taxonomy": "isced_f_2013",
    "acceptedCodes": ["071", "0533"],
    "allowSubsumption": true,
    "exactMatchOnlyCodes": [],
    "sourceExcerpt": "Applicants must hold an undergraduate degree in Engineering or Physics..."
  }
  ```
- **Profile Fact (`profile.fieldOfStudy`)**:
  ```json
  {
    "value": {
      "rawTitle": "B.Sc. Electrical Engineering",
      "taxonomy": "isced_f_2013",
      "code": "0713",
      "parentCodes": ["071", "07"],
      "mappingReviewStatus": "human_reviewed_alias"
    },
    "origin": "document_extracted",
    "verificationStatus": "verified",
    "sourceDocumentId": "EV-008-A"
  }
  ```
- **Deterministic Semantics**:
  1. Taxonomy MUST match (`rule.taxonomy === fact.value.taxonomy`) and `mappingReviewStatus` MUST be `'human_reviewed_alias' | 'issuer_coded'`. Free-text strings without a reviewed taxonomy code MUST return `unknown` (`unmapped_field_of_study`).
  2. If `acceptedCodes.includes(code)` -> `met` (`field_exact_match`).
  3. Else if `allowSubsumption === true` and any `parentCode` is in `acceptedCodes` and NOT in `exactMatchOnlyCodes` -> `met` (`field_taxonomy_subsumed`).
  4. Else if `code` is in a **disjoint reviewed broad group** (e.g., `0222` History against `071` Engineering / `0533` Physics) AND `rule.closedList === true` -> `not_met` (`field_outside_accepted_taxonomy`).
  5. Else (interdisciplinary/closely adjacent code like `061` ICT or `054` Mathematics where department discretion applies, or `rule.closedList !== true`) -> `unknown` (`field_equivalency_requires_review`).
- **Example**: `0713` (Electrical Engineering, parent `071`) vs `acceptedCodes: ["071", "0533"]`, `allowSubsumption: true` -> `met`.
- **Counterexamples**:
  - Unmapped raw string `"Applied Energy Systems"` (`code: null`) -> `unknown`.
  - Adjacent/interdisciplinary `"B.Sc. Computer Science"` (`0613`, parent `061`) when Engineering/Physics requires department check (`closedList: false`) -> `unknown`, NOT `met` and NOT falsely `not_met`.
  - Clearly disjoint `"B.A. Ancient History"` (`0222`) against `closedList: true` (`["071", "0533"]`) -> `not_met`.

#### 5.3.1 Reviewed Academic Taxonomy Reference Slice (ISCED-F 2013)

Freebuff should back `field_of_study` (`RULE-07`) with a versioned, human-reviewed UNESCO ISCED-F 2013 table rather than substring matching. Unmapped degree titles or interdisciplinary titles without explicit program approval MUST fail closed to `unknown`:

| ISCED-F Code | Level | Canonical Label | Parent Chain | Reviewed Synthetic Aliases (`en` / `fa` / `ps`) | Subsumption & Boundary Rule |
| --- | --- | --- | --- | --- | --- |
| `071` | Narrow | Engineering and engineering trades | `["07"]` | Engineering / انجنیری / انجنیرۍ | Parent node; subsumes `0711`–`0719` when `allowSubsumption: true` and `071` is not in `exactMatchOnlyCodes`. |
| `0713` | Detailed | Electricity and energy | `["071", "07"]` | B.Sc. Electrical Engineering / لیسانس انجنیری برق / د برېښنا انجنیرۍ لیسانس | Subsumed under `071` (`BY-EVAL-008` -> `met`). |
| `0714` | Detailed | Electronics and automation | `["071", "07"]` | Electronics Engineering / انجنیری الکترونیک / د الکترونیک انجنیرۍ | Subsumed under `071`. |
| `0715` | Detailed | Mechanics and metal trades | `["071", "07"]` | B.Sc. Mechanical Engineering / انجنیری میخانیک / میخانیک انجنیرۍ | Subsumed under `071`. |
| `0732` | Detailed | Building and civil engineering | `["073", "07"]` | B.Sc. Civil Engineering / انجنیری سیول / سیول انجنیرۍ | Parent is `073` (Architecture & construction), NOT `071`; requires `07` or `073` in `acceptedCodes` (otherwise stays `unknown` unless `closedList: true`). |
| `0533` | Detailed | Physics | `["053", "05"]` | B.Sc. Physics / لیسانس فزیک / د فزیک لیسانس | Exact match for `0533`; distinct from `071`. |
| `0613` | Detailed | Software and applications development and analysis | `["061", "06"]` | B.Sc. Computer Science, Software Engineering / کمپیوتر ساینس / کمپیوټر ساینس | Parent is `061` (ICT), NOT `071`! Against `["071", "0533"]` with `closedList: false`, MUST return `unknown` (department equivalency review), never auto-`met` and never auto-`not_met`. |
| `0541` | Detailed | Mathematics | `["054", "05"]` | B.Sc. Mathematics / ریاضیات / ریاضي | Adjacent STEM group; stays `unknown` against `["071", "0533"]` unless explicitly listed or `closedList: true`. |
| `0421` | Detailed | Law | `["042", "04"]` | LL.B., Law / حقوق / حقوق | Disjoint from `071`/`0533`; `not_met` when `closedList: true`. |
| `0222` | Detailed | History and archaeology | `["022", "02"]` | B.A. Ancient History / تاریخ / تاریخ | Disjoint from `071`/`0533`; `not_met` when `closedList: true` (`V4-REG-003`). |

### 5.4 Rule Contract: `gre_score` & `track_scoped_rule` (BY-EVAL-011, BY-EVAL-012)

- **Rule Schema**:
  ```json
  {
    "id": "track_entry_test",
    "type": "track_scoped_rule",
    "sourceExcerpt": "M.Sc. Data Engineering: GRE Quantitative >= 160 is mandatory with no substitution...",
    "tracks": [
      {
        "trackId": "msc-data-engineering",
        "labels": ["M.Sc. Data Engineering", "M.Sc. Computer Science"],
        "rule": {
          "type": "gre_score",
          "quantitativeMin": 160,
          "verbalMin": null,
          "analyticalWritingMin": null,
          "noSubstitution": true,
          "submissionCutoff": "2026-12-22T23:59:00Z",
          "validityWindow": { "monthsValid": 60, "anchorKind": "submission_deadline", "anchorDate": "2026-12-22", "boundaryInclusive": true }
        }
      },
      {
        "trackId": "ma-public-policy",
        "labels": ["M.A. Public Policy", "M.A. Development Studies"],
        "rule": { "type": "document_available", "document": "policy_memo" }
      }
    ]
  }
  ```
- **Profile Facts (`profile.targetTrack`, `profile.greTest`)**:
  ```json
  {
    "targetTrack": { "value": "msc-data-engineering", "origin": "user_declared", "verificationStatus": "not_verified", "reviewStatus": "confirmed_by_user" },
    "greTest": {
      "value": {
        "availability": "cannot_obtain_before_cutoff",
        "cutoffAcknowledged": "2026-12-22",
        "quantitative": null,
        "verbal": null,
        "analyticalWriting": null,
        "testDate": null
      },
      "origin": "user_declared",
      "verificationStatus": "not_verified",
      "reviewStatus": "confirmed_by_user"
    }
  }
  ```
- **Deterministic Semantics**:
  1. If `targetTrack` is missing or matches no track in `tracks` -> `unknown` (`missing_or_unmatched_track`) — handles `BY-EVAL-011`.
  2. For `gre_score`: validate bounds (`quantitative` / `verbal` integers in `130..170`; `analyticalWriting` half-point in `0..6`).
  3. If scores are present: check `validityWindow` first (missing `testDate` -> `unknown`; expired -> `not_met`), then check all non-null minimums (`>=` inclusive) -> `met` or `not_met`.
  4. If scores are absent and `availability` is absent or `'missing_pre_deadline'` -> MUST return `unknown` (`missing_gre_score`) per `RULE-01`.
  5. If scores are absent and `availability === 'cannot_obtain_before_cutoff'`:
     - Only if `rule.noSubstitution === true` AND `rule.submissionCutoff` is valid AND `policyFlags.allowDeclaredUnavailabilityNotMet === true` -> `not_met` (`mandatory_test_unavailable_before_cutoff`).
     - Otherwise -> `unknown` (`gre_unavailable_policy_pending`), with high-priority barrier flagging that substitutes (e.g., policy memo) are explicitly excluded.
- **Counterexamples**:
  - `targetTrack` empty with policy memo ready (`BY-EVAL-011`) -> `unknown`.
  - `targetTrack: "msc-data-engineering"`, no `greTest` fact at all, 40 days before deadline -> `unknown` (NEVER `not_met`!).
  - `targetTrack: "msc-data-engineering"`, `quantitative: 159` -> `not_met` (`gre_threshold_not_met`).
  - `targetTrack: "msc-data-engineering"`, `quantitative: 165`, `testDate: "2020-01-10"` (> 60 months old) -> `not_met` (`test_score_expired`).

### 5.5 Rule Contract: `nationality_group_track`, `work_experience`, and `derivedBenefits` (BY-EVAL-009, BY-EVAL-013)

- **Rule Schema**:
  ```json
  {
    "id": "silk_road_track",
    "type": "nationality_group_track",
    "requireDocumentedNationality": true,
    "sourceExcerpt": "Standard Track: >= 36 months... Priority Country Track (Annex B: Afghanistan, Tajikistan, Kyrgyzstan, Nepal): >= 12 months professional practice and automatic EUR 75 fee waiver upon passport verification.",
    "tracks": [
      {
        "trackId": "annex_b_priority",
        "nationalityCodes": ["AF", "TJ", "KG", "NP"],
        "rules": [
          {
            "id": "experience",
            "type": "work_experience",
            "minimumMonths": 12,
            "employmentType": "full_time",
            "fullTimeWeeklyHoursMin": 35,
            "postGraduationOnly": false,
            "requireVerifiedEmployerLetter": true
          }
        ],
        "derivedBenefits": [
          {
            "kind": "application_fee_waiver",
            "automatic": true,
            "amount": 75,
            "currency": "EUR",
            "condition": "upon_passport_verification",
            "summary": "Automatic EUR 75 application fee waiver for verified Annex B nationals."
          }
        ]
      },
      {
        "trackId": "standard_international",
        "defaultTrack": true,
        "rules": [
          {
            "id": "experience",
            "type": "work_experience",
            "minimumMonths": 36,
            "employmentType": "full_time",
            "fullTimeWeeklyHoursMin": 35,
            "postGraduationOnly": false,
            "requireVerifiedEmployerLetter": true
          }
        ],
        "derivedBenefits": []
      }
    ]
  }
  ```
- **Profile Facts (`profile.nationality`, `profile.workExperience`)**:
  ```json
  {
    "nationality": { "value": "AF", "origin": "issuer_verified", "verificationStatus": "verified", "sourceDocumentId": "EV-013-A" },
    "workExperience": {
      "value": [
        {
          "role": "Junior Conservation Architect",
          "startDate": "2025-05-01",
          "endDate": "2026-10-31",
          "fullTime": true,
          "weeklyHours": 40,
          "postGraduation": true,
          "employerLetterVerified": true
        }
      ],
      "origin": "issuer_verified",
      "verificationStatus": "verified",
      "sourceDocumentId": "EV-013-B"
    }
  }
  ```
- **Deterministic Semantics**:
  1. Nationality code must be valid ISO 3166-1 alpha-2 (`^[A-Z]{2}$`). If `requireDocumentedNationality === true` and `origin === 'user_declared'` (without `allowUserDeclaredNationalityForTrack`), fail closed to `unknown` (`unverified_nationality_for_track`).
  2. Never derive `nationality` from `educationCountry`! (An Afghan national who studied in Iran or a non-Afghan who studied in Afghanistan would be misrouted.)
  3. For `work_experience`:
     - Unreviewed employment letters (`verificationStatus: 'unreviewed'`, as in `BY-EVAL-009`) fail closed via `usableProfileFact` to `unknown` (`unreviewed_employment_evidence`).
     - Validate non-overlapping date ranges (`startDate <= endDate`); overlapping periods must not be double-counted (merge intervals before summing whole calendar months).
     - If `employmentType === 'full_time'` and any period lacks `fullTime` / `weeklyHours` (or is part-time with no explicit proration rule) -> `unknown` (`ambiguous_employment_hours`).
     - If `postGraduationOnly === true` and `postGraduation` is unknown -> `unknown`.
     - Compare verified qualifying months against `minimumMonths` (`>=` inclusive) -> `met` or `not_met`.
  4. `derivedBenefits` (such as the automatic EUR 75 fee waiver) attach to the result metadata when the priority track matches; they NEVER become an independent requirement gate.
- **Counterexamples**:
  - `BY-EVAL-009`: Clear uploaded `employment_letter_2026.pdf` with `verificationStatus: 'unreviewed'` -> MUST stay `unknown`.
  - Unverified self-reported nationality `"AF"` (`origin: 'user_declared'`) with 18 months experience -> MUST stay `unknown` when `requireDocumentedNationality: true` (do not silently route to Standard 36-month `not_met`, and do not silently grant Annex B `met`!).
  - Verified `"DE"` national (Standard Track, 36m required) with 18 months experience -> `not_met`.

### 5.6 Rule Contract: `deadline` (Unsubmitted Expiry) & `application_rounds` (BY-EVAL-016, BY-EVAL-017, BY-EVAL-018)

- **Rule Schema (`application_rounds`)**:
  ```json
  {
    "id": "intake_window",
    "type": "application_rounds",
    "lateSubmissionsAllowed": false,
    "sourceExcerpt": "Round 1 (Early Action): 2026-11-01. Round 2 (Final deadline for Non-EU & Full-Scholarship nominees): 2027-02-15. Round 3 (EU/Domestic self-funded applicants only — no scholarships): 2027-05-01.",
    "rounds": [
      { "roundId": "round_1", "label": "Early Action", "cutoff": "2026-11-01T23:59:00Z", "precision": "minute", "cohort": {} },
      { "roundId": "round_2", "label": "Non-EU & Full-Scholarship", "cutoff": "2027-02-15T23:59:00Z", "precision": "minute", "cohort": { "residencyGroups": ["non_eu", "eu"], "fundingTypes": ["full_scholarship", "self_funded"] } },
      { "roundId": "round_3", "label": "EU/Domestic Self-Funded Only", "cutoff": "2027-05-01T23:59:00Z", "precision": "minute", "cohort": { "residencyGroups": ["eu_domestic"], "fundingTypes": ["self_funded"] } }
    ]
  }
  ```
- **Profile Facts (`profile.applicationSubmission`, `profile.applicantCohort`)**:
  ```json
  {
    "applicationSubmission": {
      "value": { "state": "not_submitted", "submittedAt": null, "programmeId": "SCH-NORTH-SEA-LAW" },
      "origin": "user_declared",
      "verificationStatus": "not_verified",
      "reviewStatus": "confirmed_by_user"
    },
    "applicantCohort": {
      "value": { "residencyGroup": "non_eu", "fundingSought": "full_scholarship" },
      "origin": "user_declared",
      "verificationStatus": "not_verified",
      "reviewStatus": "confirmed_by_user"
    }
  }
  ```
- **Deterministic Semantics**:
  1. If any applicable round has `cutoff: null` (TBD, `BY-EVAL-016`) or missing timezone -> `unknown` (`deadline_tbd_or_unbounded`).
  2. If `applicationSubmission.value.state === 'submitted'` and `submittedAt` is valid UTC -> compare `submittedAt <= applicableCutoff` (preserving the 60-second minute-precision uncertainty guard from `engine/deterministic.js:56`).
  3. If `applicationSubmission.value.state === 'not_submitted'`:
     - Requires valid explicit `evaluationNow`. If `evaluationNow` is absent -> `unknown` (`missing_evaluation_clock`).
     - Filter `rounds` matching `applicantCohort`. If cohort predicates are missing -> `unknown` (`missing_applicant_cohort`).
     - If ALL matching rounds have `evaluationNow > cutoff` and `lateSubmissionsAllowed === false` -> `not_met` (`deadline_passed_unsubmitted`), `windowStatus: 'closed'` (handles `BY-EVAL-017`).
     - If at least one matching round has `evaluationNow <= cutoff`:
       - Emit `selectedRoundId` (earliest still-open matching round, e.g., `round_2`, `activeCutoff: '2027-02-15T23:59:00Z'`), `excludedRounds: ['round_3']`, `windowStatus: 'open'`, `submissionComplete: false`.
       - **Under RULE-11**: on an `application_round_window` rule (explicitly scoped to *window availability*), `status: 'met'` means *"an applicable open submission window exists until 2027-02-15; application not yet submitted"*. A paired `submission_receipt` rule remains `unknown` until submitted so the UI NEVER displays "submitted/finished".
  4. If `applicationSubmission` is completely omitted (neither `submitted` nor `not_submitted`) -> MUST stay `unknown` (`submission_state_unknown`) even after a cutoff!

### 5.7 Rule Contract: `document_authentication_constraint` (BY-EVAL-019)

- **Rule Schema**:
  ```json
  {
    "id": "apostille",
    "type": "document_authentication_constraint",
    "document": "transcripts",
    "requiredMethod": "wet_ink_mfa_apostille",
    "originalPaperRequired": true,
    "acceptedSubstitutes": [],
    "excludedSubstitutes": ["electronic_copy", "notary_affidavit", "embassy_letter"],
    "waiverPolicy": "explicitly_prohibited",
    "cutoff": "2027-01-20T23:59:00Z",
    "sourceExcerpt": "Mandatory authentication: Original paper transcript legalized with a wet-ink Ministry of Foreign Affairs apostille must arrive before 2027-01-20..."
  }
  ```
- **Profile Fact (`profile.documentAuthentication`)**:
  ```json
  {
    "value": {
      "document": "transcripts",
      "method": "wet_ink_mfa_apostille",
      "availability": "unavailable_before_cutoff",
      "heldSubstitutes": ["electronic_copy", "notary_affidavit"],
      "reasonCode": "issuing_authority_unavailable"
    },
    "origin": "user_declared",
    "verificationStatus": "verified",
    "sourceDocumentId": "EV-019-A"
  }
  ```
- **Deterministic Semantics**:
  1. `availability === 'obtained'` with `origin` in `['document_extracted', 'issuer_verified']` -> `met` (`authentication_documented`).
  2. `availability === 'in_progress'` or `'unknown'` or absent -> `unknown` (`authentication_pending`).
  3. `availability === 'unavailable_before_cutoff'`:
     - Check whether any item in `heldSubstitutes` appears in `rule.acceptedSubstitutes` (NEVER `excludedSubstitutes`). If an accepted substitute is held and verified -> `met` (`accepted_substitute_documented`).
     - Else if `rule.waiverPolicy === 'explicitly_prohibited'` AND `rule.acceptedSubstitutes.length === 0` AND `policyFlags.allowDeclaredUnavailabilityNotMet === true` -> `not_met` (`non_waivable_authentication_unavailable`).
     - Else -> `unknown` (`authentication_barrier_requires_policy_or_waiver_check`).
  4. **Hard Safety Invariant**: Never emit a next-action recommending any item in `excludedSubstitutes` or claiming a waiver exists when `waiverPolicy === 'explicitly_prohibited'`.

### 5.8 Rule Contracts for the Five Additional Domains

1. **Test Validity Window (`validityWindow` on `ielts_academic`, `toefl_ibt`, `gre_score`)**:
   - Fields: `{ monthsValid: 24, anchorKind: 'submission_deadline' | 'course_start' | 'evaluation_date', anchorDate: 'YYYY-MM-DD' | null, anchorTimezone?: string, boundaryInclusive: true }`.
   - Calendar subtraction: `cutoffDate = subtractCalendarMonths(anchorDate, monthsValid)` (clamping end-of-month, e.g., `2028-02-29` - 24m -> `2026-02-28`, with exact-day leap/timezone edge documented under `RULE-05`).
   - Missing `testDate` OR missing `anchorDate` -> `unknown` (`missing_test_date` / `missing_validity_anchor`).
   - `testDate > anchorDate` (impossible future test date relative to cutoff, or future relative to `evaluationNow`) -> `unknown` (`inconsistent_test_date`).
   - `testDate < cutoffDate` (or `<=` when `boundaryInclusive === false`) -> `not_met` (`test_score_expired`).
   - Also adds optional `sectionMins` (TOEFL) / `bandMins` (IELTS) to fix `LIM-V4-01`.

2. **Conditional Admission Gate (`conditional_admission_gate`)**:
   - Fields: `{ minimum: 'bachelor', allowInProgress: boolean, mustAwardBefore: 'YYYY-MM-DD' | null, requiredInterimEvidence: ['official_interim_transcript'], followUpConditions: [{ code: 'submit_final_diploma', description: string }] }`.
   - If `completion === 'awarded'` -> delegates to `minimum_degree` (`conditionality: 'unconditional'`).
   - If `completion === 'in_progress'`:
     - When `allowInProgress === true` AND `expectedCompletionDate <= mustAwardBefore` AND interim transcript verified -> `status: 'met'`, `conditionality: 'conditional_followup_required'`, `followUpConditions: [...]`.
     - When `allowInProgress === true` AND `expectedCompletionDate > mustAwardBefore` -> `not_met` (`graduation_after_matriculation_cutoff`).
     - When `allowInProgress !== true` OR `expectedCompletionDate` missing -> `unknown` (`conditional_admission_unconfirmed`).
   - If `completion === 'interrupted'` -> ALWAYS `unknown` (`interrupted_study_requires_review`), never auto-pass and never auto-disqualify without an explicit exclusion.

3. **Documented Exemption V4 (`documented_exemption` — Fixes DEF-V4-02)**:
   - Fields: `{ field: 'languageExemption', expected: true, exemptionCategory: 'displaced_scholar_status' | 'medium_of_instruction' | 'nationality_english_majority', requireDocumentedOrigin: true, requireVerifiedStatus: true, postExemptionObligation?: { code: string, description: string } }`.
   - Rejects `origin: 'user_declared'` -> `unknown` (`unverified_exemption_claim`).
   - Verified document + `postExemptionObligation` present -> `status: 'met'`, `conditionality: 'conditional_followup_required'`, `followUpConditions: [postExemptionObligation]` (handles `BY-EVAL-015`).

4. **Conflicting Source Envelope (`conflictingSources` on any rule)**:
   - When `r.conflicting === true` and `Array.isArray(r.conflictingSources)` (length >= 2):
     - Status MUST be `unknown`, `reason: 'conflicting_official_sources'`, and the result MUST return ALL entries in `conflictingSources` (`label`, `publishedDate`, `excerpt`, `url`).
     - Only an explicit `precedenceConfirmation: { confirmedBy: 'secretariat_written_confirmation', confirmedOn: 'YYYY-MM-DD', winningSourceIndex: number }` may resolve the conflict. Newer publication date alone NEVER resolves a conflict (`RULE-03`).

5. **Direct vs Preparatory Pathway (`pathway_routing`)**:
   - Fields: `{ direct: Rule[], preparatory: { rules: Rule[], fundingCoversPreparatory: boolean | 'unknown', receivingInstitutionRecognitionRequired: true, description: string } }`.
   - Evaluates `direct` and `preparatory` independently and returns BOTH sub-outcomes:
     - `directStatus`: `'met' | 'not_met' | 'unknown'`
     - `preparatoryStatus`: `'met' | 'not_met' | 'unknown'`
     - `preparatoryFundingStatus`: `'covered' | 'not_covered' | 'unknown'`
   - Top-level `direct` eligibility NEVER turns `met` merely because `preparatory` is `met`.
   - If `direct` is `not_met` (e.g., Afghan `grade_12_general` for a bachelor's program requiring 13 years / Studienkolleg) and `preparatory` is `met` with `fundingCoversPreparatory === 'unknown'`, top-level scholarship eligibility stays `unknown` (`preparatory_funding_unconfirmed`) while PathFinder clearly distinguishes the preparatory route from direct entry.

---

## 6. Extended Product-Policy Decision Register (`RULE-01` – `RULE-13`)

Extends `tests/fixtures/evaluation/uncertain-product-rules.md` (`RULE-01`–`RULE-06`) with seven newly isolated V4 policy decisions requiring owner/product confirmation before Freebuff enables `met`/`not_met` transitions:

| Rule ID | Affected Cases / Domains | Unresolved Decision | V4 Fail-Closed Default |
| --- | --- | --- | --- |
| `RULE-01` | `BY-EVAL-005`, `012`, `014` | Missing pre-deadline evidence (`unknown` vs `not_met`). | `unknown` (immutable baseline). |
| `RULE-02` | `BY-EVAL-006` | Conflicting self-report vs official transcript. | `unknown` with both values & threshold warning surfaced. |
| `RULE-03` | `BY-EVAL-010` | Conflicting official scholarship sources (overview page vs Call PDF). | `unknown` with both excerpts surfaced; no automatic precedence. |
| `RULE-04` | `BY-EVAL-004`, `008`, `015` | Preservation of unrelated custom prep-plan tasks on reassessment. | Already supported in `src/plan-record.js` (`tasks`); update harness (`DEF-V4-04`). |
| `RULE-05` | `BY-EVAL-001`, `003`, `004` | Inclusive score thresholds & exact 24-month validity/timezone cutoffs. | Inclusive `>=` on scores; fail closed to `unknown` on missing `testDate` or ambiguous same-day timezone boundary. |
| `RULE-06` | `BY-EVAL-019` | Non-waivable administrative authentication barrier (`not_met` vs `unknown`). | `unknown` unless `policyFlags.allowDeclaredUnavailabilityNotMet === true` AND `waiverPolicy === 'explicitly_prohibited'`. |
| `RULE-07` | `BY-EVAL-008` | Reviewed academic field taxonomy (ISCED-F 2013) & subsumption vs closed-list disqualification. | Subsumption allowed only via human-reviewed taxonomy codes; unmapped/interdisciplinary titles stay `unknown`. |
| `RULE-08` | `BY-EVAL-012` | Declared inability to sit mandatory non-substitutable GRE before fixed cutoff (`not_met` vs `unknown`). | Mere absence is ALWAYS `unknown`; declared impossibility yields `not_met` ONLY under explicit policy flag + all 5 preconditions. |
| `RULE-09` | `BY-EVAL-013` | Automatic fee waiver as `derivedBenefits` (not requirement gate); nationality verification threshold; work-experience FTE proration. | Emit fee waiver in `derivedBenefits`; require documented nationality proof; reject unprorated part-time ambiguity as `unknown`. |
| `RULE-10` | `BY-EVAL-017` | Evaluation clock authority (`evaluationNow`) & unsubmitted expired deadlines. | Absent `applicationSubmitted` stays `unknown`; explicit `state: 'not_submitted'` + `evaluationNow > cutoff` + `lateSubmissionsAllowed === false` yields `not_met` only when `policyFlags.allowUnsubmittedExpiredDeadlineNotMet === true` (default `false`). |
| `RULE-11` | `BY-EVAL-018` | Displaying an open unsubmitted applicant-specific round without misleading students into believing submission is complete. | Separate `windowEligibility` (`met`, `windowStatus: 'open'`, `submissionComplete: false`) from `submissionReceipt` (`unknown`). |
| `RULE-12` | `BY-EVAL-015`, conditional admissions | Representing conditional application-stage clearance (placement interview, final-year graduation pending). | Keep 3-value `status` intact; attach `conditionality: 'conditional_followup_required'` + `followUpConditions[]`. |
| `RULE-13` | Direct vs preparatory pathways | Separating preparatory/bridging eligibility and funding coverage from direct degree entry. | Never promote preparatory `met` to direct `met`; keep scholarship funding `unknown` unless `fundingCoversPreparatory === true`. |

---

## 7. Freebuff Integration Checklist (Reviewed Phased Rollout)

1. **Phase A — Defect Hardening (Zero Policy Risk)**:
   - Fix **DEF-V4-01** in `engine/eligibility.js` (`usableProfileFact` rejects `verificationStatus` in `['unreviewed','missing','pending']` and `readability` in `['illegible','partial']`).
   - Fix **DEF-V4-04** in `tests/evaluation-kit.test.js` (seed unrelated tasks via `addTask` and assert `tasksOf(updated)` preserves `2/2` on `PAIR-01`, `PAIR-02`, `PAIR-03`).
   - Fix **LIM-V4-01** in `engine/eligibility.js` (add optional `sectionMins` / `bandMins` to `toefl_ibt` / `ielts_academic`). Acknowledged audit A-1: when both uniform and per-section/band minima are present, `Math.max` applies the stricter value per component; invalid or wrong-family shapes fail closed to `unknown`.
   - Preserve `conflictingSources[]` on `evaluateReviewedScholarship()` results when `r.conflicting === true`.
2. **Phase B — Provenance & Validity Hardening (Coordinate Existing Synthetic Tests)**:
   - Fix **DEF-V4-02** (`documented_exemption` requires documented/verified origin + supports `postExemptionObligation` / `conditionality`).
   - Fix **DEF-V4-03** (add `testDate` to `languageTest` schema and `validityWindow` enforcement to `ielts_academic` / `toefl_ibt`).
3. **Phase C — Policy-Gated V4 Rule Types (After Owner Sign-Off on `RULE-06`–`RULE-13`)**:
   - Integrate `field_of_study` (`RULE-07`), `gre_score` + `track_scoped_rule` (`RULE-08`), `nationality_group_track` + `work_experience` + `derivedBenefits` (`RULE-09`), explicit `not_submitted` expiry + `application_rounds` (`RULE-10`, `RULE-11`), `document_authentication_constraint` (`RULE-06`), `conditional_admission_gate` (`RULE-12`), and `pathway_routing` (`RULE-13`).
   - Validate all 30 fixtures in `tests/fixtures/evaluation/v4-regression-fixtures.json` against the integrated engine without weakening `unknown` or any existing test in `tests/evaluation-kit.test.js`.

### 7.1 Reference Evaluator Handoff Mapping (`tests/helpers/v4-reference-evaluator.js`)

> **Non-authoritative test reference.** `tests/helpers/v4-reference-evaluator.js` is test-only and must not be imported by production (`engine/`, `src/`, `scripts/`). Production decisions belong in `engine/eligibility.js`, `engine/deterministic.js` and owner-approved policy. Unapproved Phase C transitions remain disabled in production even where this reference demonstrates them. Its exported marker is `V4_REFERENCE_AUTHORITY = 'non-authoritative'`.

The pure offline reference evaluator in `tests/helpers/v4-reference-evaluator.js` executes all V4 fixtures in both default fail-closed mode and policy-enabled mode. Freebuff can port each helper directly into the existing deterministic modules:

| Reference Helper | Target Module | Defect / Rule Addressed |
| --- | --- | --- |
| `usableProfileFactV4`, `isConflictingFact` | `engine/eligibility.js` | `DEF-V4-01`, `RULE-02` |
| `checkValidityWindow`, `subtractCalendarMonths`, `evaluateIelts`, `evaluateToefl` | `engine/eligibility.js` & `engine/profile-schema.js` | `DEF-V4-03`, `LIM-V4-01`, `RULE-05` |
| `evaluateDocumentedExemption` | `engine/deterministic.js` | `DEF-V4-02`, `RULE-01`, `RULE-12` |
| `evaluateFieldOfStudy` | `engine/eligibility.js` & `engine/deterministic.js` | `BY-EVAL-008`, `RULE-07` |
| `evaluateGreScore`, `evaluateTrackScopedRule` | `engine/eligibility.js` & `engine/deterministic.js` | `BY-EVAL-011`, `BY-EVAL-012`, `RULE-08` |
| `evaluateNationalityGroupTrack`, `evaluateWorkExperience`, `mergedExperienceMonths` | `engine/eligibility.js` & `engine/deterministic.js` | `BY-EVAL-009`, `BY-EVAL-013`, `RULE-09` |
| `evaluateDeadline`, `evaluateApplicationRounds` | `engine/deterministic.js` | `BY-EVAL-016`, `BY-EVAL-017`, `BY-EVAL-018`, `RULE-10`, `RULE-11` |
| `evaluateDocumentAuthentication` | `engine/deterministic.js` | `BY-EVAL-019`, `RULE-06` |
| `evaluateConditionalAdmissionGate`, `evaluatePathwayRouting` | `engine/deterministic.js` & `engine/afghan-qualification.js` | `RULE-12`, `RULE-13` |
| `evaluateV4Rule` (`conflicting` + `precedenceConfirmation` guard) | `engine/deterministic.js` | `BY-EVAL-010`, `RULE-03` |

