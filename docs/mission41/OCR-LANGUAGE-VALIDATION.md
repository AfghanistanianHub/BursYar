# OCR language validation

Date: 2026-12-26. Final code head:
`6cf3b896d28f678a2ced187de2e73723ecd1e6ab` (on top of merge
`9d598294020f3bf468ea9bb62d7f86984aaa8a67`, which merged the M42 audit fixes
and combined-model OCR-language implementation with automatic wordless-noise
gate `36f499d`/`17f5829`, readability guard `7327813`, 19/50-page test and
docs `189205a`, and refreshed evidence `754492d`; `6cf3b89` keeps manual
medium-confidence readings and flags manual mixed unmarked Arabic). OCR implementation source:
`5906c4290f383cfdc7425240a9a6c20ff75c4b44`; detailed companion report:
`docs/mission42/OCR-LANGUAGE-CLOSURE.md` and
`docs/mission42/ACCURACY-BENCHMARKS.md`.

## 1. Defect

The OCR selector defaulted from the interface language
(`language === 'fa' ? 'fas' : language === 'ps' ? 'pus' : 'eng'`). A Persian or
Pashto user uploading an English certificate therefore ran the Dari or Pashto
model and could get unusable text. There was also no language detection label
or manual override when the automatic language result was doubtful. Interface
language must not choose the document's recognition language.

## 2. Implemented behaviour

- **Pure language module.** `src/ocr-language.js` exports
  `OCR_LANGUAGES = ['eng','fas','pus']` and `DEFAULT_OCR_LANGUAGE = 'auto'`.
  `parseOcrLanguage` accepts `auto`, `eng`, `fas`, `pus`, `mixed` (alias for
  all three) and any `+` combination in any order, rejects unknown or duplicate
  values with `unsupportedOcrLanguage`, and maps `auto`/`mixed` to the pinned
  combined local worker string `eng+fas+pus`.
- **UI default independent of interface.** `src/documents.js` selects
  `DEFAULT_OCR_LANGUAGE` (`auto`) on mount in EN, FA and PS. It offers auto,
  mixed, English, Dari and Pashto options in the interface language and removes
  the old interface-to-model mapping. The 11 new copy rows are registered in
  `docs/TRANSLATION-REVIEW.json` as `PENDING`; no human approval is claimed.
- **Extraction default and worker bounds.** `extractDocumentText` defaults to
  `DEFAULT_OCR_LANGUAGE` (`auto`); existing callers can still pass `eng`,
  `fas`, `pus` or `mixed`. One worker is cached for the extraction, the
  combined worker is loaded only for `auto`/`mixed`, and workers are terminated
  after use. Each page still uses the existing bounded wall-clock budget,
  orientation probes, PSM retries and low-memory path.
- **Conservative local detection.** `detectOcrLanguage` counts Latin and
  Arabic-script letters and matches Dari/Pashto marker characters and word
  lists (with yeh/kaf normalization and ZWNJ/diacritic removal for matching).
  It reports detected languages (`eng`, `fas`, `pus`, combinations such as
  `eng+fas`, or `unknown`) and marks uncertainty for:
  - `no_text`;
  - `ambiguous_language` (auto Arabic text without language markers);
  - `script_mismatch` (manual choice contradicts the recognised script);
  - `low_confidence` (page confidence below 70);
  - `short_text` (auto text with fewer than 8 letters).
- **Uncertainty stays in review.** An uncertain result adds warning
  `language_uncertain`; `reviewPageStatus` returns `review`. The review pane
  shows the localized detected language (or localized uncertain label). When
  uncertain it shows a localized note, a document-language select and a
  reprocess button (`data-action="reprocess-language"`). Overriding calls
  `reprocessSelectedPage` for the selected page only; the existing
  `replacePageText` edit protection still refuses to overwrite student edits,
  focus returns to the override control where possible, and changing the file,
  OCR selector or page selection clears the override state. Manual override
  never marks a page or document verified.
- **Manual selection preserved.** A manual `eng`, `fas`, `pus` or `mixed`
  choice uses that model selection directly. A manual mismatch is flagged, not
  silently replaced. Manual choices are not subject to the automatic
  wordless-noise gate and keep the legacy medium-confidence readability
  threshold, so a student can still inspect and correct a doubtful manual
  reading. Manual `mixed`/`fas+pus` over unmarked Arabic stays
  `ambiguous_language` in review; a manual single language remains the
  explicit override.
- **Automatic wordless-noise gate (`17f5829`, merged in `9d59829`).** Noise can
  make the combined automatic model emit isolated glyphs, punctuation and
  digits with an ordinary confidence. In `auto` mode the chosen reading must
  contain at least one word of three or more letters and at least 40% of
  whitespace-separated tokens must contain two or more letters. Otherwise the
  page is treated as empty, so faint/unreadable scans keep the existing
  manual-transcription path instead of showing invented garbage. Manual
  language choices bypass this gate. In `hasReadableText`, auto-mode
  medium-confidence readings (below 80 overall) also need a word with
  confidence >=60, so stray glyphs do not become OCR text before the gate
  runs; manual choices keep the legacy >=60 overall / word >=50 thresholds.
- **No external service.** All OCR runs locally from self-hosted `public/ocr`
  assets (`4.0.0_best_int` models); no document or preview is sent to an AI
  service. Previews and `languageDetection` are never uploaded, and OCR
  documents remain `authenticity: 'not_verified'` with pending claims that need
  an explicit student decision. Numeric grades, GPA values and identifiers are
  preserved exactly; identifiers stay source text and are not guessed as
  profile fields.

## 3. Regression fixtures and coverage

All fixtures are synthetic and local.

| Required coverage | Fixture / test | What it proves |
| --- | --- | --- |
| English certificate with EN, FA and PS interfaces | `verification/mission42-ocr-language-browser.mjs` (`npm run test:mission42-browser`): 3 interfaces × 5 documents (English transcript, English certificate, Dari, Pashto, mixed English+Dari); `tests/mission42-ocr-language.test.js` | Real local OCR reads the English certificate under EN/FA/PS interfaces with `auto` default, correct localized detection labels and RTL/LTR layout; unit test checks interface independence. |
| English scanned and selectable-text PDFs | `verification/document-ocr-integration.mjs` (text PDF and scanned PDF OCR), `verification/mission25-pdf-regressions-browser.mjs` (mixed text+scan PDF, low-quality scan, illegible scan, 50 pages), `verification/local-pdf-browser.mjs` (6/10/20/50 pages, page selection, >48 KB page retention), `tests/mission42-ocr-language.test.js` 19/50-page scan test | Selectable English text stays on the PDF text path; scanned pages use local OCR with provenance. |
| Mixed-language documents | Browser matrix mixed English+Dari fixture; benchmark mixed fixtures; unit detection test (`eng+fas`); `tests/mission42-ocr-language.test.js` | Combined local worker keeps English and Dari/Pashto scripts; detection reports `eng+fas`/mixed and marks uncertainty when ambiguous. |
| Persian and Pashto academic documents | Browser matrix Dari and Pashto fixtures; benchmark; unit detection tests (`fas`, `pus`, marker words/chars) | Correct `fas`/`pus` detection and field recall; uncertain Arabic without markers stays in review with override. |
| Low-confidence and unreadable scans | `tests/mission42-ocr-language.test.js` uncertainty reasons and wordless-noise test; Mission 25 faint/illegible scan checks; Mission 39 unreadable/manual fallback; Mission 40 browser; Mission 42 browser uncertain short-scan override | Low confidence stays in review, never verified; faint/wordless noise becomes empty/manual transcription; short uncertain auto scan offers localized override and reprocess. |
| Numeric grades, GPAs, student identifiers | Unit English transcript (`GPA: 3.48 / 4.00`, award date), benchmark synthetic fields, browser save checks | Exact digits preserved; identifiers remain text; no invented claims or guessed IDs. |
| Original-page provenance after editing | `tests/mission42-defects.test.js` M42-01/M42-04; Mission 40 browser edited scanned-PDF declaration check; Mission 39 edited-photo check; Mission 41 closure browser retained previews | Source page survives edits; edited value is a user declaration; picture-read uncertainty and original-page access stay intact. |
| 19-page and 50-page processing | `tests/mission42-ocr-language.test.js` 19/50-page scan test + 51-page cap; Mission 24/25 and local PDF 50-page tests; Mission 25 reload/reopen | All pages kept with exact provenance, one bounded combined worker for automatic long scans, cap enforced. |
| Partial processing, cancellation, retry, reopen | `tests/mission24-document-pipeline.test.js`; `tests/mission39-scan-fixes.test.js` interrupted long scan; `tests/mission40-scan-reliability.test.js` cancel/keepOnCancel; Mission 25 save/reload/reopen; Mission 40 browser partial/cancel checks | Finished pages kept, reason and unread pages named, SQLite reopen preserves state, retry is idempotent, cancel keeps pages only when requested. |
| Manual selection preserved | `tests/mission42-ocr-language.test.js` manual `fas` test; Mission 42 browser manual `eng` loads only `eng`; `verification/document-ocr-integration.mjs` manual `fas`/`pus`/`eng` | Manual choice bypasses interface/detection and uses only the chosen model selection. |

## 4. Validation results

- `node --test tests/mission42-ocr-language.test.js`: 11/11 pass, including
  manual medium-confidence numeric review, manual mixed unmarked-Arabic
  ambiguity, automatic wordless noise, medium-confidence stray-marks/manual
  fallback and the 19-page/50-page scan case.
- `node --test tests/mission42-defects.test.js`: 15/15 pass.
- `node --test tests/mission42-localization.test.js`: 5/5 pass.
- Full `npm test` on final code head `6cf3b89`: **1,437 tests, 1,432 passed,
  5 skipped, 0 failed** (recorded in `FINAL-REGRESSION-RESULTS.md`).
- `npm run localization:audit`: 382 pending rows, 95 verified against source,
  0 unregistered findings, 0 placeholder drift, 0 pashto Latin digits, 0
  approvals.
- Benchmark on final code head `6cf3b89`
  (`verification/mission42-ocr-language-benchmark.mjs`, evidence
  `docs/mission42/evidence/ocr-language-benchmark.json`, `generatedAt
  2026-12-26T06:18:35.484Z`): before 38/75 fields (50.7%), 6/15 correct
  detections, 6/15 failed runs, mean confidence 79.56; after `auto` 75/75
  fields (100.0%), 15/15 correct detections, 0 failed, mean confidence 91.80;
  English under Dari/Pashto moved 0% to 100%; mean duration 3,137 ms before /
  1,322 ms after. Synthetic fixtures only; not a claim about real certificates.
- Real browser suites ran locally with Playwright Chromium 159 and local
  library/font paths on final code: Mission 25 PDF (including the faint-scan
  manual fallback), Mission 38, 39, 40, 41, 42 and local-PDF suites all passed. WebKit, emulator and physical-device checks remain GitHub
  Actions/physical-device evidence (`FINAL-REGRESSION-RESULTS.md`).

## 5. Limits and review notes

- `auto`/`mixed` loads the three compact first-party models together
  (`public/ocr/lang/{eng,fas,pus}` assets, about 17.7 MiB, cached in
  IndexedDB under the versioned model name); manual choices load only the
  selected model(s). Long scans still use one combined worker and the existing
  per-page / wall-clock caps.
- Language detection is a conservative heuristic on OCR text, not a guarantee;
  ambiguous, short, low-confidence or mismatched readings stay in review with
  an explicit override.
- The wordless-noise gate is a heuristic: an unusual genuine page whose text is
  mostly numbers/symbols could be cleared to manual transcription. Manual
  language selection bypasses it so the student can inspect and reprocess.
- The 11 new Mission 42 OCR-language rows, including `ocrLanguageAuto`, remain
  pending fluent human review in Dari and Pashto; no human approval is
  claimed.
- M42-07 Pashto mobile layout shift is unrelated and remains open pending
  physical device measurement.
