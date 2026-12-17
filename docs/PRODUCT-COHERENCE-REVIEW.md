# Product coherence review

This is a scoped review batch, not release approval. The design reference was `work/restore-approved-ai-studio-hero` (`b0183d0`); `main` was `d2604c2`. The review base, `d270c312bd9ae86b1069e4b51f9a00c4573bbf00` ([#157](https://github.com/AfghanistanianHub/BursYar/pull/157)), already carries the approved hero, Bedrock, and the mobile, cancellation and extraction-cleanup changes. The separate [security draft #155](https://github.com/AfghanistanianHub/BursYar/pull/155) requires isolated backend provisioning and was not combined or ported here.

## Findings and changes

| Priority | Surface | Finding and treatment |
| --- | --- | --- |
| High | Discovery → source check | A previous manual source could remain in the analyzer after selecting a new scholarship. The catalog now hands off one validated public URL to the shell. Source selection clears previous text, receipts and approval and aborts stale work; it does not fetch or submit. Browser history keeps the catalog and its filters. The authenticated dashboard uses the same source-selection event. |
| High | Evidence presentation | The illustrative hero showed an unexplained `87%` despite missing and unclear evidence. The example and approved assets stay, but the numeric score is gone. Actual verdict logic, evidence and catalog records were not changed. |
| High | Public task navigation | Find, Check and Prepare now have their own localized heading and document title. The chosen workflow comes first in DOM and visual order without duplicating its DOM or state; the default order returns for other routes. The skip link stays on the task. |
| Medium | Mobile, account and RTL | Mobile navigation stays inside the viewport and closes on selection. The account dialog reuses action styles, preserves private dashboard intent in the main-site link, and the narrow sign-in preference uses a two-column grid. Shared paper, ink, rule and blue match the approved palette; RTL underline spacing, analyzer numbering, an incorrect Dari link and startup recovery copy were adjusted. Confirm/Flag evidence controls and header account, language and menu controls meet 44px, and the skip link uses readable ink and a visible focus outline. Live Escape dismissal, menu geometry and the account actions were inspected on the current preview in all three languages; the RTL stale attribute seen earlier was not reproduced on the final pass. URLs, timestamps and original source text remain source data. |
| Medium | Privacy, cancellation | Browser diagnostics no longer include raw exception messages. A replaced analyzer cancels pending work instead of leaving it running after a language render. This is not the separate backend privacy control rollout. |

## Verification and gates

- Review-only GitHub Actions runs existing Node tests, evaluation, signed-out/discovery tests, real OCR, dashboard integration and an English/Dari/Pashto matrix at 320, 390, 768, 1024, 1280 and 1440 px. The public matrix checks a single visible page heading, route entry, overflow, skip-link and mobile menu keyboard behavior, and captures viewport screenshots. The dashboard matrix captures the six dashboard views with synthetic identity and a test SQLite gateway. Cloud results and artifacts are the source of truth for exact candidate counts.
- The review job compares the candidate and the AWS performance baseline using the existing cold-load harness (390×844, 150 ms latency, 200 KB/s download, two cold runs per locale), plus synthetic wake cancellation and extraction cleanup. No hosted AI calls or personal inputs are required.
- Cloud review run `153185668416` at `1593c87` passed every verification step; its only failing step is the scholarship freshness gate. The Node suite passed (866 tests: 861 passed, 5 skipped, 0 failed), deterministic evaluation passed (60/60), the mocked browser matrix passed (all 15 language/width cases), the 24 localized sign-in feedback cases passed, the signed-out account checks passed, the research handoff and Back preservation checks passed, the 72-shot public route matrix passed, the 108-shot six-route/six-width dashboard matrix passed, and real PDF/OCR integration passed. The cold-mobile baseline comparison step passed. The authentication-feedback check exposed a duplicate sign-in-button selector after the main-site action began sharing a class; that action now has its own class. The dashboard harness also exposed that its proxy forwarded an absent Authorization header as `undefined`; the harness now omits it and the dashboard suite passes.
- Prior performance evidence, **not a fresh result for the final commit**: PR #157 reported mean LCP EN 1450 ms, FA 1452 ms, PS 1446 ms and CLS EN 0, FA .0020, PS .0026 after Bedrock integration. An intermediate candidate run measured EN 1448 ms, FA 1464 ms, PS 1460 ms, synthetic wake probe 51 ms, cancellation 0 ms and cleanup 152 ms. The baseline comparison step passes in the final review run. These figures describe controlled cold runs, not production or provider latency, and are not a claim that the final layout was formally benchmarked against those exact per-locale values.
- Scholarship freshness remains a release gate. The baseline run identified Chevening, Gates Cambridge, NYUAD, AUAF Online, MESPOM, KAUST, Yenching and MMEG US/Canada as overdue. Neither the checker nor verification dates were changed. An official-source reviewer must verify claims before changing dates.
- Still required for release: fluent review of Dari and Pashto, live Google/Firebase and hosted durable save/sync with an approved synthetic test account, hosted Bedrock/consent and scanner readiness, and assistive-technology acceptance. Original institutional evidence is not machine-translated or replaced. No deployment or merge is authorized by this report. The review branch remains a draft.



## Multilingual and accessibility pass, 2026-12-16

### Language corrections

The machine first pass normalized the working vocabulary without changing original source quotations or scholarship records:

- Dari uses `صفحۀ کاری` for dashboard, `اسناد` for documents, `کارنامه` for transcript, `گام` for step, `محصل` for student, `خانۀ رضایت` for consent box, `شواهد` for evidence and `ارائه‌نشده` rather than `مفقود` for an absent item. Consistent phrases now cover task status, evidence labels, deadline/source controls, and deletion notes.
- Pashto uses `سیسټم`, `بورس`, `شرطونه`, `اوسني` for current conditions, `راوړل` for loading, `د رضایت خانې نښه کړئ` for consent instructions and corrected task-status controls. Evidence wording distinguishes evidence from a document.
- Native story counters now use the selected locale's numerals. ISO source-check dates remain machine-readable evidence, not a translation target.
- Approved credential-verification names (`تأیید مدارک`, `تأیید اصالت مدارک`, `د سند تایید`, `د سند اصالت تایید`) are preserved by the existing approved v0 integration test.

This is **not** native-speaker approval. `docs/TRANSLATION-REVIEW-WORKSHEET.md` records the remaining lexical and grammatical decisions that need qualified Dari and Pashto reviewers. No native speaker has signed off, and the product does not claim otherwise.

### Accessibility verification

- Automated axe checks now include `wcag2a`, `wcag2aa`, `wcag21aa` and `wcag22aa` on public routes and the main interaction suites. The public-route matrix checks four routes in three languages at 320, 390, 768, 1024, 1280 and 1440px, including form-label associations, mixed-direction inputs, status regions, reflow, visible skip-link focus, mobile-menu focus/Escape, reduced-motion scroll behavior, accessible control target sizes of at least 24px, and native account-dialog modality, focus placement, Escape dismissal and focus restoration.
- Existing mouse/keyboard flows and tests cover sign-in feedback, source selection and Back, upload/review, document deletion, eligibility, plan tasks, save/sync/reload, and empty-plan recovery. A real screen reader or other assistive technology was not available; these checks are automated browser, DOM, keyboard and axe verification, not a screen-reader acceptance test.

### Hosted journey readiness

The mocked journey verifies the UI, local plan store and test API contracts, not live account persistence. Live hosted authentication could not be exercised: preview hosts (`*.amplify.app`, `*.vercel.app` preview aliases and FreeMilk preview) are not authorized Firebase domains for Google sign-in, and no owner-approved, enrolled synthetic account was supplied. No account was created and no production credentials were changed.

Owner procedure when an approved synthetic account exists:

1. Use the authorized production origin (or add the test origin to Firebase Authentication's authorized domains).
2. Sign in with the approved synthetic account; do not enter a real student record.
3. Save a declared profile, upload a synthetic TXT document, review its extracted fields, assess a reviewed scholarship, and save the action plan.
4. Press **Sync now**, reload, confirm the plan remains, sign out, sign in again, and confirm the account copy returns.
5. Record the tested commit/build stamp, origin, locale, result and any failure code. Do not record credentials or personal data. A successful health check is not proof of scanner or inference readiness.

### Final automated regression run

GitHub Actions run [`49754035755`](https://github.com/AfghanistanianHub/BursYar/actions/runs/49754035755), job `153272239000`, at verified code commit `788a393` finished in 8m29s. Every product verification step passed. The only failing step is the scholarship freshness release gate, with the same eight overdue rows and no check-date or source changes.

- Node unit, integration and multilingual tests: 868 tests, 863 passed, 5 skipped, 0 failed.
- Deterministic evaluation: 60/60 passed.
- Public route matrix: 72 screenshots across 4 routes × 3 locales (en/fa/ps) × 6 widths (320, 390, 768, 1024, 1280, 1440), including WCAG 2.2 AA automated axe, labels, control targets, reflow, reduced motion, keyboard skip link and mobile menu, and dialog modality, focus, Escape dismissal and focus restoration. The dialog checks now pass in every locale and width.
- Research browser, signed-out browser, localized auth feedback, mocked browser matrix, dashboard browser, dashboard visual, document review, document library, plan tasks, empty plan, real OCR and the cold-mobile baseline comparison all passed.
- The public-route focus check exposed two product issues, both fixed: a late auth-state re-render replaced the focused account control while the dialog was open, and the lazy dashboard mount re-inserted `#account-controls` into the same dialog, removing the focused node. The account dialog now keeps keyboard focus inside the modal across both paths.
- The mocked journey still verifies UI, local plan storage and test API contracts, not live account persistence. Hosted Google sign-in, durable save/sync and scanner/provider readiness remain unverified for the reasons above.

The documentation-only commit after `788a393` records this run and changes no application code. This run is not native-speaker linguistic approval, assistive-technology acceptance, hosted sign-in/persistence verification or release approval. The eight overdue scholarship rows, hosted save/sync with an approved synthetic account, hosted Bedrock/consent/scanner readiness and assistive-technology acceptance remain release blockers.
