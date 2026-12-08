# Round 2 — visual audit

**Screenshots used:** `before/` (9 routes at 1440, 768 and 375) and `before/fa/` (home and detail in Dari).

**What BursYar is for:**
- The site helps an Afghan student understand what a scholarship asks for and what their own documents show.
- The reader is a student aged 17 to 25 on a phone or a shared laptop, reading in English, Dari or Pashto.
- The one thing they must be able to do is find a lead, open it, and see plainly what is met, unknown or not met.

**Honest summary.** Round 1 made the site correct, accessible and well structured. It still looks like a clean template, and in places like a document:
- Almost every element is the same white rectangle with a 1px grey border.
- No section has a single focal point.
- There is no imagery and nothing that could only be BursYar.

The issues below are ranked by how much they hurt the "premium and trustworthy" goal.

## The 10 weakest visual points

1. **The hero has no signature visual (home).**
   - The "sample assessment" is a flat white card of grey rows, which reads as a wireframe.
   - It shows no transcript and no depth, and nothing moves or explains how the product works.
   - This is the most visible screen, and it is the most template-like.
2. **One component for everything (all pages).**
   - Steps, scholarship cards, verdicts, trust points, workspace panels and callouts all share the same border, radius and padding.
   - Sections have no focal point and no change of rhythm; the page reads as "cards and text".
3. **Page heads look like documents (8 pages).**
   - Every page opens the same way: a small caps eyebrow, a thin serif title, a paragraph on white, then a flat grey band.
   - On Workspace, How it works, Privacy and Profile, this head takes about 300px and says less than the content under it.
4. **Scholarship cards can't be scanned (home, list).**
   - Flags are 16px.
   - The deadline is a small chip with the same weight as the funding chip, so urgency can't be seen at a glance.
   - All 12 cards look identical, so the list has no rhythm.
   - Titles truncate early, and four controls compete at the bottom of each card.
5. **The workspace reads as a form, not a dashboard.**
   - It shows four full-width panels, each holding one button.
   - Its empty state floats inside a grey box, and the three outcome cards repeat the verdict cards from the home page.
   - There is no progress summary, ring or "3 of 4 decided" signal.
6. **The demo page mixes three visual languages.**
   - The older "analysis workspace" has small type, black focus outlines and dense columns.
   - The transcript instrument has different chips, fonts and buttons ("Pause animation").
   - The sample listings use a third style.
   - The result looks unfinished.
7. **The type lacks confidence.**
   - Newsreader at regular weight and 36–48px looks bookish and thin next to Inter.
   - Section titles are small for the space they sit in.
   - Eyebrow labels appear above nearly every heading, so they mean nothing.
   - On How it works, "What BursYar does not do" and the offline note run past 100 characters per line.
8. **There is no imagery or brand.**
   - Empty states are a grey icon in a grey box.
   - There is no illustration for the steps, the demo or the 404 page.
   - The logo is a small icon plus a word, with no favicon and no Open Graph image.
9. **The palette is cold and nearly flat.**
   - Teal appears only on buttons.
   - The two surfaces (`#fff` and `#f5f7f9`) are almost indistinguishable, so the "alternating sections" don't register.
   - The coloured top borders on the verdict cards are decoration, not meaning.
   - There is no warmth and nothing memorable.
10. **Rhythm and the footer.**
    - Vertical spacing varies by page: the home page uses about 96px between sections, while How it works stacks three groups 24px apart with a note jammed under the cards.
    - The footer is tall and repeats the header links, plus a "Dashboard" link.
    - The list page's filter bar is not sticky, and there are no loading skeletons.

**Also noted, not in the top 10:**
- The detail page is mostly an empty "Requirements" panel next to a long sidebar.
- The cards' info tooltip is the only place the cautions live, which is correct, but its trigger is easy to miss.

**What already works:**
- Clear information order.
- Honest wording.
- Correct RTL mirroring.
- AA contrast and keyboard support (Lighthouse accessibility 100).

**Fonts, verified in the browser:**
- In Dari, all four Vazirmatn weights (400–700) are loaded and the Dari `h1` renders in it.
- Pashto deliberately puts Noto Naskh Arabic first, because it covers Pashto-specific letters.
- Round 1 did not confirm this.

## Comparison with well-made products

The UXKIN reference service could not be reached from this environment (the proxy refused it). These comparisons come from my knowledge of the public products, not from screens opened during this audit.

| Product | What it does well | What BursYar lacks next to it |
|---|---|---|
| Wise (money transfer, trust-heavy) | One bold product visual per section, big friendly type, colour used as identity | A signature product visual; type with presence |
| Studyportals / Common App (study search) | Large country cues, deadline first, filters stay visible | Big flags, a scannable deadline, a sticky filter bar |
| Stripe Press (editorial) | Warm paper, a confident serif, generous measure | Warmth; a serif with weight; line length under 70 characters |
| Linear (product site) | Precise product shots, motion that explains | Motion that shows how the product reaches an answer |
| GOV.UK (plain guidance) | One caveat per page, clear hierarchy | Already close; keep this honesty |

**The pattern most of them share:**
- One clear focal visual per screen.
- A confident display face.
- A warm or distinctive base colour.
- Product-shaped illustrations instead of generic shapes.
- Lists that let you judge urgency at a glance.
