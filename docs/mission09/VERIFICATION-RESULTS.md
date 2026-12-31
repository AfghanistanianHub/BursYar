# Mission 09 — Executable Verification Results

- **Date**: `2026-12-18` (UTC)
- **Repository**: `AfghanistanianHub/BursYar`
- **Baseline Reference**: PR #177 (`review/mission07-v4-intake-2026-12-18`, SHA `de9e10e4011bbeedf8e4853a501d1b2032d44887`)
- **Working Branch**: `work/mission09-v4-reference-hardening`
- **Runtime**: Node.js `v22.23.5`, pure offline execution, zero new runtime dependencies.

---

## 1. TDD Step 1 — Baseline Reproductions (Before Fix on `de9e10e4`)

Command:
```bash
node --test --test-reporter=spec tests/evaluation-v4-adversarial.test.js
```

Result: **Exit code 1 — 20 failed, 1 passed** (every mandatory defect `V4-INT-01`..`V4-INT-08` and every adversarial scenario reproduced as a failing test against the unmodified `de9e10e4` evaluator; only the default-policy-flag guard passed):

```text
✖ V4-INT-01: incomplete applicant cohort must return unknown, never not_met
✖ V4-INT-02: submission receipts must bind to scholarship, programme, and application cycle
✖ V4-INT-03: invalid TOEFL/IELTS threshold maps and unsupported score scales fail closed
✖ V4-INT-04: malformed GRE thresholds, types, missing minimums, and unsupported ranges fail closed
✖ V4-INT-05: user-declared substitute document must not count as verified documentary evidence
✖ V4-INT-06: field_of_study uses trusted versioned taxonomy and ignores/rejects spoofed parentCodes
✖ V4-INT-07: incomplete work-experience histories remain unknown unless completeness is established
✖ V4-INT-08: application round must not be shown open before opensAt; validate opening/closing/timezone metadata
✖ Adversarial 1: conflicting legacy and new submission records return unknown
✖ Adversarial 2: future-dated or impossible submission timestamps return unknown
✖ Adversarial 3: minute-precision deadline boundary applies to new applicationSubmission receipts too
✖ Adversarial 4: leap-year and calendar-month validity boundaries handle clamping and invalid dates
✖ Adversarial 5: malformed nested rules fail closed to unknown
✖ Adversarial 6: overlapping or ambiguous scholarship tracks fail closed to unknown
✖ Adversarial 7: future employment evidence fails closed to unknown
✖ Adversarial 8: conditional admission without complete follow-up obligations or matching degree level fails closed
✖ Adversarial 9: source precedence not bound to the winning official rule fails closed to unknown
✖ Adversarial 10: false issuer verification claims fail closed to unknown
✖ Adversarial 11: hypothetical facts entering real eligibility assessment fail closed to unknown
✖ Adversarial 12: minimum_degree preserves production contradiction guard
✔ Policy defaults keep owner-dependent transitions disabled
ℹ tests 21 | pass 1 | fail 20
```

---

## 2. TDD Step 2 & Final Verification (After Hardening & 65-Case Expansion)

| Verification Command | Exit Code | Result Summary |
| --- | --- | --- |
| `node --test --test-reporter=spec tests/evaluation-v4-adversarial.test.js` | `0` | **21/21 passed, 0 failed** (`V4-INT-01`–`V4-INT-08`, `Adversarial 1`–`12`, policy defaults) |
| `node --test --test-reporter=spec tests/evaluation-v4-package.test.js` | `0` | **8/8 passed, 0 failed** (Draft 2020-12 schema + negative tests, 65 fixtures >= 60, original 30 IDs preserved, EN/FA/PS RTL parity, baseline engine fidelity on all 65 cases, default + policy-enabled evaluation across all 65 cases = 130 runs, edge cases) |
| Original 30 fixture immutability check vs `de9e10e4` | `0` | `VERIFIED: original 30 fixtures (V4-REG-001..V4-REG-030) are 100% identical to baseline de9e10e4.` |
| `npm run test:evaluation:kit` | `0` | **5/5 passed, 0 failed** (existing 19-case synthetic kit and 3 reassessment pairs preserved) |
| `npm run test:evaluation` | `0` | **60/60 checks passed** (`"passed": true`, offline trilingual excerpt fixtures) |
| `node --test verification/independent-evidence.test.mjs` | `0` | **41/41 passed, 0 failed** |
| `node --test tests/*.test.js` (full test suite) | `0` | **774 total: 771 passed, 0 failed, 3 skipped** |

---

## 3. Acceptance Gate Checklist

- [x] **All eight independently reproduced defects resolved** (`V4-INT-01` – `V4-INT-08`).
- [x] **All original 30 fixtures preserved** (`V4-REG-001` – `V4-REG-030` deep-equal to `de9e10e4`).
- [x] **At least 60 total meaningful regression cases** (**65 total synthetic fixtures**: `V4-REG-001` – `V4-REG-065`, all with EN `ltr` / FA `rtl` / PS `rtl` native-script parity).
- [x] **Zero false-`met` results in required adversarial scenarios** (`ADV-01` – `ADV-14`).
- [x] **No missing-evidence-to-`not_met` shortcuts** (`V4-INT-01`, `V4-INT-07`, `V4-REG-005`, `V4-REG-011`, `V4-REG-031`, `V4-REG-032`, `V4-REG-046`).
- [x] **Optional owner-dependent policy transitions disabled by default** (`DEFAULT_POLICY_FLAGS.allowDeclaredUnavailabilityNotMet === false`, `allowUserDeclaredNationalityForTrack === false`).
- [x] **Deterministic, offline, and zero new runtime dependencies** (zero network calls, zero implicit `Date.now()`, zero `package.json` changes).
- [x] **Strict ownership boundary honored** (zero edits to `engine/`, `src/`, Firebase config, auth, or production deployment).
