# BursYar front-end redesign — plan

## 0. Which code this applies to

The screenshots in the brief (React Flow pathway map, "Three places to begin",
"Illustrative scholarship listing", Puter, `11.59h MEZ`) match the branch
`work/restore-approved-ai-studio-hero` (426 commits ahead of `main`, last commit
2026-12-08). `main` is an older framework-free build without React Flow. The
redesign is built on top of `work/restore-approved-ai-studio-hero`, on the
session branch `claude/cool-edison-e5hwcr`.

## 1. Current stack

| Concern | Current state |
| --- | --- |
| Framework | Framework-free JavaScript SPA (HTML template strings + DOM), Vite 6. React 18 is only used inside `pathfinder-map.js` (React Flow) and `motion` for the hero. **The framework stays as it is** (no React rewrite), so shadcn/Radix do not apply; accessible patterns are native (`<details>`, `<dialog>`, ARIA tabs, CSS tooltips). |
| Routing | Hash routing: `#/find`, `#/check`, `#/prepare` (task routes) and `#dashboard/*` (signed-in dashboard). Everything else is one long page (`home-shell.js`) with a "tools view" toggled by `data-view`. |
| Styling | 14 global CSS files (≈3,000 lines) imported in sequence; `design-system.css` imported last owns tokens. Many overrides fight each other (the cause of inconsistent gutters and the broken sticky header). |
| Components | Lazy-mounted modules: research explorer, analyzer (source check), analysis workspace (fictional guided demo), eligibility, PathFinder + React Flow map, profile, academic evidence (scores), documents, local workflow, student dashboard. |
| i18n | Own tables per module (`en`/`fa`/`ps`), `dir="rtl"` set on `<html>` for fa/ps, Vazirmatn + Noto Naskh fonts already installed. fa/ps strings are flagged "unreviewed". |
| Tests | `node --test` (742 tests; many are source-regex "design pin" tests that assert exact markup/CSS of the old design) + `scripts/check-research.mjs` (fails today because the research data is past its recheck window — a data task, not a code fault). |

## 2. Current sections → new home

| Current section (one page) | New route |
| --- | --- |
| Header (breaks on tools view), hero, "One document, four honest states" | `/` |
| "Three places to begin" (dupe of library) | `/` featured — 3 cards linking to `/scholarships/:id` (no second copy) |
| Research library (`research-explorer`) + ETH "recently checked" box | `/scholarships` |
| — (did not exist) | `/scholarships/:id` detail page |
| "Scholarship explorer" sample listings (Illustrative …) | removed from production; shown only on `/demo`, labelled as fictional |
| Analyse an official source (`#assistant`) | `/check` |
| Step-by-step guidance, workspace overview, eligibility, PathFinder + React Flow map | `/workspace` (stepper: Profile → Source → Assessment → Next steps) |
| Guided example (fictional data) | `/demo` |
| Profile and documents (profile, scores, documents) | `/profile` (tabs: Profile · Scores · Documents) |
| Trust explainer, about, method text | `/how-it-works` |
| Privacy notes spread across sections | `/privacy` |
| `#dashboard/*` signed-in dashboard | unchanged route, picks up the new tokens |

Old links keep working: `#/find` → `/scholarships`, `#/check` → `/check`,
`#/prepare` → `/profile`, and any `#mount-id` anchor resolves to the page that
contains it. Vercel gets an SPA rewrite so deep links load.

Implementation choice: every page's DOM is rendered once into the shell and the
router shows one page at a time. This keeps the existing lazy-mount machinery,
cross-module events (`bursyar:compilation`, `bursyar:local-next` …) and
in-progress form state intact when moving between pages, which protects the
consent/privacy flows from a rewrite.

## 3. Design tokens

Accent options considered:

1. **Deep teal `#0F766E`** (chosen) — reads as calm and trustworthy, 5.4:1 on white, and stays clearly distinct from every status colour.
2. Warm saffron/ochre `#B45309` — warmer, but it collides with the amber *Unknown* status, which would make an accent CTA look like a warning.

| Token | Value |
| --- | --- |
| Ink (text/primary) | `--ink #0F1B2D`, `--ink-2 #334155`, `--muted #526072` (≥ 6:1 on white) |
| Navy | `--navy #13233A` (header text, dark surfaces) |
| Accent | `--accent #0F766E`, hover `#0B5F59`, soft `#E6F4F2` |
| Surfaces | `--paper #F7F8FA` (page), `--surface #FFFFFF` (cards), `--surface-2 #F1F4F7` (inset) |
| Lines | `--line #E3E8EE`, `--line-strong #CBD3DD` |
| Status | Met `#15803D`/`#E8F5EC`, Unknown `#A15C07`/`#FDF3E1`, Not met `#B42318`/`#FDECEA`, Recheck `#1D4ED8`/`#EAF0FD` |
| Type | Display: Newsreader (h1/h2 only, ≥ 28px); UI: Inter; fa/ps: Vazirmatn. Scale 48 / 36 / 28 / 20 / 16 / 14 (+12 caption). |
| Space | 4/8 scale: 4, 8, 12, 16, 24, 32, 48, 64, 96 |
| Layout | `--container 1200px`, gutter `clamp(16px, 4vw, 32px)` on every section |
| Radius | 6 (controls), 10 (cards), 16 (panels), pill |
| Shadow | `sm` (rest), `md` (hover / popover), `lg` (dialog) |
| Motion | 150–200ms ease-out, disabled under `prefers-reduced-motion` |
| Focus | 2px accent ring with 2px offset, never black boxes |

Icons: `lucide` (vanilla build, tree-shaken). Flags: `flag-icons` SVGs (self-hosted, CSP-safe).

## 4. Order of work (one commit each)

1. Design tokens + base layer (`src/ui/tokens.css`, `src/ui/base.css`), icons, flags, date helpers.
2. Layout: sticky header with nav, language switcher, sign-in, mobile drawer; tightened footer with language switcher.
3. Routing split (path router, legacy-hash redirects, Vercel rewrite).
4. Landing page.
5. Scholarships list (filters, sort by deadline, 1/2/3-column grid, one global caveat banner, per-card cautions in a tooltip).
6. Scholarship detail page.
7. Workspace + demo (stepper, React Flow replaced by a CSS stepper and removed from the bundle).
8. Profile / documents (tabs, dropzone, stepper badges, form widths, chevrons).
9. RTL pass (logical properties, flipping arrows).
10. Polish: developer text removal (SHA-256, ISO timestamps, MEZ, Puter, "refresh token"), focus rings, empty states, after-screenshots, accessibility check.

## 5. Ground rules

- No change to consent checkboxes, privacy behaviour, source-verification logic, or the three-valued verdict logic. Only their presentation changes.
- Unknown stays unknown: deadlines that are recorded but unconfirmed say so (tooltip + detail page); no eligibility is shown as confirmed.
- Tests that only pin the old markup/CSS are updated to pin the new design. Tests about honesty, consent, privacy and data are not weakened.
