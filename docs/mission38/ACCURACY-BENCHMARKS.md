# Mission 38 accuracy benchmarks (before / after)

Canonical raw data: [`evidence/benchmark-results.json`](evidence/benchmark-results.json)
(50 runs: 33 accuracy runs across baseline/standard/high, 11 controlled `standard_best`
model-ablation runs, and 6 page-count runs for baseline/standard). Generated with:

```bash
node verification/mission38-benchmark.mjs --phase=accuracy --baseline=/tmp/m38-baseline
node verification/mission38-benchmark.mjs --phase=pages --variants=baseline,standard --baseline=/tmp/m38-baseline
node verification/mission38-benchmark.mjs --phase=accuracy --variants=standard_best --baseline=/tmp/m38-baseline
```

The raw file was regenerated on 2026-12-26 with the Mission 41 bidi-safe fixture
fix (D-21: Dari and Pashto student IDs are wrapped in right-to-left marks so the
identifier reads in order). Its `meta.generatedAt` is `2026-12-26T00:15:19.240Z`.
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
  device footprint. Small wall/RSS/heap differences between reruns are expected
  noise on shared hardware.
- High accuracy pages (5/19/50) were not run in the canonical pages phase to
  keep the run bounded; high mode is measured on all accuracy fixtures, and the
  command above can be re-run with `--variants=high` if needed.

## Accuracy fixtures — baseline vs Mission 38 standard vs high

Values are CER / WER percentages, numeric fields matched, parser claims matched,
extraction wall time, peak renderer RSS and peak JS heap. `order` is the table
row/column order check.

| Fixture (language/type) | Baseline (`best_int`, 1.3×) | Mission 38 standard (300 DPI) | Mission 38 high (~358–400 DPI) |
| --- | --- | --- | --- |
| `en_transcript_clear` (EN transcript) | 0.00 / 0.00; num 10/10; claims 3/3; wall 4.2 s; RSS 289 MiB; heap 5 MiB | 0.00 / 0.00; num 10/10; claims 3/3; wall 3.5 s; RSS 344 MiB; heap 35 MiB | 0.00 / 0.00; num 10/10; claims 3/3; wall 6.0 s; RSS 341 MiB; heap 43 MiB |
| `en_transcript_blurry` (blur + noise + JPEG) | 11.45 / 39.62; num 7/10; claims 1/3; wall 3.3 s; RSS 264 MiB; heap 9 MiB | **5.09 / 20.75**; num **6/10**; claims **2/3**; wall 3.7 s; RSS 363 MiB; heap 70 MiB | 5.09 / 20.75; num **6/10**; claims **2/3**; wall 5.8 s; RSS 329 MiB; heap 44 MiB |
| `en_transcript_rotated` (3.4° skew) | 1.53 / 9.43; num 10/10; claims 3/3; wall 4.8 s; RSS 307 MiB; heap 15 MiB | **0.00 / 0.00**; num 10/10; claims 3/3; wall 2.9 s; RSS 345 MiB; heap 34 MiB | **0.00 / 0.00**; num 10/10; claims 3/3; wall 7.3 s; RSS 344 MiB; heap 80 MiB |
| `en_transcript_lowres` (0.58 font scale) | 21.63 / 49.06; num 5/10; claims 1/3; wall 2.2 s; RSS 312 MiB; heap 16 MiB | **0.00 / 0.00**; num **10/10**; claims **3/3**; wall 2.4 s; RSS 326 MiB; heap 39 MiB | **0.00 / 0.00**; num **10/10**; claims **3/3**; wall 6.1 s; RSS 323 MiB; heap 35 MiB |
| `en_table_transcript` (multi-column table) | 1.78 / 8.06; num 7/9; claims 1/1; order **false** (`CS-101`, `CS-240` missing); wall 2.3 s; RSS 322 MiB; heap 16 MiB | **0.00 / 0.00**; num **9/9**; claims 1/1; order **true**; wall 2.9 s; RSS 314 MiB; heap 36 MiB | 0.00 / 0.00; num **9/9**; claims 1/1; order **true**; wall 5.8 s; RSS 346 MiB; heap 53 MiB |
| `en_language_test` (IELTS row) | 0.00 / 0.00; num 7/7; claims 1/1; wall 2.1 s; RSS 338 MiB; heap 19 MiB | 0.00 / 0.00; num 7/7; claims 1/1; wall 3.1 s; RSS 329 MiB; heap 40 MiB | 0.00 / 0.00; num 7/7; claims 1/1; wall 5.5 s; RSS 338 MiB; heap 51 MiB |
| `fa_certificate_clear` (Dari certificate) | 0.00 / 0.00; num **4/4**; claims 2/2; wall 1.9 s; RSS 303 MiB; heap 21 MiB | 0.50 / 5.88; num **4/4**; claims 2/2; wall 3.4 s; RSS 338 MiB; heap 42 MiB | 0.50 / 5.88; num **4/4**; claims 2/2; wall 3.6 s; RSS 335 MiB; heap 40 MiB |
| `ps_certificate_clear` (Pashto certificate) | 0.43 / 2.27; num **4/4**; claims 2/2; wall 1.7 s; RSS 315 MiB; heap 19 MiB | 0.43 / 2.27; num **4/4**; claims 2/2; wall 4.2 s; RSS 334 MiB; heap 40 MiB | 0.43 / 2.27; num **4/4**; claims 2/2; wall 5.4 s; RSS 351 MiB; heap 47 MiB |
| `en_poor_text_layer` (bad layer over image) | **94.40 / 98.11**; num 0/5; claims 0/2; kept bad layer; wall 0.6 s; RSS 272 MiB; heap 20 MiB | **0.00 / 0.00**; num **5/5**; claims **2/2**; local OCR retry used; wall 3.9 s; RSS 348 MiB; heap 36 MiB | **0.00 / 0.00**; num **5/5**; claims **2/2**; local OCR retry used; wall 6.6 s; RSS 340 MiB; heap 54 MiB |
| `en_conflict_two_pages` (tolerant degree + GPA on 2 pages) | 0.34 / 4.65; num 4/4; parser 4/4; server pending 1, consistency `not_assessed` (no conflict detected); wall 2.8 s; RSS 385 MiB; heap 34 MiB | 0.34 / 4.65; num 4/4; parser 4/4; server pending **0**, consistency **`discrepancy_requires_review`** (conflict detected); wall 4.7 s; RSS 374 MiB; heap 73 MiB | 0.34 / 4.65; num 4/4; parser 4/4; server pending **0**, consistency **`discrepancy_requires_review`**; wall 8.4 s; RSS 373 MiB; heap 69 MiB |
| `mixed_three_page` (text + OCR + text) | 0.00 / 0.00; num 8/8; claims 3/3; wall 1.9 s; RSS 365 MiB; heap 35 MiB | 0.00 / 0.00; num 8/8; claims 3/3; wall 2.4 s; RSS 359 MiB; heap 90 MiB | 0.00 / 0.00; num 8/8; claims 3/3; wall 4.4 s; RSS 348 MiB; heap 83 MiB |

### Aggregate over the 11 accuracy fixtures

| Variant | Mean CER | Mean WER | Numeric fields | Parser claims | Mean wall | Max peak RSS | Max peak heap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Baseline (`best_int`, 1.3×) | 11.96% | 19.20% | 66/81 | 21/27 | 2.5 s | 385 MiB | 35 MiB |
| Ablation: standard pipeline + `best_int` | 0.58% | 3.05% | **77/81** | **26/27** | 3.8 s | 363 MiB | 76 MiB |
| Mission 38 standard (full models) | **0.58%** | **3.05%** | **77/81** | **26/27** | 3.4 s | 374 MiB | 90 MiB |
| Mission 38 high (full models) | **0.58%** | **3.05%** | **77/81** | **26/27** | 5.9 s | 373 MiB | 83 MiB |

Key observations:

- Standard mode cuts mean CER by ~95% (11.96% → 0.58%) and mean WER by ~84%
  (19.20% → 3.05%), and improves numeric fields from 66/81 to 77/81 and claims
  from 21/27 to 26/27.
- **Controlled model ablation (`standard_best`)**: keeping the Mission 38 source,
  rasterization, preprocessing, retries and parser identical but serving the
  compressed `best_int` assets instead of full `4.0.0` models now gives the same
  mean CER 0.58% / WER 3.05%, numeric fields (77/81) and claims (26/27) as full
  models on this synthetic corpus. Runtime and memory differences (mean wall
  3.8 s vs 3.4 s, peak RSS 363 vs 374 MiB, peak heap 76 vs 90 MiB) are within
  run noise. Most of the before/after gain comes from adaptive rasterization,
  preprocessing, retries, reading order and tolerant parsing, not from the model
  files alone.
- The four remaining missing numeric fields are all on the blurry transcript:
  the TOEFL section scores are read without separators (`istenings21`,
  `readings24`, `writings23`, `speakings22`). The Dari and Pashto student IDs
  now read in the correct order (`1405-0042` and `1405-0077`) after Mission 41
  wrapped the fixture identifiers in right-to-left marks (D-21); all four
  numeric fields on both certificates match. OCR still does not guarantee
  identifiers or tightly packed numbers.
- High mode matches standard numeric/claim counts (77/81 and 26/27) and is
  slower (mean 5.9 s vs 3.4 s). On clean synthetic pages its higher-density
  render gave the same quality in this run; standard remains the default, and
  high mode is opt-in when a page looks weak. Memory differences are within
  run noise (max peak RSS 373 vs 374 MiB, max heap 83 vs 90 MiB).
- No OCR output becomes verified evidence; the one extra claim at standard/high
  on the conflict fixture is a real detected conflict (`discrepancy_requires_review`),
  not a silently applied fact.

## Page-count fixtures (1-page accuracy fixtures above plus 5/19/50-page booklets)

| Variant | Fixture | CER | WER | Numeric fields | Parser claims | Server pending | Server consistency | Wall | Peak RSS | Peak heap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Baseline | `booklet_5_pages` | 0.00% | 0.00% | 4/4 | 2/2 | 1 (degree) | `not_assessed` | 6.2 s | 309 MiB | 24 MiB |
| Standard | `booklet_5_pages` | 0.18% | 2.22% | 4/4 | 2/2 | 2 (degree, gpa; gpa uncertain) | `not_assessed` | 9.3 s | 395 MiB | 89 MiB |
| Baseline | `booklet_19_pages` | 0.00% | 0.00% | 5/5 | 2/2 | **0** | `not_assessed` | 14.2 s | 416 MiB | 67 MiB |
| Standard | `booklet_19_pages` | 0.05% | 0.56% | 5/5 | 2/2 | **2** (degree, gpa; both uncertain) | `not_assessed` | 18.1 s | 422 MiB | 117 MiB |
| Baseline | `booklet_50_pages` | 0.00% | 0.00% | 4/4 | 2/2 | 2 | `not_assessed` | 31.9 s | 715 MiB | 152 MiB |
| Standard | `booklet_50_pages` | 0.04% | 0.22% | 4/4 | 2/2 | 2 | `not_assessed` | 33.7 s | 583 MiB | 180 MiB |

Page-count findings:

- Simple synthetic booklets are already readable at baseline, so CER is near
  zero for both variants; standard introduces tiny runtime/OCR variation
  (0.04–0.18% CER) while keeping all numeric fields and page order.
- The 19-page tolerant booklet demonstrates the zero-claim defect: baseline
  server parser stores **0 pending claims** because it rejects `Degree:
  Bachelor of Science` and `Cumulative GPA: 3.55 / 4.0`; standard stores 2
  pending claims, both flagged `uncertain` for human review.
- Processing time and peak memory scale with pages. Standard 50-page extraction
  takes 33.7 s and peaks at about 583 MiB renderer RSS (vs 31.9 s / 715 MiB
  baseline) with default processing; peak JS heap is 180 MiB vs 152 MiB. This
  is bounded by the 50-page cap, 4-page batches and per-page cleanup, but is a
  real cost on low-memory devices; high mode is heavier and opt-in. No memory
  leak was observed across batch boundaries in the 50-page fixture, though heap
  and renderer memory remain substantial.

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
