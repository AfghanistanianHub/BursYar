# Final regression results

Date: 2026-12-26. Final code head:
`6cf3b896d28f678a2ced187de2e73723ecd1e6ab` (on top of merge `9d59829`, which
merged `36f499d`'s M42 audit fixes and combined-model OCR-language work with
automatic wordless-noise gate, `7327813`'s medium-confidence stray-mark
readability guard, `189205a`'s 19/50-page regression and handoff docs, and
refreshed `754492d` docs/evidence; `6cf3b89` keeps manual medium-confidence OCR
for review and flags unmarked Arabic under manual mixed choices).
Baselines: `work/mission41-final-closure`
`4e03bf39876e2b00b8dbac585ce033dedb3f953a`; `claude/gracious-cori-kdbnoy`
`a9fc223b877e5fefe59c852298cb921efeca180e`. The documentation tip is recorded
on PR #203 with its final CI result.

## 1. Local commands (sandbox)

| Command | Exit | Observed result |
| --- | --- | --- |
| `npm test` | 0 | `node --test`: **1,437 tests, 1,432 pass, 0 fail, 5 skipped** (70.9 s); includes research freshness and `tests/mission42-ocr-language.test.js` (11, including manual medium-confidence numeric review, manual mixed unmarked-Arabic ambiguity, 19/50-page scans, wordless noise and medium-confidence stray marks), `tests/mission42-defects.test.js` (15), `tests/mission42-localization.test.js` (5). One earlier full run hit the existing `tests/mission34-enrollment.test.js` startup `ECONNREFUSED` flake; the final full run passed 0 failures. |
| `npm run build` | 0 | Vite production build succeeded (`built in 8.47s`). |
| `npm run test:ocr` | 0 | OCR integration passed with real PDF.js/Tesseract; auto worker loads all three models; cached Pashto fetch-race check passes. |
| `npm run test:mission25-pdf` | 0 | Real browser PDF/Tesseract regressions passed, including `07-illegible-scan-no-invented-text` and `07-illegible-scan-manual-fallback` (faded scan empty + manual transcription fallback). |
| `verification/mission42-ocr-language-browser.mjs` | 0 | 3 interfaces × 5 documents real-OCR matrix, uncertain override, low-memory save, axe and edit protection passed. |
| Mission 38 / 39 / 40 / 41 and local-PDF browser suites | 0 | Chromium 159 local reruns passed after the merge (Mission 40 extra phone-data/damaged-image checks, Mission 39 interrupted scans, Mission 41 retained previews, local PDF 50-page cap/limits). |
| Benchmark (`verification/mission42-ocr-language-benchmark.mjs`) | 0 | Re-run on final code head: `generatedAt 2026-12-26T06:18:35.484Z`; 38/75 -> 75/75 fields, 6/15 -> 15/15 detections, mean confidence 79.56 -> 91.80, duration 3,137 -> 1,322 ms. |
| `npm run test:evaluation` | 0 | 60 checks passed; offline excerpt fixtures mode (`OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`), mocked interpretations, no semantic accuracy claim. |
| `npm run test:evaluation:kit` | 0 | 5 pass, 0 fail. |
| `npm run localization:audit` | 0 | 382 registered pending entries; 95 added in Mission 31/32/41/42 verified against source; 382 worksheet rows; 27 annotated; 12/12 patches verified; 0 unregistered findings; 0 placeholder drift; 0 Pashto Latin digits; 0 approvals. |
| `npm run check:research` | 0 | Every shipped row inside its provenance window as of 2026-12-26 (also run inside `npm test`). |
| `npm audit --omit=dev` | 0 | `found 0 vulnerabilities`. |
| `npm run release:check` | local pre-flight only | Run in GitHub Actions `verify` with a full clone (`main` present); local sandbox clone has no `origin/main`, so it is not treated as local evidence. |

### Browser suites not run locally

With local Playwright library and font paths, Chromium 159 ran the Mission 25
PDF, Mission 38, 39, 40, 41, 42, local-PDF and OCR-integration suites locally
(see table). WebKit (`scan-webkit`), emulator, capacity/storage and release
checks remain covered by GitHub Actions; `public/ocr` is prepared locally
(9 files, 17.7 MiB, pinned `4.0.0_best_int` models).

## 2. GitHub Actions evidence

| Workflow / run | Head SHA | Result |
| --- | --- | --- |
| Baseline Mission 41 PR #203 push: [51874092747](https://github.com/AfghanistanianHub/BursYar/actions/runs/51874092747) | `4e03bf39876e2b00b8dbac585ce033dedb3f953a` | success (pre-existing baseline) |
| Baseline Claude remediation push: [51890718470](https://github.com/AfghanistanianHub/BursYar/actions/runs/51890718470) | `a9fc223b877e5fefe59c852298cb921efeca180e` | success (pre-existing baseline) |
| Mission 31 localization audit: [51898531047](https://github.com/AfghanistanianHub/BursYar/actions/runs/51898531047) / [51901734975](https://github.com/AfghanistanianHub/BursYar/actions/runs/51901734975) | `5555377ed7834d6aac7a347f7bb0d4df5d14708c` / `0eb0b92046be0259a0326d2cb61bbf24735c6166` | success; the latter audits the 382-row registry with the 11 OCR-language rows |
| BursYar web checks: [51898531023](https://github.com/AfghanistanianHub/BursYar/actions/runs/51898531023) | `5555377ed7834d6aac7a347f7bb0d4df5d14708c` | failed `scan-webkit` only (damaged PNG D-16/M42-05 order); other jobs passed |
| BursYar web checks push/PR: [51899384652](https://github.com/AfghanistanianHub/BursYar/actions/runs/51899384652) / [51899388535](https://github.com/AfghanistanianHub/BursYar/actions/runs/51899388535) | `33e90e89b2bbd034a05349cf70aaabd6798a9049` | failed `verify` (D-16 header-only PNG expectation) and `browser` (Pashto model race after combined worker cache); `scan-webkit` passed |
| BursYar web checks push/PR: [51900594671](https://github.com/AfghanistanianHub/BursYar/actions/runs/51900594671) / [51900602048](https://github.com/AfghanistanianHub/BursYar/actions/runs/51900602048) | `e0267b246a339715c02e11d1eed6b8e9cfe9b7db` | `verify`, `emulator`, `scan-webkit` passed; `browser` failed only Mission 25 faint-scan noise |
| BursYar web checks: [51901739778](https://github.com/AfghanistanianHub/BursYar/actions/runs/51901739778) | `0eb0b92046be0259a0326d2cb61bbf24735c6166` | parallel OCR line: `verify`, `emulator`, `scan-webkit`, integration jobs passed; `browser` failed the same Mission 25 faint-scan noise |
| BursYar web checks push/PR: [51903103451](https://github.com/AfghanistanianHub/BursYar/actions/runs/51903103451) / [51903108868](https://github.com/AfghanistanianHub/BursYar/actions/runs/51903108868) | `36f499d2101105caeb9d530f5831cc97c7184ce9` | **success** on both push and PR runs: full workflow completed, including the browser job with real OCR, Mission 25 faint-scan noise check, Mission 42 browser matrix and WebKit |
| BursYar web checks on final code head `6cf3b896d28f678a2ced187de2e73723ecd1e6ab` and docs tip | `6cf3b896d28f678a2ced187de2e73723ecd1e6ab` | Run IDs and job conclusions are recorded on PR #203 and in the final report; a commit cannot contain its own CI result. Local pre-push checks are in section 1. |

### BursYar web checks job results (`36f499d`)

- `verify` — **success** (push and PR); runs `npm test`, build, `release:check`, evaluation, the Mission 34 storage/capacity checks, research freshness and audit.
- `emulator` — **success** (push and PR): Auth emulator, persistence, journey and workspace suites.
- `scan-webkit` — **success** (push and PR): Mission 40 browser suite in desktop WebKit (not an iPhone test).
- `browser` — **success** (push completed 2026-12-26T05:42:18Z; PR run 51903108868 completed 05:41:02Z). Includes `test:mission25-pdf` (faint/illegible noise check), `test:mission38-browser`, `test:mission39-browser`, `test:mission40-browser`, `test:mission41-browser`, and the new real-OCR `test:mission42-browser`.
- `trafilatura-integration`, `docling-integration`, `presidio-integration`, `macos-helper` — all **success** as part of both completed runs (workflow conclusion `success`). Workflow-level `success` was verified for push [51903103451](https://github.com/AfghanistanianHub/BursYar/actions/runs/51903103451) and PR [51903108868](https://github.com/AfghanistanianHub/BursYar/actions/runs/51903108868).

## 3. Required regression coverage map

| Requirement | Evidence |
| --- | --- |
| M42-01 provenance after editing | `tests/mission42-defects.test.js` (4), Mission 40 browser edited scanned-PDF declaration, Mission 39/41 edit protection |
| M42-02 JPEG trailing metadata / truncation | `tests/mission42-defects.test.js` (2), Mission 40 browser trailer/cut-off checks |
| M42-03 keep pages, identify missing pages/reasons | `tests/mission42-defects.test.js` (3), `tests/mission24-document-pipeline.test.js`, Mission 40 browser oversized-page check |
| M42-04 user declarations | `tests/mission42-defects.test.js` (3), Mission 40 browser declaration check |
| M42-05 PNG errors / D-16 | `tests/mission42-defects.test.js` (2), `tests/mission41-defect-closure.test.js` D-16, Mission 40 browser (Chromium and WebKit) |
| M42-06 owner vs family history export | `tests/mission42-defects.test.js` (1) |
| English certificate EN/FA/PS interfaces | `tests/mission42-ocr-language.test.js`, `verification/mission42-ocr-language-browser.mjs` (3 interfaces × 5 documents = 15 real-OCR combinations; CI) |
| English scanned/selectable PDFs | `verification/document-ocr-integration.mjs`, Mission 25 PDF regressions (mixed text+scan, low-quality, illegible, 50 pages), `verification/local-pdf-browser.mjs` (6/10/20/50 pages; CI) |
| Mixed-language documents | `tests/mission42-ocr-language.test.js` detection/mixed; browser matrix mixed English+Dari; benchmark mixed fixtures |
| Persian/Pashto docs | Unit detection tests; browser matrix Dari/Pashto; benchmark; `verification/document-ocr-integration.mjs` manual Dari/Pashto; CI |
| Low-confidence/unreadable scans | Unit uncertainty reasons + wordless-noise + medium-confidence stray-mark tests; Mission 25 faint/illegible manual fallback; Mission 39 unreadable/manual fallback; Mission 42 browser uncertain short-scan override; CI |
| Manual selection and uncertain detection | `tests/mission42-ocr-language.test.js` manual `eng`/`fas`/`mixed` choices, manual medium-confidence numeric review, manual mixed unmarked-Arabic ambiguity, automatic uncertainty reasons; `verification/mission42-ocr-language-browser.mjs` manual `eng` load and real/mock override controls | Manual choice uses only the chosen model, keeps medium-confidence readings inspectable, bypasses automatic noise filtering, and never verifies a page; manual mixed unmarked Arabic stays in review. |
| Numeric values/IDs | Unit English transcript GPA/date; browser saved claims; parser tests in `npm test` |
| Original-page provenance after editing | M42-01/04 unit tests; Mission 39 edited photo; Mission 40 edited scanned PDF; Mission 41 closure browser previews; CI |
| 19/50 pages | New `tests/mission42-ocr-language.test.js` 19/50-page scan test + 51 cap; Mission 24/25 and local PDF 50-page tests; CI |
| Partial, cancel, retry, reopen | `tests/mission24-document-pipeline.test.js`, `tests/mission39-scan-fixes.test.js`, `tests/mission40-scan-reliability.test.js`, Mission 25 reload/reopen, Mission 40 browser; CI |
| PDF and persistence, auth/emulator, WebKit (CI) | Web checks jobs `verify`, `emulator`, `browser`, `scan-webkit`, integration jobs, `macos-helper` |
| OCR language benchmark | `verification/mission42-ocr-language-benchmark.mjs`; evidence `docs/mission42/evidence/ocr-language-benchmark.json` (75/75 vs 38/75 fields; synthetic fixtures) |

## 4. Local release-check caveat

`npm run release:check` cannot be green in a fresh sandbox clone that lacks
the `origin/main` ref; it is not faked or skipped. CI `verify` checks out the
repository with `main` available and runs the same command. The local
working-tree limitation does not hide any product or test failure.

## 5. Blockers not hidden by green tests

- M42-07 open pending physical Android/iPhone measurement; no emulator result
  is claimed as physical-device evidence.
- 382 translation rows pending, 0 approved (including the 11 Mission 42
  OCR-language rows such as `ocrLanguageAuto`).
- Mission 41 owner gates (legal review, public-beta enablement, deployment
  approvals) remain closed; see `REMAINING-RELEASE-GATES.md` and
  `docs/mission42/REMAINING-RELEASE-GATES.md`.
- Independent review of this candidate is the next step; Mission 43 not
  started.
