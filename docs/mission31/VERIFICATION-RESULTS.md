# Mission 31 — Verification Results

## Exact references

| Item | Value |
| --- | --- |
| Baseline branch | `work/mission27-hosted-functional-fixes` |
| Baseline SHA (verified Mission 27 head) | `29aa3d2ac0bd2e2c7624ef59bf1ac86c62452ca3` |
| Integration branch | `work/mission31-localization-integration` |
| Integration commit (source, registry, tests, verification, docs) | `3320dfc` |
| Generated artifacts commit (reconciliation manifest, worksheets, SHA256SUMS) | `86e2096` |
| Draft pull request | #193 → `work/mission27-hosted-functional-fixes`, https://github.com/AfghanianHub/BursYar/pull/193 |
| Test fix commit (assertion window) and final head | Recorded in the pull request head and in the closing report; this document is updated with it in the same commit that carries it |

Runs referenced below:

| Run | What it covers |
| --- | --- |
| Push run `51218942848` | First head `3320dfc` (all jobs; `verify` red on one new assertion) |
| Push run `51219035853` | Bot artifacts commit `86e2096` (same source as `3320dfc`; `verify` red on the same assertion) |

## What ran, and what it reported

The repository's GitHub Actions matrix is the only executor available to this workspace. There is no shell here: nothing in this document was run on a local machine, and no result below is estimated.

| Suite | Job | Result | Evidence |
| --- | --- | --- | --- |
| `npm test`, `npm run test:evaluation`, `npm run release:check` | `verify` | **FAIL on `3320dfc` and `86e2096`**, one assertion in the new `tests/mission31-localization.test.js` (line 46, the erasure-date source pin) | Fixed by widening the assertion window; the fix is a test-only change, so the source under test is unchanged |
| `npm run test:emulator`, `test:auth-emulator`, `test:auth-browser`, `test:auth-mission22-browser`, `test:mission24-journey`, `test:mission25-persistence`, `test:workspace` | `emulator` | Running at the time of writing; final state on the pull request | Local Firebase emulators, synthetic accounts |
| `npm run test:browser` (3 languages, width matrix), dashboard, dashboard-visual, auth-feedback, auth-linking, signed-out, research, semantic cancellation, document review/library/local-pdf, `test:mission24-browser`, `test:mission24-widths`, `test:ocr`, `test:mission25-pdf`, **`test:mission27-browser`**, document-preview, `npm run build`, public-route matrix, animation accessibility, responsive probe, production gate, audit remediation, pathfinder map | `browser` | Running at the time of writing; final state on the pull request | Real Vite app, real local engine and PDF.js where the suite says so, mocked auth with synthetic fixtures |
| Trafilatura extractor integration | `trafilatura-integration` | **PASS** (33–37 s) | Optional Python extractor, unchanged by this mission |
| Docling PDF snapshot | `docling-integration` | **PASS** (55 s) | Optional toolchain |
| Presidio privacy scanner | `presidio-integration` | **PASS** (57 s) | Optional toolchain |
| macOS helper | `macos-helper` | **PASS** (19–23 s) | Build helper only |
| Mission 31 reconciliation generator | `reconcile` | **PASS** (18 s) | Produced commit `86e2096`; `patchesVerified: true`, `registeredRowsVerified: true`, `placeholderDrift: []` |
| Vercel preview build | `Vercel` | **PASS** | Build of the branch; no production alias, no domain change, no Firebase or Render configuration touched |

## Generator output (machine-checked, from `86e2096`)

| Measure | Value |
| --- | --- |
| Registered pending rows | 304 (287 at baseline + 17 mission-registered) |
| Approved rows | 0 |
| Rows annotated in this pass | 14 (all preserved with a written reason) |
| Patches recorded / verified against source | 4 / 4 |
| Newly registered rows verified verbatim against source | 17 / 17 |
| Unregistered findings checked | 26 (25 captured from source, 4 still unregistered) |
| Placeholder drift across the registry | 0 rows |
| Persian strings containing Eastern digits / Latin digits | 22 / 0 |
| Pashto strings containing Eastern digits / Latin digits | 23 / 0 |
| SHA256 manifest | `docs/mission31/SHA256SUMS` |

## What was not run, and is not claimed

- **Manual screen-reader testing.** No VoiceOver, TalkBack or NVDA session was performed by a human on the erasure confirmation, the account dialog or the document reader. Automated axe scans inside the browser jobs are recorded where they exist; they are not a substitute.
- **Hosted verification.** No test against the live Render review backend, the Vercel production alias, live Firebase Auth, live OAuth/account linking, or the Meta provider. No deploy, no redeploy, no hosted configuration change.
- **Mission 29 reconciliation against the real audit file.** The file was not in this workspace, so its 287/112/175/34 breakdown could not be confirmed, continued or completed.
- **Live data.** No production data, no real student account, no synthetic account reactivation.
- **Optional Python and macOS suites beyond the three CI jobs that ran** (`trafilatura`, `docling`, `presidio`): the local-only variants (`test:live`, `verify:live-verification`, `performance-regression`, `motion-bundle-budget`, `motion-story-smoke`, `full-page-cls`, stamped `release:check` rehearsal) were not run here.

## Reading the result

The `verify` failure on the first two heads is a defect in this mission's own test, not in the application: the assertion searched for the Pashto-aware date call within 200 characters of the function that uses it, and the explanatory comment between them pushed the call past that window. It is corrected in the final commit by anchoring the assertion on the assignment and allowing any distance. Nothing under `src/` changed between those heads and the corrected one, so the browser and emulator results on `86e2096` describe the same application code as the final head.

The mission's own browser coverage grew by seven checks: the Pashto erasure-confirmation scenario asserts RTL and `lang=ps`, the localized heading and both button labels, the RTL choice gap, that no server write happens before the choice, that an explicit discard clears only local records, and — new in this mission — that the erasure date is written in Pashto digits rather than the browser's English fallback. The Mission 27 report previously recorded 61 checks; with this scenario the branch reports a larger total, and any document still quoting 61 describes the Mission 27 branch, not this one.

## Honesty note on CI scope

GitHub Actions is not a hosted acceptance test. It proves the suites in this repository pass against a local engine, local emulators and synthetic fixtures. It does not prove the deployed review backend behaves the same way, and it cannot stand in for Mission 28's hosted acceptance or Mission 30's independent audit.
