# Round 2 — visual direction

Boards (rendered sketches, not final screens):
- `direction-a-paper-and-ink.png`
- `direction-b-night-route.png`
- `type-test-64px.png`

The flags on the boards are placeholders; the real cards keep `flag-icons`.

## A · Paper & Ink (recommended)

| | |
|---|---|
| Feel | A well-kept folder of real documents: warm, calm and serious, with one bold signature. |
| Palette | Paper `#F6F2EA`, card `#FFFDF8`, ink `#14202E` (text and dark bands), **one accent: deep teal `#0B6E63`**, highlighter `#F8E7A8` (marks only, never text). Status text shades: Met `#166534`, Unknown `#854D0E`, Not met `#9F1C11`, Needs recheck `#1E40AF`, each on its own tint at AA. |
| Type | **Fraunces** (display, 500–600, italic for one accent phrase) + **Inter** (UI) + **Vazirmatn** (Dari and Pashto, line-height 1.6–1.7; Pashto keeps Noto Naskh Arabic first). |
| Imagery | Abstract paper documents, highlighter strokes, stamps and a dashed ink "route" line, drawn as inline SVG in one stroke style. No people, no ornaments, no blobs. |
| Motion | In the hero, requirement rows slide in one after another and "stamp" their verdict, once (about 1.6s in total). Cards lift 2px on hover. Everything takes 150–250ms. Reduced motion shows the final state. |
| Reference | Stripe Press for editorial calm, with Wise-level clarity in the product parts. |

## B · Night Route

| | |
|---|---|
| Feel | A modern tech product: bold, energetic, dark. |
| Palette | Night `#0A1222` and deep navy `#13284A` for the hero and bands, light `#F4F6FA` for content; mint `#3EE0B4` on dark and `#0E7C66` on light; the same status shades as A on light, and lighter tints on dark. |
| Type | **Bricolage Grotesque** (display, 700, tight) + Inter + Vazirmatn. |
| Imagery | Glowing route lines and nodes on a night field (source → evidence → answer). |
| Motion | The route line draws itself, then the requirement rows light up in turn. |
| Reference | Linear: dark hero, precise product shots. |

## Pick: A · Paper & Ink

1. **It fits the product's truth.** BursYar is about documents and evidence. Paper, highlighter and stamps show that without inventing anything. B's glowing network suggests an AI that "knows", which works against the honesty rules.
2. **It earns trust from students and families.** Warm paper and a serif read as careful and institutional without feeling old. B reads as one more SaaS site.
3. **It keeps one accent.** B needs two mint shades, one for dark and one for light, and its status colours on dark need a second set of tints. A keeps one teal and one set of AA status shades.
4. **It reads better in Dari and Pashto, and on cheap phones.** Long-form reading stays on a light, warm background. There are no glows, large gradients or dark images to paint, which helps the Lighthouse performance target.
5. **It is distinctive without decoration.** The signature is the layered transcript-and-assessment card, plus Fraunces with its italic accent.

**What changes from round 1:**
- Teal stays, deepened.
- Newsreader is replaced by Fraunces.
- Cold white and grey become warm paper and card.
- Ink navy is used for one dark band per page: the call to action and the footer.

**For your review once built:** the paper tone itself and the highlighter marks. I will keep any texture very subtle and show it to you before settling it.

## Built (round 2, direction A)

Screenshots: `after/` (9 routes at 1440, 768 and 375) and `after/fa/` (home and detail in Dari), taken with reduced motion so every animated element shows its final state.

| Audit point | What changed |
|---|---|
| 1. Hero has no signature | A drawn transcript sheet sits behind the assessment card; two lines are highlighted and a dashed route carries them across. Verdicts are stamps that press in one after another (about 1.6s, once). Reduced motion shows the final state. |
| 2. One component for everything | Steps are stops on a dashed route, verdicts are stamps, privacy is one ledger sheet, the workspace overview is a route, and the call to action is an ink band. Cards stay only where things are cards. |
| 3. Page heads look like documents | No white band and no repeated eyebrow: title and lead side by side, closed by one ink rule. |
| 4. Cards can't be scanned | The deadline leads (highlighter when within 14 days), flags are 28px, titles are Fraunces with three lines, funding is quiet text, and only "View details" and "Official source" remain. |
| 5. Workspace reads as a form | Route overview, profile and source side by side, outcome columns split by dashed rules. A real "n of 4 decided" summary still needs data the page does not have yet. |
| 6. Demo mixes three languages | The analysis demo now uses the teal accent for selection and focus and the highlighter for quotes; the repeated fictional-data sentence is gone from the head. |
| 7. Type lacks confidence | Fraunces 500–550, larger section titles, an italic teal accent phrase in English and a highlighter stroke in Dari and Pashto. |
| 8. No imagery or brand | Wordless Paper & Ink drawings for empty and not-found states, and an SVG favicon. An Open Graph image is still to do. |
| 9. Palette cold and flat | Warm paper `#F6F2EA`, card `#FFFDF8`, a visibly different alternate band, ink footer. |
| 10. Rhythm and footer | How it works has real spacing and a reading measure; the list filters stay in reach on wide screens. |

Checks: axe (WCAG 2.2 AA tags) is clean on all 10 routes in English, Dari and Pashto at 1440 and 375, with no horizontal overflow. `node --test` passes except `tests/ocr-selfhosted.test.js`, which also fails on the starting commit.

Still for your review: the paper tone and the highlighter. No paper texture was added.
