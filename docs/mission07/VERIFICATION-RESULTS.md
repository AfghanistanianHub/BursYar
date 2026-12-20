# Mission 07 — Fresh Verification Results

- **Verification Date**: `2026-12-18` (UTC)
- **Node Runtime**: Node.js v24.x (`>=24.12 <25` per `package.json`)
- **Workspace Provenance**: Non-git AI Studio snapshot corresponding to `work/rc-integration-2026-12-16` checkpoint `9e256046e7d450f39e059406eae2474d943c22e8` / `main` `36c853ccfaddbe82cef1a54d1feb913aaac6e9c1`.
- **Production Engine / Freebuff Files Modified**: **None (0 files)**.

---

## 1. Command Execution Matrix (Actual Commands & Exit Codes)

| Command | Exit Code | Result Summary |
| --- | --- | --- |
| `node --test tests/evaluation-v4-package.test.js` | `0` | **8/8 pass, 0 fail** — Draft 2020-12 schema check (30 fixtures), negative schema rejections, all 6 unsupported-status cases + 11 core domains positive/counterexample coverage, EN/FA/PS LTR/RTL native-script parity, baseline fidelity on all 30 fixtures, `DEF-V4-01`..`DEF-V4-04` + `LIM-V4-01` reproductions, all 30 fixtures verified end-to-end against `evaluateV4Rule` in both default fail-closed and policy-enabled modes, and unit edge cases (provenance gate, per-section TOEFL, overlapping work-experience interval deduplication, offline clock guard). |
| `npm run test:evaluation:kit` | `0` | **5/5 pass, 0 fail** — Existing 19-case Evaluation Kit untouched; 6 documented baseline mismatches unchanged (`BY-EVAL-008`, `BY-EVAL-012`, `BY-EVAL-013`, `BY-EVAL-017`, `BY-EVAL-018`, `BY-EVAL-019`); `PAIR-01..03` baseline harness output confirmed. |
| `node --test verification/independent-evidence.test.mjs` | `0` | **41/41 pass, 0 fail** — Independent evidence provenance and fail-closed conflict/rejection guards intact. |
| `npm run test:evaluation` (`node verification/evaluate.mjs`) | `0` | **60/60 pass, 0 fail** — Offline excerpt fixtures, synthetic uncertainty cases, and Oxford synthetic compositions across `en`, `fa`, `ps`. |
| `node scripts/check-research.mjs` | `0` | **13 shipped rows, 0 overdue** as of `2026-12-18`. |
| `npm run build` (`vite build`) | `0` | **Succeeded** (`✓ built in 9.44s`; OCR assets prepared cleanly via `prebuild`). |

---

## 2. Known Pre-Existing Workspace Constraints (Non-Regression)

| Command | Exit Code | Cause |
| --- | --- | --- |
| `git status` / `tests/release-check.test.js:70` | `128` / `1` | Container snapshot has no `.git` directory (`git cat-file -t 15c2fcb137d0ac170c57f709eef11414484120d0` requires a cloned git repository). All 893 other baseline tests pass in a full run; run `tests/release-check.test.js` in the cloned GitHub checkout of `work/rc-integration-2026-12-16`. |
| `npm run lint` | `1` | `package.json` defines no `"lint"` script (`Script not found "lint"`). |

---

## 3. Verified 30-Fixture Coverage Breakdown (`V4-REG-001` – `V4-REG-030`)

All 30 fixtures were validated against:
1. `tests/fixtures/evaluation/v4-regression-fixtures.schema.json` (Ajv Draft 2020-12, `strict: true`).
2. `engine/deterministic.js` (`evaluateReviewedScholarship`) for exact `baselineEngineStatus` fidelity.
3. `tests/helpers/v4-reference-evaluator.js` (`evaluateV4Rule`) in BOTH default fail-closed mode (`v4DefaultStatus`) AND policy-enabled mode (`v4PolicyEnabledStatus`, `v4ReasonCode`, and all orthogonal metadata assertions).

| Domain | Fixture IDs | Positive / Counterexample / Defect Split |
| --- | --- | --- |
| `field_of_study` (`BY-EVAL-008`) | `V4-REG-001`, `002`, `003` | 1 positive (`met`), 2 counterexamples (`unknown`, `not_met`) |
| `gre_and_availability` (`BY-EVAL-012`) | `V4-REG-004`, `005`, `006` | 1 policy-gated positive (`unknown -> not_met`), 2 counterexamples (`unknown`, `not_met`) |
| `nationality_track_and_experience` (`BY-EVAL-013`, `009`) | `V4-REG-007`, `008`, `009` | 1 positive (`met` + `derivedBenefits`), 1 counterexample (`unknown`), 1 defect repro (`DEF-V4-01`) |
| `passed_unsubmitted_deadline` (`BY-EVAL-017`) | `V4-REG-010`, `011` | 1 positive (`not_met`), 1 counterexample (`unknown` on omitted submission state) |
| `applicant_specific_rounds` (`BY-EVAL-018`) | `V4-REG-012`, `013` | 1 positive (`met`, `windowStatus: open`, `submissionComplete: false`), 1 counterexample (`not_met`) |
| `document_authentication` (`BY-EVAL-019`) | `V4-REG-014`, `015` | 1 policy-gated positive (`unknown -> not_met`), 1 counterexample (`unknown`) |
| `test_validity_window` (`BY-EVAL-001`, `003`, `004`) | `V4-REG-016`, `017`, `023` | 1 positive (`met`), 2 defect repros (`DEF-V4-03`: expired `not_met`, undated `unknown`) |
| `conditional_admission` | `V4-REG-018`, `025`, `026` | 1 positive (`met` + `conditional_followup_required`), 2 counterexamples (`unknown`, `not_met`) |
| `exemptions` (`BY-EVAL-014`, `015`) | `V4-REG-019`, `020` | 1 defect repro (`DEF-V4-02`: self-report `unknown`), 1 positive (`met` + `conditional_followup_required`) |
| `conflicting_sources` (`BY-EVAL-006`, `010`) | `V4-REG-021`, `027`, `028` | 2 counterexamples (`unknown`, 2 conflicts surfaced), 1 positive (`met` via `precedenceConfirmation`) |
| `direct_vs_preparatory_pathway` | `V4-REG-022`, `029`, `030` | 2 counterexamples (`unknown`, `not_met`), 1 positive (`met`, `pathwayKind: preparatory`, `directStatus: not_met`) |
| `per_section_language_threshold` (`BY-EVAL-002`, `LIM-V4-01`) | `V4-REG-024` (+ unit counterexample) | 1 positive (`met` on `S=21, W=23`), plus unit test verifying `W=21` → `not_met` |

- **Immutable `unknown` check**: `30/30` fixtures assert `preservesUnknownSemantics === true`.
- **Synthetic-only check**: `30/30` fixtures assert `syntheticOnly === true` (zero real PII).
- **Trilingual/RTL parity check**: `30/30` fixtures verified for `en` (`ltr`), `fa` (`rtl`, native Persian/Dari script), and `ps` (`rtl`, native Pashto script).
