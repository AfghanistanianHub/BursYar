# Mission 38 verification results

> **Correction (2026-12-25).** The Mission 25 PDF result below was recorded as
> PASS, but the check failed on GitHub and in the independent Mission 39 audit at
> `e8376a0`. The cause and fix are in
> [the scan fixes note](../mission39/SCAN-FIXES.md), which also returns to the
> compact OCR models. Statements here about full 4.0.0 models describe `e8376a0`.
>
> **Benchmark refresh (2026-12-26, Mission 41 D-21).** The three benchmark rows
> below now show the regenerated 50-run results after wrapping the Dari/Pashto
> fixture identifiers in right-to-left marks. Raw data is
> [`evidence/benchmark-results.json`](evidence/benchmark-results.json)
> (`meta.generatedAt` `2026-12-26T00:15:19.240Z`); full tables and limits are in
> [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md). The older numbers in this
> document's history (1.12%/3.31% and 78/81 numeric fields) are superseded.

Environment: Linux x64 cloud VM, Node `v24.22.1`, Chromium from Playwright with
sandbox font/library helpers, Vite dev server for browser suites and the built
`dist/` bundle for the production gate. All OCR and PDF work ran locally in the
browser; identity and API routes were mocked for verification only.

## Commands run and results

| Check | Command | Result |
| --- | --- | --- |
| Full unit/parser/store/integration suite | `npm test` | **PASS** — OCR assets `9 files, 25.3 MiB`; `tests 1342`, `pass 1337`, `fail 0`, `skipped 5`; `check:research` OK |
| Mission 38 unit tests (included above) | `node --test tests/mission38-document-intelligence.test.js` | **PASS** — 18/18 |
| Production build | `npm run build` | **PASS** — Vite build completed (6.76 s) |
| Production bundle gate | `node verification/document-production-gate-browser.mjs` | **PASS** — 21 PASS checks, `PRODUCTION GATE PASSED` (built `dist/`, PROD headers, zero off-origin OCR/PDF requests) |
| Real local OCR integration | `node verification/document-ocr-integration.mjs` | **PASS** — `OCR REAL-INTEGRATION PASSED` (EN/FA/PS OCR, real assets, rejection/consent/retry/conflict/offline checks) |
| Mission 25 PDF regressions | `node verification/mission25-pdf-regressions-browser.mjs` | **PASS** — `MISSION 25 PDF REGRESSIONS PASSED` (mixed PDFs, page selection, provenance, rotated pages, >48 KB, 50/51-page, bad signatures, low-quality readable scan, faint manual fallback, zero off-origin/console errors) |
| Mission 27 hosted functional browser | `node verification/mission27-hosted-functional-browser.mjs` | **PASS** — 67 checks, 17 screenshots |
| Mission 38 browser review | `node verification/mission38-document-intelligence-browser.mjs` | **PASS** in en/fa/ps — high-accuracy radio/target, original preview, confidence/uncertainty, page tabs, per-page reprocess, edit protection, RTL grid order, unverified pending claims |
| Preview consent gate | `node verification/document-preview-browser.mjs` | **PASS** across en/fa/ps |
| Local PDF extraction browser | `node verification/local-pdf-browser.mjs` | **PASS** (page selection, provenance, rotated pages, limits, zero external requests) |
| Document library regression | `node verification/document-library-browser.mjs` | **PASS** — `LIBRARY REGRESSION PASSED` |
| Document review regression | `node verification/document-review-browser.mjs` | **PASS** — en/fa/ps correction/rejection/acceptance, provenance, reload, deletion, duplicate guard, axe, no inference |
| Widths and accessibility | `node verification/mission24-widths-browser.mjs` | **PASS** — `MISSION 24 WIDTHS AND ACCESSIBILITY PASSED` |
| Localization audit | `npm run localization:audit` | **PASS** — 27 unregistered findings checked, 0 unregistered, 0 placeholder drift, 0 Pashto strings with Latin digits |
| Public route visual matrix | `node verification/public-route-matrix.mjs` | **PASS** — 4 routes × 3 locales × 9 widths, 200% zoom, 108 screenshots, automated WCAG 2.2 AA axe/keyboard/labels/targets/reflow checks |
| Mission 38 benchmark accuracy phase | `node verification/mission38-benchmark.mjs --phase=accuracy --baseline=/tmp/m38-baseline` | **PASS** — 33 runs; standard mean CER 0.58% / WER 3.05% vs baseline 11.96% / 19.20%, numeric 77/81 vs 66/81, claims 26/27 vs 21/27 |
| Mission 38 benchmark pages phase | `node verification/mission38-benchmark.mjs --phase=pages --variants=baseline,standard --baseline=/tmp/m38-baseline` | **PASS** — 6 runs (5/19/50 pages); see [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md) |
| Mission 38 controlled model ablation | `node verification/mission38-benchmark.mjs --phase=accuracy --variants=standard_best --baseline=/tmp/m38-baseline` | **PASS** — 11 runs; standard pipeline + `best_int` mean CER 0.58% / WER 3.05% vs full models 0.58% / 3.05%; 50 total runs in canonical JSON |

After the final hardening pass (Arabic combining marks in text-layer checks,
bounded degree qualifier rejection, exact extreme-page raster caps, stale page
type/reprocess metadata fixes and controlled model ablation), the full `npm test`
suite, `npm run build`, localization audit, production gate, real OCR
integration, Mission 38 browser test, Mission 25 PDF regressions and Mission 27
hosted functional browser checks were re-run; all exited 0 with the results in
the table above. Earlier preview/local-PDF/library/review/widths/route-matrix runs
were not repeated after that hardening pass because those files were not changed
beyond the reviewed extraction/parser/UI metadata edits now covered by the
re-run suites.

Note: browser regression scripts regenerate tracked evidence screenshots/reports
(under `docs/mission24/evidence` and `docs/mission27/evidence`) with run
timestamps/environment pixels. Those generated changes were restored after the
runs so this branch contains only Mission 38 code, docs, scripts and tests.

## What the tests explicitly cover

- **Unit/helper coverage (18 Mission 38 tests)**: adaptive raster scales and
  ceil-allocation caps including extreme aspect ratios/large page boxes,
  bounded image upscale with wide-screenshot guard, geometry reading
  order/tabs/RTL, text-layer corruption assessment including vocalized Arabic
  combining marks, OCR word/line/tab reconstruction, page classification and PSM
  candidates, confidence-aware retry/orientation/ranking, review status, safe
  page-text replacement, contrast percentile behavior (clean docs untouched),
  noise/denoise, skew estimate (+3° fixture), bounded deskew/rotation sizes,
  vertical whitespace crop, tolerant and rejected parser forms (including
  incomplete/expected/candidate/not-awarded/truncated degrees), offsets/no
  fabrication, pending uncertainty + conflict in `DocumentStore`, rich OCR
  retry/review metadata/release, poor text-layer OCR retry warning, high-mode
  legacy compatibility, full-model manifest/budget.
- **Parser/store behavior**: tolerant degree/GPA/IELTS/TOEFL forms, localized
  Arabic/Persian yeh/kaf/colon/ZWNJ/Persian digits, bounded degree names with
  explicit rejection of unfinished/non-awarded qualifiers, honours suffix
  handling, out-of-range/duplicate/missing rejection, exact offsets,
  `uncertain: true` carried into pending claims, duplicate conflicts setting
  `discrepancy_requires_review` and applying nothing.
- **Browser review behavior**: high mode sent to extraction; original page preview
  in memory; single textarea; confirm/cancel remain first two buttons; page tabs
  and low-confidence lines; per-page reprocess uses `mode:'high'` and the selected
  page, preserving rich page metadata (`pageType`, `chosenPsm`, `attempts`);
  editing the page refuses replacement and keeps edits; RTL review order in
  fa/ps; save keeps `authenticity: "not_verified"`, pending tolerant degree/GPA,
  and no preview image in the upload body.
- **Regression constraints**: Mission 25 degraded/faint scans, Mission 27 mocked
  single-render/legacy OCR trace, preview button order/selector counts, existing
  OCR/PDF/eligibility/security/localization unit tests (`npm test`), and CSP-
  compliant offline OCR without third-party origins.

## Not run / unverified here

- The owner's original hosted 19-page English PDF was not available privately to
  this sandbox and was not sent anywhere; its exact real-document result remains
  to be confirmed during protected-staging smoke testing using
  [PROTECTED-STAGING-INTEGRATION.md](PROTECTED-STAGING-INTEGRATION.md).
- No deployment, merge, public publish or live staging write was performed from
  this branch. No paid service or external AI API was used.
- Firebase-emulator suites (auth/erasure/public-beta journeys) and the full
  `verification/browser.mjs` matrix were not re-run in this turn; the relevant
  document, accessibility/widths, route matrix and localization checks above
  passed, and the full `npm test` suite passed.
- Automated accessibility checks do not replace manual assistive-technology or
  human Dari/Pashto review.
