# Capability matrix

What the product actually does, what proves it, and what is still missing. A
component existing is not evidence: each row names the check that exercised the
capability end to end, or says plainly that nothing did.

Statuses: **Fully implemented and verified** · **Implemented but partially
verified** · **Incomplete** · **Externally blocked** · **Outside approved scope**.

> The counts below are historical baselines from 2026-11-27 and the earlier
> 2026-11-30 persona batch. The current integrated candidate (`5e0f984`, merge
> `cf60eba`) is measured in [`docs/RELEASE-READINESS.md`](RELEASE-READINESS.md):
> 811 tests, 60 evaluation checks, 19 intelligence checks, seven persona APIs
> and 27 rendered persona screenshots. Live infrastructure remains blocked; the
> readiness matrix states exactly which claims are local, emulator-only or
> unverified.

| # | Capability | Status | Implementation | Verification | Residual gap |
| --- | --- | --- | --- | --- | --- |
| 1 | Student onboarding | Implemented but partially verified | Guided entry with three routes (find / check / prepare), task-route hash handling, header account control, dashboard entry after sign-in (`src/main.js`, `src/task-routes.js`, `src/dashboard-route.js`) | `verification/browser.mjs` 15/15 cases across 3 languages × 5 widths; `npm run test:workspace` restores a real emulator session and lands on the dashboard | The live Google popup/redirect round trip needs the owner's Firebase project; only the emulator IdP is exercised here |
| 2 | Profile management | Implemented but partially verified | Consent-gated profile form with per-field provenance (`src/profile-form.js`), academic evidence form (`src/academic-evidence-form.js`), `GET/POST /api/profile`, reviewed-document facts written with `not_verified` | `tests/profile-schema-regression.test.js`, `tests/academic-evidence-ui.test.js`, engine tests in `tests/documents.test.js`; rendered in workspace scenes `02`, `04b`–`04d` | Persistence across a live hosted reload is owner-blocked (same account as #1) |
| 3 | Document processing | Fully implemented and verified | TXT, text PDF, scanned PDF, PNG/JPEG with local OCR, manual transcription, guided mapping, unsupported/corrupt/encrypted/oversize/too-many-pages rejection, replacement, deletion, lost-response retry, conflicting claims, duplicate copies (`src/documents.js`, `src/document-extraction.js`, `src/pdf-runtime.js`, `src/ocr-runtime.js`, `engine/documents.js`) | `verification/document-ocr-integration.mjs` (real PDF.js and self-hosted Tesseract, no mocks) covers 19 numbered cases; `npm run test:workspace` scenes `02`–`04d` cover conflict, duplicate and deletion through the authenticated UI; `tests/documents.test.js` 12/12 including the duplicate marker | Nothing known |
| 4 | Evidence review | Fully implemented and verified | Claim fieldsets with the cited source line, extraction-method label, accept/correct/reject decisions, guided field mapping tied to document lines (`src/documents.js`) | Workspace scenes `03`, `03b`, `04`; `verification/document-review-browser.mjs`; `tests/document-mapping.test.js` | Nothing known |
| 5 | Eligibility assessment | Fully implemented and verified | Local rule assessment against the reviewed catalog, `unknown` when coverage is incomplete, cited requirement kept beside the verdict (`src/local-workflow.js`, `engine/eligibility.js`, `engine/default-catalog.js`) | Workspace scene `05b` (result states `Missing, conflicting or unsupported evidence`, keeps the excerpt, says `Unknown is not a rejection`); `tests/local-workflows.test.js`, `tests/pathfinder-assessment.test.js`; `npm run test:evaluation` 60 offline checks | The AI-assisted analysis path is cost-gated and deliberately not exercised; the local path is the verified one |
| 6 | Scholarship matching | Implemented but partially verified | Country/level/funding facets, confirmed-only fee and no-IELTS filters that fail closed, past-deadline handling, search normalisation for fa/ps keyboard forms (`src/research-catalog.js`) | `tests/research-catalog.test.js` 17/17; `verification/research-browser.mjs` | There is no eligibility-based matching because no shipped row has reviewed eligibility; the card now says so instead of implying a match (see #7) |
| 7 | Scholarship discovery | Fully implemented and verified | 12 research leads with official HTTPS sources, check date, provenance, freshness state, deadline state, and now an explicit Afghan-eligibility position per card (`src/research-explorer.js`, `src/research-catalog.js`, `src/research-data.js`) | `npm run check:research`: 12 rows, 0 overdue, structural gate passes as of 2026-11-27; `verification/research-browser.mjs`; rendered `en`/`fa` in `verification/artifacts/research/` | Every row still needs a re-read before this code ships again; the recheck window is earned per provenance (14 days automated, 30 days human) |
| 8 | Saved opportunities | Fully implemented and verified | Public IDs only in local storage, saved list on the dashboard, JSON export (`src/research-catalog.js`, `src/student-dashboard.js`) | Workspace scenes `06`, `06b`, `14`; `tests/research-catalog.test.js` export tests | Nothing known |
| 9 | Application readiness | Implemented, verified locally against the account service | A durable application record per reviewed assessment: every requirement keeps its three-valued status, quoted source line, action, required evidence and preparation steps; the record also carries a student-set status (`preparing` / `submitted by you` / `admission confirmed by you`), a recorded deadline (copied from the reviewed source or typed by the student, never estimated), notes, an append-only history and a previous-evaluation delta. Records live on the device for offline use and in the account's private owner snapshot, with per-plan version CAS, request-id idempotency, tombstones, a three-way merge and an outbox; the v1 device format migrates once and the old bytes are kept. Deadlines order the list; passed and soon dates are flagged without claiming an opportunity closed (`engine/plan-record.js`, `engine/documents.js`, `engine/http.js`, `src/assessment-plan.js`, `src/plan-record.js`, `src/plan-store.js`, `src/plan-sync.js`, `src/plan-details.js`, `src/student-dashboard.js`; contract in `docs/APPLICATION-PLANS.md`) | `tests/assessment-plan.test.js` (10), `tests/plan-record.test.js` (10), `tests/plan-store.test.js` (12), `tests/plan-sync.test.js` (9), `tests/plans-api.test.js` (7); `verification/dashboard-browser.mjs` records deadline/status/note, reloads, opens a second browser context and reads the record from the account, syncs step changes both ways, observes the deletion tombstone, axe at 320/1280; `verification/dashboard-visual.mjs` 108 shots; `npm run test:workspace` 27 scenes; `tests/plan-guidance.test.js` (7), `tests/plan-deletion-durability.test.js` (10, including replay integrity), `tests/document-reader-history.test.js` (2); `verification/persona-journeys.mjs` (7 personas, API chain) and `verification/persona-browser.mjs` (7 browser journeys, 27 shots) | Live Supabase write from the deployed backend not exercised (needs deploy + server credential); no background or automatic reassessment; the reviewed catalog still holds a single programme, so a plan can only be built from that source; plan storage is capped at 200 KiB for all live plans together and tombstones are kept 30 days (`tests/plan-storage-limits.test.js`), while per-owner watermarks (`plan_meta`) refuse stale creates so deletion does not depend on retention alone |
| 10 | PathFinder guidance | Fully implemented and verified | Next actions derived from the assessment, localized, with provenance preserved and no completion claimed without evidence (`src/gap-actions.js`) | Workspace scene `05b` (`Next: obtain missing documents` in `#next-actions`); `tests/pathfinder-assessment.test.js`, `tests/pathfinder-language.test.js`, `tests/pathfinder-provenance.test.js` | Nothing known |
| 11 | Document verification | Externally blocked | Panel, issuer selector, request list, provider outage state (`src/verifications.js`, `engine/verification-providers.js`) | Only the unavailable state is verified locally: workspace scene `07` asserts the honest outage copy, the saved document staying selectable, and no sign-in wording; `tests/verification-api.test.js`, `verification/emulator.mjs` 58 checks for rules and isolation | No issuing-organisation integration or credentials exist, so no verification can actually be performed; `/api/verifications` answers 503 by design |
| 12 | Language record | Fully implemented and verified locally | The private profile's accepted language tests (IELTS Academic, TOEFL iBT, Duolingo, Cambridge) with original scales, overall and section scores, sitting date and cycle position, certificate claim and review status, waiver and conditional-offer evidence, conflicting claims, the reviewed policy and localized guidance. The server assembles the record and decides the verdict (`engine/language-profile.js`, `GET /api/language?policy=`); the browser selects a reviewed policy and never converts a score or applies an exemption (`src/language-profile.js`) | `tests/language-profile.test.js` 9/9 (policy assembly, conflicts, cycle, missing evidence, trilingual parity) plus policy dispatch and fail-closed declarations in `tests/integration-contracts.test.js`; all seven personas assert the panel in `verification/persona-browser.mjs`, including the disputed-record conflict; rendered matrix covers en/fa/ps × 320–1920px | A test result stays user-declared until the review flow accepts it; no issuer check, real admissions decision or live account write exists. Dari/Pashto copy awaits fluent review |
| 13 | Account and privacy management | Implemented but partially verified | Sign out, language switch, per-document delete, download all data, delete all data with double confirmation (`src/student-dashboard.js`) | Engine/API: `tests/verification-api.test.js` and `tests/remote-documents.test.js` exercise `/api/export` and `/api/erase` including failure and retry states; rendered buttons and the destructive-vs-primary styling are asserted in workspace scene `08`; per-document deletion is exercised in `04d` and `verification/document-library-browser.mjs` | The export download and the delete-all confirmation have not been clicked through in a rendered browser (the harness has no hosted account to delete); that remains owner acceptance |

## How this matrix was produced

- Every "verified" claim names a check that ran in this workspace on 2026-11-27.
  `npm test` is 705/705; `npm run test:workspace` is
  27 scenes with 0 axe violations, 0 overflow and 0 unexpected errors;
  `verification/document-ocr-integration.mjs`, `verification/research-browser.mjs`,
  `verification/dashboard-browser.mjs` and `verification/dashboard-visual.mjs`
  (108 rendered shots: six routes × six widths × en/fa/ps) are part of the
  standing suite list in `docs/EXECUTION-STATE.md`. The 2026-11-30 batch adds
  `verification/persona-journeys.mjs` (seven personas through the API chain) and
  `verification/persona-browser.mjs` (the same personas in the browser, 27
  screenshots, including a live UBC → Oxford policy switch); `npm test` is
  811/811 on the integrated revision `5e0f984`.
- Anything not exercised end to end is marked partial even where unit coverage is
  strong, because unit coverage cannot show that a screen renders, a focus target is
  reachable, or a failure state is understandable.
- Row 11 is the one capability this repository cannot deliver alone, and it is
  named with what would unblock it rather than quietly described as done. Row 9
  is implemented, synced and exercised end to end, but stays partial because the
  live backend write is unverified and reassessment is student-triggered.

## Constrained-device measurement (2026-11-27)

Production build, Chromium, 390×844, network emulated at 1.6 Mbit/s down / 750 kbit/s
up with 150 ms latency:

| Metric | Value |
| --- | --- |
| First contentful paint | 704 ms |
| DOMContentLoaded | 682 ms |
| Load event | 1395 ms |
| Transferred (all resources) | 176 KB over 8 requests |
| JavaScript before any interaction | 2 chunks: entry 106 KB + workspace start card 4 KB |
| JavaScript after opening the research library | 3 chunks |
| JS heap after load | 9.5 MB |

This is a measurement, not a benchmark comparison: it shows the landing page stays
usable on a slow connection because every workflow below the fold is a separate chunk
loaded on approach or on opening its disclosure. Nothing was optimised in this batch
because nothing measured badly.
| 13 | Academic record (Qualification V2) | Implemented and verified locally | `GET /api/qualification` interprets the stored profile with the reviewed V2 contract (classification incl. general/vocational Grade 12, Class 14, university, medical, veterinary; institution, programme, original-calendar attendance, completion, transcript/certificate availability, original mark and scale, conflicting fields, per-field evidence and review status, guidance actions). `src/academic-profile.js` renders it as a document-first record with a consent-gated declaration editor; no grade conversion, no browser classification, `equivalency` always unknown (`engine/afghan-qualification.js`, `engine/http.js`, `src/academic-profile.js`, `src/workspace-theme.css`) | `tests/academic-profile.test.js` (5), `tests/qualification-api.test.js` (1); `verification/dashboard-browser.mjs` renders a Class 14 record with two missing documents and three guidance items, saves a correction through the editor, passes axe, and re-renders in Dari at 390px with RTL and no overflow; `npm test` 725/725 | Qualification guidance is not yet written as steps into a saved application plan; no background reassessment; fa/ps strings await fluent review; the visual matrix covers the dashboard, not this panel |
