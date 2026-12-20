# Mission 07 — Complete Product-Policy Decision Register (`RULE-01` – `RULE-13`)

Extends `tests/fixtures/evaluation/uncertain-product-rules.md` (`RULE-01`–`RULE-06`) with the seven newly isolated V4 policy decisions (`RULE-07`–`RULE-13`).

**Core Invariant**: Every unresolved decision MUST fail closed to `unknown` in production until explicitly approved by the BursYar owner/product governance. Never weaken `unknown` semantics to force fixture parity.

---

## Summary Status Table

| Rule ID | Status | Affected Cases / Domains | Fail-Closed Default | Policy Flag / Mechanism | Blocks |
| --- | --- | --- | --- | --- | --- |
| `RULE-01` | **Immutable Baseline (Confirmed)** | `BY-EVAL-005`, `012`, `014` | `unknown` | None (immutable invariant) | Never override; protects pre-deadline absence |
| `RULE-02` | **Unresolved — Owner Confirmation Required** | `BY-EVAL-006`, `V4-REG-027` | `unknown` (surface both conflicting values) | `isConflictingFact` + conflict list | Automated conflict-resolution UX copy |
| `RULE-03` | **Unresolved — Owner Confirmation Required** | `BY-EVAL-010`, `V4-REG-021`, `V4-REG-028` | `unknown` (surface both official excerpts) | Explicit `precedenceConfirmation` record | Phase C6 conflict resolution workflow |
| `RULE-04` | **Engine Implemented / Harness Lag (`DEF-V4-04`)** | `BY-EVAL-004`, `008`, `015` (`PAIR-01`–`03`) | `src/plan-record.js` preserves `tasks` 2/2 | `addTask` / `tasksOf` in harness | Phase A2 harness alignment only |
| `RULE-05` | **Unresolved — Edge-Case Confirmation Required** | `BY-EVAL-001`, `003`, `004`, `V4-REG-016`, `017`, `023` | Inclusive `>=`; fail closed on missing `testDate` or ambiguous TZ edge | `validityWindow.boundaryInclusive` | Phase B2 leap-day & same-day timezone edge |
| `RULE-06` | **Unresolved — Owner Decision Required** | `BY-EVAL-019`, `V4-REG-014`, `015` | `unknown` | `policyFlags.allowDeclaredUnavailabilityNotMet` (default `false`) | Phase C5 (`BY-EVAL-019` `unknown` → `not_met`) |
| `RULE-07` | **Unresolved — Owner Decision Required** | `BY-EVAL-008`, `V4-REG-001`–`003` | `unknown` for unmapped/interdisciplinary titles | Versioned ISCED-F 2013 table + `allowSubsumption` / `closedList` | Phase C1 (`BY-EVAL-008` `unknown` → `met`) |
| `RULE-08` | **Unresolved — Owner Decision Required** | `BY-EVAL-012`, `V4-REG-004`–`006` | `unknown` | `policyFlags.allowDeclaredUnavailabilityNotMet` (default `false`) | Phase C2 (`BY-EVAL-012` `unknown` → `not_met`) |
| `RULE-09` | **Unresolved — Owner Decision Required** | `BY-EVAL-013`, `BY-EVAL-009`, `V4-REG-007`–`009` | Documented nationality required; fee waiver in `derivedBenefits`; ambiguous part-time → `unknown` | `policyFlags.allowUserDeclaredNationalityForTrack` (default `false`) | Phase C3 (`BY-EVAL-013` `unknown` → `met`) |
| `RULE-10` | **Unresolved — Owner Decision Required** | `BY-EVAL-017`, `V4-REG-010`, `011` | Absent submission state → `unknown`; explicit `not_submitted` + passed cutoff → `not_met` | `policyFlags.allowUnsubmittedExpiredDeadlineNotMet` (default `true` when explicit `not_submitted`) + explicit `evaluationNow` | Phase C4 (`BY-EVAL-017` `unknown` → `not_met`) |
| `RULE-11` | **Unresolved — Owner Safety Decision Required** | `BY-EVAL-018`, `V4-REG-012`, `013` | Separate `windowStatus: 'open'` from `submissionComplete: false` | Split `windowEligibility` vs `submissionReceipt` | Phase C4 (`BY-EVAL-018` safe UI semantics) |
| `RULE-12` | **Unresolved — Owner UX/Schema Decision Required** | `BY-EVAL-015`, conditional admissions, `V4-REG-018`, `020`, `025`, `026` | 3-value `status` preserved + `conditionality: 'conditional_followup_required'` | `conditionality` + `followUpConditions[]` | Phase B1 / C6 conditional badge rendering |
| `RULE-13` | **Unresolved — Owner Decision Required** | Afghan Grade 12 / Studienkolleg / bridging, `V4-REG-022`, `029`, `030` | Direct stays `not_met`/`unknown`; preparatory funding stays `unknown` unless `fundingCoversPreparatory === true` | `pathway_routing` (`directStatus`, `preparatoryStatus`, `fundingCoversPreparatory`) | Phase C6 preparatory pathway routing |

---

## Detailed Register (`RULE-01` – `RULE-13`)

### RULE-01 — Missing Pre-Deadline Evidence (`unknown` vs `not_met`)
- **Status**: **Confirmed Immutable Baseline** (DO NOT weaken).
- **Affected Cases**: `BY-EVAL-005` (missing recommendation letters), `BY-EVAL-012` counterexample (`V4-REG-005`, missing GRE before deadline), `BY-EVAL-014` (`V4-REG-019`, missing UNHCR certificate).
- **Policy Rule**: Mere absence of a document, test score, or exemption proof prior to a deadline MUST remain `unknown`. Planning or intending to obtain a document is not evidence (`met`), nor is it permanent disqualification (`not_met`).

### RULE-02 — Conflicting Applicant Self-Report vs Official Transcript
- **Status**: **Unresolved — Owner Confirmation Required** (fail-closed default active).
- **Affected Cases**: `BY-EVAL-006`, `V4-REG-027`.
- **Unresolved Question**: Confirm that BursYar must NEVER auto-prefer either the official transcript (`3.18`, 2023) or the student self-report (`3.72`, 2024) without explicit user/registrar confirmation, and confirm whether UI should surface a non-binding warning when one value is below the scholarship threshold (`3.50`).
- **Fail-Closed Default**: Return `unknown` (`conflicting_applicant_evidence`) with `conflictingEvidenceCount: 2` and both values quoted verbatim.

### RULE-03 — Conflicting Official Scholarship Sources
- **Status**: **Unresolved — Owner Confirmation Required** (fail-closed default active).
- **Affected Cases**: `BY-EVAL-010`, `V4-REG-021` (unresolved), `V4-REG-028` (resolved via secretariat confirmation).
- **Unresolved Question**: Confirm that publication date alone (e.g., Call PDF published later than Overview Webpage) NEVER establishes precedence automatically, and approve the `precedenceConfirmation` schema (`confirmedBy: 'secretariat_written_confirmation'`, `confirmedOn`, `winningSourceIndex`) as the sole allowed human-reviewed override.
- **Fail-Closed Default**: Return `unknown` (`conflicting_official_sources`) and surface all `conflictingSources[]` entries (`label`, `publishedDate`, `excerpt`, `url`).

### RULE-04 — Preservation of Unrelated Preparation Plan Tasks on Reassessment
- **Status**: **Implemented in Engine (`src/plan-record.js`); Test Harness Lag (`DEF-V4-04`)**.
- **Affected Cases**: `BY-EVAL-004` (`PAIR-01`), `BY-EVAL-008` (`PAIR-02`), `BY-EVAL-015` (`PAIR-03`).
- **Decision Note**: `src/plan-record.js` already stores student-owned tasks via `addTask` / `tasksOf` and preserves them 2/2 across `withReassessment`. Freebuff only needs to update `tests/evaluation-kit.test.js` in Phase A2 to assert `tasksOf(updated)`.

### RULE-05 — Inclusive Score Thresholds & Exact 24-Month Validity / Timezone Cutoffs
- **Status**: **Unresolved — Edge-Case Confirmation Required**.
- **Affected Cases**: `BY-EVAL-001`, `BY-EVAL-003`, `BY-EVAL-004`, `V4-REG-016`, `V4-REG-017`, `V4-REG-023`.
- **Unresolved Question**:
  1. Confirm inclusive `>=` on overall and band/section thresholds (`6.5 >= 6.5`, `6.0 >= 6.0`).
  2. Confirm exact calendar-month subtraction (`2027-02-01` minus 24 months = `2025-02-01` inclusive) and leap-day clamping (`2028-02-29` minus 24 months = `2026-02-28`).
  3. Confirm fail-closed `unknown` when a test falls on the exact boundary day and the scholarship's `anchorTimezone` is unspecified.
- **Fail-Closed Default**: Missing `testDate` or missing `anchorDate` returns `unknown` (`missing_test_date` / `missing_validity_anchor`); clearly expired dates return `not_met` (`test_score_expired`).

### RULE-06 — Non-Waivable Document Authentication Barrier (`not_met` vs `unknown`)
- **Status**: **Unresolved — Owner Decision Required**.
- **Affected Cases**: `BY-EVAL-019`, `V4-REG-014`, `V4-REG-015`.
- **Unresolved Question**: When a verified/acknowledged hard administrative barrier prevents obtaining a required wet-ink apostille before cutoff, `waiverPolicy === 'explicitly_prohibited'`, and `acceptedSubstitutes` is empty, should BursYar return `not_met` (matching `BY-EVAL-019` fixture) or keep `unknown` with a critical barrier warning?
- **Fail-Closed Default**: `unknown` (`authentication_barrier_policy_pending`) unless `policyFlags.allowDeclaredUnavailabilityNotMet === true`. In **all** cases, BursYar MUST NEVER suggest `excludedSubstitutes` (`notary_affidavit`, `electronic_copy`, `embassy_letter`).

### RULE-07 — Reviewed Academic Field Taxonomy & Subsumption Policy
- **Status**: **Unresolved — Owner Decision Required**.
- **Affected Cases**: `BY-EVAL-008`, `V4-REG-001`, `V4-REG-002`, `V4-REG-003`.
- **Unresolved Question**:
  1. Approve UNESCO **ISCED-F 2013** as BursYar's canonical reviewed academic taxonomy.
  2. Approve parent-to-child subsumption (`0713` Electrical Engineering under `071` Engineering → `met`) ONLY when `mappingReviewStatus` is `'human_reviewed_alias' | 'issuer_coded'` and `allowSubsumption === true`.
  3. Confirm that unmapped free-text titles (`V4-REG-002`) and interdisciplinary/adjacent disciplines (e.g., `0613` Computer Science vs `071` Engineering when `closedList: false`) MUST stay `unknown`, whereas disjoint broad groups (`0222` History) under `closedList: true` return `not_met` (`V4-REG-003`).
- **Fail-Closed Default**: Unmapped or non-reviewed titles always return `unknown` (`unmapped_field_of_study`).

### RULE-08 — Declared Inability to Sit Mandatory Non-Substitutable Exam (`not_met` vs `unknown`)
- **Status**: **Unresolved — Owner Decision Required**.
- **Affected Cases**: `BY-EVAL-012`, `V4-REG-004`, `V4-REG-005`, `V4-REG-006`.
- **Unresolved Question**: When an applicant explicitly confirms `availability: 'cannot_obtain_before_cutoff'` for a mandatory, non-substitutable GRE before a fixed UTC cutoff (`2026-12-22T23:59:00Z`), should the engine return `not_met` (matching `BY-EVAL-012`) or stay `unknown` with a critical blocker?
- **Mandatory Guardrails**: Mere absence of a GRE score (`V4-REG-005`) MUST remain `unknown` under `RULE-01`. Transition to `not_met` is permitted ONLY when all 5 preconditions hold: (1) `targetTrack` matched, (2) `availability === 'cannot_obtain_before_cutoff'`, (3) `rule.noSubstitution === true`, (4) valid `rule.submissionCutoff`, and (5) `policyFlags.allowDeclaredUnavailabilityNotMet === true`.
- **Fail-Closed Default**: `unknown` (`gre_unavailable_policy_pending`).

### RULE-09 — Nationality-Based Tracks, Work Experience Verification & Automatic Fee Waivers
- **Status**: **Unresolved — Owner Decision Required**.
- **Affected Cases**: `BY-EVAL-013`, `BY-EVAL-009`, `V4-REG-007`, `V4-REG-008`, `V4-REG-009`.
- **Unresolved Questions**:
  1. Confirm automatic fee waivers (e.g., EUR 75 Annex B waiver) are emitted exclusively as `derivedBenefits[]`, NEVER as an eligibility pass/fail gate.
  2. Confirm whether priority-country track selection requires verified passport/document provenance (`requireDocumentedNationality: true`, default `unknown` on `user_declared` in `V4-REG-008`) or allows `user_declared` with an unverified-track warning (`policyFlags.allowUserDeclaredNationalityForTrack`).
  3. Confirm that overlapping employment periods are deduplicated via interval merging (no double counting) and that part-time roles without an explicit scholarship FTE proration clause stay `unknown` (`ambiguous_employment_hours`).
  4. Confirm `nationality` is NEVER inferred from `educationCountry`.
  5. **Conservative default until a day-counting policy is approved:** the `>= minimumMonths × 31` day fallback applies only to one continuous merged period. Separate periods whose summed days reach that bound but whose whole months do not stay `unknown` (`employment_duration_policy_unresolved`); they never become `met` by summed days.

### RULE-10 — Evaluation Clock Authority & Unsubmitted Expired Deadlines
- **Status**: **Unresolved — Owner Decision Required**.
- **Affected Cases**: `BY-EVAL-017`, `V4-REG-010`, `V4-REG-011`.
- **Unresolved Questions**:
  1. Confirm clock authority: caller/server passes explicit UTC `evaluationNow` (never client `Date.now()` inside deterministic rules).
  2. Confirm that ONLY an explicit `applicationSubmission.value.state === 'not_submitted'` + `evaluationNow > deadline` + `lateSubmissionsAllowed === false` yields `not_met` (`V4-REG-010`), while an omitted/unknown submission state (`V4-REG-011`) MUST stay `unknown` (`submission_state_unknown`) even after the deadline passes.
  3. Confirm other eligibility criteria remain independently assessable for next-cycle planning when a deadline is `not_met`.

### RULE-11 — Applicant-Specific Rounds: Window Availability vs Completed Submission
- **Status**: **Unresolved — Owner Safety Decision Required**.
- **Affected Cases**: `BY-EVAL-018`, `V4-REG-012`, `V4-REG-013`.
- **Unresolved Question**: Showing a bare `deadline: met` on an unsubmitted open round risks misleading applicants into thinking their application has already been submitted. Confirm the V4 split design:
  - `application_rounds` evaluates **window eligibility**: `status: 'met'`, `windowStatus: 'open'`, `selectedRoundId: 'round_2'`, `submissionComplete: false` (explicitly excluding `round_3` for non-EU full-scholarship applicants).
  - A paired `submission_receipt` state remains `unknown` until the applicant records an actual submission timestamp.
  - All eligible rounds closed with explicit `not_submitted` (`V4-REG-013`) yields `not_met` (`all_eligible_rounds_closed`).

### RULE-12 — Conditional Application-Stage Clearance (`conditionality` + `followUpConditions`)
- **Status**: **Unresolved — Owner UX/Schema Decision Required**.
- **Affected Cases**: `BY-EVAL-015` (`V4-REG-020`), `V4-REG-018`, `V4-REG-025`, `V4-REG-026`.
- **Unresolved Question**: Confirm preserving the immutable 3-value `status` enum (`met | not_met | unknown`) and attaching orthogonal `conditionality: 'conditional_followup_required'` + `followUpConditions[]` whenever:
  - A verified exemption requires a post-application placement interview (`BY-EVAL-015` / `V4-REG-020`), OR
  - An `in_progress` final-year degree is provisionally allowed before a concrete matriculation cutoff (`V4-REG-018`).
  - Confirm `expectedCompletionDate > mustAwardBefore` returns `not_met` (`V4-REG-026`) and `completion: 'interrupted'` ALWAYS returns `unknown` (`V4-REG-025`).

### RULE-13 — Direct vs Preparatory / Bridging Pathways
- **Status**: **Unresolved — Owner Decision Required**.
- **Affected Cases**: Afghan `grade_12_general` / `grade_12_vocational` / `class_14_vocational` / `interrupted` credentials, Studienkolleg, UBC Vantage One, pre-sessional English (`V4-REG-022`, `V4-REG-029`, `V4-REG-030`).
- **Unresolved Question**: Confirm strict separation of `directStatus`, `preparatoryStatus`, and `fundingCoversPreparatory`:
  1. Preparatory eligibility MUST NEVER promote `directStatus` to `met`.
  2. Nuffic/Anabin general country descriptions are NOT institutional recognition; `receivingInstitutionRecognitionRequired: true` stays `unknown` without verified institutional confirmation (`V4-REG-022`).
  3. If `fundingCoversPreparatory === false`, scholarship funding returns `not_met` (`V4-REG-029`); if `'unknown'`, stays `unknown`; if `true` with verified institutional recognition, returns `met` with `pathwayKind: 'preparatory'`, `directStatus: 'not_met'`, `preparatoryStatus: 'met'`, and `conditionality: 'conditional_followup_required'` (`V4-REG-030`).
