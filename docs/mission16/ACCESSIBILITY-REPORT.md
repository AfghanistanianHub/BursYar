# Mission 16 — Accessibility & Account Dialog Focus Report

**Standard:** WCAG 2.2 Level AA
**Baseline:** PR #185 (`63508fce8396693671807306219f662e1edf6711`)
**Scope:** Account dialog focus lifecycle, programmatic route focus indicators, keyboard navigation, touch targets, reduced motion, contrast, and manual screen-reader verification protocol.

---

## 1. Account Dialog Focus Defect & Remediation

### 1.1 Root Cause Identified in PR #185

In PR #185 (`63508fce`), `src/home-shell.js` added a header close button (`button.bx-dialog-close`) inside `.bx-dialog-head` before `#account-controls`. Meanwhile, `firstDialogFocus` in `src/main.js` used a single comma-separated `dialog.querySelector(...)` call, and native `<dialog>.showModal()` focused the first tabbable descendant in DOM order.

Because `querySelector` returns the **first DOM-order match** rather than following selector-list priority, both `showModal()` and late auth rerenders landed keyboard focus on `.bx-dialog-close` (`Close`) instead of the primary account action.

**Baseline reproduction (`mission16-before/metrics.json`):**
- All 6 tested cases (`en`, `fa`, `ps` × `390px`, `1440px`) reported `activeElement = BUTTON.bx-dialog-close` (`isCloseBtn: true, inAccountControls: false`).

### 1.2 Explicit Focus Resolution Implemented (`src/main.js`)

Replaced the single comma-separated selector with sequential priority resolution scoped to `#account-controls` first:

1. `.bx-auth-primary:not([hidden]):not(:disabled)` — primary sign-in CTA (`Continue with Google` / `ادامه با گوگل` / `له ګوګل سره دوام ورکړئ`) when signed out and Google provider is available.
2. `input[type="email"]:not([hidden]):not(:disabled)` — email address field when email-only sign-in is primary.
3. `input[autocomplete="current-password"]:not([hidden]):not(:disabled)` — password input for password-only re-authentication prompts (such as account deletion confirmation).
4. First enabled visible `button`, `a[href]`, or `input` inside `#account-controls` (covers signed-in account management, email-verification resend/refresh actions, and password-reset flows).
5. `.bx-auth-browse:not([hidden]):not(:disabled)` — secondary "Continue browsing / Close" footer action.
6. `.bx-dialog-close:not([hidden]):not(:disabled)` — final fallback only if no account control is focusable.

**Lifecycle safeguards:**
- On `<details class="account">` open (`toggle` event), `firstDialogFocus()?.focus({preventScroll: true})` executes synchronously immediately after `dialog.showModal()` AND is re-checked on `requestAnimationFrame` if focus ever fell on `dialog` or `.bx-dialog-close`.
- On late auth-state rerenders inside `renderAccountControls()`, if the dialog was already open and had focus before `#account-controls` was redrawn, focus is explicitly restored via `firstDialogFocus()` inside `#account-controls` rather than dropping to `document.body` or `.bx-dialog-close`.
- Native modal `<dialog>.showModal()` traps keyboard Tab / Shift+Tab inside the dialog and closes cleanly on `Escape`.
- On dialog `close`, `account.open` resets to `false` and focus restores to `.site .account > summary` (verified across all 6 cases in `verification/account-dialog-focus.mjs`).
- **Authentication, email verification, and password reset rules were not altered.**

### 1.3 Verified AFTER Focus Results (`mission16-after/metrics.json` & `verification/account-dialog-focus.mjs`)

| Case | Before (`63508fce`) | After (Mission 16) | `inAccountControls` | `isCloseBtn` | Escape Restores Trigger |
|---|---|---|---|---|---|
| `en` · `390px` | `BUTTON.bx-dialog-close` | `BUTTON.bx-auth-primary` (`Continue with Google`) | `true` | `false` | `true` |
| `en` · `1440px` | `BUTTON.bx-dialog-close` | `BUTTON.bx-auth-primary` (`Continue with Google`) | `true` | `false` | `true` |
| `fa` · `390px` | `BUTTON.bx-dialog-close` | `BUTTON.bx-auth-primary` (`ادامه با گوگل`) | `true` | `false` | `true` |
| `fa` · `1440px` | `BUTTON.bx-dialog-close` | `BUTTON.bx-auth-primary` (`ادامه با گوگل`) | `true` | `false` | `true` |
| `ps` · `390px` | `BUTTON.bx-dialog-close` | `BUTTON.bx-auth-primary` (`له ګوګل سره دوام ورکړئ`) | `true` | `false` | `true` |
| `ps` · `1440px` | `BUTTON.bx-dialog-close` | `BUTTON.bx-auth-primary` (`له ګوګل سره دوام ورکړئ`) | `true` | `false` | `true` |

---

## 2. Programmatic Route Focus vs Genuine Keyboard Focus

- Previously, `.is-route-focus` on `#bx-workbench-title` was removed only on `blur`.
- Updated `src/task-routes.js` so `clearRouteFocus` removes `.is-route-focus` on **both `blur` and `keydown`** (`{once: true}`), ensuring that genuine keyboard navigation (`Tab`, `Shift+Tab`, arrow keys) ALWAYS displays the full `>= 2px` high-contrast focus ring immediately.
- Verified in `verification/account-dialog-focus.mjs` across all 6 locale/width pairs (`outlineStyle !== 'none'`, `outlineWidth >= 2px`).

---

## 3. Automated WCAG 2.2 AA Verification Summary

| Check Category | Suite | Coverage | Result |
|---|---|---|---|
| axe-core WCAG 2.0/2.1/2.2 A & AA | `public-route-matrix.mjs` + `mission16-audit.mjs` + `research-browser.mjs` | 4 public routes × 3 locales × 6–7 widths + open account dialog + expanded filters | **0 violations** |
| Touch target size (`>= 24×24px`, primary controls `44px`) | `public-route-matrix.mjs` + `mission16-audit.mjs` | All visible interactive controls | **0 targets below 24px** |
| Reflow & horizontal overflow (`<= 1px`) | `public-route-matrix.mjs` + `mission16-audit.mjs` | `320`, `390`, `844×390`, `768`, `1024`, `1280`, `1440`, `1920` px × EN/FA/PS | **0 overflow instances** |
| Sticky-header clearance & anchor occlusion | `public-route-matrix.mjs` + `mission16-audit.mjs` | Back link, `h1`, `#evidence` chapter jump | **0 occlusion defects** |
| Motion, scroll-timeline & `prefers-reduced-motion` | `animation-accessibility.mjs` + `public-route-matrix.mjs` | EN/FA/PS × `390`/`1440` + reduced-motion contrast checks | **6/6 passed** |
| Account dialog focus, trap & Escape restoration | `account-dialog-focus.mjs` | EN/FA/PS × `390`/`1440` | **6/6 passed** |
| Authenticated dashboard & plan keyboard/a11y | `workspace-visual.mjs` + `plan-tasks-browser.mjs` | 32 dashboard/workspace scenes + 6 plan-task runs (Firebase Auth emulator) | **32/32 + 6/6 passed** |

---

## 4. Screen-Reader Testing Limitation & Manual Test Procedure

### 4.1 Environment Limitation (Explicit Disclosure)

This Linux container verification environment has **no desktop audio subsystem, macOS VoiceOver, or Windows NVDA screen reader**. Automated `axe-core` and Playwright keyboard/ARIA assertions catch structural violations but **cannot replace real assistive-technology testing** for announcement verbosity, RTL reading order, Arabic/Pashto speech synthesis, or live-region timing.

### 4.2 Manual VoiceOver (macOS/iOS) & NVDA (Windows) Verification Procedure

Run the built release candidate (`npm run build && npm run preview`) and execute the following checklist in **English (LTR)**, **Afghan Dari (RTL)**, and **Pashto (RTL)** using **VoiceOver (Safari on macOS / iOS)** and **NVDA (Firefox or Chrome on Windows)**:

1. **Skip Link & Landmark Navigation**
   - Press `Tab` on initial page load. Verify screen reader announces the localized "Skip to main content" link and that activating it moves reading focus into `<main id="top">` without sticky-header overlap.
   - Open landmark navigation (`VO+U` in VoiceOver / `D` key in NVDA). Confirm distinct `<header>`, `<nav>` ("Main navigation" and story chapter nav), `<main>`, and `<footer>` landmarks with localized labels.
2. **Account Dialog Lifecycle**
   - Navigate to header `Account` (`حساب`) summary button and press `Enter` or `Space`.
   - Confirm the modal dialog announces its heading (`Your account` / `حساب کاربری شما` / `ستاسو حساب`) via `aria-labelledby="account-dialog-title"`.
   - Confirm initial focus lands directly on `Continue with Google` (or the email field if Google is unavailable), **not** on the header `Close` (`×`) button.
   - `Tab` through every control (Sign in / Create account tabs, Google button, Email, Password, Show toggle, Keep me signed in checkbox + helper text, Submit, Forgot password, Continue browsing, Close `×`). Confirm focus cycles inside the dialog and background page content is inert.
   - Trigger an invalid email/password or password-reset action and confirm the status/error live region announces clearly without losing dialog focus.
   - Press `Escape`. Confirm the dialog closes and focus announces back on the header `Account` trigger.
3. **Mobile Scholarship Discovery (`#/find` at 390px or iOS VoiceOver)**
   - Confirm the unverified research notice is read before the search field.
   - Enter a search term (e.g., `Chevening` or `Canada`) and confirm the live count (`role="status"`) announces the updated match count without interrupting typing.
   - Activate the `Filters` (`فیلترها` / `چاڼونه`) `<summary>` disclosure. Confirm expanded/collapsed state announces cleanly (`expanded` / `collapsed`).
   - Select a country filter, confirm the summary updates to `Filters (1)` and the `Reset filters` button appears in the toolbar.
   - Navigate into the first scholarship card and confirm English-original title/provider (`lang="en" dir="ltr"`) switches pronunciation gracefully inside Dari/Pashto UI chrome, and that `Needs re-verification`, freshness, and official source links are announced clearly.
4. **Document-First Preparation (`#/prepare`) & No-Document Fallback**
   - Navigate Step `01` (`Review educational documents`) and verify the `.bx-nodoc-skip` helper announces the option to continue directly to Step `02` (`#profile-mount`) with missing evidence staying `unknown`.
   - Activate the `Continue to profile` link and confirm focus lands in the profile section.
5. **Authenticated Dashboard & Application Plan (with Firebase Auth)**
   - Sign in with a verified synthetic test account and confirm `#dashboard` opens with `My dashboard` (`h1`), sidebar navigation, and readiness checklist (`0 / 4`, no eligibility percentages).
   - Add a personal task with mixed English + Dari/Pashto text (e.g., `Upload IELTS 7.0 + ترانسکریپت`) and record a deadline date + `https://` source URL. Verify the task title, explicit state badge (`Open`/`In progress`/`Done`), date, and URL announce accurately and remain intact after toggling state.
