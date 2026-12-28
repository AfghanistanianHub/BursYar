# Mission 52B — Document Loss Prevention (M52-04)

> **UPDATED BY FINAL RECONCILIATION (2026-12-28):** Final document-loss browser suite passes 56/56 in Chromium, Firefox and WebKit. The “Firefox was not available” limitation below is historical. See `DOCUMENT-WORKSPACE-STATUS.md` for DOC-01/DOC-02 (both `INCOMPLETE`; recovery package absent) and `VERIFICATION-RESULTS.md` for final counts.

**Date:** 2026-12-28  
**Scope:** `src/stale-build.js`, `src/documents.js`, `src/runtime-loaders.js`, `vite.config.js`, `src/document-extraction.js`, `src/mission52b-documents.css`, `verification/mission52b-document-loss-browser.mjs`.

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

## Verification observed

Command:

```bash
source /tmp/pw-env.sh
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

Related unit tests: `tests/mission52b-documents.test.js` and `tests/stale-build-reload.test.js` (part of the passing 40-test Mission 52B unit set and full `npm test`).

## Limitations

- **Firefox was not available** in this workspace; the PDF/OCR retry path was tested in Chromium and desktop WebKit only.
- WebKit here is desktop WebKit on Linux, not an iPhone or real mobile Safari.
- Synthetic PDFs and local OCR models were used; no real device network handoff, backgrounding or memory-pressure test was performed.
- The retry query-busted import is bounded per load path; it is not an offline document cache and does not persist files across reloads (by design, to preserve student privacy).
