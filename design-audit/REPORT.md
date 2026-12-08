# BursYar redesign — final report

Before: `design-audit/before/` (the single long page at `/`, `#/find`, `#/check`, `#/prepare` and `#dashboard`, at 1440, 768 and 375).
After: `design-audit/after/` (9 routes at 1440, 1280, 768 and 375) and `design-audit/after/rtl/` (Dari and Pashto samples).

## Verification

| Check | Result |
|---|---|
| Unit tests (`node --test`) | 725 pass, 0 fail, 5 skipped |
| `npm run build` | passes |
| Horizontal overflow at 375 / 768 / 1280 / 1440 | none, on all 9 routes |
| Lighthouse accessibility | 100 on all 9 routes |
| axe-core (WCAG 2.1 AA and best practice) | 0 violations on all 9 routes, in English and Dari |
| Keyboard | skip link, logical header order, 2px teal focus ring, arrow / Home / End keys on profile tabs, Escape closes the mobile menu and tooltips and returns focus |
| `npm test` overall | exits 1 only because of `scripts/check-research.mjs`: catalogue rows are past their recheck date. This was failing before the redesign and needs a data recheck, not code. |

## Changes per page

**All pages**
- A sticky header with the logo, navigation (Scholarships, Check a source, How it works), a language switcher and Sign in.
- On mobile, the header collapses into a menu drawer.
- A footer with three link columns and the language switcher.
- One small set of tokens: ink navy, a teal accent and AA status colours.
- Type: Newsreader serif headings and Inter for text. Dari uses Vazirmatn; Pashto keeps Noto Naskh Arabic first because it covers the Pashto-specific letters.
- A 1200px container and at most one level of cards.
- lucide icons and chevron disclosures.
- Motion is subtle and switches off when the system asks for reduced motion.

**`/` Landing**
- Hero with a fictional assessment mock.
- Four "how it works" steps.
- Three featured scholarship cards under one caveat banner.
- The three verdicts (Met, Unknown, Not met), trust points and a call to action.
- The sample listings and the stacked tools have moved off this page.

**`/scholarships`**
- One caveat banner.
- Full-width filters: search, country, level, funding and deadline.
- A count, a "Saved only" toggle and sorting.
- A "More filters" section, a "recently checked" card and a 3-column card grid.
- An empty state with a reset action.
- Each card shows flags, country, level, the title (2 lines), provider, a deadline chip, a funding badge, an info tooltip holding every caution, View details, Official source ↗ and Save.

**`/scholarships/:id`** (new)
- The requirements empty state, with an action to check the requirements with BursYar.
- A "Before you rely on this" list with the same cautions as the card.
- A sticky "Key facts" panel (deadline, level, funding, destination, last checked) with the official-source link.

**`/check`**
- One focused panel: link or text, consent, analysis.
- The offline workflow follows it.
- Source digests and ISO timestamps are replaced by localized dates.
- The outside-AI question is folded into a collapsed, clearly labelled optional section.

**`/workspace`**
- A custom 4-step stepper (Profile → Source → Assessment → Next steps) replaces React Flow.
- PathFinder outcomes are grouped by status.

**`/demo`**
- All fictional material lives here: the guided example, the instrument and the sample listings.
- It is labelled fictional throughout.

**`/profile`**
- Accessible tabs: Profile, Scores and Documents.
- Full-width fields.
- Labels now read "Save profile", "Load saved profile" and "Delete profile".
- The document stage badges are readable, and the dropzone has an upload icon, a dashed area and a drag state.

**`/how-it-works` and `/privacy`**
- Plain-language explanations.
- The privacy text describes sign-in persistence accurately: one tab by default, or "Keep me signed in" on a device you control.

**Wording**
- "Meta" became "an AI provider".
- The "refresh token" wording is gone.
- "React Flow", "SHA-256" and raw timestamps no longer appear in the interface.

**RTL**
- Logical CSS properties throughout.
- Directional icons flip.
- English catalogue titles keep LTR shaping but align with the RTL start edge.

**Routing**
- Real paths using the History API.
- Old `#/find`, `#/check` and `#/prepare` bookmarks redirect.
- `vercel.json` serves `index.html` for the page paths.

## Kept unchanged
- Every consent checkbox, the privacy behaviour and the source-verification logic.
- Honesty rules: unknown stays unknown, recorded deadlines are called unconfirmed, and per-row cautions are still shown.
- Lazy mounts and the cross-module events.

## Packages
- Added: `lucide` (icons) and `flag-icons` (country flags on cards).
- Removed: `react`, `react-dom`, `@xyflow/react` and `motion` (29 packages). They only powered the decorative PathFinder map and scroll story.
- Used only for checking, kept out of the project: `axe-core` and `lighthouse`.

## Could not do / limitations
- **Translations:** the Dari and Pashto strings for the new interface (`src/ui/copy.js`) are drafts marked UNREVIEWED. A native speaker should review them.
- **Outside-AI consent:** the consent text still names the provider, Puter, because informed consent requires it.
- **Browser verification scripts:** these are not part of `npm test` and still target the old single-page markup: `verification/browser.mjs` (for example the `#guided-demo > summary` disclosure), `journey-audit.mjs` and `workspace-visual.mjs`. They need updating to the new routes.
- **Research data:** the check (`check-research`) fails until the overdue catalogue rows are rechecked.
- **Unknown paths:** these get Vercel's 404, not the in-app "not found" page. A catch-all rewrite was avoided so `/api` and asset paths keep their current behaviour.

## Suggested next steps
1. Have native speakers review the Dari and Pashto copy.
2. Update the Playwright verification scripts to the new routes.
3. Recheck the overdue catalogue rows.
4. Consider per-route `<title>` and meta descriptions in the server HTML for sharing previews.
