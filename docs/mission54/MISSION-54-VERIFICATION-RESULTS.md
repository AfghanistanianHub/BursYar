# Mission 54 accessibility and regression results

Final implementation commit: `b537ab9033bbecd7f04c6825cbb35b5167bb655c`. Local builds, Chromium, simulated sign-in.

## Accessibility

| Check | Coverage | Baseline | Final |
| --- | --- | --- | --- |
| axe, WCAG 2.0 to 2.2 A and AA, signed out | 6 routes, 3 languages, 320/768/1440 | 0 violations | 0 violations |
| axe, signed in | 7 routes, 3 languages, 320/768/1440 | 0 violations | 0 violations |
| Keyboard walk: 70 Tab presses; focus visible, on screen, not covered | Home, Find, Check, Prepare; 11 page, language and width cases | No issues | No issues |
| Explore limits: Enter and Space, `aria-expanded`, focus kept | 3 languages | Pass | Pass |
| Text spacing (WCAG 1.4.12) | 12 page, language and width cases | No clipping | No clipping |
| Text at 200% | 12 cases | 1 case scrolls 3px sideways | Same case, unchanged |
| Browser zoom at 200% | `public-route-matrix.mjs`, 1024 and 1440 | Not rerun | Pass |
| Forced colours | 12 cases | No clipping or overflow | Same |
| Reduced motion | `animation-accessibility.mjs` | Not rerun | Pass |

The keyboard walk was scripted, not done by a person. No screen reader was used.

## Layout matrices

| Matrix | Cases | Baseline | Final |
| --- | --- | --- | --- |
| Signed out: 6 routes, 3 languages, 320, 360, 390, 414, 768, 1024, 1280, 1440, 1920 | 162 | Clean | Clean |
| Signed in: 7 routes, 3 languages, 5 widths | 105 | Clean | Clean |

Clean means no horizontal overflow, clipped text, off-screen content or script errors.

## Automated suites on the Mission 54 tree

| Suite | Result |
| --- | --- |
| `node --test` | 1,466 tests: 1,460 pass, 5 skipped, 1 fail (existing, below) |
| `scripts/check-research.mjs` | Pass |
| `mission54-design-system-browser` | 27 of 27 (baseline 9 of 27) |
| `mission54-design-system.test.js` | 2 of 2 (baseline 0 of 2) |
| `test:browser` | 15 of 15 language and width cases |
| `visual-ux-fixes-browser` | 345 of 345 |
| `dashboard-visual` | 108 screenshots, 0 failures |
| `public-route-matrix` | Pass |

Also passing: dashboard-browser, signed-out, auth-feedback, auth-linking, research, responsive-probe, document-review,
document-library, local-pdf, semantic-search-cancellation, mission24-widths, typography-probe, animation-accessibility,
document-production-gate, audit-remediation, pathfinder-map, mission38-document-intelligence, mission42-ocr-language,
mission31-erasure-320, empty-plan.

`test:browser` and the matrices ran on the final styles. The other suites ran just before the phone story counter was
returned to its baseline size, which is the only style change after them.

## Failures, all present on the untouched baseline

| Check | Cause |
| --- | --- |
| Unit test "a tombstone survives recent churn…" (`plan-storage-limits.test.js`) | A fixture date of 2026-11-30 is now past the 30-day window. **It will fail the CI `verify` job once the audit step below passes.** |
| `mission24-remediation-browser` | Waits for the text "Extracting page 2 of 10", which passed too quickly here. Same failure on the baseline. |
| `plan-tasks-browser` | One status label differs after a task edit. Same failure on the baseline; cause not investigated. |

The baseline had a second unit failure, a storage-path test that fails only when the checkout is under `/tmp`.

No assertion was weakened and no failing test was edited or skipped.

## GitHub CI on `f4c6e44`

| Job | Result |
| --- | --- |
| browser (includes the Mission 54 check), visual-ux, scan-webkit, emulator | Pass |
| docling, presidio, trafilatura and macOS helper | Pass |
| verify | **Fail** at `npm audit`: three moderate advisories in pinned dependencies. The untouched candidate fails the same audit, and Mission 54 changes no dependency. |

`verify` stopped before its unit-test step, so the unit-test results above come from local runs.

## With Mission 52B (PR 207), trial merge

| Check | Result |
| --- | --- |
| Merge | No conflicts |
| Mission 54 browser check | 27 of 27 |
| `visual-ux-fixes-browser` | 345 of 345 |
| Mission 52B final matrix, responsive, stability | 819 of 819, 559 of 559, 186 of 186 |
| Mission 52B Dashboard, recovery, document loss | Pass |
| Mission 52B low-bandwidth script | Exits with an error; same result on PR 207 alone |
| Unit tests | Only the two baseline failures above remain |

For the Admin Studio results see `MISSION-54-ADMIN-STUDIO-IMPACT.md`.

## Not verified

- The complete OverlayQA report.
- Live staging, which is behind Vercel sign-in.
- Firefox and Safari, physical phones, and screen readers.
- Real Google sign-in and live AI services. The Firebase-emulator suites ran in CI only.
- A native Dari or Pashto reader's review. No wording changed.
