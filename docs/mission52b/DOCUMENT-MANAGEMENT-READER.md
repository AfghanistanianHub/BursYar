# Mission 52B — DOC-01 Document Management and DOC-02 Document Reader

> **Final reconciliation note (2026-12-28):** These are implementation notes from the concurrently merged remote workstream (commits `1c4842b..fd4ea6b`, merged in `be9e14d`). The DOC-01/DOC-02 recovery package was not available; the final reconciliation packet keeps DOC-01 and DOC-02 `INCOMPLETE` for report-level/recovery reconciliation (see `DOCUMENT-WORKSPACE-STATUS.md`). Local `FIXED` labels in this file are implementation-level observations only, not report-level closure.

**Date:** 2026-12-28  
**Branch:** `work/mission52b-final-visual-remediation`  
**Scope:** `engine/documents.js`, `src/documents.js`, `src/mission52b-documents.css`, `src/main.js`, tests, verification, CI wiring and localization registry.  
**Status (earlier remote workstream candidate `dd9b40b22e46120bee1fe99176c448979dd550e4`):** Implemented and verified locally by that workstream; hosted/staging and manual screen-reader/device checks remained pending. It is not the final candidate: the final implementation is `b7d76eb2ad751a43fe2411d5ddfd41d6d55b343a` on top of merge `be9e14d`, and DOC-01/DOC-02 remain `INCOMPLETE` for recovery-package reconciliation.

## Original defects inspected and reproduced before the change

1. **Deletion removed supported facts.** The engine delete path removed all document-derived facts and did not distinguish independent evidence, other-document evidence or a previous manual declaration. The old `tests/document-reader-history.test.js` expectation accepted removal of the student's manual `bachelor` declaration when a supporting document was deleted.
2. **Stale uploads could recreate a deleted document.** A lost upload response retried with the same `requestId` after deletion could insert the document again; no tombstone existed.
3. **Library actions were not structured or accessible.** Documents appeared only through the legacy select/Open/Refresh controls. There were no per-document Open, Review and Delete actions and no accessible deletion dialog that named the document.
4. **Reader navigation and provenance were incomplete.** The reader lacked reliable previous/next page navigation, page numbering, original-page preview beside editable extracted text, full-screen review, page-specific manual transcription for empty/unreadable pages, and complete page status/language/warning flags in the upload provenance.
5. **Stale list synchronization could re-add deleted cards.** A library response in flight during deletion could restore the card until the next refresh.

## DOC-01 implementation

### Server storage and authorization (`engine/documents.js`)

- Ownership remains enforced by the existing authenticated engine API before any read, review, map, list or delete operation. The new recovery suite verifies that another owner cannot read, list or delete a document and that delete is idempotent for the owner.
- Added a `document_tombstones` table capped at `MAX_DOCUMENT_TOMBSTONES = 50` for deletion metadata, plus a separate `document_request_tombstones` table that keeps up to `MAX_DOCUMENT_REQUEST_TOMBSTONES = 5000` deleted upload request keys. Pruning an old metadata tombstone therefore does not make its upload key usable again. A stale retry that reuses any retained `requestId` is refused with HTTP 409 instead of recreating the document.
- Snapshot/restore includes validated metadata tombstones and request-key tombstones. `eraseOwner` removes owner data but preserves upload request-key tombstones needed to block stale retries.
- Delete removes document-derived facts only when no other valid evidence supports them. Resolution order:
  1. an explicit previous-fact chain for the deleted document's contribution restores the earlier manual declaration (for example manual `bachelor` restored as `user_declared`, and GPA removed when no earlier declaration existed);
  2. otherwise remaining valid document evidence for another document supplies the value;
  3. independent, issued-elsewhere or student-owned facts are preserved.
- Remaining `previousFact` chains are repaired after deletion. A `duplicateOf` pointer is cleared when its target is deleted. Delete returns `{deleted: true, removedFields, restoredFields}` for the client and audit trail.
- Upload validates `ocrLanguage`. Review and mapping persist page provenance and fact mapping metadata (`reviewFacts`, `mappedFacts`, `previousFact`/`value`) needed for later restoration.
- `list()` returns structured metadata: `title`, `pageCount` (`1` for text/image), `selectedPages`, `unreadablePages`, `ocrLanguage` and stored provenance/status fields.
- `normalizePageProvenance` accepts bounded `confidence`, `status`, `warnings`, `language`, `unreadable` and manual markers. The serialized provenance ceiling is `MAX_PAGE_PROVENANCE_BYTES = 32768`, which holds a full 50-page document with per-page confidence, status, language and warning lists.

### Library UI and deletion dialog (`src/documents.js`, `src/mission52b-documents.css`)

- The library renders structured cards for each document with visible **Open**, **Review** and **Delete** actions. Legacy chooser/Open/Refresh controls remain for compatibility and existing regression suites.
- **Delete** opens a modal `<dialog role="alertdialog" aria-modal="true">` that identifies the document by title, ID and date. It traps focus, supports Escape and Cancel, and confirms deletion only through the explicit destructive action. After a confirmed delete, focus moves to the next remaining card or the remaining library control; it does not fall to the page body.
- After deletion, the client immediately removes the card and records the ID in `deletedDocumentIds`. Incoming library responses containing a locally deleted ID are filtered so stale synchronization cannot re-add the card. The tombstone remains the server-side authority.
- `src/main.js` now dispatches `bursyar:identity` on sign-in after sign-out as well as other account changes, so the document workspace remounts and reloads the signed-in library after authentication returns.

## DOC-02 implementation

- **Page navigation and numbering:** previous/next controls, a page selector and visible "Page X of Y" numbering; page changes preserve the editable text buffer. Supported inputs are text, supported images and PDFs from 1 to 50 pages.
- **Original preview beside editable text:** during extraction review, the editable textarea sits beside the original page preview. The saved reader shows a retained original-page preview column (`.document-reader-original`) while that preview is still in the browser's in-memory `retainedPreview`; original page images are never sent to the server or persisted. After reload or sign-in, the reader shows the extracted page text with an explicit note that the original preview was not saved.
- **Enlargement, zoom and full-screen:** existing zoom in/out/reset controls remain; review can enter a native Fullscreen API view with a class-based fallback and keyboard-accessible toggle.
- **OCR language and provenance:** upload sends the selected `ocrLanguage` at top level and page-enriched provenance from `buildUploadProvenance()` (language, confidence, status, warnings, unreadable and manual markers). Existing OCR detection/override semantics are preserved.
- **Unreadable, uncertain and conflicting information:** page status, warnings and conflicts are shown per page; unreadable pages are flagged in the library and reader. Conflicts remain review flags; no automatic approval or fact overwrite is performed.
- **Manual transcription and page reprocessing:** an explicit per-page manual transcription dialog writes a manual status/warning and is kept outside the original preview so exactly one extracted-text textarea remains. Before saving, it works in the extraction preview; after saving an unreviewed document, the reopened reader also has a "Type this page myself" action that saves one page through `POST /api/documents/:id/page` (owner-scoped, optimistic page offsets, regenerated pending claims with changed lines marked as the student's own statement). Reviewed or mapped documents stay read-only because their accepted facts cite the stored text. Page-specific reprocessing requires the original file and works in the extraction preview; the original file is not persisted, so reprocessing after reload is not available.
- **Unsaved work during interruption:** the Mission 52B loss-prevention guards (`M52-04`) stay in place for selected files, running extraction, active review and manual edits; failed runtime loads and stale deployments cannot discard unsaved work without explicit confirmation.
- **Localization:** EN/FA/PS copy was added for the library, dialog, reader, full-screen, manual transcription and warnings. The translation registry now contains **553 pending rows** (175 changed/new strings found against pinned baseline `ede8a74`; 37 rows added by DOC-01/DOC-02). No translation was approved; human review remains pending.

## Verification observed

Environment note: local Chromium requires the workspace font setup (`/tmp/fonts/fonts-all.conf` including DejaVu, FreeSans and Liberation). The standalone real-OCR suite's Pashto glyph check failed with only DejaVu fonts and passed unchanged when FreeSans was available; product code and OCR models were not changed.

| Check | Command | Observed result |
|---|---|---|
| New recovery unit suite | `node --test tests/mission52b-documents-recovery.test.js` | 10 tests, 10 pass, 0 fail |
| Mission 52B unit suites | `npm run test:mission52b` | 53 tests, 53 pass, 0 fail |
| Full Node tests | `npm test` | 1564 tests: 1559 pass, 0 fail, 5 skipped |
| Evaluation | `npm run test:evaluation` | 60 checks passed (`passed: true`) |
| Security request tests | `node --test verification/document-request-security.test.js` | 10 tests, 10 pass |
| Auth emulator | `npm run test:auth-emulator` | 43 checks, `passed: true` |
| Mission 52B auth browser | `npm run test:mission52b-auth` | 4 scenarios, 130 checks, 0 failed (Chromium) |
| Firebase emulator suite | `npm run test:emulator` | 58 checks, `passed: true` |
| Mission 24 student journey | `npm run test:mission24-journey` | passed; includes upload/save, refresh, sign-out/backend restart/sign-in preservation, delete, isolation and axe |
| DOC recovery browser | `npm run test:mission52b-doc-recovery` | 69 checks passed (EN/FA/PS; includes saved-page manual edit and post-delete focus) |
| Document loss browser | `npm run test:mission52b-documents` | 56 checks, 0 fail |
| OCR language browser | `npm run test:mission42-browser` | passed: auto-language EN/FA/PS/mixed, manual model, low-memory phone, 320px RTL/LTR accessibility |
| Real OCR integration | `npm run test:ocr` | OCR REAL-INTEGRATION PASSED (66 PASS rows, 0 fail with complete local fonts) |
| Mission 50 CSP | `npm run test:mission50-csp` | 0 CSP violations after production build |
| Production build | `npm run build` | exit 0 |
| Localization registry/audit | `npm run test:mission52b-localization` | exit 0; 553 pending rows; 175 changed/new; 37 added; 0 placeholder drift; 0 Pashto Latin digits |
| Existing document browser suites | `document-library-browser.mjs`, `document-review-browser.mjs`, `mission38`, `mission41` | passed, including EN/FA/PS and axe checks after dialog updates |

The new `verification/mission52b-doc-recovery-browser.mjs` uses real Vite, real engine API and SQLite with mocked authentication/extraction. It covers:

- structured cards and visible Open/Review/Delete actions;
- dialog cancel, Escape, confirm, focus handling and document identity;
- ownership, deletion idempotence, multi-document evidence fallback and manual-declaration restoration;
- stale list response filtering and a lost-response retry refused with HTTP 409;
- 1-page, 19-page and 50-page PDF metadata/page handling; image OCR; page navigation/numbering; original preview; zoom/fullscreen; page-specific reprocessing and manual transcription; saved-page manual edit persisted across reload; post-delete focus movement;
- refresh, sign-out and sign-in persistence;
- EN/LTR, FA/RTL and PS/RTL direction, mixed-language provenance, layout and no horizontal overflow;
- screenshots written to `verification/artifacts/mission52b-doc-recovery/` (generated artifacts; automated checks passed, manual visual review of every screenshot was not performed here).

CI wiring: `.github/workflows/web-checks.yml` now runs `npm run test:mission52b-doc-recovery` in the `mission52b` job and uploads `verification/artifacts/mission52b-doc-recovery`.

## Files changed

- Server: `engine/documents.js`, `engine/http.js`, `engine/remote-documents.js`
- Client/CSS: `src/documents.js`, `src/mission52b-documents.css`, `src/main.js`
- Tests: new `tests/mission52b-documents-recovery.test.js`; updated `tests/document-reader-history.test.js` and localization registry count tests (`mission32`, `mission34`, `mission41`, `mission42`)
- Browser suites: new `verification/mission52b-doc-recovery-browser.mjs`; updated delete-dialog helpers in `verification/document-library-browser.mjs`, `verification/document-review-browser.mjs`, `verification/mission24-student-journey.mjs`, `verification/workspace-visual.mjs`
- Registry/CI: `package.json`, `.github/workflows/web-checks.yml`, `docs/TRANSLATION-REVIEW.json`, `docs/mission31/*`

## Limitations and handoff

- The DOC recovery browser suite uses mocked authentication and mocked extraction/OCR; it exercises the real engine API and SQLite. Real OCR is exercised by `test:ocr` and `test:mission42-browser`; auth emulator behavior by `test:auth-emulator`, `test:mission52b-auth` and `test:mission24-journey`.
- Original previews are not persisted: they exist only in the current browser session's memory. Saved-page manual transcription is available only before review or mapping; reviewed/mapped pages stay read-only to keep accepted facts consistent with the stored text. Page-specific reprocessing is limited to the extraction preview where the original file is present, and is not available after reload.
- Legacy chooser/Open/Refresh controls remain alongside the structured cards for compatibility with existing regression suites; they are intentionally duplicated, not dead code.
- Request-key tombstones retain up to 5000 deleted upload keys per owner (separate from the 50 metadata tombstones). Snapshot size and privacy trade-offs are documented; a stale retry within that retained set is refused with HTTP 409.
- Hosted Firebase authentication, live staging, Firefox, physical devices and manual screen-reader testing were not run.
- Automated RTL/layout/overflow and axe checks are not manual visual or assistive-technology verification; screenshots were generated but not individually viewed by the agent.
- All 553 translation rows remain pending fluent human review.
- No merge, staging deploy, public release, infrastructure change or Admin Studio / Research Studio change was made.
- Independent review should inspect `engine/documents.js` deletion/restoration/tombstone paths, `src/documents.js` library/dialog/reader/provenance paths, `tests/mission52b-documents-recovery.test.js`, `verification/mission52b-doc-recovery-browser.mjs`, and CI wiring in `.github/workflows/web-checks.yml`.
