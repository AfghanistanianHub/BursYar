# Mission 42 — Before/after OCR language benchmarks

Evidence file: [`docs/mission42/evidence/ocr-language-benchmark.json`](evidence/ocr-language-benchmark.json)
(re-generated `2026-12-26T05:02:46.070Z` after the Mission 42 reconciliation merge).

Script: `verification/mission42-ocr-language-benchmark.mjs`
(`node verification/mission42-ocr-language-benchmark.mjs`).

Environment: Node v24.22.1, Linux cloud sandbox, Playwright Chromium headless
shell 159.0.8154.6 with local library/font paths, real self-hosted Tesseract.js
worker and compact `4.0.0_best_int` models from this application's origin, real
`extractDocumentText` in the browser, standard extraction mode, mocked
unsigned-in page only. No inference, hosted service or network request was
used. All fixtures are synthetic browser-rendered scans.

## Method

- **Before (audited baseline behaviour):** OCR model tied to the interface
  language — English interface uses `eng`, Dari interface uses `fas`, Pashto
  interface uses `pus`.
- **After (Mission 42):** default `auto` mode loads `eng+fas+pus` together and
  classifies the recognised document text; uncertain detection is flagged.
- Same 5 synthetic documents × 3 interface languages = 15 before/after pairs
  (30 real OCR runs), same fixture images and scoring.
- Fixtures:
  - `en-transcript`: 8-line English academic transcript (institution, tolerant
    degree, cumulative GPA, award date, program, synthetic notice).
  - `en-certificate`: 7-line English degree certificate (institution, degree,
    cumulative GPA, award date, synthetic notice).
  - `fa-document`: 8-line right-to-left Dari certificate with university,
    record, degree, GPA and date lines.
  - `ps-document`: 8-line right-to-left Pashto certificate with university,
    degree, GPA and date lines.
  - `mixed-document`: English lines plus Dari lines on one page.
- Field recall is the fraction of expected fields matched in the normalised
  extracted text (`normalizeText` maps Persian/Arabic digits, normalises
  yeh/kaf, removes bidi/diacritics and collapses whitespace). Expected fields:
  institution, degree, GPA and award date for English documents; university,
  record/degree, GPA label/value and year for Dari; university, degree, GPA
  label/value and year for Pashto; English institution/degree/GPA plus Dari
  university/record/degree for mixed. A wrong-language OCR pass that returns no
  readable text is recorded as a failed run (`emptyFile`) with 0 recall.

## Overall result

| Phase | Interface model policy | Runs | Fields matched | Field recall | Detection correct | Uncertain pages | Failed runs | Mean page confidence |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | UI language → `eng`/`fas`/`pus` | 15 | 38/75 | **50.7%** | 6/15 | 11/15 | 6/15 | 79.56 over 9 successful pages |
| After | `auto` (`eng+fas+pus`) | 15 | 75/75 | **100.0%** | 15/15 | 0/15 | 0/15 | **91.80** over 15 pages |

Pair comparison: **10 improved, 5 equal (already matching UI/document language),
0 regressed**.

Mean per-page duration in this synthetic run was 3,254 ms before and 1,435 ms
after; auto avoided failed or retried wrong-model passes here. This is a
synthetic measurement, not a general speed guarantee.

## Per interface × document pair

| Interface | Document | Before model | Before recall | After detected | After recall | Change |
| --- | --- | --- | ---: | --- | ---: | ---: |
| en | en-transcript | eng | 100% | eng | 100% | 0 pts |
| en | en-certificate | eng | 100% | eng | 100% | 0 pts |
| en | fa-document | eng | 0% | fas | 100% | +100 pts |
| en | ps-document | eng | 0% | pus | 100% | +100 pts |
| en | mixed-document | eng | 50% | eng+fas | 100% | +50 pts |
| fa | en-transcript | fas | 0% | eng | 100% | +100 pts |
| fa | en-certificate | fas | 0% | eng | 100% | +100 pts |
| fa | fa-document | fas | 100% | fas | 100% | 0 pts |
| fa | ps-document | fas | 80% | pus | 100% | +20 pts |
| fa | mixed-document | fas | 50% | eng+fas | 100% | +50 pts |
| ps | en-transcript | pus | 0% | eng | 100% | +100 pts |
| ps | en-certificate | pus | 0% | eng | 100% | +100 pts |
| ps | fa-document | pus | 100% | fas | 100% | 0 pts |
| ps | ps-document | pus | 100% | pus | 100% | 0 pts |
| ps | mixed-document | pus | 50% | eng+fas | 100% | +50 pts |

English transcripts and certificates under Dari and Pashto interfaces moved
from **0%** field recall (error or wrong-language text) to **100%**, detected
as `eng`. Mixed documents moved from 50% to 100% and detected as `eng+fas`.

## By document (three interface languages aggregated)

| Document | Before field recall | After field recall | Before detected correct | After detected correct | Before mean confidence | After mean confidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| en-transcript | 33.3% | 100% | 1/3 | 3/3 | 95.00 (one run) | 95.00 |
| en-certificate | 33.3% | 100% | 1/3 | 3/3 | 95.00 (one run) | 95.00 |
| fa-document | 66.7% | 100% | 2/3 | 3/3 | 84.00 (two runs) | 88.00 |
| ps-document | 60.0% | 100% | 2/3 | 3/3 | 83.50 (two runs) | 88.00 |
| mixed-document | 50.0% | 100% | 0/3 | 3/3 | 63.67 (three runs) | 93.00 |

## By interface (five documents aggregated)

| Interface | Before field recall | After field recall | Before detected correct | After detected correct | Before uncertain pages | After uncertain pages |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| en | 44% | 100% | 2/5 | 5/5 | 3/5 | 0/5 |
| fa | 52% | 100% | 2/5 | 5/5 | 4/5 | 0/5 |
| ps | 56% | 100% | 2/5 | 5/5 | 4/5 | 0/5 |

## Interpretation and limits

- The defect is demonstrated and closed on the same synthetic fixtures: the
  interface language no longer chooses the OCR model, and the combined compact
  model set recognises English, Dari, Pashto and mixed pages with detection.
- The before sample mean confidence (79.56) covers only the 9/15 runs that
  returned a readable page; the other 6 returned `emptyFile` and are failures,
  not high-confidence passes. After covers all 15/15 runs.
- These are synthetic canvas fixtures, not real certificates. OCR remains
  probabilistic; handwritten, stamped, degraded or unusual mixed layouts may
  still need high accuracy, per-page reprocess, a manual language override or
  manual transcription. No OCR result is verified evidence.
- The Mission 38 accuracy benchmark was not changed; explicit language options
  keep their previous worker string (`eng`, `fas`, `pus`), and its unit tests
  still pass in `npm test`.
