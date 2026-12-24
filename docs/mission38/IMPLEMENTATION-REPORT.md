# Mission 38 implementation report

## Pipeline architecture

Local-only modules added or extended:

| Area | File(s) | Behaviour |
| --- | --- | --- |
| Decision helpers | `src/document-intelligence.js` | adaptive raster/image scale, geometry-based text-layer reconstruction, text-layer quality assessment, OCR outcome/line confidence parsing, page-type classification, PSM policy, retry/ranking/orientation policy, review status, safe page-text replacement |
| Image processing | `src/image-preprocess.js` | contrast stretch, noise estimate, median denoise, robust skew estimate, bounded rotation/deskew, downscale, whitespace crop, in-memory preview |
| Extraction | `src/document-extraction.js` | adaptive ~300 DPI standard / bounded high mode, preprocessed OCR, rich confidence-aware retries, orientation probe, tight-crop single-line retry, bounded certificate downscale comparison, text-layer OCR retry, rich review metadata, high-mode timeouts |
| Parser | `engine/academic-parser.js`, `engine/documents.js` | conservative exact + tolerant marked-uncertain academic claims, OCR punctuation/script normalisation, reordered language-test segments, duplicate conflict reporting, exact source offsets |
| Staging claims | `engine/profile-staging.js` | carries `uncertain: true` through pending claims; review/acceptance security unchanged |
| Review UI | `src/documents.js`, `src/style.css` | extraction-mode radios, side-by-side original page + single editable textarea, page tabs, confidence/low-line/uncertainty notes, per-page reprocess, original preview kept in memory only, EN LTR and FA/PS RTL |
| OCR assets | `scripts/prepare-ocr-assets.mjs` | full-accuracy `4.0.0` LSTM models for `eng`, `fas`, `pus`; 9 files, 25.3 MiB total under the 40 MiB self-hosted gate |
| Benchmark | `verification/mission38-benchmark.mjs`, `verification/fixtures/synthetic-pdf.mjs` | synthetic EN/FA/PS corpus, baseline vs standard vs high, controlled `standard_best` model ablation on the same pipeline, CER/WER/numeric/order/claims/server checks, renderer RSS + JS heap, 5/19/50-page booklets |
| Tests | `tests/mission38-document-intelligence.test.js`, `verification/mission38-document-intelligence-browser.mjs` | pure helper, parser, store, extraction-mock and real browser review tests |

## Objective-by-objective mapping

1. **Audit** — evidence and failure modes are recorded in
   [ROOT-CAUSE-ANALYSIS.md](ROOT-CAUSE-ANALYSIS.md).
2. **Model comparison** — benchmark compares the baseline worktree (compressed
   `best_int` plus old extraction) against full `4.0.0` models with the new
   pipeline, and adds a controlled `standard_best` ablation that serves the
   compressed assets through the identical Mission 38 source/pipeline. Ablation
   mean CER 1.23% / WER 3.72% vs full-model standard 1.12% / 3.31% (same 78/81
   numeric, 26/27 claims); the isolated model gain is concentrated in the Pashto
   certificate (CER 5.15% → 3.86%), while most of the before/after gain comes
   from rasterization, preprocessing, retries, reading order and tolerant
   parsing. Full results are in [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md).
3. **Adaptive rasterization** — `chooseRasterScale` targets ~300 DPI standard
   with caps of 3600 px side / 9 MP; high mode targets ~400 DPI with caps of
   4500 px side / 12 MP. Allocation uses `Math.ceil`, so the fit loop
   guarantees the actual canvas never exceeds the caps (for example Letter high
   is capped near 358 DPI by the pixel budget). `chooseRasterScale` applies no
   artificial minimum scale, so extreme aspect ratios or very large page boxes
   shrink until both side and area caps are met; unit tests cover 5000×1000,
   90000×1000 and 80000×80000 pt pages. The legacy 1.3-scale dimension guard is
   still checked before allocation. Direct images upscale only small
   rasters (both sides below the useful scan width) and cap at 4500 px / 12 MP,
   avoiding oversized glyphs on wide screenshots.
4. **Conservative preprocessing** — contrast stretch only when the dynamic range
   is narrow (0.5%–99.5% percentiles; clean 15–250 documents stay untouched),
   median denoise only above a noise threshold, skew estimated from binarised
   text baselines, small-angle deskew keeps the original canvas dimensions so a
   near-limit high-mode page stays within budget, and right-angle rotations are
   supported for orientation probes.
5. **Poor embedded text layers** — text layer is reconstructed with geometry and
   assessed for corruption or incomplete text on image-backed pages. Only
   control/replacement/private-use corruption counts as garbled; Unicode
   combining marks (vocalized Arabic/Dari/Pashto), ZWNJ, directional format
   characters, punctuation and symbols are valid, so clean RTL PDFs are not sent
   to unnecessary OCR. A
   poor layer triggers a local OCR retry; OCR is used only when it is clearly
   better (longer/valid/confident), otherwise the original is kept. Review
   warnings record `poor_text_layer_ocr_retry` or `poor_text_layer_retained`.
6. **Confidence-aware retries and PSM selection** — rich Tesseract results
   provide line/word boxes and confidence. Page text is classified as table,
   transcript, certificate, language test or paragraph; retry candidates are
   ordered per type. Standard mode stops early once a retry is complete and
   confident (>= 88) but permits extra bounded attempts when the first pass is
   empty/very weak; high mode compares additional layout candidates. Weak
   rotations must produce meaningful text (>= 8 non-space chars and confidence
   >= 45) before being accepted. Empty/weak short single-line crops get a
   whitespace-trimmed PSM 13 retry; weak large certificate renders compare one
   bounded downscaled pass (1200/1400 px max side). Candidate ranking combines
   confidence, word/character completeness, table row structure, garbage and
   low-confidence-line penalties.
7. **Reading order and data preservation** — PDF.js text items are grouped by
   baseline geometry into rows top-to-bottom, ordered left-to-right for LTR or
   right-to-left for Arabic-script rows, and large horizontal gaps become tabs.
   OCR line reconstruction does the same from word boxes, preserving table
   columns, decimal points and identifiers. Items without geometry keep the
   legacy stream-order fallback.
8. **High-accuracy mode and per-page reprocessing** — radio selection (standard
   default / high) is sent to extraction; high mode raises raster caps, retry
   count and timeouts (PDF 600 s, image 120 s vs 300 s/60 s standard). Review
   page tabs let the student reprocess the selected page in high mode; the
   replacement is applied only to that page, and if the student edited the page
   text the reprocessed result is not applied and a clear warning is shown.
9. **Side-by-side review with uncertainty** — OCR pages capture a bounded
   original-page JPEG preview from the already-rendered canvas before
   preprocessing (in-memory only, never uploaded). The preview pane shows the
   original image with page/mode/confidence caption beside the single editable
   textarea. Uncertain pages show a review note, low-confidence OCR lines and
   warning icons on tabs; preprocessing steps are shown when relevant. Higher
   confidence is never proof of accuracy: OCR pages with missing confidence,
   low confidence (< 80) or any low-confidence line are marked `review`.
10. **Academic parsing without fabrication** — exact legacy forms keep their
    values and are not marked uncertain. Tolerant English degree names (`Bachelor
    of Science`, `Master of Arts`, `Ph.D.`, etc.) and tolerant GPA forms
    (`Cumulative GPA: 3.48 / 4.00`, `CGPA`, `Grade Point Average`, 4/5 scales)
    are mapped conservatively and marked `uncertain: true`. Degree matching uses
    bounded program-name patterns and full-string checks, rejects non-awarded or
    unfinished qualifiers (`incomplete`, `not completed`, `expected`, `pending`,
    `candidate`, `not awarded`, `withdrawn`, etc.), rejects truncated phrases such
    as `doctor of`, and strips only an explicit honours suffix. Localized Persian and
    Pashto degree/GPA lines accept Arabic/Persian yeh and kaf variants, ZWNJ and
    diacritic removal, colon/semicolon variants, Persian/Arabic digits and
    Persian decimal separators. Language-test rows accept reordered sections and
    OCR-replaced separators, while rejecting missing/duplicate keys,
    out-of-range values or extra text; non-exact spacing/order is flagged
    uncertain. Each claim carries its exact original excerpt and character
    offset. Dates, student IDs, names and other identifiers are never
    auto-extracted as profile fields. Conflicting recognised claims set
    `discrepancy_requires_review` and clear pending claims; no claim is applied
    without explicit student review.

## Privacy, security and semantics

- Document bytes, rendered page images, previews and OCR text remain in the
  browser until the student confirms; only reviewed text and provenance/pending
  claims are saved through the existing consent flow.
- No external requests or AI services were added. OCR and PDF runtime assets
  remain first-party under `/ocr/` and the existing CSP already allows
  `'wasm-unsafe-eval'` for the local Tesseract WASM core.
- Preview images exist only as in-memory data URLs in the review UI; they are
  not included in the upload JSON. `saveExtractedText` still enforces consent,
  size limits, UTF-8/control-character checks and unchanged extraction method
  values.
- Storage schema, ownership checks, quotas, review decisions, `unknown`
  semantics and authentication are unchanged.
- Pending claims keep `verificationStatus: "not_verified"`; tolerant claims add
  `uncertain: true` and the reader shows a tolerant-normalisation warning.
- Existing duplicate-field conflict semantics are preserved and now exercised by
  tolerant claims as well.

## Known trade-offs and limitations

- Full models increase the generated `/ocr/` payload from 17.7 MiB to 25.3 MiB
  (still below the 40 MiB gate). Models are lazy-loaded only when OCR is needed
  and cached by the browser afterwards.
- Standard 300 DPI rendering is slower and uses more memory than the old 1.3
  scale on multi-page scans. The benchmark reports measured time and peak
  process memory for 1/5/19/50-page fixtures; high mode is slower still and is
  opt-in per upload/page.
- High mode is not always more accurate than standard on every clean synthetic
  page: the 400 DPI target caps to ~358 DPI on Letter, and Tesseract can be
  slightly less accurate at that density on a few clean fixtures. Numeric-field
  counts remained equal or improved; the detailed table reports the exact
  differences. In the fresh canonical run high mode used mean 7.4 s and peaked
  at 806 MiB renderer RSS / 218 MiB heap vs standard 3.3 s / 656 MiB / 121 MiB.
- The controlled `standard_best` ablation shows the model upgrade alone has a
  modest aggregate effect (CER 1.23% → 1.12%, WER 3.72% → 3.31%, same numeric
  and claim counts) and is concentrated in Pashto on this synthetic corpus.
  Pipeline changes account for most of the before/after gain; the benchmark does
  not claim full models alone solve OCR accuracy.
- The full Pashto model still struggles with some isolated short labels; the
  tight-crop PSM 13 retry recovers the tested synthetic certificate, but
  handwritten, stamped or heavily degraded Pashto scans remain unverified and
  require human review. No OCR output proves authenticity.
- The parser remains deliberately bounded: it does not infer degree equivalency,
  does not parse free-form names/dates/IDs, and unsupported formats are kept as
  text for manual review.
