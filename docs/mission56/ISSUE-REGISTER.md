# Mission 56: BY-01 to BY-19 on the combined candidate

The combined candidate is the baseline `316c0d26` plus #209, #208, #207 and the Mission 56 fixes. It exists only as a local rehearsal and was not pushed. Every row was retested on it in English, Dari and Pashto unless noted.

| ID | Finding | Status | Measured now | What is left |
|---|---|---|---|---|
| BY-01 | Faint field borders | **Verified fixed** | At least 3.40:1 on every field measured (was 1.50–1.66:1) | None |
| BY-02 | Blank amber bar on scholarship cards | **Verified fixed** (#207) | 0 empty bars on 13 cards | Lands with #207 |
| BY-03 | Focus invisible in forced colours | **Verified fixed** | Solid 3px outline in Chromium emulation and in Firefox's own forced-colours mode | Real Windows High Contrast not tested |
| BY-04 | Hero counter order in Dari and Pashto | **Verified fixed** (#207) | Reads right to left: ۱ از ۴, ۱ له ۴ | Lands with #207 |
| BY-05 | Oversized upload label | **Partially fixed** (#207) | 15px beside 13px labels, 17px beside 15px in Pashto (was 21px beside 13px) | Recommend accepting the 2px as deliberate emphasis; the old override is still in the code |
| BY-06 | OCR review panel without padding | **Verified fixed** (#207) | 14px padding, editor 15px from the edge | Lands with #207 |
| BY-07 | OCR bullet on the panel edge, right to left | **Still open** | 0px reserved for the bullet in Dari and Pashto, 20px in English | One line of CSS |
| BY-08 | Western digits in Dari and Pashto | **Still open** | "۹ جایگاه سند از 10 …", "له 10 څخه ۹ …". No other visible case on the documents page | Localise one number |
| BY-09 | Focused chapter link cut off | **Verified fixed** | 0 of 36 cut (was 7 of 36, by up to 60px) in Chromium; 0 of 36 in Firefox and in WebKit | None |
| BY-10 | Dashboard bar in landscape | **Still open** | 107px of 375px (29%) at 667×375. At 844×390 it is a side bar, so not affected | One media query, already trialled in the audit |
| BY-11 | Skipped heading level | **Still open** | Scholarships page goes h1 to h3. No skip on any other page measured | Small HTML change |
| BY-12 | Overflow at 200% text | **Still open** | 3px, English homepage only. Four other public pages: 0 | Small CSS change |
| BY-13 | Controls under 44px | **Partially fixed** (#207) | Dashboard logo 35px, header logo 34px in Dari and Pashto, some links 28–33px, one 107×21px link | Backlog |
| BY-14 | Text under 12px | **Partially fixed** (#207, #208) | No 11px text in the signed-in pages. Left: walk-through numbers and desktop section labels at 11px; the helper line under "Keep me signed in" at 10.8px in one place; and the story counter at **8px on phones**, found on staging on 31 December and missed by the audit (`src/v0-integration.css`, the phone rule for `.v0-story-count`) | Backlog, counter first |
| BY-15 | Disclosure rows misaligned | **Still open** | 15px apart in all languages | One line of CSS |
| BY-16 | Stylesheet architecture | **Still open**, moved out by your instruction | See `BY-16-DESIGN-SYSTEM-MISSION.md` | Separate mission |
| BY-17 | *New.* Focused cards in two other sideways strips were mostly off screen on phones | **Verified fixed** here, because BY-03 asks that outlines are not clipped | 0 clipped | None |
| BY-18 | *New.* Page can scroll sideways in WebKit at 390px on two signed-in pages | **Needs further verification** | Documents 21–117px, Assessments 17px in English. 0 in Chromium and Firefox | Check on a real iPhone first |
| BY-19 | *New, P1.* Direct links open far down the page when the stylesheet arrives late | **Still open, introduced by #207** | `#/find` 7,855px down, `#/prepare` 3,640px, `#/check` 1,452px | Tested patch ready |

No finding was superseded or closed as an intentional design decision. BY-05 could become one if you accept the recommendation.

## BY-19 in detail

#207 loads the main stylesheet without blocking, behind a splash screen. If the script runs first, it scrolls to the tool while the unstyled homepage is still above it. When the styles hide the homepage, the visitor is left near the footer.

- **Who it affects:** anyone opening a link such as `#/find` directly, most likely on a slow connection.
- **Proof:** delaying only the stylesheet reproduces it on every tool route in #207 and in the combined candidate. The baseline and #208 never do it. It also happened in 2 of 8 loads with no added delay on this busy machine.
- **Why #207's own checks pass:** they only fail when the timing is unlucky. That is what the failing `public-route-matrix` run was.
- **Patch:** `patches/pr-207-late-stylesheet-position.patch` repositions once styles apply and adds an 18-case check. That check passed 9 of 18 before the patch and 18 of 18, three times, after. It is **not** in this pull request, because it belongs to #207.

Evidence: `evidence/BY-19-late-stylesheet.jpg`.

## BY-18 in detail

WebKit counts the hidden end of a long dropdown option as page width. The saved-document dropdown is the cause on Documents; #207 made its option text longer. Assessments has the same 17px on the baseline. The borders added here are not involved. This is WebKitGTK on Linux, so Safari may differ.

## Backlog, in suggested order

| Order | Item | Size | Why this order |
|---|---|---|---|
| 1 | BY-19 patch into #207 | Small | Blocks #207 |
| 2 | BY-08 digits | Extra small | Visible unfinished localisation |
| 3 | BY-07 bullet | Extra small | Marks the lines students must double-check |
| 4 | BY-10 landscape bar | Extra small | Gives back 50px on small phones |
| 5 | BY-11 headings | Small | Screen-reader navigation |
| 6 | BY-18 dropdown width | Extra small | After an iPhone check |
| 7 | BY-13 and BY-14 leftovers | Small | Product targets, not WCAG failures |
| 8 | BY-15, BY-12 | Extra small | Polish |
| 9 | BY-16 | Large | Separate mission |
