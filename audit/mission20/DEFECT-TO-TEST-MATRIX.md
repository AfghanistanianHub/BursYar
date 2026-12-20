# Mission 20 — Defect-to-evidence matrix

Audited `af4df23` against baseline `fbf4ab6`. "Probe" means `evidence/scripts/m20-probe.mjs` run on both builds; its numbers are in `evidence/raw/probe-*.json`, keyed by language and width.

## Mission 19 requirements (VIS-01 to VIS-10)

| ID | Before → after (independent) | Automated test that guards it | Independent evidence | Status |
|---|---|---|---|---|
| VIS-01 | First line FA «با» → «با آنچه دارید»; PS «له» → «له هغه څه پیل کړئ» (documents and closing, 9 widths) | `tests/mission19-visual.test.js` VIS-01 (source copy + regex) | probe `docHeadingLine1`, `closingHeadingLine1`; `before-after/home-docs-heading-{fa-390,fa-1440,ps-1440}.png` | Pass; native review pending |
| VIS-02 | Hero labels 11 → 12–12.5 px, `#475569` → `#334155`; example pill | none (visual) | `before-after/home-en-390.png`, `home-fa-1440.png`, `home-ps-768.png` | Pass; see M20-01 |
| VIS-03 | 390 px EN form Y 979 → 728, file Y 1,109 → 869; FA 1,005 → 737; PS 951 → 733; quick-alt pill at ~350 px | test VIS-03 (source order); `document-review-browser`, `document-production-gate-browser`, `workspace-visual` | probe `formY`, `fileY`, `quickAltY`, `quickAlt`, `quickAltBack`; `before-after/prepare-en-390.png`; `workspace/10b-documents-320-fa.png` | Pass |
| VIS-04 | Columns 2 → 1 below 640 px; country width 96 → 204 (320), 131 → 274 (390), 151 → 314 (430), 201 → 308 (768); truncation true → false | test VIS-04 (CSS regex); `research-browser` | probe `filterCols`, `countryW`, `countryTruncated`, `selectsTruncated`; `before-after/find-filters-fa-390.png`, `find-filters-ps-320.png` | Pass |
| VIS-05 | Banded card, amber cautions (RTL border correct), navy primary | none (visual); warnings covered by `research-browser` | `before-after/card-{en,fa}-390.png`, `card-ps-1440.png` | Pass; owner acceptance (M20-05) |
| VIS-06 | Paper surfaces for trust panel, aside, fieldsets | none (visual) | `before-after/check-fa-390.png` | Pass; owner acceptance (M20-05) |
| VIS-07 | Note hidden in `checking`/`blocked`; `data-state` added | test VIS-07 (behavioural, fake DOM); `tests/ai-consent-copy.test.js` | Code review of `src/ai-consent.js` lines 84–98 | Pass in code; not rendered (M20-02, M20-03) |
| VIS-08 | `#source-url` FA/PS `text-align` end → left; scrollLeft 0 after blur | test VIS-08 (CSS regex) | probe `urlAlign`; `evidence/scripts/m20-url.mjs` | Pass |
| VIS-09 | Menu panel edge gap 20/40 → 14/14 (320), 20/110 → 14/14 (390); dialog capped at 740 px | test VIS-09 (CSS regex); `account-dialog-focus` (en/fa/ps × 390/1440); `auth-browser` 102 checks | probe `nav`; `before-after/nav-fa-320.png` | Pass |
| VIS-10 | 200% text overflow 1440 EN 168 → 0; 1024 EN 492 → 0, FA 62 → 0, PS 87 → 0; header unchanged at 100% | test VIS-10 (CSS regex) | probe `zoom200` rows, `header`; `before-after/zoom200-en-1440.png` | Pass |

## Mission 20 findings

| ID | Sev. | Reproduction | Expected | Actual | Suggested test |
|---|---|---|---|---|---|
| M20-01 | P3 | `npm run build` at `af4df23`; open `/` at 390×844 (EN); measure `.site .v0-story-visual` height and compare with `fbf4ab6` | Mobile hero height unchanged except for the new label size | 431 → 500 px (EN 360–430), 469 → 542 (EN 320), 467 → 500 (FA); about 24 px of extra gap above the card (`before-after/home-en-390.png`) | Assert `.v0-story-visual` `min-height` resolves to `0px` at ≤760 px |
| M20-02 | P3 | In `tests/mission19-visual.test.js` style, mount `mountAiConsent` with a 503 response and read `section.children[0].textContent` | Neutral heading while AI reading is unavailable (owner's call) | "Optional AI reading with Amazon Bedrock" plus "Could not check AI reading…" | Assert the title text for the `blocked` state, once the owner decides the wording |
| M20-03 | P3 | Run the public browser suites on a local build (Firebase sign-in not configured) and read `.ai-consent[data-state]` | Compact `checking`/`blocked` bar visible in a real browser for a signed-in, unenrolled or erroring account | Only `hidden` is reached in these runs, and no suite asserts or captures the `checking`/`blocked` styling | Add a `workspace-visual` emulator scene with `/api/ai-consent` stubbed to 503 and to `notEnrolled` |
| M20-04 | P3 | List `screenshots/after/` in the Mission 19 ZIP and read `metrics.json` keys | Evidence at every claimed width (320–1920) | Screenshots at 320/390/768/1440 only; 1920 has no screenshots; zoom only at 1440 | None (report accuracy); this audit's probe covers 9 widths |
| M20-05 | P3 | Compare `before-after/card-en-390.png` and `check-fa-390.png` | Owner-approved Mission 16 surfaces | Card white → warm paper; trust panel blue tint → paper; example label → pill | Owner visual sign-off |
| M20-06 | P3 | Read `tests/mission19-visual.test.js` | Rendered assertions | 4 of 5 tests check source text or CSS with regex | Add rendered checks to `verification/public-route-matrix.mjs` |
