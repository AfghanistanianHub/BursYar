# Mission 56: accessibility fixes and combined V4 verification

31 December 2026. Baseline `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b`.

## Verdicts

| | Verdict |
|---|---|
| **Design readiness** | **CONDITIONAL GO, 7.2 / 10** (was 7.0). The authorised defects are fixed. One new P1 in #207, BY-19, must be fixed before #207 merges |
| **Overall release readiness** | **NO-GO for now.** Blockers outside this mission are still open; see `RELEASE-BLOCKERS.md` |

Neither verdict authorises a merge or release.

## What was fixed

| | Before | After | Picture |
|---|---|---|---|
| **BY-01** Field borders | 1.50–1.66:1 | 3.40–3.77:1 at rest | `evidence/BY-01-field-borders-before-after.jpg` |
| **BY-03** Focus in forced colours | No outline | Solid 3px outline, not clipped | `evidence/BY-03-forced-colours-before-after.jpg` |
| **BY-09** Focused chapters | 7 of 36 cut off, up to 60px | 0 of 36 | `evidence/BY-09-chapters-before-after.jpg` |

The new colour, `#8A8274`, is a token called `--control-line`, used only for fields. The divider colour `#D8D0C8` is unchanged. "After" pictures show the combined candidate, so they also contain wording and layout from #207 and #208.

The baseline, #207 and #208 all have these three defects.

## What was found

- **BY-19, P1, in #207.** Links such as `#/find` can open near the footer on slow connections. A tested patch is ready.
- **BY-18, P2.** Two signed-in pages can scroll sideways in WebKit. Needs an iPhone check.
- **BY-17.** Focused cards in two other strips were mostly off screen. Fixed as part of BY-03.

Of the original 16 findings: 6 are fixed, 3 partly fixed and 7 open. None of the open ones is above P2.

## Score

Each score is a reviewer's judgement out of 10, on the combined candidate.

| Criterion | Audit | Now | Reason |
|---|---|---|---|
| Visual hierarchy | 7 | 8 | Blank warning bars gone |
| Contrast and accessibility | 7 | 8 | Field borders and focus fixed; headings, real high contrast and screen readers still open |
| The other ten | unchanged | unchanged | Improvements were too small to move a point |
| **Average** | **7.0** | **7.2** | BY-19 is a functional fault, so it sets a condition instead of lowering a design score |

## Changed files

| File | Change |
|---|---|
| `src/design-system.css` | Token, shared fields, account dialog, upload control, source address, forced-colours outline |
| `src/student-dashboard.css` | Dashboard fields and their forced-colours outline |
| `src/style.css`, `src/workspace-refinements.css` | Base input and scholarship search use the token |
| `src/visual-fixes.css` | Focused chapter outline and edge fade; stops the page moving while tabbing |
| `src/main.js` | Brings a keyboard-focused strip item fully into view, without animation |
| `verification/mission56-accessibility-browser.mjs` | New check: 54 cases, every chapter in all three languages |
| `.github/workflows/visual-ux-fixes.yml` | Runs the new check |
| `docs/mission56/` | This report, evidence and two patches for other pull requests |

The branch also carries the design audit in `docs/design-audit/`. No authentication, backend, assessment, OCR, translation or legal text was changed, and no dependency was added.

## Contents

- `ISSUE-REGISTER.md`: BY-01 to BY-19 and the backlog
- `DECISIONS.md`: five decisions, with pictures
- `INTEGRATION-REHEARSAL.md`: merge orders, #207 and #208 investigations
- `TEST-RESULTS.md`: every result, measurement and limit
- `CANONICAL-BRANCH.md`: branch comparison and proposed text
- `BY-16-DESIGN-SYSTEM-MISSION.md`, `RELEASE-BLOCKERS.md`
