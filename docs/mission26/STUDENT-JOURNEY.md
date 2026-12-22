# Mission 26 — Complete Student Journey & Trilingual Audit

Date: 2026-12-22 (UTC)  
Test topology: Real Google Chrome (`Playwright`), exact deployed `691bc00`/`1936b21` production Vite bundle (`dist/`) with `vercel.json` CSP headers, live Firebase Auth (`afghanistanian-scholarships`), and live Render review backend (`https://bursyar-release-review.onrender.com`, commit `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`, `Origin: https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app`).  
Note: Direct interactive traversal on the `vercel.app` SSO-protected edge remains **BLOCKED** (no Vercel SSO bypass generated per owner rule).

---

## End-to-End Student Journey Step-by-Step

| Step | Journey Stage | Status | Live Observed Result |
| --- | --- | --- | --- |
| 1 | **Registration** | **PASS (live Firebase API)** | Account A (`landetava+bursyar-m26-a@gmail.com`, UID `X6gYmcFGbRNl3nBK39QrprAsE2w1`) registered with live Firebase Auth (`200`), display name set, verification email sent with preview `continueUrl` (`200`). |
| 2 | **Email verification** | **PASS (owner verified)** | Owner received real Firebase verification email in `landetava@gmail.com` and completed verification; fresh lookup confirmed `emailVerified: true`. |
| 3 | **Sign-in (enrolled review allowlist)** | **PASS** | Signed in through UI form with `"Keep me signed in on this device"` checked; `/api/me` confirmed `enrolled: true`; dashboard mounted with visible enrollment banner ([m26-journey-01-dashboard-enrolled.png](evidence/screenshots/m26-journey-01-dashboard-enrolled.png)). |
| 4 | **Document upload & OCR** | **PASS (with `P2` OCR progress lag `M26-D04`)** | Uploaded 6-page synthetic academic transcript PDF (`p6.pdf`) via `#documents` with explicit consent; extracted `6 of 6 pages (6 text layer, 0 OCR)`. Separately verified scanned EN, mixed text+scan, Dari (`fas`), and Pashto (`pus`) OCR ([PDF-VERIFICATION.md](PDF-VERIFICATION.md)). |
| 5 | **Evidence review & student correction** | **PASS** | Saved extracted text to Render SQLite (`c1a5b09b-0fe5-4bed-86a5-c5b156d9bdb6`); accepted `Degree: bachelor` (Page 1) and corrected `GPA: 3.1/4 → 3.6/4` (Page 4). Server stored `gpa.origin: "user_declared"`, `verificationStatus: "not_verified"`, `reviewStatus: "corrected_by_user"`. |
| 6 | **Profile creation** | **PASS** | Selected `targetDegree: master` in `#profile-form` with consent and saved; server retained document-reviewed `GPA: 3.6/4` and `Degree: bachelor` alongside `targetDegree: master`. |
| 7 | **Scholarship discovery** | **PASS** | `#resources` rendered `13` scholarship references with `13` official external HTTPS source links (`target="_blank"`). |
| 8 | **Eligibility assessment (missing evidence stays `unknown`)** | **PASS** | Evaluated both reviewed catalog programs (`oxford-clarendon-exclusions`, `sfu-communication-phd-2027`) live on `POST /api/evaluate` and in `#local-workflow-mount` ([m26-journey-05-eligibility.png](evidence/screenshots/m26-journey-05-eligibility.png)). With no English test score on file, both returned `summary: "unknown"`, `enumeratedSummary: "unknown"`, `languageEvidence: { state: "missing", usable: false }`, `language.status: "unknown"`, `externalInference: false`, `awardGuaranteed: false`, `requiresHumanReview: true`, `issuerAuthenticated: false`. Missing evidence was **never** converted into rejection (`not_met`) or a positive eligibility claim (`met`). |
| 9 | **Saved scholarship** | **FAIL on default path (`M26-D01`, `M26-D02`) / PASS with workaround** | Saving `chevening-2027` in `#resources` set `aria-pressed="true"` locally, but going straight to `#dashboard/saved` hid `[data-saved-sync]` (`M26-D01`) and a prior `erasedAt` watermark silently wiped the newly saved item (`M26-D02`). Visiting `#dashboard/assessments` first (resolving `awaitAccount()`) and settling `erasedAt` allowed `chevening-2027` to sync cleanly (`version: 1`). |
| 10 | **Action plan & task completion** | **PASS** | Generated plan card for `oxford-clarendon-exclusions` under `#dashboard/assessments`, added personal task `"M26 Synthetic Transcript Verification Task"` (`task-b57ecd1b-6d66-4cd5-99c8-12b97182d359`), marked `done`, and synced to Render SQLite ([m26-journey-08-action-plan.png](evidence/screenshots/m26-journey-08-action-plan.png)). |
| 11 | **Sign-out → Sign-in → Data recovery** | **PASS** | Full Chromium process close/reopen (`keep-signed-in`), sign-out → fresh Chromium sign-in, and post-Render-restart (`dep-dcldfel9fdbs73f0csig`) sign-in all recovered the exact 6-page document, profile, saved scholarship, and completed plan task with 0 console/page errors ([PERSISTENCE-PROOF.md](PERSISTENCE-PROOF.md)). |

---

## Trilingual (English / Afghan Dari / Pashto) & Responsive Mobile Audit

Tested on populated dashboard views across desktop (`1366×900`) and mobile (`390×844`), plus document OCR views in all three languages:

| Language | HTML `lang` | HTML `dir` | Desktop Overflow (`1366px`) | Mobile Overflow (`390px`) | Visual / RTL Observations | Screenshots |
| --- | --- | --- | --- | --- | --- | --- |
| **English (`en`)** | `en` | `ltr` | `0px` | `0px` | Clean layout, legible badges (`Unknown: evidence missing or unconfirmed`), clear primary/secondary buttons. Minor singular/plural `"PDF: 1 pages"` and duplicate `previewNote` (`M26-D08`). | [desktop](evidence/screenshots/m26-journey-lang-en-desktop.png), [mobile](evidence/screenshots/m26-journey-lang-en-mobile.png) |
| **Afghan Dari (`fa`)** | `fa` | `rtl` | `0px` | `0px` | Clean RTL mirroring, Vazirmatn typography, bottom mobile tab bar cleanly laid out, OCR defaults to `fas`. Duplicate `previewNote` line above/inside preview (`M26-D08`), 0px gap between preview Save/Discard buttons (`M26-D07`), and `287` strings in `docs/TRANSLATION-REVIEW.json` remain `PENDING` fluent human review. | [desktop](evidence/screenshots/m26-journey-lang-fa-desktop.png), [mobile](evidence/screenshots/m26-journey-lang-fa-mobile.png), [OCR](evidence/screenshots/m26-pdf-dari-ocr-rtl.png) |
| **Pashto (`ps`)** | `ps` | `rtl` | `0px` | `0px` | Clean RTL mirroring, legible mobile layout, OCR defaults to `pus`. Preview Save (`کتل شوی متن وساتئ`) and Discard (`ایستل شوی متن پرېږدئ`) buttons touch with 0px gap (`M26-D07`); minor numeral mix (`Intl.NumberFormat('ps')` outputs Western `1` alongside Persian/Pashto digits in static copy); `287` strings remain `PENDING` fluent human review. | [desktop](evidence/screenshots/m26-journey-lang-ps-desktop.png), [mobile](evidence/screenshots/m26-journey-lang-ps-mobile.png), [OCR](evidence/screenshots/m26-pdf-pashto-ocr-rtl.png) |

---

## Console & Runtime Health

- **Console errors across full PDF/OCR, journey, trilingual/mobile, and post-restart runs:** `0`
- **Uncaught `pageerror` exceptions:** `0`
- **Unresponsive buttons or broken links:** None observed in tested EN/FA/PS desktop/mobile views, except `[data-saved-sync]` being hidden on `#dashboard/saved` when `accountId()` has not yet been resolved (`M26-D01`).
