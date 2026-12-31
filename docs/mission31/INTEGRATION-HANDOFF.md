# Mission 31 — Integration Handoff

## Branch and baseline

| Item | Value |
| --- | --- |
| Repository | `AfghanistanianHub/BursYar` |
| Baseline branch | `work/mission27-hosted-functional-fixes` |
| Baseline SHA | `29aa3d2ac0bd2e2c7624ef59bf1ac86c62452ca3` (Mission 27 snapshot-binding hardening + final docs) |
| Integration branch | `work/mission31-localization-integration` |
| Branch base | Cut directly from the baseline SHA; no rebase, no squash, no history rewrite |
| Verification head (all jobs green) | `1c7b4af` |
| Draft pull request | #193, into `work/mission27-hosted-functional-fixes`: https://github.com/AfghanistanianHub/BursYar/pull/193 |
| Mission 29 audited snapshot | `691bc002e412ad19a5eba8ce337f627cccdd4911` — the audit was supplied as an attachment and reconciled against the current source; see `MISSION29-RECONCILIATION.md` and `docs/mission29/MISSION29-PATCH-MANIFEST.json` |
| Mission 26 evidence | `audit/mission26-hosted-acceptance` at `9e831f03c937c578bb612c9c826aa3dd368a393d`, read through the Mission 27 reports that quote it |

Final branch SHA, CI run identifiers and check results are recorded in `VERIFICATION-RESULTS.md` and on the pull request page, which is the live source of truth.

## What is in the branch

### Source changes (all client-side)

| File | Change |
| --- | --- |
| `src/localized-number.js` | New. One numeral formatter per language; Pashto digits are shaped in code because Chromium ignores the numbering-system extension |
| `src/student-dashboard.js` | Erasure-confirmation date from `formatLocalizedDate`; dashboard counts from the shared formatter |
| `src/documents.js` | Page counts, progress, provenance, claim pages and stage numbers from the shared formatter |
| `src/verifications.js` | Document ordinal from the shared formatter (the `fa-AF` shortcut for Pashto is gone) |
| `src/analysis-workspace.js`, `src/analyzer.js`, `src/source-preview.js`, `src/research-explorer.js`, `src/main.js` | Counts from the shared formatter |
| `src/auth-copy.js` | Pashto `showLabel`: `وښایئ` |
| `src/dashboard-copy.js` | Pashto plan-task toggle labels: `وښایئ`; Mission 29 accepted fixes: evidence wording (`شواهد`) in FA and PS plan strings, submission/admission verbs in PS, and the duplicated `سند` removed from `degree_document` |
| `src/verifications.js` | Mission 29 accepted fixes: `referenceHint` Pashto negation restored (`ونه لیکئ`); `verifiedLocked` Pashto agreement (`تایید شوې پایله … کېدای نه شي`) |
| `src/gap-actions.js` | Mission 29 accepted fix: FA `check_stated_minimum` says `سابقهٔ تحصیلی` (record), not `مدرک` (document) |
| `src/research-copy.js` | Mission 29 accepted fix: FA `eligibilityEligible` says `واجد شرایط بودن` (eligibility), not `شرایط پذیرش` (admission); Pashto agreement `کتل شوی دی` |
| `src/home-shell.js` | Mission 29 accepted accessibility fix: Pashto `navLabel` `اصلي لارښود` (was `اصلي تګلاره`) |
| `src/sign-in-action.js` | Mission 29 accepted spelling fix: Pashto `checking` `کتل` (was `کتنل`) |
| `src/hero-instrument.js`, `src/home-copy.js` | Mission 29 U14: the sample-transcript SVG's `aria-label` is localized (EN/FA/PS `instrument.paperAria`) instead of hardcoded English; copy only |

No server, engine, schema, rule, claim, hosting or configuration file changed. `src/saved-sync.js`, `engine/`, `firestore.rules`, `render.yaml`, `vercel.json` and `firebase*` are untouched, and `git diff 29aa3d2..HEAD` over them is empty.

### Registries and evidence

| File | Change |
| --- | --- |
| `docs/TRANSLATION-REVIEW.json` | 287 → 316 rows: seventeen Mission 27 keys registered with `addedInMission31`, ten from the Mission 29 reconciliation (`referenceHint`, `verifiedLocked`, `planTaskMarkDone`, `planTaskMarkOpen`, `createdEmailFailed`, `signedIn`, `verifySendFailed`, `timeout`, `hostNote`, `retryAction`), and the last two (`pdfPasswordProtected`, `renderScanPage`) in the closure; accepted Mission 29 revisions updated in the rows; the `showLabel` row updated to the corrected string |
| `docs/mission31/review-notes.json` | Machine-readable input: patch manifest, unregistered-finding list, terminology list, per-key review annotations |
| `scripts/mission31-localization-audit.mjs` | Generator: writes the manifest, both worksheets and SHA256SUMS; verifies every recorded patch and every newly registered row against source |
| `package.json` | `localization:audit` script |
| `tests/mission31-localization.test.js` | Numeral, shared-formatter, Pashto-date, university-word and imperative gates |
| `tests/frontend-i18n.test.js` | The main-shell pin now expects the shared formatter |
| `verification/mission27-hosted-functional-browser.mjs` | Pashto erasure-confirmation scenario (7 checks) |
| `verification/mission31-erasure-320-browser.mjs` | New. The keep/discard erasure confirmation at 320 px in EN, FA and PS: overflow, button names and sizes, focus order and ring, date digits and RTL/LTR, and no server write before the choice |
| `.github/workflows/mission31-audit.yml` | Keeps the generated deliverables current: runs the generator when the registry, a deliverable or the generator itself changes, and commits only `docs/mission31/` |

### Deliverables in `docs/mission31/`

`LOCALIZATION-INTEGRATION.md`, `TRANSLATION-RECONCILIATION.json`, `TERMINOLOGY-REGISTER.md`, `DARI-HUMAN-REVIEW.tsv`, `PASHTO-HUMAN-REVIEW.tsv`, `RTL-ACCESSIBILITY-REPORT.md`, `VERIFICATION-RESULTS.md`, this handoff, `SHA256SUMS`.

## Integration order

1. Read `VERIFICATION-RESULTS.md` and the pull request checks. Do not integrate on a red check or on a superseded head.
2. Have a qualified Dari and a qualified Pashto reviewer work through `DARI-HUMAN-REVIEW.tsv` and `PASHTO-HUMAN-REVIEW.tsv`. Each row needs a decision, an identity and a timestamp; the worksheets ship with those columns empty on purpose. Until then every row is `PENDING_HUMAN_REVIEW`, including the seventeen added in this branch.
3. Run a manual screen-reader pass on the erasure confirmation in Persian and Pashto (see `RTL-ACCESSIBILITY-REPORT.md` §8). No automated suite replaces it.
4. Merge this branch into `work/mission27-hosted-functional-fixes` (or into the release candidate, if Mission 27 has already advanced) through normal review. Keep it a draft until steps 2 and 3 are recorded.
5. Only then hand the release candidate to Mission 28 for hosted acceptance and Mission 30 for the independent audit.

## Remaining blockers

1. **Mission 29 reconciliation applied by hand.** The audit was supplied as an attachment; its 287 rows were reconciled here and the truncated manifest reconstructed in `docs/mission29/MISSION29-PATCH-MANIFEST.json`. The accepted fixes are applied; the remaining proposals and all reviewer items are still open and listed in `MISSION29-RECONCILIATION.md`.
2. **No human translation approval.** `docs/TRANSLATION-REVIEW.json` still holds `reviewers: []`, and the worksheet columns for decision, identity and timestamp are empty. Mission 26 `M26-B03` stays open.
3. **No manual screen-reader testing.** Mission 26 `M26-B04` stays open.
4. **Hosted and live verification not performed.** No redeploy, no active review-backend change, no live Firebase or Meta check, no OAuth round-trip. Mission 26 `M26-B01` and `M26-B02` stay open.
5. **Erasure confirmation at phone widths.** Now covered at 320 px in EN, FA and PS by `test:mission31-browser` (overflow, button accessibility, focus order, date digits, RTL/LTR); the 320–1920 px document matrix and 1280 px Mission 27 gate remain as before.
6. **Terminology decisions left to the reviewer.** Dashboard, link, email address, GPA and step wording differ between shipped copy and the owner preference; `TERMINOLOGY-REGISTER.md` §3 lists each with the reason it was not substituted.
7. **Hero transcript image label now localized.** `src/hero-instrument.js` no longer hardcodes the English `aria-label`; it uses `homeCopy[language].instrument.paperAria` (M31-P12), with دانشگاه in Persian and پوهنتون in Pashto. The key is recorded as an unregistered finding; `tests/mission31-localization.test.js` pins the localized label. Manual screen-reader confirmation is still open.

## Rollback

The branch is client-side code, tests, generated docs and one workflow that regenerates those docs. It changes no data format, no protocol, no schema and no hosting configuration, so no data repair is implied by a rollback.

1. **Before merge:** close pull request #193 and leave `work/mission31-localization-integration` unmerged. Nothing outside the branch changed.
2. **After merge, before any deploy:** revert the Mission 31 commits in reverse order on the target branch, or `git revert -m 1 <merge-commit>` for a merge commit. The commits are:
   - the three source and test commits (`3320dfc`, `ca59358`, `1c7b4af`);
   - the documentation commits (`76b912a`, `2835ea8`, and this one);
   - the generated-artifact commits, which touch only `docs/mission31/`.
3. **After a deploy, if one is separately approved:** redeploy the previously approved build. Because `docs/TRANSLATION-REVIEW.json` is data-only and the app reads no copy from it, reverting it has no runtime effect; the registry rows simply disappear from the review queue.
4. **Behaviour that reverting restores:** Pashto counts return to Latin digits and the Pashto erasure date returns to the browser's English fallback. Both are visible regressions, not silent ones. No saved list, erasure watermark, plan, document or profile is affected by either direction.
5. **Verification of a rollback:** `git diff 29aa3d2..HEAD -- engine/ firestore.rules firebase* render.yaml vercel.json .github/workflows/web-checks.yml` should be empty, and `npm test`, `npm run build` and the browser matrix should pass as they did at `29aa3d2`.

## Notes for the reviewer

- The generator is repeatable: `npm run localization:audit` rewrites the manifest, both worksheets and `SHA256SUMS` from the registry and exits non-zero if any recorded patch or newly registered row is missing from source. Re-run it after any copy change instead of editing the worksheets by hand.
- `docs/mission31/review-notes.json` is the only hand-maintained input. Adding a term, a patch or a finding there is enough for the next audit to include it.
- The worksheets deliberately contain no decision, identity or timestamp. Filling those in is the human reviewer's task, and the approval rule in `docs/TRANSLATION-REVIEW.json` still governs.
