# Mission 25 CI Failure Analysis

Date: 2026-12-22 (UTC)
Baseline: `21f500006bd097d9f5d71526ead1eab3cf32da4c`
Branch: `mission24/functional-remediation`
Final implementation commit: `1936b2137c5d125937fcd362ad24570fbb6879aa`
Draft PR: https://github.com/AfghanistanianHub/BursYar/pull/190 (draft; **not merged**)
Baseline failing Actions run: `50932434585` (three failing jobs despite reported local verification)

## Summary

| Job | Job ID | Failing step / script | Root cause | Mission 25 change |
| --- | --- | --- | --- | --- |
| `verify` | `157228091097` | `npm audit --omit=dev` | `parse5@8.0.1` is in GHSA-wp8c-jm64-5g84 (HIGH, vulnerable `7.0.0–8.1.0`) | Upgraded `parse5` to `8.1.1` in `package.json` and `package-lock.json`; no `--force`; audit now reports 0 vulnerabilities |
| `browser` | `157228091029` | `verification/document-review-browser.mjs` | Locator `#documents > form` then `button` matched two submit controls introduced by Mission 24 | Replaced generic button selectors with semantic `button[type="submit"]` for the intended action; assertions unchanged |
| `emulator` | `157228091310` | `verification/mission24-student-journey.mjs`, step `11-inspect-official-sources-and-evidence` | Test race: the stale reader from step 07 stayed in the DOM until the open-document GET completed; the URL was typed into the old input and the click fired before the new reader was ready | Wait for `#documents` `aria-busy` release, assert the URL input value, and assert the exact evidence copy; evidence/unknown semantics unchanged |

Two additional latent failures were found by running the full browser job locally against Mission 24's code, and were fixed before pushing:

1. `verification/document-preview-browser.mjs` failed at line 44 (checkbox timeout). Its `page.route('**/src/document-extraction.js', …)` mock exported only `extractDocumentText`, but Mission 24's `src/documents.js` imports `{extractDocumentText, progressSummary}`. The whole module failed to load. The mock now also exports `progressSummary(){return null;}`; the script passes across EN/FA/PS.
2. `verification/dashboard-browser.mjs` failed at line 223 (`expect(dashboard.locator('.dashboard-saved-empty a')).toBeFocused()`). The clear handler in `src/student-dashboard.js` focused the empty-state link, then the asynchronous `runSavedSync()` completed and called `renderSaved()` again, replacing the DOM and dropping focus to the body. `renderSaved()` now captures the active control (`.dashboard-saved-empty a` or `[data-saved-clear]`) before `replaceChildren` and restores focus after rendering. The script now passes and keyboard focus is preserved during sync re-renders.

## M25-01 dependency security

- Advisory: GHSA-wp8c-jm64-5g84, HIGH, `parse5` `7.0.0–8.1.0`.
- Baseline direct dependency: exact `"parse5": "8.0.1"` (`package.json`, `package-lock.json`).
- Fix: exact `"parse5": "8.1.1"`; its required transitive dependency `entities` moved `8.1.0 → 9.0.0` in the lockfile. No other direct dependency changed. `npm audit fix --force` was not used.
- Compatibility: Node engine for `entities@9.0.0` is `>=20.19.0`; the project requires Node `>=24.12 <25`. `parse5` is imported only in `engine/source-fetch.js` (`import {parse} from 'parse5'`), for HTML parsing during public source retrieval. No API usage changed.
- Verification: `npm audit --omit=dev` → `found 0 vulnerabilities`, exit 0; `npm test` 1231 tests / 1226 pass / 0 fail / 5 skipped; `npm run test:evaluation` 60 checks passed; source-fetch, evidence compilation, research browser and full local journey suites passed. Details in [SECURITY-DEPENDENCY-REMEDIATION.md](SECURITY-DEPENDENCY-REMEDIATION.md).

## M25-02 document review browser regression

File: `verification/document-review-browser.mjs` (and the same pattern in `verification/record-rehearsal-demo.mjs`).

Before, the script used `form.locator('button')` after locating `#documents > form`. Mission 24 added document controls (including the cancel and refresh controls) so the form can contain more than one button; Playwright strict mode correctly reported two matches instead of silently selecting one.

Fix: select the intended primary submit control explicitly with `button[type="submit"]` in the upload/retry/review/second-form actions (`#documents > form button[type="submit"]`, `review.locator('button[type="submit"]')`, second-form submit, etc.). The "lost response" recovery flow now opens the paste disclosure and uses the same unambiguous submit selector. No assertion was removed and no `.first()`/`.nth()` arbitrary selection was added.

Local result after fix: `node verification/document-review-browser.mjs` exit 0 for EN/FA/PS (log [evidence/raw/logs/suite-summary.log](evidence/raw/logs/suite-summary.log); detailed run in CI).

## M25-03 student journey step 11 regression

File: `verification/mission24-student-journey.mjs`, step `11-inspect-official-sources-and-evidence`.

### Observed failure

`expect(publicCheck.locator('[role="status"]')).not.toHaveText('', {timeout: 15000})` timed out at step 11. The baseline `emulator` job failed while the same script passed on pull-request runs, which pointed to a timing/state race rather than a deterministic product defect.

### Reproduction and root cause

Reproduced deterministically with a 400 ms delay on the open-document `GET` (`/tmp/m25-race-proof.log`, summarized below). Sequence in the test and `src/documents.js`:

1. Step 07 leaves a prior document reader on the page.
2. Step 11 selects the saved six-page document and clicks **Open document**.
3. `src/documents.js` starts an asynchronous `GET /api/documents/:id`, but the previous reader (including `.document-source` and the public-reference form) stays visible until that request finishes.
4. The test immediately filled `input[type="url"]` and clicked the submit button. Under CI timing, the fill landed on the old reader's input; then `show()` replaced the reader DOM with the newly fetched document before the click/validation completed.
5. The click therefore hit the fresh form with an empty URL. `reportValidity()` returned false, no status/evidence was written, and the non-empty-status assertion timed out.

The evidence code itself worked correctly: a valid URL must be submitted before the public-reference status text is written. The defect was the test assumption that `.document-source` being visible meant the selected document had finished loading.

### Fix (test race only; evidence semantics preserved)

- Wait until the shared `#documents` busy lock is released: `await expect(page.locator('#documents')).not.toHaveAttribute('aria-busy','true',{timeout:15000})` before typing in the reader.
- Assert the URL input accepted the value: `await expect(publicCheck.locator('input[type="url"]')).toHaveValue('https://example.edu/award')`.
- Replace the weak non-empty assertion with the expected evidence outcome: `await expect(publicCheck.locator('[role="status"]')).toContainText(/appears on this public page/i,{timeout:15000})`, and additionally assert the copy includes `does not authenticate your individual document` and the submitted URL.

No unknown/evidence presentation, validation rule, authentication, or privacy behavior was weakened. The public reference check continues to say only that the URL appears on a public page and does not authenticate the student's document.

### Deterministic race proof (summarized)

`/tmp/m25-race-proof.log` reproduced the failure with a 400 ms delayed `GET /api/documents/:id`: old reader present → URL typed → reader replaced → empty URL submitted → `reportValidity()` false → status remained empty → timeout. With the busy-lock wait and value assertion, the same delayed GET passes because the test waits for the new reader.

## Mission 25 CI follow-up: browser PDF reload/reopen race

### First push (`18fc5dfe50837b98c0e990190d8f4e5a1411ef59`)

The first push passed `verify`, `emulator`, `macos-helper`, `trafilatura-integration`, `docling-integration` and `presidio-integration` on both the push run `50951094782` and pull-request run `50951102518`. The `browser` job failed at the new step `npm run test:mission25-pdf` (push job `157290386148`, PR job `157290411753`).

- CI uploaded `verification/artifacts/m25-pdf-regressions.json` through the always-run `browser-evidence` artifact. The report showed **25 of 26 checks passed**; only `11-fifty-page-reload-reopen` failed with `detail: provenance="PDF: 3 pages · extracted 3 (text layer + OCR)"`.
- The 50-page save and HTTP retrieval checks (09/10) passed; the failure was in the test's library reopen sequence after `page.reload()`.

### Second push (`f4a6c7f6d953ccfd293fa367dd7e4824fb66beea`): assertion wait not enough

Commit `f4a6c7f` waited for the 50-page provenance and source after clicking Open. The PR run `50953994160` passed the PDF step in 9 s, but the push run `50953986898` failed the same step again (job `157300084522`, 37 s). The job log shows `expect(locator).toContainText(expected)` timed out after 30 s with the receiver still on `PDF: 3 pages · extracted 3 (text layer + OCR)`, and the artifact report again had only the first 23 checks (the thrown assertion was not recorded in the report). The wait hid the race instead of removing it.

### Root cause and final fix (`1936b2137c5d125937fcd362ad24570fbb6879aa`)

- After reload, the test clicked `refresh-library` while the automatic mount refresh (`getInferenceToken().then(() => busy(refreshLibrary))`) was loading or about to load the library.
- The click queued a second `refreshLibrary()`. The test polled for the 50-page `<option>` (already present from the first refresh) and selected it, but the second refresh then ran `chooser.replaceChildren()` and repopulated the chooser, resetting `chooser.value` to the first option (the 3-page mixed PDF) before **Open document** was clicked. The reader therefore stayed on the 3-page document; timing decided whether the second refresh ran before or after the click.
- Fix in `1936b21`: do not click refresh after reload. Wait for the auto-loaded `option[value=fiftyStored.id]`, wait for `#documents` to release `aria-busy`, select the 50-page ID, assert the chooser value, click **Open document**, wait for the 50-page provenance/source and busy release, then run the check. The suite now also records an uncaught error as a failed `suite-error` check in the JSON report before rethrowing.
- Local verification: `npm run test:mission25-pdf` passed **26/26** on three consecutive runs; log [evidence/raw/logs/mission25-pdf-regressions.log](evidence/raw/logs/mission25-pdf-regressions.log), report [evidence/raw/reports/m25-pdf-regressions.json](evidence/raw/reports/m25-pdf-regressions.json). Remote CI on `1936b21` is recorded in [FINAL-VERIFICATION.md](FINAL-VERIFICATION.md).

## Local verification after fixes

All existing local suites were run, including the three previously failing CI commands and the full browser-job script list (see [FINAL-VERIFICATION.md](FINAL-VERIFICATION.md) and [evidence/raw/logs/suite-summary.log](evidence/raw/logs/suite-summary.log)). Local passes are not treated as a substitute for remote CI; CI results on the final head are recorded in FINAL-VERIFICATION.md.

## Remaining risk

- Remote CI on the final head is the authoritative check; see [FINAL-VERIFICATION.md](FINAL-VERIFICATION.md).
- Hosted preview verification remains blocked by Vercel SSO, lack of authorized hosted synthetic accounts, and the review backend still pinned to the Mission 22 origin. Those are owner/ChatGPT actions listed in [HOSTED-DEPLOYMENT-HANDOFF.md](HOSTED-DEPLOYMENT-HANDOFF.md).
