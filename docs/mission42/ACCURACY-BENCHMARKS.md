# Mission 42 OCR language and remediation benchmarks

Status: **synthetic benchmark results, not a universal accuracy claim**.

The Mission 42 language benchmark was rerun on the remediated candidate with
pinned browser fonts and the final remediation fixtures. Raw results are in
[evidence/ocr-language-benchmark.json](evidence/ocr-language-benchmark.json) and
[evidence/transcript-table-regressions.json](evidence/transcript-table-regressions.json).
Run with:

```sh
node verification/mission42-ocr-language-benchmark.mjs
node verification/mission42-transcript-tables-browser.mjs
```

## Pinned environment

| Item | Recorded value |
| --- | --- |
| Browser | Chromium (Playwright) `159.0.8154.6`, headless, Linux |
| Node | `v24.22.1` |
| OCR engine | Tesseract.js `5.1.1`, core `5.1.1` |
| OCR models | `4.0.0_best_int`: `eng`, `fas`, `pus` (manifest hashes verified: `true`) |
| Latin font | Inter 400/700 (`inter-latin-400-normal.woff2`, `inter-latin-700-normal.woff2`) |
| Arabic/Persian font | Vazirmatn 400/700 (`vazirmatn-arabic-*.woff2`) |
| Arabic/Pashto font | Noto Naskh Arabic 400/700 (`noto-naskh-arabic-arabic-*.woff2`) |

Font SHA-256 hashes, per-fixture image hashes, per-page PDF hashes and the
served OCR manifest hashes are stored in the JSON evidence files. The
benchmark runs offline in the browser with the real PDF.js/Tesseract assets and
no inference call.

## Before/after language matrix

Six synthetic documents (including the new English transcript table) were run
under all three interfaces in both old UI-language-model mode (`before`) and
default automatic mode (`after`): 18 runs per phase, 87 expected fields total.

| Phase | Field recall | Detected correct | Uncertain pages | Failed runs | Mean confidence |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before (UI language chooses model) | 50.6% (44/87) | 7/18 | 12/18 | 5/18 | 75.4 (13 readable pages) |
| After (automatic combined models) | 100.0% (87/87) | 18/18 | 0/18 | 0/18 | 90.5 (18 readable pages) |

| Document | After field recall | Detected correct | Uncertain pages | Mean confidence |
| --- | ---: | ---: | ---: | ---: |
| en-transcript | 100% | 3/3 | 0/3 | 94 |
| en-certificate | 100% | 3/3 | 0/3 | 95 |
| fa-document | 100% | 3/3 | 0/3 | 88 |
| ps-document | 100% | 3/3 | 0/3 | 85 |
| mixed-document | 100% | 3/3 | 0/3 | 90 |
| en-transcript-table | 100% | 3/3 | 0/3 | 91 |

The English transcript table moved from 33% before to 100% after in this
synthetic set, including under Dari and Pashto interfaces. The earlier
independent audit reproduced 72/75 fields (96%) on its own unpinned five-page
set; that difference is a reminder that the number depends on fixture, font
and browser. **Do not quote 100% as general OCR accuracy.** It covers only
these clean synthetic fixtures with the pinned environment above.

## Remediation coverage (automatic mode)

The extended benchmark ran 15 remediation cases in automatic mode, including
four transcript table layouts, a numeric-heavy marks sheet, mixed
English/Dari/Pashto text, bidirectional GPA text, a table inside a 3-page PDF,
faint readable and unreadable scans, random noise, a readable non-academic grid,
and 19-page and 50-page scanned PDFs. All 12 readable cases matched their
expected fields; the 3 unreadable/noise/garbage cases were rejected with
`emptyFile` and no invented text. The 19-page and 50-page PDFs kept all 19/50
pages in the results (full per-case timings and hashes are in the JSON).

The focused regression script adds UI checks for EN/FA/PS table uploads,
student-owned mixed-page GPA claims, rejected single-photo manual fallback,
localized PDF missing-page warnings and per-page OCR override. It passed 23/23
cases in the pinned environment.

## Interpretation and limits

- The defect is demonstrated and closed on the synthetic fixtures: default
  mode no longer discards numeric transcript tables, and the readability guard
  still rejects noise, faint unreadable scans and non-academic numeric grids.
- OCR remains probabilistic. Handwritten, stamped, degraded, unusual fonts or
  real phone photos may still need high-accuracy mode, a manual language
  override or manual transcription. No OCR result is verified evidence.
- The 3 × 5 interface/document matrix is covered by
  `verification/mission42-ocr-language-browser.mjs`; the new table regression
  covers the four table layouts, PDFs, long scans and warnings.
- This benchmark does not measure physical-device performance or accuracy on
  real certificates. M42-07 remains open for physical-device testing.
