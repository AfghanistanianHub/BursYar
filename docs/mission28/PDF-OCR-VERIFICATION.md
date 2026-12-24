# Mission 28 — PDF & OCR Verification Report

Date: 2026-12-24 (UTC)
Candidate SHA: `7269ecca44bbe1adf7513447f9b508fc5468906b` (implementation `d0fcdb631be8dd233d48211b73e617a9e8aadb73`)
Execution Mode: Live-service local browser (`dist/` built from `7269ecc` with real pinned `pdfjs-dist` + self-hosted `tesseract.js` `eng`/`fas`/`pus` assets) writing to live `bursyar-release-review` SQLite (`/var/data`).
Raw Evidence: [`evidence/raw/suite2-pdf-ocr.json`](evidence/raw/suite2-pdf-ocr.json) (**21/21 PASS, 0 FAIL**)

---

## 1. Document Matrix Results

| Test Case | Fixture | Outcome | Observed Result & Latency |
| --- | --- | --- | --- |
| 1-page selectable PDF (`M26-D08` singular & single notice) | `synthetic-1p.pdf` | **PASS** | `305.8 ms`; provenance: `"Extracted 1 of 1 page (1 text layer, 0 OCR)."` (no `"1 pages"` defect; status region clean, no duplicate notice). |
| 5-page selectable PDF | `synthetic-5p.pdf` | **PASS** | `525.5 ms`; `"Extracted 5 of 5 pages (5 text layer, 0 OCR)."` |
| 6-page selectable PDF (confirms old 5-page cap gone) | `synthetic-6p.pdf` | **PASS** | `270.3 ms`; `"Extracted 6 of 6 pages (6 text layer, 0 OCR)."` Edited preview + save + reopen verified in Suite 1 (intentional provenance clearance after preview text edit). |
| 10-page selectable PDF | `synthetic-10p.pdf` | **PASS** | `287.9 ms`; `"Extracted 10 of 10 pages (10 text layer, 0 OCR)."` |
| 25-page PDF with sparse page selection (`1, 4, 25`) | `synthetic-25p.pdf` | **PASS** | `271.0 ms`; `"Extracted 3 of 25 pages (3 text layer, 0 OCR). Partial extraction: only pages 1, 4, 25 of 25 were extracted. Other pages are not included."` Confirmed Page 25 present and Page 2 excluded. |
| 50-page PDF full extract, save, reopen & two-step delete | `synthetic-50p.pdf` | **PASS** | Extract `295.8 ms`, live Render save `1758.5 ms` (`docId: b2ce537c-d173-42d4-8fb6-26008107a8f7`), `PAGE 50 OF 50` verified intact; UI two-step destructive confirm delete verified (`GET /api/documents/<id>` → **`404`**; `evidence/screenshots/m28-pdf-50page-saved.png`). |
| 51-page over-limit PDF | `synthetic-51p.pdf` | **PASS** | Rejected before network: `"PDFs must have 1 to 50 pages."` (`writesDelta: 0`, no silent truncation). |
| Mixed scanned + selectable 3-page PDF | `synthetic-mixed-3p.pdf` | **PASS** | `1138.9 ms`; `"Extracted 3 of 3 pages (2 text layer, 1 OCR)."` Saved to live Render (`88945d2b-53c4-47bd-8d2a-cf4689e9f25b`): `pageProvenance.pages` methods = `["text", "ocr", "text"]`, `authenticity: "not_verified"` (`evidence/screenshots/m28-pdf-mixed-ocr-preview.png`). |
| Password-protected PDF (real RC4-128 encrypted, `M27-05`) — **EN** | `synthetic-password.pdf` | **PASS** | `"This PDF is password-protected. Remove the password or export an unlocked copy, then try again. BursYar cannot open encrypted PDFs."` (`writesDelta: 0`). |
| Password-protected PDF — **FA (RTL)** | `synthetic-password.pdf` | **PASS** | `"این PDF با گذرواژه محافظت می‌شود. گذرواژه را حذف کنید یا نسخهٔ بدون قفل صادر کنید و دوباره تلاش کنید. بورس‌یار نمی‌تواند..."` (`writesDelta: 0`). |
| Password-protected PDF — **PS (RTL)** | `synthetic-password.pdf` | **PASS** | `"دا PDF په تېرنوسه خوندي دی. تېرنوسه لرې کړئ یا بې قفلې کاپي جوړه کړئ، بیا بیا هڅه وکړئ..."` (`writesDelta: 0`; `evidence/screenshots/m28-pdf-password-ps.png`). |
| Corrupt PDF (distinct from encrypted) | `synthetic-corrupt.pdf` | **PASS** | `"Invalid or unsupported PDF file."` (distinct from password-protected guidance; `writesDelta: 0`). |
| Unsupported file type | `synthetic-unsupported.zip` | **PASS** | Blocked client-side: `"Use a UTF-8 TXT, PDF, PNG, or JPEG document."` (`writesDelta: 0`). |
| Low-quality degraded scan PDF | `synthetic-low-quality-scan.pdf` | **PASS** | `950.7 ms`; `"Extracted 1 of 1 page (0 text layer, 1 OCR)."` Extracted `"SYNTHETIC LOW QUALITY SCAN\nDegree: master\nGPA: 3.4/4"` locally. |
| Illegible / blank scan PDF | `synthetic-illegible-scan.pdf` | **PASS** | Opened preview cleanly in manual-transcription mode: `"OCR could not read this scan. Type or paste the visible text below. This will be recorded as your manual transcription..."` (no false verification or silent failure). |
| Dari OCR + RTL button gap (`M26-D07`) | `synthetic-dari-scan.pdf` | **PASS** | `927.2 ms`; localized provenance `"۱ از ۱ صفحه استخراج شد (۰ از لایهٔ متن، ۱ با OCR)."` (zero English verbs); preview action gap = **`8 px`**; extracted `"دانشگاه کابل - نمونه ترانسکریپت تحصیلی"` (`evidence/screenshots/m28-pdf-dari-ocr-rtl.png`). |
| Pashto OCR + RTL button gap & localized digits (`M26-D07`, `M26-D08`) | `synthetic-pashto-scan.pdf` | **PASS** | `945.0 ms`; localized provenance `"له ۱ پاڼې څخه ۱ پاڼه ایستل شوې (۰ د متن پرت، ۱ په OCR)."` (`hasLatinDigitsInPsProv: false`, zero English verbs); preview action gap = **`8 px`**; extracted `"د کابل پوهنتون - د تحصیلي کارنامې بېلګه"` (`evidence/screenshots/m28-pdf-pashto-ocr-rtl.png`). |
| Manual transcription (`.txt`) | `synthetic-manual.txt` | **PASS** | Accepted, saved to live Render (`9a25ddae-c70e-490c-af2b-c0658760d4cd`), and cleaned up cleanly. |
| First-party assets & privacy integrity | All cases | **PASS** | **`0`** unapproved external requests (all PDF.js worker and Tesseract `eng`/`fas`/`pus` `.traineddata.gz` assets served first-party), **`0`** console errors, **`0`** page errors. |

---

## 2. Integrity Guarantees Verified

- **No silent truncation:** 51-page PDF rejected explicitly; 25-page sparse selection explicitly reports which pages were excluded.
- **No false verification:** Every saved PDF/OCR document persists `authenticity: "not_verified"`, and student-corrected claims record `origin: "user_declared"` + `verificationStatus: "not_verified"`.
- **Preview editing safety:** Editing extracted text in the preview textarea preserves the student's edited content while intentionally clearing `pageProvenance` (`provenanceClearedAfterEdit`) so edited offsets are never misattributed to original PDF pages.
- **No unapproved limit changes:** 50-page cap, 20 MiB file cap, and 48 KB text cap remain unchanged.
