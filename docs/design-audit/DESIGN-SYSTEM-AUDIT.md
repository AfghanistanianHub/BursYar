# Design-system audit

The visible system is coherent. The code behind it is not yet a single system: it is several layers of corrections, and that is now causing defects.

## Counts at `316c0d26`

| Measure | Value |
|---|---|
| Stylesheets imported by the app | 17 |
| Design tokens (custom properties) | 135, of which 17 are unused |
| Tokens used but never defined | `--d`, `--danger` (#208 fixes `--danger`) |
| Raw hex colours | 435 uses, 212 distinct; 200 are in `v0-integration.css` |
| `font-size` declarations | 657, with 124 distinct values |
| Spacing values on / off the 8-point scale | 559 / 1083 |
| `!important` | 39 |
| Corner radii | about 20 distinct |
| Breakpoint queries | about 45 |
| One-off shadows | more than 25 |

The most common off-scale spacing value, 12px, is an official token (`--s3`, 224 uses). 10px (212) and 6px (155) are the real drift. Many of these are optical adjustments, so they are not defects by themselves.

## Assessment

**Tokens.** The approved palette is present as tokens: paper `#FEFDFB`, line `#D8D0C8`, navy. The gap is meaning. `--line-strong` is used both for decorative dividers and for form fields, which have different contrast needs (BY-01). `analysis-workspace.css` redefines `--faint`, `--ok`, `--bad` and `--warn` with different values.

**Components.** Buttons, fields, cards, dialogs and the dashboard shell are reused well. Text buttons (28 to 40px high) and disclosure rows (BY-15) still have variants.

**Typography.** Newsreader, Inter and the Dari/Pashto faces are applied consistently. The scale exists as tokens, but older per-component sizes bypass it (BY-05, BY-14).

**Responsive.** Behaviour is strong. The many breakpoints are a maintenance cost, not a user problem.

**Right-to-left.** Logical properties are used widely. The remaining faults come from isolated pieces of mixed-direction content (BY-04, BY-07), not from the approach.

**Layering.** `design-system.css`, `workspace-refinements.css` and `visual-fixes.css` each say they are imported last. Only the last one is, and it still loses to ID selectors in the other two. That is exactly why the existing fix for blank caution bars never worked (BY-02).

**Z-index.** Working values range from 8 to 120 with no scale. Dialogs use the browser's top layer, which avoids most conflicts.

**Shadows and motion.** Restrained on screen. Interface transitions use `--dur` (220ms), inside the 150–250ms target; decorative entrances run 550–700ms.

## Consolidation, in order of value

1. Add `--control-line` for fields (BY-01).
2. Declare a `@layer` order so later files win by design. Do this only after #207 and #208 land, since #207 adds four more stylesheets.
3. Add small z-index and shadow scales, and replace the one-off values.
4. Move the raw colours in `v0-integration.css` to tokens, with screenshots compared before and after.
5. Remove the unused tokens and the conflicting redefinitions.
6. Add a lint rule against new raw colours and new `!important`.

Items 2 to 6 should produce no visible change. They are not needed for the beta.
