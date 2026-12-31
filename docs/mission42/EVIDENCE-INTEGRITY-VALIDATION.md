# Mission 42 — Evidence-integrity validation

This document covers the non-table integrity fixes: C42-02 missing-page
feedback, C42-08 language contamination, uncertain evidence in eligibility,
and the JPEG pre-decode size guard. Synthetic evidence only; no OCR result is
treated as verified.

## 1. C42-02 — Missing-page feedback (P2)

**Reproduction.** Audit commit `f57562c6a11f2e9ef1222c1811ac49c55f241b4d`
found that when an automatic page was emptied inside a PDF there was no clear
message naming the page, reason or recovery path.

**Fix.**

- `src/document-extraction.js`: `recognizeBest` records a rejection code
  (`ocr_content_rejected` for the automatic content gate, `ocr_unreadable` for
  unreadable/noisy OCR), adds it to page warnings and returns it on the rich
  outcome. Single-image `extractDocumentText` errors carry
  `error.rejection`.
- `src/documents.js`: rejected single photos open an empty manual editor with
  `scanCopy.rejectedManual`. PDF review adds a `.document-review-missing` block
  listing each rejected page using localized warning copy with `{page}`
  replaced by the localized page number; page notes also replace `{page}` with
  the selected page number. Successful pages remain in text and provenance;
  page tabs, per-page language override and reprocess stay available.
- `src/scan-recovery-copy.js`: new EN/FA/PS warnings
  `warnings.ocr_content_rejected`, `warnings.ocr_unreadable` and
  `rejectedManual`; `src/analysis-workspace-copy.js` and
  `src/language-profile.js` add `uncertain_evidence_requires_confirmation`.
  All five strings are registered verbatim in `docs/TRANSLATION-REVIEW.json`
  with `status: "PENDING"` and `addedInMission42Remediation: true` (total 387
  pending rows, 0 approved) and listed in the Mission 40/42 review worksheets.

**Validation.**

- `tests/mission42-final-remediation.test.js`: PDF with pages good/table/noise
  keeps pages 1–2 and page 3 provenance with zero chars; rejection warning
  names page 3; single-photo error exposes `rejection`; localized EN/FA/PS
  copy has `{page}` placeholder and recovery verbs/actions.
- `verification/mission42-transcript-tables-browser.mjs`: real UI garbage-grid
  photo opens empty with `rejectedManual`, then saves student typing as
  `manual_transcription_from_image`; 3-page PDF with faint page 2 displays
  localized `Page 2` / `صفحهٔ ۲` warnings, preserves pages 1 & 3, shows 3 tabs,
  and per-page language override/reprocess preserves the other pages.
- Mission 25 PDF regressions (faint unreadable PDF manual fallback), Mission
  38–42 browser suites and full `npm test` pass.

## 2. C42-08 — Stray English words in Dari/Pashto auto-OCR (P3)

**Reproduction.** Audit found auto OCR inserted invented English words
(`pole`, `aly`) on Dari/Pashto pages; the Pashto page was still labelled clear,
while manual Pashto read the line correctly. No claim resulted.

**Fix.** `src/ocr-language.js` `detectOcrLanguage`:

- Scans raw OCR lines for lowercase Latin tokens of 2–4 letters that occur on
  a line also containing Arabic-script letters, when Arabic is present and
  Latin is a small minority (<25% of letters). E-mail addresses and URLs are
  stripped first as legitimate contact details and are not counted as language
  evidence. Tokens are recorded in `strayLatin` (up to 10).
- If Latin share is below 20%, minority `eng` is suppressed from reported
  `languages`; detection returns `uncertain: true`, reason
  `stray_latin_in_arabic_text` and warning `language_uncertain`.
- Applies in automatic mode and when a manual Arabic-only language is chosen.
  Legitimate separate English lines, balanced mixed English+Arabic documents,
  uppercase acronyms and longer English words are not flagged as stray. The
  OCR text is never deleted or silently rewritten to plausible academic words.

**Validation.**

- Unit tests use audited raw strings with stray `pole` (Dari) and `aly`
  (Pashto), confirming `languages: ['fas']`/`['pus']`, uncertain reason,
  `strayLatin`, suggested manual language, unchanged raw text; legitimate
  mixed English/Dari stays `clear` with `strayLatin: undefined`; and Arabic
  lines with `info@uni.edu`, `https://uni.edu/about` or `www.uni.edu` stay
  `clear` with `languages: ['fas']`.
- Real OCR fixture `stray-latin-dari` renders `pole` on a Dari line; OCR
  preserves `pole` with direction marks; detection returns `fas`, uncertain,
  reason `stray_latin_in_arabic_text`, `strayLatin: ['pole']`; benchmark
  remediation case records the same 3/3 fields with `eng` absent.
- Mixed EN/Dari/Pashto fixture keeps legitimate English and GPA; detection
  reports `eng+fas` (or the Arabic-script set) and never removes English.

## 3. Uncertain evidence and eligibility (audit M42-02, P2)

**Reproduction.** Audit evidence `evidence/consolidated/eligibility.txt`:
stored GPA `uncertain: true`, but assessment returned `summary: not_met` and
response did not mention uncertainty.

**Fix.**

- `engine/eligibility.js`: exports `uncertain_evidence_requires_confirmation`
  and the shared `uncertainFact` helper. `usableProfileFact` still returns
  facts, but `evaluateRequirement` and `testExpiryCheck` now return
  `{status: 'unknown', reason: 'uncertain_evidence_requires_confirmation'}`
  when a primary fact is marked `uncertain === true` (degree, credential
  type/completion, GPA, language tests, test expiry, boolean exclusions, work
  experience). `assessRequirement` sets `uncertain: true` on `usedFacts[]` when
  the primary fact is uncertain or a dependent credential/completion/test
  expiry fact caused the unknown.
- `engine/language-qualification.js`: trusted waiver/offer/instruction helpers
  reject uncertain facts; `languageCertificateState` returns unusable with the
  same reason; UBC/ETH/Oxford evaluators return `unknown` with the shared
  reason for uncertain certificate, waiver, graduate offer and
  English-instruction facts rather than granting, refusing or reporting a
  different missing-evidence reason.
- `engine/afghan-qualification.js`: uncertain credential type or completion is
  treated as unknown inside the interpretation, so it never yields
  `assessment: 'reported_award'`.
- Localized reason copy added in `src/analysis-workspace-copy.js` and
  `src/language-profile.js`; `src/assessment-plan.js` routes the reason to
  `needs_review`. No Phase C flags are enabled.

**Validation.** `tests/mission42-final-remediation.test.js`:

- Accepted OCR GPA 2.41 (`uncertain: true`) against minimum 3.0 returns
  `unknown`, reason `uncertain_evidence_requires_confirmation`,
  `usedFacts[0].uncertain === true`, and serialized assessment contains
  `uncertain`.
- Uncertain degree rule returns `unknown` with the same reason.
- Student-confirmed GPA (`updateProfile`) evaluates normally (`not_met`) with
  no uncertain flag.
- Uncertain IELTS language certificate cannot grant/refuse UBC policy:
  `languageCertificateState.usable === false`, UBC result `unknown` with the
  reason; uncertain UBC waiver, ETH instruction and Oxford offer also return
  the shared reason; dependent uncertain credential/completion/test-expiry
  facts set `usedFacts[0].uncertain`; uncertain Afghan credential/completion
  never yields `reported_award`.
- Full `npm test` (including existing eligibility and language-qualification
  tests) passes.

## 4. JPEG pre-decode dimension guard (audit M42-06, P3)

**Reproduction.** Audit evidence `evidence/consolidated/jpeg-header.txt`:
normal JPEG `12000x12000` reported dimensions; one stray byte before SOF
reported `null`, bypassing the early size guard.

**Fix.** `src/image-preprocess.js` `imageDimensionsFromHeader` and
`src/document-extraction.js` `jpegEnds` skip a bounded run of up to 16 stray
non-`0xFF` bytes between markers after SOI. Valid phone photos with trailing
metadata are still accepted; malformed/truncated files still fail
`invalidImage`; oversized dimensions still fail `imageDimensions` before
`createImageBitmap`.

**Validation.**

- `tests/mission42-final-remediation.test.js`:
  `imageDimensionsFromHeader` finds `12000x12000` and `4032x3024` with a stray
  byte before SOF; oversized stray-byte JPEG is refused with
  `imageDimensions` before `createImageBitmap` (decoder calls stay 0);
  truncated/malformed headers still `invalidImage`.
- Existing `tests/mission42-defects.test.js` keeps trailing-metadata phone
  photo acceptance and cut-off rejection.

## Translation and pending review status

Five new messages were added and registered:

| Source | Key | Flag |
| --- | --- | --- |
| `src/scan-recovery-copy.js` | `rejectedManual` | `addedInMission42Remediation` |
| `src/scan-recovery-copy.js` | `warnings.ocr_content_rejected` | `addedInMission42Remediation` |
| `src/scan-recovery-copy.js` | `warnings.ocr_unreadable` | `addedInMission42Remediation` |
| `src/analysis-workspace-copy.js` | `reasons.uncertain_evidence_requires_confirmation` | `addedInMission42Remediation` |
| `src/language-profile.js` | `reason.uncertain_evidence_requires_confirmation` | `addedInMission42Remediation` |

`docs/TRANSLATION-REVIEW.json` now has 387 pending rows, 0 approved, reviewers
empty; the 382 original rows are unchanged. `npm run localization:audit`
refreshed the Mission 31 reconciliation/worksheets and verified all registered
remediation rows verbatim with no placeholder drift and no Pashto Latin digits.
All remain unreviewed by a fluent human.
