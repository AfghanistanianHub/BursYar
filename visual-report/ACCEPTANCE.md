# BursYar visual refinement: acceptance report (2026-12-18)

Branch: `work/rc-integration-2026-12-16` (PR #160, release candidate, not merged).
Baseline: `9e25604`. Tested and pushed: `b26c803`.
Nothing was merged into main. Nothing was deployed to production. No env vars, billing, caps or paid inference were touched.

## Commits

| Commit | What it fixes |
|---|---|
| `8c046d0` | Signed-in header: the account button sat 2 px past the screen at 320–390 px (right edge in English, left edge in Dari and Pashto). The harness now checks `<summary>` buttons and adds 320 px Dari and 390 px Pashto scenes. |
| `683bbeb` | Workspace status and provenance text (met / not met / unknown tags, evidence notes, plan notes, reader provenance, profile "declared / from document / issuer-verified" hints) raised from 11 px to 13 px in all three languages. Pashto already used 13 px. |
| `10d8a1c` | Off-scale corners (9, 11, 12 px) mapped to the radius tokens. Callout bars unified at 3 px (some were 4 px). The research notice bar uses the accent colour instead of near-black. |
| `b26c803` | Keeps the Hero ledger's 9 px icon corners exactly as approved. |

Changed files: `src/student-dashboard.css`, `src/design-system.css`, `src/documents-storyboard.css`, `src/v0-integration.css`, `src/workspace-theme.css`, `src/analysis-workspace.css`, `src/style.css`, `verification/workspace-visual.mjs`.

## Root cause of the overflow

The header `<details class="account">` shrank in the flex row to 28 px (its button's content box), while the `<summary>` button stayed 44 px. The harness missed it because its overflow check skipped everything inside a closed `<details>`, including the summary that is always painted. The check is now stricter; no assertion was weakened.

## Verification at `b26c803`

| Command | Baseline `9e25604` | `b26c803` |
|---|---|---|
| `npm run test:workspace` (real emulator sign-in, axe, overflow) | FAIL: `horizontal overflow at 02b-documents-390-en: 392 > 390` | PASS, 29 scenes, including the new strict `<summary>` check |
| `node verification/public-route-matrix.mjs` (4 routes × 3 languages × 6 widths, axe WCAG 2.2 AA, keyboard, targets, reflow, reduced motion, dialog focus) | PASS 72 | PASS 72 |
| Signed-in matrix: 6 routes × 320/390/768/1024/1280/1440 × en/fa/ps = 108 shots | 36 of 36 narrow shots overflow | 0 overflow, 0 axe violations |
| Text under 12 px in the signed-in workspace (style census) | 95 nodes at 11 px | 0 |
| `npm test` | – | 1074 pass, 0 fail, 5 skipped |
| `npm run build` | – | OK |

Hero: a fresh baseline run and `b26c803` are pixel-identical on all 30 homepage shots (3 languages × 6 widths, plus the evidence sections).

Local runs used the pre-installed Chromium (build 1243) through a launch preload, because the project's Playwright version expects build 1255. The harnesses themselves are unchanged, apart from the stricter check above.

## Preview

Vercel preview for `b26c803`: deployment `dpl_8ZeRnbnQAwjS8dyVVQcLd9xK4Xuo` (`bursyar-i525qma97-afghan-hub-s-projects.vercel.app`), READY. This session's network cannot open `*.vercel.app` in a browser, so every screenshot comes from a local build of the same commit.

## Screenshots in this folder

- `header-home-{390-en,390-fa,320-ps}.png`: header before and after.
- `workspace-*.png`: signed-in routes at 390 px, before and after.
- `captions-assessments-390-en.png`: status tags at 11 px before, 13 px after.
- `10b-documents-320-fa.png`, `11b-documents-390-ps.png`: new RTL narrow scenes.
- `public-find-*.png`: research notice callout.
- The full sets are in the session scratchpad: `before/`, `after/`.

## Not done, or needs a decision

1. **Stale copy (content decision).** "No document goes to Meta" and "never sent to Meta" still appear in the documents and profile copy. The statement is still true, but Meta is retired. Should this copy be removed? It is not changed here.
2. **Native file input.** "Choose File / No file chosen" is the browser's own text and is not localized in Dari or Pashto. Fixing it needs a labelled custom control (a JS and markup change).
3. **Mobile tab bar.** Six destinations in a 3 × 2 grid take about 100 px of a 390 px-wide screen. This is unchanged: one row of six would squeeze the labels at 320 px.
4. **Selects.** The public tools use native select arrows (a documented decision in `design-system.css`), while the dashboard uses a custom chevron. Left as is.
5. **Public 11 px text remains** in `storyboard.css` and `trust-explainer.css` (story captions, verdict pills), and in the homepage micro token used by the Hero art. These are outside the signed-in workspace and close to the approved art, so they were not changed.
6. **Coverage gaps.** The public matrix captures each route's first screen and the evidence sections, not every lower homepage chapter at every width. Login, the account menu, failure (503 verification) and reduced motion are covered by the workspace harness at 1280 px English. No assistive-technology test was run.
7. **PR #168** (visual coherence) is still not in this integration branch. It is 7 commits behind main and was not merged here.
