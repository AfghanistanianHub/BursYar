# Mission 24 Functional and UX Audit

Date: 2026-12-21 (UTC)
Baseline: `c4eced64252a003a3484b71758d015b28d2d4562` (`security/mission22-hosted-auth-remediation`, includes Mission 22 code commit `cba6f2a3f444b56cf54dbaa990ad607da8f7a325`)
Mission 24 branch: `mission24/functional-remediation`
Implementation commit: `f53b23d60b69d6215dc8711e5ad566ab39bea01e`
Live review backend: `https://bursyar-release-review.onrender.com` (`fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`, deployment `dep-dckq6qe1egvs73aj74cg`)

This audit covers the functionality and accessibility that could be exercised against the real local frontend, real local API engine and Firebase Auth emulator. The protected hosted preview could not be inspected interactively because Vercel protection returns `302` to SSO for every unauthenticated request. Hosted status is recorded in [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md) and [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md). Mission 24 did not treat green local tests as proof of a hosted student journey.

## Surfaces and controls inspected

| Surface | Controls / states exercised | Evidence |
| --- | --- | --- |
| Public entry, header and language selector | Skip link, language switch EN / FA / PS, direction changes, hero CTAs, in-page anchors, analysis disclosure, sample walkthrough | `test:browser` 15 cases; `test:journey` 40 checks; `test:mission24-widths` 27 cases |
| Account panel and auth feedback | Register, verification banners, resend, sign-in, sign-out, reset dialog, account linking / collision copy, inline Google-preview note, retry on slow/failed capability, network error copy | `test:auth-emulator`, `test:auth-browser`, `test:auth-mission22-browser`, `test:ai-consent-browser`, `auth-linking-browser.mjs`, `tests/mission22-auth-status.test.js` |
| Document panel (guest) | Disabled upload with sign-in guidance, in-panel sign-in recovery, localized message, no data write | `test:journey` G01–G07, L-fa, L-ps; `test:browser` |
| Document upload and extraction | Consent, TXT / PDF / PNG / JPEG input, paste-text fallback, page selection, invalid page selection, progress text/progress element, cancel, empty extraction/manual transcription, preview and discard | `test:mission24-browser` (5 cases), `test:mission24-journey` (steps 05–07), `test:journey` J07–J07f, `tests/mission24-document-pipeline.test.js` |
| Document reader and evidence review | Saved document selection, opening reader, source text, page provenance, partial notice, claim decisions accept/correct/reject, missing-field notice, public-page reference check, guided field mapping, reassess action, delete confirmation, duplicate notice | `test:mission24-journey` (06, 07, 11, 18, 19), `test:journey` J07d/J07f/J15, `test:browser`, `test:mission24-browser` |
| Profile workspace | Profile fields, consent, save, reload, server-declared facts, document-derived GPA preservation and removal, load profile action | `test:mission24-journey` (07–08, 17–18), `test:journey` J09, `test:browser` |
| Scholarship discovery, eligibility and sources | Scholarship list, official source links, deterministic eligibility, hypothetical score comparison, model-analysis unavailable/offline fallback, source/evidence inspection | `test:mission24-journey` (09–11), `test:journey` J10–J12/J22, `npm test`, `test:evaluation` |
| Saved scholarships, plan and tasks | Save scholarship sync, preparation plan generation, add task, complete task, reload, clear saved items | `test:mission24-journey` (12–17), `test:journey` J13/J16/J16b, `test:browser` |
| Dashboard | Dashboard entry, documents / saved / assessments / account routes, deep-link reload, account export/delete actions, sign-out return to public site | `test:journey` J14–J21, G06/G06b, `test:mission24-journey` (15–19) |
| Responsive layout and RTL/LTR | Nine widths × three languages; home, documents form and document reader; LTR page-number input inside RTL panels; overflow check | `test:mission24-widths` 27/27 cases |

## Responsive and accessibility results

- Required widths tested: 320, 360, 390, 430, 768, 1024, 1280, 1440, 1920 px.
- Languages tested at every width: English (`lang=en`, `dir=ltr`), Dari (`lang=fa`, `dir=rtl`), Pashto (`lang=ps`, `dir=rtl`).
- For every combination: no horizontal document overflow on home, documents form or seeded document reader; page-selection input stays `direction: ltr`; documents section direction matches language; axe WCAG 2 A/AA rule set reports 0 violations; two seeded document claims with page provenance are visible. Raw report: [evidence/raw/mission24-widths.json](evidence/raw/mission24-widths.json). Screenshots: [evidence/screenshots/widths/](evidence/screenshots/widths/).
- Existing `test:browser` passed 15/15 cases (EN/FA/PS × 5 widths) with axe checks after the final frontend changes. `test:auth-browser` recorded 24 axe scans in its earlier run; `test:mission24-journey` recorded 0 axe WCAG A/AA violations on the final dashboard view and 0 page or console errors.
- Automated accessibility checks do not replace manual screen-reader testing. Manual screen-reader testing of the new PDF controls, live progress, partial-extraction notices and provenance text remains outstanding (see [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md)).

## Defects found and fixed in Mission 24

| ID | Severity | Summary | Status | Evidence |
| --- | --- | --- | --- | --- |
| M24-D01 | High | PDF upload rejected every file over 5 pages (`PDFs must have 1 to 5 pages`). | Fixed: 1–50 pages accepted, 51 rejected explicitly. | `tests/mission24-document-pipeline.test.js`, `verification/local-pdf-browser.mjs`, `test:mission24-browser` case `fifty-page-pdf-ui` |
| M24-D02 | High | 5 MB binary cap, 12 KB extracted-text cap and 56 KB backend JSON body cap blocked multi-page academic documents. | Fixed: 20 MiB binary, 48 KB extracted PDF/image text (TXT remains 12 KB), 160 KiB document body cap; never truncated. | `tests/mission24-document-pipeline.test.js`, `test:production-gate` (local script), `test:mission24-browser` case `legacy-backend-guidance` |
| M24-D03 | High | No page selection, no explicit partial-extraction state and no page-level evidence provenance. | Fixed: page selection (`2-4, 8`, Persian/Arabic digits), explicit partial notice, per-page provenance stored and validated, claims carry `sourcePage`. | `test:mission24-browser` cases `page-selection-partial-provenance`, `invalid-page-selection`; `test:mission24-journey` steps 06–07; pipeline tests |
| M24-D04 | High | No real extraction progress or cancellation during PDF OCR/reading. | Fixed: page-level progress, cancel button kept enabled under busy state, AbortSignal cancellation releases page/canvas/worker and writes nothing. | `test:mission24-browser` case `progress-and-cancellation`; pipeline cancellation tests |
| M24-D05 | High | Review storage had no review/production namespace separation and the live review service stored SQLite under `/tmp`. | Code and additive migration prepared; live deployment pending owner approval. | `tests/mission24-review-storage.test.js`; [PERSISTENT-STORAGE.md](PERSISTENT-STORAGE.md) |
| M24-D06 | Medium | Backend document POST body limit was 56 KB, below what a 48 KB extracted document needs after JSON encoding. | Fixed: `MAX_DOCUMENT_BODY = 160 * 1024` while still bounding requests. | pipeline test `document HTTP API accepts JSON above the legacy 56 KB body cap...` |
| M24-D07 | Medium | Page-selection parser accepted trailing/double commas instead of rejecting malformed input. | Fixed: strict list/range parser rejects empty segments and invalid pages. | pipeline test `parsePageSelection supports lists, ranges, Persian digits and rejects invalid input` |
| M24-D08 | Medium | New progress live region added a second `role=status` before the main document status, so existing selectors and assistive technology could read stale progress as the operation status. | Fixed: progress text keeps `aria-live="polite"` and `aria-atomic="true"` without a duplicate `role=status`; the main status remains the single `role=status` in the form flow. | `test:journey` J08; `test:mission24-browser`; `test:mission24-widths` |
| M24-D09 | Medium | Document reader buttons rendered while the enclosing save/open busy lock was still refreshing the library; an immediate click was silently dropped because `busy()` returns while in flight. | Fixed: reader buttons stay disabled until the busy lock is released. | `test:journey` J08; `test:mission24-journey` step 07; `test:mission24-browser` |
| M24-D10 | Medium | Copy, OCR pipeline documentation and translation review register still stated the old 5-page / 5 MB / 12 KB limits and did not list new strings. | Fixed: EN/FA/PS copy, README, `docs/OCR-PIPELINE.md`, and 24 pending rows in `docs/TRANSLATION-REVIEW.json`. | `git diff`, `npm test` translation parity tests |

Open unresolved defects, blocked hosted verification and owner decisions are tracked in [DEFECT-REGISTER.md](DEFECT-REGISTER.md) and [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md).

## Scope limits and observations

- **No redesign:** Mission 16/19/21 visual identity and layout primitives were preserved. New controls reuse existing document panel styles and native `<progress>`; no CSS redesign was performed.
- **Hosted preview not interactively audited:** `https://bursyar-git-security-mission22-hos-dea21f-afghan-hub-s-projects.vercel.app/` and the Mission 24 preview still return `302` to Vercel SSO without an authorized session. Buttons, auth outcomes and persistence on the hosted origin therefore remain unverified until an authorized owner/reviewer session and synthetic pilot account exist.
- **Hosted backend out of date:** the live review backend is still `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` with `/tmp` SQLite. The build in this branch expects the new backend for 48 KB extracted text and review-scoped storage; the frontend shows localized `backendTextLimit` guidance when the old 12 KB server limit rejects a save, and allows selecting fewer pages.
- **Legacy browser harness warnings:** `verification/browser.mjs` routes only documents/profile/source/scholarships/evaluate/family API paths; `/api/qualification` and `/api/language` fall through Vite's dev proxy to `127.0.0.1:8080` and log `ECONNREFUSED` in that mocked harness. All 15 cases pass and the panels fail closed as unavailable offline; Vercel preview rewrites send those routes to the review backend. This is a harness observation, not a product regression.
- **Manual screen reader testing outstanding:** axe/WCAG checks are automated and do not prove screen-reader usability of progress, cancellation, partial extraction or RTL mixed-direction notices.
- **Translations:** new FA/PS strings are registered as `PENDING` in `docs/TRANSLATION-REVIEW.json` (285 pending rows total); no native-speaker approval is claimed.
