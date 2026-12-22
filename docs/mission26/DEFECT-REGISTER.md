# Mission 26 — Prioritized Defect Register (Handoff to Freebuff / Mission 27)

Date: 2026-12-22 (UTC)  
Audited branch: `mission24/functional-remediation` (Draft PR #190, unmerged) + review backend PR #191 (`72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`, Render `dep-dcldfel9fdbs73f0csig`)  
Frontend deployment audited: `dpl_CGe18ApPxTkZjs4j4PAU4D7Ljmei` (`691bc002e412ad19a5eba8ce337f627cccdd4911`, application tree identical to `1936b2137c5d125937fcd362ad24570fbb6879aa`)

---

## Summary by Severity

| Severity | Count | Defect IDs |
| --- | --- | --- |
| **P0** (Security / Data Corruption / Production Isolation) | **0** | None found |
| **P1** (Core Workflow Data Loss / Persistence Failure) | **2** | `M26-D01`, `M26-D02` |
| **P2** (Functional / Usability / Recovery Confusion) | **4** | `M26-D03`, `M26-D04`, `M26-D05`, `M26-D06` |
| **P3** (Visual / RTL Polish / Copy / Local-Dev Resilience) | **3** | `M26-D07`, `M26-D08`, `M26-D09` |
| **BLOCKED** (Non-code external / human gates) | **4** | `M26-B01`, `M26-B02`, `M26-B03`, `M26-B04` |

---

## Reproducible Defects

### `M26-D01` — Saved Scholarships Never Sync to Account Unless User Visits Assessments First
- **Severity:** **P1**
- **Responsible component:** Frontend Dashboard (`src/student-dashboard.js` — `renderSaved()`)
- **Exact reproduction steps:**
  1. Sign in as an enrolled student in a fresh browser session.
  2. Navigate directly to `#resources` and save a scholarship (e.g., `chevening-2027`).
  3. Click **Dashboard** → **Saved scholarships** (`#dashboard/saved`) **without** visiting **Assessments** (`#dashboard/assessments`) first.
  4. Observe the Saved Scholarships panel and network activity, then sign in from a second browser.
- **Expected behavior:** Saved scholarships automatically resolve the signed-in account, display the **Sync now** button (`[data-saved-sync]`), sync `chevening-2027` via `PUT /api/saved-scholarships`, and persist across browsers/devices.
- **Actual behavior:** `renderSaved()` reads synchronous `accountId()`, which is `null` until `awaitAccount()` is called elsewhere (currently only triggered in `renderPlans()` on `#dashboard/assessments`). As a result, `syncButton.hidden = !account` hides the Sync button, `autoSavedSync` never runs, zero requests are sent to `/api/saved-scholarships`, and the saved scholarship is lost on fresh browsers.
- **Relevant screenshots / evidence:** Verified in [m26_persistence_pre_restart_results.json](evidence/raw/m26_persistence_pre_restart_results.json) (`repro-defect-saved-sync-hidden-before-assessments`: `sync_button_visible_without_visiting_assessments=False`; `confirm-sync-visible-after-assessments`: `True`).
- **Sanitized HTTP and console evidence:** `GET /api/saved-scholarships` and `PUT /api/saved-scholarships` were never issued (`0` network calls); `0` console errors (silent failure).
- **Suspected root cause:** `src/student-dashboard.js:911, 928, 1003` relies on synchronous `accountId()` without invoking `awaitAccount()` and re-rendering once the account resolves (note `verification/mission25-persistence-browser.mjs:183` explicitly worked around this by visiting `#dashboard/assessments` first).
- **Recommended remediation:** Call `awaitAccount().then(id => { if (id && view === 'saved' && root.isConnected) renderSaved(); })` when `accountId()` is null inside `renderSaved()` (or resolve `awaitAccount()` once on dashboard mount / identity change), and add a Playwright regression test saving a scholarship and opening `#dashboard/saved` directly without visiting `#dashboard/assessments`.

---

### `M26-D02` — Newly Saved Scholarships Silently Wiped on Fresh Browser/Device After Prior `DELETE /api/erase`
- **Severity:** **P1**
- **Responsible component:** Frontend Saved-Scholarship Sync (`src/saved-sync.js:159`)
- **Exact reproduction steps:**
  1. Using an enrolled account that has previously called `DELETE /api/erase` (so the server returns `erasedAt: "<timestamp>"` on `GET /api/saved-scholarships`), open a fresh browser/device with empty `localStorage`.
  2. Sign in, navigate to `#resources`, and save a scholarship (e.g., `chevening-2027`).
  3. Trigger saved-scholarship sync (open `#dashboard/saved` after account resolves).
- **Expected behavior:** Scholarships saved *after* `remote.erasedAt` (or saved in the current session after sign-in) are preserved and pushed via `PUT /api/saved-scholarships` with the server's `erasedAt` watermark, or the user is explicitly notified if a conflict exists.
- **Actual behavior:** `syncSavedScholarships()` compares `meta.erasedAt` (`null` on a fresh browser) against `remote.erasedAt` (non-null), enters `if (remote.erasedAt && meta.erasedAt !== remote.erasedAt) return settle(remote, visible);`, silently overwrites `localStorage` with `[]`, sends no `PUT`, and reports `status: 'synced'` — silently deleting the scholarship the student just saved.
- **Relevant screenshots / evidence:** Reproduced live during journey run (`journey-07-saved-scholarship-synced`: `server_saved={'ids': [], 'version': 0, 'updatedAt': None, 'erasedAt': '2026-12-22T18:59:15.965Z'}`) and verified after settling `erasedAt` in [m26_persistence_pre_restart_results.json](evidence/raw/m26_persistence_pre_restart_results.json) (`saved-scholarship-synced-to-render`).
- **Sanitized HTTP and console evidence:** `GET /api/saved-scholarships` → `200 {"ids":[],"version":0,"updatedAt":null,"erasedAt":"2026-12-22T18:59:15.965Z"}`; `0` `PUT /api/saved-scholarships` calls; `0` console errors.
- **Suspected root cause:** `src/saved-sync.js:159` does not record a local mutation timestamp (`localUpdatedAt`) when saving a scholarship, so it cannot distinguish stale pre-erase local state from fresh post-erase saves made on a new device before its first sync.
- **Recommended remediation:** Record a UTC timestamp (`localUpdatedAt`) whenever local saved IDs are modified; only wipe local IDs when `remote.erasedAt` is newer than `localUpdatedAt` (or pull `erasedAt` on sign-in before the user saves). If `localUpdatedAt > remote.erasedAt`, keep the newly saved IDs and push them with `erasedAt: remote.erasedAt`. Add unit + browser regression tests covering erase → fresh browser → save → sync.

---

### `M26-D03` — Verification Resend Rate-Limit (`TOO_MANY_ATTEMPTS_TRY_LATER`) Shows Misleading Immediate-Retry Copy
- **Severity:** **P2**
- **Responsible component:** Frontend Auth Feedback (`src/auth-status.js:243`, `src/main.js:763`)
- **Exact reproduction steps:**
  1. Register a new email/password account (Firebase sends the initial verification email).
  2. Immediately click **Send the link again** (`resendVerification`) within Firebase's resend cooldown window.
- **Expected behavior:** UI displays the localized cooldown guidance that already exists in `src/auth-copy.js` (`tooMany`: `"Too many attempts. Wait a few minutes, then try again."` in EN/FA/PS).
- **Actual behavior:** Live Firebase returns `400 TOO_MANY_ATTEMPTS_TRY_LATER` (`auth/too-many-requests`). `src/main.js:763` maps it to `reason: 'tooMany'` and calls `setAuthNotice({kind: 'verificationSendFailed', uid, email, reason: 'tooMany'})`, but `src/auth-status.js:243` ignores `notice.reason` and renders `"Verification email delivery failed — The verification email to ... could not be sent. Select 'Send the link again' to retry."`, encouraging repeated clicks that keep failing.
- **Relevant screenshots / evidence:** Live Firebase response recorded in [phase1_results.json](evidence/raw/phase1_results.json) (`resend_verification_a`: HTTP `400 TOO_MANY_ATTEMPTS_TRY_LATER`); code path verified in `src/main.js:762-763` and `src/auth-status.js:243-244`.
- **Sanitized HTTP and console evidence:** `POST identitytoolkit.googleapis.com/v1/accounts:sendOobCode` → `400 {"error":{"message":"TOO_MANY_ATTEMPTS_TRY_LATER"}}`.
- **Suspected root cause:** `describeAuthOutcome()` `case 'verificationSendFailed'` never reads `notice.reason` (nor appends `t[notice.reason]`).
- **Recommended remediation:** In `src/auth-status.js`, when `notice.kind === 'verificationSendFailed'` and `notice.reason === 'tooMany'` (or any mapped `t[notice.reason]`), render `t[notice.reason]` as the body/status instead of instructing immediate retry; optionally add a client-side resend cooldown timer (~60 s) after sending.

---

### `M26-D04` — Scanned PDF OCR Progress Stays Frozen on Initial Message Until First Page Finishes
- **Severity:** **P2**
- **Responsible component:** Frontend PDF/OCR Extraction (`src/document-extraction.js:137-158`)
- **Exact reproduction steps:**
  1. Sign in as an enrolled account, open **Review educational documents**, check consent, and select a scanned PDF (1-page or multi-page image-only PDF).
  2. Click **Upload and inspect** and observe `.document-progress-text` and `<progress>` during the first 1–10 seconds while Tesseract WASM + language data initialize and OCR page 1.
- **Expected behavior:** Progress text immediately updates to `"Reading scan page 1 of N…"` as soon as page 1 enters OCR (matching `recognizeImage()` at line 104).
- **Actual behavior:** Progress text remains stuck on `"Opening PDF and reading page count…"` (or `"Working on your document…"`) and `<progress>` stays at `0` for the entire duration of page 1 OCR (often 5–15 seconds on first load), making the app look hung.
- **Relevant screenshots / evidence:** [m26-pdf-progress-before-cancel.png](evidence/screenshots/m26-pdf-progress-before-cancel.png); logged in [m26_pdf_results.json](evidence/raw/m26_pdf_results.json) (`09-pdf-scanned-en-ocr`: `mid_progress='Working on your document…'`, `12a-pdf-progress-and-cancel`: `progress='Opening PDF and reading page count…'`).
- **Sanitized HTTP and console evidence:** Local browser extraction (`0` HTTP errors, `0` console errors).
- **Suspected root cause:** In `readPdf()` (`src/document-extraction.js:137-158`), `onProgress` is called only at line 158 *after* `createOcrWorker` and `recognizeOcrText` resolve, never before OCR starts on a page.
- **Recommended remediation:** Emit `onProgress?.({stage: 'ocr', page: pageNumber, completed: pagesWithText.length, total, pageCount})` immediately before `createOcrWorker` / `recognizeOcrText` when a PDF page has no text layer.

---

### `M26-D05` — Password-Protected PDFs Report Generic `"Invalid or unsupported PDF file."` Error
- **Severity:** **P2**
- **Responsible component:** Frontend PDF Extraction & Copy (`src/document-extraction.js:173`, `src/documents.js:25-27`)
- **Exact reproduction steps:**
  1. Upload a genuine password-protected PDF (e.g., an encrypted official university transcript, tested with Standard Security Handler RC4-128 `password.pdf`).
  2. Check consent and click **Upload and inspect**.
- **Expected behavior:** File is safely rejected with zero writes AND the message clearly explains that the PDF is password-protected and instructs the student to unlock/remove the password or paste the text.
- **Actual behavior:** Safely rejected with zero writes, but UI displays generic `"Invalid or unsupported PDF file."`, giving no clue that the file simply needs its password removed.
- **Relevant screenshots / evidence:** Recorded in [m26_pdf_results.json](evidence/raw/m26_pdf_results.json) (`08d-pdf-password-protected-rejected`: `status='Invalid or unsupported PDF file.'`, `writes=0`).
- **Sanitized HTTP and console evidence:** `0` backend writes; `0` console errors.
- **Suspected root cause:** PDF.js throws `PasswordException` with `name: 'PasswordException'` and numeric `code: 1` (`NEED_PASSWORD`). `src/document-extraction.js:173` only preserves string `error.code` values (`if (typeof error?.code === 'string') throw error; fail('invalidPdf');`), collapsing `PasswordException` into `invalidPdf`.
- **Recommended remediation:** Check `if (error?.name === 'PasswordException') fail('passwordProtectedPdf');` before `fail('invalidPdf')` and add localized EN/FA/PS copy (`passwordProtectedPdf`) registered as `PENDING` in `docs/TRANSLATION-REVIEW.json`.

---

### `M26-D06` — Unenrolled Signed-In Dashboard Shows Misleading `"Open assessments"` Primary Next-Step CTA
- **Severity:** **P2**
- **Responsible component:** Frontend Dashboard (`src/student-dashboard.js` — `renderHome()` / `dashboard-progress.js`)
- **Exact reproduction steps:**
  1. Sign in with a verified email/password account that is **not** enrolled in the pilot (`GET /api/me` returns `enrolled: false`, `enrollment: "closed_pilot"`).
  2. Observe the Dashboard home screen below `#auth-banner`.
- **Expected behavior:** Because Profile and Documents are unavailable (`UNAVAILABLE` — account not enrolled), the primary hero next-step card should not steer the student to private assessments, and instead direct them to public scholarship browsing or explain that private workspace steps activate after enrollment.
- **Actual behavior:** While `#auth-banner` correctly warns `"this account is not enrolled in the invitation-only pilot"` and the Profile/Documents readiness rows correctly show `UNAVAILABLE`, the prominent primary hero card right beneath the banner still displays `"NEXT STEP: Check scholarship requirements → [Open assessments]"`.
- **Relevant screenshots / evidence:** [m26-auth-account-b-unenrolled.png](evidence/screenshots/m26-auth-account-b-unenrolled.png).
- **Sanitized HTTP and console evidence:** `GET /api/me` → `200 {"authenticated":true,"enrolled":false,"enrollment":"closed_pilot","capabilities":{...all false}}`; `0` console errors.
- **Suspected root cause:** Dashboard home next-step card computes its default recommendation without gating on `enrolled === true`.
- **Recommended remediation:** Pass enrollment capability into `renderHome()` / `recommendLeads()` so unenrolled accounts see a clear public-exploration CTA (e.g., Browse scholarships) rather than a private assessment CTA.

---

### `M26-D07` — Preview Confirm & Discard Buttons Touch With 0px Gap in RTL (Dari / Pashto)
- **Severity:** **P3**
- **Responsible component:** Frontend CSS (`src/design-system.css` / `src/student-dashboard.css`)
- **Exact reproduction steps:**
  1. Switch language to Pashto (`ps`) or Dari (`fa`).
  2. Upload any PDF or scanned document to open `.document-extraction-preview`.
  3. Inspect the spacing between the primary Save button (`کتل شوی متن وساتئ`) and secondary Discard button (`ایستل شوی متن پرېږدئ`).
- **Expected behavior:** Consistent horizontal gap between primary and secondary action buttons in both LTR and RTL.
- **Actual behavior:** In RTL (`ps`/`fa`), the two buttons touch directly with `0px` separation.
- **Relevant screenshots / evidence:** [m26-pdf-pashto-ocr-rtl.png](evidence/screenshots/m26-pdf-pashto-ocr-rtl.png) (bottom-right).
- **Sanitized HTTP and console evidence:** Pure CSS/layout issue (`0` console errors).
- **Suspected root cause:** Physical `margin-left`/`margin-right` instead of logical `margin-inline-start` or a flex container with `gap` for `.document-extraction-preview` action buttons.
- **Recommended remediation:** Wrap `.document-extraction-preview` action buttons in a flex row with `gap: var(--space-3)` (or use `margin-inline-start`).

---

### `M26-D08` — Minor Document Copy Polish: `"PDF: 1 pages"`, Duplicate `previewNote`, and Pashto Numeral Consistency
- **Severity:** **P3**
- **Responsible component:** Frontend Documents UI (`src/documents.js:33, 254, 388, 558`)
- **Exact reproduction steps:**
  1. Upload and save a 1-page PDF in English; inspect `.document-page-provenance` in the reader (`"PDF: 1 pages · extracted 1 (text layer)"`).
  2. Upload any PDF to open `.document-extraction-preview`; compare the gray status bar (`[role="status"]`) directly above the preview with the first `<p>` inside `.document-extraction-preview` (both render the exact same `t.previewNote` string verbatim 10px apart).
  3. In Pashto (`ps`), inspect extracted summary counts (`د 1 پاڼو له 1 پاڼې...` using Western `1` via `Intl.NumberFormat('ps')` beside Persian/Pashto digits `۴۸`, `۵۰`, `۲۰` in static strings).
- **Expected behavior:** Proper singular/plural (`"PDF: 1 page"`), non-duplicated status/preview messaging, and consistent numeral formatting in Pashto.
- **Actual behavior:** `"PDF: 1 pages"` renders for 1-page PDFs; `previewNote` repeats identically in adjacent banners; Pashto mixes Western and Eastern Arabic digits.
- **Relevant screenshots / evidence:** [m26-pdf-dari-ocr-rtl.png](evidence/screenshots/m26-pdf-dari-ocr-rtl.png), [m26-pdf-pashto-ocr-rtl.png](evidence/screenshots/m26-pdf-pashto-ocr-rtl.png), [m26_pdf_results.json](evidence/raw/m26_pdf_results.json) (`02b-pdf-1page-saved-render`).
- **Sanitized HTTP and console evidence:** Pure UI copy issue (`0` console errors).
- **Suspected root cause:** Fixed template `pageProvenance: 'PDF: {total} pages ...'` without singular form; `status.textContent = t.previewNote` duplicates `element('p', t.previewNote, preview)`; `Intl.NumberFormat('ps')` defaults to Western numerals in V8/Chromium unless `-u-nu-arabext` is specified.
- **Recommended remediation:** Add singular/plural handling for `1 page` vs `N pages`, use a concise confirmation in `[role="status"]` (e.g., `"Extraction ready for review below."`) instead of duplicating `previewNote`, and standardize Pashto numeral formatting during human translation review.

---

### `M26-D09` — `127.0.0.1` Listed in `DEFAULT_HOSTS` Fails Hosted Firebase `continueUrl` Without Fallback
- **Severity:** **P3**
- **Responsible component:** Frontend Auth (`src/auth-host.js:10`, `src/auth.js:83-86, 142-145`)
- **Exact reproduction steps:**
  1. Run a build pointing to the live Firebase project (`afghanistanian-scholarships`) on `http://127.0.0.1:<port>`.
  2. Open **Account** → **Forgot your password?**, enter a valid email, and click **Send reset link**.
- **Expected behavior:** Password reset email sends cleanly (falling back to Firebase's default action handler if `continueUrl` is rejected as an unauthorized domain).
- **Actual behavior:** Because `src/auth-host.js:10` hardcodes `'127.0.0.1'` in `DEFAULT_HOSTS`, `settingsForEmail()` passes `continueUrl: "http://127.0.0.1:<port>/#dashboard/account"`. Live Firebase rejects `127.0.0.1` with `400 UNAUTHORIZED_DOMAIN`, and `src/auth.js` does not retry without `actionCodeSettings`, surfacing `"That did not finish. Please try again."`. (Note: On the actual preview hostname `bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app`, live Firebase `sendOobCode` returned `200` — this does not break the preview hostname.)
- **Relevant screenshots / evidence:** [m26-auth-password-reset.png](evidence/screenshots/m26-auth-password-reset.png); [m26_pdf_followup.json](evidence/raw/m26_pdf_followup.json) (`auth-password-reset-ui-b`).
- **Sanitized HTTP and console evidence:** `POST accounts:sendOobCode` with `continueUrl=http://127.0.0.1:12345/#dashboard/account` → `400 UNAUTHORIZED_DOMAIN`; same call with preview `continueUrl` → `200`.
- **Suspected root cause:** `DEFAULT_HOSTS` assumes `127.0.0.1` is always in Firebase Authorized Domains (only `localhost` is authorized by default), and `sendPasswordResetEmail` / `sendEmailVerification` do not catch `auth/unauthorized-continue-uri` / `auth/unauthorized-domain` to retry without `actionCodeSettings`.
- **Recommended remediation:** Catch `auth/unauthorized-continue-uri` and `auth/unauthorized-domain` in `sendEmailVerification` / `sendPasswordResetEmail` and fall back to calling Firebase without `actionCodeSettings`, and remove `127.0.0.1` from `continueUrl` eligibility unless explicitly configured.

---

## External / Human Blockers (Not Code Defects)

| ID | Status | Summary | Action Required |
| --- | --- | --- | --- |
| **`M26-B01`** | **BLOCKED** | Direct authenticated browser session on the Vercel SSO-protected `vercel.app` edge (`https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app/`). Per owner security policy, SSO remained enabled and zero share links/bypass tokens were generated; remote sandbox browser cannot support interactive SSO login. | Owner runs one manual interactive smoke check in a Vercel-SSO-authenticated local browser and records confirmation. |
| **`M26-B02`** | **BLOCKED** | Interactive Google OAuth sign-in & Google/password account linking on the live preview host. Build configuration (`VITE_AUTH_AUTHORIZED_HOSTS`) and Firebase Authorized Domain (`sendOobCode` `200`) are verified, but remote headless browser cannot interactively sign into a personal Google account. | Owner tests **Continue with Google** and sign-out on the live preview URL in a local browser. |
| **`M26-B03`** | **BLOCKED** | Fluent human review of Dari (`fa`) and Pashto (`ps`) translations: `287` pending rows remain `PENDING` in `docs/TRANSLATION-REVIEW.json` (plus any new copy from `M26-D05`). | Commission fluent Dari and Pashto reviewers and record approval digests per `docs/TRANSLATION-REVIEW.json`. |
| **`M26-B04`** | **BLOCKED** | Manual screen-reader testing (NVDA/VoiceOver/TalkBack) of the Mission 24/25 PDF page-selection, OCR progress, cancellation, partial extraction, and RTL mixed-direction flows remains unexecuted. | Execute manual screen-reader pass across EN/FA/PS desktop and mobile before public release. |

---

## Recommended Mission 27 Fix Priority for Freebuff

1. **Fix `M26-D01` (P1)** and **`M26-D02` (P1)** first (Saved Scholarships sync on fresh sessions and after `DELETE /api/erase`), with dedicated unit + browser regression tests.
2. **Fix `M26-D03` (P2)** (verification resend `tooMany` cooldown copy), **`M26-D04` (P2)** (pre-OCR scanned page progress event), **`M26-D05` (P2)** (explicit password-protected PDF message), and **`M26-D06` (P2)** (unenrolled dashboard next-step CTA).
3. **Fix `M26-D07`–`M26-D09` (P3)** (RTL preview button gap, singular `"1 page"` / duplicate `previewNote`, and `continueUrl` fallback).
4. Re-run hosted acceptance verification on the updated preview deployment + complete owner manual Vercel-SSO/Google OAuth check (`M26-B01`, `M26-B02`) and human translation/screen-reader sign-offs (`M26-B03`, `M26-B04`) before any production release decision.
