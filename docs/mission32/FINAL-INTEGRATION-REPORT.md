# Mission 32 — Final Integration Report

Date: 2026-12-23 (UTC)
Repository: `AfghanistanianHub/BursYar`
Candidate branch: `work/mission32-final-release-candidate`
Integration base: `work/mission31-localization-integration` at `9e85380f027d2b862bfc622f6564771c23a45700`
Implementation commits: `6148818cc448a50ef5e72517227d6cb0952d57bd` (localization closure, generator, tests), `d0fcdb631be8dd233d48211b73e617a9e8aadb73` (erasure confirmation heading focus target)
**Verdict: CONDITIONAL GO for protected testing only. NO-GO for public release.** No merge to `main`, public deployment or production setting change was made or is authorized.

## 1. Summary

Mission 32 consolidated the verified Mission 24/25/26/27/29/31 work into one linear release-candidate branch, closed the final technical localization item (`homeCopy.instrument.paperAria`; 317 pending rows, 0 approved), re-ran the applicable regression suites locally on the integrated tree, opened one consolidated draft PR (**#194**, https://github.com/AfghanistanianHub/BursYar/pull/194), and prepared the handoff for Mission 28 hosted acceptance and Mission 30 independent audit. The only application-source change is a two-line accessibility fix in `src/student-dashboard.js` (the erasure confirmation heading is now a programmatic focus target), found when `test:mission31-browser` failed.

- Baselines were fetched and verified directly from GitHub before any change; all four baseline SHAs matched the mission brief (`PR-RECONCILIATION.md`).
- The branch was cut directly from `9e85380` with no rebase, squash, cherry-pick or duplicated historical commit. PR #191, Mission 27 (#192), Mission 31 (#193), Mission 24/25 (#190), Mission 16, Mission 19, Mission 21 and the Mission 18 RC are ancestors; the Mission 26 audit branch was read as evidence only and not merged.
- Mission 32 changed the translation registry (`docs/TRANSLATION-REVIEW.json`), the localization audit generator (`scripts/mission31-localization-audit.mjs`), generated Mission 31 artifacts, a new release-candidate test file, two lines in `src/student-dashboard.js` (`heading.tabIndex = -1` plus a comment on the erasure confirmation heading), and `docs/mission32/` documents/evidence. No other source, engine, schema, rule or configuration changed.
- Owner decisions, approved visual design and security boundaries are preserved unchanged. No new features, services, AI providers, policy rules or Phase C transitions were added.

## 2. Localization closure

| Check | Result |
| --- | --- |
| Registry rows | **317** pending, **0 approved**, `reviewers: []`; top-level registry `status: PENDING_HUMAN_REVIEW`; every row keeps registry `status: PENDING` (the existing pending marker) and renders as `PENDING_HUMAN_REVIEW` in both worksheets |
| New row | `src/home-copy.js::instrument.paperAria` (`addedInMission32: true`, registry status `PENDING`; worksheet decision `PENDING_HUMAN_REVIEW`) |
| EN copy | `Sample academic transcript from Kabul University` |
| FA copy | `نمونهٔ ترانسکریپت تحصیلی از دانشگاه کابل` |
| PS copy | `د کابل پوهنتون د تحصیلي کارنامې بېلګه` |
| Terminology | FA/Dari `دانشگاه`; PS `پوهنتون`; checked by `tests/mission32-release-candidate.test.js` and the Mission 31 audit |
| Worksheets | `docs/mission31/DARI-HUMAN-REVIEW.tsv` and `docs/mission31/PASHTO-HUMAN-REVIEW.tsv`: 317 data rows each; reviewer decision/identity/timestamp blank; no reviewer invented |
| Audit (`npm run localization:audit`) | exit 0: 317 registered pending entries; 30 added Mission 31/32 rows verified against source (`true`); 317 worksheet rows; 27 annotated; 12/12 recorded patches verified; 27 unregistered findings checked (0 unregistered, 27 captured); 0 placeholder-drift rows; 0 Pashto strings with Latin digits |
| New gates | `tests/mission32-release-candidate.test.js` (4 new tests) plus `tests/mission31-localization.test.js` (7 tests): 11/11 pass; no existing assertion weakened |
| What was not done | No human approval, no reviewer identity, no speculative terminology rewrite, no change to translations beyond registering the existing source label in the audit queue |

The visible application strings were already integrated in Mission 31. Mission 32 closed the registry gap: the hero transcript image's localized accessible name was previously an unregistered finding and is now a tracked pending-review row. The generator checks `addedInMission31` and `addedInMission32` rows verbatim against source and marks the `paperAria` finding as `registeredAs: instrument.paperAria` in `docs/mission31/review-notes.json`.

## 3. Owner decisions preserved

| Owner decision | Evidence in candidate |
| --- | --- |
| Server-authoritative evaluation clock | Mission 18 ancestry (`fbf4ab6`); `tests/mission18-evaluate-clock.test.js` passes in full/focused runs; no rule change in Mission 27/31/32. |
| Approved Mission 16 design; Mission 19/21 refinements | Commits `69a2bac4`, `af4df23`, `3ab48cf1` are ancestors; Mission 27/31 surface fixes preserve layout; browser layout/typography/contrast/dashboard matrices pass locally. |
| Mandatory email verification | Mission 22 ancestry (`c4eced64`); auth emulator/browser, Mission 22 regression, and Journey/Persistence suites pass; no auth source changed after Mission 22/27; production protections untouched. |
| Production/review isolation | `vercel.json` unchanged (only exact production host routes to `bursyar-api`; preview hosts route to `bursyar-release-review`); backend tree equals `72d32c6`; review runbook requires `BURSYAR_STORAGE_SCOPE=review` and persistent isolated storage. |
| FA/Dari `دانشگاه`; PS `پوهنتون` | Mission 31 `TERMINOLOGY-REGISTER.md` and tests; new row uses the rule; no speculative rewrite. |
| EN LTR; FA/PS RTL | Mission 31 RTL/accessibility report; `tests/mission31-localization.test.js`, auth/workspace/public-route/dashboard/width browser matrices pass in EN/FA/PS. |
| Approved document/PDF limits | Mission 24/25 code unchanged; `test:mission25-pdf`, `test:ocr`, local PDF/OCR browser and PDF regressions pass (50-page, 20 MiB, 48 KB text, TXT 12 KB, no silent truncation). |
| Student ownership of application tasks | Mission 27/24 journey and plan-task suites pass; tasks preserved across reassessment. |
| Unresolved eligibility Phase C gates disabled | Engine unchanged since `72d32c6`; eligibility unknown/evidence semantics and work-experience constraints pass `mission-17-analysis-workspace`/Mission 17 probes. |
| Unknown/evidence semantics unchanged | `engine/` diff from review-pilot commit is empty; Mission 17 probe outputs match baselines. |

## 4. Regression verification overview

All commands were discovered from `package.json` plus the Mission 17/24 audit checks named in the mission brief. Full commands, outcomes and evidence files are in `VERIFICATION-RESULTS.md`.

- **Local unit and gates:** `npm test` 1,266 tests (1,261 passed, 0 failed, 5 optional-tool skips), evaluation 60 checks, evaluation kit 5 tests, research gate 13 rows/0 overdue, independent evidence 41 tests, focused unit 84 tests, build passed, production `npm audit --omit=dev` 0 vulnerabilities.
- **Local emulator/auth/workspace:** `test:emulator` 58 checks; `test:auth-emulator` 40; `test:auth-browser` 102 checks/39 screenshots/24 axe scans; `test:auth-mission22-browser` 37 checks/20 screenshots; `test:ai-consent-browser` 48 checks/11 screenshots; `test:mission24-journey` passed (19 PASS lines; 0 axe violations and 0 page/console errors); `test:mission25-persistence` 9 checks; `test:workspace` 32 visual scenes.
- **Local browser/PDF/OCR/accessibility matrix:** typography 6 cases; `test:browser` 15 cases; dashboard + visual matrix (6 widths × 3 languages, zero failures); auth feedback 24 cases; auth linking 36 checks; signed-out modes EN/FA/PS; research browser EN/FA/PS; document review EN/FA/PS; document library 19 checks; local PDF 13 checks; Mission 24 PDF UI 6 checks and widths 27 checks; OCR 66 checks; Mission 25 PDF 26 checks; Mission 27 67 checks/17 screenshots; Mission 31 erasure 320 px 39 checks after the heading focus fix; document preview consent gate; public route matrix (9 widths × 3 languages × 4 routes; exact result in `VERIFICATION-RESULTS.md`); animation/accessibility 6 cases; responsive 33 locale/viewport cases; production gate; audit remediation; pathfinder EN/FA/PS; account-dialog focus EN/FA/PS; journey audit; plan tasks; empty plan 10 PASS checks (9 locale/viewport cases + typing during sync); Mission 17 layout sweep 18 cases/0 failures; consent contrast 0/6 violations. Raw logs are in `docs/mission32/evidence/raw/`.
- **Mission 17 audit regressions:** extracted read-only from repository history (`audit/mission17` at `227c87e`): independent 21/21, final 7/7, auth-probe and pr184-probes identical to Mission 21 baselines, layout sweep and consent contrast pass.
- **Research freshness:** 13 shipped rows, 0 overdue on 2026-12-23 (8 rows checked 2026-12-16 due 2026-12-30; 5 checked 2026-12-20 due 2027-01-03). No research records were changed; no timestamps were edited. Release-day recheck remains required.
- **GitHub CI (verified on `757c935`; application tree `d0fcdb6`):** push run `51256413131` and pull_request run `51256460838` both completed **success** with all seven jobs green (`verify` incl. production audit, tests, evaluation and `release:check`; `emulator`; `browser`; `trafilatura-integration`; `docling-integration`; `presidio-integration`; `macos-helper`). `Mission 31 localization audit` run `51256413153` succeeded (`reconcile`, no follow-up commit; head stayed `757c935`). Vercel commit status success; Vercel Preview Comments success. Job IDs, times and the Amplify infrastructure note: `VERIFICATION-RESULTS.md` section 7 and `evidence/raw/ci-results.md`. A docs-only delivery commit follows this CI run; its own run IDs are reported on PR #194/final handoff. Checks not wired into `web-checks.yml` are listed as local-only: `test:ai-consent-browser`, `account-dialog-focus`, `journey-audit` (`test:journey`), `plan-tasks`/`empty-plan` (only in branch-specific `functional-coherence-release.yml`, which does not trigger on this branch), independent-evidence tests, and Mission 17 layout-sweep/consent-contrast (run from audit-branch scripts).

## 5. Defects and limitations

All real failures found during local verification were fixed and re-tested before this report; none were suppressed or skipped to get green.

- **Resolved accessibility defect (`d0fcdb6`).** The first local `test:mission31-browser` run failed 3 checks (EN/FA/PS: `focus-order-keep-then-discard`). The suite focuses the erasure confirmation heading before checking that Tab reaches Keep, then Discard; the heading had no `tabindex`, so `.focus()` was a no-op and Tab started at the top of the page. The heading is now programmatically focusable with `tabIndex = -1` (it remains out of the Tab order). This is a test/programmatic-focus fix: no production code automatically moves focus to the prompt when it appears, so the real keyboard arrival path and screen-reader announcement remain open human acceptance gates (M26-B04). Re-run: 39/39 checks pass; `test:mission27-browser` re-run 67/67; `dashboard-browser` re-run passes; full `npm test` re-run 1,266 tests (1,261 pass, 0 fail, 5 skipped); build re-run passes.
- **Re-run after environment collisions.** The first `public-route-matrix` run failed because a concurrent `npm run build` replaced `dist/` while its preview server was running; it was re-run cleanly with no build running (see `VERIFICATION-RESULTS.md`). The extracted Mission 17 scripts initially failed to resolve `playwright` from `/tmp/m17audit`; a symlink to the workspace `node_modules` fixed module resolution, after which the layout sweep (18 cases, 0 failures) and consent contrast (0/6 violations) passed. These were harness/environment issues, not application regressions; the logs are kept in `docs/mission32/evidence/raw/`.

Remaining pre-existing optional skips (Presidio 2, Crawl4AI 1, Docling 2) and dev-tooling audit advisories are listed in `RELEASE-BLOCKERS.md` with the optional local-only suites not run. Hosted acceptance, human translation review (317 pending/0 approved), manual screen-reader testing, live Google OAuth/linking, candidate review-origin configuration, Mission 30 audit and separate production approval remain open gates. Amplify `BRANCH_LIMIT_EXCEEDED` is treated as AWS infrastructure state, not an application failure.

## 6. Protected preview

Preparation and exact owner actions are in `PROTECTED-PREVIEW-RUNBOOK.md`. The Vercel build for `757c935` succeeded: branch preview `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app`, dashboard deployment path `CfUUTgrp8qmYdUH53PndV1bBU9AE` (`dpl_CfUUTgrp8qmYdUH53PndV1bBU9AE`), built from commit `757c935c09bd469c11840a4ca0e9f1cc6b669a49` (reflected in `RELEASE-CANDIDATE.md`, `PROTECTED-PREVIEW-RUNBOOK.md` and `docs/mission32/evidence/raw/preview-deployment.md`). Unauthenticated `/` and `/health` both returned `302` to Vercel SSO; no bypass was used. A docs-only delivery commit follows and rebuilds the same branch alias with unchanged application source. Vercel Authentication stays enabled; no hosting/access-control change was applied by Mission 32.

## 7. Deliverables and evidence map

| Deliverable | Path |
| --- | --- |
| Final integration report | `docs/mission32/FINAL-INTEGRATION-REPORT.md` |
| Release candidate | `docs/mission32/RELEASE-CANDIDATE.md` |
| Verification results | `docs/mission32/VERIFICATION-RESULTS.md` |
| Release blockers | `docs/mission32/RELEASE-BLOCKERS.md` |
| PR reconciliation | `docs/mission32/PR-RECONCILIATION.md` |
| Human acceptance checklist | `docs/mission32/HUMAN-ACCEPTANCE-CHECKLIST.md` |
| Mission 28 handoff | `docs/mission32/MISSION28-ANTIGRAVITY-HANDOFF.md` |
| Mission 30 handoff | `docs/mission32/MISSION30-CLAUDE-AUDIT-HANDOFF.md` |
| Protected preview runbook | `docs/mission32/PROTECTED-PREVIEW-RUNBOOK.md` |
| Rollback runbook | `docs/mission32/ROLLBACK-RUNBOOK.md` |
| Raw evidence | `docs/mission32/evidence/raw/` (logs, JSON reports, ancestry/diff/CI records) |
| Screenshots | `docs/mission32/evidence/screenshots/` (selected fresh evidence; index in `VERIFICATION-RESULTS.md`) |
| Registry/worksheets | `docs/TRANSLATION-REVIEW.json`, `docs/mission31/{DARI,PASHTO}-HUMAN-REVIEW.tsv`, `docs/mission31/TRANSLATION-RECONCILIATION.json`, `docs/mission31/SHA256SUMS` |

## 8. Handoff and final verdict

**CONDITIONAL GO for protected testing only.** The candidate is reproducible, linearly integrated, source-stable (final application source commit `d0fcdb6`) and regression-verified locally and in GitHub CI on `757c935` (push run `51256413131` and pull_request run `51256460838`, all seven jobs green on both; Mission 31 audit run `51256413153` green). Mission 28 (Google Antigravity) can proceed with hosted acceptance on the protected preview after the owner confirms review-only origin/storage and authorized synthetic accounts, using `MISSION28-ANTIGRAVITY-HANDOFF.md`. Mission 30 (Claude) can audit using `MISSION30-CLAUDE-AUDIT-HANDOFF.md`.

**NO-GO for public release.** Open gates in `RELEASE-BLOCKERS.md` must close first, and production release requires a separate explicit owner decision. Stop after the candidate is delivered; public release is not authorized.
