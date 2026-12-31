# Mission 42 — Bidirectional parser validation (C42-06)

## Independent audit reproduction

Audit commit `f57562c6a11f2e9ef1222c1811ac49c55f241b4d`, evidence
`evidence/consolidated/direction-marks.txt`:

| Input | Claims offered | Consistency |
| --- | --- | --- |
| `GPA` line plain | `degree,gpa` | `not_assessed` |
| GPA line wrapped in U+200E/U+200F marks | `degree` only (GPA missing) | `not_assessed` |
| Damaged GPA number, plain | `degree` only | `not_assessed` |
| Dari certificate with marks | `degree` only | `not_assessed` |
| Dari certificate plain | `degree,gpa` | `not_assessed` |

The OCR read the value correctly; invisible bidi controls around the line
prevented `engine/academic-parser.js` from matching the GPA and no warning was
shown. Severity: P2.

## Fix

`engine/academic-parser.js`:

- Strips only invisible bidi controls `U+061C`, `U+200E`, `U+200F`,
  `U+202A–U+202E`, `U+2066–U+2069` in a parser matching copy
  (`withoutBidiControls`) used by `parseAcademicLine` and the canonical
  localiser.
- Keeps the raw trimmed OCR line for `sourceExcerpt` (including direction
  marks), and preserves the original document text/offsets used by
  `extractAcademicClaims` and page provenance.
- Compares `respelled` against the bidi-stripped raw line, so invisible
  controls alone do not make a value uncertain. If matching required removing
  Arabic diacritics/combining marks or respelling letters, the claim stays
  `uncertain: true` as before.
- Does not alter Arabic/Persian/Pashto spelling or combining marks in the
  stored OCR text, and does not invent missing values.

## Unit validation

`tests/mission42-final-remediation.test.js`:

- Wrapped English GPA line (`\u200fGPA: 3.41/4.0\u200e`) yields the same GPA
  claim as plain text and equal `uncertain` value; `sourceExcerpt` retains the
  original bidi marks.
- Localized Persian/Dari `معدل: 3.60/4.0` with marks yields GPA 3.6/4.0 and
  keeps the raw excerpt.
- Vocalized Arabic degree line (`\u200fمدرک تحصیلی: لِیسانس\u200e`) is
  recognized by the existing orthographic matcher but flagged
  `uncertain: true`, with the combining mark and bidi marks kept in the raw
  excerpt.
- Damaged number (`3.2x / 4.00`) with marks produces no invented GPA; degree
  still recognized.
- Every bidi control listed by the audit (`\u061C`, `\u200E`, `\u200F`,
  `\u202A–\u202E`, `\u2066–\u2069`) is handled without changing other text.

## Real OCR validation

`verification/mission42-transcript-tables-browser.mjs` fixture
`bidi-gpa-mixed` renders an English/Dari mixed page with pinned Inter and Noto
Naskh Arabic fonts. On the pinned environment:

- OCR returns Arabic lines wrapped in direction marks; raw text preserves
  them.
- GPA `3.27 / 4.00` is offered on the mixed page.
- Wrapping the actual OCR GPA line with `U+200F`/`U+200E` and parsing it
  returns GPA 3.27 with both marks present in `sourceExcerpt`.
- Claim excerpts are exact substrings of the raw OCR text.
- In the real UI, uploading and saving the mixed page offers an uncertain
  pending GPA claim owned by the student (`authenticity: not_verified`).

Report: `docs/mission42/evidence/transcript-table-regressions.json` (case
`C42-06 mixed page...` and `C42-06 mixed-page GPA offered...`).

## Example (synthetic)

OCR text:

```text
Cumulative GPA: 3.27 / 4.00
```

Parser input with direction marks:

```text
\u200fCumulative GPA: 3.27 / 4.00\u200e
```

Result: claim `{field: "gpa", value: {gpa: 3.27, scale: 4}, uncertain: true}`
(source excerpt retains the leading/trailing direction marks; `uncertain: true`
here comes from the tolerant OCR reading rules, not from the bidi controls).

## Disposition

Fixed in the candidate; existing parser behaviour for diacritics, damaged
numbers and kind acceptance is preserved. Independent recheck requested.
