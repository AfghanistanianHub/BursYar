# BursYar V4 design audit: executive scorecard

**Verdict: CONDITIONAL GO for a controlled beta. Overall design quality: 7.0 / 10.**

BursYar is in good shape. Nothing found blocks a student from completing a task, layouts hold from 320 to 1920px in all three languages, and right-to-left support is structurally sound. Three P1 defects should be fixed first. All three are small. This is a design verdict only and does not authorise a release.

## What was audited

| | |
|---|---|
| Repository | `AfghanistanianHub/BursYar` |
| Branch and commit | `work/mission34-public-beta-readiness` at `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b` (still the branch tip at the end of the audit) |
| Environment | Local production build of that commit, with a synthetic account, synthetic API data and synthetic documents |
| Staging | Vercel reports staging running the same commit. Its sign-in protection was left on, so staging itself was **not** inspected |
| Compared builds | [#207](https://github.com/AfghanistanianHub/BursYar/pull/207) at `bccdba69`, [#208](https://github.com/AfghanistanianHub/BursYar/pull/208) at `933f40a4` |
| Coverage | 12 pages, 3 languages, 3 browser engines: 648 page loads, plus interface states and keyboard, zoom and motion checks |
| Not covered | Real phones, real Safari, screen readers, native-speaker language review. Full list in `RESPONSIVE-MATRIX.md` |

## Findings

| P0 | P1 | P2 | Rejected or reclassified |
|---|---|---|---|
| 0 | 3 | 13 | 11 |

The three P1 defects:

1. **BY-01: form field borders are too faint** (1.5–1.7:1, where WCAG AA needs 3:1). Affects every form. No open PR fixes it.
2. **BY-02: 11 of 13 scholarship cards show a blank amber warning bar.** Already fixed in #207.
3. **BY-03: focused fields are nearly indistinguishable in high-contrast mode.** No open PR fixes it.

## Scores

Scores are a reviewer's judgement based on the measured evidence, not a computed metric. A finding that touches two criteria is counted in both.

| # | Criterion | Score | Why | Evidence | Findings | Confidence |
|---|---|---|---|---|---|---|
| 1 | Visual hierarchy | 7 | Clear and calm throughout, weakened by blank warning bars and one skipped heading level. | All pages | 2 | High |
| 2 | Responsive grid | 9 | No horizontal overflow in any of the 648 page loads. | All pages, 3 engines | 1 | High |
| 3 | 8-point spacing | 6 | Looks consistent, but about two thirds of spacing values are off the scale and one review panel has no padding. | Code count, screenshots | 1 | High |
| 4 | Modular typography | 7 | Strong typefaces and script support; 124 distinct sizes in code, some 11px text and one oversized label. | Code count, measurements | 3 | High |
| 5 | Contrast and accessibility | 7 | No axe violations and good keyboard behaviour, but field borders and high-contrast focus fall short. | axe in Chromium, keyboard, zoom | 4 | High; screen readers unverified |
| 6 | Optical alignment | 7 | Generally careful; four small offsets, three of them affecting right-to-left or document review. | Measurements | 4 | High |
| 7 | Component consistency | 7 | Shared buttons, fields and cards; older variants remain for text buttons and small controls. | Code, screenshots | 2 | Medium |
| 8 | Semantic tokens | 5 | 135 tokens exist, but so do 435 raw colours, 17 unused tokens and conflicting definitions. | Code count | 2 | High |
| 9 | Z-axis | 7 | No layering fault seen in use; values are ad hoc and have no tokens. | Code, dialogs, menus | 1 | Medium |
| 10 | Shadows | 6 | Restrained on screen, but more than 25 one-off definitions in code. | Code count | 1 | Medium |
| 11 | Motion | 8 | Reduced-motion is fully respected; decorative entrances run 550–700ms, longer than the 150–250ms target. | Home, 3 languages | 0 | Medium |
| 12 | Responsive behaviour | 8 | Solid across 12 widths; the landscape tab bar and some tap targets need work. | All pages | 4 | High; real devices unverified |

## Conditions for GO

1. Fix BY-01 and BY-03, and land BY-02 through #207.
2. Rerun this audit's checks on the combined build.
3. Have fluent Dari and Pashto speakers review the strings marked UNREVIEWED in the code.
4. Check the core journey on at least one real Android phone and one iPhone, and once with a screen reader.

## Open pull requests

| PR | What it does for this audit | State when checked |
|---|---|---|
| [#207](https://github.com/AfghanistanianHub/BursYar/pull/207) | Fixes BY-02, BY-04, BY-06, most of BY-13, part of BY-14 | Draft. GitHub checks passed, one preview still running. The Vercel preview failed, although the code builds locally; cause unknown |
| [#208](https://github.com/AfghanistanianHub/BursYar/pull/208) | Fixes its own seven items and part of BY-14 | Draft. `verify` fails at `npm audit` (dependency advisories), not because of its CSS |
| [#209](https://github.com/AfghanistanianHub/BursYar/pull/209) | No design effect; addresses the dependency advisories | Draft, checks clean |

Git reports no text conflict between #207 and #208. The combined build has not been tested visually.

## Owner decisions

1. **Field border colour.** Approve `#8A8274` for form fields only. The approved `#D8D0C8` divider colour would not change.
2. **Merge order.** Recommended: #209, then #207, then #208.
3. **Signed-out document upload.** Today a signed-out visitor sees the whole upload form; #207 replaces it with a sign-in prompt. Confirm that this is wanted.
4. **Home page spacing.** The remediation note records `clamp(32px, 3.8vw, 54px)` between sections; the code uses `clamp(14px, 1.75vw, 22px)`, and 12px on phones. Confirm which is approved.
5. **Privacy and terms.** Both pages are labelled as drafts. Decide whether that is acceptable for a beta.
6. **Canonical branch.** `docs/SINGLE-SOURCE-OF-TRUTH.md` names a different branch from the one audited. Update it if it is out of date.

The previous external audit (sitecritic.ai) could not be opened from this environment, so its findings were not compared.
