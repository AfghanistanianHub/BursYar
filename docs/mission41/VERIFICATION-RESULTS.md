# Mission 41 — Verification results

Date: 2026-12-26. Environment: Node v24.22.1, npm 11.19.1, Linux cloud sandbox,
Chromium headless shell 159.0.8154.6 (Playwright) with local library/font paths.
No hosted service, live API, paid service or production configuration was
contacted.

Implementation commit: `3a4966da71f42b47b33b7ac79161ee64642c51ac`.
Review-fix commit: `c93ebee47d539a52374de33e7379bd07c02671a0`.
Final documentation head: the commit that adds this file; its own GitHub Actions
run is recorded in PR checks and the final report (a commit cannot contain its
own run result).

## 1. Local checks

| Check | Result | Details / notes |
| --- | --- | --- |
| `npm test` (post-review-fix) | **Pass**, exit 0 | 1,405 tests: **1,400 passed, 0 failed, 5 skipped**; duration 101.2 s. Includes `scripts/check-research.mjs`: 13 shipped rows, 0 overdue. Earlier run on `3a4966d`: 1,404 tests, 1,399 passed, 0 failed, 5 skipped (the very first run had 2 pre-existing flaky failures in mission33/mission34 that passed individually and in the rerun). |
| Expanded focused tests (Mission 41, proxy, release, runbook, localization, Mission 32/34/38/39/40, documents, extraction, pipeline) | **Pass**, exit 0 | 143/143 tests pass across `tests/mission41-{defect-closure,localization}.test.js`, `tests/mission37-proxy-trust.test.js`, `tests/release-check.test.js`, `tests/runbook-drift.test.js`, `tests/mission40-scan-reliability.test.js`, `tests/mission38-document-intelligence.test.js`, `tests/mission39-scan-fixes.test.js`, `tests/mission32-release-candidate.test.js`, `tests/mission34-copy.test.js`, `tests/documents.test.js`, `tests/document-extraction.test.js`, `tests/mission24-document-pipeline.test.js`. |
| `node --test tests/mission38-document-intelligence.test.js` | **Pass**, exit 0 | 18/18 pass (also within the 143 focused run). |
| `npm run localization:audit` | **Pass**, exit 0 | 371 pending rows; 84 added in Mission 31/32/41 verified against source; 27 annotated/preserved; 12/12 patches verified; 0 unregistered findings; 0 placeholder drift; 0 Pashto strings with Latin digits; regenerated Mission 31 files match the repository. |
| `npm run build` (final code after review fixes) | **Pass**, exit 0 | Vite production build completed in 11.34 s after `c93ebee`. |
| `npm run test:evaluation` | **Pass**, exit 0 | 60 checks, `passed: true`; offline excerpt fixtures mode; no live meta or model accuracy claim. |
| `npm run test:evaluation:kit` | **Pass**, exit 0 | 5/5 tests pass. |
| `npm run test:ocr` | **Pass**, exit 0 | Real PDF.js + Tesseract integration with synthetic fixtures; all checks pass, including first-party OCR assets and offline TXT. |
| `verification/mission41-closure-browser.mjs` | **Pass**, exit 0 | D-15 in en/fa/ps: no tab `aria-label`, accessible names, axe WCAG 2.0/2.1/2.2 A/AA on preview, dialog opens/closes, enlarged image wider than inline at 1280 px, dialog fits 320 px viewport, retained source preview + claim button in saved reader, upload body has no `data:image`/`preview`, preview cleared after review and after reload; also the saved single-photo OCR path keeps its retained page and shows `View original page 1`. |
| `verification/mission38-document-intelligence-browser.mjs` | **Pass**, exit 0 | Rerun after `c93ebee`: high accuracy mode, review grid, RTL layout, reprocess/edit protection in en/fa/ps. |
| `verification/mission39-scan-fixes-browser.mjs` | **Pass**, exit 0 | Rerun after `c93ebee`: scan fixes, reprocess, unreadable scans, interrupted scan in en/fa/ps. |
| `verification/mission40-scan-recovery-browser.mjs` | **Pass**, exit 0 | Rerun after `c93ebee`: Chromium 159.0.8154.6; low-memory/recovery/review checks, phone photo sizes, stale model replacement, no pre-save storage or send, uncertain warning retained. |
| Benchmark regeneration | **Pass**, exit 0 | All three commands written to `docs/mission38/evidence/benchmark-results.json`: accuracy 33 runs, pages 6 runs, `standard_best` 11 runs = 50 runs. `meta.generatedAt` `2026-12-26T00:15:19.240Z`. Dari/Pashto certificates read IDs `1405-0042` / `1405-0077`; both 4/4 numeric fields. New measured tables are in `docs/mission38/ACCURACY-BENCHMARKS.md`. |
| `npm audit --omit=dev` | **Pass**, exit 0 | 0 production vulnerabilities. |
| `npm audit` (all) | **Exit 1** | 12 dev-only advisories (11 moderate, 1 high) in the `firebase-tools@15.40.0` transitive tree; no production dependency affected. See [SECURITY-REGRESSION.md](SECURITY-REGRESSION.md). |
| `npm run release:check` | **Exit 1 (environment-only final check)** | All build-stamp, `/health` parity, RELEASE.md row and four-scenario smoke rehearsal checks passed; the final pre-flight failed because this local clone has no `origin/main` reference (`RELEASE.md` records branch `main`). CI `verify` runs this check on GitHub. |
| `npm run check:research` | **Pass**, exit 0 | Included in `npm test`; 13 shipped rows, 0 overdue as of 2026-12-26. |

### Not passed locally / not run locally

- `verification/mission27-hosted-functional-browser.mjs` was attempted locally
  and hit the 5-minute tool timeout during the account-switch checks; its
  evidence screenshots were restored and no repository change from that attempt
  is included. It is covered by the CI `browser` job.
- `verification/mission25-pdf-regressions-browser.mjs` and the other broad
  browser suites (`test:browser`, Mission 24 widths, public-route matrix, etc.)
  were not run locally; CI `browser` / `scan-webkit` cover them.
- Firebase emulator jobs (`test:emulator`, auth/workspace browser suites) could
  not run locally because the sandbox has no Java runtime. CI `emulator` and
  `verify` cover them.
- `npm run test:mission34-capacity` and `npm run test:mission34-storage` were
  not run locally (known sandbox limitations recorded in Mission 37; CI
  `verify` covers them with its runner environment).
- No real screen reader, real mobile device or hosted ingress measurement was
  performed.

## Mission 42 addendum

Mission 42 (implementation commit `5906c4290f383cfdc7425240a9a6c20ff75c4b44`,
reconciliation merge commit `25b8c8f2401837c702e70a9730870d3c091034db`, merge
`dff3bbbaf7fbe9b3cfc1e4576ea7326499c471c4`, readability fix
`7327813a95fbe145c4e83c6dbca0314f38e84fb7`, merge
`9d598294020f3bf468ea9bb62d7f86984aaa8a67`, final code head
`6cf3b896d28f678a2ced187de2e73723ecd1e6ab`)
adds the OCR document-language decoupling and integrates the independent Mission
42 audit fixes M42-01 to M42-06, 11 pending translation rows (registry now
**382** pending, 0 approved), updated audit output and the Mission 42
unit/browser/benchmark checks. Its current verification results are in
[docs/mission42/VERIFICATION-RESULTS.md](../mission42/VERIFICATION-RESULTS.md);
the 371-row counts above remain the Mission 41 historical record.

## 2. GitHub Actions

The repository workflow `BursYar web checks` runs on the final branch head:
`verify`, `emulator`, `browser`, `scan-webkit`, `trafilatura-integration`,
`docling-integration`, `presidio-integration` and `macos-helper`. The run ID,
head commit and per-job conclusions for the exact final commit are recorded on
the draft PR and in the Mission 41 final report. No production deployment or
main merge is part of this run.
