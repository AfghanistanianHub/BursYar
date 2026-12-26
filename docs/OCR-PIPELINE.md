# Local PDF and OCR pipeline (Mission 43; Mission 38 accuracy update; Mission 42 language decoupling)

BursYar reads PDF, PNG and JPEG documents in the student's browser. No document
byte, image or scan is sent to the API, to a model provider or to a third party.
Original file bytes stay local; only the reviewed extracted text (12 KB for TXT,
up to 48 KB for locally extracted PDF/image text) is stored after explicit
consent. Mission 24 limits and evidence are in
`docs/mission24/PDF-PIPELINE-REMEDIATION.md`; the Mission 38 accuracy work,
benchmark and protected-staging instructions are in `docs/mission38/`.

This document records how the pipeline is built, what it provably does, and what
it does not do.

## 1. Self-hosted assets, no CDN

The runtime resolves OCR through `src/ocr-runtime.js`, which loads every asset
from this application's own origin under `/ocr/` (`workerBlobURL:false`).

`scripts/prepare-ocr-assets.mjs` copies the pinned files out of `node_modules`
and writes `public/ocr/manifest.json` with the size and SHA-256 of each one:

| Package | Version | Files |
| --- | --- | --- |
| `tesseract.js` | 5.1.1 | `tesseract.esm.min.js`, `worker.min.js` |
| `tesseract.js-core` | 5.1.1 | `tesseract-core-simd-lstm.wasm{,.js}`, `tesseract-core-lstm.wasm{,.js}` |
| `@tesseract.js-data/eng` | 1.0.0 | `4.0.0_best_int/eng.traineddata.gz` |
| `@tesseract.js-data/fas` | 1.0.0 | `4.0.0_best_int/fas.traineddata.gz` |
| `@tesseract.js-data/pus` | 1.0.0 | `4.0.0_best_int/pus.traineddata.gz` |

The compact `4.0.0_best_int` models are shipped. Mission 38 briefly used the full
4.0.0 set, but it scored the same on every benchmark field at twice the download
and made a first photo time out on slow connections (Mission 39, D-04). Total:
**9 files, 17.7 MiB**, loaded lazily on first OCR use, then cached by the browser.
`public/ocr/` remains generated and untracked; `package-lock.json` pins bytes and
the manifest records `modelSet: "4.0.0_best_int"` plus hashes.

Mission 42: the default OCR document language is `auto`, which loads the three
compact language models together (`eng+fas+pus`) so English, Dari, Pashto and
mixed academic documents are recognised regardless of the interface language.
A manual single language (`eng`, `fas`, `pus`) still loads only that model;
`mixed` loads all three. Model choice is never derived from the interface
language. See `docs/mission42/OCR-LANGUAGE-CLOSURE.md`.

PDF parsing keeps the existing self-hosted PDF.js 4.10.38 worker
(`src/pdf-runtime.js`, `pdf.worker.min-*.mjs` emitted by Vite) with
`isEvalSupported:false`, `enableScripting:false`, `useSystemFonts:false`,
`stopAtErrors:true`.

## 2. Intake rules and limits

Enforced in `src/document-extraction.js` before anything is stored:

| Limit | Value |
| --- | --- |
| TXT | 12 KB, strict UTF-8, control characters rejected |
| PDF / PNG / JPEG | 20 MiB (`20,971,520` bytes) |
| PDF pages | 1–50, else `pdfPageLimit`; optional page selection (for example `2-4, 8` or Persian digits) |
| PDF processing | scanned pages are drawn, read and released one at a time; a failed page is tried once more with less memory and a new reader; see `docs/mission40/LOW-MEMORY.md` |
| Rasterization | standard mode uses the scan's own density between 200 and 300 DPI, and 200 DPI when more than 10 pages are read, capped at 3600 px side / 9 MP; high accuracy first reads the page the same way and re-reads it at up to ~400 DPI (4500 px side / 12 MP) only when the reading is doubtful and the scan holds more detail; "Use less memory" draws at 150 DPI and re-reads at up to 200 DPI; the legacy 1.3-scale dimension check still runs before allocation |
| Image dimensions | PDF pages ≤ 4500 px per side and ≤ 12,000,000 pixels; photos ≤ 6000 px per side and ≤ 25,000,000 pixels, drawn within the rasterization limits (`imageDimensions`); small low-resolution images upscale only within those bounds and wide 900px+ images keep native glyph size |
| Extracted text | 12 KB for TXT; 48 KB for PDF/image text (`extractedTextTooLarge`, never truncated) |
| Wall-clock budget | one shared deadline covers read, decode, PDF parse, render, preprocessing and OCR: PDF 300 s standard / 600 s high; image 60 s standard / 120 s high; hard cap 900 s |
| Loading the OCR engine and model | separate 300 s limit, not counted in the reading budget |
| Interrupted PDF | finished pages are kept and labelled partial, and the unread pages are listed; cancelling keeps the finished pages too, and nothing is saved until the student saves it |
| Unreadable scan | a page with only marks or scraps counts as empty; if no page has text, manual typing is offered |
| OCR languages | Decoupled from interface language and resolved by `src/ocr-language.js`: default `auto` (loads `eng+fas+pus`), manual `eng`, `fas`, `pus`, `mixed` (alias for all three) or any valid `+` combination; unknown/duplicate values fail with `unsupportedOcrLanguage` |
| Upload request | backend accepts up to 48 KB extracted text and 160 KB JSON document body; TXT stays 12 KB |
| Provenance | per-page method/chars/start/end ranges saved with the record; pending claims carry `sourcePage`; partial page selection is explicit |

Failure handling: malformed or truncated PDFs fail with `invalidPdf`, encrypted
PDFs are rejected by PDF.js rather than parsed as text, wrong signatures fail
with `invalidImage`, unsupported extensions with `unsupportedFile`. Every path
terminates the worker, closes the bitmap and destroys the PDF task/canvas.
Text-layer PDFs normally never start OCR. A scan that yields no characters opens
an explicit manual-transcription editor and never invents content.

## 3. Reading order, text-layer assessment and OCR retries

- **Text layer reconstruction**: PDF.js items are grouped into rows by transform
  geometry, ordered left-to-right for Latin rows or right-to-left for
  Arabic-script rows, and large horizontal gaps become tabs to preserve table
  columns. Items without transforms keep the historical stream-order fallback.
- **Poor embedded text layers**: assessment flags garbled characters or an
  incomplete text layer over an image-backed page. The page gets a local OCR
  retry; OCR text replaces the embedded text only when it is clearly better,
  otherwise the original is kept. Review warnings record
  `poor_text_layer_ocr_retry` or `poor_text_layer_retained`.
- **Conservative preprocessing** (`src/image-preprocess.js`): contrast stretch
  only when dynamic range is narrow (0.5%/99.5% percentiles; clean documents stay
  untouched), median denoise only above a noise threshold, small-angle deskew
  that keeps original canvas dimensions to respect pixel caps, and bounded
  rotation for orientation probes.
- **Confidence-aware OCR**: full Tesseract word/line data drives page-type
  classification (table, transcript, certificate, language test, paragraph),
  PSM candidate ordering and ranking. Standard mode allows one confidence-aware
  retry, plus extra bounded passes for empty/very weak results; high mode
  compares additional layout passes. Orientation probes require meaningful text
  before rotating. Weak short single-line crops receive a tight-crop PSM 13 raw
  line retry; weak large certificate renders compare one bounded downscaled pass
  (1200 px standard / 1400 px high).
- **Review metadata**: OCR pages carry confidence, low-confidence lines, chosen
  PSM, attempts, preprocessing hints, orientation, page type, document-language
  detection and a bounded original-page preview captured from the rendered
  canvas before preprocessing. Previews stay in memory and are never uploaded.
- **Document-language detection (Mission 42)**: `src/ocr-language.js` classifies
  the recognised text by script and lexical markers (Pashto-specific letters
  and words vs Dari words, with Arabic/Persian yeh/kaf normalization and
  ZWNJ/diacritic removal for matching). Each rich OCR page records
  `languageDetection` (`mode`, `requested`, `languages`, `detected`,
  `uncertain`, `reason`, `scripts`, `confidence`). Detection is uncertain for
  `no_text`, `ambiguous_language` (auto Arabic without markers),
  `script_mismatch` (manual choice contradicts the text), `low_confidence`
  (<70 page confidence) and `short_text` (auto text with <8 letters). An
  uncertain page adds warning `language_uncertain` and stays in `review`.
- **No automatic verification**: OCR never proves issuer authenticity. Review
  status is `review` when confidence is missing, below 80, any low-confidence
  line exists, any review warning (including `language_uncertain`) is present or
  `languageDetection.uncertain` is true; every OCR-derived reader value remains
  `verificationStatus: "not_verified"`. A manual language override never
  verifies a page. In auto mode, OCR text below 80 overall confidence must
  contain a word with confidence at least 60; otherwise a faded illegible scan
  becomes empty and opens the manual-transcription fallback instead of stray
  marks. Auto mode also needs a 3+ letter word and at least 40% word-like
  tokens; manual language choices keep the legacy threshold and are not
  filtered. Manual `mixed`/`fas+pus` over unmarked Arabic stays in review as
  `ambiguous_language`.
- **Reconciled audit fixes (M42-01 to M42-06)**: `src/document-extraction.js`
  accepts JPEG trailing phone bytes by walking segments (M42-02), validates PNG
  chunk CRCs to call damaged files invalid while keeping the imageDimensions
  path before decode (M42-05), skips a too-large PDF page while keeping finished
  pages, and keeps whole pages that fit the 48 KB text limit while reporting
  `unfinishedReason` and unread pages (M42-03). `engine/documents.js`,
  `src/document-intelligence.js` and `src/documents.js` preserve
  `readFromImage` for edited scanned PDFs and missing page data (M42-01), mark
  student-edited lines as `studentEdited` / "Your declaration"
  (`user_declared`, `corrected_by_user`) without removing uncertainty (M42-04),
  and include earlier profile versions as `profileHistory` only in the owner's
  download (M42-06). M42-07 (real-device Pashto layout jump) remains open.
  Evidence: `audit/mission42/FIXES.md` and `tests/mission42-defects.test.js`.

## 4. Academic claim parsing

`engine/academic-parser.js` parses only explicit academic labels, line by line,
with exact original excerpts and character offsets; `engine/documents.js` keeps
the existing duplicate-field rule (`discrepancy_requires_review` with pending
claims cleared) and never applies claims without student review.

- Exact legacy English forms (`Degree: bachelor`, `GPA: 3.48/4.0`, exact IELTS
  Academic and TOEFL iBT rows) keep their historical values and are not marked
  uncertain.
- Tolerant English degree names (`Bachelor of Science`, `Master of Arts`,
  `Ph.D.`, etc.) and tolerant GPA forms (`Cumulative GPA: 3.48 / 4.00`, `CGPA`,
  `Grade Point Average`, 4/5 scales) are mapped conservatively and marked
  `uncertain: true`.
- Localized Persian/Pashto degree and GPA lines accept Arabic/Persian yeh/kaf
  variants, ZWNJ/diacritics, colon/semicolon OCR variants, Persian/Arabic digits
  and Persian decimal separators.
- Language-test rows accept reordered sections and OCR-replaced separators but
  reject missing/duplicate keys, out-of-range scores or trailing text; non-exact
  order/spacing is marked uncertain.
- Dates, names, student IDs and other identifiers are **not** auto-extracted;
  missing fields are never fabricated.

## 5. Review UI and user controls

- Extraction mode radios: standard (default, faster) and high accuracy (higher
  density and extra OCR checks). The choice is sent to extraction; invalid modes
  fail with `invalidExtractionMode`.
- Side-by-side review: original page image (when available) beside the single
  editable extracted-text textarea, with page/mode/confidence caption, page tabs,
  low-confidence line list, uncertainty notes, preprocessing hints and warnings.
  EN is LTR and FA/PS RTL; the grid flows in reading order per language.
- OCR document language (`src/documents.js`): selector defaults to `auto` for
  every interface language (English, Dari, Pashto interfaces alike) and offers
  `auto`, English, Dari, Pashto and `mixed` with localized labels. Detection is
  shown per page in `.document-review-language`; uncertain detection adds the
  localized `.document-review-language-note` and the override group
  `.document-language-override` (select + `data-action="reprocess-language"`).
  The override reprocesses only the selected page in high accuracy with the
  chosen document language, reuses the same edit protection and focus handling
  as per-page reprocess, and clears uncertainty only when the new reading
  supports it; it never converts uncertain output into verified evidence.
- Per-page reprocess: the selected page can be reprocessed in high accuracy;
  only that page's text range is replaced. If the student already edited that
  page, the replacement is refused with a clear warning so edits are kept.
- Confirm/cancel remain the first two buttons in `.document-preview-actions`;
  the language panel follows them in DOM order, so existing preview button
  contracts stay unchanged; saving still requires consent and preserves
  existing validation.

## 6. Content Security Policy

`vercel.json` declares one global header set for `/(.*)`:

```text
default-src 'self';
script-src 'self' 'wasm-unsafe-eval' https://apis.google.com https://www.gstatic.com;
worker-src 'self' blob:; child-src 'self' blob:;
style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:;
connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com
  https://www.googleapis.com;
frame-src 'self' https://accounts.google.com https://*.firebaseapp.com;
object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'
```

`'wasm-unsafe-eval'` is required for the Tesseract WebAssembly core. The Firebase
Auth origins keep Google popup sign-in working; no `unsafe-inline` script or
`unsafe-eval` is allowed. `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`, HSTS and a restrictive
permissions policy ship with it. Mission 38 adds no origin and needs no policy
change.

## 7. Verified behaviour

See `docs/mission38/VERIFICATION-RESULTS.md` for the full Mission 38 evidence
(unit, parser, benchmark, browser and asset results). Key historical checks:

- `verification/document-ocr-integration.mjs` — **OCR REAL-INTEGRATION PASSED**
  (dev server, real assets, mocked identity): text/scanned PDF, PNG/JPEG OCR,
  Dari and Pashto OCR (full `pus` model now reads the synthetic Pashto certificate
  line via the tight-crop PSM 13 retry), corrupt/encrypted/oversize/page-limit
  rejection, consent withdrawal, replacement, cancel, lost-response retry,
  idempotent retry, 409 conflict, reload persistence, and offline OCR with a
  second context blocking `cdn.jsdelivr.net`/`unpkg.com`.
- `verification/mission25-pdf-regressions-browser.mjs` — **MISSION 25 PDF
  REGRESSIONS PASSED**, including mixed scanned/selectable PDFs, page selection,
  provenance, rotated pages, >48 KB rejection, 50-page cap/51-page rejection,
  signature limits, low-quality readable scan, faint manual fallback, zero
  off-origin requests and no console errors.
- `verification/mission27-hosted-functional-browser.mjs` — **MISSION 27 HOSTED
  FUNCTIONAL BROWSER PASSED (67 checks, 17 screenshots)**.
- `verification/mission38-document-intelligence-browser.mjs` — **passed in
  en/fa/ps**: high-accuracy radio, 24px target, original preview image,
  confidence/uncertainty, page tabs, per-page reprocess, edit protection, RTL
  grid order, pending uncertain claims and unverified record semantics.
- `verification/document-preview-browser.mjs`, `verification/local-pdf-browser.mjs`
  — passed. `verification/document-production-gate-browser.mjs` — run after
  `npm run build`; results are recorded in the Mission 38 verification report.
- Mission 42: `verification/mission42-ocr-language-browser.mjs` — **passed**
  with real OCR across all 15 interface × document combinations (en/fa/ps ×
  English transcript, English certificate, Dari, Pashto, mixed), manual single
  model loading, uncertain detection override under the Dari interface,
  low-memory 320 px unverified save, 320 px RTL/LTR axe and edit protection.
  `verification/mission42-ocr-language-benchmark.mjs` — **passed**: 15
  before/after pairs, field recall 50.7% → 100%, detection correct 6/15 →
  15/15, uncertain pages 11/15 → 0/15; evidence in
  `docs/mission42/evidence/ocr-language-benchmark.json` (re-run after the
  reconciliation merge) and `docs/mission42/ACCURACY-BENCHMARKS.md`.
  `verification/document-ocr-integration.mjs` confirmed auto mode requests all
  three first-party models. `tests/mission42-defects.test.js` (15 tests) and the
  updated Mission 40 browser/local PDF checks cover audit fixes M42-01 to
  M42-06. Full results are in `docs/mission42/VERIFICATION-RESULTS.md`.
- Unit suite: `npm test` and the Mission 38 test file are recorded in
  `docs/mission38/VERIFICATION-RESULTS.md`; Mission 42 tests and counts are in
  `docs/mission42/VERIFICATION-RESULTS.md`.

## 8. Honest limitations

- Accuracy is benchmarked only on synthetic EN/FA/PS documents, not real
  certificates. Users must review extracted text before saving; the UI says so,
  shows the original page and flags uncertain pages/lines.
- Document-language detection is heuristic (script + word/letter markers) and
  runs on OCR text, so heavily garbled, very short, mostly numeric or unusual
  mixed pages can be flagged uncertain; the manual override or mixed model
  resolves them. Auto mode downloads the three compact models together; users
  on constrained connections can choose one manual language or use the
  low-memory option. Mission 42 benchmarks are synthetic before/after
  comparisons, not a real-document accuracy guarantee.
- Full models improve accuracy substantially on blurry, low-resolution, rotated
  and poor-text-layer fixtures, but OCR remains probabilistic. In particular,
  some Pashto labels, handwritten or stamped documents, and badly degraded scans
  may still be misread or empty and need high accuracy, per-page reprocess or
  manual transcription.
- High accuracy mode is opt-in and slower/heavier than standard; on a few clean
  synthetic pages its ~358 DPI Letter render was slightly less accurate than
  standard 300 DPI, though numeric-field counts were equal or better. Users can
  choose standard or reprocess individual pages.
- No OCR output or public-page reference is treated as issuer verification. See
  `docs/TRANSLATION-REVIEW-WORKSHEET.md` and the verification centre copy.

## 9. Reproducing the browser checks

The Cloud runner has no system fonts and no root, so Chromium needs a local font
configuration and library prefix. Both helpers are sandbox-only and not part of
the application:

```bash
node scripts/dev/install-browser-libs.mjs   # unpacks .debs into /tmp/chrome-libs
node scripts/dev/install-browser-fonts.mjs  # DejaVu + fontconfig into /tmp/fonts
source /tmp/chrome-libs.env
source /tmp/chrome-fonts.env
npm run build
node verification/document-production-gate-browser.mjs
node verification/document-ocr-integration.mjs
node verification/mission25-pdf-regressions-browser.mjs
node verification/mission27-hosted-functional-browser.mjs
node verification/mission38-document-intelligence-browser.mjs
node verification/mission42-ocr-language-browser.mjs
node verification/mission42-ocr-language-benchmark.mjs
```

Without a font configuration, headless Chromium aborts with
`SkFontMgr_FontConfigInterface ... Not implemented` as soon as a web font loads;
that is an environment defect, not an application defect.
