# Mission 24 End-to-End Results

Date: 2026-12-21 (UTC)
Baseline: `c4eced64252a003a3484b71758d015b28d2d4562`
Branch: `mission24/functional-remediation`
Implementation commit: `63e9addd039366ae9a53d259fa089b97cdeb9bde` (post-audit fixes; earlier Mission 24 implementation `f53b23d60b69d6215dc8711e5ad566ab39bea01e`)

## What was actually executed

The complete student journey ran in a real browser against:

- The real Firebase Auth emulator (synthetic accounts, synthetic verification OOB code, server-granted synthetic pilot claim).
- The real Vite frontend (`src/`) and real local HTTP engine (`engine/http.js`) with a persistent SQLite `DocumentStore` in a temporary test directory that survived a backend process restart.
- The real local PDF.js extraction path with a synthetic 6-page academic PDF; no mocked document extraction.
- Synthetic data only; no external AI provider, no paid inference, no live student records, no hosted preview.

The mode recorded in raw evidence is `LOCAL_REAL_AUTH_EMULATOR_REAL_ENGINE_PERSISTENT_SQLITE_SYNTHETIC_DATA` with `hostedPreviewTested: false` and `liveGoogleSignInVerified: false`. **This is not evidence that the protected hosted preview journey works.** Hosted execution remains blocked by Vercel SSO, lack of authorized hosted synthetic accounts/claims, the review backend pinned to the Mission 22 origin, and the live review backend's ephemeral storage. See [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md) and [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md).

## Full student journey (`npm run test:mission24-journey`)

Result: **21 journey checks passed**, 0 page/console errors, 0 axe WCAG A/AA violations on the final dashboard view. Raw report: [evidence/raw/mission24-student-journey.json](evidence/raw/mission24-student-journey.json); log: [evidence/raw/logs/mission24-student-journey.log](evidence/raw/logs/mission24-student-journey.log); journey screenshots (22 PNGs, plus 9 PDF UI PNGs at the same level and auth screenshots in `evidence/screenshots/auth/`): [evidence/screenshots/](evidence/screenshots/).

| Step | Result (from raw report) | Screenshot |
| --- | --- | --- |
| 01 Open public student entry | Pass — public student entry rendered (local preview entry, protected deployment verified separately by SSO probe) | [m24-journey-01-open.png](evidence/screenshots/m24-journey-01-open.png) |
| 02 Register email account | Pass — Firebase synthetic account created, `emailVerified=false` | [m24-journey-02-register.png](evidence/screenshots/m24-journey-02-register.png), [m24-journey-02-registered-unverified.png](evidence/screenshots/m24-journey-02-registered-unverified.png) |
| 03–04 Verify email and establish authorized pilot access | Pass — verification email applied via emulator OOB link; `/api/me` confirms verified synthetic enrolled account (steps 03 and 04 combined in report) | [m24-journey-03-verified-enrolled.png](evidence/screenshots/m24-journey-03-verified-enrolled.png) |
| 05 Upload six-page academic PDF | Pass — 6-page PDF extracted locally (not 1–5 limited); preview provenance `Extracted 6 of 6 pages (6 text layer, 0 OCR).` | [m24-journey-05-select-pdf.png](evidence/screenshots/m24-journey-05-select-pdf.png), [m24-journey-06-pdf-preview.png](evidence/screenshots/m24-journey-06-pdf-preview.png) |
| 06 Extract and review document information | Pass — 2 claims with page-level provenance: Degree page 1, GPA (value, scale) page 4 | [m24-journey-06-review-claims.png](evidence/screenshots/m24-journey-06-review-claims.png) |
| 07 Correct uncertain extracted field | Pass — GPA corrected 3.1→3.6 before save; server fact `gpa=3.6/4 user_declared/not_verified`; review history source pages 1 and 4 | [m24-journey-07-correct-field.png](evidence/screenshots/m24-journey-07-correct-field.png), [m24-journey-07-corrected-saved.png](evidence/screenshots/m24-journey-07-corrected-saved.png) |
| 08 Save student profile | Pass — profile saved; `targetDegree=master user_declared/not_verified/confirmed_by_user`; document GPA retained | [m24-journey-08-profile-saved.png](evidence/screenshots/m24-journey-08-profile-saved.png) |
| 09 Find a scholarship | Pass — 13 scholarship references rendered; 13 official source links available | [m24-journey-09-find-scholarship.png](evidence/screenshots/m24-journey-09-find-scholarship.png) |
| 10 Evaluate eligibility | Pass — deterministic eligibility result shown for synthetic reviewed scholarship | [m24-journey-10-eligibility.png](evidence/screenshots/m24-journey-10-eligibility.png) |
| 11 Inspect official sources and evidence | Pass — document reader shows 6-page evidence provenance; public reference cross-check states it does not authenticate the individual document; 13 official source links | [m24-journey-11-sources-evidence.png](evidence/screenshots/m24-journey-11-sources-evidence.png) |
| 12 Save scholarship | Pass — saved `chevening-2027` with `aria-pressed=true`; queued for account sync | [m24-journey-12-save-scholarship.png](evidence/screenshots/m24-journey-12-save-scholarship.png) |
| 13 Generate preparation plan | Pass — saved scholarship synced (1 id); preparation plan card rendered for synthetic program; 0 generated barrier steps | [m24-journey-13-plan.png](evidence/screenshots/m24-journey-13-plan.png) |
| 14 Add and complete personal task | Pass — task `Portfolio PDF` completed and synced to account | [m24-journey-14-task-done.png](evidence/screenshots/m24-journey-14-task-done.png) |
| 15 Reload browser | Pass — full reload restored signed-in session, preparation plan and completed task | [m24-journey-15-reload.png](evidence/screenshots/m24-journey-15-reload.png) |
| 16 Sign out, restart backend, sign in again | Pass — signed out through UI; backend restarted on same SQLite file; signed in again with email/password in fresh browser context | [m24-journey-16-signed-in-again.png](evidence/screenshots/m24-journey-16-signed-in-again.png) |
| 17 Confirm authorized data preserved | Pass — after fresh-context sign-in + backend restart: profile target degree master, GPA 3.6/4; 1 document; 1 saved scholarship; task `Portfolio PDF=done` | [m24-journey-17-data-preserved.png](evidence/screenshots/m24-journey-17-data-preserved.png) |
| 18 Delete synthetic document | Pass — deleted after explicit second confirmation; GET returns `404`; derived GPA removed; user-owned target degree retained | [m24-journey-18-delete-confirm.png](evidence/screenshots/m24-journey-18-delete-confirm.png), [m24-journey-18-deleted.png](evidence/screenshots/m24-journey-18-deleted.png) |
| 19 Verify deletion and account isolation | Pass — second synthetic account (`student.journey.other@example.test`) sees no documents, empty profile and no saved scholarships; direct fetch of first account's document returns `404` | [m24-journey-19-isolation.png](evidence/screenshots/m24-journey-19-isolation.png) |
| 20 Accessibility and console errors | Pass — 0 axe WCAG A/AA violations on final dashboard view; 0 page/console errors across journey | — |

## Additional Mission 24 browser evidence

### PDF page selection, 50-page limit, progress/cancellation and legacy backend (`npm run test:mission24-browser`)

Result: **6/6 cases passed**; raw report [evidence/raw/mission24-pdf-ui.json](evidence/raw/mission24-pdf-ui.json); log [evidence/raw/logs/mission24-pdf-ui.log](evidence/raw/logs/mission24-pdf-ui.log).

- `page-selection-partial-provenance` — 10-page PDF, selection `2-4, 8`; 4 of 10 pages saved with explicit partial notice; claims mapped to pages 2 and 4; stored `selectedPages=[2,3,4,8]`. Screenshots: [m24-pdf-partial-preview.png](evidence/screenshots/m24-pdf-partial-preview.png), [m24-pdf-partial-reader.png](evidence/screenshots/m24-pdf-partial-reader.png).
- `invalid-page-selection` — out-of-range page 11 rejected with localized guidance; zero writes. Screenshot: [m24-pdf-invalid-selection.png](evidence/screenshots/m24-pdf-invalid-selection.png).
- `fifty-page-pdf-ui` — real 50-page PDF extracted through UI/PDF.js; preview shows 50 of 50 pages, no partial notice; discarded without write. Screenshot: [m24-pdf-50-pages-preview.png](evidence/screenshots/m24-pdf-50-pages-preview.png).
- `progress-and-cancellation` — sparse selection `2, 8, 9` showed the document page against the 10-page total (page 2 then page 8 of 10); progress bar max/value matched; cancel stayed enabled; cancellation stopped extraction, hid controls and wrote nothing. Screenshots: [m24-pdf-progress-cancel.png](evidence/screenshots/m24-pdf-progress-cancel.png), [m24-pdf-cancelled.png](evidence/screenshots/m24-pdf-cancelled.png).
- `legacy-backend-guidance` — 21,440-byte extraction rejected by simulated legacy 12 KB backend; localized hint shown; selecting pages 1–3 saved with explicit partial provenance. Screenshots: [m24-pdf-backend-limit.png](evidence/screenshots/m24-pdf-backend-limit.png), [m24-pdf-fewer-pages-saved.png](evidence/screenshots/m24-pdf-fewer-pages-saved.png).
- `edited-preview-provenance` — length-changing correction in the editable preview showed the localized provenance-cleared notice, saved successfully, and stored no stale `pageProvenance` or page-number claims. Screenshot: [m24-pdf-edited-provenance.png](evidence/screenshots/m24-pdf-edited-provenance.png).

### Responsive and accessibility matrix (`npm run test:mission24-widths`)

Result: **27/27 combinations passed** (9 required widths × 3 languages: 320, 360, 390, 430, 768, 1024, 1280, 1440, 1920; EN/FA/PS). For home, documents form and document reader: no horizontal overflow, axe 0 violations, LTR page-number input inside RTL panels, correct `lang`/`dir`, 2 seeded claims with provenance visible. Raw report: [evidence/raw/mission24-widths.json](evidence/raw/mission24-widths.json); log: [evidence/raw/logs/mission24-widths.log](evidence/raw/logs/mission24-widths.log); screenshots: [evidence/screenshots/widths/](evidence/screenshots/widths/).

## Required and additional test suites

Final runs on the implementation branch; raw logs are under [evidence/raw/logs/](evidence/raw/logs/), and journey-audit JSON is at [evidence/raw/journey-audit.json](evidence/raw/journey-audit.json).

| Command / check | Result | Raw evidence |
| --- | --- | --- |
| `npm test` | 1221 tests: **1216 pass, 0 fail**, 5 skipped (pre-existing platform/feature skips) | `logs/npm-test.log` |
| `npm run build` | Passed (`dist/` built) | `logs/build.log` |
| `npm run test:evaluation` | 60 checks, `passed: true` (offline fixtures; no live Meta claim) | `logs/test-evaluation.log` |
| `npm run test:evaluation:kit` | 5 pass, 0 fail | `logs/test-evaluation-kit.log` |
| `npm run check:research` | Passed (all shipped rows within provenance window as of 2026-12-21) | `logs/check-research.log` |
| `npm run test:emulator` | 58 checks passed (Auth + Firestore emulators, fake model) | `logs/test-emulator.log` |
| `npm run test:auth-emulator` | 40 checks passed (synthetic Auth emulator accounts) | `logs/test-auth-emulator.log` |
| `npm run test:auth-browser` | 102 checks, 39 screenshots, 24 axe scans, passed (EN/FA/PS phone/desktop) | `logs/test-auth-browser.log` |
| `npm run test:auth-mission22-browser` | 37 checks, 20 screenshots, passed (4 scenarios × EN/FA/PS) | `logs/test-auth-mission22-browser.log` |
| `npm run test:ai-consent-browser` | 48 checks, 11 screenshots, passed (consent states, no external provider) | `logs/test-ai-consent-browser.log` |
| `npm run test:browser` | 15/15 cases passed (EN/FA/PS × 5 widths; harness-side Vite proxy `ECONNREFUSED` warnings for unintercepted `/api/qualification` and `/api/language` are documented in [FUNCTIONAL-AUDIT.md](FUNCTIONAL-AUDIT.md), not failed cases) | `logs/test-browser.log` |
| `npm run test:ocr` | **OCR REAL-INTEGRATION PASSED** (scanned/text PDFs, PNG/JPEG, Dari/Pashto OCR, corrupt/encrypted/oversize/51-page rejection, lost-response retry, 409 conflict, reload persistence, no third-party requests) | `logs/test-ocr.log` |
| `npm run test:journey` | 40 passed, 0 failed, 4 observations; 0 console errors | `logs/test-journey-audit.log` |
| `node verification/auth-linking-browser.mjs` | 36 checks passed (EN/FA simulated linking outcomes) | `logs/auth-linking.log` |
| `node verification/local-pdf-browser.mjs` | Passed: real PDF.js 1/5/6/10/20/50 pages, EN/FA/PS, selection/provenance, rotated pages, >48 KB rejection, 50-page cap/51 rejection, zero external requests | `logs/local-pdf-browser.log` |
| `node verification/document-production-gate-browser.mjs` | **PRODUCTION GATE PASSED**: built bundle under deployment CSP, TXT + text PDF + scanned PDF OCR + image OCR, first-party OCR assets, zero third-party requests, CSP clean, corrupt/oversize/51-page/wrong-type rejected without writes | `logs/production-gate.log` |
| `npm run test:mission24-journey` | 21 journey checks passed | `logs/mission24-student-journey.log` |
| `npm run test:mission24-browser` | 6 cases passed | `logs/mission24-pdf-ui.log` |
| `npm run test:mission24-widths` | 27 cases passed | `logs/mission24-widths.log` |
| `node verification/auth-experience-browser.mjs` / Mission 22 suites | See rows above; Mission 24 did not weaken auth | — |

## Success criterion assessment

The local journey demonstrates the implemented product path: a synthetic student can register, verify email, obtain a server-authoritative synthetic pilot claim, upload a multi-page PDF (6 pages), review page-level information, correct a field, save a profile, find a scholarship, evaluate eligibility, inspect sources/evidence, save the scholarship, generate a plan, add/complete a task, reload, sign out, survive a backend restart and fresh-context sign-in, delete a document and remain isolated from another account.

**The hosted success criterion is not yet demonstrated.** A real student on the protected preview cannot yet be claimed to complete this journey until the blockers in [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md) are cleared: Vercel SSO access for verification, authorized hosted synthetic account(s), review backend redeploy with the Mission 24 origin/commit, and persistent review storage applied with owner approval. CI or local tests alone are not treated as proof of the hosted result.
