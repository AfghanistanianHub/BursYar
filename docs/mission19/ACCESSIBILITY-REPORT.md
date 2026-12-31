# Mission 19 — Accessibility Report (`ACCESSIBILITY-REPORT.md`)

- **Target Standard**: WCAG 2.2 Level AA
- **Baseline SHA**: `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`
- **Working Branch**: `work/mission19-final-visual-refinement`

---

## 1. Honest Scope Disclosure

Automated accessibility scans (`@axe-core/playwright`) and Playwright keyboard/DOM checks were executed across all three locales and viewports, reporting **zero WCAG 2.2 AA violations**.

> **Important limitation**: Automated `axe-core` checks and headless Playwright keyboard scripts are **not** a substitute for real assistive-technology testing with VoiceOver (macOS/iOS) or NVDA/JAWS (Windows), because this Linux container does not run macOS VoiceOver or Windows NVDA audio/speech engines. A step-by-step manual screen-reader verification procedure is provided in Section 4 below for owner/reviewer execution before production release.

---

## 2. Accessibility Refinements & Verified Controls

1. **200% Text Zoom Reflow (WCAG 1.4.4 / 1.4.10 — VIS-10)**:
   - **Defect caught on baseline**: Setting root `font-size: 200%` on English desktop (`1440px`) caused `160px` horizontal overflow from `.header-tools` / `.header-start`.
   - **Fix**: Enabled graceful wrapping (`flex-wrap: wrap`) on `.site .header`, `.site .editorial-nav`, and `.site .header-tools`.
   - **Verified result**: `0px` horizontal overflow at 200% zoom across `en`, `fa`, and `ps`.
2. **Screen-Reader Word Separation Across Split Headings (VIS-01)**:
   - Added explicit whitespace before `<br>` in all 7 split headings in `src/home-shell.js` so assistive technologies read `"It starts with what you have."`, `"با آنچه دارید شروع کنید."`, and `"له هغه څه پیل کړئ چې لرئ."` instead of concatenating adjacent words (`withwhat`, `باآنچه`, `لههغه`).
3. **Color Contrast & Non-Color Status Communication (WCAG 1.4.3 / 1.4.1 — VIS-02, VIS-05)**:
   - Darkened hero readiness illustration secondary ink from `#475569` to `#334155` and raised label text from `11px` to `12–12.5px`.
   - Preserved explicit text labels (`Evidence in transcript` / `Missing` / `Unclear`, `Met` / `Not met` / `Unknown`, `Needs re-verification`) alongside icons (`✓`, `×`, `?`) and color tints so status is never communicated by color alone.
4. **Keyboard Focus, Focus Trapping & Restoration (WCAG 2.4.7 / 2.4.11 — VIS-09, VIS-10)**:
   - Preserved `firstDialogFocus` prioritizing `#account-controls` (`.bx-auth-primary`) over `.bx-dialog-close`, late-rerender focus guard, Escape dismissal, focus restoration to `.site .account > summary`, and `.is-route-focus` clearing on `Tab` / `keydown` / `blur`.
   - Verified via `node verification/account-dialog-focus.mjs` (`en`/`fa`/`ps` × `390`/`1440`, exit 0).
5. **Touch Target Size (WCAG 2.5.8)**:
   - All visible interactive buttons, selects, summaries, checkboxes, and mobile nav links checked across `320`–`1920px` in `public-route-matrix.mjs` and `mission19-audit.mjs`: **0 violations below 24×24px** (primary controls maintain `44px` minimum height).
6. **Reduced Motion (WCAG 2.3.3)**:
   - Verified via `node verification/animation-accessibility.mjs` (6/6 cases passed) and `public-route-matrix.mjs` (`scrollBehavior: 'auto'` under `prefers-reduced-motion: reduce`).
7. **Consent & Privacy Proximity (VIS-03, VIS-07)**:
   - Moved `t.privacyNote` directly above `#document-consent` inside `#document-upload-form` so screen-reader and keyboard users encounter the local-extraction/privacy notice immediately before ticking consent.
   - Kept third-party AI provider privacy disclosure hidden during `checking` and `blocked` states and visible whenever the server confirms an AI consent or sign-in offer.

---

## 3. Automated Accessibility Scan Summary

| Suite | Scope | Axe Violations | Status |
| :--- | :--- | :---: | :---: |
| `verification/public-route-matrix.mjs` | 4 routes × 3 locales × 6 widths (72 views) | **0** | PASS |
| `verification/research-browser.mjs` | `#/find` EN/FA/PS desktop + mobile | **0** | PASS |
| `verification/auth-experience-browser.mjs` | 24 authenticated & sign-in dialog scans (EN/FA/PS × phone/desktop) | **0** | PASS |
| `mission19-audit.mjs` (AFTER) | Home, Find, Check, Prepare, Account dialog across EN/FA/PS | **0** | PASS |

---

## 4. Manual Screen-Reader Verification Procedure (VoiceOver & NVDA — Required Before Production)

1. **Homepage headings (EN / FA / PS)**: Navigate by `H2` landmarks; confirm no words run together across `<br>` breaks (`"با آنچه دارید شروع کنید."`, `"له هغه څه پیل کړئ چې لرئ."`).
2. **Account dialog focus**: Activate `Account` / `حساب`, verify speech announces the dialog title and lands on the primary sign-in action (not the close `×` button); press `Tab` through tabs, email/password fields, Show/Hide toggle, and `Escape` to confirm focus returns to `Account`.
3. **RTL URL & email fields (`#/check` & Account dialog in FA/PS)**: Tab to `#source-url` and email input; type `https://example.edu` and confirm left-to-right reading order and caret progression without bidi inversion.
4. **Document upload consent (`#/prepare`)**: Navigate from `h2` → early manual-profile link → file input → OCR language → privacy note → consent checkbox → upload button; confirm privacy note is read immediately prior to the consent checkbox.
5. **Scholarship filters (`#/find` at 390px)**: Expand `Filters` / `فیلترها`, verify `aria-expanded` state announcement, select a country, confirm live count announcement (`role="status"`), and activate `Reset filters`.
