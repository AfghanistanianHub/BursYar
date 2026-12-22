# Mission 27 Defect Closure — Hosted Functional Remediation

## Scope, branch, and evidence basis

- Repository: `AfghanistanianHub/BursYar`
- Isolated remediation branch: `work/mission27-hosted-functional-fixes`
- Branch base (checked out): `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` — PR #191, "security: isolate review pilot enrollment from production claims" / Mission 26 review-only authorization implementation
- Reviewed PR #190 head: `691bc002e412ad19a5eba8ce337f627cccdd4911`
- Draft PR base: `mission24/functional-remediation`
- Remediation commit: `3df660a7bd4aa8dce0c8bcb785827bfdce76ee03`; documentation commit: `a811866938574e5a21217392071c41dca1d07242`; hardening commit: `53ab8cca019c14a7273eb4c0d3dfd5e6ce8dbb5b`; final documentation follow-up, push, and PR link: recorded in `VERIFICATION-RESULTS.md` and `INTEGRATION-HANDOFF.md`.

**Evidence basis:** The request names an attached Mission 26 Google Antigravity report as primary reproduction evidence. That report was not present in the repository, the workspace, or any available attachment. No attempt was made to invent its contents. Closure below is based on the requested defect list, direct code inspection of the two baseline commits, and executable unit/browser reproduction tests added for each confirmed defect. This limitation is recorded again as a blocker in `INTEGRATION-HANDOFF.md`.

Constraints observed: no merge, no redeploy, no production/main/Firebase-claims/authorization-boundary/eligibility-policy/hosting-security changes, and no changes to the active review backend. `engine/` is unmodified. Localized copy changes are recorded for Mission 31 coordination in `INTEGRATION-HANDOFF.md`; Persian/Dari uses `دانشگاه`, and `پوهنتون` appears only in Pashto copy.

## Closure summary

| Defect | Priority | Status | Primary fix files | Executable regression evidence |
| --- | --- | --- | --- | --- |
| M27-01 Saved sync race | P1 | Closed in code and tests | `src/student-dashboard.js` | `tests/mission27-regressions.test.js`; `verification/mission27-hosted-functional-browser.mjs` (M27-01 checks); `verification/dashboard-browser.mjs`; `verification/journey-audit.mjs`; `verification/mission24-student-journey.mjs` |
| M27-02 Post-erasure save loss / resurrection | P1 | Closed in code and tests | `src/saved-sync.js`, `src/research-explorer.js` | `tests/saved-sync-races.test.js` (five M27-02 cases); `verification/mission27-hosted-functional-browser.mjs` (M27-02 checks); `tests/mission27-regressions.test.js` |
| M27-03 Rate-limit feedback | P2 | Closed in code and tests | `src/auth-status.js` | `tests/mission27-regressions.test.js` (send-failure notice, `stillUnverified`, and rate-limited verification check); `verification/mission27-hosted-functional-browser.mjs` (M27-03 EN/FA/PS notice and check cooldown checks); `tests/mission22-auth-status.test.js`; `npm run test:auth-browser`; `npm run test:auth-mission22-browser` |
| M27-04 OCR progress | P2 | Closed in code and tests | `src/document-extraction.js`, `src/documents.js` | `tests/document-extraction.test.js`; `tests/mission24-document-pipeline.test.js`; `tests/mission27-regressions.test.js`; `verification/mission27-hosted-functional-browser.mjs` (render/OCR progress and cancel cleanup); `verification/mission24-remediation-browser.mjs`; `verification/mission25-pdf-regressions-browser.mjs`; `verification/document-ocr-integration.mjs` |
| M27-05 Password-protected PDFs | P2 | Closed in code and tests | `src/document-extraction.js`, `src/documents.js` | `tests/document-extraction.test.js`; `tests/mission27-regressions.test.js`; `verification/mission27-hosted-functional-browser.mjs` (EN/FA/PS distinct message + corrupt-file distinction); `verification/mission25-pdf-regressions-browser.mjs`; `verification/document-ocr-integration.mjs` |
| M27-06 Unenrolled dashboard | P2 | Closed in code and tests | `src/student-dashboard.js`, `src/dashboard-copy.js`, `src/student-dashboard.css` | `tests/mission27-regressions.test.js`; `verification/mission27-hosted-functional-browser.mjs` (unverified + not-enrolled + account-switch checks); `verification/auth-experience-browser.mjs`; `verification/workspace-visual.mjs`; `verification/dashboard-browser.mjs`; `verification/journey-audit.mjs` |
| M27-07 UI/localization/return URL | P3 | Closed in code and tests | `src/documents.js`, `src/style.css`, `src/auth-email.js`, `src/auth-host.js`, `src/auth.js` | `tests/auth-email.test.js`; `tests/mission27-regressions.test.js`; `verification/mission27-hosted-functional-browser.mjs` (RTL spacing, singular/plural, single preview notice, return-URL checks); `verification/mission25-pdf-regressions-browser.mjs`; `verification/document-preview-browser.mjs` |

## Per-defect closure detail

### M27-01 — Saved scholarship synchronization race (P1)

**Root cause:** `renderSaved()` was synchronous and read `accountId()` immediately. When Saved was the first dashboard route visited after page load, the account scope had not been started/resolved yet, so `accountId()` returned `null`; the sync control was hidden and the local list was painted without starting account synchronization. Visiting Assessments first happened to initialize the scope as a side effect.

**Fix:**

- `renderSaved()` is now async. It awaits `awaitAccount()`, then checks the render token, current view and mount liveness, re-reads the account-scoped saved list (`getSavedResearchIds()`), and only then decides sync availability. The sync button is withheld only for a missing account or unavailable tooling, never because identity resolution is still in flight.
- A per-mount `savedRenderToken` plus `__dashboardMountEpoch` liveness guards prevent late identity answers from painting into a detached or re-rendered view.
- `runSavedSync()` awaits account resolution as well, re-checks confirmed enrolment with the preserved view access helper, and refreshes Saved after sync settles.
- A capability re-check after an already confirmed enrolment no longer tears down a mounted view (`visibleAccess()` defers during transient `checking`), which also fixed an in-flight plan-sync regression observed in `verification/dashboard-browser.mjs`.

**Executable proof:**

- Browser `M27-01`: the account scope is verified not started before opening Saved, Saved is opened directly before any Assessments visit, the server is observed receiving the saved id (`["chevening-2027"]`), identity resolves for Saved, and no page/console errors occur. Screenshot: `docs/mission27/evidence/screenshots/01-saved-first-route-sync.png`.
- Unit: `tests/mission27-regressions.test.js` pins `await awaitAccount()` before `syncButton.hidden` in `renderSaved`.
- Existing suites: `verification/dashboard-browser.mjs` passed including saved-list account scope and cross-device plan sync; `verification/journey-audit.mjs` J16 passed; `verification/mission24-student-journey.mjs` passed.

### M27-02 — Silent loss of newly saved scholarships after erasure (P1)

**Root cause:** `erasedAt` reconciliation only cleared stale local edits when the local list was not dirty; dirty stale devices merged their pre-erasure local list back into the remote state, resurrecting erased records. A blind drop would instead delete legitimate saves made after erasure on a stale device.

**Fix (client-only, server protocol untouched):**

- Added per-id local `addedAt` attribution through `recordSavedLocalChange()`, used by research-explorer save, remove, clear and bulk-clear paths.
- On an unacknowledged server `erasedAt`, keep only local ids with a valid `addedAt` strictly newer than the watermark, write the filtered list, and either acknowledge-and-settle with no write or merge only those post-erasure ids against remote with `base = null`, pushing the server's exact `erasedAt`.
- The previous `erasedAt` acknowledgement is intentionally preserved in local metadata until a write succeeds; failed writes retain dirty attribution, and a 409 retry re-reads metadata and a newer watermark.
- Concurrent local saves during PUT remain dirty with a fresh `requestId` and are merged against the committed result on the next serialized sync.

**Executable proof:** See `DATA-INTEGRITY-REPORT.md` for the full algorithm, scenario matrix and residual clock-skew note. Browser checks `M27-02-post-erasure-new-survives`, `M27-02-erased-not-resurrected`, `M27-02-later-sync-still-clean`, `M27-02-fresh-device-no-erased` passed; unit tests in `tests/saved-sync-races.test.js` cover fresh, stale, multi-device, concurrent PUT and newer-erasure conflict cases. Screenshots `02-post-erasure-new-saved.png`, `03-fresh-device-after-erasure.png`.

### M27-03 — Firebase rate-limit feedback (P2)

**Root cause:** `verificationSendFailed` with `reason: 'tooMany'` fell through to the generic delivery-failure error copy, which encouraged another send immediately and re-offered `resendVerification`.

**Fix:**

- Added EN/FA/PS cooldown title/body copy (`verificationTooManyTitle`, `verificationTooManyBody(email)`) in `src/auth-status.js`. Copy tells the student to wait a few minutes before requesting another link, and points to an earlier email's link plus "I have verified it". It avoids provider naming.
- `noticeParts()` maps `verificationSendFailed` + `reason === 'tooMany'` to a warning tone with `authCopy.tooMany` status. The `unverified` branch and the `stillUnverified` action-message branch both detect `cooldown` and expose only `checkVerification` (no resend action), while normal delivery failures still offer resend.
- A rate-limited verification check (`setAuthActionMessage({key: 'tooMany'})` from `checkVerification`) is handled explicitly: it uses the same localized cooldown title/body and warning tone, withholds resend, and keeps only `checkVerification`.

**Executable proof:** `tests/mission27-regressions.test.js` checks EN/FA/PS titles/status/body, withheld resend in the unverified notice, `stillUnverified` message and rate-limited verification-check message, and that normal network failure still offers resend. Browser `M27-03` checks the localized banner copy contains no `Firebase` and retains layout direction in EN/FA/PS with no errors, for both the send-failure notice and the rate-limited check path; screenshots `04-toomany-en.png`, `04-toomany-fa.png`, `04-toomany-ps.png`. Auth emulator/browser suites passed (see `VERIFICATION-RESULTS.md`).

### M27-04 — OCR progress (P2)

**Root cause:** While a PDF was opening, pages were rendering or OCR was running, progress text could stay on an undifferentiated "Working on your document…" message; page count and stage were not exposed, so users could not tell whether work was progressing.

**Fix:**

- `src/document-extraction.js` now emits real extraction progress events: `open` (indeterminate, before page count is known), `parse` (page count), per-page `text` work, `render` (page rendering for scan OCR) and per-page `ocr` work with the actual document page number, completed count, total pages and page count. Existing extraction limits, cancellation signal handling, page cleanup, worker termination and PDF destroy paths are preserved.
- `progressSummary()` maps raw working events to UI-visible page progress; the progress bar is indeterminate during open, 0-based until pages complete, max = actual total pages (no invented percentages; completion is only marked for real progress events).
- `src/documents.js` renders localized `renderScanPage` text for rendering, `extractOcrProgress` for OCR, and `extractProgress` for text-layer pages; open uses the localized preparing message. Cancel button stays enabled during work.

**Executable proof:** `tests/document-extraction.test.js` verifies ordered open/render/ocr progress events; `tests/mission24-document-pipeline.test.js` covers progress mapping; browser `M27-04` observes "Rendering scan page 1 of 1…" during held render, cancels and confirms `getPage/render/cleanup/destroy` happen with zero writes; then observes "Reading scan page 1 of 1…" during held OCR, cancels and confirms worker terminated, cleanup, destroy, zero writes; a third run succeeds and cleans up. Screenshot `06-ocr-render-progress.png`. Real PDF/OCR suites passed: mission24 browser, mission25 PDF regressions, document OCR integration.

### M27-05 — Password-protected PDFs (P2)

**Root cause:** PDF.js rejects encrypted PDFs with a `PasswordException`, but the extractor mapped all load failures to `invalidPdf`, telling the student the file was corrupted or unsupported.

**Fix:**

- `src/document-extraction.js` checks `error?.name === 'PasswordException'` or `error?.constructor?.name === 'PasswordException'` before the generic PDF-invalid mapping and fails with `pdfPasswordProtected`.
- `src/documents.js` adds `pdfPasswordProtected` in EN, FA and PS with instructions to remove the password or export an unlocked copy and retry, stating BursYar cannot open encrypted PDFs. Corrupted/unsupported files still use `invalidPdf`; no password bypass or security restriction was relaxed.

**Executable proof:** `tests/document-extraction.test.js` maps a PasswordException to `pdfPasswordProtected`; `tests/mission27-regressions.test.js` checks EN/FA/PS copy is distinct and localized; browser `M27-05` uses a real encrypted PDF and confirms EN/FA/PS show the password message (not invalid/unsupported), and a broken PDF in EN shows the corrupt/unsupported message (not password), with zero private writes/errors; screenshots `08-password-en.png`, `08-password-fa.png`, `08-password-ps.png`. `verification/mission25-pdf-regressions-browser.mjs` and `verification/document-ocr-integration.mjs` were updated to expect the new distinct password message and passed.

### M27-06 — Unenrolled authenticated dashboard (P2)

**Root cause:** Any signed-in account, including password accounts with unverified email and authenticated accounts not enrolled in the pilot, received the full private dashboard with Documents, Saved and Assessments actions that the server refused. This blurred email verification versus pilot enrolment.

**Fix:**

- `src/student-dashboard.js` now computes access with `capabilityOutcome(authState().capability, getAccount())` (`enrolled`, `unverified`, `not_enrolled`, `checking`, `session_expired`, `error`).
- Non-account private views render only `.dashboard-access[data-access-state]` with a localized title/body and a single public link to `#research-explorer-mount`; private tool nodes are restored to the public site before painting the panel; private nav links are hidden, while Dashboard and Account remain reachable.
- The Account route for any non-enrolled authenticated state renders only account security controls (sign-in methods, display name/security, sign out/verification check) plus `accessAccountNote`. Private profile details, privacy export and account deletion are withheld because they require confirmed pilot access. Unverified email retains its own message (`unverified`) distinct from `not_enrolled`; no authorization boundary or server capability gate was changed.
- The dashboard subscribes to auth status and re-renders when access settles. A transient `checking` during re-validation of a previously confirmed enrolled session keeps the mounted view (`visibleAccess()`) so in-flight work is not destroyed; any settled unenrolled/unverified/error/session-expired answer replaces the view immediately. Enrolled rendering is unchanged.
- Account-switch hardening: the dashboard tracks the account that owned the capability answer (`capabilityAccount`) and the account last rendered (`renderedAccount`). The transient-checking deferral applies only when both match the current account; when the account changes, private views/actions/nav are hidden immediately while the new probe runs, and the old account's enrolled answer is never reused. Identity and account-change handlers also re-render the access boundary (instead of refreshing private personal details) whenever the new account is not yet confirmed enrolled.
- Added nine localized keys in `src/dashboard-copy.js` (EN/FA/PS) and `.dashboard-access*` styling in `src/student-dashboard.css`.

**Executable proof:** `tests/mission27-regressions.test.js` checks copy parity/localization (including no `پوهنتون` in FA), capability outcomes, source gating patterns, public-only access panel link, and hidden private nav. Browser `M27-06` checks unverified and not-enrolled accounts have zero private writes, distinct access state/copy, no private workspace actions, and open Account route shows only security + access note; account-switch checks verify an enrolled → closed-pilot switch on Saved and Account routes hides private controls/details during `checking` and after `not_enrolled` settles, with zero writes/errors; screenshots `05-unverified-account.png`, `05-not_enrolled-account.png`. Auth browser/emulator/mission22 suites, workspace visual (32 scenes), dashboard browser and journey audit passed.

### M27-07 — UI, localization and verified return-URL polish (P3)

**Root cause and fixes:**

1. **RTL button spacing:** preview action buttons lived as loose inline controls, producing unequal/RTL-collapsed spacing. `src/documents.js` wraps them in `.document-preview-actions`; `src/style.css` uses `display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-block-start:8px`. Browser checks measured a consistent ≥6px gap in FA/PS RTL and two actions inside the shared wrapper in EN.
2. **Singular/plural PDF page labels:** provenance, partial, empty-page and summary copy had hard-coded English plural phrases. Added localized page-word helpers and tokens (`{totalWord}`, `{pageWord}`, `{aux}`, `{be}`); English now says "1 of 1 page"/"2 of 2 pages"; Pashto distinguishes selected/total oblique forms; Persian uses `صفحه`. The English verb tokens `{be}`/`{aux}` are supplied only for English copy; the Pashto empty-page sentence is localized (`... متن ونه لرل او خالي پاتې شوې.`) and neither Persian nor Pashto renders English `is/are/was/were`. Browser checks verified "Extracted 2 of 2 pages (2 text layer, 0 OCR)." and localized FA/PS singular provenance; unit checks render FA/PS empty-page sentences and assert no English verbs; screenshots `07-preview-fa-rtl.png`, `07-preview-ps-rtl.png`.
3. **Duplicated preview notice:** the preview already renders `t.previewNote` once; opening the preview also copied it into the live status region. Removed the `status.textContent = t.previewNote` duplication. Browser check counts one notice in document text and none in status; `verification/document-ocr-integration.mjs`, `verification/mission24-document-pipeline.test.js` and `verification/mission25-pdf-regressions-browser.mjs` were updated for the non-duplicated status/preview signal and passed.
4. **Verified return-URL:** `src/auth-host.js` exposes the registered `hosts` list; `src/auth.js` passes it into `actionCodeSettings()`. `src/auth-email.js` validates the origin URL, rejects credentials/userinfo, requires the host to be present in the registered `hosts` list for every protocol (including HTTPS and both loopback forms), and allows HTTP only for a registered loopback host (the old `authorized` flag alone no longer authorizes a host, and unregistered loopback is not accepted). No authorized domain or redirect target was broadened. Browser `M27-07-verified-return-url` confirmed: registered loopback succeeds with `/#dashboard/account`, foreign host with `authorized:true` returns nothing, credentialed URL returns nothing, unregistered HTTPS-localhost and HTTP-127.0.0.1 loopback return nothing, and insecure remote HTTP returns nothing. `tests/auth-email.test.js` pins the same matrix.

**Localization coordination:** All new/changed EN/FA/PS copy keys are listed in `INTEGRATION-HANDOFF.md` for Mission 31 review. FA copy uses `دانشگاه` where university is referenced and contains no `پوهنتون`; PS uses `پوهنتون` where appropriate.

## Residual items

- Mission 26 report attachment missing (evidence-basis limitation above).
- Mission 31 coordination is documented but cannot be marked reviewed without the Mission 31 owner/branch.
- Hosted/live-environment verification was not performed (explicitly constrained: no redeploy, no active review backend modification, no production changes). Browser/emulator evidence is local, synthetic, and mocked-auth unless noted; see `VERIFICATION-RESULTS.md`.
- Clock-skew caveat for post-erasure attribution noted in `DATA-INTEGRITY-REPORT.md`; a server-side erased-id ledger would need an approved backend change and was not attempted.
