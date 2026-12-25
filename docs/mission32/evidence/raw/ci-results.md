# GitHub CI results — candidate head `757c935c09bd469c11840a4ca0e9f1cc6b669a49`

Observed 2026-12-23 (UTC) on PR #194 (`https://github.com/AfghanistanianHub/BursYar/pull/194`). Candidate head at push: `757c935c09bd469c11840a4ca0e9f1cc6b669a49` (docs/evidence commit on top of implementation commits `6148818` and `d0fcdb6`; application source tree equals `d0fcdb6`). All timestamps UTC.

## GitHub Actions

### 1. `BursYar web checks` — push event — run `51256413131` — **completed success**

Run URL: `https://github.com/AfghanistanianHub/BursYar/actions/runs/51256413131` (started 2026-12-23T05:27:50Z; completed 2026-12-23T05:39:43Z)

| Job | Job ID | Conclusion | Started–Completed |
| --- | ---: | --- | --- |
| `verify` (`npm audit --omit=dev`, `npm test`, `npm run test:evaluation`, `npm run release:check`) | `158327823087` | success | 05:27:53–05:28:48 |
| `emulator` (`test:emulator`, `test:auth-emulator`, `test:auth-browser`, `test:auth-mission22-browser`, `test:mission24-journey`, `test:mission25-persistence`, `test:workspace`) | `158327822723` | success | 05:27:53–05:32:04 |
| `browser` (typography, `test:browser`, dashboard, auth feedback/linking, signed-out, research, semantic cancellation, document review/library, local PDF, Mission 24 browser + widths, OCR, Mission 25 PDF, Mission 27/31, document preview, build, public-route matrix, animation/accessibility, responsive, production gate, audit remediation, pathfinder map) | `158327823185` | success | 05:27:53–05:39:43 |
| `trafilatura-integration` | `158327823426` | success | 05:27:53–05:28:31 |
| `docling-integration` | `158327823207` | success | 05:27:54–05:28:53 |
| `presidio-integration` | `158327823140` | success | 05:27:55–05:29:02 |
| `macos-helper` | `158327823129` | success | 05:27:55–05:28:15 |

### 2. `BursYar web checks` — pull_request event — run `51256460838` — **completed success**

Run URL: `https://github.com/AfghanistanianHub/BursYar/actions/runs/51256460838` (started 2026-12-23T05:28:09Z; completed 2026-12-23T05:39:51Z)

| Job | Job ID | Conclusion | Started–Completed |
| --- | ---: | --- | --- |
| `verify` | `158327982439` | success | 05:28:12–05:29:02 |
| `emulator` | `158327982312` | success | 05:28:12–05:31:37 |
| `browser` | `158327981966` | success | 05:28:12–05:39:51 |
| `trafilatura-integration` | `158327982445` | success | 05:28:13–05:28:46 |
| `docling-integration` | `158327982591` | success | 05:28:13–05:29:08 |
| `presidio-integration` | `158327982287` | success | 05:28:12–05:29:12 |
| `macos-helper` | `158327982574` | success | 05:28:13–05:28:32 |

### 3. `Mission 31 localization audit` — push event — run `51256413153` — **completed success**

Run URL: `https://github.com/AfghanistanianHub/BursYar/actions/runs/51256413153` (started 2026-12-23T05:27:50Z; completed 2026-12-23T05:28:05Z)

| Job | Job ID | Conclusion | Started–Completed |
| --- | ---: | --- | --- |
| `reconcile` | `158327822630` | success | 05:27:54–05:28:05 |

The workflow produced no follow-up commit: the remote branch head stayed `757c935c09bd469c11840a4ca0e9f1cc6b669a49`. The 317-row Mission 31 generated artifacts were already current.

## Non-Actions checks / statuses on `757c935`

| Check / status | ID | State | Notes |
| --- | ---: | --- | --- |
| `Vercel` commit status | `62356580931` | **success** | "Deployment has completed", 05:28:19Z; dashboard target `https://vercel.com/afghan-hub-s-projects/bursyar/CfUUTgrp8qmYdUH53PndV1bBU9AE` |
| `Vercel Preview Comments` check run | `158328064682` | **success** | completed 05:28:20Z; 0 unresolved / 0 resolved; preview hostname `bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` |
| `Amplify Gen 3: bursyar (preview)` check run | `158328035833` | see note | AWS Amplify preview status is separate infrastructure. At 05:42Z it was still `in_progress` ("Deploying preview", AWS console deployment `b7p2wygivi`). It is not a GitHub Actions application-test job. Known repository state: Amplify Gen 3 previews hit the AWS account preview-branch limit (`BRANCH_LIMIT_EXCEEDED`); that is an AWS account infrastructure limit, not an application test failure. Re-check the PR checks for its final state. |

## Checks not covered by GitHub CI on this branch (local-only; see VERIFICATION-RESULTS.md section 7)

`test:ai-consent-browser`, `account-dialog-focus`, `journey-audit` (`npm run test:journey`), `plan-tasks`/`empty-plan` (only in the branch-specific `functional-coherence-release.yml`, which does not trigger on this branch), independent-evidence tests, and the Mission 17 layout-sweep/consent-contrast checks (run read-only from extracted audit-branch scripts). These were verified locally; no CI pass is claimed for them.

## Final docs-only head

After this CI run completed, a docs-only delivery commit updated `docs/mission32/` with PR #194, these run/job IDs and the preview record. That follow-up commit triggers its own `BursYar web checks` (push + pull_request) and Vercel build on the same branch; its run/job IDs and final results are reported in the PR/final handoff. Application source is unchanged from `d0fcdb6`.
