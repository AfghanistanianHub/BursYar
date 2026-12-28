# Mission 52B — Document Workspace Status (DOC-01 / DOC-02)

**Date:** 2026-12-28  
**Branch:** `work/mission52b-final-visual-remediation`  
**Final implementation SHA:** `to be recorded in the docs-only handoff commit after CI`  
**Status:** **DOC-01 INCOMPLETE — DOC-02 INCOMPLETE**

## Recovery package limitation

The DOC-01/DOC-02 recovery package was not available in the repository or workspace. The original audit reports and their document-workspace acceptance criteria/repro evidence were not reviewed. This file records **observed source behavior and local test results only**. It does not recreate recovery evidence, does not claim report-level closure and does not mark DOC-01/DOC-02 complete.

## What the document workspace does today (observed in source)

| Area | Observed implementation | Source / test evidence |
|---|---|---|
| Upload and local extraction | Browser-side extraction for UTF-8 TXT, PDF (1–50 pages), PNG/JPEG; explicit consent required; size limits (TXT 12 KB, PDF/images 20 MB, extracted text 48 KB); page selection for PDFs; local OCR for scans; manual transcription fallback recorded as manual, not OCR or issuer verification. | `src/documents.js`, `src/document-extraction.js`, `tests/mission52b-documents.test.js`, `tests/mission38-document-intelligence.test.js` |
| Review before save | Side-by-side original-page preview and editable extracted text; OCR confidence/uncertainty warnings; per-page review; accept/correct/reject decisions; conflicting values apply no claims; page provenance saved when text length is unchanged and cleared after edits. | Review UI in `src/documents.js`; unit and document-loss browser checks |
| Saved document reader | Source excerpt and review history (accepted/corrected/rejected claims and replaced fact); explicit reassess action dispatches `bursyar:reassess`; reader shows missing/uncertain notes. | `src/documents.js` reader rendering |
| Enlargement / zoom | Localized zoom in/out/reset controls with live zoom value, keyboard-accessible buttons, contained scrolling in the enlargement dialog, focus trap and Escape close. | M52-21 checks in `tests/mission52b-documents.test.js`; document-loss browser suite |
| Signed-out state | Upload/review controls are replaced by one sign-in action and privacy note; private document API requires an enrolled, verified owner session. | `src/documents.js`, `tests/mission52b-documents.test.js`, `tests/mission34-enrollment.test.js` |
| Slow / interrupted network | Deployment stamp probe separated from network failure; work-risk guards block automatic reload; bounded runtime retry URLs; partial extraction preserves completed pages; retry keeps edits and does not duplicate text; refresh requires explicit modal confirmation. | `src/stale-build.js`, `src/runtime-loaders.js`, `src/documents.js`, `tests/stale-build-reload.test.js`, `tests/mission52b-documents.test.js` |
| Persistence and ownership | Server-side SQLite `DocumentStore`; profiles keep `sourceDocumentId`; every read/write/delete uses the session owner; another account receives 404 for get/delete and sees no documents in export; erasing one account does not delete another account's document. | `engine/documents.js`, `engine/http.js`, `tests/documents.test.js`, `tests/mission34-enrollment.test.js` |
| Deletion | Two-step confirmation button (8 s reset) calls `DELETE /api/documents/:id`. Server removes profile facts whose `sourceDocumentId` equals the deleted document, deletes the document row for `owner + id`, deletes **all** `profile_history` rows for that owner, nulls `previousFact` references to the deleted document in the owner's other documents, and writes the updated profile. | `src/documents.js` delete handler; `engine/documents.js` `delete()`; `tests/documents.test.js` |

## Observed deletion and restoration semantics

- Deleting a document **removes** profile facts sourced from that document.
- Deleting a document **does not restore** a previous manual declaration that was replaced by a document claim. The stored `previousFact` value is displayed in history while the document exists, then the owner's `profile_history` rows are deleted and other documents' `previousFact` references to the deleted document are nulled.
- Because the DOC-01/DOC-02 criteria are unavailable, these observations are not scored against the missing acceptance criteria. They are listed so independent review can decide whether this behavior matches the intended workspace contract.

## Verification observed

| Check | Result |
|---|---|
| Full Node suite (`npm test`) | 1562 tests, 1557 pass, 0 fail, 5 skipped (includes `tests/documents.test.js`, `tests/document-mapping.test.js`, `tests/mission52b-documents.test.js`, `tests/stale-build-reload.test.js`, `tests/mission34-enrollment.test.js`) |
| Document-loss browser suite (`mission52b-document-loss-browser.mjs`) | 56/56 checks pass in Chromium, Firefox, and WebKit (desktop Linux), 0 fail each (see `verification/artifacts/mission52b-documents/*-document-loss-report.json`) |
| Final 3-browser matrix | 819/819 checks per browser in Chromium, Firefox, WebKit (24 language/width combinations per browser), including signed-out document route smoke when mounted and page error checks |
| Responsive and stability suites | Recorded in `VERIFICATION-RESULTS.md` |

Original recovery evidence for DOC-01/DOC-02 was not available and was not recreated.

## Limits and pending work

- **DOC-01 and DOC-02 remain INCOMPLETE** until the source recovery package is supplied and reconciled.
- Real scanned PDFs/images, real phone memory pressure, browser backgrounding and iOS/Android Safari behavior were not tested.
- OCR accuracy varies with scan quality; the UI warns and requires review. Pashto OCR glyph accuracy was only sampled in synthetic fixtures.
- No browser persistence of document contents is claimed; documents remain in page memory until saved to the private account API.
- Hosted private storage (Firebase-authenticated backend) was not exercised; browser evidence uses the local review engine and Auth emulator.

## Suggested independent checks for the missing package

1. Supplied DOC-01/DOC-02 criteria against the reader, page navigation, editing, zoom and deletion semantics above.
2. Whether deleting a document must restore the previous manual declaration or keep history without restoring; current code does neither restore nor retain the deleted document's history.
3. Owner isolation and erasure on hosted storage, including backup/restore behavior.
4. Real PDF/OCR samples in EN/FA/PS with low-quality scans and interrupted networks.
