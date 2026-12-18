# Mission 11 independent audit package

Review artefacts only. No production code is changed here.

- `INDEPENDENT-V4-AUDIT.md`: evidence integrity, independent evaluation, security/privacy, product coherence, multilingual accessibility.
- `PRODUCT-POLICY-DECISIONS.md`: RULE-01..13 register (recommendations, not approvals).
- `RELEASE-READINESS.md`: verified gates, P0–P3 findings, remediation, decision (**NO-GO**).
- `independent-regressions.audit.mjs`: 18 independent synthetic counterexamples, 2 latent-defect analogues and 1 policy guard.
- `results/`: raw output of that file against main, RC #160, #178 and #179.

```bash
BURSYAR_ROOT=/path/to/checkout node --test audit/mission11/independent-regressions.audit.mjs
```

A failing case documents a defect; each case asserts the conservative outcome.
