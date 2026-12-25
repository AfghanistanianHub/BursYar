# Mission 38 — High-accuracy PDF, OCR and academic document intelligence

> Superseded in part by [Mission 39 scan fixes](../mission39/SCAN-FIXES.md): the
> compact `4.0.0_best_int` models are shipped again, and rendering density,
> contrast handling and time limits changed.

Branch: `security/mission38-academic-document-intelligence`
Base: `4bfdd761c0202d7e303b0feface4032357cce73b`
Status: local implementation and verification complete; draft PR only. No merge to
`main`, no public beta deployment and no paid or external AI service.

## Deliverables in this folder

| Document | Purpose |
| --- | --- |
| [ROOT-CAUSE-ANALYSIS.md](ROOT-CAUSE-ANALYSIS.md) | Code audit and reproduced causes of the 19-page OCR / zero-claim defect |
| [IMPLEMENTATION-REPORT.md](IMPLEMENTATION-REPORT.md) | What changed, why, security/privacy boundaries and trade-offs |
| [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md) | Synthetic EN/FA/PS benchmark method, before/after CER/WER, controlled `best_int` vs full-model ablation, numeric fields, time and memory |
| [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md) | Unit, parser, browser, regression and model-asset verification results |
| [PROTECTED-STAGING-INTEGRATION.md](PROTECTED-STAGING-INTEGRATION.md) | Safe, reversible protected-staging rollout and rollback instructions |
| `evidence/benchmark-results.json` | Raw canonical benchmark runs used by the tables |

Reference docs: `docs/OCR-PIPELINE.md` (updated for the Mission 38 pipeline),
`verification/mission38-benchmark.mjs` and
`verification/mission38-document-intelligence-browser.mjs`.

## Non-negotiable constraints honored

- Extraction remains local in the browser: PDF.js, image processing and
  Tesseract run on first-party assets only. No document bytes, images or OCR text
  are sent to an AI provider.
- OCR output is never marked verified: records keep
  `authenticity: "not_verified"`, `translationStatus: "not_assessed"` and
  `verificationStatus: "not_verified"` on pending claims.
- Tolerant parser matches are flagged `uncertain: true`; missing fields are never
  fabricated; dates and identifiers are not auto-extracted.
- Existing authentication, storage, ownership, unknown semantics and duplicate
  conflict rule are preserved. Conflicting claims still clear pending claims and
  require manual review.
- English stays LTR and Dari/Pashto stay RTL; the new side-by-side review grid
  flows in reading order for each language.
- Mission 37 files are untouched; see the integration note in
  [PROTECTED-STAGING-INTEGRATION.md](PROTECTED-STAGING-INTEGRATION.md).
