# Mission 54 final report

**Recommendation: ready for owner review. Merge it into the V4 candidate before release.** It corrects five
user-visible P1 issues and adds no release blocker. It does not authorise a release.

**The complete OverlayQA report was not available, so coverage of its 90 findings is not exhaustive.** Only the findings
described in the mission text could be assessed.

## Findings

| Outcome | OverlayQA findings described in the mission | Found independently |
| --- | --- | --- |
| Reviewed | 13 | 14 |
| Confirmed and corrected | 1 | 8 |
| False positive | 5 | |
| Intentional variation, kept | 6 | 2 |
| Deferred | 1 | 4 |
| Already resolved | 0 | 0 |

Up to 77 further OverlayQA findings have no detail and are recorded as one NEEDS EVIDENCE row. Every item is in
`MISSION-54-OVERLAYQA-TRACEABILITY.csv`.

### The named OverlayQA findings

- **Two "critical" Dashboard links: false positives.** `#dashboard` is a route. Both links work signed out, and the
  Dashboard routes work signed in, in all three languages. A regression check now covers this. The router is unchanged.
- **Three "Explore limits" buttons without `:active`: false positives as reported.** A pressed style already existed.
  Reviewing them exposed a real fault: the hover fill ran into the label. That is fixed, and pressing is now clearer.
- **Six status pills: intentional.** They are three states in two type sizes, all labelled and above 5.5:1 contrast.
- **`--danger`: confirmed.** It was never defined and stood for two different colours. Fixed with existing tokens.
- **`--d`: confirmed but harmless.** It styles an element that is never shown. Deferred.

### Corrected

| ID | Priority | Correction | Evidence |
| --- | --- | --- | --- |
| M54-01 | P1 | Explore limits: readable hover and press | `01` |
| M54-02 | P1 | Phones: 220–240px blank band removed from the home page | `02` |
| M54-04 | P1 | Delete buttons show the outline approved earlier, which had never applied | `04` |
| M54-05 | P1 | Academic and language errors look like errors | `05` |
| M54-07 | P1 | Shared-device privacy note raised from 11px to 13px | `07` |
| M54-03 | P2 | Source URL field shows its icon again | `03` |
| M54-06 | P2 | Missing, conflicting and disputed badges use caution colours | |
| M54-08 | P2 | Navigation, opportunity details and picture caption raised to 12–13px | `06` |
| `--danger` | P2 | Replaced by the caution and error tokens | `04` |

There were no P0 findings.

### Deferred

| Item | Priority | Reason |
| --- | --- | --- |
| Dead `--d` styling, repeated pill rules, unused tokens, duplicate literals | P3 | No user effect; three open branches share these files |
| Two 21px-high English Dashboard links | P3 | Pass WCAG 2.5.8 through spacing |
| Heavier serif in two form legends | P3 | Cosmetic |
| 3px sideways scroll in English at 200% text on a 390px phone | P3 | Existed before; no content is lost |

## For the owner

1. **The CI `verify` job is red for two reasons unrelated to this work.** Both reproduce on the untouched candidate,
   so neither was changed here. A separate PR is proposed.
   - `npm audit` reports three moderate advisories in `glob`, `minimatch` and `rimraf`, published after the candidate's
     last green run on 2026-12-28. `package.json` pins the affected versions.
   - Once that is fixed, a unit test fails: its fixture, dated 2026-11-30, has expired.
2. **PR 207 has a small keyboard defect.** At 390px in Pashto its 12px story counter covers the last chapter link.
   Mission 54 avoids this, but merging PR 207 brings it in.
3. **PR 207's Vercel previews show ERROR.** The cause was not investigated.
4. **PR 199 (Admin Studio)** has three observations in the impact document, including colour settings that currently
   change nothing on the public page.

## Commits and files

| | Commit | Tree |
| --- | --- | --- |
| Baseline | `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b` | `47b0d58a0ee13db09bf9f40975762b641567dc3f` |
| Final implementation | `b537ab9033bbecd7f04c6825cbb35b5167bb655c` | `91a932bbe77ae0622abe5e17b2d3d7e3642eafba` |

The commit that adds these reports follows the final implementation and changes only `docs/mission54/`.

Changed: `src/design-system.css`, `src/style.css`, `src/v0-integration.css`, `src/visual-fixes.css`,
`src/workspace-theme.css`, and one line in `.github/workflows/web-checks.yml` that runs the new check.

Added: `tests/mission54-design-system.test.js`, `verification/mission54-design-system-browser.mjs`, `docs/mission54/`.

## Impact

- **Public app:** styles only. No markup, wording, routing, assessment, eligibility, OCR, sign-in or privacy change, and
  no new dependency.
- **Admin Studio:** no change. Its selectors and validation still work on a trial merge.
- **Other branches:** merges cleanly with PR 207. PR 199 and PR 201 conflict in `package.json` with or without
  Mission 54.
- **`main` and production:** unchanged.

## Tests

Unit tests: 1,460 of 1,466 pass, 5 are skipped, and 1 fails on the baseline too. The new browser check passes 27 of 27,
against 9 of 27 before. The layout matrices cover 267 cases with no overflow or clipping, and no axe violations at the three widths scanned. Two browser
scripts fail here and fail identically on the baseline. Full results and unverified areas are in
`MISSION-54-VERIFICATION-RESULTS.md`.

## Remaining risks

- Unseen OverlayQA findings may include real defects.
- Firefox, Safari, physical phones, screen readers and live staging were not tested.
- If PR 207 lands first, rerun the Mission 54 check on the result.
