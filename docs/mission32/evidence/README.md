# Mission 32 evidence index

Date: 2026-12-23 (UTC)
Candidate: `work/mission32-final-release-candidate` (base `9e85380`; implementation `6148818`, `d0fcdb6`; docs `32ac1b7`, `757c935` plus the delivery docs commit; draft PR #194 https://github.com/AfghanistanianHub/BursYar/pull/194)

This directory holds the raw evidence behind `docs/mission32/VERIFICATION-RESULTS.md`. All runs are local synthetic-fixture/emulator/engine runs unless explicitly marked CI or hosted. GitHub CI for `757c935` is recorded in `raw/ci-results.md`; the protected preview deployment is recorded in `raw/preview-deployment.md`. The delivery docs commit after that CI run triggers fresh checks on the final head; those run/job IDs are reported on PR #194/final handoff.

## Where each claim comes from

| Claim | Final evidence file(s) |
| --- | --- |
| `npm test`: 1,266 tests / 1,261 pass / 0 fail / 5 optional skips; research 13 rows 0 overdue (post-`d0fcdb6`) | `raw/npm-test.log` |
| Build passes (post-`d0fcdb6`, 10.54 s) | `raw/build.log` |
| Evaluation 60 checks / evaluation kit 5 tests | `raw/eval.log`, `raw/eval-kit.log`, `reports/evaluation-report.json` |
| Research freshness 13 rows / 0 overdue | `raw/research.log` |
| Production dependency audit 0 vulnerabilities; full dev-tooling advisories | `raw/npm-audit-prod.log`, `raw/npm-audit-all.json` |
| Localization 317 pending / 0 approved / 30 verified rows / 12/12 patches / 0 placeholder drift / 0 Latin digits in Pashto | `raw/localization-audit.log`, `raw/mission31-32-localization-tests.log`, `raw/registry-summary.json` |
| Independent evidence tests 41/41; focused unit 84/84 | `raw/independent-evidence.log`, `raw/focused-unit.log` |
| Emulator auth/journey/workspace suites | `raw/test-emulator.log`, `raw/test-auth-emulator.log`, `raw/test-auth-browser.log`, `raw/test-auth-mission22-browser.log`, `raw/test-ai-consent-browser.log`, `raw/test-mission24-journey.log`, `raw/test-mission25-persistence.log`, `raw/test-workspace.log`, `raw/emulator-group.log`, `reports/m25-persistence.json`, `reports/workspace-report.json` |
| Browser/PDF/OCR/accessibility matrix (passing suites) | `raw/typography-probe.log`, `raw/test-browser.log`, `raw/dashboard-browser.log`, `raw/dashboard-visual.log`, `raw/auth-feedback-browser.log`, `raw/auth-linking-browser.log`, `raw/signed-out-browser.log`, `raw/research-browser.log`, `raw/semantic-search-cancellation.log`, `raw/document-review-browser.log`, `raw/document-library-browser.log`, `raw/local-pdf-browser.log`, `raw/test-mission24-browser.log`, `raw/test-mission24-widths.log`, `raw/test-ocr.log`, `raw/test-mission25-pdf.log`, `raw/test-mission27-browser.log`, `raw/test-mission31-browser.log`, `raw/document-preview-browser.log`, `raw/public-route-matrix.log`, `raw/animation-accessibility.log`, `raw/responsive-probe.log`, `raw/document-production-gate-browser.log`, `raw/audit-remediation-browser.log`, `raw/pathfinder-map-browser.log`, `raw/account-dialog-focus.log`, `raw/journey-audit.log`, `raw/plan-tasks-browser.log`, `raw/empty-plan-browser.log` |
| Machine-readable reports | `reports/mission31-erasure-320.json`, `reports/mission27-browser-report.json`, `reports/mission25-pdf-regressions.json`, `reports/mission24-pdf-ui.json`, `reports/mission24-widths.json`, `reports/public-route-matrix-report.json`, `reports/dashboard-matrix-report.json`, `reports/empty-plan-report.json`, `reports/journey-audit.json` |
| Mission 17 audit regressions (extracted read-only from `227c87e:audit/mission17/evidence/scripts/`) | `raw/m17-independent-regressions.log`, `raw/m17-final-regressions.log`, `raw/m17-auth-probe.log`, `raw/m17-pr184-probes.log`, `raw/m17-layout-sweep.log`, `raw/m17-consent-contrast.log`, `raw/mission17-audit-provenance.txt` |
| Resolved failures and re-runs | `raw/rerun-outcomes.txt`; `raw/browser-group.log` (superseded first run), final per-suite logs |
| Ancestry, engine equality and Mission 32 diff | `raw/git-ancestry-and-diff.txt` |
| GitHub Actions workflow/job IDs and conclusions for `757c935` | `raw/ci-results.md` |
| Candidate preview deployment and read-only health/origin observations | `raw/preview-deployment.md` |
| Screenshots (16 fresh) | `screenshots/` (index in `VERIFICATION-RESULTS.md` section 8) |

## Important reading notes

- **`raw/browser-group.log` is the superseded first browser-group run.** It shows `test-mission31-browser EXIT=1` (3 real focus-order failures, fixed in `d0fcdb6`; final log and report pass 39/39), `public-route-matrix EXIT=1` (a concurrent `npm run build` replaced `dist/` mid-run; clean re-run passes 114 entries / 108 screenshots / 0 axe violations), and two Mission 17 script `EXIT=1` module-resolution failures from `/tmp/m17audit` (fixed by a temporary `node_modules` symlink; final logs pass). No application failure is hidden: section 6 of `VERIFICATION-RESULTS.md` explains each.
- `raw/emulator-group.log` is the sequential runner log for the emulator groups; per-suite logs are the source of the reported counts.
- `raw/m17-probes-combined.log` is the probe output captured in one extraction step; `raw/m17-auth-probe.log` and `raw/m17-pr184-probes.log` are the individual runs checked byte-for-byte against `docs/mission21/evidence/raw/`.
- Emulator logs contain synthetic `example.test` addresses and emulator-only fake credentials; no production secrets or real student data are present.
- Most emulator/browser logs were captured before `d0fcdb6`; the two-line `tabIndex` fix in `src/student-dashboard.js` does not affect those suites' code paths. The suites that touch the erasure prompt or the dashboard surfaces around it were re-run after `d0fcdb6`: `test:mission31-browser` (39/39), `test:mission27-browser` (67/67), `dashboard-browser`, `dashboard-visual` (108 screenshots, report mtime 05:25:32Z), `npm test` (post-fix), and `npm run build` (post-fix). The clean `public-route-matrix` re-run also served the post-fix `dist/`. `test-mission24-browser` and `test-mission24-widths` ran before the fix and do not open the saved-erasure prompt.
