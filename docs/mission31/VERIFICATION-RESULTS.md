# Mission 31 — Verification Results

## Exact references

| Item | Value |
| --- | --- |
| Baseline branch | `work/mission27-hosted-functional-fixes` |
| Baseline SHA (verified Mission 27 head) | `29aa3d2ac0bd2e2c7624ef59bf1ac86c62452ca3` |
| Integration branch | `work/mission31-localization-integration` |
| Integration commit (source, registry, tests, verification, docs) | `3320dfc` |
| Generated artifacts commit (reconciliation manifest, worksheets, SHA256SUMS) | `86e2096` |
| Draft pull request | #193 → `work/mission27-hosted-functional-fixes`, https://github.com/AfghanistanianHub/BursYar/pull/193 |
| Test fix commit (assertion window) | `ca59358` — test-only; no file under `src/` differs from the two heads before it |
| Tip after this document | Generated-artifacts commit only (`SHA256SUMS` and the machine-written manifest). The audit workflow commits these with `GITHUB_TOKEN`, which does not start another workflow run, so the tip is not the commit that carries the green checks: `ca59358` is |

Runs referenced below:

| Run | What it covers |
| --- | --- |
| Push run `51218942848` | First head `3320dfc` (all jobs; `verify` red on one new assertion) |
| Push run `51219035853` | Bot artifacts commit `86e2096` (same source as `3320dfc`; `verify` red on the same assertion) |

## What ran, and what it reported

The repository's GitHub Actions matrix is the only executor available to this workspace. There is no shell here: nothing in this document was run on a local machine, and no result below is estimated.

| Suite | Job | Result | Evidence |
| --- | --- | --- | --- |
| `npm test`, `npm run test:evaluation`, `npm run release:check` | `verify` | **FAIL on `3320dfc` and `86e2096`** (one assertion in this mission's own test); **PASS on `ca59358`** (54–58 s on both events) | The failure is described in "Reading the result" below; the fix is test-only |
| `npm run test:emulator`, `test:auth-emulator`, `test:auth-browser`, `test:auth-mission22-browser`, `test:mission24-journey`, `test:mission25-persistence`, `test:workspace` | `emulator` | Running when this document was committed; see the pull request checks for the outcome | Local Firebase emulators, synthetic accounts |
| `npm run test:browser` (3 languages, width matrix), dashboard, dashboard-visual, auth-feedback, auth-linking, signed-out, research, semantic cancellation, document review/library/local-pdf, `test:mission24-browser`, `test:mission24-widths`, `test:ocr`, `test:mission25-pdf`, **`test:mission27-browser`**, document-preview, `npm run build`, public-route matrix, animation accessibility, responsive probe, production gate, audit remediation, pathfinder map | `browser` | Running when this document was committed; see the pull request checks for the outcome | Real Vite app, real local engine and PDF.js where the suite says so, mocked auth with synthetic fixtures |
| Trafilatura extractor integration | `trafilatura-integration` | **PASS** (33–37 s) | Optional Python extractor, unchanged by this mission |
| Docling PDF snapshot | `docling-integration` | **PASS** (55 s) | Optional toolchain |
| Presidio privacy scanner | `presidio-integration` | **PASS** (57 s) | Optional toolchain |
| macOS helper | `macos-helper` | **PASS** (19–23 s) | Build helper only |
| Mission 31 reconciliation generator | `reconcile` | **PASS** (18 s) | Produced commit `86e2096`; `patchesVerified: true`, `registeredRowsVerified: true`, `placeholderDrift: []` |
| Vercel preview build | `Vercel` | **PASS** | The repository's existing Vercel integration builds a preview deployment for every push to the branch. No production alias, domain, password protection or environment variable was changed, and no release was published from here |
| Amplify Gen 3 preview | `Amplify Gen 3: bursyar (preview)` | **FAILED, unrelated to this branch**: `BRANCH_LIMIT_EXCEEDED` | The account is at its preview-branch limit. It failed the same way on `3320dfc` and was skipped on `ca59358`. It is infrastructure state in the owner's AWS account, so it was not changed |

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

- **Screenshots.** No screenshot was captured in this workspace: there is no shell and no local browser session, and publishing or driving the deployed preview was out of scope. The browser job writes its screenshots (including the new Pashto erasure-confirmation frame) into its own workspace, where they document the run but are not committed. The committed visual evidence for the erasure prompt remains the Mission 27 frames in `docs/mission27/evidence/screenshots/`.
- **Manual screen-reader testing.** No VoiceOver, TalkBack or NVDA session was performed by a human on the erasure confirmation, the account dialog or the document reader. Automated axe scans inside the browser jobs are recorded where they exist; they are not a substitute.
- **Hosted verification.** No test against the live Render review backend, the Vercel production alias, live Firebase Auth, live OAuth/account linking, or the Meta provider. No deploy, no redeploy, no hosted configuration change.
- **Mission 29 reconciliation against the real audit file.** The file was not in this workspace, so its 287/112/175/34 breakdown could not be confirmed, continued or completed.
- **Live data.** No production data, no real student account, no synthetic account reactivation.
- **Optional Python and macOS suites beyond the three CI jobs that ran** (`trafilatura`, `docling`, `presidio`): the local-only variants (`test:live`, `verify:live-verification`, `performance-regression`, `motion-bundle-budget`, `motion-story-smoke`, `full-page-cls`, stamped `release:check` rehearsal) were not run here.

## Reading the result

The `verify` failure on the first two heads is a defect in this mission's own test, not in the application: the assertion searched for the Pashto-aware date call within 200 characters of the function that uses it, and the explanatory comment between them pushed the call past that window. `ca59358` corrects it by anchoring the assertion on the assignment and allowing any distance; `verify` then passed on both the push and the pull-request event. Nothing under `src/` differs between those heads and the corrected one, so the browser and emulator results describe the same application code.

The mission's own browser coverage grew by seven checks: the Pashto erasure-confirmation scenario asserts RTL and `lang=ps`, the localized heading and both button labels, the RTL choice gap, that no server write happens before the choice, that an explicit discard clears only local records, and — new in this mission — that the erasure date is written in Pashto digits rather than the browser's English fallback. The Mission 27 report previously recorded 61 checks; with this scenario the branch reports a larger total, and any document still quoting 61 describes the Mission 27 branch, not this one.

## Honesty note on CI scope

GitHub Actions is not a hosted acceptance test. It proves the suites in this repository pass against a local engine, local emulators and synthetic fixtures. It does not prove the deployed review backend behaves the same way, and it cannot stand in for Mission 28's hosted acceptance or Mission 30's independent audit.
