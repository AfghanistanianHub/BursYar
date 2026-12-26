# Mission 09 independent intake review (2026-12-18)

Target: Mission 07 review branch at de9e10e4011bbeedf8e4853a501d1b2032d44887.
Delivered Antigravity local commit: 5454a31bc4190d3a3f01d0b4ce119b651f57b6f9.
Archive SHA-256 independently computed: 1c23380ceb1b4b09e131d0201cf1929974b4f42e8f7b89e382c4018902a8a25e.
The pasted agent report misstates the ZIP digest; the archive's internal ten-file manifest passes.

## Independent verification
- ZIP integrity and all ten listed checksums passed.
- Git patch applied cleanly to the baseline V4 delivery files and reproduced all seven changed repo files byte-for-byte. Bundle advertises the reported local commit; full bundle prerequisite verification was not performed here.
- All 65 JSON cases pass Draft 2020-12 schema validation using Python jsonschema, and the original 30 case objects are deeply identical.
- Red: 20 failures and 1 pass on the original reference helper (exit 1).
- Green: 21/21 adversarial tests plus 7/7 non-Ajv V4 package tests (28 total, exit 0), including 65 default and 65 enabled reference evaluations. Ajv-specific test was omitted only in a temporary local copy because Ajv was absent. Full npm/build verification remains CI work.
- No production files or non-V4 tests were changed.

## Two residual production integration gates
Synthetic probes independently executed against hardened reference helper:
1. **INT-09-TZ:** rule IELTS 6 overall/5 each, inclusive 24-month validity anchored to evaluation date in America/Vancouver; test date 2024-12-17, explicit evaluation clock 2026-12-18T01:00:00Z. Local date is 2026-12-17, yet reference returns not_met/test_score_expired because it slices the UTC date. Respect reviewed anchor timezone or return unknown if the anchor convention is unresolved. Add both UTC/local date boundary tests; do not silently change approved existing date policies.
2. **INT-09-CLOCK:** work_experience minimumMonths 12, issuer_verified/verified interval 2098-01-01 to 2099-01-01, no evaluationNow. Reference returns met/work_experience_met. Production must provide a valid explicit authoritative clock for date-sensitive employment (and submission/validity rules where relevant); absent invalid clock or future evidence must fail closed. Add missing/invalid clock and future date regressions while retaining the historical fixture semantics or obtaining explicit policy review.

These are release gates, not reasons to discard the test-only intake. Do not port the reference helper verbatim to production. Server-side provenance authority and owner-dependent policy approvals remain mandatory. No main merge, deployment, or new runtime dependencies authorized.
