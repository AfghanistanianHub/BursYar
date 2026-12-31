# Mission 27 Integration Handoff

## Branch and release-candidate wiring

- Remediation branch: `work/mission27-hosted-functional-fixes`
- Branch base (checked out before work): `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` (PR #191, Mission 26 review-only authorization)
- Reviewed PR #190 head: `691bc002e412ad19a5eba8ce337f627cccdd4911`
- Target release candidate / draft PR base: `mission24/functional-remediation`
- Remediation commit (code, tests, verification gate, evidence, closure and data-integrity reports): `3df660a7bd4aa8dce0c8bcb785827bfdce76ee03`
- Documentation commit (initial verification results and this handoff): `a811866938574e5a21217392071c41dca1d07242`
- Hardening commit (account-switch isolation, rate-limited verification-check cooldown, localized page verbs, registered-loopback allowlist; regression tests, gate and evidence update): `53ab8cca019c14a7273eb4c0d3dfd5e6ce8dbb5b`
- Documentation follow-up commit: `19b82fed95a28d3d782e18dc6b5892670b9b92f8` (all seven GitHub CI jobs passed)
- M27-02 redesign + Mission 26 reconciliation commit: `5207c9ca011e21e36309bc6f5c1c3ad6a2a2d82c`; adds server-authoritative erasure confirmation UI, clock-independent sync, D09 email fallback, expanded regression tests, browser gate update, and report updates.
- Snapshot-binding hardening + final docs commit: follows `5207c9c`; binds keep/discard to the exact confirmed local-id snapshot, re-prompts on changed lists/races and failed discard writes, and updates tests/docs.
- Draft PR: #192, opened from `work/mission27-hosted-functional-fixes` into `mission24/functional-remediation` (draft, not merged): https://github.com/AfghanistanianHub/BursYar/pull/192. Use the PR page for the live head SHA and CI checks.

Do not merge, redeploy, or modify the active review backend while Mission 26 hosted testing is running. No public release is authorized. No production, main, Firebase claims, authorization boundaries, unresolved eligibility policy gates, or hosting security settings were changed. No active review backend was mutated.

## What is in the branch

- `src/student-dashboard.js`:
  - M27-01 Saved-first account-resolution race.
  - M27-06 access gating for authenticated-but-unverified / not-enrolled accounts, transient capability-recheck protection (`visibleAccess`) for the same account, capability-owner/last-rendered account tracking so an enrolled answer never crosses an account switch, identity/account-change access re-rendering, and profile-refresh gating so a late profile event cannot replace the access panel with private home controls.
  - M27-02 explicit localized reconciliation panel (`.dashboard-saved-reconcile`) with preserved local list, hidden Sync/Clear controls, keep/discard buttons bound to the exact server watermark and shown id snapshot, and focus preservation.
- `src/saved-sync.js`, `src/research-explorer.js`: M27-02 clock-independent reconciliation. Server `erasedAt` is the only erasure-generation authority; metadata stores `{base, version, updatedAt, dirty, requestId, erasedAt, reconcile}`; legacy `addedAt` is ignored; ambiguous local-only ids return `needsConfirmation` with zero writes; `keep`/`discard` require the exact server watermark and unchanged local-id snapshot; a save between prompt and click or during discard GET re-prompts instead of being dropped/pushed unreviewed; `keep` persists an `{action:'keep', erasedAt, ids}` marker before pushing with `erasedAt`; failed discard writes keep the prompt; newer erasures or changed lists invalidate prior choices; failed requests/retries, concurrent edits, account switches and legacy metadata are handled safely. Engine/server protocol unchanged.
- `src/auth-status.js`: M27-03 localized `tooMany` cooldown title/body and withheld resend in unverified, still-unverified, and rate-limited verification-check (`actionMessage` `tooMany`) paths.
- `src/document-extraction.js`, `src/documents.js`: M27-04 open/render/OCR progress events and UI, M27-05 distinct `pdfPasswordProtected` error copy, M27-07 page pluralization tokens (English verb tokens supplied only for English; Persian/Pashto page notes render no English verbs), preview action wrapper and single preview notice.
- `src/style.css`, `src/student-dashboard.css`, `src/dashboard-copy.js`: supporting layout/access/reconcile styling and EN/FA/PS dashboard access + reconcile copy.
- `src/auth-host.js`, `src/auth.js`, `src/auth-email.js`: M27-07 verified return-URL host allowlist hardening (`hosts` from `authHostStatus` required for every host including loopback; HTTP only for registered loopback; HTTPS otherwise; no credentials; `authorized` alone insufficient) and `M26-D09` fallback `sendWithContinueFallback` retrying without `actionCodeSettings` only on `auth/unauthorized-continue-uri` / `auth/unauthorized-domain` for account-creation verification, resend verification, and password reset.
- Regression tests/gates: `tests/mission27-regressions.test.js`; `tests/saved-sync-races.test.js` (19 M27-02/race cases including clocks, fresh/stale devices, multiple devices, concurrent erasure/sync and changed-list snapshot races, failed requests/retries, account switching, legacy metadata, no resurrection); updates to `tests/auth-email.test.js`, `tests/document-extraction.test.js`, `tests/mission24-document-pipeline.test.js`, `verification/auth-experience-browser.mjs`, `verification/mission25-pdf-regressions-browser.mjs`, `verification/document-ocr-integration.mjs`; `verification/mission27-hosted-functional-browser.mjs`; `package.json` script `test:mission27-browser`; `.github/workflows/web-checks.yml` step after `test:mission25-pdf` and before `document-preview-browser.mjs`.
- Deliverables and evidence in `docs/mission27/`: this handoff, `DEFECT-CLOSURE.md`, `DATA-INTEGRITY-REPORT.md`, `VERIFICATION-RESULTS.md`, `evidence/mission27-browser-report.json` (61 checks, 0 failures), `evidence/screenshots/*.png` (16 screenshots).

## Integration order

1. Confirm the target RC branch `mission24/functional-remediation` still contains baseline `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` (or rebase/review if Mission 26/31 advanced it). Do not rebase blindly over active hosted-test or localization changes.
2. Review and merge the draft PR from `work/mission27-hosted-functional-fixes` into `mission24/functional-remediation` through normal review; keep it draft until Mission 26 human gates and Mission 31 sign-offs are recorded.
3. Wait for the draft PR's `BursYar web checks` run (including the new `npm run test:mission27-browser` step) and all required checks to pass on the final head. CI status at the starting verified HEAD and for the follow-up head is recorded in `VERIFICATION-RESULTS.md`; read the PR checks page for live status.
4. Apply the branch to the release candidate build, run the release pre-flight/rehearsal separately on the clean merge commit, and only then follow the existing release process. No deploy or public release is authorized by Mission 27.
5. For any hosted verification later, use the staging/review process owned by Mission 26; do not modify the active review backend while its hosted testing runs. In particular, the D09 fallback is unit/source verified only and has not been exercised against live Firebase.

## Mission 31 localization coordination

Mission 31's localized-copy owner/branch was not available in this workspace. Mission 31 review state (`docs/TRANSLATION-REVIEW.json`) was not modified. All Mission 27 copy changes are recorded here for Mission 31 review before integration; all are EN/FA/PS with matching object shapes, and unit tests pin the University word rule (`دانشگاه` in Persian/Dari; `پوهنتون` only in Pashto).

### `src/dashboard-copy.js` — `dashboardCopy` (new M27-02 keys in EN/FA/PS)

- `savedReconcileTitle`
  - EN: `Saved scholarships need your choice`
  - FA: `بورسیه‌های ذخیره‌شده به انتخاب شما نیاز دارند`
  - PS: `ساتل شوي بورسونه ستاسو انتخاب ته اړتیا لري`
- `savedReconcileBody` (uses `{date}` filled with the localized server erasure date)
  - EN: `Your account data was erased on the server on {date}. This device still has saved scholarships that are not on the server. We cannot tell whether they were saved before or after that erasure. Choose whether to keep them and sync them to your account, or remove them from this device.`
  - FA: `اطلاعات حساب شما در تاریخ {date} در سرور حذف شد. این دستگاه هنوز بورسیه‌های ذخیره‌شده‌ای دارد که در سرور نیستند. نمی‌توانیم تشخیص دهیم که پیش از آن حذف ذخیره شده‌اند یا پس از آن. انتخاب کنید که آن‌ها را نگه دارید و با حساب شما همگام کنید یا از این دستگاه حذف کنید.`
  - PS: `ستاسو د حساب معلومات په سرور کې په {date} نېټه ړنګ شول. په دې وسیله کې لا هغه ساتل شوي بورسونه شته چې په سرور کې نشته. موږ نشو کولی وپېژنو چې دوی له هغه ړنګېدو مخکې ساتل شوي یا وروسته. وټاکئ چې دوی وساتئ او له خپل حساب سره یې همغږي کړئ، که یې له دې وسیلې څخه ړنګ کړئ.`
- `savedReconcileKeep`
  - EN: `Keep and sync to my account`
  - FA: `نگه داشتن و همگام‌سازی با حساب من`
  - PS: `ساتل او له حساب سره همغږي کول`
- `savedReconcileKeepNote`
  - EN: `This syncs your local saved scholarships to your account as new saves. Records from before the erasure may return to your account.`
  - FA: `با این کار بورسیه‌های ذخیره‌شدهٔ محلی به‌عنوان ذخیره‌های تازه با حساب شما همگام می‌شوند. ممکن است موارد مربوط به پیش از حذف دوباره در حساب شما ظاهر شوند.`
  - PS: `د دې په کولو سره ستاسو محلي ساتل شوي بورسونه د نویو ساتلو په توګه له حساب سره همغږي کېږي. ښايي له ړنګېدو مخکې موارد بیرته ستاسو حساب ته راشي.`
- `savedReconcileDiscard`
  - EN: `Discard local saved scholarships`
  - FA: `حذف بورسیه‌های ذخیره‌شدهٔ محلی`
  - PS: `محلي ساتل شوي بورسونه ړنګول`
- `savedReconcileDiscardNote`
  - EN: `This removes the saved scholarships from this device only. Your account on the server is not changed.`
  - FA: `این کار فقط فهرست ذخیره‌شده‌ها را از این دستگاه حذف می‌کند. حساب شما در سرور تغییر نمی‌کند.`
  - PS: `دا یوازې له دې وسیلې څخه ساتل شوي بورسونه ړنګوي. په سرور کې ستاسو حساب نه بدلېږي.`
- Existing M27-06 keys: `accessUnverifiedTitle`, `accessUnverifiedBody`, `accessNotEnrolledTitle`, `accessNotEnrolledBody`, `accessCheckingTitle`, `accessCheckingBody`, `accessUnavailableTitle`, `accessUnavailableBody`, `accessAccountNote`. Full exact strings are in `src/dashboard-copy.js`; FA copy uses `دانشگاه` where university appears and contains no `پوهنتون`.

### `src/auth-status.js` — `authStatusCopy` (M27-03 new keys in EN/FA/PS)

- `verificationTooManyTitle`
  - EN: "Please wait before requesting another verification email"
  - FA: "پیش از درخواست دوبارهٔ ایمیل تأیید کمی صبر کنید"
  - PS: "د بل تایید برېښنالیک غوښتنې دمخه لږ صبر وکړئ"
- `verificationTooManyBody(email)` — localized cooldown guidance (wait a few minutes; use an earlier email's link and select "I have verified it"); no provider name (`Firebase` removed); no immediate-retry encouragement.
  - EN: `The verification service received too many requests for ${email}. Wait a few minutes before requesting another link. If an earlier email arrived, open its link and select “I have verified it”.`
  - FA: `سرویس تأیید درخواست‌های بیش از حد برای ${email} دریافت کرد. چند دقیقه صبر کنید و سپس پیوند تازه بخواهید. اگر ایمیل قبلی رسیده است، پیوند آن را باز کنید و «تأیید کرده‌ام» را بزنید.`
  - PS: `د تایید خدمت د ${email} لپاره ډېرې غوښتنې ترلاسه کړې. څو دقیقې صبر وکړئ، بیا بل لینک وغواړئ. که مخکینی برېښنالیک در رسېدلی وي، لینک یې پرانیزئ او «ما تایید کړی» وټاکئ.`

### `src/documents.js` — `documentsCopy` (EN/FA/PS)

- New keys: `renderScanPage`, `pdfPasswordProtected` (distinct from `invalidPdf`).
- Updated copy/tokens: `extractedSummary`, `partialExtraction`, `emptyPagesNote`, `pageProvenance` now use localized page-word tokens (`{totalWord}`, `{pageWord}`) with helpers `totalPageWord` / `selectedPageWord`; English singular/plural corrected (`{be}`/`{aux}` filled only for English); Pashto distinguishes selected/total oblique page forms; Persian uses `صفحه`. Pashto `emptyPagesNote` is `{count} ټاکل شوې {pageWord} متن ونه لرل او خالي پاتې شوې.` and renders no English verb.
- Exact example strings:
  - `renderScanPage`: EN `Rendering scan page {page} of {total}…`; FA `آماده‌سازی صفحهٔ اسکن‌شدهٔ {page} از {total}…`; PS `د {total} سکن پاڼو له {page} پاڼه انځور کول کېږي…`
  - `pdfPasswordProtected`: EN `This PDF is password-protected. Remove the password or export an unlocked copy, then try again. BursYar cannot open encrypted PDFs.`; FA/PS instructions in the same file.
- `documents.fa` verified free of `پوهنتون`.
- **Pashto numeral consistency (`M26-D08`):** some Pashto page counts still use Latin digits (for example browser output `له 1 پاڼې څخه 1 پاڼه ...`). Per the instruction not to interfere with Mission 31, this was not changed here; fluent reviewers should standardize Pashto numeral formatting (or explicitly approve the current forms) during Mission 31 review.

### Other copy/grammar notes

- `authCopy.tooMany` (existing EN/FA/PS) is reused as the status text for the cooldown notice.
- `student-dashboard.css` adds only layout styles for `.dashboard-access*` and `.dashboard-saved-reconcile*`; no text.
- `tests/mission27-regressions.test.js` asserts FA copy in `dashboardCopy`, `authStatusCopy`, and `documentsCopy` contains no `پوهنتون`, and EN/FA/PS shape parity/localization for new reconcile keys.
- No Mission 31 branch or review state was modified; coordinate these keys/strings with Mission 31 before final copy freeze. Mission 26 `M26-B03` notes 287 pending rows in `docs/TRANSLATION-REVIEW.json` plus new copy from Mission 27, including the six `savedReconcile*` keys, `pdfPasswordProtected`, and `verificationTooMany*`.

## Blockers and unresolved items

1. **Mission 31 copy review pending:** localized strings are internally tested and parity-checked, but Mission 31 owner/human sign-off was not available in this workspace. This includes the six new M27-02 reconcile keys, M27-03 `verificationTooMany*`, M27-04/07 document copy, M27-06 access keys, and Pashto numeral consistency (`M26-D08`, `M26-B03` documents 287 pending rows plus new copy). `docs/TRANSLATION-REVIEW.json` was not edited.
2. **Mission 26 human/owner gates (`M26-B01`–`M26-B04`)** remain open: manual interactive smoke on the Vercel SSO-protected preview (`M26-B01`), live Google OAuth / account-linking check (`M26-B02`), fluent Dari/Pashto translation approval (`M26-B03`), and manual screen-reader pass (`M26-B04`).
3. **GitHub CI status:** on verified starting HEAD `19b82fed95a28d3d782e18dc6b5892670b9b92f8`, push run `51184230582` and pull_request run `51184242709` both completed **success** across all seven jobs. The M27-02 redesign/reconciliation HEAD is pushed separately; its exact run IDs and final status are recorded in `VERIFICATION-RESULTS.md` and on PR #192. No local environment substitutes for the CI runner matrix.
4. **Hosted/live verification not performed:** by design (no redeploy, no active review backend modification while Mission 26 runs, no production/main changes). Browser evidence is local with synthetic fixtures and mocked auth; auth/emulator suites use local Firebase emulators and synthetic accounts. The `M26-D09` fallback is verified by unit tests/source pins, not against live Firebase; `M26-B01`/`B02` require the owner.
5. **Not-run optional toolchains:** optional Python extractor/privacy workflows, macOS helper, live smoke, performance/motion/CLS probes and stamped release:check/rehearsal were not run locally; see `VERIFICATION-RESULTS.md`.
6. **No remaining M27-02 clock-skew blocker and no server proposal:** device wall-clock timestamps are never used as proof; ambiguous local records require explicit localized confirmation bound to the exact server `erasedAt`; no server schema/protocol change is needed.

## Rollback instructions

Mission 27 is client-code + tests + docs only; no backend schema, Firestore rules, Firebase claims, hosting config, or data migration was changed. Rollback options, in increasing scope:

1. **Before merge:** close the draft PR and delete/abandon `work/mission27-hosted-functional-fixes`; `mission24/functional-remediation` is untouched. No production state exists to roll back.
2. **After merge to the release candidate, before any deploy:** revert the merge commit (or all Mission 27 commits) on `mission24/functional-remediation`:
   - `git revert -m 1 <merge-commit-sha>` for a merge, or revert the Mission 27 commits in reverse order up to `3df660a7bd4aa8dce0c8bcb785827bfdce76ee03` (including `a811866938574e5a21217392071c41dca1d07242`, `53ab8cca019c14a7273eb4c0d3dfd5e6ce8dbb5b`, `19b82fed95a28d3d782e18dc6b5892670b9b92f8`, the M27-02/reconciliation commit `5207c9ca011e21e36309bc6f5c1c3ad6a2a2d82c`, the snapshot-binding follow-up and any documentation follow-up).
   - Re-run `npm test`, `npm run build`, and the browser/auth checks required for the release candidate.
3. **After a future deploy (if approved separately):** redeploy the previously approved RC build; no server/backend rollback or data repair is required by Mission 27 because `engine/` and backend state were not modified. Saved-sync metadata is additive: once clients write the `reconcile` marker or drop legacy `addedAt`, reverting to a pre-redesign frontend restores its older behavior (including the old clock-skew caveat and the pre-M27-02 erasure handling) but does not corrupt the local saved list or metadata JSON. No erasure/resurrection server changes were introduced. If an emergency rollback must avoid ambiguous offline behavior, consider having clients clear only the saved-sync metadata key (not the saved list) while server `erasedAt` remains authoritative.
4. **Verification of rollback:** confirm `git diff 72d32c62caaceaf8d2a4ab7d202a22bf1d349f42..HEAD -- engine/ firebase* .github/workflows/deploy*` is empty for Mission 27 (only `web-checks.yml` browser workflow changed) and that the release candidate's existing hosted security settings remain unchanged.
