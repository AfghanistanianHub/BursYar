# Mission 24 PDF Pipeline Remediation

Date: 2026-12-21 (UTC)
Baseline: `c4eced64252a003a3484b71758d015b28d2d4562`
Branch: `mission24/functional-remediation`
Implementation commit: `63e9addd039366ae9a53d259fa089b97cdeb9bde` (post-audit fixes; earlier Mission 24 implementation `f53b23d60b69d6215dc8711e5ad566ab39bea01e`)

## Problem

The owner reported the usability failure "PDFs must have 1 to 5 pages." Academic transcripts, certificates, research papers, recommendation packages and scholarship documents routinely exceed five pages. The old pipeline also capped binaries at 5 MB, extracted text at 12 KB, backend JSON document requests at 56 KB, and had no page selection, real progress, cancellation or page-level evidence provenance.

## New verified limits and behavior

| Control | Old behavior | Mission 24 behavior |
| --- | --- | --- |
| PDF pages | 1–5, hard reject | 1–50 pages; 51+ rejected with explicit `pdfPageLimit`; page count read before extraction |
| Binary file size | 5 MB | 20 MiB (`20,971,520` bytes) for PDF/PNG/JPEG; TXT remains 12,000 bytes UTF-8 |
| Extracted text | 12 KB, could block multi-page documents | 12,000 bytes for TXT; 48,000 bytes (`48 KB`) for locally extracted PDF/image text; over-limit rejected with `extractedTextTooLarge`, **never truncated** |
| Page selection | None | Optional `#document-pages` input: lists/ranges (`2-4, 8`), Persian/Arabic digits; invalid/out-of-range selection rejected with localized guidance and zero writes |
| Processing batches | Sequential single pass, no progress | Bounded batches of 4 pages with event-loop yield between batches; shared deadline |
| Timeouts | 30 s | PDF default 300 s, max 900 s; image 60 s; other 30 s (one shared deadline across stages) |
| Progress | None | Native `<progress>` + polite live region showing "Extracting page X of Y…" / "Reading scan page X of Y…" with actual completed pages |
| Cancellation | None | `Cancel extraction` stays enabled during busy state; `AbortSignal` cancels batch loop and OCR/PDF work; page/canvas/worker resources released; nothing saved |
| Partial extraction | Silent/absent | Explicit partial notice naming selected pages and total (`Partial extraction: only pages 2–4, 8 of 10 were extracted...`); provenance records `partial: true`; never presented as complete |
| Empty pages | Not explicit | Per-page `chars`; empty selected pages reported explicitly (`N selected page(s) returned no text and are left blank`) |
| Page provenance | No page mapping | `pageProvenance = {pageCount, selectedPages, partial, pages:[{page, method: text|ocr, chars, start, end}]}` saved with document; pending claims carry `sourcePage`; reader and review history show `Page N`; backend validates offsets/methods/page bounds, size ≤ 8 KiB, rejects malformed provenance |
| Editable preview provenance | No handling for length-changing edits; stale offsets could reject save | Exact or same-length corrections keep validated page provenance; length-changing edits clear page provenance with an explicit EN/FA/PS notice (`provenanceClearedAfterEdit`) rather than sending invalid offsets or rejecting save. Saved claims then carry no page numbers, and the reader shows no page provenance for that document |
| Backend storage | 12 KB text limit, 56 KB JSON body | TXT 12,000 bytes; extracted PDF/image text up to 48,000 bytes; document POST JSON body cap `160 * 1024` bytes (`MAX_DOCUMENT_BODY`) while remaining bounded; malformed/oversized requests rejected |
| Originals | Local only | Unchanged: original document bytes never leave the browser; only reviewed extracted text and provenance are uploaded |

All limits are explicit failures, not truncation. The original document is preserved locally in the browser; the server stores reviewed text and provenance only, consistent with the privacy architecture.

## Implementation by layer

- **`src/document-extraction.js`**: limits (`MAX_TXT_BYTES=12000`, `MAX_TEXT_BYTES=48000`, `MAX_BINARY_BYTES=20*1024*1024`, `MAX_PAGES=50`, `BATCH_PAGES=4`, PDF timeout 300 s / max 900 s, image 60 s); strict `parsePageSelection` (ranges, lists, Persian/Arabic digits, duplicate handling, rejects empty segments/trailing commas/out-of-range); page-by-page text-layer/OCR loop with per-page method, chars and offsets; single `progressSummary` contract (document page / total document pages) for progress callbacks; AbortSignal cancellation and resource cleanup; dynamic PDF.js/OCR loading remains first-party and offline-capable; no truncation (`safeText` throws instead of slicing).
- **`src/documents.js`**: EN/FA/PS copy and controls for page selection, progress, cancel, partial/empty notices, provenance, backend limit guidance; preview provenance before saving with explicit cleared notice when text length changes; reader page provenance, history `sourcePage`, partial notices; save limit 12 KB TXT / 48 KB extracted; busy state keeps cancel enabled; reader controls disabled while an enclosing busy operation refreshes the library; progress live text keeps `aria-live="polite"`/`aria-atomic="true"` without shadowing the main status; page-number input `dir="ltr"` inside RTL layouts.
- **`engine/documents.js`**: `MAX_EXTRACTED_TEXT_BYTES=48000`, `MAX_PDF_PAGES=50`, TXT 12,000; `normalizePageProvenance` validation/normalization; stores `pageProvenance`; claim `sourcePage` derived from offset; review history includes `sourcePage`; restore validates provenance; existing records without provenance remain readable (optional field).
- **`engine/profile-staging.js`**: preserves and validates `sourcePage` when staging/restoring pending claims.
- **`engine/http.js`**: `MAX_DOCUMENT_BODY = 160 * 1024` for `POST /api/documents`; remains bounded.
- **`docs/OCR-PIPELINE.md`**, **`README.md`**, **`docs/TRANSLATION-REVIEW.json`**: limits and review register updated; new strings remain `PENDING` fluent human review.
- **CI/regression tests**: `tests/mission24-document-pipeline.test.js` (10 tests), updated limit assertions in `tests/document-extraction.test.js`, `verification/local-pdf-browser.mjs`, `verification/document-ocr-integration.mjs`, `verification/document-production-gate-browser.mjs`; new browser scripts `verification/mission24-remediation-browser.mjs` and `verification/mission24-widths-browser.mjs`.

## Verification evidence

Raw logs: [evidence/raw/logs/](evidence/raw/logs/); raw JSON: [evidence/raw/mission24-pdf-ui.json](evidence/raw/mission24-pdf-ui.json).

| Scenario | Result | Evidence |
| --- | --- | --- |
| Genuine PDFs: 1, 5, 6, 10, 20, 50 pages | Passed with real PDF.js and synthetic PDFs; 51 pages rejected | `local-pdf-browser.log` (1/5/6/10/20/50 + 51 rejection); pipeline tests cover 1/5/6/10/20/50 with exact page provenance |
| Local PDF extraction EN/FA/PS | Passed (`local text PDF eng/fas/pus`) | `local-pdf-browser.log` |
| 50-page PDF through real UI/PDF.js | Passed: preview shows 50 of 50 pages, no partial notice; discarded without write | `test:mission24-browser` `fifty-page-pdf-ui`; [screenshot m24-pdf-50-pages-preview.png](evidence/screenshots/m24-pdf-50-pages-preview.png) |
| Page selection + partial provenance in UI | Passed: 10-page PDF selected `2-4, 8` → 4 of 10 saved with explicit partial notice; claims mapped to pages 2 and 4; stored `selectedPages=[2,3,4,8]` | `test:mission24-browser` `page-selection-partial-provenance`; [screenshots](evidence/screenshots/m24-pdf-partial-preview.png), [m24-pdf-partial-reader.png](evidence/screenshots/m24-pdf-partial-reader.png) |
| Invalid page selection | Passed: page 11 rejected with localized guidance, zero writes | `test:mission24-browser` `invalid-page-selection`; [m24-pdf-invalid-selection.png](evidence/screenshots/m24-pdf-invalid-selection.png) |
| Progress and cancellation | Passed: sparse selection `2, 8, 9` showed document pages 2 and 8 of 10 with matching progress-bar max/value; cancel stayed enabled; cancellation stopped extraction, hid controls and wrote nothing | `test:mission24-browser` `progress-and-cancellation`; unit test `sparse page selection progress reports document pages against total document pages`; [m24-pdf-progress-cancel.png](evidence/screenshots/m24-pdf-progress-cancel.png), [m24-pdf-cancelled.png](evidence/screenshots/m24-pdf-cancelled.png) |
| Length-changing preview edit | Passed: editing extracted preview text length cleared page provenance with explicit notice, saved successfully and stored no stale `pageProvenance` or page-number claims | `test:mission24-browser` `edited-preview-provenance`; [m24-pdf-edited-provenance.png](evidence/screenshots/m24-pdf-edited-provenance.png) |
| 6-page PDF full student journey | Passed: 6 pages extracted locally (not 1–5 limited); 2 claims with page-level provenance (Degree page 1, GPA page 4); GPA corrected 3.1→3.6 before save | `test:mission24-journey` steps 05–07; [m24-journey-06-pdf-preview.png](evidence/screenshots/m24-journey-06-pdf-preview.png), [m24-journey-06-review-claims.png](evidence/screenshots/m24-journey-06-review-claims.png) |
| Mixed scanned and selectable pages | Passed: per-page method `text`/`ocr` preserved; empty pages explicit | `tests/mission24-document-pipeline.test.js` |
| Scanned PDF and image OCR | Passed: real local OCR via first-party Tesseract assets, no CDN/third-party requests; Dari/Pashto OCR text and RTL direction verified; empty Pashto OCR offers manual entry; manual transcription stays explicit | [logs/test-ocr.log](evidence/raw/logs/test-ocr.log) (OCR REAL-INTEGRATION PASSED); `test:ocr`; `local-pdf-browser` |
| Rotated pages | Passed: 6-page PDF with rotations 0/90/180/270 extracted all pages | `local-pdf-browser.log` `rotated PDF pages` |
| >48 KB extracted text | Rejected without truncation and no write | `local-pdf-browser.log`; pipeline limit test; `test:mission24-browser` legacy backend case |
| TXT 12 KB vs extracted 48 KB | Enforced separately; TXT stays 12 KB; 48 KB PDF/image text saved and restored across backend restart with provenance | pipeline test `document backend accepts 48 KB extracted PDF text...`; journey step 17 |
| Backend POST body cap | JSON above legacy 56 KB accepted and saved; 200 KB request rejected | pipeline HTTP API test |
| Malformed page provenance | Backend rejects instead of trusting (invalid page/method/offset/partial flag) | pipeline test `document backend rejects malformed page provenance...` |
| Corrupted, encrypted/password-protected, oversized, wrong-type files | Rejected honestly with no writes: corrupt PDF, encrypted synthetic PDF (`PasswordException` path), 21 MiB PDF, 51-page PDF, bad image, bad extension; production gate confirms built bundle under CSP | [logs/test-ocr.log](evidence/raw/logs/test-ocr.log) items 08–13; production gate `PROD-CORRUPT-PDF`, `PROD-PAGE-LIMIT`, `PROD-OVERSIZE`, `PROD-BAD-IMAGE`, `PROD-BAD-EXT`, `PROD-NEGATIVE-NO-WRITE`; unit mapping test for PDF.js `PasswordException` numeric code |
| Duplicate uploads, interrupted/lost responses, retry | Existing tests confirm identical upload marked as copy/duplicate notice, idempotent retry after lost response, conflicting same-key retry rejected 409, uncertain response guidance shown, no automatic unsafe retry | `tests/documents.test.js` (`upload retries are idempotent...`, `an identical upload is marked as a copy...`); [logs/test-ocr.log](evidence/raw/logs/test-ocr.log) items 16–18; pipeline storage duplicate detection unchanged |
| No network exfiltration | Passed: zero off-origin requests in production gate; OCR assets first-party; production CSP clean | production gate log (`PROD-NO-THIRD-PARTY`, `PROD-CSP-CLEAN`) |
| Responsive / a11y | Passed: 27/27 width-language cases, no overflow, axe 0 violations, LTR page input in RTL panels | [mission24-widths.json](evidence/raw/mission24-widths.json) |

Additional raw logs: `local-pdf-browser.log`, `mission24-pdf-ui.log`, `mission24-widths.log`, `test-ocr.log`, `production-gate.log`, `mission24-student-journey.log`.

Known local coverage limitation: mixed scanned + selectable pages is verified with real PDF.js extraction plus a stubbed OCR/canvas unit test; real OCR integration separately verifies pure scanned and text PDFs. A single real mixed-page PDF browser fixture and very poor-quality/noisy scan benchmarks remain optional follow-ups (see [DEFECT-REGISTER.md](DEFECT-REGISTER.md) M24-U12).

## Hosted constraint and deployment dependency

The live review backend (`fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`) still runs the old 12 KB/56 KB limits. On the hosted preview, saving more than 12 KB of extracted PDF text will be refused by that backend until Mission 24's backend commit is deployed. The frontend shows the localized `backendTextLimit` hint ("The review server still refused this text size... Select fewer pages and try again.") and supports selecting fewer pages; the UI test `legacy-backend-guidance` verifies this fallback and then a successful pages 1–3 save with explicit partial provenance ([m24-pdf-backend-limit.png](evidence/screenshots/m24-pdf-backend-limit.png), [m24-pdf-fewer-pages-saved.png](evidence/screenshots/m24-pdf-fewer-pages-saved.png)).

Production (`bursyar-api`) was not modified or deployed; merging to `main` and public release are not authorized.

## Migration and rollback

- **Data migration:** none required. `pageProvenance` is optional; existing stored documents load without it, and new documents store validated provenance. Pre-Mission-24 text limits remain safe for older records.
- **Deployment order:** deploy the backend supporting 48 KB text and 160 KiB document body first (or together), then verify hosted save and the 50-page journey. No database schema change is required for PDF provenance (stored inside the existing bounded document state); the separate review-storage SQL is covered in [PERSISTENT-STORAGE.md](PERSISTENT-STORAGE.md).
- **Rollback:** revert the Mission 24 application commit via the protected preview/Vercel rollback or deploy the previous backend deployment `dep-dckq6qe1egvs73aj74cg` (`fbf4ab6`). The old backend re-imposes the 12 KB upload cap and 56 KB body cap, so new uploads above 12 KB will fail again. Existing synthetic review documents with >12 KB text should be exported or deleted before rolling the backend back; restore behavior for those records on the legacy backend was not verified live. Rollback affects synthetic review data only; production is untouched.
