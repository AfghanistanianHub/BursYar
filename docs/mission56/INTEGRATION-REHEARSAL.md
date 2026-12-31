# Integration rehearsal

All merges were done in throwaway local branches. No pull request was merged, changed or pushed to.

## Heads used, rechecked on 31 December 2026

| PR | Head | Its CI |
|---|---|---|
| [#207](https://github.com/AfghanistanianHub/BursYar/pull/207) | `bccdba6941de8b976274aa43357dd4a8cc7671db` | GitHub checks pass; Vercel fails |
| [#208](https://github.com/AfghanistanianHub/BursYar/pull/208) | `933f40a40e6571b78af5284088453d69f61eda9d` | `verify` fails at the dependency audit, which #209 fixes |
| [#209](https://github.com/AfghanistanianHub/BursYar/pull/209) | `13fc63a9ce827e6bf9e646da286da37c39a26b01` | All pass |

## Result

| Order | Conflicts | Final tree |
|---|---|---|
| A: #209 → #207 → #208 → Mission 56 | 0 | `29e468ab…` |
| B: #209 → #208 → #207 → Mission 56 | 0 | `29e468ab…` |
| B, with Mission 56 before #207 | 0 | `29e468ab…` |

Every order gives the **same files**, so the finished product cannot behave differently. The hash is for the code before these documents were added. What differs is the risk along the way.

## Recommended order: #209 → #208 → Mission 56 → #207

This changes the order in my own audit report, which put #207 second.

1. **#209 first, now.** It clears the dependency advisories. It also repairs a unit test with fixed dates that started failing on every branch without #209, including this one, #207 and #208.
2. **#208 next.** Small and visual. Apply its test patch.
3. **Mission 56.** I tested this stage on its own; see `TEST-RESULTS.md`.
4. **#207 last.** It is the largest change and has three open blockers: BY-19, the upload decision and its Vercel settings. Once merged, staging builds would probably stop on the same Vercel guard, so the settings must come first.

## What was checked on the combined candidate

| Area | Result |
|---|---|
| Packages | Lockfile merges cleanly; 0 advisories in production or development dependencies |
| CSS cascade | One clash found: `v0-integration.css` outranks the shared field rule for the source address. Handled in Mission 56. #207 and #208 fixes still apply |
| Mission 52B documents | All its suites pass |
| Mission 54 visual fixes | Its check passes |
| Mission 55 dependency and CI fixes | Preserved; unit suite and audits pass |
| Security and privacy | CSP, consent and storage suites pass. The API refuses a session without a supported provider and a verified email, which is stricter than the baseline |
| Authentication | Emulator, linking, feedback and browser suites pass. No real accounts used |

## #207: why the Vercel preview fails

The build stops itself on purpose. #207 adds a guard that found 8 problems in the preview's authentication settings, including missing `VITE_AUTH_ENVIRONMENT` and `VITE_AUTH_HANDLER_MODE`, and a preview pointing at the production Firebase project. The code is not at fault. The steps are in #207's `docs/mission48/OWNER-ACTIONS.md`. I changed nothing in Vercel or Firebase.

## #208: the intermittent test

Reproduced: the first of two plain runs failed. Both evidence panels reload when the signed-in identity arrives, so the notices briefly go from two to none and back. The test counted them in that gap. The patch waits until count and style are right in one reading. With the race forced, the old test failed 6 of 24 runs and the new one passed 72 of 72. Assertions are unchanged.
