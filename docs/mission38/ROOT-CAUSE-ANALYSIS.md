# Mission 38 root-cause analysis

## Reported defect

On the protected staging deployment at baseline
`4bfdd761c0202d7e303b0feface4032357cce73b`, the owner uploaded a 19-page English
PDF. All 19 pages completed through OCR, but the extracted text contained
errors and the academic claim parser reported neither supported claims nor a
conflict.

The owner's original PDF is private and was not copied into the repository or
sent to a third-party service. This audit therefore identifies defects in the
baseline code and reproduces their effects with local synthetic fixtures that
mirror the reported document shape (multi-page English academic record,
tolerant labels, scans, tables, RTL certificates and poor text layers).

## Baseline failure modes found in code

### 1. Fixed 1.3 raster scale produced roughly 93 DPI, not 300 DPI

`src/document-extraction.js` rendered every scanned PDF page with
`page.getViewport({scale: 1.3})`. For a US Letter page (`612 × 792` PDF points)
this allocates only about `796 × 1030` pixels, or ~93 DPI. Tesseract's LSTM
models are trained around 300 DPI; small glyphs, decimal points, dates and
identifier digits suffer first. There was no adaptive resolution and no
resource-bounded target tied to page size.

The same path also applied `scale: 1.3` to direct images without considering
whether a low-resolution scan needed upscaling or whether a wide screenshot was
already large enough.

### 2. Compressed `best_int` models were shipped

`scripts/prepare-ocr-assets.mjs` copied the `4.0.0_best_int` compressed models
for `eng`, `fas` and `pus` (9 files, 17.7 MiB). They save download size but
reduce recognition accuracy, especially on degraded scans, Pashto and Dari
orthography, and numeric fields. The baseline OCR integration test even
recorded that Pashto returned no characters for one synthetic line and relied on
manual transcription.

### 3. Embedded PDF text was concatenated without geometry

The baseline text-layer reader joined PDF.js items in content-stream order with
`str + (hasEOL ? '\n' : ' ')`. It ignored transforms, so:

- table columns were flattened or interleaved;
- rows could be reordered, splitting grades from course rows;
- RTL rows were not ordered right-to-left;
- large column gaps were indistinguishable from word spaces.

There was also no assessment of embedded text quality. A poor or incomplete
selectable layer (for example hidden garbage text over a scan) was accepted as
the final text. The benchmark's `en_poor_text_layer` fixture reproduces this:
the baseline kept the bad layer at 94.40% CER, 0/5 numeric fields and 0/2 parsed
claims, with no OCR retry.

### 4. No conservative image preprocessing

The baseline gave the rendered canvas directly to Tesseract. There was no
contrast stretch for faded scans, noise reduction, deskew or orientation
correction. Synthetic baseline measurements show the consequence:

- blurry transcript: 11.45% CER, 39.62% WER, 7/10 numeric fields;
- 3.4° rotated transcript: 1.53% CER, 9.43% WER;
- low-resolution scan (0.58 font scale): 21.63% CER, 5/10 numeric fields.

### 5. One page-segmentation mode and no confidence-aware retry

The baseline used Tesseract's default layout mode only, apart from one legacy
Pashto empty-result retry with PSM 11. It did not use confidence or page type to
retry with layout modes suited to tables, transcripts, paragraphs or
certificates, and it did not probe orientation when the first pass was empty or
very weak. Some valid Pashto certificate labels (for example an isolated
`تحصیلی کچه` line in the full `pus` model) return empty or garbage at the
default layout, so an additional tight-crop raw-line retry is required.

### 6. The academic parser was intentionally narrow but silently rejected
real-world forms

The baseline parser in `engine/documents.js` accepted only exact anchored forms:

- `Degree: (secondary|bachelor|master|doctorate)`;
- `GPA: 3.7/4` or `/5`;
- exact `IELTS Academic: overall=...; listening=...; reading=...; writing=...; speaking=...`;
- exact `TOEFL iBT: overall=...; listening=...; ...`;
- exact localized degree/GPA lines without OCR punctuation or script variants.

Real transcripts commonly say `Degree: Bachelor of Science`, `Cumulative GPA:
3.48 / 4.00`, or OCR inserts a colon/semicolon variant, reorders language-test
sections or normalises Arabic/Persian yeh/kaf. All of those lines were rejected.
Because OCR text errors also produce near-miss labels, a document can complete
all pages and still yield **zero claims and no conflict**: the parser never
recognises enough fields to report either. On the synthetic 5/19/50-page
booklets, the baseline server stored 0–2 pending claims; the 19-page tolerant
record produced 0 pending claims at baseline while the Mission 38 parser parses
its degree and GPA.

The baseline duplicate rule itself is intentionally conservative and was
preserved: two recognised claims for the same field set
`consistency: "discrepancy_requires_review"` and clear pending claims. The
defect was that tolerant conflicts were not recognised at all (for example
`Degree: Bachelor of Science` on page 1 and `Degree: Master of Science` on page
2 produced no conflict at baseline; Mission 38 reports the discrepancy).

### 7. Review UI did not expose OCR uncertainty or recovery controls

The baseline preview contained one textarea and a short warning. It did not show
the original page beside the text, per-page confidence, low-confidence lines,
page tabs, preprocessing hints, a user-controlled high-accuracy mode or a
per-page reprocess action. A student had no practical way to compare uncertain
numbers or identifiers with the source page before saving.

## What the hosted 19-page failure most likely combined

The audit cannot prove which single factor dominated without the private PDF,
but the baseline defects compose directly into the reported symptom:

1. low ~93 DPI rendering plus compressed `best_int` models produced character
   errors in English text and numeric/identifier tokens;
2. there was no adaptive resolution, retry, deskew/contrast recovery or text
   layer fallback to repair those errors;
3. the narrow parser rejected tolerant labels and slightly normalised forms, so
   a 19-page document could finish OCR with **no supported claims**;
4. if conflicting lines were also malformed by OCR, both were rejected, so no
   conflict was reported either.

The benchmark reproduces each link independently and measures the improvement
in [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md).
