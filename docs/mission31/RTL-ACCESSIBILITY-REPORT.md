# Mission 31 — RTL, LTR and Accessibility Report

Three languages, two writing directions, one layout. English is LTR and left-aligned; Persian/Dari and Pashto are RTL and right-aligned. This report records what the code now guarantees, what the automated matrix checks, and what remains unverifiable without a human at a screen reader.

Status of every localized string referenced here: **PENDING_HUMAN_REVIEW**.

## 1. Direction is a document-level contract

`src/main.js` sets `document.documentElement.lang` and `dir` on every render, from the selected language, before any localized copy is painted:

```js
const rtl = state.language !== 'en';
document.documentElement.lang = state.language;
document.documentElement.dir = rtl ? 'rtl' : 'ltr';
```

`index.html` ships `lang="en"` with no `dir`, so the first paint is LTR English and the first scripted render corrects it. The repository's width matrix asserts both attributes on every case (`html[lang]`, `html[dir]`), so a language that fails to flip is a test failure, not a visual surprise.

## 2. Surface audit

| Surface | Direction and alignment | Mechanism | Status |
| --- | --- | --- | --- |
| Header, navigation, mobile drawer | RTL flow, brand at inline-start | Logical properties; `.language select` chevron moves to `left` in RTL with `padding-inline` | Verified by widths matrix and public-route suite |
| Homepage hero and story scenes | RTL copy column, mirrored visual | `html[dir=rtl] .by-story-route{transform:scaleX(-1)}`, `direction:rtl` inside the hero card | Preserved; no change in this mission |
| Dashboard shell and sidebar | Sidebar at the right edge in RTL | `#student-dashboard` grid with logical insets | Preserved |
| Restricted-dashboard notices (M27-06) | Heading and body RTL, list at inline-start | `.dashboard-access*` uses logical padding | Preserved; copy registered in this mission |
| Erasure confirmation (M27-02) | RTL heading, body with `dir="auto"`, two choices with a 16px gap in RTL | `.dashboard-saved-reconcile` grid, `justify-items:start`, `flex: 1 1 240px` options | Extended to Pashto in this mission (§3) |
| Account dialog | Title inline-start, close button inline-end, email and password inputs forced LTR | `dir="ltr"` on the inputs; `aria-label` on the password toggle | Preserved; Pashto toggle label corrected (§4) |
| Document upload, page selection, OCR progress | Form RTL, page and URL inputs LTR | `html[dir=rtl] :is(input[type=url],input[type=email],input[type=password])` LTR + isolated; page spec input asserted LTR at all widths | Verified by widths matrix |
| Document reader and claims | Reader RTL, quoted source text `dir="auto"` | `.document-source{dir:auto}`, `blockquote.dir='auto'` | Preserved |
| Research filters and scholarship cards | RTL filters, English titles isolated | `bdi`/`dir="ltr"` around source titles and providers | Preserved |
| Eligibility badges and assessment results | Badge text RTL, letter-spacing zero | `[dir=rtl]` letter-spacing and text-transform reset | Preserved |
| Saved scholarships and action plans | RTL lists, LTR deadlines and URLs | `dir="ltr"` on `<time>` and URL fields, `dir="auto"` on notes and task titles | Preserved |
| Error messages, consent, confirmations | `dir="auto"` on the outcome body | `element('p',{dir:'auto', …})` in the account panel | Preserved |
| Footer | RTL columns, `dir="auto"` on base spans | Logical columns + bidi isolation | Preserved |

## 3. The erasure confirmation, in all three languages

This is the highest-risk screen in the product: it asks a student to keep or discard local records after a server erasure, and the date in the sentence is the evidence for the choice.

Before this mission the browser gate covered it in English and Persian only, and the Pashto prompt built its date with `Intl.DateTimeFormat('ps')` — which Chromium answers in English, because it ships no Pashto date pattern. A Pashto student therefore read a Pashto paragraph with an English date (`Dec 22, 2026`) where the erasure timestamp should be.

Two changes:

1. `src/student-dashboard.js` builds the date with the shared `formatLocalizedDate`, which composes Pashto dates from Persian-calendar parts and Afghan Pashto month names with Eastern Arabic-Indic digits.
2. `verification/mission27-hosted-functional-browser.mjs` gained a Pashto block mirroring the Persian one: `dir=rtl` and `lang=ps`, the localized title and both button labels, the RTL choice gap, the date-not-English assertion, no server write before the choice, explicit discard clearing only local records, and zero page errors. The job writes `docs/mission27/evidence/screenshots/02d-erasure-confirmation-ps.png` inside its own workspace, so the picture is evidence of that run rather than a file committed to the branch; no local capture was possible in this workspace.

The English, Persian and Pashto prompts now come from the same code path, with the same watermark binding. Nothing about the choice semantics changed.

## 4. LTR isolation inside RTL prose

| Value | Treatment | Where |
| --- | --- | --- |
| Email addresses and passwords | `dir="ltr"`, `autocapitalize=off`, `spellcheck=false`, `aria-describedby` to the error | Account panel inputs |
| URLs | `dir="ltr"` and LTR-forced inputs; hostname rendered in a `dir="ltr"` paragraph | Source preview, plan deadline, research source |
| Dates | localized text, wrapped in `<time>` inside the plan and activity lists | Dashboard |
| Numbers and counts | one formatter per language (`src/localized-number.js`); Pashto digits are shaped in code because Chromium ignores the numbering-system extension | Documents, dashboard, research, analysis, verifications |
| File names and extensions | shown in the file control and reader, `dir="auto"` on the enclosing text | Documents |
| Numeric ranges (`1-10, 12`) | kept in a LTR-forced input with an example in the current language's digits | Page selection |
| SHA-256 digests | `<bdi dir="ltr">` / monospace block | Analyzer inventory, source preview |
| Latin programme names inside RTL sentences | rendered as text; bidi keeps the run intact, but not marked `lang="en"` | `vantage_one` ("UBC Vantage One") — flagged, not changed |

The last row is an honest gap: the phrase is legible and does not reverse, but a screen reader in Pashto will read the Latin words with Pashto phonetics. Marking them would mean emitting markup inside a string that is currently rendered with `textContent`, which would change the dictionary architecture; it is recorded as a reviewer item rather than forced.

## 5. Typography and Pashto-specific rendering

- Font stacks are unchanged: Vazirmatn for Persian, Noto Naskh Arabic for Pashto, Newsreader/Inter for Latin.
- `html[lang=ps]` keeps `letter-spacing: 0` and no `text-transform`, so the connected forms of `ښ ځ څ ڼ ډ ټ ګ ې ۍ` are never broken apart.
- Pashto dates are composed rather than taken from the browser, because `ps-AF` has no date pattern; the composition keeps the day, month name and year in that order and appends the local time after a Pashto comma.
- Pashto counts now use the same digits as Pashto dates. This is a rendering change, not a copy change: the strings still contain `{page}` and `{total}`. The digits are produced by mapping, not by an ICU extension, after the workspace suite showed Chromium keeping a Latin `1` in the Pashto verification list beside a Pashto date.

## 6. Keyboard, focus and accessible names

| Control | Guarantee | Evidence |
| --- | --- | --- |
| Skip link | Focuses the workbench or page top, not a hidden node | `src/main.js` route focus; public-route matrix |
| Account dialog | Focus enters the dialog, Escape restores the previous focus, the title is the accessible name | Existing auth-browser suite (24 axe scans), unchanged |
| Show-password toggle | `aria-pressed` flips with the label; Pashto label corrected in this mission | `tests/mission31-localization.test.js` |
| Erasure confirmation | `aria-labelledby` to its heading, `aria-live="polite"`, buttons disabled while the chosen request runs, focus preserved across re-render | Mission 27 gate, extended to Pashto here; 320 px suite |
| Hero sample-transcript image | `role="img"` with an `aria-label` from `homeCopy[language].instrument.paperAria` (دانشگاه in FA, پوهنتون in PS) instead of hardcoded English | `tests/mission31-localization.test.js` (M31-P12) |
| Saved list | Sync and Clear are hidden while a choice is pending, so keyboard order cannot reach a control that would write | Mission 27 gate |
| Document form | Stage list has `aria-current="step"`, the page-count input is labelled, the status region is `role="status"` | Widths matrix, document review suite |
| Charts and decorative glyphs | `aria-hidden` on decorative numbers and illustration | Spot-checked in source |

Accessible-name work in this mission was limited to the three corrected Pashto imperatives. No label was renamed, and no `aria-*` contract changed.

## 7. Widths

The repository's matrix already runs `320, 360, 390, 430, 768, 1024, 1280, 1440, 1920` px in `en`, `fa` and `ps` against the real local API, asserting zero horizontal overflow on the home page, the document form and the reader, LTR page input, RTL containers, and zero axe violations (`verification/mission24-widths-browser.mjs`). This mission did not add a second matrix; it kept the existing one green and added the Pashto erasure prompt to the browser gate, which runs at 1280 px.

The Mission 31 erasure suite (`verification/mission31-erasure-320-browser.mjs`, run as `npm run test:mission31-browser` in the browser job) now exercises the keep/discard confirmation at **320 px** in English, Persian and Pashto: zero horizontal overflow, the prompt inside the viewport, two real enabled buttons whose accessible names equal the localized keep/discard labels, a visible focus ring, Tab order from the heading reaching keep then discard, the erasure date in the page's own digits (and no Latin month or digits in `fa`/`ps`), `dir` on the prompt matching the page, and no server write before the choice.

Two consequences to state plainly:

- The 320 px erasure checks are automated browser assertions. The prompt is a single-column grid with `flex: 1 1 240px` options and 44px targets; a human still has to listen to it with a screen reader, which is not claimed.
- Manual screen-reader testing (VoiceOver/TalkBack with a fluent Pashto or Dari reader) was **not** performed. Automated axe scans are recorded where they exist; they do not substitute for it.

## 8. What a human still has to check

1. Read the erasure confirmation aloud in Persian and Pashto at 320 px and 1440 px, with a screen reader, and confirm the date and both choices are announced in the right order.
2. Confirm the Pashto month names in `formatLocalizedDate` (وری، غویی، …) are the ones the audience expects for a server timestamp.
3. Confirm that `UBC Vantage One` and other Latin programme names should stay unmarked inside RTL sentences.
4. Confirm the RTL gap and alignment of the reconcile panel visually; the automated check only asserts a gap of at least 6px.
