# Mission 54 design token audit

Scope: every stylesheet under `src/`, `var()` and `setProperty` use in JavaScript, all routes, three languages, media
queries, and the Admin Studio branch. Counts are for the baseline `316c0d2`.

## Inventory

| Measure | Count |
| --- | --- |
| Custom properties defined | 135 |
| Read through `var()` | 121 |
| Distinct colour literals (occurrences) | 206 (434) |
| Distinct `font-size` values | 101 |
| Distinct `font-family` values | 12 |
| Distinct radii | 25 |

These are maintenance signals, not defects. Nothing was changed to lower a count.

## Undefined tokens

| Token | Finding | Decision |
| --- | --- | --- |
| `--danger` | **Never defined.** Every use fell back to a literal, and the literals disagreed: amber `#92400e` for document cautions, red `#b4232c` for delete buttons. One name carried two meanings. | **Fixed.** Cautions use `--warn`; deletes use `--bad`. No new token. |
| `--d` | Never defined, always falls back to 70%. Only styles `.by-story-particle`, which no code renders. | Deferred (P3). Dead decorative CSS, no user effect. |
| `--v0-progress` | Set at runtime in `src/main.js`. | False positive. |
| `--doc-zoom` | Set at runtime, Mission 52B only. | False positive. |

`tests/mission54-design-system.test.js` now fails if any `var()` reads a property that neither CSS nor JavaScript
defines. `--d` is the one named exception.

## Semantic colours

| Meaning | Tokens | Contrast |
| --- | --- | --- |
| Error, delete | `--bad` on `--bad-bg`; on white | 5.96:1; 7.2:1 |
| Caution, conflict | `--warn` on `--warn-bg`; on white | 5.36:1; 6.2:1 |
| Success | `--ok`, `--ok-bg` | unchanged |

Corrected mappings: academic and language *errors* were shown in informational blue; missing, conflicting and disputed
badges were brown on blue. They now use the error and caution pairs.

## Status pills: six variants, three meanings

| State | Text on background | Contrast | Hero size | Row size |
| --- | --- | --- | --- | --- |
| Met | `#17684d` on `#e7f8f1` | 6.11:1 | 12px | 13px |
| Not met | `#9c4935` on `#fff0eb` | 5.53:1 | 12px | 13px |
| Unknown | `#806012` on `#fff8e6` | 5.51:1 | 12px | 13px |

The size follows the typographic context and every pill carries a text label, so this is an intentional variation. The
declarations are repeated in `v0-integration.css` and `workspace-refinements.css`. Merging them would touch approved
hero styling for no visible gain, so it is deferred (P3).

## Defined but not read through `var()`

`--paper-4`, `--line-ink`, `--landing-gutter`, `--landing-space`, `--s9`, `--s10`, `--topbar-bg`, `--sb-paper-2`,
`--sb-faint`, `--dashboard-paper`, `--dashboard-ink`, `--dashboard-navy`, `--dashboard-line`, `--dashboard-sand`,
`--fs-title`, `--lh-tight`, `--tap-action`.

Kept. Three unmerged branches share these stylesheets, so removal belongs after they land.

## Literals and near-duplicates

| Group | Colours | Occurrences | Decision |
| --- | --- | --- | --- |
| Exactly equal to a token (`#fff` ×66, `#1e3a5f` ×7, `#eef2ff` ×6 and others) | 10 | 93 | P3 |
| Visually close to a token (ΔE below 5), such as `#17684d` and `--ok` | 81 | 147 | P2/P3; each swap changes a rendered colour, so it needs design review |
| Distinct | 78 | | Context-specific |

## Type sizes

| Text | Before | After |
| --- | --- | --- |
| Desktop navigation, English | 11px | 12px (Dari and Pashto were already 13px) |
| Opportunity country and degree line | 11px | 12px English, 13px Dari and Pashto |
| Hero picture caption | 11px | 13px |
| Shared-device note in the account dialog | 11px | 13px |
| Story counter, above 680px | 10px | 12px |

Left as designed: the English eyebrow (11px), step numerals (11px), the "Example analysis" illustration label (11.5px,
hidden from assistive technology), document step numerals (11px, hidden from assistive technology), and the phone story
counter (8px, hidden from assistive technology). A 12px phone counter was tried and withdrawn: at 390px in Pashto it
covered the last chapter link.

## Recommended follow-up

After PR 207 and PR 199 land: share the pill declarations, replace exact-match literals, remove `.by-story-particle`
and `--d`, then review the near-duplicates with before/after images.
