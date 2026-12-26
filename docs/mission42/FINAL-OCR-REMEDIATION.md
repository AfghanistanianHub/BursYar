# Mission 42 — Final OCR and evidence-integrity remediation

Candidate branch: `work/mission41-final-closure` (draft PR #203)
Independent audit source: commit `f57562c6a11f2e9ef1222c1811ac49c55f241b4d`
(`audit/mission42/FINAL-INDEPENDENT-CLEARANCE.md`), reviewed baseline
`3b34a6ab72afc7568a93eb554722b86d8ec77605`.

This document records every remediation finding: reproduction, severity, fix,
regression evidence and disposition. All OCR fixtures are synthetic and
invented; no claim of universal OCR accuracy is made. M42-07 (physical-device
testing) remains open. All 387 registered translation rows (382 existing plus
5 remediation messages) remain `PENDING_HUMAN_REVIEW`; no human approval is
claimed.

## Disposition summary

| Finding | Severity | Status on candidate | Primary evidence |
| --- | --- | --- | --- |
| C42-01 transcript table gate | **P1, blocking** | **Fixed** — evidence-based tabular academic gate; illegible guard kept | `tests/mission42-final-remediation.test.js`; real OCR report `docs/mission42/evidence/transcript-table-regressions.json` 23/23 |
| C42-06 bidi GPA parser | P2 | **Fixed** — invisible bidi controls normalised only for matching; raw evidence preserved | `tests/mission42-final-remediation.test.js`; real OCR mixed/bidi fixtures |
| C42-02 missing-page feedback | P2 | **Fixed** — localized rejected-page warnings with page, reason, recovery; successful pages preserved; per-page controls | unit + real UI EN/FA PDF warning/override checks |
| C42-03 benchmark coverage | P2 | **Fixed** — four table layouts, numeric marks, EN/FA/PS tables, multilingual, bidi, PDF table, faint/noise, 19/50 pages, pinned metadata | extended benchmark + new real OCR regression script |
| C42-08 stray Latin contamination | P3 | **Fixed** — short stray Latin inside Arabic lines flagged uncertain and excluded as minority English; text unchanged | raw OCR fixture + unit audit strings |
| Uncertain evidence eligibility (audit M42-02) | P2 | **Fixed** — uncertain primary facts yield `unknown` with visible reason; unknown semantics preserved | `tests/mission42-final-remediation.test.js`; eligibility engine |
| JPEG pre-decode dimension guard (audit M42-06) | P3 | **Fixed** — bounded stray-byte skip before SOF; valid photos/oversized/malformed protections kept | unit tests + `tests/mission42-defects.test.js` |
| M42-07 physical-device jump | Open | **Open — not changed** | requires physical Android/iPhone tests |

## C42-01 — Transcript table preservation (P1, blocking)

**Reproduction (independent audit).** On commit `3b34a6…`, automatic mode
emptied legitimate English transcript pages whose word-token share was below
40%: layout A (code/credits/grade/points) and layout D (number/title/marks/
maximum/credits/grade) returned `emptyFile` with GPA lost; the numeric marks
sheet was also lost. Layouts B and C survived. Choosing English by hand read
all four; a three-page PDF with the first table on page 2 lost page 2 and its
GPA. Audit raw evidence: `.audit-m42` copy of
`evidence/consolidated/tables-candidate.txt` and `OCR-INDEPENDENT-EVIDENCE.md`.

**Cause.** `src/document-extraction.js` `plausibleAutoText` rejected any
automatic OCR text where fewer than 40% of whitespace tokens contained two or
more consecutive letters. Course codes, single-letter grades, credits and
points legitimately fall below that threshold.

**Fix.** `src/document-extraction.js` now accepts automatic text when either
the existing prose evidence matches (`\p{L}{3,}` plus word share ≥ 0.4) or the
exported evidence-based `isTabularAcademicText` check matches:

- at least 3 structured rows (3–16 whitespace/tab cells per row), at least 2
  numeric cells per row, at least 8 numeric cells in total, at least 75%
  meaningful cells, and structured rows covering at least 40% of non-empty
  lines;
- academic evidence: a strong academic label/header (`GPA`, `CGPA`, `grade(s)`,
  `credit(s)`, `point(s)`, `marks`, `subject`, `course`, `transcript`,
  `academic`, `university`, `student`, `semester`, and Arabic/Persian/Pashto
  equivalents), **or** at least two course-code rows (`[A-Za-z]{2,5}\s?\d{2,4}`),
  **or** at least three rows with a real subject word (4+ letters), **or** at
  least three numeric rows carrying a letter grade (marks sheets). Generic
  headers such as `ID`, `Value`, `Qty` or `Term` do not qualify by themselves.

The illegible-scan guard in `hasReadableText` is **not disabled**. Readable
numeric grids and single-letter grids without academic evidence are still
rejected (`ocr_content_rejected`); unreadable/faint/noise pages return
`ocr_unreadable`. Both keep the student eligible for manual transcription or
per-page OCR override.

**Regression evidence.** `tests/mission42-final-remediation.test.js` reproduces
all four layouts, the marks sheet, headerless subject/marks rows, and rejects
generic-header junk grids (`ID Value Qty`, `Term 1 2024`) plus high-confidence
noise/grids (18 focused tests in total). Real OCR regression `verification/mission42-transcript-tables-browser.mjs`
keeps all four layouts + marks sheet (GPA 3.52 offered), a table embedded in a
3-page PDF, and EN/FA/PS interface uploads; report 23/23 passed. See
`TRANSCRIPT-TABLE-REGRESSIONS.md` for fixture/layout details.

**Disposition:** fixed; independent recheck requested.

## C42-06 — Bidirectional text normalisation (P2)

**Reproduction (independent audit).** A mixed English/Dari page read the GPA
line exactly but offered no GPA in all three interfaces. OCR wrapped the line
with invisible U+200E/U+200F marks and `engine/academic-parser.js` matched
raw strings. Audit evidence `direction-marks.txt`: plain GPA gave
`claims degree,gpa`; marks at both ends gave `claims degree` only; damaged
number gave degree only; Dari with marks gave degree only.

**Fix.** `engine/academic-parser.js` defines `withoutBidiControls` for
`U+061C`, `U+200E`, `U+200F`, `U+202A–U+202E`, `U+2066–U+2069`. It is applied
to the matching copy in `parseAcademicLine` and the canonical localiser.
`sourceExcerpt` is still sliced from the raw trimmed OCR line (marks retained),
and claim `start` offsets remain computed on the original document text.
`respelled` compares against the bidi-stripped exact line, so bidi marks alone
do not mark a value uncertain; removing Arabic combining marks/diacritics
still sets `uncertain: true`. Arabic/Persian/Pashto spelling is never changed,
and missing values are never fabricated.

**Regression evidence.** Unit tests cover all 12 bidi controls, raw excerpt
preservation, vocalized Arabic flagged uncertain, and damaged GPA not parsed.
Real OCR mixed fixture (`bidi-gpa-mixed`) offers GPA 3.27, wraps the actual OCR
GPA line with bidi marks and confirms parser output retains marks in
`sourceExcerpt`; UI save produces an uncertain pending GPA claim owned by the
student. See `BIDI-PARSER-VALIDATION.md`.

**Disposition:** fixed; independent recheck requested.

## C42-02 — Missing-page feedback (P2)

**Reproduction (independent audit).** A multi-page PDF with a rejected table
page emitted no clear page-level message; the student could not tell which
page was lost or why. Single-photo rejection also needed an explicit reason.

**Fix.**

- `recognizeBest` returns `rejection` (`ocr_content_rejected` or
  `ocr_unreadable`) and adds the same code to page warnings; `extractDocumentText`
  preserves `error.rejection` on an empty single image.
- `src/documents.js`: a rejected single photo opens an empty editor with
  `scanCopy.rejectedManual` (choose another OCR language and retry, or type the
  visible text). PDF review renders a `reviewMissing` block listing every
  rejected page with localized warning `{page}` replaced by the localized page
  number, reason and recovery actions; page notes also replace `{page}` with
  the current page. Successful pages stay in the editor/provenance; page tabs,
  language override and per-page reprocess controls remain available.
- New copy is registered verbatim in `docs/TRANSLATION-REVIEW.json` with
  `addedInMission42Remediation: true` and `status: "PENDING"` (3 scan-recovery
  strings, 1 analysis reason, 1 language-profile reason).

**Regression evidence.** Unit tests verify both rejection codes, PDF pages kept
except rejected page, page-specific warnings and localized copy (EN/FA/PS
placeholders and actions). Real UI checks: garbage grid photo rejected to
manual transcription; 3-page PDF with faint page 2 shows `Page 2`/`صفحهٔ ۲`
warning, preserves pages 1 and 3, exposes per-page override/reprocess and keeps
successful pages after override. Real browser suites Mission 25/38–42 and full
`npm test` pass.

**Disposition:** fixed; independent recheck requested.

## C42-03 — Benchmark coverage (P2)

**Reproduction (independent audit).** No benchmark or test document contained a
transcript table, so C42-01 passed every check; the benchmark covered five
clean synthetic pages without tables and its 100% claim was not reproducible
for the auditor (72/75).

**Fix / extension.**

- New `verification/mission42-transcript-tables-browser.mjs` + shared
  `verification/mission42-remediation-lib.mjs` cover four transcript layouts,
  numeric-heavy marks, EN/FA/PS interface table uploads, mixed
  English/Dari/Pashto, bidi GPA, table in a 3-page PDF, faint readable and
  unreadable scans, random noise, non-academic numeric grid, and 19- and
  50-page scanned PDFs with real PDF.js/Tesseract.
- `verification/mission42-ocr-language-benchmark.mjs` adds the English
  transcript table to the before/after EN/FA/PS matrix and adds 15 remediation
  cases (including 19/50-page PDFs and rejected inputs).
- Both record pinned Inter/Vazirmatn/Noto Naskh Arabic font hashes, browser
  version, Tesseract/core/model versions, OCR manifest hashes and SHA-256 of
  every fixture/PDF/page image. CI workflow runs the new table regression.
- `docs/mission42/ACCURACY-BENCHMARKS.md` now reports the new results with an
  explicit non-universal caveat; no unsupported 100% accuracy claim is made.

**Regression evidence.** Table regression report
`docs/mission42/evidence/transcript-table-regressions.json`: 23/23 passed,
16 fixtures, 4 layouts, 19/50-page docs. Benchmark
`docs/mission42/evidence/ocr-language-benchmark.json`: 18/18 after runs matched
all 87 synthetic fields; remediation 15 cases (12 readable, 3 rejected as
expected). See `TRANSCRIPT-TABLE-REGRESSIONS.md`.

**Disposition:** fixed; independent recheck requested.

## C42-08 — Stray English words in Dari/Pashto auto-OCR (P3)

**Reproduction (independent audit).** On Dari and Pashto pages automatic mode
sometimes inserted invented English words (`pole`, `aly`); the Pashto page was
still labelled clear. Choosing Pashto by hand read the line correctly. No
claim resulted.

**Fix.** `src/ocr-language.js` detects short lowercase Latin tokens (2–4
letters) on lines that also contain Arabic-script letters when Arabic dominates
and Latin share is below 25%. When Latin share is below 20%, English is
suppressed from the reported language set; detection returns
`uncertain: true`, reason `stray_latin_in_arabic_text`, and `strayLatin` tokens.
It applies to automatic mode and manual Arabic-only selections. E-mail addresses
and URLs are ignored as contact details, not language evidence. The OCR text is
never edited or silently rewritten. Separate legitimate English lines and
balanced mixed documents (for example English + Dari certificates) are not
flagged as stray.

**Regression evidence.** Unit tests reproduce the audited raw strings with
`pole` (Dari) and `aly` (Pashto), assert `languages: ['fas']`/`['pus']`,
`reason: 'stray_latin_in_arabic_text'`, raw text unchanged; legitimate mixed
English/Dari remains `clear`; and an Arabic line containing `info@uni.edu` or a
URL stays `clear` without stray tokens or a false `eng` label. Real OCR stray fixture renders `pole` on a
Dari line; OCR preserved the token with direction marks, detection returned
`fas` uncertain with `strayLatin: ['pole']` and warning `language_uncertain`.
See `EVIDENCE-INTEGRITY-VALIDATION.md`.

**Disposition:** fixed; independent recheck requested.

## Uncertain evidence and eligibility (audit M42-02, P2)

**Reproduction.** Audit evidence `eligibility.txt`: a stored OCR GPA had
`uncertain: true`, yet the assessment returned `not_met` and did not mention
uncertainty.

**Fix.** `engine/eligibility.js` exports
`uncertain_evidence_requires_confirmation`; `evaluateRequirement` and
`testExpiryCheck` return `unknown` with that reason when a primary fact
(degree/credential/completion, GPA, language test, expiry, boolean exclusion,
work experience) has `uncertain === true`. `assessRequirement` sets
`uncertain: true` on `usedFacts[]` when the primary fact is uncertain or a
dependent credential/completion/test-expiry fact causes the unknown. The
exported `uncertainFact` helper is shared with language qualification and
Afghan qualification interpretation. `engine/language-qualification.js` returns
`unknown` with the same `uncertain_evidence_requires_confirmation` reason for
uncertain certificates, waivers, graduate offers and English-instruction
facts (including when an offer is uncertain before assessment context is
checked). `engine/afghan-qualification.js` treats uncertain credential type or
completion as unknown, never `reported_award`. Localized reason copy was added
for EN/FA/PS (analysis workspace and language profile) and registered pending.
Student-confirmed values still evaluate normally; unknown/immutable semantics
and existing policy/review workflows are preserved; no Phase C flags are
enabled.

**Regression evidence.** Focused tests assert uncertain OCR GPA/degree returns
`unknown`, reason and `usedFacts.uncertain`; student-confirmed GPA still returns
`not_met`; uncertain certificate, waiver, offer and instruction facts return
the shared reason; dependent uncertain credential/completion/test-expiry facts
mark `usedFacts[0].uncertain`; and uncertain Afghan credential/completion never
produces `reported_award`. Full unit suite passes.

**Disposition:** fixed; independent recheck requested.

## JPEG pre-decode dimension guard (audit M42-06, P3)

**Reproduction.** Audit evidence `jpeg-header.txt`: normal JPEG header
`12000x12000` reported `{width: 12000, height: 12000}`; one stray byte before
SOF returned `null`, hiding the size from the pre-decode check.

**Fix.** `src/image-preprocess.js` `imageDimensionsFromHeader` and
`src/document-extraction.js` `jpegEnds` skip up to 16 stray non-`0xFF` bytes
between markers after SOI (bounded), so valid phone photos with trailing
metadata and a stray byte still pass the early dimension check. Truncated,
malformed and oversized-image protections remain: cut files still fail
`invalidImage`; oversized dimensions still fail `imageDimensions` before
`createImageBitmap`.

**Regression evidence.** `tests/mission42-final-remediation.test.js`
(oversized with stray byte refused before decoder; valid 4032x3024 dims found;
cut/malformed refused) and existing `tests/mission42-defects.test.js`
(trailing phone metadata accepted, cut-off refused).

**Disposition:** fixed; independent recheck requested.

## Preserved behaviour and out of scope

Preserved: manual/automatic OCR language selection, medium-confidence manual
numeric review, mixed-language uncertainty, unreadable-scan manual fallback,
page provenance, student edit protection, authentication/isolation, persistent
storage/erasure, export authorization, server-authoritative evaluation clock,
local-only OCR, EN LTR and FA/PS RTL, Persian دانشگاه and Pashto پوهنتون.
No staging deployment, `main` merge, cloud setting change, public enrollment,
Admin Studio or Research Studio change was made. PR #203 remains draft and
unmerged. See `FINAL-INDEPENDENT-RECHECK-HANDOFF.md` for commands, results and
remaining gates.
