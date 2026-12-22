# Mission 27 Integration Handoff

## Branch and release-candidate wiring

- Remediation branch: `work/mission27-hosted-functional-fixes`
- Branch base (checked out before work): `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` (PR #191, Mission 26 review-only authorization)
- Reviewed PR #190 head: `691bc002e412ad19a5eba8ce337f627cccdd4911`
- Target release candidate / draft PR base: `mission24/functional-remediation`
- Remediation commit (code, tests, verification gate, evidence, closure and data-integrity reports): `3df660a7bd4aa8dce0c8bcb785827bfdce76ee03`
- Documentation commit (initial verification results and this handoff): `a811866938574e5a21217392071c41dca1d07242`
- Hardening commit (account-switch isolation, rate-limited verification-check cooldown, localized page verbs, registered-loopback allowlist; regression tests, gate and evidence update): `53ab8cca019c14a7273eb4c0d3dfd5e6ce8dbb5b`
- Documentation follow-up commit (this update and `VERIFICATION-RESULTS.md`): follows `53ab8cc`; the exact branch HEAD is reported on the draft PR and in the final handoff message.
- Draft PR: #192, opened from `work/mission27-hosted-functional-fixes` into `mission24/functional-remediation` (draft, not merged): https://github.com/AfghanistanianHub/BursYar/pull/192. Use the PR page for the live head SHA and CI checks.

Do not merge, redeploy, or modify the active review backend while Mission 26 hosted testing is running. No public release is authorized. No production, main, Firebase claims, authorization boundaries, unresolved eligibility policy gates, or hosting security settings were changed. No active review backend was mutated.

## What is in the branch

- `src/student-dashboard.js`: M27-01 Saved-first account-resolution race and M27-06 access gating for authenticated-but-unverified / not-enrolled accounts, with transient capability-recheck protection (`visibleAccess`) so mounted views and in-flight plan sync are not detached during re-validation. Hardening tracks the capability-owning account and last rendered account so an enrolled answer is deferred only for the same account and never carried across an account switch; identity/account-change handlers re-render the access boundary when the new account is not confirmed enrolled.
- `src/saved-sync.js`, `src/research-explorer.js`: M27-02 post-erasure reconciliation with local `addedAt` attribution; preserves `erasedAt` watermark semantics and existing account/session race protection. Engine/server protocol unchanged.
- `src/auth-status.js`: M27-03 localized `tooMany` cooldown title/body and withheld resend in unverified, still-unverified, and rate-limited verification-check (`actionMessage` `tooMany`) paths.
- `src/document-extraction.js`, `src/documents.js`: M27-04 open/render/OCR progress events and UI, M27-05 distinct `pdfPasswordProtected` error copy, M27-07 page pluralization tokens (English verb tokens supplied only for English; Persian/Pashto page notes render no English verbs), preview action wrapper and single preview notice.
- `src/style.css`, `src/student-dashboard.css`, `src/dashboard-copy.js`: supporting layout/access styling and EN/FA/PS dashboard access copy.
- `src/auth-host.js`, `src/auth.js`, `src/auth-email.js`: M27-07 verified return-URL host allowlist hardening (`hosts` from `authHostStatus` required for every host including loopback; HTTP only for registered loopback; HTTPS otherwise; no credentials; `authorized` alone insufficient).
- Regression tests/gates: `tests/mission27-regressions.test.js`, `tests/saved-sync-races.test.js` M27-02 cases, updates to `tests/auth-email.test.js`, `tests/document-extraction.test.js`, `tests/mission24-document-pipeline.test.js`, `verification/auth-experience-browser.mjs`, `verification/mission25-pdf-regressions-browser.mjs`, `verification/document-ocr-integration.mjs`; new `verification/mission27-hosted-functional-browser.mjs`; `package.json` script `test:mission27-browser`; `.github/workflows/web-checks.yml` step after `test:mission25-pdf` and before `document-preview-browser.mjs`.
- Deliverables and evidence in `docs/mission27/`: this handoff, `DEFECT-CLOSURE.md`, `DATA-INTEGRITY-REPORT.md`, `VERIFICATION-RESULTS.md`, `evidence/mission27-browser-report.json` (55 checks, 0 failures), `evidence/screenshots/*.png` (14 screenshots).

## Integration order (after Mission 26 hosted testing is finished)

1. Confirm the target RC branch `mission24/functional-remediation` still contains baseline `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` (or rebase/review if Mission 26 advanced it). Do not rebase blindly over active Mission 26 hosted-test changes.
2. Review and merge the draft PR from `work/mission27-hosted-functional-fixes` into `mission24/functional-remediation` through normal review; keep it draft until Mission 26 and Mission 31 sign-offs are recorded.
3. Wait for the draft PR's `BursYar web checks` run (including the new `npm run test:mission27-browser` step) and all other required checks to pass. CI status at documentation commit time is recorded in `VERIFICATION-RESULTS.md`; the hardening and follow-up commits had not yet run on GitHub when these docs were written, so read the PR checks page for live status.
4. Apply the branch to the release candidate build, run the release pre-flight/rehearsal separately on the clean merge commit, and only then follow the existing release process. No deploy or public release is authorized by Mission 27.
5. For any hosted verification later, use the staging/review process owned by Mission 26; do not modify the active review backend while its hosted testing runs.

## Mission 31 localization coordination

Mission 31's localized-copy owner/branch was not available in this workspace. The following copy changes are recorded for Mission 31 review before integration; all are EN/FA/PS with matching object shapes, and unit tests pin the University word rule (`دانشگاه` in Persian/Dari; `پوهنتون` only in Pashto).

### `src/auth-status.js` — `authStatusCopy` (new keys in EN/FA/PS)

- `verificationTooManyTitle`
  - EN: "Please wait before requesting another verification email"
  - FA: "پیش از درخواست دوبارهٔ ایمیل تأیید کمی صبر کنید"
  - PS: "د بل تایید برېښنالیک غوښتنې دمخه لږ صبر وکړئ"
- `verificationTooManyBody(email)` — localized cooldown guidance (wait a few minutes; use an earlier email's link and select "I have verified it"); no provider name (`Firebase` removed); no immediate-retry encouragement.
  - EN: `The verification service received too many requests for ${email}. Wait a few minutes before requesting another link. If an earlier email arrived, open its link and select “I have verified it”.`
  - FA: `سرویس تأیید درخواست‌های بیش از حد برای ${email} دریافت کرد. چند دقیقه صبر کنید و سپس پیوند تازه بخواهید. اگر ایمیل قبلی رسیده است، پیوند آن را باز کنید و «تأیید کرده‌ام» را بزنید.`
  - PS: `د تایید خدمت د ${email} لپاره ډېرې غوښتنې ترلاسه کړې. څو دقیقې صبر وکړئ، بیا بل لینک وغواړئ. که مخکینی برېښنالیک در رسېدلی وي، لینک یې پرانیزئ او «ما تایید کړی» وټاکئ.`

### `src/dashboard-copy.js` — `dashboardCopy` (new keys in EN/FA/PS)

- `accessUnverifiedTitle`, `accessUnverifiedBody`
- `accessNotEnrolledTitle`, `accessNotEnrolledBody`
- `accessCheckingTitle`, `accessCheckingBody`
- `accessUnavailableTitle`, `accessUnavailableBody`
- `accessAccountNote`

Copy distinguishes email verification from pilot enrolment, uses the public `#research-explorer-mount` link only, and explains that private profile/export/deletion open only after server-confirmed enrolment. Full exact strings are in `src/dashboard-copy.js`; FA copy uses `دانشگاه` where university appears and contains no `پوهنتون`.

### `src/documents.js` — `documentsCopy` (EN/FA/PS)

- New keys: `renderScanPage`, `pdfPasswordProtected` (distinct from `invalidPdf`).
- Updated copy/tokens: `extractedSummary`, `partialExtraction`, `emptyPagesNote`, `pageProvenance` now use localized page-word tokens (`{totalWord}`, `{pageWord}`) with helpers `totalPageWord` / `selectedPageWord`; English singular/plural corrected (`{be}`/`{aux}` filled only for English); Pashto distinguishes selected/total oblique page forms; Persian uses `صفحه`. Pashto `emptyPagesNote` is `{count} ټاکل شوې {pageWord} متن ونه لرل او خالي پاتې شوې.` and renders no English verb.
- Exact example strings:
  - `renderScanPage`: EN `Rendering scan page {page} of {total}…`; FA `آماده‌سازی صفحهٔ اسکن‌شدهٔ {page} از {total}…`; PS `د {total} سکن پاڼو له {page} پاڼه انځور کول کېږي…`
  - `pdfPasswordProtected`: EN `This PDF is password-protected. Remove the password or export an unlocked copy, then try again. BursYar cannot open encrypted PDFs.`; FA/PS instructions in the same file.
- `documents.fa` verified free of `پوهنتون`.

### Other copy/grammar notes

- `authCopy.tooMany` (existing EN/FA/PS) is reused as the status text for the cooldown notice.
- `student-dashboard.css` adds only layout styles for `.dashboard-access`, `.dashboard-access-actions`, `.dashboard-access-account`; no text.
- Existing tests `tests/mission27-regressions.test.js` assert FA copy in `dashboardCopy`, `authStatusCopy`, and `documentsCopy` contains no `پوهنتون`, and EN/FA/PS shape parity for `documentsCopy`.
- No Mission 31 branch was modified; coordinate these keys/strings with Mission 31 before final copy freeze.

## Blockers and unresolved items

1. **Mission 26 report attachment missing:** the attached Google Antigravity report named as primary reproduction evidence was not found in the workspace/attachments. Defect reproduction used the requested defect list, baseline code inspection, and new/existing executable tests. Provide the report to the reviewer if independent comparison is required.
2. **Mission 31 copy review pending:** localized strings are internally tested and parity-checked, but Mission 31 owner sign-off was not available in this workspace.
3. **GitHub CI status:** on earlier branch HEAD `a811866938574e5a21217392071c41dca1d07242`, push run `51178870497` passed all seven jobs, while pull_request run `51178958485` failed only in the `emulator` job at the `npm run test:auth-browser` step (exit 1) even though the same SHA's push run and local `test:auth-browser` passed (102 checks, 24 axe scans); re-verify on the new head. CI on hardening commit `53ab8cc` and the documentation follow-up had not run yet when these docs were written; read the draft PR checks page for live status. No local environment can substitute for the CI runner's full matrix.
4. **Hosted/live verification not performed:** by design (no redeploy, no active review backend modification while Mission 26 runs, no production/main changes). Browser evidence is local with synthetic fixtures and mocked auth; auth/emulator suites use local Firebase emulators and synthetic accounts.
5. **Clock-skew boundary for M27-02:** attribution of post-erasure saves relies on local `addedAt` versus server `erasedAt`; see `DATA-INTEGRITY-REPORT.md`. A server-side erased-id ledger would need an approved backend change and was not made.
6. **Not-run optional toolchains:** optional Python extractor/privacy workflows, macOS helper, live smoke, performance/motion/CLS probes and release:check/rehearsal were not run locally; see `VERIFICATION-RESULTS.md`.

## Rollback instructions

Mission 27 is client-code + tests + docs only; no backend schema, Firestore rules, Firebase claims, hosting config, or data migration was changed. Rollback options, in increasing scope:

1. **Before merge:** close the draft PR and delete/abandon `work/mission27-hosted-functional-fixes`; `mission24/functional-remediation` is untouched. No production state exists to roll back.
2. **After merge to the release candidate, before any deploy:** revert the merge commit (or all Mission 27 commits) on `mission24/functional-remediation`:
   - `git revert -m 1 <merge-commit-sha>` for a merge, or `git revert <final-docs-commit-sha> <initial-docs-commit-sha> 53ab8cca019c14a7273eb4c0d3dfd5e6ce8dbb5b 3df660a7bd4aa8dce0c8bcb785827bfdce76ee03` in reverse order.
   - Re-run `npm test`, `npm run build`, and the browser/auth checks required for the release candidate.
3. **After a future deploy (if approved separately):** redeploy the previously approved RC build; no server/backend rollback or data repair is required by Mission 27 because `engine/` and backend state were not modified. Note the saved-sync metadata is additive: once clients write `addedAt`, reverting to pre-Mission-27 frontend code stops attributing post-erasure saves (pre-Mission-27 behavior returns) but does not corrupt existing saved lists or metadata JSON. No erasure/resurrection server changes were introduced.
4. **Verification of rollback:** confirm `git diff 72d32c62caaceaf8d2a4ab7d202a22bf1d349f42..HEAD -- engine/ firebase* .github/workflows/deploy*` is empty for Mission 27 (only `web-checks.yml` browser workflow changed) and that the release candidate's existing hosted security settings remain unchanged.
