# Mission 52B — Independent Review Handoff

**Date:** 2026-12-28  
**Repository:** `AfghanistanianHub/BursYar`  
**Draft PR:** [#207](https://github.com/AfghanistanianHub/BursYar/pull/207) (draft; targets `work/mission34-public-beta-readiness`; **do not merge**)  
**Isolated branch:** `work/mission52b-final-visual-remediation`  
**Audited baseline:** `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b` (PR #195 head)  
**Integration base:** `ede8a74` (PR #195 baseline plus verified Mission 50 commits `c99be3e`, `a41da09`, `ede8a74`)  
**DOC-01/DOC-02 recovery candidate:** `dd9b40b22e46120bee1fe99176c448979dd550e4` (implementation code candidate; `1c4842bb0e8ef464bb51f5c203cd36bb8a8c633d` added structured document library, accessible deletion, server tombstones/restoration and the page-oriented reader; `dd9b40b` is the audit-hardening follow-up; `1f74362b7b4fb1900976d974fa551e17dad7ee1f` stabilizes the DOC recovery browser helper with no product-code change)

## DOC-01/DOC-02 recovery contingency (new candidate)

The previous uncommitted DOC-01/DOC-02 work could not be recovered. The DOC-01/DOC-02 functionality was reconstructed and committed in `1c4842bb0e8ef464bb51f5c203cd36bb8a8c633d` after inspecting the current implementation and reproducing the defects:

- **DOC-01:** structured document cards with visible Open/Review/Delete actions; modal `alertdialog` deletion confirmation naming the document; post-delete focus moves to the next card or library control; server-side ownership checks; evidence-aware deletion that preserves independent facts, uses other valid document evidence or restores the previous manual declaration, clears `duplicateOf` and repairs `previousFact` chains; 50 metadata tombstones plus a separate request-key tombstone table retaining up to 5000 deleted upload keys so stale retries are refused with 409 after metadata pruning; client filtering of deleted IDs in stale library responses; identity-change dispatch so sign-in after sign-out reloads the document workspace.
- **DOC-02:** page navigation/selector/numbering; original-page preview beside editable extracted text during extraction review, and a retained preview column in the saved reader while the preview is still in memory; zoom and native/fallback full-screen review; OCR language and enriched page provenance on upload (32768-byte ceiling holding full 50-page warning data); unreadable/uncertain/conflicting flags; page-specific manual transcription before saving and manual transcription of one saved page after reopening an unreviewed document through `POST /api/documents/:id/page`; page-specific reprocessing in the extraction preview; retained Mission 52B network-interruption work guards; EN/LTR, FA/RTL and PS/RTL copy and layout.
- Full implementation and evidence detail: `docs/mission52b/DOCUMENT-MANAGEMENT-READER.md`. Tests: `tests/mission52b-documents-recovery.test.js` (10 tests) and `verification/mission52b-doc-recovery-browser.mjs` (69 checks, wired into the `mission52b` CI job and artifact upload).
- Translation registry regenerated to 553 pending rows (175 changed/new strings against `ede8a74`; 37 rows added); no translation was approved.

## Exact implementation candidate

**Implementation SHA:** `62f7b1d517cd3d5705f6c153855dc8d1f6d9c6e2`

Commit sequence on the isolated branch:

| Commit | Purpose |
|---|---|
| `e78e893afc2b878b598d3f365b0f15f61e80b704` | Mission 52B remediation, tests, suites, CI wiring, evidence, first 7 review docs |
| `ceef45fafb49a24527b61c2fbb158382355ce4b0` | Restore v0 story caption size floor; update existing dashboard/public-route browser expectations; refresh benchmark docs |
| `b4b5853fa7b5c0cc9760bf0cf19dd0b359e9fb75` | Update existing OCR/preview verification wording expectations for M52-18 |
| `c494ba541ab0b803be279e834e3b4ec8df33f3d6` | Update existing Mission 38 OCR confidence caption expectation; record extra local evidence |
| `7ce546abe526ef5c489fe9e3a046e56bed2f5e63` | Add the first independent review handoff packet |
| `62f7b1d517cd3d5705f6c153855dc8d1f6d9c6e2` | Close independent review gaps: visible unverified-account action feedback, bounded runtime retry URL set, honest unknown-probe state, modal refresh alertdialog with focus trap/inert background, pinned translation-registry baseline, aligned validation scope and CLS limitation disclosure |
| `1c4842bb0e8ef464bb51f5c203cd36bb8a8c633d` | Reconstruct DOC-01/DOC-02: structured library/actions/delete dialog; evidence-aware deletion and manual restoration; tombstones/stale-list guards; page reader, preview, full-screen, manual transcription/reprocessing; recovery tests/CI/docs/registry rows |
| `53ecc1253cdd077de7a688784a3864ebc8d76af4` | Record the DOC-01/DOC-02 candidate SHA in handoff docs |
| `fe4aa86aa6fa826e12058a1cc353280f91f86a0a` | Fix `verification/browser.mjs` delete dialog and add `report.json`/error logging to the DOC recovery browser suite |
| `dd9b40b22e46120bee1fe99176c448979dd550e4` | Audit hardening: separate request-key tombstones, 32768-byte provenance limit for 50-page warning data, saved-page manual transcription route and reader UI, post-delete focus return, expanded unit/browser coverage |
| `1f74362b7b4fb1900976d974fa551e17dad7ee1f` | Test stabilization: wait for the reader busy lock before selecting a claim and clicking submit in the DOC recovery browser helper; no product-code change |

A final docs-only commit updates this handoff file with the final head details. It does not change application code, tests, CI configuration or evidence. The implementation SHA above is the code candidate; the final branch head is a docs-only commit on top of `1f74362`.

### CI runs on `dd9b40b22e46120bee1fe99176c448979dd550e4`

| Workflow | Event | Run ID | Conclusion |
|---|---|---:|---|
| BursYar web checks | `pull_request` | [`52256200232`](https://github.com/AfghanistanianHub/BursYar/actions/runs/52256200232) | `verify`, `auth-release-gate`, integrations, `scan-webkit`, `auth-webkit` and `macos-helper` succeeded; `mission52b`, `browser` and `emulator` were superseded by the next push while still running |
| BursYar web checks | `push` | [`52256196406`](https://github.com/AfghanistanianHub/BursYar/actions/runs/52256196406) | `verify`, `auth-release-gate`, integrations, `scan-webkit`, `auth-webkit` and `macos-helper` succeeded; `mission52b` failed in the DOC recovery browser suite (`acceptClaim` race: helper selected a claim while the review-card open busy lock replaced the reader; artifact `report.json` showed 69 checks up to the review flow, one pending claim left), fixed in `1f74362`; `browser` and `emulator` were superseded by the next push while still running |
| Visual and UX checks | `pull_request` | [`52256200254`](https://github.com/AfghanistanianHub/BursYar/actions/runs/52256200254) | success |
| Visual and UX checks | `push` | [`52256196386`](https://github.com/AfghanistanianHub/BursYar/actions/runs/52256196386) | success |

The final code head `1f74362` (same product code as `dd9b40b`) and the final docs-only head have fresh push and pull_request runs reported on PR #207; their run IDs are recorded in the PR checks and final handoff message.

### CI runs on `62f7b1d517cd3d5705f6c153855dc8d1f6d9c6e2`

| Workflow | Event | Run ID | Conclusion |
|---|---|---:|---|
| BursYar web checks | `pull_request` | [`52230740244`](https://github.com/AfghanistanianHub/BursYar/actions/runs/52230740244) | success (all 11 jobs) |
| BursYar web checks | `push` | [`52230732675`](https://github.com/AfghanistanianHub/BursYar/actions/runs/52230732675) | failure in `verify` only (`Run npm test` exit 1); the other 10 jobs succeeded, including `browser`, `mission52b`, `emulator`, `auth-webkit` and `scan-webkit` |
| Visual and UX checks | `pull_request` | [`52230740307`](https://github.com/AfghanistanianHub/BursYar/actions/runs/52230740307) | success |
| Visual and UX checks | `push` | [`52230732809`](https://github.com/AfghanistanianHub/BursYar/actions/runs/52230732809) | success |

**CI caveat for `62f7b1d`:** the same SHA passed `verify` (including `npm test`, `test:mission52b`, `test:evaluation`, storage/capacity and `release:check`) on the `pull_request` run `52230740244`. Only the `push` run `52230732675` failed at `npm test`; public job logs do not show the failing test name, and local full `npm test` passed 1549/0/5 (including with `CI=true`). It is recorded as an unexplained one-run failure, not as a pass. The final docs-only head is covered by fresh push and pull_request runs reported on PR #207 and in the review handoff message.

The `BursYar web checks` jobs on `62f7b1d` include `verify`, `auth-release-gate`, `emulator` (including `npm run test:mission52b-auth`), the dedicated new `mission52b` job (responsive Chromium, dashboard, document-loss Chromium + low-bandwidth benchmark, artifact upload), `browser` (all existing browser/OCR/PDF suites), `scan-webkit`, `auth-webkit`, `trafilatura-integration`, `docling-integration`, `presidio-integration` and `macos-helper`. The `1c4842b` candidate adds `npm run test:mission52b-doc-recovery` to the `mission52b` job and uploads its artifacts.

Earlier commit `c494ba5` also had four successful workflow runs (`52226043900`, `52226053243`, `52226043919`, `52226053282`); `62f7b1d` adds the review-gap fixes on top of it. Earlier attempts (`e78e893`, `ceef45f`, `b4b5853`) are superseded for CI sign-off: their `browser` job failed on pre-existing browser expectations that needed intentional updates for Mission 52B copy/view changes (`dashboard-browser.mjs`, `public-route-matrix.mjs`, `document-ocr-integration.mjs`/preview wording, `mission38-document-intelligence-browser.mjs`). All those expectations were updated in `ceef45f`, `b4b5853` and `c494ba5`.

### DOC-01/DOC-02 audit hardening pass (`dd9b40b`)

An independent audit of the DOC-01/DOC-02 candidate named these gaps; the worth-fixing items were applied in `dd9b40b`:

- **50-page provenance ceiling:** raised `MAX_PAGE_PROVENANCE_BYTES` from 8192 to 32768. A new test sends a 50-page PDF with confidence, status, language and five warning codes per page (fixture larger than 8192 bytes) and verifies upload and snapshot restore.
- **Tombstone pruning resurrection:** added `document_request_tombstones` (up to 5000 deleted upload request keys per owner), populated on delete/erase and preserved in snapshot/restore. Metadata tombstones remain capped at 50; a test performs 60 upload/delete cycles and verifies the first request key is still refused with 409 after snapshot restore and erasure.
- **Saved-page manual transcription:** added owner-scoped `DocumentStore.updatePage` / `POST /api/documents/:id/page` and a "Type this page myself" action in the saved reader for unreviewed, unmapped documents. It replaces one page, recalculates all page offsets, marks the page `manual_transcription`/`review`, regenerates pending claims with changed lines marked `studentEdited`, and keeps reviewed/mapped text read-only. Unit and browser checks cover page text, provenance, claim ownership, focus, and persistence.
- **Post-delete focus:** confirmed deletion no longer returns focus before the card is removed; focus moves to the next card or remaining library control, covered by browser check `delete-confirm-moves-focus`.
- **Honest limitations:** documented that original previews remain session-only in memory, page-specific reprocessing remains in the extraction preview because the original file is not persisted, saved-page editing is pre-review only, and legacy chooser controls are intentionally kept for compatibility.

Known design/maintainability notes left as follow-up rather than changed in this pass: `src/documents.js` remains a large single module with some duplicated provenance loops and source-regex tests; the legacy chooser/Open/Refresh controls remain alongside structured cards for existing regression compatibility. These are not behavior failures in DOC-01/DOC-02.

### Earlier independent audit pass fixes

An independent review pass on `7ce546a` named gaps that were then fixed in `62f7b1d`:

- **Auth feedback (M52-03/M52-14):** signed-in unverified users now see the specific resend/check action error visibly inside the verification box (`.bx-auth-verify-feedback`) instead of only in a visually hidden live region; the duplicate generic outcome block stays suppressed. Auth emulator browser scenario asserts the visible feedback in Chromium and WebKit (130/130 checks each).
- **Refresh dialog accessibility (M52-04):** the destructive refresh prompt is now `role="alertdialog"` with `aria-modal="true"`, an inert page background and a Tab/Shift+Tab focus trap; Escape keeps the keep-working path. Browser checks cover the modal attributes, inert background and both wrap directions in Chromium and WebKit.
- **Recovery honesty (M52-04):** `runtime-loaders.js` bounds query-busted URLs to 5 variants (`MAX_RUNTIME_RETRY_URLS`), and an `unknown` probe result no longer shows "Connection restored". Unit tests cover both.
- **Reproducibility and documentation:** the translation registry now uses a pinned baseline (`ede8a74` by default, override with argument or `M52B_BASELINE`), so rerunning it finds the same 138 changed/new strings instead of comparing the committed tree with itself. Responsive docs now state the exact routes, widths and dashboard/auth combinations checked, and the benchmark doc states that CLS/layout-shift stability was not directly instrumented; dashboard/auth surfaces are not claimed in the full eight-width/reflow matrix.

Known maintainability follow-ups (not changed to avoid regression risk; not failed behavior in the requested findings): the late-loaded Mission 52B CSS patches still use some broad `!important` rules, `src/documents.js` still carries superseded English copy values before later override blocks, and several unit/browser checks are source-regex assertions. Independent review may ask for a later refactor; the intermediate benchmark JSON `subagent-integrated-after.json` is retained for traceability.

## Audit report availability — important limitation

The seven authoritative reports (`VISUAL-AUDIT.md`, `DEFECT-REGISTER.md`, `RESPONSIVE-AUDIT.md`, `RTL-LTR-AUDIT.md`, `AUTHENTICATION-UX-AUDIT.md`, `ACCESSIBILITY-AUDIT.md`, `FREEBUFF-IMPLEMENTATION-HANDOFF.md`) were **not present in the workspace or repository**. They were not reviewed. Dispositions were inferred from the 24 finding statements in the Mission 52B instruction, code inspection, unit contracts, local browser tests and before/after screenshots. They must not be presented as a review of those reports.

## Dispositions

All 24 findings are **FIXED** (24 FIXED, 0 ALREADY FIXED, 0 BLOCKED, 0 OWNER DECISION REQUIRED, 0 NOT VERIFIED). Full per-finding evidence is in `docs/mission52b/DEFECT-CLOSURE.md`. Residual test limits (Firefox, real devices, screen readers, hosted auth) are stated there and below.

| Finding | Area | Disposition |
|---|---|---|
| M52-01 | Empty scholarship caution bars | FIXED |
| M52-02 | RTL illustration counters/caption overlap | FIXED |
| M52-03 | Mobile sign-in error visibility | FIXED |
| M52-04 | Document loss prevention | FIXED |
| M52-05 | Redundant success banners after navigation | FIXED |
| M52-06 | Tab/page terminology | FIXED |
| M52-07 | Duplicate blocked-account messages | FIXED |
| M52-08 | Registration field priority | FIXED |
| M52-09 | Signed-out document controls | FIXED |
| M52-10 | Extracted-text review padding | FIXED |
| M52-11 | Deadline-label wrapping | FIXED |
| M52-12 | English title presentation in RTL | FIXED |
| M52-13 | Mixed numeral/date formatting | FIXED |
| M52-14 | Account heading spacing/duplicate errors | FIXED |
| M52-15 | Small mobile text | FIXED |
| M52-16 | Clipped select options | FIXED |
| M52-17 | Mobile touch targets | FIXED |
| M52-18 | Plain student wording with warnings preserved | FIXED |
| M52-19 | First-render performance/slow-network feedback | FIXED |
| M52-20 | Mobile header/brand visibility | FIXED |
| M52-21 | Document enlargement/zoom/scrolling | FIXED |
| M52-22 | Evidence-specific plan task headings | FIXED |
| M52-23 | LTR email isolation and long-address wrapping | FIXED |
| M52-24 | Compact navigation keeping all six destinations | FIXED |

## Local verification summary

| Check | Observed result |
|---|---|
| Mission 52B unit suites | 53 tests, 53 pass, 0 fail |
| Full `npm test` | 1564 tests: 1559 pass, 0 fail, 5 skipped (includes research freshness) |
| DOC recovery browser (EN/FA/PS) | 69 / 69 checks pass, 0 fail |
| DOC recovery unit suite | 10 tests, 10 pass, 0 fail |
| Evaluation | 60 checks passed (`passed: true`) |
| Auth emulator / Mission 52B auth browser | 43 checks passed / 4 scenarios, 130 checks, 0 failed |
| Firebase emulator suite | 58 checks passed (`passed: true`) |
| Mission 24 student journey | passed (upload/save, refresh, sign-out/restart/sign-in persistence, delete, isolation, axe) |
| `npm run build` | exit 0; no unresolved runtime URL placeholders |
| `npm run validate:auth-env` | exit 0 |
| `npm audit --omit=dev` | exit 0, `found 0 vulnerabilities` |
| `npm run test:mission52b-localization` | exit 0; pinned baseline `ede8a74` finds 175 changed/new strings; 553 pending rows (37 added, 0 refreshed); 0 placeholder drift; 0 Pashto Latin digits; Mission 34 review 80 pending |
| Responsive/RTL/reflow | Chromium 559/559, WebKit 559/559 |
| Document loss prevention | Chromium 56/56 (includes alertdialog inert background, Tab/Shift+Tab focus trap and unknown-probe checks) |
| Real OCR integration | `npm run test:ocr`: OCR REAL-INTEGRATION PASSED (66 PASS rows, 0 fail with complete local fonts) |
| OCR language browser | `npm run test:mission42-browser`: passed (auto-language EN/FA/PS/mixed, manual model, low-memory phone, 320px accessibility) |
| Security request tests | `verification/document-request-security.test.js`: 10 pass, 0 fail |
| Existing document browser suites | `document-library-browser.mjs`, `document-review-browser.mjs`, `mission38`, `mission41` passed after dialog/copy updates (including EN/FA/PS and axe) |
| Auth UX (Auth emulator) | Chromium 4 scenarios/130 checks; WebKit 4 scenarios/130 checks (includes visible unverified action feedback) |
| Dashboard geometry | 4 EN/FA/PS combinations, 8 checks, pass |
| Low-bandwidth benchmark | after 19/19 checks pass (3 runs/condition); baseline 8/10 fail |
| Existing browser suites | `mission50-csp` 0 violations; `visual-ux-fixes` 345; `mission27` 67; `mission22` 37; `auth-experience` 105 + 24 axe; `mission50-auth` 98; `mission34-public-beta` 88 + 30 axe/0 violations; `auth-linking` 38; `document-production-gate` passed; `public-route-matrix` passed (108 screenshots); `dashboard-browser`, `dashboard-visual`, `document-preview`, `mission25-pdf`, `mission31-erasure`, `mission33-two-tab`, `mission38`, `mission39`, `mission40`, `mission41`, `mission42` OCR language + transcript/table passed locally |
| Hosted/CI | same-SHA pull_request run `52230740244` and both Visual/UX runs passed; push run `52230732675` failed only in `verify` (`npm test`) with the same code passing that job on the PR run; see CI caveat above. CI also passed `document-ocr-integration` where local baseline-font OCR behavior differed |

Local font-environment note: `verification/document-ocr-integration.mjs` reported one Pashto OCR glyph misread (`06-ps-ocr`) when the workspace font setup contained only DejaVu fonts. With the complete local font set (DejaVu, FreeSans and Liberation in `/tmp/fonts/fonts-all.conf`), the unchanged suite passed all 66 PASS rows. No OCR recognition code or model was changed.

## Evidence and screenshots

- **Before (reproduced baseline `ede8a74`):** `docs/mission52b/evidence/before/` — 36 PNG files and `baseline-metrics.json`.
- **After (candidate):** `docs/mission52b/evidence/after/` — 64 PNG files:
  - 33 responsive screenshots at 320/390/1440 px;
  - `after/auth/` — 7 auth UX screenshots;
  - `after/dashboard/` — 12 dashboard screenshots and `report.json`;
  - `after/documents/` — 12 document preview/cancel/enlarge/OCR screenshots.
- **Benchmarks:** `docs/mission52b/evidence/benchmarks/baseline-ede8a74.json`, `after-final.json`, and intermediate `subagent-integrated-after.json`.
- **Responsive reports:** `after/mission52b-responsive-chromium.json`, `after/mission52b-responsive-webkit.json`.
- **DOC recovery artifacts:** `verification/artifacts/mission52b-doc-recovery/` (screenshots/reports generated by the 69-check suite; automated DOM/overflow/RTL/dialog checks passed; screenshots were not individually manually viewed by the agent).
- **Auth artifacts:** `verification/artifacts/auth/` (39 files, local workspace; generated by existing auth suites).
- The audit's referenced screenshots were unavailable; the before set is a genuine rebuild/run of `ede8a74`, not fabricated.

Benchmark headline (Chromium, 3 repeats, 400 kbit/s cold): first visible text median EN 476 ms / FA 468 ms / PS 460 ms (worst 496/472/464 ms), compared with baseline medians 5696/5732/5736 ms. Target <= 2500 ms was met for median and worst in all languages. Method is local CDP throttling, not real mobile hardware.

## Safety boundaries checked

- No changes to Firebase, Render, Vercel, AWS, DNS, database configuration or deployment protection.
- No changes to Admin Studio or Research Studio.
- Mission 48–50 auth security, Mission 42 OCR/uncertain-evidence semantics, consent, privacy and pilot enrollment preserved; auth and OCR regression suites pass.
- Remote branch checks at handoff writing:
  - `main` = `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (unchanged);
  - `work/mission34-public-beta-readiness` = `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b` (unchanged);
  - no merge to `main` or the release branch, no staging deployment, no public release.

## Owner decisions still needed

1. **Navigation destinations (M52-24):** all six destinations remain. The compact mobile menu is the delivered alternative. Any future change to the six destinations requires owner approval.
2. **Human translation review:** 553 pending strings in `docs/TRANSLATION-REVIEW.json` (175 changed/new; 37 rows added by DOC-01/DOC-02) need fluent human review. No translations were approved by this work. `docs/mission31` and `docs/mission34` review files were regenerated.
3. **Release boundary:** keep the PR draft until independent review accepts this packet. Merge, staging deployment and public release require explicit separate authorization.
4. **Pending verification decisions:** schedule Firefox, real-device, screen-reader and hosted authentication checks; this packet does not claim them.

## Pending verification / limitations

- **Firefox** was unavailable; browser suites ran in Chromium and desktop WebKit (Linux), not Firefox.
- Desktop WebKit is not iOS Safari or a physical phone.
- **Real devices** and **screen readers** were not tested; automated axe/keyboard checks are not manual WCAG conformance or assistive-technology proof.
- **Hosted authentication/live staging** was not tested; all auth evidence is local Auth emulator/private evidence and must not be described as hosted acceptance.
- Low-bandwidth timing uses local CDP throttling in Chromium only.
- DOC-02 session limits: original previews exist only in the current browser session's memory; after reload the reader shows text and an explicit preview-unavailable note. Saved-page manual transcription is available only before review or mapping; reviewed/mapped pages stay read-only. Page-specific reprocessing is limited to the extraction preview where the original file is present and is not available after reload.
- Request-key tombstones retain up to 5000 deleted upload keys per owner (separate from the 50 metadata tombstones); this bounds snapshot size. A stale retry for a retained key is refused with 409.
- Legacy chooser/Open/Refresh controls remain intentionally duplicated alongside structured cards so existing document browser suites keep working.
- Baseline OCR Pashto misread exists in this local environment (reproduced on `ede8a74`); CI on `c494ba5` passed and `62f7b1d` does not change OCR code.
- One parallel local `npm test` run hit a server-startup `ECONNREFUSED` in `tests/mission34-enrollment.test.js`; the test passed alone (7/7). Later full runs passed, including the `1c4842b` run of 1561 tests (1556 pass, 0 fail, 5 skipped) and the final code candidate `dd9b40b` run of 1564 tests (1559 pass, 0 fail, 5 skipped). CI `verify` passed on `c494ba5`, passed on the same-SHA `pull_request` run `52230740244`, and failed once at `Run npm test` on the `62f7b1d` push run `52230732675`; the failing test name was not available from public logs. CI runs for `dd9b40b` and the final docs head are recorded on PR #207 and in the CI section above.
- Authoritative audit reports were absent from the workspace and were not reviewed.
- CLS/font-swap layout stability was not directly instrumented; see `LOW-BANDWIDTH-BENCHMARKS.md`.
- Dashboard and auth surfaces are not part of the full eight-width/reflow matrix; exact checked combinations are listed in `RESPONSIVE-RTL-VALIDATION.md`.

## Rollback procedure

No cloud, deployment, database or protected-branch change was made, so rollback needs no infrastructure action.

1. **Before any merge (current state):** close draft PR #207 and delete the remote branch `work/mission52b-final-visual-remediation` if the work is rejected. The PR target and `main` are untouched.
2. **Local/isolated commit rollback on this branch:** revert the Mission 52B commits in reverse order with `git revert 62f7b1d 7ce546a c494ba5 b4b5853 ceef45f e78e893` and the final docs-only handoff commit (or reset the isolated branch to `ede8a74` if it is discarded before sharing). Do not push a force update over shared branches.
3. **If this branch is ever promoted in a later authorized release:** revert the squashed merge commit on the release branch and redeploy the previous approved release artifact through the existing release procedure; no new secrets or data migrations were added.
4. **Documentation/evidence-only rollback:** removing `docs/mission52b/` returns the packet to clean code state; no application behavior depends on these files.

## Suggested independent review checklist

- Read `docs/mission52b/DEFECT-CLOSURE.md` against the actual Mission 52 defect register when available (not present here).
- Review `src/runtime-loaders.js`, `src/stale-build.js`, `src/documents.js` for M52-04 work guards, bounded retry URLs, unknown-probe handling, modal alertdialog focus trap/inert background, confirmation-before-refresh and WebKit retry URL behavior.
- Review `src/sign-in-action.js`, `src/auth-status.js`, `src/account-panel.js`, `src/mission52b-auth.css`, `src/ltr-isolate.js` for M52-03/05/07/08/14/23, including visible unverified-account action feedback, without weakening Mission 48–50 security.
- Review `src/mission52b-public.css`, `src/mission52b-dashboard.css`, `src/dashboard-copy.js`, `src/plan-details.js`, `src/student-dashboard.js` for M52-06/11/12/13/15/16/17/20/22/24 and visual fidelity.
- Review `docs/mission52b/DOCUMENT-MANAGEMENT-READER.md`, `engine/documents.js` deletion/restoration/tombstone paths, `src/documents.js` library/dialog/reader/provenance paths, `tests/mission52b-documents-recovery.test.js` and `verification/mission52b-doc-recovery-browser.mjs` for DOC-01/DOC-02, including restore-previous-manual precedence, tombstone persistence across snapshot/restore/erasure, stale-list filtering and page-specific manual/reprocess behavior.
- Review `docs/mission52b/LOW-BANDWIDTH-BENCHMARKS.md` and JSON for honest reporting and limitations.
- Confirm pending translation review and owner release boundary before any promotion.
