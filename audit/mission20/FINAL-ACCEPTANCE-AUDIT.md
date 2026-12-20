# Mission 20 — Independent acceptance audit of Mission 19

- **Date:** 2026-12-20 (UTC)
- **Repository:** `AfghanistanianHub/BursYar`
- **Audited commit:** `af4df23f35872c214fad03309ae91b9d1f840821` (tree `c1c4c2eb8fa2d32e82bb55f2f75f61f0b2bc450e`), recovered from `BursYar-Mission19-Final-Visual-Refinement.zip`
- **Baseline:** Mission 18 `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` (`work/mission18-release-ready-2026-12-20`, draft PR #187)
- **Auditor:** Claude (independent session). The Mission 19 implementation agent's reports were treated as claims, not evidence.

## Verdict: **CONDITIONAL GO** for integration of `af4df23` into the protected release candidate (`work/mission18-release-ready-2026-12-20`)

- **P0 (security or data integrity):** none found.
- **P1 (blocking usability, accessibility or functionality):** none found.
- **P2 (significant visual regression):** none found.
- **P3 (minor):** 6 findings (M20-01 to M20-06), none blocking.

Conditions are listed in [HUMAN-ACCEPTANCE.md](HUMAN-ACCEPTANCE.md). In short, the owner must visually accept the changes to the Mission 16 look (card and panel surfaces, hero badge and spacing). A fluent Afghan Dari and Pashto reader must approve the four moved line breaks and the new pill label. A real screen-reader smoke test is still outstanding. Integration is a fast-forward of the RC branch, because `af4df23` is a single commit whose parent is exactly `fbf4ab6`.

This verdict does not cover merging to `main`, deployment, or any open Mission 17/18 owner decision. Those still stand as Mission 18 recorded them.

## Phase A: recovery and integrity (all passed)

| Check | Result |
|---|---|
| Archive SHA-256 | `d5428e9c…ceaf0a`, which matches the expected value |
| ZIP integrity | 189 entries, 18.1 MB unpacked, `testzip` clean, no links or path escapes |
| Internal `SHA256SUMS.txt` | 188 of 188 files OK, and the file list matches the archive exactly |
| Git bundle | `git bundle verify` OK. It contains `refs/heads/work/mission19-final-visual-refinement` = `af4df23` and requires `fbf4ab6`, which is present on origin |
| Ancestry | One commit; its parent is `fbf4ab6` |
| Patch equivalence | Both `.patch` files applied to `fbf4ab6` give tree `c1c4c2eb…`, which is the `af4df23` tree. The plain patch is byte-identical to `git diff fbf4ab6 af4df23` |
| Delivered source files | All 12 files under `files/` are blob-identical to `af4df23`, and `reports/` equals `files/docs/mission19/` |
| Scope | 12 paths: `src/{ai-consent,approved-story-copy,documents,home-shell}.js`, `src/workspace-refinements.css`, `tests/mission19-visual.test.js` and 6 docs. Nothing under `engine/`, `api/`, `scripts/`, `data/`, Firebase or hosting config, `package*.json`, or any existing test changed |

Raw output: [evidence/raw/phase-a-recovery.txt](evidence/raw/phase-a-recovery.txt).

## Phase B: visual acceptance (summary)

The same offline harness ran against both builds (`fbf4ab6` and `af4df23`): built SPA, `/api` stubbed with 503, reduced motion. It covered 9 widths (320, 360, 390, 430, 768, 1024, 1280, 1440 and 1920 px) × EN/FA/PS × home, find (filters open), check and prepare. It also ran 200% root text at 1024 and 1440 px and opened the mobile navigation at 320 and 390 px. Results are in [evidence/raw/probe-fbf4ab6.json](evidence/raw/probe-fbf4ab6.json) and [probe-af4df23.json](evidence/raw/probe-af4df23.json). Side-by-side screenshots are in [evidence/screenshots/before-after/](evidence/screenshots/before-after/).

| ID | Claim | Independent result |
|---|---|---|
| VIS-01 | No orphaned «با»/«له»; spaces before `<br>` | **Verified.** The first rendered line went from «با» to «با آنچه دارید» (FA) and from «له» to «له هغه څه پیل کړئ» (PS) at all 9 widths, for both the documents and closing headings. `textContent` no longer glues words. The wording is unchanged; native approval is **pending**. |
| VIS-02 | Hero illustration legibility | **Verified with M20-01.** Labels are 12–12.5 px in `#334155`, and the "Example analysis" pill is clearly marked. The new rule also lifts the minimum hero height on phones (see M20-01). |
| VIS-03 | Document-first mobile | **Verified.** At 390 px EN the form moved from 979 to 728 px and the file input from 1,109 to 869 px. FA and PS show similar gains, and every width from 320 to 1920 px improved. The "Continue to profile" pill sits about 350 px down the page. Clicking it keeps the tools view, moves focus to `#profile-mount`, and Back returns to `#/prepare` in all 27 cases. The privacy note now sits directly before the consent checkbox, and the production gate still reads the limits note first. |
| VIS-04 | Filter truncation | **Verified.** Filters use one column below 640 px. `#research-country` grew from 96 to 204 px at 320 and from 131 to 274 px at 390, and from 201 to 308 px at 768 (two columns). The country label is no longer truncated at any width. |
| VIS-05 | Card hierarchy | **Verified, owner acceptance needed.** The card now has distinct bands, an amber caution panel (border on the correct side in RTL) and a navy primary action. All research warnings are still there. The card surface turned from white to warm paper (see M20-05). |
| VIS-06 | Workbench coherence | **Verified, owner acceptance needed.** The trust panel, aside and fieldset surfaces now use the paper palette (see M20-05). |
| VIS-07 | AI availability messaging | **Code verified; not rendered in any browser run** (M20-02, M20-03). |
| VIS-08 | LTR inputs in RTL | **Verified.** `#source-url` is `text-align:left` in FA/PS, and scroll starts at 0 after blur. The clipped "ttps://" seen while focused is normal caret scrolling and also happens in EN. |
| VIS-09 | Mobile nav and account dialog | **Verified.** The menu panel is 14 px from both edges at 320 and 390 px in all locales (before: 20/40 and 20/110). The dialog is capped at 740 px and scrolls. The focus suite passes. |
| VIS-10 | 200% text zoom | **Verified, and better than reported.** Overflow at 1440 px EN went from 168 to 0. At 1024 px it went from 492 (EN), 62 (FA) and 87 (PS) to 0. Mission 19 never measured 1024. The header box is unchanged at 100% at every width. |

No case at any width shows horizontal overflow, a page error, more than one visible `h1`, or wrong `dir`/`lang`. axe (WCAG 2.2 AA tags) reports 0 violations on find, check and prepare at all 27 locale/width cases, and on all four routes in the 18-case Mission 18 layout sweep.

## Phase C: security and functional regression (all passed)

- **`documents.js`:** the only changes are the order of DOM nodes and one new in-page link. Consent (`#document-consent`), the auth gate ("Sign in with an approved demo account…"), file `accept` and the upload flow are untouched. The privacy disclosure still renders and now sits at the consent decision point. Document review, library, preview and production-gate browser suites, plus the 32-scene emulator workspace, all pass.
- **`ai-consent.js`:** adds a `data-state` attribute and toggles `note.hidden`. The request path, token handling, region check, consent POST/DELETE and the server availability contract are unchanged. The provider disclosure is shown in `signIn`, `available` and `consented`, the states where a student can act or has already consented. It is hidden only while checking or blocked, when no consent can be given. No consent can be recorded without the disclosure on screen.
- **Eligibility engine, unknown semantics, evaluation clock and Phase C:** no file changed. Mission 17's independent regressions (21/21) and final regressions (7/7) pass on `af4df23`. The PR #184 probes and the auth probe give **byte-identical** output on `fbf4ab6` and `af4df23`.
- **Email verification, pilot access and student tasks:** auth emulator 40/40, auth browser 102/102 (24 axe scans), Firestore emulator 58/58 and plan-tasks/empty-plan browser suites all pass.
- **Tests:** no existing test was changed or removed. `npm test` gives 1,191 tests: 1,186 pass, 0 fail, 5 skipped (Mission 18 had 1,182, 0, 5, plus 4 new Mission 19 tests). The same 5 tests skip on both: Presidio ×2, Crawl4AI, Docling ×2, which are optional local tools that are not installed.

Full command list and exit codes: [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md).

## Findings

| ID | Severity | Finding |
|---|---|---|
| M20-01 | P3 | **A Mission 19 CSS rule overrides the mobile hero height.** The new unconditional `.site .v0-story-visual{min-height:500px}` (`workspace-refinements.css` §12) comes later in the file than the `@media (max-width:900px){min-height:360px}` and `@media (max-width:760px){min-height:0}` rules, with the same specificity. On phones the hero card box grows from 431 to 500 px (EN 360–430) and from 469 to 542 px (EN 320). The result is an extra 24–70 px of empty space above the readiness card. Fix: put the new `min-height` inside `@media (min-width:901px)`, or reset `min-height:0` in the existing ≤760 block of §12. |
| M20-02 | P3 | **VIS-07 is only partly as described.** In the `checking` and `blocked` states the `<h3>` still reads "Optional AI reading with Amazon Bedrock", because `consentCopyFor(null)` defaults to Bedrock. Only the five-line note is hidden. That is acceptable (it is labelled optional and the reason line is shown), but the reports say "only a compact status notice shows". The owner may want a neutral title while the feature is unavailable. |
| M20-03 | P3 (evidence gap) | **The VIS-07 compact states were never rendered in a browser.** The only proof is a unit test with a fake DOM. In the local builds used by Mission 19 and by this audit, Firebase sign-in is not configured, so the section is `hidden`, and no browser suite asserts or captures the compact styling. The authenticated `checking`, `blocked`, `signIn` and `available` states need one emulator or preview check before launch. |
| M20-04 | P3 (report accuracy) | **Mission 19 overstated its responsive coverage.** It reports a "verified matrix" of 320–1920 px, but the delivered screenshots cover only 320, 390, 768 (home hero only) and 1440. 360, 430 and 1024 appear only as find-filter numbers, 1920 only as home height, and 200% zoom was measured only at 1440. This audit filled the gap: 9 widths × 3 locales × 4 routes, plus zoom at 1024 and 1440, all clean. |
| M20-05 | P3 (identity) | **The Mission 16 look changed.** Scholarship cards turned from white to warm paper (`--surface`). The "How can I trust these results?" panel and the analysis aside turned from blue-tinted to paper. The example label became a pill, and the hero card has larger type and more spacing. These changes are intentional and consistent, but the owner must accept them against Mission 16. |
| M20-06 | P3 (tests) | **Most new tests lock source text rather than behaviour.** VIS-01, 03, 04, 08, 09 and 10 are regex or `indexOf` checks on source files, so they break on harmless refactors and do not prove rendering. The VIS-07 test is behavioural. Suggestion: add rendered assertions to `public-route-matrix.mjs` (single filter column at ≤639 px, `text-align:left` on `#source-url` in RTL, no 200% overflow at 1024 px). |

Also noted, with no change needed. On `#/find` with the filter drawer open at 768 px, the first card moved from 683 to 766 px (EN), 785 px (FA) and 779 px (PS) on an 844 px screen. Its title is still in the first screen, but only just. axe now marks the filter selects "incomplete" (from 1 to 4 nodes) because of the chevron background image. I measured them by hand: `#1A1A1A` on `#FFFEFB` is about 17:1, which passes.

Reproduction steps for each finding: [DEFECT-TO-TEST-MATRIX.md](DEFECT-TO-TEST-MATRIX.md).

## What this audit did not do

- No real assistive technology (VoiceOver, NVDA, JAWS or TalkBack) was used. All accessibility results come from axe-core and Playwright keyboard and DOM checks.
- No native Dari or Pashto review. Nothing here approves any string.
- No hosted preview, live Firebase, Google sign-in or production check. Firebase ran only as local emulators.
- No merge, deploy, hosting or security setting change, Firebase provider change or V4 policy change.
