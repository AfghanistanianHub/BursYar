# Mission 31 — Verification Results

## Exact references

| Item | Value |
| --- | --- |
| Baseline branch | `work/mission27-hosted-functional-fixes` |
| Baseline SHA (verified Mission 27 head) | `29aa3d2ac0bd2e2c7624ef59bf1ac86c62452ca3` |
| Integration branch | `work/mission31-localization-integration` |
| Integration commit (source, registry, tests, verification, docs) | `3320dfc` |
| Test fix commit (assertion window) | `ca59358` — test-only; no file under `src/` differs from the heads before it |
| Verified head (all jobs green) | **`1c7b4af`** (code), **`f7bbcf6`** (docs after it), **`f591fb0`** (run-ID correction) — all jobs green (`f591fb0`: 17 passed, 1 skipped, Amplify branch limit, on both events) |
| Mission 29 reconciliation head | **`c2ec4d2`** — source fixes M31-P05–M31-P11, 314 pending rows, 320 px erasure suite. `verify` passed on both the push and pull-request events (jobs 158274790088, 158274766000); `reconcile` passed and produced `97e9649`. At the time of this record the emulator jobs 158274790577 / 158274766119 and browser jobs 158274790553 / 158274766169 for `c2ec4d2` were still running; the new `test:mission31-browser` step runs inside the browser job |
| Draft pull request | #193 → `work/mission27-hosted-functional-fixes`, https://github.com/AfghanistanianHub/BursYar/pull/193 |
| Tip at the time of writing | the generated-artifacts commit `97e9649` (or its successor from the next audit run). Any commit after this record edits only `docs/mission31/`, `docs/mission29/` and the generated artifacts the audit workflow writes |

Runs referenced below (from the GitHub Actions API):

| Run | Head | Event | Conclusion | What it covers |
| --- | --- | --- | --- | --- |
| `51218942848` | `3320dfc` | push | cancelled after `verify` failed | First head; `verify` red on one new assertion, then superseded by the next push |
| `51219730019` | `ca59358` | push | cancelled after `verify` passed | Assertion widened; remaining jobs superseded by the next push |
| `51220145183` | `76b912a` | push | cancelled after `verify` passed | Documentation correction |
| `51220536117` | `2835ea8` | push | **failure** | Browser passed; `emulator` failed: Latin `1` in a Pashto date |
| `51225567074` | `1c7b4af` | push | **success** | All jobs |
| `51227742224` | `f7bbcf6` | push | **success** | All jobs (documentation commit) |
| `51225574384` | `1c7b4af` | pull_request | **success** | All jobs |
| `51227749177` | `f7bbcf6` | pull_request | **success** | All jobs (documentation commit) |
| `51227804925` | `0a488ff` | pull_request | action_required | Generated-artifacts commit; the event reported `action_required` and no jobs ran |
| `51218943075`, `51219730032`, `51220145088`, `51220536278`, `51227740391` | first five heads | push | **success** | Mission 31 reconciliation generator (`mission31-audit.yml`) |
| the push and pull-request runs of `f591fb0` | `f591fb0` | push and pull_request | **success** | 17 passed, 1 skipped on each; jobs 158240435400 and 158240465897 are the two browser runs (10 m 6 s and 12 m 25 s); jobs 158240436099 and 158240465970 are the two emulator runs (3 m 27 s and 3 m 56 s) |
| `51240276075` (push) and `51240283097` (pull_request) | `c2ec4d2` | push and pull_request | verify **PASS** on both (jobs 158274790088 and 158274766000, 50 s and 54 s) | This pass: Mission 29 reconciliation (M31-P05–P11), 314 pending rows, the 320 px erasure suite. At the time of this record the emulator (jobs 158274790577 / 158274766119) and browser (jobs 158274790553 / 158274766169) jobs for `c2ec4d2` were still running — see the pull request checks for their outcome; the new `test:mission31-browser` step runs inside the browser job |
| `51240276143` | `c2ec4d2` | push | **success** | Reconciliation generator on this pass (10 s); produced `97e9649` with 314 rows, 24 annotated, patches verified, registered rows verified |
| `51240314342` | `97e9649` | pull_request | action_required | Generated-artifacts commit; the event reported `action_required` |

## Final closure pass (`5d66ec6`, generated artifacts `da3aabe`)

| Item | Value |
| --- | --- |
| Commit | `5d66ec6` (registry, hero aria-label, tests, docs) — generated artifacts `da3aabe` |
| Registered pending rows | **316** (287 baseline + 17 Mission 27 keys + 10 reconciliation + 2 closure: `pdfPasswordProtected`, `renderScanPage`) |
| Approved rows | 0 |
| Rows annotated | 26 (all kept as shipped; every row `PENDING`) |
| Patches recorded / verified against source | 12 / 12 (`patchesVerified: true`) |
| Registered rows verified verbatim against source | `registeredRowsVerified: true`; 29 `addedInMission31` rows verified |
| Unregistered findings checked | 27 (27 captured, 1 still unregistered: `homeCopy.instrument.paperAria`, localized in M31-P12) |
| Placeholder drift | 0 rows |
| Persian / Pashto strings with Eastern digits / Latin digits | 22 / 0 and 23 / 0 |
| `verify` (push job 158283542448, 1 m 3 s; pull-request job 158283523685, 51 s) | **PASS** on both |
| `reconcile` (job 158283345260, 9 s) | **PASS**; wrote the 316-row manifest and regenerated `da3aabe` |
| `trafilatura-integration`, `docling-integration`, `presidio-integration`, `macos-helper` | **PASS** |
| Emulator (job 158283542313) and browser (job 158283542047) for `5d66ec6` | still running when this record was written — see PR #193 checks; the browser job carries the new `test:mission31-browser` step |
| First closure head (`f24bea6`) | `reconcile` failed: `patch M31-P12 not verified: src/home-copy.js: missing after-text`; the pin was scoped to `src/hero-instrument.js`, the file the patch edits |

### Cancelled and `action_required` runs (investigated, not application failures)

- **`51240276075` (push) and `51240283097` (pull_request), head `c2ec4d2`:** both concluded **cancelled** at 03:47 UTC. They were still running when the next commit (`f7dddfd`, docs) was pushed. `web-checks.yml` sets `concurrency.group: ${{ github.workflow }}-${{ github.event_name }}-${{ github.ref }}` with `cancel-in-progress: true`, so the newer push cancelled the older runs in the same group — the emulator jobs (`158274790577`, `158274766119`) and browser jobs (`158274790553`, `158274766169`) were cancelled mid-run. `verify` had already passed on both events before cancellation. This is supersession, not failure; the browser suite results for `c2ec4d2`, including the new 320 px test, are therefore not recorded from that head, and the final closure head `5d66ec6` runs them again.
- **`51240876826` (pull_request, head `bed9d5e`):** concluded **action_required**. The head is the bot's generated-artifacts commit (`github-actions[bot]`), and GitHub holds pull-request-triggered workflows from bot pushes for approval; no jobs run, so there is no result either way. The same applies to `51240314342` (`97e9649`) and the earlier `0a488ff` pull-request run. It is a repository-approval gate, not an application failure, and it is distinct from the Amplify `BRANCH_LIMIT_EXCEEDED` skip, which is an AWS account limit.

## What ran, and what it reported

The repository's GitHub Actions matrix is the only executor available to this workspace. There is no shell here: nothing below was run on a local machine, and no result is estimated.

| Suite | Job | Result on `1c7b4af` | Evidence |
| --- | --- | --- | --- |
| `npm test`, `npm run test:evaluation`, `npm run release:check` | `verify` | **PASS** (47 s push, 51 s pull request) | Includes the new `tests/mission31-localization.test.js` and the research freshness gate |
| `test:emulator`, `test:auth-emulator`, `test:auth-browser`, `test:auth-mission22-browser`, `test:mission24-journey`, `test:mission25-persistence`, `test:workspace` | `emulator` | **PASS** (3 m 53 s push, 3 m 47 s pull request) | Local Firebase Auth and Firestore emulators, synthetic accounts; `test:workspace` is the suite that caught the numeral defect on `2835ea8` |
| `test:browser` (three languages and the 9-width matrix), dashboard, dashboard-visual, auth-feedback, auth-linking, signed-out, research, semantic cancellation, document review/library/local-pdf, `test:mission24-browser`, `test:mission24-widths`, `test:ocr`, `test:mission25-pdf`, **`test:mission27-browser`**, document-preview, `npm run build`, public-route matrix, animation accessibility, responsive probe, production gate, audit remediation, pathfinder map | `browser` | **PASS** (10 m 25 s push, 11 m 40 s pull request) | Real Vite app, real local engine and PDF.js where the suite says so, mocked auth with synthetic fixtures; the Pashto erasure-confirmation scenario passed here |
| Trafilatura extractor integration | `trafilatura-integration` | **PASS** (38 s) | Optional Python extractor |
| Docling PDF snapshot | `docling-integration` | **PASS** (58 s) | Optional toolchain |
| Presidio privacy scanner | `presidio-integration` | **PASS** (1 m 8 s) | Optional toolchain |
| macOS helper | `macos-helper` | **PASS** (24 s) | Build helper only |
| Mission 31 reconciliation generator | `reconcile` | **PASS** (9–18 s) | Regenerates the manifest, both worksheets and `SHA256SUMS` from the registry |
| Vercel preview build | `Vercel` | **PASS** | The repository's existing integration builds a preview for every push to the branch. No production alias, domain, password protection or environment variable was changed, and no release was published from here |
| Amplify Gen 3 preview | `Amplify Gen 3: bursyar (preview)` | **SKIPPED / FAILED, unrelated to this branch**: `BRANCH_LIMIT_EXCEEDED` | The account is at its preview-branch limit; it failed the same way on `3320dfc` and was skipped on later heads. Infrastructure state in the owner's AWS account, so it was not changed |

## Two defects CI found that review had not

Both were introduced by this mission and both were caught by suites that already existed. They are recorded because they are the reason the head moved from `3320dfc` to `1c7b4af`.

1. **A test that failed on its own prose (`ca59358`).** The new source pin looked for the Pashto-aware date call within 200 characters of the function using it; the explanatory comment between them pushed it past that window. `verify` failed on `3320dfc` and on the artifacts commit. The assertion now anchors on the assignment and allows any distance.
2. **Chromium ignoring the numbering-system extension (`1c7b4af`).** `ps-AF-u-nu-arabext` is honoured by Node and ignored by Chromium for `ps-AF`, so the Pashto document ordinal kept a Latin `1` while the date beside it used Pashto digits. The unit test passed; `test:workspace` failed with `Latin letters or digits in a Pashto date: 1 · ۲ مرغومی ۱۴۰۵، ۰۱:۴۳`. The formatter now shapes the digits in code through the Persian forms, and the unit test asserts the shaped output instead of trusting ICU. That is the version in `1c7b4af`, and both the browser and the emulator suites pass on it.

## Generator output after the Mission 29 reconciliation (machine-checked, `97e9649`)

| Measure | Value |
| --- | --- |
| Registered pending rows | 314 (287 at baseline + 17 mission-registered + 10 from this pass) |
| Approved rows | 0 |
| Rows annotated in this pass | 24 (all kept as shipped; every one `PENDING`) |
| Patches recorded / verified against source | 11 / 11 (`patchesVerified: true`) |
| Registered rows verified verbatim against source | `registeredRowsVerified: true`, no problems |
| Unregistered findings checked | 26 (26 captured, 2 still unregistered: `pdfPasswordProtected`, `renderScanPage`) |
| Placeholder drift across the registry | 0 rows |
| Persian strings containing Eastern digits / Latin digits | 22 / 0 |
| Pashto strings containing Eastern digits / Latin digits | 23 / 0 |
| SHA256 manifest | `docs/mission31/SHA256SUMS` |

## What was not run, and is not claimed

- **Screenshots.** No screenshot was captured in this workspace: there is no shell and no local browser session, and driving the deployed preview was out of scope. The browser job writes its screenshots (including the new Pashto erasure-confirmation frame) into its own workspace, where they document the run but are not committed. The committed visual evidence for the erasure prompt remains the Mission 27 frames in `docs/mission27/evidence/screenshots/`.
- **Manual screen-reader testing.** No VoiceOver, TalkBack or NVDA session was performed by a human on the erasure confirmation, the account dialog, the document reader or the localized hero transcript label. The automated axe scans inside the browser jobs are recorded where they exist; they are not a substitute.
- **Hosted verification.** No test against the live Render review backend, the Vercel production alias, live Firebase Auth, live OAuth/account linking, or the Meta provider. No deploy, no redeploy, no hosted configuration change.
- **Mission 29 reconciliation is a documented pass, not a hosted check.** The attached audit was reconciled against the Mission 27 and Mission 31 source by hand and its accepted patches are recorded in `docs/mission29/MISSION29-PATCH-MANIFEST.json` and `MISSION29-RECONCILIATION.md`. The GitHub Actions matrix proves the resulting source and registry still pass the repository's suites; it does not re-run Google AI Studio's audit.
- **Erasure confirmation at 320 px.** `verification/mission31-erasure-320-browser.mjs` (`npm run test:mission31-browser`, wired into the browser job) covers the keep/discard prompt at 320 px in EN, FA and PS: no horizontal overflow, the prompt inside the viewport, two accessible enabled buttons, a visible focus ring, Tab order keep → discard, the erasure date in the page's language and digits, direction RTL/LTR and no server write before the choice. It is a browser check with mocked auth and synthetic fixtures; it does not replace the human screen-reader pass below.
- **Live data.** No production data, no real student account, no synthetic account reactivation.
- **Optional local-only suites** (`test:live`, `verify:live-verification`, `performance-regression`, `motion-bundle-budget`, `motion-story-smoke`, `full-page-cls`, stamped `release:check` rehearsal) were not run here; the three Python toolchain jobs that CI does run (`trafilatura`, `docling`, `presidio`) passed.

## Reading the result

The mission's own browser coverage grew by seven checks. The Pashto erasure-confirmation scenario asserts RTL and `lang=ps`, the localized heading and both button labels, the RTL choice gap, that no server write happens before the choice, that an explicit discard clears only local records, and that the erasure date is written in Pashto digits rather than the browser's English fallback. The Mission 27 report records 61 checks for its branch; this branch runs a larger total in the same suite, so any document still quoting 61 describes Mission 27, not Mission 31.

## Honesty note on CI scope

GitHub Actions is not a hosted acceptance test. It proves the suites in this repository pass against a local engine, local emulators and synthetic fixtures. It does not prove the deployed review backend behaves the same way, and it cannot stand in for Mission 28's hosted acceptance or Mission 30's independent audit.
