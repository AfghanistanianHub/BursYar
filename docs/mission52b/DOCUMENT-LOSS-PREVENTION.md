# Mission 52B — Document Loss Prevention (M52-04)

> **UPDATED BY FINAL RECONCILIATION (2026-12-28):** Final document-loss browser suite passes 56/56 in Chromium, Firefox and WebKit. The “Firefox was not available” limitation below is historical. See `DOCUMENT-WORKSPACE-STATUS.md` for DOC-01/DOC-02 (both `INCOMPLETE`; recovery package absent) and `VERIFICATION-RESULTS.md` for final counts.

**Date:** 2026-12-28  
**Scope:** `src/stale-build.js`, `src/documents.js`, `src/runtime-loaders.js`, `vite.config.js`, `src/document-extraction.js`, `src/mission52b-documents.css`, `verification/mission52b-document-loss-browser.mjs`, and the DOC-01/DOC-02 recovery work in `docs/mission52b/DOCUMENT-MANAGEMENT-READER.md`.

## Problem addressed

A deployment-stamp mismatch or a failed lazy import during an unstable connection could trigger a page reload/recovery path while a student had a selected PDF, running OCR, an active extracted-text review or unsaved edits. Failed PDF/OCR runtime module imports could also stay failed in WebKit's module cache, so a retry did not recover.

## Design

### 1. Separate deployment staleness from transient network failure

- `src/stale-build.js` probes the deployment stamp and network path. A transient network probe failure shows a non-destructive connection notice and bounded retry; it does not classify the deployment as stale.
- A genuine stamp change identifies an outdated deployment. If no student work is at risk, the existing stale-build reload path still works.
- If work is at risk, no automatic reload happens. The UI offers an explicit refresh action and requires **explicit confirmation** in a dialog before any refresh that would discard selected file, completed pages, extracted text or manual edits.
- The stale-build notice is non-destructive and states that the selected file and edits stay on the page until the student chooses to refresh.
- A restored feedback state reports when a retry succeeds; the retry control stays enabled (no dead-end notice).

### 2. Work-risk guards in the document reader

`src/documents.js` tracks work in progress and unsaved state:

- selected file present;
- extraction/OCR running;
- document review active;
- manual edits to extracted text.

While any guard is active, automatic reload/recovery is blocked. Refresh requires confirmation. Cancelling leaves the file, completed pages, review text and edit buffer intact.

### 3. Runtime module retry that works in WebKit

- `src/runtime-loaders.js` loads the PDF and OCR runtime chunks lazily.
- Only a **successful** import is cached. A failed import is not cached as permanently failed.
- A load failure retries with a bounded query-busted module URL (`?retry=N`), so WebKit does not reuse a failed module map entry. `MAX_RUNTIME_RETRY_URLS = 5` bounds the distinct URL set (`?retry=2` through `?retry=5`, then the counter cycles within that set); retry counters remain bounded and shared across the existing document flow.
- The destructive refresh confirmation is a modal `role="alertdialog"` (`aria-modal="true"`) with an inert page background and a Tab/Shift+Tab focus trap; Escape returns to the keep-working path.
- A probe result of `unknown` (no build stamp) never claims the connection is restored; the notice keeps the non-destructive retry path and no reload occurs.
- `vite.config.js` replaces `__BURS_YAR_PDF_RUNTIME_URL__` and `__BURS_YAR_OCR_RUNTIME_URL__` with the emitted chunk paths at build time.
- Both `extractDocumentText` call sites pass `pdfLoader: loadPdfRuntime` and `ocrLoader: loadOcrRuntime`.
- Retry never appends to existing extracted text and never writes over student edits; partial completed pages retain page provenance.

### 4. Partial results, OCR semantics and privacy

- Interrupted page extraction preserves completed pages and reports which pages did not finish, with localized retry guidance.
- Mission 42 OCR/uncertain-evidence semantics are unchanged: uncertain text stays flagged, accuracy warnings remain, and the student reviews extracted text before analysis.
- No new upload destination, cloud storage or browser persistence of document contents was added. Documents remain local to the page; only the existing app data model is used.

### 5. Enlargement and review usability (M52-10, M52-21)

- Extracted-text review padding corrected to `14px 16px`.
- Document enlargement has localized zoom in/out/reset controls, visible live zoom value, keyboard-accessible buttons, contained dialog scrolling and retained focus trap/Escape close.

### 6. DOC-01/DOC-02 preservation integration

- The structured library and page reader keep the same work-risk guards: deleting a document uses an explicit modal confirmation, and stale library responses cannot re-add a locally deleted card (`deletedDocumentIds` plus server `requestId` tombstones).
- Page-specific manual transcription and reprocessing preserve other pages' unsaved edits and page provenance; manual transcription is outside the retained original preview so there is one editable extracted-text field per view.
- Sign-out/sign-in reloads the document workspace only after the identity-change event; it does not run during an active unsaved document edit, so the work guards remain in control.
- New coverage: `tests/mission52b-documents-recovery.test.js` (10 tests) and `verification/mission52b-doc-recovery-browser.mjs` (69 checks, including refresh, sign-out/sign-in, stale list filtering, lost-response stale retry 409 and saved-page manual editing).

## Verification observed

Command (with the local browser library/font environment, including FreeSans for the standalone real-OCR suite):

```bash
node verification/mission52b-document-loss-browser.mjs
```

| Browser | Checks | Result |
|---|---|---|
| Chromium | 56 | 56 pass, 0 fail |
| WebKit | 56 | 56 pass, 0 fail |

Scenarios covered:

- 1-page, 19-page and 50-page synthetic PDFs with page previews and text extraction;
- PDF worker load failure, OCR worker load failure and OCR model download interruption;
- repeated failures, offline/reconnect, successful retry after failure, cancellation;
- genuine deployment update with no work at risk (recovery path) and with work at risk (no automatic reload; explicit confirmation required);
- retry does not duplicate extracted text or overwrite student edits;
- no page horizontal overflow from enlargement; contained scrolling and zoom controls;
- signed-out view shows sign-in action instead of unusable upload controls;
- stale-build restored feedback path, unknown probe handling, modal alertdialog background inerting and Tab/Shift+Tab focus trap.

Evidence artifacts:

- `docs/mission52b/evidence/after/documents/chromium-preview-1-page-390.png`
- `docs/mission52b/evidence/after/documents/webkit-preview-1-page-390.png`
- `docs/mission52b/evidence/after/documents/chromium-preview-19-pages-390.png`
- `docs/mission52b/evidence/after/documents/webkit-preview-19-pages-390.png`
- `docs/mission52b/evidence/after/documents/chromium-preview-50-pages-1280.png`
- `docs/mission52b/evidence/after/documents/webkit-preview-50-pages-1280.png`
- `docs/mission52b/evidence/after/documents/chromium-cancelled-50-pages-1280.png`
- `docs/mission52b/evidence/after/documents/webkit-cancelled-50-pages-1280.png`
- `docs/mission52b/evidence/after/documents/chromium-enlarge-zoom-390.png`
- `docs/mission52b/evidence/after/documents/webkit-enlarge-zoom-390.png`
- `docs/mission52b/evidence/after/documents/chromium-ocr-preview-1280.png`
- `docs/mission52b/evidence/after/documents/webkit-ocr-preview-1280.png`

Related unit tests: `tests/mission52b-documents.test.js`, `tests/mission52b-documents-recovery.test.js` and `tests/stale-build-reload.test.js` (part of the passing 53-test Mission 52B unit set and full `npm test`; full suite 1564 tests: 1559 pass, 0 fail, 5 skipped).

DOC-01/DOC-02 recovery artifacts are written to `verification/artifacts/mission52b-doc-recovery/` by the new browser suite; automated layout/RTL/dialog checks passed, and screenshots were not individually manually reviewed by the agent.

## Limitations

- **Firefox was not available** in this workspace; the PDF/OCR retry path was tested in Chromium and desktop WebKit only.
- WebKit here is desktop WebKit on Linux, not an iPhone or real mobile Safari.
- Synthetic PDFs and local OCR models were used; no real device network handoff, backgrounding or memory-pressure test was performed.
- The retry query-busted import is bounded per load path; it is not an offline document cache and does not persist files across reloads (by design, to preserve student privacy).
