# Mission 42 — Remaining release gates

**Verdict: the OCR document-language defect is closed in code and verified on
the synthetic/local suites; the reconciled independent audit findings M42-01 to
M42-06 are closed, while M42-07 (real-device Pashto layout jump) remains open.
The branch is ready for focused independent re-audit and CI confirmation. NOT
ready for staging deployment, merge or public beta launch.**

Exact code head: commit `6cf3b896d28f678a2ced187de2e73723ecd1e6ab`
(on top of merge `9d598294020f3bf468ea9bb62d7f86984aaa8a67`; contains
implementation commit `5906c4290f383cfdc7425240a9a6c20ff75c4b44`, the reconciled
audit fixes from `5555377` via merge `25b8c8f2401837c702e70a9730870d3c091034db`,
PNG/race test fixes `33e90e8` and `e0267b2` via merge
`dff3bbbaf7fbe9b3cfc1e4576ea7326499c471c4`, readability fix
`7327813a95fbe145c4e83c6dbca0314f38e84fb7`, automatic wordless-noise gate
`17f5829112de69ce6219f046605201a2e556488d` with 19/50-page test and handoff
documents `189205ad1f03fe3dda027fb6f0b571437f13c7cc`; `6cf3b89` keeps manual
medium-confidence readings readable and flags unmarked Arabic under manual
mixed/combined choice as ambiguous, while both automatic guards keep the
`mission25-pdf` faded-scan manual fallback).

No merge, deployment, public-beta enablement, production infrastructure change,
Admin Studio change or Research Studio change was performed. The Mission 41
release gates remain in force, with these Mission 42 updates:

| Gate | State after Mission 42 | Owner / next action |
| --- | --- | --- |
| Independent recheck of the final OCR/evidence remediation | **Requested** on the final remediation candidate in draft PR #203; see [FINAL-INDEPENDENT-RECHECK-HANDOFF.md](FINAL-INDEPENDENT-RECHECK-HANDOFF.md). | Independent auditor; do not stage until the recheck and CI on the exact final commit are reviewed. |
| Independent audit fixes M42-01 to M42-06 | **Closed** on this branch and covered by `tests/mission42-defects.test.js` and the Mission 40 browser checks; full evidence in `audit/mission42/`. | Independent reviewer verification during re-audit. |
| M42-07 — Pashto font layout jump | **Open**: needs measurement on a real Android phone and iPhone before any tuning; deliberately unchanged. | Real-device QA before staging/public beta. |
| Staging deployment | **Not performed**. | Owner/operator only after focused re-audit and green CI on the exact commit. |
| CI on exact final commit | **Required**: all 8 jobs green on the final head (recorded on PR #203 checks and the final report). | Auditor/owner review of PR #203 checks. |
| M26-B03 — fluent Dari/Pashto translation review | **Unresolved**: **387 registered rows pending human review, 0 approved** (317 earlier + 54 Mission 38–41 rows + 11 Mission 42 OCR-language rows + 5 Mission 42 remediation rows). Mission 42 added `docs/mission42/TRANSLATION-REVIEW.md`; all rows remain `PENDING_HUMAN_REVIEW` in the Mission 31 worksheets. | Fluent Dari/Pashto reviewers; fill decisions in `docs/mission31/*-HUMAN-REVIEW.tsv` (all 387 rows); review the Mission 42 worksheet. |
| OCR accuracy and evidence boundary | **Preserved**: auto mode recognises English, Dari, Pashto and mixed documents; uncertain detection (`language_uncertain`) stays in `review`; manual override never verifies a page; illegible faded scans still open empty for manual transcription (`mission25-pdf` fixed and passing); OCR records remain `authenticity: 'not_verified'` with pending student decisions. Benchmarks are synthetic, not real-document guarantees. | Reviewers accept or schedule further real-document validation; users must review text; handwritten/stamped/degraded scans may still need high accuracy, per-page reprocess, manual language override or manual transcription. |
| Mobile memory safeguards | **Preserved**: low-memory option still bounds rasterization and one-page-at-a-time processing; Mission 40/42 browser suites pass. | Real low-memory device testing remains a separate owner/device gate. |
| All Mission 41 gates (D-13/14/17/18/19/20/21, B34-01…06, M26-B01/B02/B04, M28-D01, M30-PUB-02, Mission 28 cleanup, legal review, owner launch approval) | **Unchanged** — see [docs/mission41/REMAINING-RELEASE-GATES.md](../mission41/REMAINING-RELEASE-GATES.md). | Same owners; no gate was silently closed by Mission 42. |

## What Mission 42 does not claim

- No claim that OCR is perfect or that synthetic fixtures represent all real
  Afghan academic documents.
- No change to verification semantics: OCR text, language detection and manual
  overrides are not issuer verification.
- No claim of human translation approval: the 11 new messages are pending
  fluent review like the rest of the 387-row registry (11 OCR-language rows plus
  5 remediation rows).
- No production or staging change; staging waits for the focused independent
  re-audit on the exact commit.
