# Mission 42 — OCR document-language closure

> **Superseded numbers (final remediation, 2026-12-26):** this page records the
> earlier OCR-language candidate. The final remediation candidate has **387**
> pending translation rows (382 plus 5 remediation rows, 0 approved); its pinned
> benchmark covers 6 synthetic documents including a transcript table (18 after
> runs, 87/87 fields, 18/18 detected, 0 failed, mean 90.5) plus 15 remediation
> cases. See [FINAL-INDEPENDENT-RECHECK-HANDOFF.md](FINAL-INDEPENDENT-RECHECK-HANDOFF.md),
> [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md) and
> [FINAL-OCR-REMEDIATION.md](FINAL-OCR-REMEDIATION.md). The earlier 75/75 figure
> below is historical and is not a universal accuracy claim.

Audited baseline: `4e03bf39876e2b00b8dbac585ce033dedb3f953a` (PR #203 branch
`work/mission41-final-closure`).

Implementation commit: `5906c4290f383cfdc7425240a9a6c20ff75c4b44`.
Reconciliation merge commits: `25b8c8f2401837c702e70a9730870d3c091034db`
(integrates the independent Mission 42 audit fixes M42-01 to M42-06 from
`5555377` without dropping this OCR language work) and
`dff3bbbaf7fbe9b3cfc1e4576ea7326499c471c4` (includes the PNG header/CRC guard
and uncached Pashto OCR race test commits `33e90e8` and `e0267b2`) and
`7327813a95fbe145c4e83c6dbca0314f38e84fb7` (medium-confidence stray-mark
readability guard), `17f5829112de69ce6219f046605201a2e556488d` (automatic
wordless-noise gate), `189205ad1f03fe3dda027fb6f0b571437f13c7cc` (19/50-page
scan test and Mission 41 handoff documents) and
`9d598294020f3bf468ea9bb62d7f86984aaa8a67` (merges both illegible-scan
guards) and `6cf3b896d28f678a2ced187de2e73723ecd1e6ab` (final code head; keeps
manual medium-confidence numeric/short OCR readable for student inspection and
flags unmarked Arabic under manual mixed/combined choice as ambiguous). The
final documentation head commit that adds this text is recorded on PR #203 with
its CI result.

This document closes the remaining OCR language-selection defect reported by
the independent Mission 42 audit: OCR document language was coupled to the
interface language, so English certificates and transcripts were not readable
under Dari or Pashto interfaces. No merge, deployment, public-beta enablement,
production infrastructure change, Admin Studio change or Research Studio
change was made.

## Defect closure

| Finding | Resolution | Executable evidence | Status |
| --- | --- | --- | --- |
| M42-OCR-01 — OCR language followed the interface language (`fa` → `fas`, `ps` → `pus`, `en` → `eng`). | New pure module `src/ocr-language.js` defines `OCR_LANGUAGES = ['eng','fas','pus']` and `DEFAULT_OCR_LANGUAGE = 'auto'`. `parseOcrLanguage` accepts `auto`, `eng`, `fas`, `pus`, `mixed` (alias for all three) and any `+` combination, rejects unknown or duplicate values with `unsupportedOcrLanguage`, and maps `auto`/`mixed` to the pinned combined worker string `eng+fas+pus`. `src/document-extraction.js` now defaults to `auto`; the worker receives the parsed selection. In `src/documents.js` the selector defaults to `auto` for every interface language (the old `language==='fa'...` mapping is removed) and offers auto, English, Dari, Pashto and mixed options in the interface language. | `tests/mission42-ocr-language.test.js` (`M42 OCR language values…`, `M42 extraction loads the combined models…`, `M42 the interface language no longer selects the OCR model`); `verification/mission42-ocr-language-browser.mjs` (every interface × document combination); `verification/mission42-ocr-language-benchmark.mjs` and `docs/mission42/evidence/ocr-language-benchmark.json`; `verification/document-ocr-integration.mjs` (auto mode requests all three first-party models). | Closed. |
| M42-OCR-02 — English certificates/transcripts failed under Dari and Pashto interfaces; mixed academic documents were not supported. | `auto` loads the three compact first-party models together (`public/ocr/lang/{eng,fas,pus}.traineddata.gz`) and recognises English, Dari, Pashto and mixed pages in one pass. The result reports detected document languages per OCR page (`eng`, `fas`, `pus`, combinations such as `eng+fas`, or `unknown`) without reading the interface language. | Real OCR browser matrix in `verification/mission42-ocr-language-browser.mjs`: 3 interface languages × 5 document fixtures (English transcript, English certificate, Dari, Pashto, mixed) = 15 combinations, all detected correctly. Earlier benchmark: 38/75 fields before vs 75/75 after; final pinned benchmark (6 synthetic documents including a transcript table): 44/87 before vs 87/87 after — see [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md); no universal accuracy claim. | Closed; synthetic fixtures only, users still review OCR output. |
| M42-OCR-03 — No intelligent detection or manual override when detection is uncertain. | `detectOcrLanguage` classifies scripts and language markers (`[ټډړږښګڼېۍڅځڂ]` and Pashto words vs Dari words, with Arabic/Persian yeh/kaf normalization and ZWNJ/diacritic removal for matching). Detection is uncertain (`uncertain: true`, warning `language_uncertain`) for `no_text`, `ambiguous_language` (auto Arabic without markers), `script_mismatch` (manual choice contradicts the text), `low_confidence` (<70 page confidence) and `short_text` (auto text with <8 letters). `reviewPageStatus` also treats `languageDetection.uncertain` as `review`. In the review pane `.document-review-language` shows the localized detected language (or localized uncertain label). When uncertain, `.document-language-override` (role `group`, `data-action="reprocess-language"`) shows a localized note, a language select (placeholder, English, Dari, Pashto, mixed) prefilled only when a single-suggestion override is meaningful, and a reprocess button. Overriding calls `reprocessSelectedPage({language, mode:'high'})` for the selected page only; the existing `replacePageText` edit protection still refuses to overwrite student edits, focus returns to the override button when possible, and changing the file/OCR selector/pages clears the override state. | `tests/mission42-ocr-language.test.js` (all uncertainty reasons, suggested override language, review status); `verification/mission42-ocr-language-browser.mjs` (real uncertain short English scan under the Dari interface: override controls appear, manual `eng` reprocess clears uncertainty and reads the text; mocked 320 px en/fa/ps override and edit-protection checks); `verification/mission39-scan-fixes-browser.mjs` and `verification/mission40-scan-recovery-browser.mjs` for preserved edit protection and recovery. | Closed. |
| M42-OCR-04 — Risk that uncertain OCR output or overrides could be treated as verified evidence. | An uncertain page carries warning `language_uncertain` and status `review`; manual override never marks a page verified and low-confidence/manual mismatch still stays in review. Every OCR-derived document remains `authenticity: 'not_verified'` with pending claims that need an explicit student decision. Legacy non-rich OCR results keep the exact historical result shape, and previews/detection are never uploaded. | `tests/mission42-ocr-language.test.js` (warning/status/override); browser save check: saved OCR record is `not_verified`, `reviewedAt` falsy, all tolerant claims `uncertain: true`, upload body has no `data:image`, `"preview"` or `languageDetection`; existing `verification/mission41-closure-browser.mjs`, `verification/mission40-scan-recovery-browser.mjs`. | Closed. |
| M42-OCR-05 — Preserve provenance, page selection, OCR accuracy, confidence, low-memory safeguards and RTL/LTR interfaces. | Existing PDF page selection, per-page provenance, confidence-aware retries, orientation probes, preprocessing, per-page reprocess and low-memory fallback are unchanged; language selection is carried alongside them. Model fetching stays self-hosted and lazy. The preview keeps Save/Discard as the first two buttons; the new language panel is placed after `.document-preview-actions` and uses RTL/LTR flow, 320 px wrapping and accessible labels. | Real browser suites re-run: `verification/mission38-document-intelligence-browser.mjs`, `verification/mission39-scan-fixes-browser.mjs`, `verification/mission40-scan-recovery-browser.mjs`, `verification/mission41-closure-browser.mjs`, `verification/mission42-ocr-language-browser.mjs`; `verification/document-ocr-integration.mjs`, `verification/local-pdf-browser.mjs`, `verification/document-preview-browser.mjs`; full `npm test` and `npm run build`. | Preserved. |
| M42-OCR-06 — Localized copy for the new controls must stay pending human review. | 11 new messages in `src/documents.js` are registered in `docs/TRANSLATION-REVIEW.json` with `status: "PENDING"` and `addedInMission42: true`: `ocrLanguageAuto`, `ocrLanguageMixed`, `languageNameEnglish`, `languageNameDari`, `languageNamePashto`, `languageDetected`, `languageDetectedUncertain`, `languageUncertainNote`, `languageOverrideLegend`, `languageOverrideAction`, `languageOverridePlaceholder`. Registry total is **387** pending rows (382 before remediation plus 5 remediation rows), **0 approved**. `scripts/mission31-localization-audit.mjs` verifies the new rows verbatim against source; generated Mission 31 worksheets/manifest were refreshed. New copy is listed in `docs/mission42/TRANSLATION-REVIEW.md`. | `tests/mission42-localization.test.js`, `tests/mission41-localization.test.js`, `tests/mission32-release-candidate.test.js`, `tests/mission34-copy.test.js`; `npm run localization:audit` exit 0 with 387 rows, 100 added rows verified, 0 placeholder drift, 0 Pashto Latin digits. | Pending fluent human review as before; not approved. |

## Reconciled independent audit fixes

The branch also contains the independent consolidated Mission 42 audit fixes
documented under `audit/mission42/` (historical audit baseline #198 tree; the
complete record and evidence are preserved there, including `FIXES.md` and
`STAGING-GO-NO-GO.md`):

- **M42-01** edited scanned-PDF claims keep `readFromImage`; a PDF with missing
  page data counts as image-derived unless the reader reports `readFromImage:
  false` (`engine/documents.js`, `src/documents.js`).
- **M42-02** JPEG trailing phone bytes after EOI are accepted by walking
  segments; cut-off photos remain invalid (`src/document-extraction.js`).
- **M42-03** oversized PDF pages are skipped while keeping finished pages; the
  48 KB text limit keeps whole pages that fit and reports `unfinishedReason`
  and named unread pages (`src/document-extraction.js`, `src/documents.js`,
  `verification/local-pdf-browser.mjs`, `verification/mission40-scan-recovery-browser.mjs`).
- **M42-04** values on student-edited lines are stored as `studentEdited` and
  shown as "Your declaration" (`user_declared`, `corrected_by_user`), while
  keeping uncertainty (`engine/documents.js`, `src/document-intelligence.js`,
  `src/documents.js`).
- **M42-05** damaged PNGs with failing chunk checksums are reported as invalid
  instead of a connection problem; sound but undecodable PNGs keep the
  low-memory path (`src/document-extraction.js`).
- **M42-06** owner downloads include `profileHistory`; family-member downloads
  do not (`engine/documents.js`, `engine/profile-staging.js`).
- **M42-07** remains open by design: the Pashto layout jump needs measurement
  on a real Android phone and iPhone before tuning; it is not changed here.

These fixes are covered by `tests/mission42-defects.test.js` (15 tests) and new
real-browser checks in `verification/mission40-scan-recovery-browser.mjs`. No
new translation row was needed for these historical audit fixes; the final
remediation candidate adds 5 pending rows, so the registry is 387 pending rows,
0 approved. The earlier OCR language benchmark was re-run at code head
`6cf3b89`; the final remediation benchmark and 15 extra cases are recorded in
[ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md).

## Implementation summary

- `src/ocr-language.js` (new): `OCR_LANGUAGES`, `DEFAULT_OCR_LANGUAGE`,
  `parseOcrLanguage`, `detectOcrLanguage`, `suggestedOcrLanguage`; manual
  `mixed`/`fas+pus` with unmarked Arabic stays `ambiguous_language` in review,
  while a manual single language remains the explicit override.
- `src/document-extraction.js`: default `ocrLanguage` is `auto`; worker
  creation parses the selection; Pashto sparse retry runs when the selection
  includes `pus`; rich outcomes compute `languageDetection` and add
  `language_uncertain` when text is present and detection is uncertain; PDF and
  image review entries include `languageDetection` only for rich OCR; legacy
  non-rich result objects are unchanged;   automatic readings need a 3+ letter word and at least 40% word-like tokens,
  or evidence-based academic table structure, otherwise they become empty for
  manual transcription (manual choices are not filtered).
- `src/documents.js`: selector options/default, detection label and localized
  uncertain note, override group and per-page reprocess with chosen language,
  edit-protection reuse, state cleanup on clearPreview/startTyping, detection
  carried into a reprocessed page.
- `src/document-intelligence.js`: `reviewPageStatus` accepts optional
  `languageDetection` and returns `review` when `uncertain`; `hasReadableText`
  requires overall confidence >=80 or a word with confidence >=60 in auto mode
  (manual choices keep the legacy >=60 / word >=50 thresholds), so the combined
  auto model's medium-confidence stray marks on a faded illegible scan still
  produce empty text and the manual fallback while manual readings stay
  inspectable (guarded by the `mission25-pdf` regression and Mission 42 unit
  tests).
- `src/style.css`: `.document-language`, `.document-review-language`,
  `.document-review-language-uncertain`, `.document-review-language-note`,
  `.document-language-override` and title/select/button wrapping styles.
- `scripts/mission31-localization-audit.mjs`: includes `addedInMission42` in
  verified rows and the summary; `docs/mission31/*` regenerated.
- `package.json` and `.github/workflows/web-checks.yml`: add
  `test:mission42-browser` to the browser job.
- `verification/document-ocr-integration.mjs`: the stale-race check clears the
  cached `pus.traineddata` entry and gates the first-party Pashto model fetch,
  so the race still exercises an in-progress fetch after auto mode cached the
  combined worker; the rest of the integration checks are unchanged.
- `src/document-extraction.js` reconciliation: JPEG segment walk for trailing
  bytes (M42-02), PNG chunk CRC validation (M42-05), per-page `imageDimensions`
  skip and whole-page 48 KB text-limit retention (M42-03).
- `src/documents.js` reconciliation: `editedLines`/`readFromImage` saved facts
  and "Your declaration" label (M42-04/M42-01), interrupted-reading reason text.
- `engine/documents.js`, `engine/profile-staging.js`, `src/document-intelligence.js`:
  `editedLineNumbers`, `studentEdited`, `readFromImage` PDF rule and owner
  `profileHistory` export (M42-01/M42-04/M42-06).
- Tests and verification scripts: `tests/mission42-ocr-language.test.js`,
  `tests/mission42-localization.test.js`, `tests/mission42-defects.test.js`,
  `verification/mission42-ocr-language-browser.mjs`,
  `verification/mission42-ocr-language-benchmark.mjs`, plus the updated
  Mission 40 browser and local PDF browser checks for M42-02/03/04/05.

See [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md),
[VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md),
[TRANSLATION-REVIEW.md](TRANSLATION-REVIEW.md) and
[REMAINING-RELEASE-GATES.md](REMAINING-RELEASE-GATES.md).
