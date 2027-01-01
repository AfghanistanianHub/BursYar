# Mission 42 reconciliation

Candidate base: `work/mission41-final-closure` at
`4e03bf39876e2b00b8dbac585ce033dedb3f953a`. M42 fix source:
`c6c2f9a760f4b584b9324a746488f153e60e7ade` on
`claude/gracious-cori-kdbnoy` (`a9fc223b877e5fefe59c852298cb921efeca180e`).
The Claude branch was not merged. Only the M42 patch was applied to the
Mission 41 branch (`5555377`), then reconciled against Mission 41 D-13..D-21
and the existing PR #197/#198 state. No PR #197/#198 changes were reintroduced.

Two additional lines were integrated on top of that base:

- OCR document-language implementation `5906c4290f383cfdc7425240a9a6c20ff75c4b44`
  (`src/ocr-language.js`, combined `eng+fas+pus` automatic worker, detection
  metadata, override UI, benchmark, 11 pending translation rows) with docs
  `c8b26de`, merged with the M42 fixes in `25b8c8f`.
- Intermediate candidate `36f499d2101105caeb9d530f5831cc97c7184ce9`, which
  merges both lines and adds the automatic wordless-noise gate; `189205a` adds
  the 19/50-page unit regression and the five `docs/mission41/` handoff
  documents, while `7327813` adds a medium-confidence stray-mark readability
  guard in `hasReadableText` and `754492d` refreshes evidence. Merge
  `9d598294020f3bf468ea9bb62d7f86984aaa8a67` combines all of these, and final
  code head `6cf3b896d28f678a2ced187de2e73723ecd1e6ab` keeps manual
  medium-confidence readings and keeps manual mixed unmarked Arabic in review.
  `docs/mission42/` carries the detailed closure and benchmark reports.

## Defect-to-fix-and-test matrix

| ID | Finding | Integrated fix | Tests / evidence |
| --- | --- | --- | --- |
| M42-01 | Editing extracted text could drop the "read from picture" uncertainty flag. | `engine/documents.js`: `normalizeEditedLines`, `unknownPagesRead`, page-level `readFromImage`; `src/documents.js`: sends `editedLines` and `readFromImage`. Page OCR provenance overrides the document-wide flag. | `tests/mission42-defects.test.js` M42-01 (4 tests); `verification/mission40-scan-recovery-browser.mjs` browser checks; Mission 39/41 edit-protection suites. |
| M42-02 | Valid JPEG photos with trailing metadata after the end marker were refused as invalid. | `src/document-extraction.js`: structural `jpegEnds` JPEG check accepts trailing bytes and rejects truncated/malformed files. | `tests/mission42-defects.test.js` M42-02 (2 tests); Mission 40 browser trailer/cut-off checks. |
| M42-03 | A later oversized page or text-limit failure discarded already extracted pages. | `src/document-extraction.js`: keeps whole pages, returns `unfinishedPages` / `unfinishedReason`, never cuts a page mid-text; fixture `verification/fixtures/synthetic-pdf.mjs` got `mediaBox`; `verification/local-pdf-browser.mjs` expectation updated. | `tests/mission42-defects.test.js` M42-03 (3 tests); updated `tests/mission24-document-pipeline.test.js`; `tests/mission42-ocr-language.test.js` 19/50-page scan test; Mission 40 browser oversized-page check. |
| M42-04 | A value on a student-edited line was still attributed to documentary evidence. | `engine/profile-staging.js`: `studentEdited` -> `user_declared`, `reviewStatus: corrected_by_user`, empty `claimIds`, uncertainty kept; `src/document-intelligence.js`: `editedLineNumbers`; `src/documents.js`: "Your declaration" copy from Mission 41 preserved. | `tests/mission42-defects.test.js` M42-04 (3 tests); Mission 40 browser edited scanned-PDF declaration check; Mission 41 UI tests. |
| M42-05 | Damaged PNGs were reported as connection/availability failures; sound PNGs that could not decode lost the low-memory path. | `src/document-extraction.js`: `pngIntact` CRC check; damaged PNG -> `invalidImage`; sound undecodable PNG -> `extractionUnavailable` (low-memory path remains). `33e90e8` and `e0267b2` reconcile D-16: a PNG with a complete IHDR chunk (33+ bytes) that fails integrity is `invalidImage`, while a header-only over-limit probe still reports `imageDimensions` before decoding. | `tests/mission42-defects.test.js` M42-05 (2 tests); `tests/mission41-defect-closure.test.js` D-16; `verification/mission40-scan-recovery-browser.mjs` additions (Chromium and WebKit in CI). |
| M42-06 | Owner data export omitted retained profile history, while a family export must not include it. | `engine/documents.js`: `export` adds `profileHistory` only when `includePersonalDetails` is true and history exists. | `tests/mission42-defects.test.js` M42-06. |
| OCR defect | English documents were unreadable in Persian/Pashto interfaces because interface language selected the OCR language; no detection or manual override for uncertain pages. | `src/ocr-language.js`: `parseOcrLanguage` accepts `auto`/`eng`/`fas`/`pus`/`mixed`/combinations; `auto` and `mixed` use the pinned local `eng+fas+pus` worker; `detectOcrLanguage` classifies scripts and Dari/Pashto markers and marks uncertainty. `src/document-extraction.js`: default `auto`, per-page `languageDetection`, `language_uncertain` warning, empty-text handling; automatic wordless-noise gate (`plausibleAutoText`: 3+ letter word and >=40% word-like tokens). `src/documents.js`: selector defaults to `auto` independent of interface and offers manual/mixed choices; review pane shows detected language and an override control that reprocesses one page with the chosen language; `src/document-intelligence.js`/`src/style.css` carry the new review state, plus `hasReadableText` strict auto guard (overall >=80 or a word >=60; manual keeps legacy >=60/word >=50). Manual `mixed`/combined choices with unmarked Arabic stay `ambiguous_language`; 11 pending translation rows added. Manual choices are not filtered by the automatic noise gate. | `tests/mission42-ocr-language.test.js` (11 tests incl. manual medium-confidence numeric, manual mixed unmarked-Arabic ambiguity, wordless noise, medium-confidence stray marks, and 19/50-page scans), `tests/mission42-localization.test.js` (5), `verification/mission42-ocr-language-browser.mjs` (real OCR, 3 interfaces × 5 fixtures, uncertain override, low-memory save, axe), `verification/mission42-ocr-language-benchmark.mjs` and `docs/mission42/evidence/ocr-language-benchmark.json` (75/75 vs 38/75 fields, re-run 06:18:35.484Z), `verification/document-ocr-integration.mjs` (auto loads all three first-party models; cached Pashto entry cleared for the race test), Mission 25 faint/illegible and Mission 39/40 browser suites. |
| M42-07 | Pashto mobile layout shift when the device font loads. | **OPEN.** Not changed. Needs physical Android and iPhone measurement; emulator results are not physical-device evidence. | `audit/mission42/FIXES.md` M42-07; keep out of closure claims. |

## Semantic conflicts and deliberate decisions

- **Mission 41 D-15 UI preserved.** The Claude branch predates later Mission 41
  edits. Applying its patch directly to `src/documents.js` would have removed
  original-page tabs/enlargement. The Mission 41 file was kept and only the M42
  hooks (`editedLines`, `readFromImage`, declaration copy) were added; the OCR
  review additions were layered on top later.
- **M42-03 test expectations updated on purpose.** Two older tests expected the
  entire extraction to be discarded at the text limit. They now expect complete
  pages that fit plus named unread pages and the reason.
- **M42-04 is line-scoped and cautious.** Correcting any token on a line makes
  that line's value a user declaration; picture-read uncertainty stays set.
- **Pre-existing records are unchanged.** The fixes apply to new uploads and
  new edits; stored records are not rewritten.
- **OCR implementation choice.** The parallel line's single combined
  `eng+fas+pus` worker and pure `src/ocr-language.js` module were kept because
  they cover English/Dari/Pashto/mixed pages in one pass, add explicit
  uncertainty/override handling and have a reproducible benchmark. The earlier
  per-language fallback experiment is superseded; only its safety intent
  survives in the `17f5829`/`9d59829` wordless-noise   gate and the `7327813`/`6cf3b89`
  readability guard. A manual language choice is never filtered by the
  automatic gate and keeps the legacy readability threshold, so a student can
  still inspect uncertain manual OCR; manual mixed unmarked Arabic remains in
  review.
- **Noise gate is conservative.** In automatic mode, the chosen reading must
  contain at least one word of three or more letters and at least 40% of
  whitespace-separated tokens must contain two or more letters. Otherwise the
  page is treated as empty and uses the existing manual-transcription path.
  Separately, in auto mode `hasReadableText` requires overall confidence >=80
  or a word confidence >=60 below 80; manual choices keep the legacy >=60 /
  word >=50 thresholds and bypass both auto filters, while manual mixed choices
  over unmarked Arabic stay in review. These are heuristics against
  glyph/punctuation garbage; they never invent or replace values.
- **Audit evidence copy.** `audit/mission42/` is included unchanged as review
  evidence from the Claude branch. Its local counts and claims refer to that
  branch; validated outcomes for this candidate are in
  `FINAL-REGRESSION-RESULTS.md` and `docs/mission42/`.
- **Translation rows.** The consolidated registry has **382 pending rows**
  (371 before Mission 42 plus 11 new OCR-language rows in `src/documents.js`:
  `ocrLanguageAuto`, `ocrLanguageMixed`, `languageNameEnglish`,
  `languageNameDari`, `languageNamePashto`, `languageDetected`,
  `languageDetectedUncertain`, `languageUncertainNote`,
  `languageOverrideLegend`, `languageOverrideAction`,
  `languageOverridePlaceholder`). Mission 31 workbooks, reconciliation
  manifest, reviewer list and pinned count tests were regenerated/updated.
  Status is `PENDING`; 0 rows are approved and no automated pass approves one.

## Preserved guardrails checked

- M42-06 only changes owner export shape; family export still excludes
  `profileHistory`.
- Public enrollment OFF, per-address rate limiting OFF and eligibility unknown
  semantics are untouched.
- Server-authoritative evaluation clock, account isolation and erasure
  protections are untouched.
- EN stays LTR; FA/PS stay RTL; دانشگاه and پوهنتون terminology audit passes.
- No external AI service or network call was added; OCR stays local from
  self-hosted assets.
- Admin Studio and Research Studio were not modified.
