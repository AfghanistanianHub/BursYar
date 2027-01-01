# Mission 42 — Verification results

> **Final remediation update (2026-12-26):** the earlier candidate results below
> are superseded by the final candidate recorded in
> [FINAL-INDEPENDENT-RECHECK-HANDOFF.md](FINAL-INDEPENDENT-RECHECK-HANDOFF.md).
> The translation registry now has **387** pending rows (382 + 5 remediation
> rows), the pinned benchmark covers 6 synthetic documents (18 runs: 87/87 after
> fields, 18/18 detected, 0 failed) plus 15 remediation cases, and the earlier
> 1,437-test / 75-field figures are historical. No universal 100% accuracy claim
> is made. See [FINAL-OCR-REMEDIATION.md](FINAL-OCR-REMEDIATION.md) and
> [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md).

Date: 2026-12-25/26 (UTC). Environment: Node v24.22.1, npm 11.19.1, Linux cloud
sandbox, Playwright Chromium headless shell 159.0.8154.6 with local
library/font paths. No hosted service, live API, paid service, production
configuration or deployment was contacted. Admin Studio and Research Studio
were not changed.

Implementation commit: `5906c4290f383cfdc7425240a9a6c20ff75c4b44`.
Reconciliation merge commits: `25b8c8f2401837c702e70a9730870d3c091034db`
(integrates independent audit fixes M42-01 to M42-06 from `5555377`) and
`dff3bbbaf7fbe9b3cfc1e4576ea7326499c471c4` (PNG header/CRC guard and
uncached Pashto OCR race test fixes), `7327813a95fbe145c4e83c6dbca0314f38e84fb7`
(medium-confidence stray-mark readability guard),
`17f5829112de69ce6219f046605201a2e556488d` and
`189205ad1f03fe3dda027fb6f0b571437f13c7cc` (automatic wordless-noise gate,
19/50-page scan test and Mission 41 handoff documents),
`9d598294020f3bf468ea9bb62d7f86984aaa8a67` (merge of the above), and
`6cf3b896d28f678a2ced187de2e73723ecd1e6ab` (final code head; keeps manual
medium-confidence numeric/short OCR and flags unmarked Arabic under manual
mixed/combined choice as ambiguous; the Mission 25 faint-scan manual fallback
passes with both automatic guards).
Audited baseline: `4e03bf39876e2b00b8dbac585ce033dedb3f953a`.
Final documentation head: the commit that adds this file; its GitHub Actions
run is recorded on PR #203 and in the final report (a commit cannot contain its
own run result).

## 1. Local checks

| Check | Result | Details / notes |
| --- | --- | --- |
| `npm test` (final code) | **Pass**, exit 0 | **1,437 tests: 1,432 passed, 0 failed, 5 skipped**; duration 70.9 s. Includes `scripts/check-research.mjs` (13 shipped rows, 0 overdue), 16 OCR language/localization tests, 15 `tests/mission42-defects.test.js` tests, and the updated Mission 24 pipeline tests. One earlier full run hit the existing timing-sensitive `tests/mission34-enrollment.test.js` real-server startup `ECONNREFUSED` flake; the final full run passed with 0 failures. |
| `node --test tests/mission42-ocr-language.test.js tests/mission42-localization.test.js tests/mission42-defects.test.js tests/mission41-localization.test.js` | **Pass**, exit 0 | **36 tests pass**: 16 OCR language/localization tests (11 in `tests/mission42-ocr-language.test.js`, including manual medium-confidence numeric review, manual mixed unmarked-Arabic ambiguity, medium-confidence stray-marks/manual fallback, wordless-noise refusal, and 19/50-page scans; plus 5 localization tests), 15 `tests/mission42-defects.test.js` tests for M42-01 to M42-06 and 5 Mission 41 localization checks. |
| `npm run build` | **Pass**, exit 0 | Vite production build completed in 8.47 s on final code head. |
| `npm run test:evaluation` | **Pass**, exit 0 | 60 checks, `passed: true`; offline excerpt fixtures mode; no live meta or model accuracy claim. |
| `npm run test:evaluation:kit` | **Pass**, exit 0 | 5/5 tests pass. |
| `npm run localization:audit` | **Pass**, exit 0 | 387 pending rows; 100 added in Mission 31/32/41/42 including remediation verified against source; 27 annotated/preserved; 12/12 patches verified; 0 unregistered findings; 0 placeholder drift; 0 Pashto strings with Latin digits; regenerated Mission 31 worksheets/manifest/SHA256SUMS. |
| `npm audit --omit=dev` | **Pass**, exit 0 | 0 production vulnerabilities. |
| `npm run test:ocr` (`verification/document-ocr-integration.mjs`) | **Pass**, exit 0 | **OCR REAL-INTEGRATION PASSED**: real PDF.js and Tesseract, mocked identity and local engine only. Auto default loads all three first-party models (`/ocr/lang/eng.traineddata.gz`, `/ocr/lang/fas.traineddata.gz`, `/ocr/lang/pus.traineddata.gz`); text/scanned PDF, PNG/JPEG, Dari and Pashto OCR, corrupt/encrypted/oversize/page-limit rejection, consent withdrawal, replacement, cancel, lost-response retry, idempotent retry, 409 conflict, reload persistence and offline no-CDN run all pass. The stale-race check clears the cached `pus.traineddata` entry and gates the first-party Pashto model fetch; this exercises an in-progress fetch even though auto mode already warmed the combined worker. |
| `npm run test:mission42-browser` (`verification/mission42-ocr-language-browser.mjs`) | **Pass**, exit 0 | Real OCR and real extractor (synthetic fixtures, mocked sign-in only): **3 interfaces × 5 documents = 15 combinations** — en/fa/ps interface × English transcript, English certificate, Dari document, Pashto document, mixed English+Dari document. All 15 produced expected text and localized detected-language labels (`eng`, `fas`, `pus`, `eng+fas`); selector defaults to `auto` in every language; no uncertain page in the correct auto combinations; axe WCAG 2.0/2.1/2.2 A/AA clean on the preview; no pre-save writes. Manual `eng` loads only the `eng` model (`['eng']`) while auto loaded `['eng','fas','pus']`. Real uncertain short English scan under the Dari interface showed localized uncertain note and override; selecting `eng` and reprocessing cleared uncertainty, produced the expected English detection label and text, and returned focus. Low-memory 320 px auto OCR saved only reviewed text (upload body has no `data:image`, `"preview"` or `languageDetection`), saved record is `not_verified`, `reviewedAt` falsy and all tolerant OCR claims remain `uncertain: true` pending. Mocked 320 px uncertain/override UI in en/fa/ps passed axe, no horizontal overflow, correct `dir`/computed direction, accessible group/select/button names, override language passed (`ocrLanguage: 'eng'`, `mode: 'high'`) and edited-page protection (`reviewReprocessEdited`, edit kept). Zero off-origin requests. |
| `verification/mission42-ocr-language-benchmark.mjs` | **Pass**, exit 0 | 30 real OCR runs (15 before/after pairs); evidence: `docs/mission42/evidence/ocr-language-benchmark.json` (`generatedAt 2026-12-26T06:18:35.484Z`, re-run on final code head `6cf3b89`; mean per-page duration 3,137 ms before / 1,322 ms after). Historical benchmark on the earlier candidate: 50.7% field recall (38/75) before vs 100% (75/75) after. The final pinned benchmark (6 synthetic documents including a transcript table, 18 runs per phase) is 44/87 (50.6%) before vs 87/87 after, 18/18 detected, 0 failed, mean confidence 90.5; see [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md) for the current results and limits. 10 improved, 5 equal, 0 regressed. English scans under Dari/Pashto moved 0% → 100%. Details in [ACCURACY-BENCHMARKS.md](ACCURACY-BENCHMARKS.md). |
| `verification/mission38-document-intelligence-browser.mjs` | **Pass**, exit 0 | Final rerun after the preview DOM change: high accuracy mode, review grid, per-page reprocess, edit protection and RTL layout in en/fa/ps. |
| `verification/mission39-scan-fixes-browser.mjs` | **Pass**, exit 0 | Final rerun: real OCR reprocess twice, edited photo kept, unreadable scans manual fallback, typed-over text saved as manual, interrupted long scan pages kept in en/fa/ps. |
| `verification/mission40-scan-recovery-browser.mjs` | **Pass**, exit 0 | Final rerun on the merged tree (Chromium 159.0.8154.6): low memory, recovery, cancel/partial keep, keyboard focus, edited page protection, reprocess stop/focus, missed lines en/fa/ps, 3024×4032 and 4284×5712 phone photos, stale model replacement, no pre-save storage/send, uncertain photo warnings retained. Reconciled M42 checks also pass in a real browser: edited scanned PDF keeps warnings and shows "Your declaration" with `user_declared`/`corrected_by_user`; oversized page 2 is named while pages 1 and 3 are kept; phone trailer bytes are read; cut and damaged images show "Invalid image file." |
| `verification/mission41-closure-browser.mjs` | **Pass**, exit 0 | Final rerun after the preview DOM change: accessible tab names, enlargement, mobile 320 px, retained source previews for PDF and single-photo OCR, upload body clean, reload clear. |
| `verification/document-preview-browser.mjs` | **Pass**, exit 0 | PDF/image preview consent gate in en/fa/ps. |
| `verification/local-pdf-browser.mjs` | **Pass**, exit 0 | Real PDF.js 6/10/20/50-page extraction, page selection/provenance, rotated pages, >48 KB text keeps whole pages that fit and names the rest with `extractedTextTooLarge` (M42-03), 50-page cap/51-page rejection, signature limits, zero external requests. |
| `npm run test:mission25-pdf` (`verification/mission25-pdf-regressions-browser.mjs`) | **Pass**, exit 0 | **MISSION 25 PDF REGRESSIONS PASSED**: real PDF.js and Tesseract; mixed text+OCR PDF, encrypted rejection, degraded readable scan, 50-page save/reload, and the faded illegible scan opens empty with `OCR could not read this scan` manual fallback (the initial CI run failed this after auto mode read stray marks; the wordless-noise gate and readability guard above resolve it, and CI `browser` reruns the same suite). |

### Not passed locally / not run locally

- `verification/mission27-hosted-functional-browser.mjs` was not re-run
  locally (previous Mission 41 local attempt hit the command time limit in
  account-switch checks); CI `browser` covers it.
- Broad browser suites (`test:browser`, Mission 24 widths, public-route
  matrix, etc.) and the WebKit `scan-webkit` job were not run locally; CI
  covers them. `test:mission25-pdf` was run locally and passed after the fix.
- Firebase emulator jobs (`test:emulator`, auth/workspace suites) cannot run
  locally because the sandbox has no Java runtime; CI `emulator`/`verify`
  cover them.
- `npm run test:mission34-capacity` and `test:mission34-storage` were not run
  locally (known sandbox limitations recorded in Mission 37); CI `verify`
  covers them.
- `npm run release:check` was not run locally in this pass; CI `verify` runs
  it on GitHub (this local clone has no `origin/main` reference).
- No real screen reader, real mobile device, real certificate set or hosted
  ingress measurement was performed.

## 2. GitHub Actions

Workflow `BursYar web checks` runs on the pushed branch: `verify`, `emulator`,
`browser`, `scan-webkit`, `trafilatura-integration`, `docling-integration`,
`presidio-integration` and `macos-helper`. The `browser` job now includes
`npm run test:mission42-browser` and `npm run prepare:ocr`. The run ID, head
commit and per-job conclusions for the exact final commit are recorded on PR
#203 and in the Mission 42 final report. The final code head tested here is commit
`6cf3b896d28f678a2ced187de2e73723ecd1e6ab` (on top of merge
`9d598294020f3bf468ea9bb62d7f86984aaa8a67`, which merged implementation
`5906c42`, reconciled audit fixes from `5555377` via merge `25b8c8f`, PNG/race
test commits `33e90e8`/`e0267b2` via merge `dff3bbb`, readability fix `7327813`,
and wordless-noise gate with 19/50-page test and handoff docs from `17f5829`
and `189205a`; `6cf3b89` keeps manual medium-confidence readings and flags
unmarked Arabic under manual mixed choices). The documentation head that adds
this file is recorded on PR #203 with its CI result. No production deployment,
`main` merge or public-beta change is part of this run.
