# Mission 28 — Device, Viewport, Locale & Terminology Matrix

Date: 2026-12-24 (UTC)
Candidate SHA: `7269ecca44bbe1adf7513447f9b508fc5468906b` (implementation `d0fcdb631be8dd233d48211b73e617a9e8aadb73`)
Execution Mode: Live-service local browser (`dist/` built from `7269ecc` proxied to live `bursyar-release-review`)
Raw Evidence: [`evidence/raw/suite5-visual-a11y-perf.json`](evidence/raw/suite5-visual-a11y-perf.json) (**114/114 responsive cells PASS, 0 horizontal overflows, 0 terminology violations**)

---

## 1. Responsive Viewport Matrix (EN LTR, FA RTL, PS RTL)

Required viewports tested: **`320`, `360`, `390`, `430`, `768`, `1024`, `1280`, `1440`, `1920` px**.

| Surface | Locales Tested | Widths Tested (px) | Total Cells | Horizontal Overflows (`>1px`) | `dir` Mismatches | FA `پوهنتون` Leaks | Outcome |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| Public Homepage (`/#top`, Navigation, Hero, Trust Explainer, Research Preview) | `en` (LTR), `fa` (RTL), `ps` (RTL) | `320, 360, 390, 430, 768, 1024, 1280, 1440, 1920` | 27 | **0** | **0** | **0** | **PASS** |
| Signed-in Dashboard Home (`#dashboard`) | `en`, `fa`, `ps` | `320, 360, 390, 430, 768, 1024, 1280, 1440, 1920` | 27 | **0** | **0** | **0** | **PASS** |
| Documents & Profile (`#dashboard/documents`) | `en`, `fa`, `ps` | `320, 390, 768, 1280, 1920` | 15 | **0** | **0** | **0** | **PASS** |
| Saved Scholarships (`#dashboard/saved`) | `en`, `fa`, `ps` | `320, 390, 768, 1280, 1920` | 15 | **0** | **0** | **0** | **PASS** |
| Assessments & Application Plan (`#dashboard/assessments`) | `en`, `fa`, `ps` | `320, 390, 768, 1280, 1920` | 15 | **0** | **0** | **0** | **PASS** |
| Account Settings & Privacy (`#dashboard/account`) | `en`, `fa`, `ps` | `320, 390, 768, 1280, 1920` | 15 | **0** | **0** | **0** | **PASS** |
| **Total Matrix Coverage** | **3 Locales** | **9 Widths (`320–1920 px`)** | **114** | **0** | **0** | **0** | **PASS** |

Additional targeted surface inspections (from Suites 1, 2, 4, and 5):
- **Authentication Dialog:** Tested in EN (`ltr`), FA (`rtl`), and PS (`rtl`) with wrong-password alerts (`m28-02-wrong-password-fa.png`).
- **Unenrolled Dashboard & Account Access Panel (`M27-06`):** Inspected in EN (`m28-03-accountB-not-enrolled.png`, `m28-04-accountB-account-route.png`).
- **PDF/OCR Preview Actions RTL Spacing (`M26-D07`):** Verified `8 px` flex gap in both FA and PS RTL (`m28-pdf-dari-ocr-rtl.png`, `m28-pdf-pashto-ocr-rtl.png`).
- **Erasure Confirmation Panel (`M27-02`, Mission 31/32):** Verified at `1280 px` and `320 px` in EN, FA (`۳ جدی ۱۴۰۵`), and PS (`۳ مرغومی ۱۴۰۵`) (`m28-07a-erasure-reconcile-prompt-en.png`, `m28-rec-prompt-fa-rtl.png`, `m28-rec-prompt-ps-rtl.png`, `m28-erasure-focus-ps-320.png`).

---

## 2. Language, RTL/LTR & Mandatory Owner Terminology Verification

| Requirement | Verified Result | Status |
| --- | --- | --- |
| English direction | `html[dir="ltr"]`, `html[lang="en"]` across all 38 EN cells | **PASS** |
| Persian / Afghan Dari direction | `html[dir="rtl"]`, `html[lang="fa"]` across all 38 FA cells | **PASS** |
| Pashto direction | `html[dir="rtl"]`, `html[lang="ps"]` across all 38 PS cells | **PASS** |
| Persian/Dari mandatory term **`دانشگاه`** (zero `پوهنتون`) | Verified across all 38 FA DOM snapshots + `paperAria` (`نمونهٔ ترانسکریپت تحصیلی از دانشگاه کابل`): **0** occurrences of `پوهنتون` in FA | **PASS** |
| Pashto mandatory term **`پوهنتون`** | Verified in `paperAria` (`د کابل پوهنتون د تحصیلي کارنامې بېلګه`) and PS OCR/UI surfaces | **PASS** |
| Pashto numeral consistency (`M26-D08`) | Verified localized Pashto digits in PDF provenance (`له ۱ پاڼې څخه ۱ پاڼه ایستل شوې (۰ د متن پرت، ۱ په OCR).`) and Solar Hijri dates (`۳ مرغومی ۱۴۰۵`) | **PASS** |
| Hero transcript accessible name (`instrument.paperAria`) | Exact match across EN, FA, and PS (`evidence/raw/suite5-visual-a11y-perf.json`) | **PASS** |
| **Native-Speaker Human Translation Sign-Off (`M26-B03`)** | `docs/TRANSLATION-REVIEW.json`: **317 pending rows, 0 approved**, `reviewers: []` | **PENDING_HUMAN_REVIEW** |

No native-speaker approval is claimed. Approved Mission 16/19/21 visual design was preserved without redesign.

---

## 3. Selected Responsive Screenshots

- Public Homepage: `m28-matrix-home-en-320.png`, `m28-matrix-home-en-1920.png`, `m28-matrix-home-fa-320.png`, `m28-matrix-home-fa-390.png`, `m28-matrix-home-fa-768.png`, `m28-matrix-home-ps-320.png`, `m28-matrix-home-ps-390.png`, `m28-matrix-home-ps-1440.png`.
- Signed-in Dashboard 320 px RTL: `m28-matrix-dash_documents-fa-320.png`, `m28-matrix-dash_documents-ps-320.png`, `m28-matrix-dash_assessments-fa-320.png`, `m28-matrix-dash_assessments-ps-320.png`, `m28-erasure-focus-ps-320.png`.
