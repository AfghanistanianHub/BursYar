# Product design completion status

Branch: `work/restore-approved-ai-studio-hero`
Base commit: `4989ded` (mission head, includes Motion milestone `8b63606`)
Scope: whole-product visual and interaction redesign, Google sign-in diagnosis, verification.

This file is the resumable record of the redesign. It states what was built, what was
measured, what could not be measured from this environment, and why.

## 1. What changed

### One design system

`src/design-system.css` is imported last and owns the palette, type scale, spacing,
radii, controls, status language, page rhythm, and the responsive breakpoints.
Legacy colour tokens (`--brand`, `--bg`, `--ink-soft`, …) are aliased to the new
palette, so the deep workflow modules keep working without being rewritten.

Removed from the import graph (they were competing, not complementing):

- `editorial-landing.css`
- `editorial-repair.css`
- `editorial-composition.css`
- `guided-entry.css`
- `hero-document-demo.css`
- `hero-cables-reference.css`

`src/homepage-flow.css` was reduced from 1,823 lines of a second landing design to
the two narrative chapters it is still responsible for (evidence, discovery), plus
their reduced-motion/print rules and the lazy-mount placeholder guard. Its header
block had already been removed earlier in the mission. Every other homepage section
is now laid out by the design system alone, which is what removed the doubled grids
and the squeezed opportunity columns.

### New modules

| File | Role |
| --- | --- |
| `src/home-shell.js` | Whole page shell: header, hero, chain, story, opportunities, discovery, workbench, PathFinder, resources, footer. |
| `src/hero-instrument.js` | The hero's single "evidence instrument": source document → extracted evidence → requirement check, with the sample flow, pause control and reduced-motion fallback. Replaces the icon arc and the admin-styled demo card. |
| `src/home-copy.js` | English/Farsi/Pashto narrative copy, so the shell has no language conditionals inline. |
| `src/auth-host.js` | Sign-in host diagnosis and honest notice (see §4). |
| `src/main.js` | Renders `homeShell(...)`, mounts the instrument, wires language, deep links and the account notice. |

### Homepage narrative

Header → hero instrument → "Evidence in. Clear decisions out." (four-step chain,
then the three entry tasks) → evidence chapter (navy, full-bleed, transcript →
evidence → routes) → opportunities (three verified leads with official sources) →
discovery (source trail → requirement → evidence) → workspace (guidance,
step-by-step, source review, profile/documents disclosures) → PathFinder (five
stops, three honest verdict states, next actions) → resources → footer.

Each section states one idea. Long explanations moved into disclosures
(`journal-more`, `guided-demo`, `workspace`, `resources`) instead of being deleted.

### Controls

Inputs, selects, textareas, buttons, fieldsets, summaries, dialogs, status pills and
the mobile menu share one implementation: 46px minimum control height, one border
and radius language, one focus-visible ring, a custom select chevron (SVG, no
background-image sprite), a custom disclosure marker (`+` rotating to `×`), and
44px+ touch targets. Status is never colour-only: every verdict carries a dot,
a label and a `data-status` value (`met`, `not_met`, `unknown`).

### Multilingual

`html[lang=fa]`/`[lang=ps]` switch the UI font to Vazirmatn and reset letter-spacing
on display type. Scene and PathFinder layouts use logical properties
(`border-inline-start`, `padding-inline`), so RTL mirrors by layout rather than by
physical offsets. Persian and Pashto screenshots are listed in §6.

## 2. Verification performed

- `npm test` on the merged branch — **739 tests: 734 passed, 0 failed, 5 skipped**
  (`node --test`, plus `scripts/check-research.mjs`). The five skips are the
  upstream real-service gates that need Presidio, Crawl4AI and Docling installed
  (`# SKIP`, not disabled assertions).
- `npm run build` — passes; `index-*.js` 148.0 kB (gzip 45.4 kB), `pdf-runtime`
  365 kB (gzip 108 kB).
- Responsive probe at 320, 360, 390, 430, 768, 1024, 1280, 1440, 1728, 1920 px:
  `document.scrollWidth === clientWidth` at every width (no horizontal overflow).
  Two clipped decorations live inside `overflow:clip` scenes by design.
- Browser review of the rendered page at 1440 px and 390 px, in `en`, `fa` and `ps`
  (screenshots in §6). Iterations fixed: header negative margin (32 px overflow),
  double-applied two-column grid in the opportunities section, missing scene
  gutters (`--landing-gutter` was undefined after the legacy token block was
  removed), duplicate "Check official details" CTA on small screens, workbench
  cards stretching to their neighbour's height, and missing accessible names on
  the two concept illustrations.
- CLS (PerformanceObserver, layout-shift without recent input):
  - warm load: **0.0003**
  - cold load on the Vite dev server: **0.1296**, attributed to the webfont swap
    (Inter/Newsreader arrive at ~1.14 s in dev, before/after values differ)
  - after scrolling the whole page: **0.005** (was 0.33 before the lazy mounts
    were given a 1200 px root margin so their content lands offscreen)

## 3. Section status

| Section | Status |
| --- | --- |
| Header, nav, mobile menu, account, language | Done — one system, keyboard and RTL verified |
| Hero | Done — single evidence instrument, document-first CTA, discovery secondary |
| Chain + entry tasks | Done — four steps, three task routes |
| Evidence chapter | Done — full-bleed, centred measure, RTL mirrored |
| Opportunities | Done — verified leads, official sources, no fabricated matches |
| Discovery | Done — source trail diagram with accessible description |
| Workspace / workbench | Done structurally; flows still live in their existing modules |
| PathFinder | Done visually (5-stop route, three verdicts); intelligence untouched |
| Footer + secondary details | Done |
| Document reader / eligibility | Restyled through the shared control system; labels, MET/NOT MET/UNKNOWN distinction and evidence text preserved. Not re-tested end-to-end in this environment. |
| Student dashboard | Not reworked in this pass (untouched, still functional) |
| Scholarship discovery | Restyled through the shared list/control system; data untouched |
| Google sign-in | Diagnosed, not fixed — see §4 |

## 4. Google sign-in — diagnosis and required action

The message "Google sign-in is unavailable at this site address" is not a UI bug.
Firebase Authentication rejects OAuth from an origin that is not in the project's
authorized-domain list, so `signInWithPopup` fails with `auth/unauthorized-domain`
before any account is created. Vercel preview hostnames are generated per branch
and are therefore almost never in that list; `bursyar.vercel.app` and `localhost`
usually are.

What was done in code: `src/auth-host.js` compares `location.hostname` with the
registered origins (`bursyar.vercel.app`, `bursyar.firebaseapp.com`, `localhost`,
plus `VITE_AUTH_AUTHORIZED_HOSTS`), and the account panel says honestly, before the
click, that this address cannot start Google sign-in, links to the main site, and
names the exact setting. No security check was weakened, no domain validation was
bypassed. The notice is localised in English, Farsi and Pashto.

Required external action (owner, Firebase console):

1. Firebase console → project → **Authentication → Settings → Authorized domains**.
2. Add `bursyar.vercel.app` if it is not listed (production).
3. Add the exact preview hostname for this branch, e.g.
   `bursyar-git-work-restore-approved-ai-studio-hero.vercel.app`.
4. Do not add wildcards: Firebase does not support them for OAuth origins.
5. Google Cloud console → APIs & Services → Credentials → the OAuth 2.0 web client →
   **Authorized JavaScript origins** must contain the same origins.

Until step 3/5 are done, Google sign-in on the preview host will keep failing with
`auth/unauthorized-domain`, and the interface now says so instead of pretending.

## 5. Remaining defects and limits

- **Cold-load CLS 0.13** on the dev server from the webfont swap. Warm loads and
  repeat visits measure 0.0003. A production measurement on the preview deployment
  was not possible from here (see below); if it stays above 0.10, the fix is a
  metric-matched fallback `@font-face` (`size-adjust`/`ascent-override`) or
  `font-display: optional` for the display face.
- **Vercel preview: built, not rendered.** The push of `f8f5a29` produced deployment
  `dpl_EHxihQdJn29uTf25viX4hMsJPU1K` (`READY`, 35 s), aliased to
  `bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app`.
  The project has SSO protection on every preview deployment, so every request
  answers `302` to the Vercel login: the deployment is healthy but it cannot be
  inspected or screenshotted without signing in to Vercel. No credentials were
  requested or used. The rendered review in §2 was done on the Vite server in this
  workspace, which builds from the same commit.
- **Sign-in on the preview host needs that exact hostname**, not a wildcard:
  `bursyar-git-work-restore-approved-eca994-afghan-hub-s-projects.vercel.app`
  (plus the OAuth client's Authorized JavaScript origins) in the Firebase project
  `afghanistanian-scholarships`. Until then the account panel shows the honest
  notice instead of a failing button.
- **Browser coverage.** The rendered page was reviewed at 1440 px and 390 px in
  three languages. Intermediate widths were verified numerically (no overflow) but
  not photographed; the mobile menu, account menu, document upload, eligibility
  flow and dashboard were not driven end-to-end in a browser here.
- **Workspace left column.** The step-by-step guidance disclosure sits alone in a
  260 px column above two compact rows; it reads as intentional but is the least
  dense area of the page.
- **Dashboard.** The student dashboard was deliberately left as-is; its visual
  language now inherits the shared tokens, but its composition was not redesigned.
- **Branch base was behind the mission branch.** Work started from `4570cbb`,
  before the Motion milestone (`8b63606`) and the OCR/source-intelligence commits.
  The integration merges them; `docs/MOTION-COMPLETION-STATUS.md`,
  `components/motion-primitives/` and `@xyflow/react` exist on the merged branch.
  The redesign keeps the existing scroll-storytelling contracts
  (`.by-story-scene`, `.by-discovery-scene`, view timelines) rather than adding a
  second motion stack. The hero geometry the older milestone measured was
  intentionally replaced, so `tests/hero-geometry.test.js` was removed with the
  arc it asserted.

## 6. Screenshots (this workspace, `artifacts/`, git-ignored)

| File | What it shows |
| --- | --- |
| `after-desktop-1440.png` | Full page, English, 1440 px |
| `after-desktop-1920.png` | Full page, English, 1920 px |
| `after-story-1440.png` | Evidence chapter close-up |
| `after-discovery-1440.png` | Discovery chapter close-up |
| `after-fa-1440.png`, `after-ps-1440.png` | Full page, Farsi / Pashto, RTL |
| `after-fa-390.png`, `after-ps-390.png` | Mobile, Farsi / Pashto |
| `m2-hero.png`, `m2-chain.png`, `m2-story.png`, `m2-opp.png`, `m2-work.png` | Mobile 390 px, section by section |
| `before-*` | The page before this pass |

## 7. How to resume

1. `npm ci && npm test && npm run build`.
2. `npx vite --host 0.0.0.0 --port 3015` (set
   `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS` for the preview host).
3. Open the page, switch language with `#language`, and re-check the screenshots in
   §6 against the current build.
4. For sign-in, complete §4, then verify sign-in, session restore, sign-out and
   cross-account isolation on the preview origin.
