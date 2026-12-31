# Mission 54 baseline

Verified 2026-12-31.

| Item | Commit | Tree | State |
| --- | --- | --- | --- |
| **Baseline: approved V4 candidate** | `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b` | `47b0d58a0ee13db09bf9f40975762b641567dc3f` | `work/mission34-public-beta-readiness`, PR 195 (open draft) |
| Production line `main` | `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` | `58858fbe…` | Untouched |
| Mission 52B | `bccdba6941de8b976274aa43357dd4a8cc7671db` | `e1f4da1410bdb5842d33dd73d96c78a5071c405c` | PR 207, draft, not merged |
| Admin Studio | `1e917436cedb3a2074a605f1a630eda640e90e1c` | `48f58b53…` | PR 199, draft, based on `main`, not in the candidate |
| Research Studio | `e619041178…` | | PR 201, draft |

## Why this commit

- `staging.borsiyeh.com` serves the Vercel deployment `dpl_2swcGmrbrkxjwDdL18ZuCi1PaZ94`, built from `316c0d2`.
- The owner merged PR 203 into this branch on 2026-12-27, which produced that commit. No later owner-approved commit was found.
- All 19 GitHub checks that finished on that commit passed. One Amplify preview check never reported a result.

Mission 52B is newer but unmerged, so it is not the baseline. Its work is reconciled instead: Mission 54 avoids
the rules 52B edits, and a trial merge of both was built and tested (see the final report).

## Isolation

- Work branch: `claude/gifted-johnson-em285u`, started at the baseline commit.
- Draft PR base: `work/mission34-public-beta-readiness`, so the diff holds Mission 54 only.
- No commit to `main`, no deployment action, and no change to another mission's branch.

## Environment

Node 24.24.0, Chromium (Playwright revision 1243), local production builds of each commit. Staging itself is behind
Vercel sign-in, so it was not tested directly; the local build is of the same commit.

## Checks on the untouched baseline

| Check | Result |
| --- | --- |
| Unit tests | 1,464 tests, 1,457 pass, 5 skipped, 2 fail (both explained in the final report) |
| Signed-out matrix, 162 cases | No overflow, clipping or script errors; 0 axe violations at 320, 768 and 1440 |
| Signed-in matrix, 105 cases, simulated auth | Same |
| Mission 54 browser check | 9 of 27 pass; the 18 that fail are the defects corrected here |

## Missing evidence

**The OverlayQA report was not available.** It is not in the repository, in any branch reviewed, or in the connected
Drive. The mission text gives category and severity totals (90 findings) and describes some findings. Only those, plus
findings reproduced independently, could be assessed.
