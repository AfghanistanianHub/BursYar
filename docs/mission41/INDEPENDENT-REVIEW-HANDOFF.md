# Independent review handoff

Date: 2026-12-26. **Status: ready for independent review. Not merged, not
deployed, not promoted. Mission 43 not started.**

## 1. What to review

Single authoritative student-facing candidate on PR #203
(https://github.com/AfghanistanianHub/BursYar/pull/203), branch
`work/mission41-final-closure`.

| Commit | Purpose |
| --- | --- |
| `4e03bf39876e2b00b8dbac585ce033dedb3f953a` | Mission 41 baseline (`work/mission41-final-closure`, CI 51874092747 success) |
| `a9fc223b877e5fefe59c852298cb921efeca180e` | Independent Mission 42 remediation branch (`claude/gracious-cori-kdbnoy`, CI 51890718470 success); **not merged** |
| `c6c2f9a760f4b584b9324a746488f153e60e7ade` | Source patch for M42-01..06 applied onto the Mission 41 baseline |
| `5555377ed7834d6aac7a347f7bb0d4df5d14708c` | Initial M42-01..06 integration, OCR fix, tests and translation updates |
| `5906c4290f383cfdc7425240a9a6c20ff75c4b44` | Combined-model OCR-language module (`src/ocr-language.js`), detection/override UI, benchmark, 11 pending rows; `c8b26de` adds its docs |
| `25b8c8f2401837c702e70a9730870d3c091034db` | Merge of M42 audit fixes and OCR-language work; `752fa8e` docs |
| `33e90e89b2bbd034a05349cf70aaabd6798a9049` | Damaged PNG reported invalid before the D-16 dimension guard |
| `e0267b246a339715c02e11d1eed6b8e9cfe9b7db` | Header-only over-limit PNG keeps `imageDimensions`; Pashto race test clears cached model before pausing fetch |
| `dff3bbb` / `0eb0b92` | Remote merge of the PNG/race fixes and its docs (CI 51901739778 failed only the Mission 25 faint-scan noise check) |
| `36f499d2101105caeb9d530f5831cc97c7184ce9` | Merge of both lines + automatic wordless-noise gate (Mission 25 faint-scan fix); both CI runs [51903103451](https://github.com/AfghanistanianHub/BursYar/actions/runs/51903103451) and [51903108868](https://github.com/AfghanistanianHub/BursYar/actions/runs/51903108868) completed **success** |
| `189205ad1f03fe3dda027fb6f0b571437f13c7cc` | Adds the 19/50-page unit regression and these five `docs/mission41/` handoff documents |
| `7327813a95fbe145c4e83c6dbca0314f38e84fb7` / `754492d` | Medium-confidence stray-mark readability guard and refreshed Mission 42 benchmark/verification docs |
| `9d598294020f3bf468ea9bb62d7f86984aaa8a67` | Merge of `189205a`, `7327813` and `754492d`; keeps both illegible-scan guards |
| **`6cf3b896d28f678a2ced187de2e73723ecd1e6ab`** | **Final code head:** keeps manual medium-confidence OCR for student inspection and flags unmarked Arabic under manual mixed/combined choice as ambiguous; all 1,437 tests. GitHub Actions results for this head and the documentation tip are recorded on PR #203 |

Merge base: `cfc90982e7e46ff92872bc9a3eab9c52853b9591`.

## 2. Where to look first

1. `docs/mission41/FINAL-CONSOLIDATION.md` — baseline, integration history,
   deployment safety, rollback, blockers.
2. `docs/mission41/MISSION42-RECONCILIATION.md` — defect-to-file-to-test map
   and semantic conflicts (Mission 41 D-15 preservation, M42-03 expectations,
   M42-04 line scope, OCR architecture choice, 382 pending translation rows).
3. `docs/mission41/OCR-LANGUAGE-VALIDATION.md` — defect, combined automatic
   language design, detection/uncertainty/override behaviour, wordless-noise
   gate, fixture matrix and limits.
4. `docs/mission41/FINAL-REGRESSION-RESULTS.md` — local exits, test counts,
   GitHub Actions run IDs and job outcomes.
5. `docs/mission42/OCR-LANGUAGE-CLOSURE.md`, `ACCURACY-BENCHMARKS.md`,
   `VERIFICATION-RESULTS.md`, `TRANSLATION-REVIEW.md` — parallel OCR closure
   implementation details and before/after benchmark evidence.
6. `audit/mission42/` — original Claude-branch audit evidence, unchanged; its
   branch-relative claims are reconciled in `MISSION42-RECONCILIATION.md`.

## 3. Independent checks to run

```bash
npm ci --no-audit --no-fund
npm run prepare:ocr
npm test
npm run build
npm run test:evaluation
npm run test:evaluation:kit
npm run localization:audit
npm run check:research
npm audit --omit=dev
npm run release:check
npm run test:ocr
npm run test:mission42-browser
npm run test:mission38-browser
npm run test:mission39-browser
npm run test:mission40-browser
npm run test:mission41-browser
```

`release:check` needs a full clone with `origin/main`; it is expected to run
in CI `verify`, not in a shallow sandbox without `main`.

## 4. CI evidence on the code candidate

- BursYar web checks for `36f499d2101105caeb9d530f5831cc97c7184ce9`:
  push https://github.com/AfghanistanianHub/BursYar/actions/runs/51903103451 and
  pull_request https://github.com/AfghanistanianHub/BursYar/actions/runs/51903108868
  — **both completed `success`** across all jobs: `verify`, the three
  integration jobs, `emulator`, `browser` with real OCR, Mission 25 PDF
  regressions, new `test:mission42-browser`, `scan-webkit`, and
  `macos-helper` (job detail in `FINAL-REGRESSION-RESULTS.md`). Mission 31
  localization audit [51901734975](https://github.com/AfghanistanianHub/BursYar/actions/runs/51901734975)
  also passed on the 382-row registry.
- Final code head `6cf3b896d28f678a2ced187de2e73723ecd1e6ab` adds the manual
  OCR readability/mixed-Arabic fix on top of merge `9d59829`, which carries
  the readability guard, handoff/test commit and refreshed docs above the green
  `36f499d` tree. Local full `npm test` passed 1,437 tests (1,432 pass, 5
  skipped, 0 fail), plus build, benchmark, Mission 25 PDF, Mission 42/38/39/40/41
  browser, local PDF, OCR integration, evaluation, localization audit and audit
  checks. The GitHub Actions runs on this final head and the documentation tip
  are recorded on PR #203 and in `FINAL-REGRESSION-RESULTS.md`.

## 4a. Focused re-audit request to Claude

Please run a focused independent re-audit of final code head
`6cf3b896d28f678a2ced187de2e73723ecd1e6ab` on PR #203 **before any staging
deployment**. Cover: interface/document OCR language decoupling and all 3 × 5
language combinations; English certificates/transcripts under Dari/Pashto;
detection, uncertainty and manual override; no conversion of uncertain OCR to
verified evidence; both illegible-scan guards (`hasReadableText` and the
automatic wordless-noise gate) and the Mission 25 faint-scan manual fallback;
provenance/page-selection/edit protection; mobile memory and RTL/LTR; and
M42-01..M42-06 regressions. Do not stage, merge or deploy until this re-audit
and the owner gates are complete.

## 5. Deployment safety (verified before push)

Read-only Vercel integration checks confirmed:

- `bursyar` production branch is `main`; production aliases include
  `bursyar.vercel.app`.
- `staging.borsiyeh.com` is a preview domain for
  `work/mission34-public-beta-readiness`.
- Pushing `work/mission41-final-closure` creates only a protected Preview
  deployment for that branch; it cannot change production or
  `staging.borsiyeh.com`.

No merge to `main`, no PR merge, no deploy/promote, no DNS/Firebase/Render/
Supabase/AWS/production config change, no paid service, and no Admin Studio or
Research Studio change was made.

## 6. Known blockers for the owner

- **M42-07 OPEN:** Pashto mobile layout shift. Must be measured on physical
  Android and iPhone devices; do not treat emulator output as physical-device
  evidence.
- **Translations:** 382 rows `PENDING`, 0 approved, including 11 new Mission 42
  OCR-language rows (`ocrLanguageAuto`, `ocrLanguageMixed`, detected/uncertain
  labels, override copy). No automatic approval exists by design.
- **Mission 41 owner gates:** legal review, public-beta enablement and
  production/deployment approvals remain closed per
  `REMAINING-RELEASE-GATES.md` and `docs/mission42/REMAINING-RELEASE-GATES.md`.
- **Local browser note:** Chromium 159 ran locally with local library/font
  paths for Mission 25 PDF, Mission 42, 38, 39, 40, 41 and local PDF suites;
  WebKit, emulator and physical-device checks remain CI/physical-device
  evidence.

## 7. Rollback

Not deployed, so no production action is needed now. If later deployed, use
`docs/RELEASE-TOPOLOGY-AND-ROLLBACK.md` section 7: Vercel project `bursyar` →
promote the previously recorded production deployment after verification;
Render `bursyar-api` → deploy the previously accepted SHA; re-read both
`/health` endpoints. Code-level rollback is reverting `6cf3b89`, merge
`9d59829` and documentation commits (or returning the branch to
`4e03bf39876e2b00b8dbac585ce033dedb3f953a`). Never unpublish the hostname,
weaken Vercel Authentication or force-push over protected work.

## 8. Stop point

Stop after this candidate and its evidence are delivered for independent
review. Do not merge PR #203, do not merge into `main`, do not deploy, and do
not start Mission 43 until the owner authorizes it after review.
