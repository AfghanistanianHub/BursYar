# Mission 42 — Transcript table regressions (C42-01 / C42-03)

This document records the transcript table reproduction, the fixed automatic
readability gate, the real OCR regression suite and the extended benchmark.
All documents are invented synthetic fixtures. Raw machine-readable evidence:

- `docs/mission42/evidence/transcript-table-regressions.json`
- `docs/mission42/evidence/ocr-language-benchmark.json`

Run:

```sh
npm test
npm run test:mission42-tables
npm run benchmark:mission42
```

The browser-based scripts need the project's Playwright Chromium (CI installs
it with `npx playwright install chromium`; locally run with the cached browser
and Linux library/font environment). No inference, external OCR service or
network is used.

## 1. Independent audit reproduction

On audited baseline `3b34a6ab72afc7568a93eb554722b86d8ec77605`, automatic
English OCR emptied layouts A and D and the numeric marks sheet, while B and C
survived. The cause was `plausibleAutoText` in `src/document-extraction.js`:
fewer than 40% word tokens discarded legitimate table rows with single-letter
grades and numeric credits/points. Audit raw text is preserved in
`evidence/consolidated/tables-candidate.txt` (from audit commit
`f57562c6a11f2e9ef1222c1811ac49c55f241b4d`).

| Layout | Audit automatic | Audit manual English | Candidate automatic |
| --- | --- | --- | --- |
| A: code, credits, grade, points | 0 chars, GPA lost | 315 chars, GPA found | kept, GPA 3.52 offered |
| B: code, title, credits, grade, points | kept, GPA found | kept | kept, GPA 3.52 offered |
| C: title, credits, grade (no code) | kept, GPA found | kept | kept, GPA 3.52 offered |
| D: number, title, marks, max, credits, grade | 0 chars, GPA lost | 461 chars, GPA found | kept, GPA 3.52 offered |
| Numeric marks sheet (`101 3 78 B` … `Total 15 394`) | 0 chars | found | kept, rows + Total preserved |
| Table on page 2 of a 3-page PDF | page 2 and GPA lost | — | all 3 pages kept, page 2 table/GPA kept |

## 2. Fix summary

`src/document-extraction.js` keeps the existing prose check and exports an
evidence-based `isTabularAcademicText` check:

- Structured rows: 3–16 cells, ≥2 numeric cells per row, ≥8 numeric cells
  total, ≥75% meaningful cells, structured rows covering ≥40% of non-empty
  lines (at least 3 rows).
- Academic evidence (one suffices): a strong academic label/header (GPA/CGPA/
  grade(s)/credit(s)/point(s)/marks/subject/course/transcript/academic/
  university/student/semester or Arabic/Persian/Pashto equivalents); at least
  two course-code rows (`[A-Za-z]{2,5}\s?\d{2,4}`); at least three data rows with
  a real 4+ letter subject word (headerless marks continuation); or at least
  three numeric rows carrying a letter grade (marks sheet). Generic headers
  (`ID`, `Value`, `Qty`, `Term`) do not count as academic evidence by themselves.
- Numeric cells accept Latin and Persian/Arabic-Indic digits, decimals,
  slash/ratio forms and percentages so GPAs, credits, marks and identifiers
  stay intact.
- Adversarial unit checks in `tests/mission42-final-remediation.test.js` reject
  `ID Value Qty` and `Term 1 2024` digit grids while keeping headerless
  `Mathematics 85 100 4` subject rows and the numeric marks sheet.

The `hasReadableText` guard remains active: unreadable/faint/noise inputs are
not accepted as text. Readable but non-academic numeric or single-letter grids
without academic evidence are rejected with `ocr_content_rejected`; genuinely
unreadable inputs return `ocr_unreadable`. Both expose `error.rejection` for a
single photo and a localized per-page warning for PDFs, keep the editor empty
(or successful pages intact) and offer manual transcription and per-page OCR
language override.

## 3. Real OCR regression suite

`verification/mission42-transcript-tables-browser.mjs` uses real Chromium,
real PDF.js, real Tesseract.js `5.1.1` with self-hosted `4.0.0_best_int`
models, the real browser extractor and real UI/API (sign-in mocked only).
Shared fixtures live in `verification/mission42-remediation-lib.mjs`.

Pinned metadata recorded in the JSON report:

- Browser: Chromium (Playwright) `159.0.8154.6`, headless, Linux; Node
  `v24.22.1`.
- Fonts: Inter 400/700 (`BenchLatin`), Vazirmatn 400/700 (`BenchArabic`),
  Noto Naskh Arabic 400/700 (`BenchNaskh`), each loaded from `node_modules`
  and hashed (all `document.fonts.check` true).
- OCR models: `4.0.0_best_int` `eng`/`fas`/`pus`; every served manifest file
  SHA-256 matched the computed file hash (`allManifestHashesMatch: true`).
- Fixtures: 16 fixture definitions with SHA-256 hashes; PDF fixtures include
  per-page image hashes and PDF hash.

### Cases (23/23 passed)

1. **Four transcript layouts (A–D)** rendered as real canvas JPEGs and read in
   automatic mode. Each keeps header, course title/code (where present),
   numeric columns, GPA line and offers GPA `3.52 / 4.00` as a claim; no
   rejection warnings. Durations 1.2–1.6 s per image.
2. **Numeric-heavy marks sheet**: 6 rows incl. `101 … 78 … B` and `Total 15
   394` kept in automatic mode; 94% confidence.
3. **Mixed English/Dari/Pashto document**: English + Dari + Pashto fields
   preserved, English GPA 3.27 offered, detection includes `eng` and
   `fas`/`pus`, no rejection.
4. **Bidirectional GPA text**: mixed EN/Dari page; Arabic text contains OCR
   direction marks in the raw result; the GPA line is parsed both as read and
   when wrapped in U+200F/U+200E; raw excerpt keeps marks and value 3.27.
5. **Stray Latin (C42-08)**: `pole` rendered on a Dari line; OCR preserves the
   token with direction marks, detection reports `fas`, uncertain, reason
   `stray_latin_in_arabic_text`, `strayLatin: ['pole']`.
6. **Faint readable scan**: text and GPA 3.27 kept, confidence 94%.
7. **Faint unreadable scan / random noise / readable numeric grid**: all
   rejected with `emptyFile` and no text; grid uses `ocr_content_rejected`,
   noise/faint use `ocr_unreadable`.
8. **Table embedded in a 3-page PDF**: page 1 certificate, page 2 layout A
   table, page 3 certificate; all 3 pages selected/kept, page 2 not rejected,
   table fields and GPA 3.52 kept.
9. **19-page and 50-page scanned PDFs**: all 19/19 and 50/50 pages selected,
   provenance and review entries cover every page, first/last page text kept,
   last-page GPA offered (3.25 / 3.50), no page rejected. Measured in the
   pinned environment: ~9.6 s for 19 pages and ~26.9 s for 50 pages
   (desktop server, automatic mode).
10. **English table under EN/FA/PS interfaces** via the real UI: each shows
    table text and GPA, detection label names English in the interface
    language; under EN save produces an uncertain pending GPA claim; FA/PS
    discard without writes.
11. **Mixed-page pending claim**: real UI upload/save offers uncertain GPA
    3.27 to the student; every OCR claim stays `uncertain: true`.
12. **Rejected single photo UI**: readable numeric grid photo opens empty with
    the localized `rejectedManual` message; student can type and save as
    `manual_transcription_from_image` (`not_verified`).
13. **Rejected PDF page UI (EN + FA)**: 3-page PDF with unreadable page 2
    shows `Page 2` / `صفحهٔ ۲` warning with reason and recovery actions, keeps
    pages 1 and 3, shows 3 page tabs, and exposes per-page language override +
    reprocess controls. Reprocessing the rejected page with a chosen language
    preserves the successful pages and warning.

## 4. Extended benchmark

`verification/mission42-ocr-language-benchmark.mjs` now records the pinned
fonts/browser/model/fixture hashes and runs:

- The before/after matrix over 6 documents × 3 interfaces × 2 phases (18 runs
  per phase): before 44/87 fields (50.6%) and 7/18 detected correct; after
  87/87 fields, 18/18 detected correct, 0 failed, mean confidence 90.5.
  English transcript table: 33% before → 100% after; under FA/PS it moves from
  0% to 100% in this synthetic set.
- 15 remediation cases in automatic mode: four layouts, marks sheet, mixed
  EN/FA/PS, bidi GPA, stray Latin, faint readable, faint unreadable, random
  noise, garbage grid, table PDF (3 pages), booklet 19 pages, booklet 50
  pages. All 12 readable cases matched expected fields (12/12); the 3
  rejected cases returned `emptyFile` with no text.

### Important limits

The 100% matrix figure applies only to the clean synthetic fixtures with the
pinned fonts/browser above; the audit's own unpinned five-page set reproduced
72/75 fields (96%), and real certificates, phone photos, handwriting, stamps
and unusual fonts remain probabilistic. No universal accuracy claim is made.
M42-07 (physical Android/iPhone) remains open.
