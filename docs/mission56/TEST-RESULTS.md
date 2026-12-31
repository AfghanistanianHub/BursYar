# Test results

## Limits to know first

- Tests ran on Linux with Node 24. The project pins a newer Playwright browser than the one installed here, so local browser runs used the installed Chromium. GitHub's CI uses the pinned one.
- Accounts, documents and API data were synthetic. No real student data was used.
- Staging was not opened, because its protection stays on.

| Not completed | Why |
|---|---|
| Real Windows High Contrast | No Windows machine. Tested with Chromium's emulation and Firefox's own forced-colours mode |
| Real Safari, iPhone and Android | No devices. WebKitGTK stands in for Safari's engine |
| Screen readers | Not available here |
| Native review of Dari and Pashto | Needs a person |
| Real sign-in and email delivery | Not authorised and not attempted |
| Forced colours in WebKit | The engine offers no way to switch it on here |
| Automated accessibility scans in Firefox and WebKit | Run in Chromium only |

## Suites

| Candidate | Suites | Passed | Failed |
|---|---|---|---|
| Combined (#209, #208, #207, Mission 56) | 73 | 68 | 5 |
| Stage before #207 (#209, #208, Mission 56) | 12 | 12 | 0 |
| Mission 56 branch alone | 17 | 15 | 2 |

**Unit tests:** combined 1,574 run, 1,569 passed, 0 failed, 5 skipped. Stage: 1,466 run, 1,461 passed, 0 failed, 5 skipped.

**Dependency audits, combined:** 0 vulnerabilities in production and in development dependencies.

### The five failures on the combined candidate

| Suite | Failure | Also fails without Mission 56? |
|---|---|---|
| `public-route-matrix` | Page opens scrolled far down | Yes, on unmodified #207. It is BY-19. It passed twice in a row on #207 with the patch |
| `document-ocr-integration` | Pashto sample read poorly | Yes, on the baseline |
| `test:mission42-tables` | A credit value missing from a sample table | Yes, on the baseline |
| `test:journey` | Two checks on how a corrected grade is labelled | Yes, on the baseline. Not part of CI |
| `test:plan-tasks` | One label comparison | Yes, on the baseline. Not part of CI |

The two OCR failures may come from fonts or OCR data on this machine. I did not prove that.

### The two failures on the branch alone

- `npm test`: 1 of 1,464. A test with fixed dates expired on 30 December. The baseline, #207 and #208 fail the same way. #209 fixes it, so I did not copy the fix.
- `release:check`: it refused to run with uncommitted files. It passed on the combined candidate, and on this branch once committed.

**This pull request's CI will therefore show failures in the unit tests and dependency audit until #209 is merged.**

### Suites that passed on the combined candidate

Build; unit tests; evaluation and evaluation kit; both audits; release, research, localisation and authentication-environment checks; Firebase and Auth emulators; authentication for Missions 22, 33, 50 and 52B, linking, feedback and browser; Mission 52B documents, recovery, dashboard, matrix, responsive, stability and low bandwidth; Mission 34 storage, capacity and public beta; document library, review, preview and local PDF; Missions 24, 25, 27, 31, 38 to 42, 48, 50 and 54; workspace, AI consent, dashboard, signed-out, research, typography, animation, responsive and visual checks; and the main browser suite (15 of 15).

## Repeat of the design audit matrix

Combined candidate, three languages.

| Engine | Page loads | Sideways overflow | Script errors | Automated accessibility violations |
|---|---|---|---|---|
| Chromium, public, 12 widths | 216 | 0 | 0 | 0 in 72 scans |
| Chromium, signed in, 12 widths | 216 | 0 | 0 | 0 in 72 scans |
| Chromium, landscape | 36 | 0 | 0 | Not scanned |
| Firefox 162, public, 500, 768 and 1440px | 54 | 0 | Not recorded | Not scanned |
| Firefox 162, **signed in**, 390 and 1440px | 36 | 0 | Not recorded | Not scanned |
| WebKitGTK 2.52, public, 320 and 390px | 36 | 0 | Not recorded | Not scanned |
| WebKitGTK 2.52, **signed in**, 390 and 1440px | 36 | 4 (BY-18) | Not recorded | Not scanned |

630 page loads. The signed-in Chromium pass was run again after I found my synthetic session lacked the verified email that #207 now requires; only the corrected run is counted. One WebKit page timed out in its final run and had passed in the run before.

**Also checked in each language:** 29 interface states, including errors, loading, offline, empty results, password reset and OCR review: no overflow or accessibility violations. Keyboard focus never left the account dialog. With reduced motion on, no animation ran. Text at 200%: BY-12 only.

**Mission 56 check:** 54 of 54 on the branch, the stage and the combined candidate. Before the fixes, #207 and #208 each passed 6 of 54.

## Field border contrast

Lower of the two sides of each border, before → after. WCAG asks for 3:1. English is shown; all three languages share the colours, and the 54-case check covers them.

| Field | Width | Normal | Hover | Focus | Invalid |
|---|---|---|---|---|---|
| Account email | 390 | 1.66 → 3.77 | 1.66 → 3.77 | 1.66 → 3.77 | 7.14 → 7.14 |
| Account email | 1440 | 1.66 → 3.77 | 1.66 → 3.77 | 1.66 → 3.77 | 7.14 → 7.14 |
| Account password | 390 | 1.66 → 3.77 | 1.66 → 3.77 | 1.66 → 3.77 | 7.14 → 7.14 |
| Account password | 1440 | 1.66 → 3.77 | 1.66 → 3.77 | 1.66 → 3.77 | 7.14 → 7.14 |
| Dashboard account name | 390 | 1.66 → 3.77 | 5.25 → 5.25 | 13.26 → 13.26 | 1.66 → 3.77 |
| Dashboard account name | 1440 | 1.66 → 3.77 | 5.25 → 5.25 | 13.26 → 13.26 | 1.66 → 3.77 |
| OCR language (select) | 390 | 1.66 → 3.77 | 5.25 → 5.25 | 13.38 → 13.38 | 1.66 → 3.77 |
| OCR language (select) | 1440 | 1.66 → 3.77 | 5.25 → 5.25 | 13.38 → 13.38 | 1.66 → 3.77 |
| Pasted text (textarea) | 390 | 1.65 → 3.74 | 5.21 → 5.21 | 13.16 → 13.16 | 1.65 → 3.74 |
| Pasted text (textarea) | 1440 | 1.65 → 3.74 | 5.21 → 5.21 | 13.16 → 13.16 | 1.65 → 3.74 |
| Profile field | 390 | 1.66 → 3.77 | 5.25 → 5.25 | 13.26 → 13.26 | 1.66 → 3.77 |
| Profile field | 1440 | 1.66 → 3.77 | 5.25 → 5.25 | 13.26 → 13.26 | 1.66 → 3.77 |
| Scholarship filter (select) | 390 | 1.66 → 3.77 | 5.25 → 5.25 | 13.26 → 13.26 | 7.14 → 7.14 |
| Scholarship search | 390 | 1.65 → 3.74 | 1.65 → 3.74 | 1.65 → 3.74 | 1.65 → 3.74 |
| Scholarship search | 1440 | 1.65 → 3.74 | 1.65 → 3.74 | 1.65 → 3.74 | 1.65 → 3.74 |
| Source address | 390 | 1.50 → 3.40 | 1.50 → 3.40 | 5.34 → 5.34 | 1.50 → 3.40 |
| Source address | 1440 | 1.50 → 3.40 | 1.50 → 3.40 | 5.34 → 5.34 | 1.50 → 3.40 |
| Upload control | 390 | 1.66 → 3.77 | 1.66 → 3.77 | 1.66 → 3.77 | 1.66 → 3.77 |
| Upload control | 1440 | 1.66 → 3.77 | 1.66 → 3.77 | 1.66 → 3.77 | 1.66 → 3.77 |


Focus also adds a glow or outline, which is not in these numbers. The scholarship filter was measured at 390px only. The text box on "Check a source" was not measured, because it appears only after a source is read.

## Focused chapters

Pixels cut off when each chapter link receives keyboard focus, before → after, in Chromium.

| Language | Width | Ch. 1 | Ch. 2 | Ch. 3 | Ch. 4 | Ch. 5 | Ch. 6 |
|---|---|---|---|---|---|---|---|
| EN | 320 | 0 → 0 | 0 → 0 | 17 → 0 | 0 → 0 | 30 → 0 | 0 → 0 |
| EN | 390 | 0 → 0 | 0 → 0 | 0 → 0 | 50 → 0 | 0 → 0 | 0 → 0 |
| FA | 320 | 0 → 0 | 0 → 0 | 0 → 0 | 25 → 0 | 0 → 0 | 0 → 0 |
| FA | 390 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 1 → 0 | 0 → 0 |
| PS | 320 | 0 → 0 | 0 → 0 | 0 → 0 | 44 → 0 | 0 → 0 | 15 → 0 |
| PS | 390 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 60 → 0 | 0 → 0 |

Firefox and WebKit: 0 cut off in all 36 cases each, after the fix.

Raw measurements are in `evidence/data/`.
