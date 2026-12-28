# Mission 52B — Document Workspace Status (DOC-01 / DOC-02)

**Date:** 2026-12-28  
**Branch:** `work/mission52b-final-visual-remediation`  
**Merged DOC-01/DOC-02 implementation commits:** `1c4842b`, `53ecc12`, `fe4aa86`, `dd9b40b`, `1f74362`, `fd4ea6b` (merged without force-push via `be9e14d`)  
**Final implementation SHA:** `b7d76eb2ad751a43fe2411d5ddfd41d6d55b343a` (follow-ups `25b4bbd`, `b7d76eb` on merge `be9e14d`)  
**Status:** **DOC-01 INCOMPLETE — DOC-02 INCOMPLETE (recovery-package reconciliation)**

## Recovery package limitation

The DOC-01/DOC-02 recovery package (authoritative acceptance criteria, original audit/recovery evidence) was not available in this repository or workspace. It was not reviewed and no recovery evidence was fabricated. Therefore **DOC-01 and DOC-02 remain `INCOMPLETE` for report-level/recovery reconciliation**, regardless of the implementation and local checks observed below.

During final reconciliation, a concurrent remote workstream pushed DOC-01/DOC-02 implementation commits `1c4842b..fd4ea6b` to this branch at 08:32 UTC. That work was merged (merge commit `be9e14d`) without discarding either side. The remote implementation notes are retained in `DOCUMENT-MANAGEMENT-READER.md`; its local `FIXED` claims are implementation notes and do not replace the missing recovery package or independent acceptance.

## Observed implementation after merge

| Area | Observed implementation | Source / test evidence |
|---|---|---|
| Structured library and actions | Document cards expose visible **Open**, **Review** and **Delete** actions; legacy chooser/Open/Refresh controls remain for compatibility with existing regression suites. | `src/documents.js`, `src/mission52b-documents.css`; `verification/mission52b-doc-recovery-browser.mjs` (69 checks) |
| Accessible deletion dialog | Delete opens a modal `role="alertdialog"` naming the document (title, ID, date), with focus trap, Escape/Cancel, explicit confirm and post-delete focus movement to the next card or remaining library control. | `src/documents.js`, `src/mission52b-documents.css`; recovery browser checks |
| Ownership and authorization | Existing authenticated engine boundary enforces owner scope before read/list/review/map/delete. Another owner cannot read, list or delete a document; owner delete is idempotent. | `engine/documents.js`, `engine/http.js`; `tests/mission52b-documents-recovery.test.js`, `tests/mission34-enrollment.test.js` |
| Evidence-aware deletion and restoration | Delete removes document-derived facts only when no other valid evidence supports them. Resolution: (1) an explicit `previousFact` chain for the deleted document's contribution restores the earlier manual declaration (`user_declared`); (2) otherwise remaining document evidence from another document supplies the value; (3) independent/issued-elsewhere/student-owned facts are preserved. Remaining `previousFact` chains are repaired, `duplicateOf` is cleared when its target is deleted, and the engine returns `{deleted, removedFields, restoredFields}`. | `engine/documents.js` `delete()`; recovery unit suite (10 tests) and browser multi-document/manual-restore checks |
| Deletion tombstones and stale retries | `document_tombstones` keeps 50 deletion metadata rows per owner; a separate `document_request_tombstones` table keeps up to 5000 deleted upload request keys so pruning metadata cannot reopen an old key. A stale upload retry reusing a retained `requestId` returns HTTP 409 instead of recreating the document. Snapshot/restore includes validated tombstones; `eraseOwner` removes owner data but keeps request-key tombstones needed to block stale retries. Client filters locally deleted IDs from in-flight library responses. | `engine/documents.js`; `tests/mission52b-documents-recovery.test.js` (60-delete pruning check); recovery browser checks |
| Page navigation and reader | Previous/next controls, page selector and "Page X of Y" numbering; page changes keep the editable text buffer. Supported inputs: text, supported images and PDFs (1–50 pages). During extraction review the original page preview sits beside the editable textarea; the saved reader retains an original-preview column while the preview remains in browser memory (`retainedPreview`). Original page images are never sent to the server or persisted; after reload the reader shows text with an explicit preview-unavailable note. | `src/documents.js`, `src/mission52b-documents.css`; recovery browser checks (1/19/50-page PDFs, image OCR) |
| Enlargement, zoom and full-screen | Existing zoom in/out/reset controls remain; native Fullscreen API with class-based fallback and keyboard-accessible toggle; contained dialog scrolling and focus trap retained. | Recovery browser checks; M52-21 unit/browser checks |
| OCR language, provenance and flags | Upload sends top-level `ocrLanguage` and page-enriched provenance (language, confidence, status, warnings, unreadable and manual markers); engine normalizes page provenance with a 32768-byte ceiling for a full 50-page document with per-page confidence/status/language/warnings. Unreadable/uncertain/conflicting flags are shown per page; conflicts remain review flags and are not auto-approved or overwritten. | `src/documents.js`, `engine/documents.js`; recovery unit 50-page provenance check; recovery browser |
| Manual transcription and reprocessing | Per-page manual transcription dialog writes a manual status/warning and is kept outside the original preview so one extracted-text textarea remains. Works before saving; after saving an unreviewed, unmapped document, the reopened reader offers "Type this page myself" via owner-scoped `POST /api/documents/:id/page` with optimistic page offsets and regenerated pending claims marking changed lines as the student's own statement. Reviewed/mapped documents stay read-only. Page-specific reprocessing requires the original file in the extraction preview and is not available after reload. | `src/documents.js`, `engine/http.js`, `engine/documents.js`; recovery unit/browser checks |
| Persistence, identity and isolation | Documents and profiles persist per owner in SQLite; sign-out/sign-in remount reloads the signed-in library (`src/main.js` dispatches `bursyar:identity` on sign-in after sign-out). Another account gets 404 on get/delete and sees no documents in export; erasing one owner does not delete another owner's document. | `engine/documents.js`, `src/main.js`; `tests/documents.test.js`, `tests/mission34-enrollment.test.js`, recovery browser refresh/sign-out/sign-in checks |
| Slow / interrupted network | M52-04 guards remain in place for selected files, running extraction, active review and manual edits: no automatic reload without explicit modal confirmation; bounded runtime retries; interrupted page extraction preserves completed pages; retry keeps edits and does not duplicate text. | `src/stale-build.js`, `src/runtime-loaders.js`, `src/documents.js`; `tests/stale-build-reload.test.js`, `tests/mission52b-documents.test.js`; document-loss browser suite |
| Localization | DOC-01/DOC-02 added EN/FA/PS copy; registry now has 175 changed/new strings and **553 pending rows** (37 added by DOC-01/DOC-02, 0 refreshed); 267 verified registered rows; 0 placeholder drift; 0 Pashto Latin digits. All rows remain `PENDING_HUMAN_REVIEW`. | `docs/TRANSLATION-REVIEW.json`; localization audit |

## Verification observed after merge

| Check | Result |
|---|---|
| Full Node suite (`npm test`) | 1572 tests: 1567 pass, 0 fail, 5 skipped (exit 0) |
| Mission 52B unit suites (`npm run test:mission52b`) | 53 tests, 53 pass, 0 fail (includes `mission52b-documents-recovery.test.js`) |
| DOC-01/DOC-02 recovery unit suite | 10 tests, 10 pass, 0 fail (also included in full suite) |
| Auth-feedback surface + recovery targeted check | 15/15 pass after adding `identityEndsSession` to the new doc-recovery browser mock |
| DOC recovery browser (Chromium) | 69/69 checks pass, 0 fail (EN/FA/PS; includes delete dialog, manual restoration, tombstones/stale retry, 1/19/50-page PDFs, saved-page manual edit, post-delete focus) |
| Document-loss browser suite (rerun after merge) | 56/56 checks pass in Chromium, Firefox and WebKit, 0 fail each |
| Production build | exit 0 (`✓ built in 8.34s`) |
| Localization | 175 changed/new strings; 553 pending rows; 267 verified registered rows; 0 drift; 0 Pashto Latin digits |
| Auth env contract | exit 0, checks passed |
| Auth emulator / CSP reruns on merged code | Mission 52B auth 4 scenarios/130 checks pass in Chromium, Firefox and WebKit; Mission 50 auth 11 scenarios/104 checks pass in Chromium and WebKit; CSP 22 checks/0 violations in Chromium and WebKit; all pass |
| Fresh CI on final implementation `b7d76eb` | All four push/pull_request workflow runs passed (`52265671609`, `52265671692`, `52265681713`, `52265681657`), including `mission52b` (responsive, stability, matrix, dashboard, documents, doc recovery, low-bandwidth) and browser jobs. The local DOC results above were executed on merged head `25b4bbd`; `b7d76eb` changes font fallback CSS and evidence only. |

The remote `DOCUMENT-MANAGEMENT-READER.md` also records its own prior local runs (`test:evaluation` 60, `document-request-security` 10, `auth-emulator` 43, `emulator` 58, Mission 24 journey, OCR language and real-OCR suites). Those are remote-workstream observations on its earlier candidate, not re-run as part of every local check here; fresh CI covers the merged head.

## Limits and pending work

- **DOC-01 and DOC-02 remain `INCOMPLETE`** until the original recovery package is supplied and independently reconciled.
- The DOC recovery browser suite uses mocked authentication and mocked extraction/OCR; it exercises the real engine API and SQLite. Real OCR/PDF extraction was not re-verified by every check here.
- Original page previews exist only in current browser memory; saved-page manual transcription is available only before review/mapping; reprocessing after reload is not available because original files are not persisted.
- **Deletion side effect requiring reviewer/owner decision:** deleting any one document clears the owner's entire `profile_history` rows (`DELETE FROM profile_history WHERE owner=?` in `engine/documents.js`), so earlier profile history snapshots are not kept for remaining documents. Deleted-document facts are restored from `previousFact` chains or remaining document evidence as listed above; reviewer/owner should accept or change this behavior before promotion.
- Hosted Firebase authentication/staging, physical devices, manual screen-reader testing and manual visual review of every generated screenshot were not done.
- All 553 translation rows remain pending fluent human review.
