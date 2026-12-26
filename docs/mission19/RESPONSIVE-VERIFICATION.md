# Mission 19 — Responsive Verification (`RESPONSIVE-VERIFICATION.md`)

- **Baseline SHA**: `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`
- **Verified Matrix**: `320`, `360`, `390`, `430`, `768`, `1024`, `1440`, `1920` px × `en`, `fa`, `ps`
- **Visual Inspection**: Paired BEFORE (`mission19-before/*.png`, 66 screenshots) and AFTER (`mission19-after/*.png`, 66 screenshots) captures plus 32 authenticated emulator dashboard scenes (`verification/artifacts/workspace/*.png`) were generated and visually inspected.

---

## 1. Homepage Total Heights (px) — Preserved Compact Rhythm

| Width | EN Before | EN After | FA Before | FA After | PS Before | PS After | Overflow (All Locales) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| 320 px | 8,760 | 8,833 | 8,353 | 8,424 | 8,706 | 8,725 | **0 px** |
| 360 px | 8,363 | 8,431 | 7,907 | 7,977 | 8,292 | 8,313 | **0 px** |
| 390 px | 7,959 | 8,028 | 7,793 | 7,860 | 8,154 | 8,175 | **0 px** |
| 430 px | 7,671 | 7,740 | 7,507 | 7,574 | 7,944 | 7,968 | **0 px** |
| 768 px | 7,675 | 7,721 | 7,855 | 7,921 | 8,156 | 8,143 | **0 px** |
| 1024 px | 5,176 | 5,177 | 5,154 | 5,221 | 5,441 | 5,463 | **0 px** |
| 1440 px | 5,150 | 5,176 | 5,261 | 5,333 | 5,423 | 5,448 | **0 px** |
| 1920 px | 5,154 | 5,180 | 5,265 | 5,338 | 5,427 | 5,453 | **0 px** |

*(Small +20 to +70 px height deltas reflect the increased `12–12.5px` hero card typography clearance and slightly taller Dari/Pashto heading line-height; desktop `1440px` remains firmly inside the `4,500–5,500px` editorial target across all three languages.)*

---

## 2. Scholarship Discovery & Filter Width (`#/find`, VIS-04 & VIS-05)

| Width | Filter Columns (Before → After) | `#research-country` Width (Before → After) | First Card Y (EN / FA / PS After) | Overflow |
| ---: | :---: | :---: | :---: | :---: |
| 320 px | `2 → 1` | `98 px → 206 px` (+110%) | 563 / 520 / 514 px | **0 px** |
| 360 px | `2 → 1` | `118 px → 246 px` (+108%) | 504 / 520 / 495 px | **0 px** |
| 390 px | `2 → 1` | **`133 px → 276 px` (+107%)** | **506 / 522 / 497 px** (`< 650 px`) | **0 px** |
| 430 px | `2 → 1` | `153 px → 316 px` (+106%) | 509 / 506 / 500 px | **0 px** |
| 768 px | `3 → 2` | `203 px → 310 px` (+53%) | 766 / 785 / 779 px (drawer open) | **0 px** |
| 1024 px | `3 → 3` | `281 px → 281 px` | 695 / 710 / 685 px (drawer open) | **0 px** |
| 1440 px | `3 → 3` | `343 px → 343 px` | 712 / 708 / 702 px (drawer open) | **0 px** |

---

## 3. Document-First Mobile Usability (`#/prepare` at `390×844`, VIS-03)

| Locale | `#document-upload-form` Y (Before → After) | `input[type=file]` Y (Before → After) | Early Manual-Profile Link | Signed-In Mobile First Screen |
| :--- | :---: | :---: | :--- | :--- |
| English (`en`) | `979 px → 728 px` (**−251 px**) | `1,109 px → 869 px` (**−240 px**) | Visible at ~345 px above fold | Heading + limits + shortcut + 4 stages + dropzone + OCR select + paste toggle visible in initial viewport (`02b-documents-390-en.png`) |
| Afghan Dari (`fa`) | `1,005 px → 737 px` (**−268 px**) | `1,131 px → 888 px` (**−243 px**) | Visible at ~353 px above fold | Heading + limits + shortcut + 4 stages + file chooser visible at `320px` (`10b-documents-320-fa.png`) |
| Pashto (`ps`) | `958 px → 733 px` (**−225 px**) | `1,084 px → 871 px` (**−213 px**) | Visible at ~350 px above fold | Zero overflow across `320–1920 px` |

---

## 4. Source Review & Account Dialog Alignment (`#/check` & `details.account`, VIS-08 & VIS-09)

| Check | Locale | Before | After |
| :--- | :---: | :--- | :--- |
| `#source-url` `text-align` (`dir="ltr"`) | `fa` / `ps` | `end` (right-aligned) | **`left`** |
| Account email input `text-align` (`320 / 390 / 1440`) | `fa` / `ps` | `end` (right-aligned) | **`left`** |
| Account dialog max height (`320 px`) | `en` / `fa` / `ps` | `789 / 788 / 774 px` | **`740 / 740 / 740 px`** (scroll-bounded) |
| 200% root text zoom (`1440 px`) | `en` / `fa` / `ps` | **`160` / `0` / `0` px** | **`0` / `0` / `0` px** |

---

## 5. Complete Executable Verification Matrix (15 Suites + Responsive Audit)

| # | Command / Suite | Exit Code | Result Summary |
| ---: | :--- | :---: | :--- |
| 1 | `npm test` | `0` | **1,191 total: 1,186 pass, 0 fail, 5 skipped** (pre-existing environment skips) + research freshness check |
| 2 | `npm run build` | `0` | Vite production bundle succeeded cleanly (`9.43s`) |
| 3 | `npm run test:evaluation` | `0` | **60/60** offline excerpt & Oxford policy checks passed (`en`/`fa`/`ps`) |
| 4 | `npm run test:evaluation:kit` | `0` | **5/5** reassessment & student-owned task preservation tests passed |
| 5 | `npm run check:research` | `0` | **13/13** shipped research rows fresh (`0 overdue` as of `2026-12-20`) |
| 6 | `node verification/public-route-matrix.mjs` | `0` | **72 screenshots** (4 routes × 3 locales × 6 widths), 0 axe violations, 0 overflow |
| 7 | `node verification/research-browser.mjs` | `0` | EN/FA/PS search, save, reload, export, clear, filters, mobile layout, axe passed; 0 POSTs |
| 8 | `node verification/signed-out-browser.mjs` | `0` | 3 modes (`signedOut`, `notConfigured`, `offline`) × 3 languages passed |
| 9 | `node verification/animation-accessibility.mjs` | `0` | **6/6** animation & reduced-motion cases passed |
| 10 | `node verification/audit-remediation-browser.mjs` | `0` | Passed |
| 11 | `node verification/account-dialog-focus.mjs` | `0` | EN/FA/PS × 390/1440 focus, late-rerender, Escape restoration, focus-ring passed |
| 12 | `node verification/auth-feedback-browser.mjs` | `0` | **24/24** localized sign-in feedback cases passed |
| 13 | `firebase emulators:exec --only auth`: `verification/auth-experience-browser.mjs` | `0` | **102/102** checks, 39 screenshots, 24 axe scans (EN/FA/PS × phone/desktop) passed |
| 14 | `firebase emulators:exec --only auth`: `verification/workspace-visual.mjs` | `0` | **32/32** authenticated dashboard, documents, reader, saved, plan & verification scenes passed |
| 15 | `firebase emulators:exec --only auth`: `verification/plan-tasks-browser.mjs` | `0` | EN/FA/PS × desktop/mobile student-owned plan task checks passed |
| 16 | Mission 19 Playwright Responsive Audit (`mission19-audit.mjs` BEFORE + AFTER) | `0` | **66 BEFORE + 66 AFTER screenshots**, 0 overflow (including 200% zoom), 0 axe violations, 0 small targets |
