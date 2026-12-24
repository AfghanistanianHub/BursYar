# Mission 38 accuracy benchmarks (before / after)

Canonical raw data: [`evidence/benchmark-results.json`](evidence/benchmark-results.json)
(50 runs: 33 accuracy runs across baseline/standard/high, 11 controlled `standard_best`
model-ablation runs, and 6 page-count runs for baseline/standard). Generated with:

```bash
node verification/mission38-benchmark.mjs --phase=accuracy --baseline=/tmp/m38-baseline
node verification/mission38-benchmark.mjs --phase=pages --variants=baseline,standard --baseline=/tmp/m38-baseline
node verification/mission38-benchmark.mjs --phase=accuracy --variants=standard_best --baseline=/tmp/m38-baseline
```

The baseline worktree is commit `4bfdd761c0202d7e303b0feface4032357cce73b`
(compressed `best_int` models, fixed 1.3 raster scale, legacy parser/pipeline).
Because the baseline's own server parser differs from Mission 38's, the harness
runs upload/claim/conflict checks with **each revision's own** `DocumentStore`
and also scores the shared current parser on each revision's text. "Pending" and
"conflict" columns below are the server-side result for that variant; "claims"
is the parser match count against the fixture's expected claims (`matched/expected`).

## Method and limits

- Synthetic EN/FA/PS academic documents are rendered in Chromium with
  Inter/Vazirmatn/Noto Naskh Arabic fonts, converted to PDF/JPEG fixtures, and
  extracted locally in the browser with the real Tesseract.js runtime. No
  document leaves the browser; no external AI or paid service is used.
- CER/WER are Levenshtein character/word error rates after light Unicode and
  digit normalization. Numeric fields include grades, GPAs, dates, credits and
  academic identifiers (for example `CS-101`, `STU-2026-03301`).
- `wall` is full browser extraction wall time for that upload (including model
  warm-up where applicable). `RSS` is peak **renderer** RSS sampled from
  `/proc/<renderer-pid>/status` via CDP process info; JS heap is peak
  `performance.memory` with `--enable-precise-memory-info`. It excludes browser
  UI/GPU processes, so treat memory as a relative regression signal, not a full
  device footprint.
- High accuracy pages (5/19/50) were not run in the canonical pages phase to
  keep the run bounded; high mode is measured on all accuracy fixtures, and the
  command above can be re-run with `--variants=high` if needed.

## Accuracy fixtures — baseline vs Mission 38 standard vs high

Values are CER / WER percentages, numeric fields matched, parser claims matched,
extraction wall time, peak renderer RSS and peak JS heap. `order` is the table
row/column order check.

| Fixture (language/type) | Baseline (`best_int`, 1.3×) | Mission 38 standard (300 DPI) | Mission 38 high (~358–400 DPI) |
| --- | --- | --- | --- |
| `en_transcript_clear` (EN transcript) | 0.00 / 0.00; num 10/10; claims 3/3; wall 2.3 s; RSS 287 MiB; heap 6 MiB | 0.00 / 0.00; num 10/10; claims 3/3; wall 3.4 s; RSS 473 MiB; heap 78 MiB | 0.00 / 0.00; num 10/10; claims 3/3; wall 8.1 s; RSS 628 MiB; heap 110 MiB |
| `en_transcript_blurry` (blur + noise + JPEG) | 11.45 / 39.62; num 7/10; claims 1/3; wall 1.3 s; RSS 252 MiB; heap 9 MiB | **3.82 / 22.64**; num **9/10**; claims **2/3**; wall 2.6 s; RSS 499 MiB; heap 121 MiB | 5.85 / 28.30; num **9/10**; claims **2/3**; wall 7.1 s; RSS 616 MiB; heap 62 MiB |
| `en_transcript_rotated` (3.4° skew) | 1.53 / 9.43; num 10/10; claims 3/3; wall 2.2 s; RSS 306 MiB; heap 15 MiB | **0.00 / 0.00**; num 10/10; claims 3/3; wall 3.3 s; RSS 529 MiB; heap 78 MiB | **0.00 / 0.00**; num 10/10; claims 3/3; wall 9.0 s; RSS 677 MiB; heap 110 MiB |
| `en_transcript_lowres` (0.58 font scale) | 21.63 / 49.06; num 5/10; claims 1/3; wall 1.5 s; RSS 310 MiB; heap 16 MiB | **0.00 / 0.00**; num **10/10**; claims **3/3**; wall 2.8 s; RSS 569 MiB; heap 88 MiB | **0.00 / 0.00**; num **10/10**; claims **3/3**; wall 7.5 s; RSS 629 MiB; heap 123 MiB |
| `en_table_transcript` (multi-column table) | 1.78 / 8.06; num 7/9; claims 1/1; order **false** (`CS-101`, `CS-240` missing); wall 1.9 s; RSS 320 MiB; heap 16 MiB | **0.25 / 1.61**; num **9/9**; claims 1/1; order **true**; wall 3.0 s; RSS 557 MiB; heap 93 MiB | 1.02 / 4.84; num **9/9**; claims 1/1; order **true**; wall 6.6 s; RSS 668 MiB; heap 111 MiB |
| `en_language_test` (IELTS row) | 0.00 / 0.00; num 7/7; claims 1/1; wall 1.6 s; RSS 337 MiB; heap 18 MiB | 0.00 / 0.00; num 7/7; claims 1/1; wall 2.8 s; RSS 511 MiB; heap 89 MiB | 0.00 / 0.00; num 7/7; claims 1/1; wall 7.3 s; RSS 609 MiB; heap 113 MiB |
| `fa_certificate_clear` (Dari certificate) | 4.50 / 5.88; num 3/4; claims 2/2; wall 1.2 s; RSS 298 MiB; heap 21 MiB | **4.00 / 2.94**; num 3/4; claims 2/2; wall 3.3 s; RSS 516 MiB; heap 86 MiB | **4.00 / 2.94**; num 3/4; claims 2/2; wall 6.3 s; RSS 668 MiB; heap 116 MiB |
| `ps_certificate_clear` (Pashto certificate) | 4.29 / 4.55; num 3/4; claims 2/2; wall 1.4 s; RSS 312 MiB; heap 20 MiB | **3.86 / 4.55**; num 3/4; claims 2/2; wall 4.0 s; RSS 495 MiB; heap 115 MiB | **3.86 / 4.55**; num 3/4; claims 2/2; wall 6.4 s; RSS 679 MiB; heap 218 MiB |
| `en_poor_text_layer` (bad layer over image) | **94.40 / 98.11**; num 0/5; claims 0/2; kept bad layer; wall 0.4 s; RSS 251 MiB; heap 20 MiB | **0.00 / 0.00**; num **5/5**; claims **2/2**; local OCR retry used; wall 3.1 s; RSS 559 MiB; heap 86 MiB | **0.00 / 0.00**; num **5/5**; claims **2/2**; local OCR retry used; wall 6.8 s; RSS 641 MiB; heap 117 MiB |
| `en_conflict_two_pages` (tolerant degree + GPA on 2 pages) | 0.34 / 4.65; num 4/4; parser 4/4; server pending 1, consistency `not_assessed` (no conflict detected); wall 1.5 s; RSS 391 MiB; heap 36 MiB | 0.34 / 4.65; num 4/4; parser 4/4; server pending **0**, consistency **`discrepancy_requires_review`** (conflict detected); wall 4.0 s; RSS 656 MiB; heap 121 MiB | 0.34 / 4.65; num 4/4; parser 4/4; server pending **0**, consistency **`discrepancy_requires_review`**; wall 10.4 s; RSS 800 MiB; heap 114 MiB |
| `mixed_three_page` (text + OCR + text) | 0.00 / 0.00; num 8/8; claims 3/3; wall 1.2 s; RSS 359 MiB; heap 34 MiB | 0.00 / 0.00; num 8/8; claims 3/3; wall 3.6 s; RSS 577 MiB; heap 87 MiB | 0.00 / 0.00; num 8/8; claims 3/3; wall 6.1 s; RSS 806 MiB; heap 82 MiB |

### Aggregate over the 11 accuracy fixtures

| Variant | Mean CER | Mean WER | Numeric fields | Parser claims | Mean wall | Max peak RSS | Max peak heap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Baseline (`best_int`, 1.3×) | 12.72% | 19.94% | 64/81 | 21/27 | 1.5 s | 391 MiB | 36 MiB |
| Ablation: standard pipeline + `best_int` | 1.23% | 3.72% | **78/81** | **26/27** | 3.0 s | 663 MiB | 127 MiB |
| Mission 38 standard (full models) | **1.12%** | **3.31%** | **78/81** | **26/27** | 3.3 s | 656 MiB | 121 MiB |
| Mission 38 high (full models) | 1.37% | 4.12% | **78/81** | **26/27** | 7.4 s | 806 MiB | 218 MiB |

Key observations:

- Standard mode cuts mean CER by ~91% (12.72% → 1.12%) and mean WER by ~83%
  (19.94% → 3.31%), and improves numeric fields from 64/81 to 78/81 and claims
  from 21/27 to 26/27.
- **Controlled model ablation (`standard_best`)**: keeping the Mission 38 source,
  rasterization, preprocessing, retries and parser identical but serving the
  compressed `best_int` assets instead of full `4.0.0` models gives mean CER
  1.23% / WER 3.72% (vs 1.12% / 3.31% with full models), with the same numeric
  fields (78/81) and claims (26/27). The isolated model upgrade therefore improves
  mean CER by 0.11 percentage points and WER by 0.41 points; the improvement is
  concentrated in the Pashto certificate (`ps_certificate_clear`: CER 5.15% →
  3.86%, WER 9.09% → 4.55%), while English and Dari fixtures are unchanged. Most
  of the before/after gain comes from adaptive rasterization, preprocessing,
  retries, reading order and tolerant parsing, not from the model files alone.
  Runtime and memory differences between the ablation and standard are within
  run noise on these samples (mean wall 3.0 s vs 3.3 s, peak RSS 663 vs 656 MiB,
  peak heap 127 vs 121 MiB).
- The remaining three missing numeric fields are the student ID on the Dari and
  Pashto certificates (the synthetic ID's digits read in reverse order; OCR still
  does not guarantee identifiers) and one blurry-transcript numeric token.
- High mode matches standard numeric/claim counts but is slower (mean 7.4 s vs
  3.3 s) and uses more memory (peak RSS 806 vs 656 MiB; heap 218 vs 121 MiB). On
  clean synthetic pages its higher-density render was slightly worse than
  standard on `en_table_transcript` and `en_transcript_blurry`; this is reported
  honestly rather than hidden. Standard remains the default; high mode is
  opt-in and useful when a page looks weak.
- No OCR output becomes verified evidence; the one extra claim at standard/high
  on the conflict fixture is a real detected conflict (`discrepancy_requires_review`),
  not a silently applied fact.

## Page-count fixtures (1-page accuracy fixtures above plus 5/19/50-page booklets)

| Variant | Fixture | CER | WER | Numeric fields | Parser claims | Server pending | Server consistency | Wall | Peak RSS | Peak heap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Baseline | `booklet_5_pages` | 0.00% | 0.00% | 4/4 | 2/2 | 1 (degree) | `not_assessed` | 2.8 s | 310 MiB | 24 MiB |
| Standard | `booklet_5_pages` | 0.36% | 3.33% | 4/4 | 2/2 | 2 (degree, gpa; gpa uncertain) | `not_assessed` | 7.9 s | 675 MiB | 156 MiB |
| Baseline | `booklet_19_pages` | 0.00% | 0.00% | 5/5 | 2/2 | **0** | `not_assessed` | 6.2 s | 438 MiB | 83 MiB |
| Standard | `booklet_19_pages` | 0.05% | 0.28% | 5/5 | 2/2 | **2** (degree, gpa; both uncertain) | `not_assessed` | 20.7 s | 821 MiB | 194 MiB |
| Baseline | `booklet_50_pages` | 0.00% | 0.00% | 4/4 | 2/2 | 2 | `not_assessed` | 14.8 s | 771 MiB | 156 MiB |
| Standard | `booklet_50_pages` | 0.18% | 1.11% | 4/4 | 2/2 | 2 | `not_assessed` | 53.7 s | 1109 MiB | 213 MiB |

Page-count findings:

- Simple synthetic booklets are already readable at baseline, so CER is near
  zero for both variants; standard introduces tiny runtime/OCR variation
  (0.05–0.36% CER) while keeping all numeric fields and page order.
- The 19-page tolerant booklet demonstrates the zero-claim defect: baseline
  server parser stores **0 pending claims** because it rejects `Degree:
  Bachelor of Science` and `Cumulative GPA: 3.55 / 4.0`; standard stores 2
  pending claims, both flagged `uncertain` for human review.
- Processing time and peak memory scale with pages. Standard 50-page extraction
  takes 53.7 s and peaks at about 1.1 GiB renderer RSS (vs 14.8 s / 771 MiB
  baseline) because pages render at ~300 DPI with preprocessing and review
  metadata. This is bounded by the 50-page cap, 4-page batches and per-page
  cleanup, but is a real cost on low-memory devices; high mode is heavier and
  opt-in. No memory leak was observed across batch boundaries in the 50-page
  fixture (heap peaked at 213 MiB), though renderer RSS remained above baseline.

## Synthetic corpus coverage

- Languages: English, Dari (`fas`), Pashto (`pus`).
- Document types: transcripts, certificates, language-test results, mixed
  selectable/scanned PDFs, conflicting two-page records, and 5/19/50-page
  booklets.
- Degradations: clear, blur + grain + JPEG, 3.4° rotation, low-resolution font
  scaling, multi-column tables, and a poor embedded text layer over a scan.
- Measurements: CER, WER, numeric fields, table order, parser claims, server
  pending/conflict behavior, wall time, peak renderer RSS and JS heap.

These are synthetic benchmarks, not a guarantee of accuracy on real or
handwritten documents. The UI and parser keep all OCR output unverified and
pending review.
