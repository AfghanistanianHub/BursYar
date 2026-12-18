# BursYar visual refinement: acceptance report (2026-12-18)

Branch: `work/rc-integration-2026-12-16` (PR #160, release candidate, not merged).
Tested and pushed: `79b9e19`. Other contributors pushed account and sign-in work to this branch during the session (up to `4b3ef22`); this work sits on top of it.
Nothing was merged into main. Nothing was deployed to production. No env vars, billing, caps or paid inference were touched.

## Commits

### Round 1 (baseline `9e25604`)

| Commit | What it fixes |
|---|---|
| `8c046d0` | Signed-in header: the account button sat 2 px past the screen at 320–390 px (right edge in English, left edge in Dari and Pashto). The harness now checks `<summary>` buttons and adds 320 px Dari and 390 px Pashto scenes. |
| `683bbeb` | Workspace status and provenance text (met / not met / unknown tags, evidence notes, plan notes, reader provenance, profile "declared / from document / issuer-verified" hints) raised from 11 px to 13 px in all three languages. Pashto already used 13 px. |
| `10d8a1c` | Off-scale corners (9, 11, 12 px) mapped to the radius tokens. Callout bars unified at 3 px (some were 4 px). The research notice bar uses the accent colour instead of near-black. |
| `b26c803` | Keeps the Hero ledger's 9 px icon corners exactly as approved. |

### Round 2 (baseline `4b3ef22`)

| Commit | What it fixes |
|---|---|
| `2e2da24` | Removes the retired "No document goes to Meta" and "never sent to Meta" sentences in English, Dari and Pashto. The rest of each message is unchanged. The translation review worksheet is updated to match. |
| `23903d4` | The document drop hint's round icon had collapsed into a thin bar before "Drag and drop a file here", because `.site label>span{display:block}` overrode it. The hint text moves from a fixed 12 px to the caption token. |
| `a0d6bcd` | The file picker now uses the page's language: "انتخاب فایل" / "فایل وټاکئ" instead of the browser's English "Choose File / No file chosen". A shared `src/file-control.js` lays the real native input (label, focus, required state, drop target and announced file list kept) transparently over a localized button and file name. Both uploads use it. The new fa/ps strings are registered in `docs/TRANSLATION-REVIEW.json`. |
| `ed9e10a` | In "A closer look at requirements", only the *met* tick and pill were caught by the generic status-pill rule. The tick became a dotted circle with the tick spilling out, and "Supported" no longer matched "Missing" and "Unclear". The rule now leaves the illustration's own icons and pills alone, at unchanged specificity. The card's duplicated "ILLUSTRATIVE EXAMPLE" badge is removed. |
| `79b9e19` | Public functional text moves from 11 px to the caption size: requirement status chips, trust explainer pills and verdicts, footer headings and footer line. Editorial ornaments (mono "01" numerals, eyebrows) and the Hero keep the micro size. |

### Round 3 (baseline `a92cc03`)

| Commit | What it fixes |
|---|---|
| `aa198ed` | Closes the coverage gap: the account menu open in Dari at 320 px, the Dari home at 390 px with reduced motion, and the Pashto verification outage at 390 px with reduced motion. All three get the existing overflow and axe checks. The RTL account menu opens fully on screen. |
| `03aa5db` | The Pashto verification page showed upload dates in English ("Dec 18, 2026, 7:16 AM"), because Chromium has no Pashto date patterns. It now uses the shared date helper the rest of the account area uses (for example "۲۷ لیندۍ ۱۴۰۵، ۰۷:۱۸"), and the picker's list number uses the same digits. The Pashto scene asserts the outage message and that no Latin letters or digits appear in the dates. |

| `562c763` | The AI consent panel had the same fault: "Dec 18, 2026" and "Afghanistan" in English on the Pashto page. The date now uses the shared helper. Country names use a new `localizedRegionName`: if the browser answers a Pashto lookup in Latin letters, it uses the browser's own Dari name in the same script (Pashto then reads "کانادا", where a Pashto translator would write "کاناډا"). No unreviewed Pashto names were invented. |

At `562c763`: `npm test` 1090 pass, 0 fail, 5 skipped. `npm run build` OK. `npm run test:workspace` PASS, 32 scenes. Public matrix PASS 72.

At `03aa5db`: `npm test` 1089 pass, 0 fail, 5 skipped. `npm run build` OK. `npm run test:workspace` PASS, 32 scenes. The 503 console lines are the harness's intended verification outage (no issuer exists locally).

## Verification at `79b9e19`

| Command | Baseline | `79b9e19` |
|---|---|---|
| `npm run test:workspace` (real emulator sign-in, axe, overflow) | FAIL at `9e25604`: `horizontal overflow at 02b-documents-390-en: 392 > 390` | PASS, 29 scenes |
| `node verification/public-route-matrix.mjs` (4 routes × 3 languages × 6 widths, axe WCAG 2.2 AA, keyboard, targets, reflow, reduced motion, dialog focus) | PASS 72 | PASS 72 |
| Signed-in matrix: 6 routes × 6 widths × en/fa/ps = 108 shots (round 1) | 36 of 36 narrow shots overflow | 0 overflow, 0 axe violations |
| Text under 12 px in the signed-in workspace | 95 nodes | 0 |
| Full-page public screenshots: home, find, check, prepare × en/fa/ps × 390/1440, plus homepage with motion at 1440 | not taken before | no horizontal scroll. Remaining sub-12 px text is only the Hero art and editorial ornaments |
| `npm test` | – | 1086 pass, 0 fail, 5 skipped |
| `npm run build` | – | OK |

**Hero:** the 18 homepage first-screen shots (3 languages × 6 widths) at `79b9e19` are pixel-identical to a fresh run of `4b3ef22`. The evidence-chapter shots shift 1–2 px vertically, because the card above lost its duplicate badge; the chapter's content is unchanged.

Local runs used the pre-installed Chromium (build 1243) through a launch preload, because the project's Playwright version expects build 1255. Apart from the stricter overflow check, the harnesses are unchanged.

## Preview

Vercel builds a preview for every push to this branch. `b26c803` was READY as `bursyar-i525qma97-afghan-hub-s-projects.vercel.app`. This session cannot open `*.vercel.app` in a browser, so the screenshots come from local builds of the same commits.

## Screenshots in this folder

- `header-home-{390-en,390-fa,320-ps}.png`: header before and after.
- `workspace-*.png`: signed-in routes at 390 px, before and after.
- `captions-assessments-390-en.png`: status tags at 11 px before, 13 px after.
- `file-picker-fa-ps-en.png`: localized picker and restored drop icon in Dari (320), Pashto (390) and English (390).
- `requirements-illustration-390-en.png`: the illustration's statuses before and after.
- `10b-documents-320-fa.png`, `11b-documents-390-ps.png`: new RTL narrow scenes.
- `public-find-*.png`: research notice callout.
- `10c-account-menu-320-fa.png`, `10d-home-390-fa-reduced.png`, `11c-verifications-390-ps-reduced.png`: round 3 scenes (the last one after the date fix).

## Still open

1. **PR #168: not merged, because it is superseded.** Two of its five commits (`cd1aa6e` AI consent, `7dfc52c` chapter anchors) are already in this branch. For the other three, 207 of 216 added lines are already here. The remaining 9 were deliberately changed later: the chapter scroll offset, the privacy-section count (3 to 4 in `4b3ef22`), the research notice and example badge (today), and the matrix's scroll reset. Merging would undo those through its four conflicts. Its only unique file is a CI workflow that triggers solely on the #168 branch. It was closed as superseded by #160, with an explanatory comment. Its branch is kept, so it can be reopened.
2. **Mobile tab bar.** It is kept as a 3 × 2 grid. One row of six would squeeze the labels at 320 px.
3. **Selects.** The public tools keep native select arrows (a documented decision), while the dashboard uses a custom chevron.
4. **Translations.** The two new fa/ps picker strings await fluent review, like the other pending strings. In the consent panel, Pashto country names fall back to Dari spellings until a translator supplies Pashto names for the configured regions.
5. **Coverage.** No assistive-technology test was run. The account menu, the verification outage and reduced motion are now also covered in Dari and Pashto at phone widths (round 3).
