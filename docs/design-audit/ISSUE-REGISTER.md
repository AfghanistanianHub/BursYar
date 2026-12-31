# Issue register

Candidate: `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b` on `work/mission34-public-beta-readiness`. Line numbers refer to that commit.

**Totals: P0 0 · P1 3 · P2 13.** Machine-readable copies: `findings.json`, `findings.csv`.

“Proposal tested” means the CSS or script was injected into the running page. Nothing in the application was changed. Effort: XS under 1 hour, S under half a day, L several days, for a developer.

| ID | Severity | Finding | Effort | Open PR status |
|---|---|---|---|---|
| [BY-01](#by-01) | P1 | Form field borders are too faint | S | Not addressed |
| [BY-02](#by-02) | P1 | Blank amber warning bar on most scholarship cards | XS | FIXED in #207 (markup and mission52b-public.css) |
| [BY-03](#by-03) | P1 | Focused fields are nearly indistinguishable in forced-colours mode | XS | Not addressed |
| [BY-04](#by-04) | P2 | Hero counter reads in scrambled order in Dari and Pashto | XS | FIXED in #207 |
| [BY-05](#by-05) | P2 | Upload label is far larger than the other field labels on phones | XS | Rule still present in #207, but #207 hides this form for signed-out visitors, so the visible defect may disappear |
| [BY-06](#by-06) | P2 | Extracted-text review panel has no inner padding | XS | FIXED in #207 |
| [BY-07](#by-07) | P2 | Uncertain-text bullet falls outside its panel in Dari and Pashto | XS | Not addressed |
| [BY-08](#by-08) | P2 | Western digits inside Dari and Pashto sentences | XS | Not addressed |
| [BY-09](#by-09) | P2 | Focused chapter link is cut off | XS | Not addressed |
| [BY-10](#by-10) | P2 | Dashboard tab bar takes 29% of a phone screen in landscape | XS | Not addressed in #208 |
| [BY-11](#by-11) | P2 | Heading level skipped on the scholarship page | S | Not addressed |
| [BY-12](#by-12) | P2 | 3px horizontal overflow at 200% text size | XS | Already recorded as deferred in Mission 54 (#208) |
| [BY-13](#by-13) | P2 | Some controls are below the 44px product target | S | Largely FIXED in #207 for phones and touch |
| [BY-14](#by-14) | P2 | 11px text, and an 8px counter | XS | PARTLY FIXED by #207 and #208 |
| [BY-15](#by-15) | P2 | Neighbouring disclosure rows start at different positions | XS | Not addressed in #208 |
| [BY-16](#by-16) | P2 | Stylesheet layering makes fixes fail silently | L | #207 adds four more stylesheets and #208 adds rules; neither addresses this |

<a id="by-01"></a>
## BY-01 · P1 · Form field borders are too faint

| | |
|---|---|
| Criterion | 5 Contrast; 8 Semantic tokens |
| Route | /find, /check, /prepare, account dialog, signed-in Documents, Assessments, Verification, Account |
| Language | EN, FA, PS |
| Viewport | All 12 portrait widths, 320–1920 |
| Browser | Chromium, Firefox, WebKitGTK |
| Component | Text inputs, selects, textareas, file control |
| Description | The 1px border is the only thing marking where a field begins and ends, because the fill is almost the same as the page. |
| Expected | At least 3:1 against the adjacent colour (WCAG 2.2 SC 1.4.11). |
| Actual | 1.50–1.68:1 for the border and 1.00–1.12:1 for the fill. |
| User impact | People with low vision, or using a cheap or sunlit phone screen, cannot easily see where to tap or type. It affects every form in the product. |
| Root cause | One decorative divider token, --line-strong (#cfc7b8), is also used as the boundary of interactive fields. |
| Location | src/design-system.css:15 (token), :97, :165, :286; src/style.css:94; src/workspace-refinements.css (#research-explorer #research-search); src/student-dashboard.css:590, :978 |
| Proposal tested | Yes. 3.74:1 on paper and 3.37:1 on a sand background similar to --paper-2; no overflow. The approved #D8D0C8 divider is untouched. |
| Evidence | evidence/BY-01-field-borders-upload-form.png; evidence/data/verify-*.json |
| Confidence | High |
| Regression test | Assert at least 3:1 between computed border and adjacent background for every visible field, all routes. |
| Effort | S |
| Open PR status | Not addressed. Measured unchanged in #207 and #208. |

Current:
```css
.site :is(input,select,textarea){border:1px solid var(--line-strong)}  /* #cfc7b8 */
```
Proposed:
```css
:root{--control-line:#8a8274}
/* use var(--control-line) in the field rules listed; leave --line and --line-strong unchanged for dividers */
```

<a id="by-02"></a>
## BY-02 · P1 · Blank amber warning bar on most scholarship cards

| | |
|---|---|
| Criterion | 1 Visual hierarchy; 7 Component consistency |
| Route | /find |
| Language | EN, FA, PS |
| Viewport | 390 and 1440 measured; seen in the 320–1440 screenshots |
| Browser | Chromium (measured); same CSS in every engine |
| Component | Research card, .research-cautions |
| Description | Cards with no card-specific caution still draw the caution box. |
| Expected | No box when there is no caution. |
| Actual | 11 of 13 cards show an empty 18px amber strip with a dark edge. |
| User impact | A warning with no text appears on the main discovery screen. It suggests missing information in a product whose promise is trust, and dilutes the real cautions. |
| Root cause | An ID-level display:grid outranks the class-level :empty rule that was meant to hide the box. |
| Location | src/design-system.css:933; src/workspace-refinements.css:1747; ineffective rule at src/visual-fixes.css:61; markup at src/research-explorer.js:201 |
| Proposal tested | Yes. 11 empty bars became 0; the 2 real cautions stayed visible. |
| Evidence | evidence/BY-02-empty-caution-bar.png; evidence/data/verify-*.json |
| Confidence | High |
| Regression test | Assert that no visible .research-cautions element has zero children. |
| Effort | XS |
| Open PR status | FIXED in #207 (markup and mission52b-public.css). Not in #208. Do not reimplement; land #207. |

Current:
```css
.site .research-cautions:empty{display:none}  /* loses to #research-explorer .research-cautions{display:grid} */
```
Proposed:
```css
#research-explorer .scholarship.research-card .research-cautions:empty{display:none}
```

<a id="by-03"></a>
## BY-03 · P1 · Focused fields are nearly indistinguishable in forced-colours mode

| | |
|---|---|
| Criterion | 5 Accessibility |
| Route | /find, /check, signed-in Documents (same rule applies to all .site fields) |
| Language | EN, FA, PS |
| Viewport | 390, 1440 |
| Browser | Chromium forced-colours emulation |
| Component | Text inputs, selects, textareas |
| Description | The focus style relies on a box-shadow and removes the outline. Forced-colours mode discards shadows. |
| Expected | A clearly visible focus indicator (WCAG 2.2 SC 2.4.7). |
| Actual | No outline, no shadow. A 1px border shifts from black to near-black blue. |
| User impact | Keyboard users of Windows High Contrast lose track of the focused field. Selects are worst, as they have no text caret. |
| Root cause | outline:none without a forced-colours fallback. |
| Location | src/design-system.css:105-106 |
| Proposal tested | Yes. A 2px solid outline appears on the focused field in emulation. |
| Evidence | evidence/BY-03-forced-colours-unfocused-vs-focused.png; evidence/data/verify-*.json, extra-*.json |
| Confidence | Medium: emulated only; confirm on real Windows High Contrast |
| Regression test | Emulate forced colours, focus each field type, assert outline-style is not none. |
| Effort | XS |
| Open PR status | Not addressed. Measured unchanged in #207 and #208 (text fields). |

Current:
```css
.site :is(input,select,textarea):focus{outline:none;box-shadow:0 0 0 3px rgba(29,58,87,.14)}
```
Proposed:
```css
@media (forced-colors:active){
 .site :is(input,select,textarea):focus-visible{outline:2px solid CanvasText;outline-offset:2px}
}
```

<a id="by-04"></a>
## BY-04 · P2 · Hero counter reads in scrambled order in Dari and Pashto

| | |
|---|---|
| Criterion | 6 Optical alignment; RTL |
| Route | / |
| Language | FA, PS |
| Viewport | 390, 1440 |
| Browser | Chromium |
| Component | .v0-index |
| Description | The “1 of 4” counter inherits left-to-right direction. |
| Expected | Right to left: ۱ از ۴ / ۱ له ۴. |
| Actual | Painted left to right as ۱, ۴, از (FA) and ۱, ۴, له (PS). |
| User impact | A visible language error in the first screen Dari and Pashto readers see. The illustration is aria-hidden, so screen readers are unaffected. |
| Root cause | The left-to-right illustration container sets the direction; only the sibling story counter was corrected. |
| Location | src/workspace-refinements.css:817, :1564; the sibling fix is at src/visual-fixes.css:83 |
| Proposal tested | Yes. Correct order in FA and PS; EN unchanged. |
| Evidence | evidence/BY-04-hero-counter-en-fa-ps.png; evidence/data/verify-*.json |
| Confidence | High |
| Regression test | Compare painted order of the counter tokens with the expected RTL order. |
| Effort | XS |
| Open PR status | FIXED in #207. Not in #208. |

Current:
```css
.site .v0-index{unicode-bidi:isolate}  /* direction: ltr inherited */
```
Proposed:
```css
html[dir=rtl] .site .v0-index{direction:rtl}
```

<a id="by-05"></a>
## BY-05 · P2 · Upload label is far larger than the other field labels on phones

| | |
|---|---|
| Criterion | 4 Modular typography |
| Route | /prepare, signed out |
| Language | EN, FA, PS |
| Viewport | 420px and below |
| Browser | Chromium |
| Component | Document upload label |
| Description | The first upload label uses a separate fluid size on small phones. |
| Expected | Same label size as its siblings (13px). |
| Actual | 21.06px at 390px, 13px at 430px; every other label is 13px. |
| User impact | The label shouts over the section heading and the form looks inconsistent. No task is blocked. |
| Root cause | A leftover max-width:420px override. |
| Location | src/documents-storyboard.css:30 |
| Proposal tested | Yes. 13px at 390px in all three languages. |
| Evidence | evidence/BY-01-field-borders-upload-form.png; evidence/data/fix2-*.json |
| Confidence | High |
| Regression test | Assert that all labels in the upload form share one computed size at 390px. |
| Effort | XS |
| Open PR status | Rule still present in #207, but #207 hides this form for signed-out visitors, so the visible defect may disappear. Recheck after #207. |

Current:
```css
@media(max-width:420px){#documents>form>label:first-child{font-size:clamp(1.05rem,5.4vw,1.4rem)}}
```
Proposed:
```css
Delete the rule, or:
#documents>form>label:first-child{font-size:var(--text-caption)}
```

<a id="by-06"></a>
## BY-06 · P2 · Extracted-text review panel has no inner padding

| | |
|---|---|
| Criterion | 3 Spacing; 6 Optical alignment |
| Route | Signed-in Documents, OCR review |
| Language | EN, FA, PS |
| Viewport | 390, 1440 |
| Browser | Chromium |
| Component | .document-extraction-preview |
| Description | Heading, text, image, editor and buttons touch the panel border. |
| Expected | The same inner padding as neighbouring panels. |
| Actual | 0px padding; the editor sits 1px from the panel edge. |
| User impact | The most careful reading task in the product, checking OCR against the original, looks broken and is harder to scan. |
| Root cause | A border was added to the panel without padding. |
| Location | src/documents-storyboard.css:37, :88 |
| Proposal tested | Not trialled separately; #207’s own fix was measured (14px). |
| Evidence | evidence/BY-06-07-ocr-review-ps-390.png; evidence/BY-06-pr207-ocr-review-ps-390.png; evidence/data/fix2-*.json |
| Confidence | High |
| Regression test | Assert at least 12px between the panel border and the editor. |
| Effort | XS |
| Open PR status | FIXED in #207. Not in #208. |

Current:
```css
border:1px solid var(--sb-rule);  /* no padding */
```
Proposed:
```css
#documents .document-extraction-preview{padding:var(--s4)}
```

<a id="by-07"></a>
## BY-07 · P2 · Uncertain-text bullet falls outside its panel in Dari and Pashto

| | |
|---|---|
| Criterion | 6 Optical alignment; RTL |
| Route | Signed-in Documents, OCR review |
| Language | FA, PS |
| Viewport | 390, 1440 |
| Browser | Chromium |
| Component | .document-review-low-lines |
| Description | English text inside a right-to-left list gets its bullet on the left, where no space is reserved. |
| Expected | Bullet inside the panel. |
| Actual | Bullet is drawn across or outside the panel edge. |
| User impact | It marks exactly the lines students must double-check, so it should look deliberate. |
| Root cause | The list reserves space on the inline start (right); items use dir=auto and resolve to left-to-right. |
| Location | src/style.css:269; src/documents.js:646 |
| Proposal tested | Yes, on an equivalent list on the page: the left inset went from 0 to 20px. |
| Evidence | evidence/BY-06-07-ocr-review-ps-390.png |
| Confidence | High |
| Regression test | With an English OCR line in FA and PS, assert at least 16px between item and list edge. |
| Effort | XS |
| Open PR status | Not addressed. Still present in #207 and #208. |

Current:
```css
#documents .document-review-low-lines{padding-inline-start:20px}
```
Proposed:
```css
#documents .document-review-low-lines{padding-inline:20px}
```

<a id="by-08"></a>
## BY-08 · P2 · Western digits inside Dari and Pashto sentences

| | |
|---|---|
| Criterion | 4 Typography; localisation |
| Route | Signed-in Documents |
| Language | FA, PS |
| Viewport | 390, 1440 |
| Browser | Chromium |
| Component | Document slots message |
| Description | One of the two numbers in the sentence is not localised. |
| Expected | ۹ … ۱۰ in the same numeral system. |
| Actual | “۹ جایگاه سند از 10 باقی مانده است.” and “له 10 څخه ۹ …”. |
| User impact | Small, but visible proof of unfinished localisation. |
| Root cause | remaining is formatted for the locale; documentLimit is inserted raw. |
| Location | src/documents.js:110-112, called at :472 |
| Proposal tested | Not trialled (JavaScript change). |
| Evidence | evidence/data/fix2-*.json (field "slots") |
| Confidence | High |
| Regression test | In FA and PS, assert the slots message contains no [0-9]. |
| Effort | XS |
| Open PR status | Not addressed. Still present in #207 and #208. |

Current:
```css
slots:n=>`${n} … ${documentLimit} …`
```
Proposed:
```css
Pass the localised limit as well:
.slots(number.format(remaining), number.format(documentLimit))
Wording stays unchanged.
```

<a id="by-09"></a>
## BY-09 · P2 · Focused chapter link is cut off

| | |
|---|---|
| Criterion | 5 Accessibility; 12 Responsive |
| Route | / |
| Language | EN, PS (FA 1px) |
| Viewport | 390 |
| Browser | Chromium |
| Component | .v0-story-chapters |
| Description | Tabbing to a partly visible chapter does not bring it fully into view. |
| Expected | Focused link fully visible. |
| Actual | Cut off by 30px in EN (“Evidence”) and 43px in PS (“ناڅرګندتیا”). It passes the WCAG AA minimum because it is not entirely hidden. |
| User impact | Keyboard users see a truncated label and a broken focus ring. |
| Root cause | The browser does not scroll partly visible items in this strip; its fade mask adds to the effect. |
| Location | src/v0-integration.css:161; src/visual-fixes.css:76-82; src/main.js:221 (bindApprovedStory) |
| Proposal tested | Yes. 0px clipped in all three languages. |
| Evidence | evidence/BY-09-focused-chapter-clipped-en-ps.png; evidence/data/fix2-*.json |
| Confidence | High |
| Regression test | Tab through all six links at 390px; assert each lies inside the strip. |
| Effort | XS |
| Open PR status | Not addressed. Present in the candidate, #207 and #208, so it is not a #207 regression. |

Current:
```css
overflow-x:auto with an 18px fade mask
```
Proposed:
```css
No CSS-only fix worked (scroll-padding and scroll-margin both tried). In bindApprovedStory:
strip.addEventListener("focusin",e=>e.target.scrollIntoView({block:"nearest",inline:"center"}))
```

<a id="by-10"></a>
## BY-10 · P2 · Dashboard tab bar takes 29% of a phone screen in landscape

| | |
|---|---|
| Criterion | 12 Responsive; 2 Grid |
| Route | All signed-in pages |
| Language | EN, FA, PS |
| Viewport | 667×375 |
| Browser | Chromium |
| Component | .dashboard-nav |
| Description | The bottom bar stays in two rows although one row fits. |
| Expected | One row in short landscape screens. |
| Actual | 107px of 375px. |
| User impact | Little room left to read or correct a document in landscape. |
| Root cause | A fixed three-column grid chosen for 320px also applies in landscape. |
| Location | src/student-dashboard.css:505-512 |
| Proposal tested | Yes. 107px became 57px with no clipped label in any language. |
| Evidence | evidence/BY-10-landscape-dashboard-nav.png; evidence/data/fix2-*.json |
| Confidence | High |
| Regression test | At 667×375 assert the bar is at most 64px high and no label overflows. |
| Effort | XS |
| Open PR status | Not addressed in #208. Not measured in #207. |

Current:
```css
grid-template-columns:repeat(3,minmax(0,1fr))
```
Proposed:
```css
@media (max-width:760px) and (max-height:480px){
 #student-dashboard .dashboard-nav{grid-template-columns:repeat(6,minmax(0,1fr))}
}
```

<a id="by-11"></a>
## BY-11 · P2 · Heading level skipped on the scholarship page

| | |
|---|---|
| Criterion | 1 Visual hierarchy; 5 Accessibility |
| Route | /find |
| Language | EN, FA, PS |
| Viewport | All |
| Browser | Chromium, Firefox, WebKitGTK |
| Component | Research cards |
| Description | Cards use h3 directly under the page h1. |
| Expected | h1 then h2. |
| Actual | h1 → h3. |
| User impact | Screen-reader users who navigate by heading may think a section is missing. This is best practice, not a WCAG failure. |
| Root cause | Card headings assume a section heading that is not rendered on this route. |
| Location | src/research-explorer.js:176, :201 |
| Proposal tested | Not trialled. |
| Evidence | evidence/data/verify-*.json (field "skips") |
| Confidence | High |
| Regression test | Assert no heading-level skips on any route. |
| Effort | S |
| Open PR status | Not addressed. Still present in #207 and #208. |

Current:
```css
<h3 …>
```
Proposed:
```css
Add an h2 for the results (reusing an existing, already reviewed string), or change card headings to h2 and update the #research-explorer … h3 selectors.
```

<a id="by-12"></a>
## BY-12 · P2 · 3px horizontal overflow at 200% text size

| | |
|---|---|
| Criterion | 12 Responsive |
| Route | / |
| Language | EN |
| Viewport | 390 with 200% text |
| Browser | Chromium |
| Component | Reasoning columns; research disclaimer |
| Description | Two elements exceed the viewport slightly. |
| Expected | No horizontal scroll. |
| Actual | 3px. |
| User impact | Cosmetic. No text is lost. |
| Root cause | Long English words in two narrow columns, plus the disclaimer line. |
| Location | src/v0-integration.css:209-217 (.v0-system-column h4); p.editorial-research-disclaimer |
| Proposal tested | Partly. Overflow stayed at 3px. |
| Evidence | evidence/data/verify-cand-en.json (field "text200") |
| Confidence | High |
| Regression test | At 390px with 200% root size, assert zero overflow. |
| Effort | XS |
| Open PR status | Already recorded as deferred in Mission 54 (#208). Still 3px in #207. |

Current:
```css
(no wrapping rule)
```
Proposed:
```css
No tested fix. overflow-wrap:anywhere on the h4 fixes that element, but the disclaimer still overflows; both need work.
```

<a id="by-13"></a>
## BY-13 · P2 · Some controls are below the 44px product target

| | |
|---|---|
| Criterion | 12 Responsive; 7 Components |
| Route | Home, /find, dashboard, Documents |
| Language | EN, FA, PS |
| Viewport | Phone and tablet widths |
| Browser | Chromium, Firefox, WebKitGTK |
| Component | Text actions and links |
| Description | Stand-alone text actions are shorter than the product’s own target. |
| Expected | 44px on touch screens. |
| Actual | 28–40px, e.g. “Refresh list” 28px, dashboard logo 35px, and one 107×21px dashboard link (EN). |
| User impact | Harder to tap accurately. All pass or fall under the exceptions of the WCAG AA 24px rule, so this is a product-target gap, not a WCAG failure. |
| Root cause | Text-button and inline-link styles have no minimum height. |
| Location | .dashboard-text-link, .dashboard-brand, .text-button, .v0-inline-link |
| Proposal tested | Measured in #207: no target under 24px on the pages tested. |
| Evidence | evidence/data/verify-*.json, extra-*.json |
| Confidence | High |
| Regression test | Assert 44px for stand-alone controls at 390px, excluding links inside sentences. |
| Effort | S |
| Open PR status | Largely FIXED in #207 for phones and touch. Not in #208. |

Current:
```css
min-height not set
```
Proposed:
```css
Adopt the #207 rules; do not write new ones.
```

<a id="by-14"></a>
## BY-14 · P2 · 11px text, and an 8px counter

| | |
|---|---|
| Criterion | 4 Modular typography |
| Route | Home, header, /prepare, account dialog |
| Language | EN mostly; notes in all |
| Viewport | All |
| Browser | Chromium, Firefox, WebKitGTK |
| Component | Eyebrows, nav, captions, story counter |
| Description | Small supporting text uses an 11px token; the decorative chapter counter is 8px on phones. |
| Expected | 12px minimum, 13px for Dari and Pashto sentences. |
| Actual | 11px; 8px (counter, aria-hidden). |
| User impact | Tiring to read on small, low-density screens. |
| Root cause | --text-micro is .6875rem; older per-component sizes remain. |
| Location | src/design-system.css:37; src/v0-integration.css:375 |
| Proposal tested | Measured on both builds. |
| Evidence | evidence/data/verify-*.json (field "small") |
| Confidence | High |
| Regression test | Assert no visible, non-hidden text below 12px. |
| Effort | XS |
| Open PR status | PARTLY FIXED by #207 and #208. |

Current:
```css
--text-micro:.6875rem
```
Proposed:
```css
Adopt #207 (phones) and #208 (nav, captions, meta) together. Then recheck the desktop eyebrows and walk index, which stay at 11px in both.
```

<a id="by-15"></a>
## BY-15 · P2 · Neighbouring disclosure rows start at different positions

| | |
|---|---|
| Criterion | 6 Optical alignment |
| Route | /prepare |
| Language | EN, FA, PS |
| Viewport | 390, 1440 |
| Browser | Chromium |
| Component | “Advanced reading settings”, “Paste educational text instead” |
| Description | Two identical-looking boxes indent their icon differently. |
| Expected | Same inset. |
| Actual | 14px apart. |
| User impact | Polish only. |
| Root cause | One summary has 14px side padding on top of its container’s 24px. |
| Location | src/visual-fixes.css:65 |
| Proposal tested | Cause measured; fix not trialled. |
| Evidence | evidence/BY-01-field-borders-upload-form.png |
| Confidence | High |
| Regression test | Assert equal icon offsets for the two summaries. |
| Effort | XS |
| Open PR status | Not addressed in #208. Not visible to signed-out visitors in #207. |

Current:
```css
.site .document-advanced>summary{padding:10px 14px}
```
Proposed:
```css
.site .document-advanced>summary{padding-inline:0}
(check the dashboard, where the container differs)
```

<a id="by-16"></a>
## BY-16 · P2 · Stylesheet layering makes fixes fail silently

| | |
|---|---|
| Criterion | 8 Tokens; 9 Z-axis; 10 Shadows; maintainability |
| Route | All |
| Language | EN, FA, PS |
| Viewport | n/a |
| Browser | Source review |
| Component | CSS architecture |
| Description | Three stylesheets each claim to be imported last, and later “fix” files lose to earlier ID selectors. |
| Expected | One clear order, one token source. |
| Actual | BY-02 is a direct result: a correct-looking fix that never applied. Three of this audit’s own first proposals failed the same way. |
| User impact | No direct user impact; it raises the cost and risk of every future visual change. |
| Root cause | Layers added over time without cascade layers or a z-index and shadow scale. |
| Location | src/main.js:29-44; src/design-system.css:2; src/workspace-refinements.css:1; src/visual-fixes.css:2; z-index values 8–120, e.g. src/workspace-refinements.css:856 |
| Proposal tested | Not trialled. |
| Evidence | DESIGN-SYSTEM-AUDIT.md |
| Confidence | High |
| Regression test | Lint for new raw hex, z-index and !important; screenshot comparison before and after. |
| Effort | L |
| Open PR status | #207 adds four more stylesheets and #208 adds rules; neither addresses this. |

Current:
```css
17 CSS files, 435 hex literals, 39 !important, 124 font-size values
```
Proposed:
```css
Introduce @layer order and z-index and shadow tokens after #207/#208 land. No visual change intended.
```

## Rejected or reclassified

| Claim | Result | Why |
|---|---|---|
| Mobile menu, dialog or focus trap defects | False positive | Escape closes, focus returns, no focus escapes in any language. |
| Story chapter counter reads in the wrong order | False positive | Order is correct in FA and PS; only the hero counter (BY-04) is wrong. |
| #207 introduces a chapter/counter overlap in Pashto (recorded in Mission 54) | Corrected | The strip already clips the focused link in the candidate. Logged as BY-09. |
| 24×24 consent checkboxes are too small | False positive | Each has a clickable label at least 282px wide. Two PS labels are 25px high, still above the 24px minimum. |
| “Skip to main content” appears in the middle of a page | Test artefact | Fixed element in stitched full-page screenshots only. |
| Dashboard shows “service unavailable” in Dari and Pashto | Test artefact | Our local server’s rate limit. All 216 signed-in cases were rerun without it. |
| #207 breaks /prepare | False positive | #207 deliberately replaces the signed-out upload form with a sign-in prompt. |
| Filter panel is misaligned | False positive | The inner panel is inset equally on both sides. |
| Home hero and story section clip their content (320, 768, 820px) | False positive | Internal overflow clip of decorative layers; no text is off screen. |
| Very tight spacing between home story sections | Intentional; confirm value | The height reduction is documented in docs/VISUAL-UX-REMEDIATION-2026-12-20.md, but it records clamp(32px,3.8vw,54px) and the code uses clamp(14px,1.75vw,22px), 12px on phones. |
| Vercel sign-in screen on staging | Not BursYar | Hosting protection, left enabled. |

## Already addressed in an open PR (do not duplicate)

| Item | PR |
|---|---|
| Mobile blank band of 220–240px on the home page | #208 |
| Explore-limits hover | #208 |
| Delete button outline | #208 |
| Academic error colours, undefined --danger | #208 |
| Caution badge styling | #208 |
| Source URL icon | #208 |
| 11px navigation, meta and caption text | #208 (partly) |
| Blank caution bar (BY-02) | #207 |
| Hero counter order (BY-04) | #207 |
| OCR review padding (BY-06) | #207 |
| 44px touch targets (BY-13) | #207 |

The Mission 54 rows come from its own report and diff; the BY rows were measured on the PR builds.

## Out of scope

No Admin Studio or Research Studio screens were opened, so there is nothing to record for them.
