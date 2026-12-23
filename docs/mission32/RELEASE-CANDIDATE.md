# Mission 32 — Release Candidate

Date: 2026-12-23 (UTC)
Repository: `AfghanistanianHub/BursYar`
Status: **CONDITIONAL GO for protected testing only. NO-GO for public release.** No merge to `main`, no public deployment, no production backend/database/Firebase/Render/Vercel setting change, and no paid service or new AI provider is authorized by Mission 32.

## 1. Candidate identity

| Item | Value |
| --- | --- |
| Candidate branch | `work/mission32-final-release-candidate` |
| Integration base (Mission 31 head / PR #193) | `work/mission31-localization-integration` at `9e85380f027d2b862bfc622f6564771c23a45700` |
| Baseline release-candidate branch | `mission24/functional-remediation` at `691bc002e412ad19a5eba8ce337f627cccdd4911` (PR #190 head) |
| Implementation commits | `6148818cc448a50ef5e72517227d6cb0952d57bd` (localization closure, generator, tests); `d0fcdb631be8dd233d48211b73e617a9e8aadb73` (erasure confirmation heading focus target, `src/student-dashboard.js`) |
| Documentation/evidence commits | `32ac1b78cdc545c935fb5762cce6a082dd94629a`, `757c935c09bd469c11840a4ca0e9f1cc6b669a49`; a docs-only delivery commit adds PR #194/CI/preview records (see PR #194 for the live head) |
| Consolidated draft PR | **#194** — https://github.com/AfghanistanianHub/BursYar/pull/194 (open draft, target `mission24/functional-remediation`, not merged) |
| Protected candidate preview | `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` — Vercel deployment path `CfUUTgrp8qmYdUH53PndV1bBU9AE` built from `757c935`; Vercel status success; unauthenticated `/` and `/health` return `302` to Vercel SSO (no bypass used). See `evidence/raw/preview-deployment.md`. |
| Production baseline `main` | `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` — unchanged |
| Public release | **Not authorized** |

Budget of Mission 32 commits: two implementation commits (`6148818`, `d0fcdb6`) plus documentation/evidence commits under `docs/mission32/`; the application source tree is identical to `d0fcdb6` after the docs commits.

## 2. What the candidate contains

All verified changes from the stacked missions are preserved in one linear history; no older PR was merged blindly and no historical commit was duplicated:

| Mission / PR | Verified head | Status in candidate |
| --- | --- | --- |
| Mission 24/25 — PR #190 (`mission24/functional-remediation`) | `691bc002e412ad19a5eba8ce337f627cccdd4911` | Included (ancestor; the release-candidate branch) — 50-page/20 MiB/48 KB PDF pipeline, page selection/provenance/cancellation, review-scoped storage, journey/persistence regressions, parse5 security remediation. |
| Mission 26 — audit branch | `9e831f03c937c578bb612c9c826aa3dd368a393d` | Evidence only; not merged. All nine defects mapped and remediated in Mission 27/31. |
| PR #191 — review-only pilot isolation | `72d32c62caaceaf8d2a4ab7d202a22bf1f349f42` | Included (ancestor); superseded by consolidated draft. Backend tree equals this commit. |
| Mission 27 — PR #192 | `29aa3d2ac0bd2e2c7624ef59bf1ac86c62452ca3` | Included (ancestor); superseded by consolidated draft. Server-watermark erasure confirmation, saved-sync races, D09 return-URL fallback, cooldown copy, PDF/OCR progress/errors, access gating, RTL fixes. |
| Mission 29 — localization audit | Audited snapshot `691bc002…`; attachment reconciled | Included via Mission 31 reconciliation; 12 recorded patches verified against source, 317 pending rows, no human approval claimed. |
| Mission 31 — PR #193 | `9e85380f027d2b862bfc622f6564771c23a45700` | Included (direct base); superseded by consolidated draft. Pashto date/numerals, imperatives, owner terminology, 320 px erasure checks, localized hero accessible name. |
| Mission 32 — this candidate | `6148818cc448a50ef5e72517227d6cb0952d57bd` → `d0fcdb631be8dd233d48211b73e617a9e8aadb73` | Adds the final technical localization closure: registers `homeCopy.instrument.paperAria`, taking the registry from 316 to **317 pending rows**, 0 approved; regenerates Dari/Pashto worksheets and manifest; adds release-candidate gates; fixes the erasure confirmation heading so it can receive programmatic focus (2 lines in `src/student-dashboard.js`, discovered by `test:mission31-browser`); adds these handoff documents. |

Preserved owner decisions: server-authoritative evaluation clock; approved Mission 16 design with Mission 19/21 refinements; mandatory email verification; production/review environment isolation; Persian/Dari **دانشگاه** and Pashto **پوهنتون**; EN LTR and FA/PS RTL; approved document handling and PDF limits; student ownership of application tasks; unresolved Phase C policy gates disabled; unknown semantics and evidence requirements unchanged.

Mission 32 changes application source only in `src/student-dashboard.js` (2 lines: `heading.tabIndex = -1` plus a comment so the erasure confirmation heading can receive programmatic focus). It changes no `engine/` file, schema, rule, Firebase/Render/Vercel configuration, workflow or data format. The candidate backend tree equals `72d32c6` (`git diff 72d32c6..HEAD -- engine/` is empty).

## 3. Verification status (details in `VERIFICATION-RESULTS.md`)

| Category | State |
| --- | --- |
| **Verified locally** | `npm test` (1,266 tests: 1,261 passed, 0 failed, 5 optional-tool skips); build; evaluation 60/60; evaluation kit 5/5; research gate 13 rows/0 overdue (2026-12-23); production dependency audit 0 vulnerabilities; all emulator/auth/workspace suites; browser, PDF/OCR, widths, accessibility, public-route, dashboard, account-focus, plan-task, journey and Mission 17 audit regression checks. See `VERIFICATION-RESULTS.md` for the command table and evidence paths. |
| **Verified in GitHub CI** | Verified on `757c935` (application tree `d0fcdb6`): push run `51256413131` and pull_request run `51256460838` both completed **success** with all seven jobs green (`verify`, `emulator`, `browser`, `trafilatura-integration`, `docling-integration`, `presidio-integration`, `macos-helper`); Mission 31 audit run `51256413153` success (`reconcile`, no bot commit); Vercel commit status success. Job IDs and details: `VERIFICATION-RESULTS.md` section 7, `evidence/raw/ci-results.md`. A docs-only delivery commit follows CI; its run IDs are reported on PR #194/final handoff. |
| **Verified in the hosted environment** | **Not performed by Mission 32.** Vercel SSO and interactive Google OAuth are owner/Mission 28 gates; the candidate preview was not exercised. Review-backend live state is last observed from Mission 26 and is not re-claimed here. |
| **Not yet verified / human approval required** | Hosted acceptance (Mission 28); independent release audit (Mission 30); fluent Dari/Pashto review of all 317 rows (0 approved; worksheets updated); manual screen-reader testing; interactive Google sign-in/linking; owner visual acceptance; release-day research recheck; separate production release approval. See `RELEASE-BLOCKERS.md` and `HUMAN-ACCEPTANCE-CHECKLIST.md`. |

## 4. Included and superseded PRs

- Included: #190 (base branch), #191, #192, #193, Mission 31/Mission 29 reconciliation, Mission 16/19/21 visual baseline, Mission 18 server clock and Mission 22 authentication protections (all ancestors).
- Superseded by the consolidated draft: #191, #192, #193 (their commits are already in this branch; do not merge them separately). #190 remains the target branch's own draft record; do not duplicate its commits. Mission 26 audit branch was read, not merged.
- Mission 32 creates one consolidated draft PR only (#194); no existing PR was closed, merged or force-pushed.

## 5. Final verdict

**CONDITIONAL GO for protected testing only.** The candidate is stable enough for Mission 28 hosted acceptance and Mission 30 independent audit: the integration is linear, all preserved owner decisions and prior fixes are present, the 317-row localization registry is complete with zero fake approvals, and the full local/CI regression matrix passes.

**NO-GO for public release.** The following remain open and prohibit release: hosted acceptance not yet executed; fluent Dari/Pashto review of 317 pending rows; manual screen-reader pass; interactive Google OAuth/linking and Vercel SSO owner session; candidate preview review-origin/Firebase-domain owner configuration; independent audit; separate owner production approval. Do not merge to `main`, publish the site, deploy `bursyar-api`, or change production Firebase/Render/Vercel/database settings.

## 6. Handoff map

- Integration report: `FINAL-INTEGRATION-REPORT.md`
- Verification evidence: `VERIFICATION-RESULTS.md`, `evidence/`
- Blockers: `RELEASE-BLOCKERS.md`
- PR ancestry and supersession: `PR-RECONCILIATION.md`
- Human gates: `HUMAN-ACCEPTANCE-CHECKLIST.md`
- Mission 28 hosted acceptance: `MISSION28-ANTIGRAVITY-HANDOFF.md`
- Mission 30 independent audit: `MISSION30-CLAUDE-AUDIT-HANDOFF.md`
- Protected preview preparation: `PROTECTED-PREVIEW-RUNBOOK.md`
- Rollback: `ROLLBACK-RUNBOOK.md`
