# Mission 26 — Document Upload & PDF/OCR Pipeline Verification

Date: 2026-12-22 (UTC)  
Execution environment: Real Google Chrome (`Playwright`), exact deployed `691bc00`/`1936b21` production bundle (`dist/`) with `vercel.json` CSP headers, pinned self-hosted PDF.js (`pdfjs-dist@4.10.38`) and self-hosted Tesseract.js (`5.1.1`, `eng`/`fas`/`pus` traineddata served from `/ocr/`), live Firebase Auth (`afghanistanian-scholarships`), and live Render review backend (`https://bursyar-release-review.onrender.com`, commit `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`, `Origin: https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app`).  
Console errors: **0** · Page errors: **0** · External/CDN OCR requests: **0** (strict CSP enforced).

**Old 5-page PDF restriction verification: CONFIRMED LIFTED.** Synthetic 6-, 10-, 25-, and 50-page PDFs extracted locally, rendered exact page provenance, and saved/reopened cleanly on the live Render review backend.

---

## Document & PDF Test Matrix

| Test Case | Status | Live Observed Behavior & Evidence |
| --- | --- | --- |
| Explicit storage consent required | **PASS** | Submitting `p1.pdf` unchecked produced `"Tick the consent box before uploading or saving a document."` with `0` backend writes. Consent resets to unchecked after each save (`form.reset()`). |
| **1-page** selectable text PDF (file picker + save) | **PASS** | Extracted `1 of 1 pages (1 text layer, 0 OCR)`, saved (`POST /api/documents`), reopened with `"PDF: 1 pages · extracted 1 (text layer)"` (minor singular/plural copy polish logged in `M26-D08`). |
| **5-page** selectable text PDF (**drag-and-drop**) | **PASS** | `dragenter`/`dragover`/`drop` activated `drop-active`, updated localized file control label to `synthetic-5p-drop.pdf`, and extracted `5 of 5 pages (5 text layer, 0 OCR)`. |
| **6-page** selectable text PDF (proves >5 pages works) | **PASS** | Extracted `6 of 6 pages (6 text layer, 0 OCR)`, saved to Render SQLite, claims carried exact page provenance: `Degree` → `Page 1`, `GPA (value, scale)` → `Page 4` ([m26-pdf-6page-provenance.png](evidence/screenshots/m26-pdf-6page-provenance.png)). |
| **10-page** PDF — invalid page selection (`2,,15`) | **PASS** | Rejected before extraction with `"Enter page numbers within the document, for example 1-10, 12."`, no preview, `0` backend writes. |
| **10-page** PDF — partial page selection (`2-4, 8`) | **PASS** | Extracted `4 of 10 pages (4 text layer, 0 OCR)` with explicit partial notice: `"Partial extraction: only pages 2–4, 8 of 10 were extracted. Other pages are not included."` Page 1 excluded; pages 2 and 8 present. |
| **10-page** PDF — Persian/Dari digits (`۲-۴، ۸`) | **PASS** | Parsed identically to `2-4, 8`, extracting `4 of 10 pages`. |
| **10-page** PDF — document editing (same-length vs length-changing) | **PASS** | Same-length text edit preserved page provenance. Appending text changed length and displayed explicit notice `"Page provenance will not be saved because the text length changed after extraction..."` and saved cleanly to Render ([m26-pdf-10page-edit-provenance.png](evidence/screenshots/m26-pdf-10page-edit-provenance.png)). |
| **25-page** selectable text PDF | **PASS** | Extracted `25 of 25 pages (25 text layer, 0 OCR)`. |
| **50-page** selectable text PDF (save + API match + reload reopen) | **PASS** | Extracted `50 of 50 pages (50 text layer, 0 OCR)` (`2,422` chars), saved to Render SQLite, claims carried `Page 1` (`Degree`) and `Page 50` (`GPA`). Direct `GET /api/documents/:id` returned byte-for-byte identical text and `pageProvenance.pageCount: 50`. Full page reload + library reopen rendered `"PDF: 50 pages · extracted 50 (text layer)"` ([m26-pdf-50page-saved.png](evidence/screenshots/m26-pdf-50page-saved.png)). |
| **51-page** PDF (>50-page limit) | **PASS** | Rejected with `"PDFs must have 1 to 50 pages."`, no preview, `0` writes. |
| **21 MiB** PDF (>20 MB limit) | **PASS** | Rejected with `"TXT is limited to 12 KB; PDFs and images to 20 MB."`, no preview, `0` writes. |
| **>48 KB extracted text** PDF (30 pages, ~63 KB text) | **PASS** | Rejected with `"Extracted text exceeds 48 KB. Select fewer pages, then try again."`, no truncation, no preview, `0` writes. |
| **Password-protected PDF** (real RC4-128 encrypted PDF) | **PASS (security) / FAIL UX (`M26-D05`)** | Safely rejected with no preview and `0` writes, but surfaced generic `"Invalid or unsupported PDF file."` instead of explaining the PDF is password-protected (`M26-D05`). |
| **Corrupted PDF** (invalid bytes with `.pdf` extension) | **PASS** | Safely rejected with `"Invalid or unsupported PDF file."`, no preview, `0` writes. |
| **Pure scanned PDF (English)** — real self-hosted Tesseract OCR | **PASS (OCR) / FAIL progress (`M26-D04`)** | Extracted `1 of 1 pages (0 text layer, 1 OCR)`: exact text `"SYNTHETIC SCANNED TRANSCRIPT Degree: bachelor GPA: 3.5/4"` ([m26-pdf-scanned-ocr-en.png](evidence/screenshots/m26-pdf-scanned-ocr-en.png)). However, mid-OCR progress stayed at `"Working on your document…"` / `"Opening PDF and reading page count…"` until page 1 completed (`M26-D04`). |
| **Mixed selectable text + scanned PDF** (3 pages: P1 text, P2 JPEG scan, P3 text) | **PASS** | Extracted `3 of 3 pages (2 text layer, 1 OCR)` with `Degree: bachelor` (text) and `GPA: 3.2/4` (OCR). Saved to Render; reader showed `"PDF: 3 pages · extracted 3 (text layer + OCR)"` ([m26-pdf-mixed-saved.png](evidence/screenshots/m26-pdf-mixed-saved.png)). |
| **Illegible / faint scan** — manual transcription fallback | **PASS** | OCR returned empty string `""` (zero hallucinated text), opened editable manual transcription fallback, and saved to Render with `extractionMethod: "manual_transcription_from_pdf"` (never claiming OCR or issuer verification). |
| **Cancellation & retry** (6-page scanned PDF) | **PASS (cancel & retry) / FAIL progress text (`M26-D04`)** | Cancel button remained enabled while `aria-busy="true"`; clicking Cancel aborted extraction (`"Extraction cancelled. Nothing was saved."`, `0` backend writes); immediate retry with 1-page PDF succeeded cleanly ([m26-pdf-progress-before-cancel.png](evidence/screenshots/m26-pdf-progress-before-cancel.png)). |
| **Dari (`fa`, RTL)** scanned PDF OCR | **PASS** | Switching UI to Dari set `lang="fa"`, `dir="rtl"`, defaulted OCR language to `fas`, and extracted `"مدرک تحصیلی نمونه دانشگاه کابل"` accurately; mixed Latin line `Degree: bachelor` garbled under single-language `fas` OCR (`"و ات و تست ات۸"`), confirming why editable preview & guided field mapping are essential ([m26-pdf-dari-ocr-rtl.png](evidence/screenshots/m26-pdf-dari-ocr-rtl.png)). |
| **Pashto (`ps`, RTL)** scanned PDF OCR | **PASS (OCR) / P3 layout (`M26-D07`)** | Switching UI to Pashto set `lang="ps"`, `dir="rtl"`, defaulted OCR language to `pus`, and extracted `"د کابل پوهنتون"` (missed line 1 `"د تحصیلي سند بېلګه"`, garbled Latin line `Degree: bachelor` as `"۳7 :060/6"`). Visual inspection found 0px gap between preview Save and Discard buttons in RTL (`M26-D07`, [m26-pdf-pashto-ocr-rtl.png](evidence/screenshots/m26-pdf-pashto-ocr-rtl.png)). |
| **10-document storage limit (`429`)** | **PASS** | Uploading 11th document to live Render backend returned HTTP `429`; UI disabled the upload button and showed storage limit messaging ([m26-pdf-10doc-limit.png](evidence/screenshots/m26-pdf-10doc-limit.png)). |
| **Two-step document deletion** | **PASS** | First click changed label to `"Click again to delete this document and its linked profile facts"`; second click executed `DELETE /api/documents/:id`, updated count from `10` → `9`, and showed `"Document and linked facts deleted."`. |

---

## Sanitized Raw Evidence

- Main PDF/OCR run: [evidence/raw/m26_pdf_results.json](evidence/raw/m26_pdf_results.json)
- Follow-up true >48 KB, 10-doc `429`, and two-step delete run: [evidence/raw/m26_pdf_followup.json](evidence/raw/m26_pdf_followup.json)
- Screenshots: [m26-pdf-6page-provenance.png](evidence/screenshots/m26-pdf-6page-provenance.png), [m26-pdf-10page-edit-provenance.png](evidence/screenshots/m26-pdf-10page-edit-provenance.png), [m26-pdf-50page-saved.png](evidence/screenshots/m26-pdf-50page-saved.png), [m26-pdf-scanned-ocr-en.png](evidence/screenshots/m26-pdf-scanned-ocr-en.png), [m26-pdf-mixed-saved.png](evidence/screenshots/m26-pdf-mixed-saved.png), [m26-pdf-progress-before-cancel.png](evidence/screenshots/m26-pdf-progress-before-cancel.png), [m26-pdf-dari-ocr-rtl.png](evidence/screenshots/m26-pdf-dari-ocr-rtl.png), [m26-pdf-pashto-ocr-rtl.png](evidence/screenshots/m26-pdf-pashto-ocr-rtl.png), [m26-pdf-10doc-limit.png](evidence/screenshots/m26-pdf-10doc-limit.png)
