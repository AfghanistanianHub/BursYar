# Mission 31 — Localization Reconciliation and Integration

Repository `AfghanistanianHub/BursYar`. Branch `work/mission31-localization-integration`, created from the verified Mission 27 head `29aa3d2ac0bd2e2c7624ef59bf1ac86c62452ca3`.

This document describes what was actually reviewed and changed. It does not claim any translation approval, any hosted verification or any result it did not obtain.

## 1. What this mission could and could not verify

| Item | State |
| --- | --- |
| Mission 27 baseline `29aa3d2` | Present in the repository; branch cut from it without rebase or squashed history |
| Mission 29 audit (Google AI Studio, 117 files, 287 entries, 112 revisions, 175 preservations, 34 unregistered findings, truncated JSON manifest) | **Supplied as an attachment and reconciled against the current source.** Every one of the 287 rows, 112 proposed revisions, 175 preservation recommendations and 34 unregistered findings was compared with the Mission 27 and Mission 31 source; accepted revisions are recorded in `review-notes.json` and applied where safe. The audit's truncated manifest was reconstructed from its comparison tables in `MISSION29-RECONCILIATION.md` |
| Mission 26 evidence (`audit/mission26-hosted-acceptance`) | Read from the Mission 27 reports, which quote it; branch present on the remote |
| Translation registry | `docs/TRANSLATION-REVIEW.json`, 287 rows at baseline, 304 after Mission 31 registered the seventeen Mission 27 copy keys, 314 after the Mission 29 reconciliation, **316 after the closure registers `pdfPasswordProtected` and `renderScanPage`** (§2) |
| Human translation decisions | **None.** No fluent Dari or Pashto reviewer reviewed this branch. Every row stays `PENDING_HUMAN_REVIEW` |
| Browser / axe / screen-reader runs | Executed by the repository's GitHub Actions matrix on the pushed head. Manual screen-reader testing was **not** performed and is not claimed |

## 1a. Owner terminology decision

The owner's decision is applied throughout, and it overrides any Mission 29 proposal to the contrary: **Persian/Dari uses دانشگاه; Pashto uses پوهنتون** (and دانشگاه کابل / کابل پوهنتون for Kabul University). Mission 29 proposed replacing دانشگاه with پوهنتون in several Persian rows; those proposals are **adjusted, not applied** — the Persian strings keep or receive دانشگاه, and only Pashto receives پوهنتون. `tests/mission31-localization.test.js` and `tests/mission27-regressions.test.js` pin the rule in both directions, and `TERMINOLOGY-REGISTER.md` records it.

With the Mission 29 report now supplied, its findings were reconciled entry by entry: the registry was compared against the Mission 27 source, the copy Mission 27 introduced was audited string by string, and every accepted revision is recorded in `review-notes.json` as a patch with its before- and after-text. A Mission 29 proposal was accepted only when the current source confirmed the defect and the change did not conflict with a Mission 31 repair or the owner's terminology decision.

## 2. Registry reconciliation

The registry is the repository's single list of copy awaiting a fluent reviewer. At baseline it held 287 pending rows across 21 source files, all `PENDING`, with `reviewers: []`.

Reconciled against the Mission 27 source, that count was **incomplete** in one direction that matters: Mission 27 shipped new Dari and Pashto copy without a registry row at all. The strings below were live in the interface, rendered to students in all three languages, and invisible to the review process:

| Surface | Keys | Registered before this mission |
| --- | --- | --- |
| Erasure confirmation (keep / discard) | `savedReconcileTitle`, `savedReconcileBody`, `savedReconcileKeep`, `savedReconcileKeepNote`, `savedReconcileDiscard`, `savedReconcileDiscardNote` | No |
| Restricted dashboard notices | `accessUnverifiedTitle`, `accessUnverifiedBody`, `accessNotEnrolledTitle`, `accessNotEnrolledBody`, `accessCheckingTitle`, `accessCheckingBody`, `accessUnavailableTitle`, `accessUnavailableBody`, `accessAccountNote` | No |
| Authentication cooldown | `verificationTooManyTitle`, `verificationTooManyBody` | No (the whole of `src/auth-status.js` had no rows) |
| Personal-task toggle buttons | `planTaskMarkDone`, `planTaskMarkOpen` | No |

Seventeen of those are registered as new `PENDING` rows, marked `addedInMission31`, and the generator verifies every one of them against the source file verbatim. The two `planTaskMark*` rows are now registered too (they had been recorded only as unregistered findings), and the six unregistered `auth-copy.js` keys named by Mission 29 (`createdEmailFailed`, `signedIn`, `verifySendFailed`, `timeout`, `hostNote`, `retryAction`) are registered, together with the two `verifications.js` rows repaired in this pass (`referenceHint`, `verifiedLocked`). The registry therefore holds **314 pending rows**; a small number of interface strings remain unregistered and are listed in `TRANSLATION-RECONCILIATION.json` rather than claimed as registered.

`src/documents.js` keeps its page and progress copy in `Object.assign` blocks rather than the base dictionary. Five of those keys already had rows (`extractProgress`, `extractOcrProgress`, `partialExtraction`, `emptyPagesNote`, `pageProvenance`); two did not (`pdfPasswordProtected`, `renderScanPage`). For all seven the reconciliation manifest captures the shipped strings from the source itself — three captures per key, asserted to be `en`, `fa`, `ps` in file order — instead of retyping them, so the recorded text cannot drift from the code. The generator reports 26 findings checked, 25 captured, 4 still unregistered (the two task-toggle labels, the encrypted-PDF message and the scan-render progress line), and every one of them is listed by file and key.

The machine-checked totals — 316 registered rows, 0 approved, every annotated row preserved or revised with a written reason, patches verified, placeholder drift empty, and the Eastern/Latin digit counts — are in `TRANSLATION-RECONCILIATION.json` under `registry`, `review`, `unregisteredFindings`, `placeholderDrift` and `numerals`. They are produced by `npm run localization:audit`, not typed by hand. Those counts describe the rows as they stand; the reconciliation decisions from Mission 29 are recorded separately in `MISSION29-RECONCILIATION.md`.

## 3. Defects confirmed and corrected

Each entry names the file, the reason it is a defect rather than a preference, and the check that pins it.

### M31-P01 — The Pashto erasure confirmation printed an English date (P1)

`src/student-dashboard.js` built the prompt's date with `new Intl.DateTimeFormat(language, …)`. Chromium ships no `ps-AF` date pattern and silently falls back to English, which the repository already documents in `src/localized-date.js`. The keep/discard prompt is the one screen where that date *is* the evidence for the choice: a Pashto student read a Pashto paragraph explaining an erasure dated `Dec 22, 2026`.

The prompt now uses `formatLocalizedDate`, which builds Pashto dates from Persian-calendar parts and the Afghan Pashto month names with Eastern Arabic-Indic digits. No copy changed; the `{date}` placeholder, the strings, the CSS and the watermark binding are untouched. Pinned by the browser check `M27-02-ps-erasure-date-is-pashto` (added in this mission) and by `tests/mission31-localization.test.js`.

### M31-P02 — Pashto counts used Latin digits (M26-D08, P2)

The Mission 26 finding was recorded against the PDF page counts (`له 1 پاڼې څخه 1 پاڼه`). The cause was general, not local: `Intl.NumberFormat('ps')` resolves to Latin digits while the Pashto copy and its dates use `۰۱۲۳۴۵۶۷۸۹`, so counts and dates disagreed on the same screen.

One module, `src/localized-number.js`, now supplies every count and shapes Pashto digits in code: numbering-system extensions are not dependable, because Node honours `ps-AF-u-nu-arabext` while Chromium ignores it for `ps-AF` and keeps answering in Latin digits. Formatting through the Persian forms and mapping any surviving Latin digit makes both engines agree, which the workspace suite proved necessary (`1 · ۲ مرغومی ۱۴۰۵` on the head before it). Persians keep Persian digits, English keeps grouping. Pinned by `tests/mission31-localization.test.js` (including "no module formats numbers outside the shared formatter") and by the existing widths matrix, which asserts the Pashto surfaces still have zero horizontal overflow.

The Pashto page-word forms (`پاڼه` / `پاڼې` / `پاڼو`) were **not** changed; they are grammar, not numerals, and belong to the fluent reviewer.

### M31-P03 / M31-P04 — Misspelt Pashto imperative in accessible names (P3)

`authCopy.ps.showLabel` said `پټنوم وښایاست`, and the two personal-task toggle buttons said `کار بشپړ وښایاست` / `کار نابشپړ وښایاست`. The standard polite imperative is `وښایئ`; the repository's own worksheet had already proposed this for the password toggle. This matters beyond spelling: the show-password toggle's accessible name is read aloud, and it is announced again when `aria-pressed` flips.

All three now read `وښایئ`. The registry row for `showLabel` was updated with the shipped text so the worksheet does not describe a string that no longer exists.

### Defects deliberately not "fixed"

These are recorded as reviewer questions because changing them is a copy decision, not a repair. Each is in `TERMINOLOGY-REGISTER.md` with the counts that make the inconsistency visible.

- Pashto says both `ډشبورډ` and `کاري پاڼه` for the dashboard; Persian says `داشبورد` in some places and `پیشخوان` in others.
- Persian ships `پیوند` where the review preference is `لینک`, and `ایمیل` where the preference is `آدرس ایمیل`.
- Persian mixes `گام` and `قدم` for "step", and `مدرک` / `سند` / `شواهد` for document and evidence.
- Pashto `نابشپړ` ("not complete") is understandable but a reviewer may prefer `بشپړ نه دی`.
- `vantage_one` embeds Latin `UBC Vantage One` inside a Persian and a Pashto sentence. It is isolated by bidi at render time but not marked with `lang="en"`; see `RTL-ACCESSIBILITY-REPORT.md` §4.

## 4. What was preserved on purpose

- Every translation key, interpolation token and dictionary shape. The `{date}`, `{page}`, `{total}`, `{pages}`, `{pageWord}`, `{totalWord}`, `{be}`, `{aux}`, `{count}`, `{email}`, `{cycle}` and `{institution}` tokens are untouched; the manifest's `placeholderDrift` list is empty or lists only pre-existing rows.
- Function signatures, including `formatLocalizedDate`, `verificationTooManyBody(email)` and the `saved-sync` reconciliation API.
- Markup, class names and layout. No visual identity, spacing token or approved screen was redesigned.
- Mission 27's server-watermark reconciliation, authorization, erasure, privacy and deterministic eligibility semantics. `src/saved-sync.js`, `engine/`, `firestore.rules` and every `/api` handler are untouched by this mission.
- The dictionary architecture: no new localization framework, no dependency, no key renaming.

## 5. Verification

`VERIFICATION-RESULTS.md` records what ran, on which SHA, and what could not run. In summary: the GitHub Actions matrix for this branch runs the repository's existing suites (`npm test`, `npm run build`, evaluation and evaluation-kit, research check, emulator and auth-emulator, the browser and auth browser suites, the Mission 25 PDF and persistence suites, the Mission 27 hosted-functional suite, the public-route, dashboard, accessibility, OCR and the 9-width responsive matrix) on the pushed head and on the draft pull request. The Mission 27 erasure-confirmation coverage was extended to Pashto in this branch, because it previously existed only in English and Persian.

## 6. Handoff

See `INTEGRATION-HANDOFF.md` for the exact SHAs, the draft pull request, the integration order, the remaining blockers and the rollback procedure. `SHA256SUMS` covers every generated deliverable in this directory.
