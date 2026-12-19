# Mission 11 independent audit package

Review artefacts only. No application code is changed here.

**Current (2026-12-19)**
- `FINAL-INDEPENDENT-AUDIT.md`: #181, #178 and authentication audit, with decisions A/B/C.
- `OWNER-POLICY-APPROVAL.md`: RULE-01..13 owner worksheet (recommendations, not approvals).
- `RELEASE-BLOCKERS.md`: gates by evidence type (CI, local, hosted, human), findings P0–P3, conditions.
- `final-regressions.audit.mjs`: FIN-01..05 (new #181 defects) and controls FIN-06/07.
- `independent-regressions.audit.mjs`: IND cases from 2026-12-18 (still valid).
- `results/`: raw output per branch (`final-181`, `final-rc`, `final-fb`, `pr181`, `main`, `rc`, `fb`, `m09`).

**Superseded (2026-12-18):** `INDEPENDENT-V4-AUDIT.md`, `PRODUCT-POLICY-DECISIONS.md`, `RELEASE-READINESS.md`.

```bash
BURSYAR_ROOT=/path/to/checkout node --test audit/mission11/final-regressions.audit.mjs
BURSYAR_ROOT=/path/to/checkout node --test audit/mission11/independent-regressions.audit.mjs
```

A failing case documents a defect; each case asserts the conservative outcome.
