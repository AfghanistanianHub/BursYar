# Mission 54 Admin Studio impact

Admin Studio is a separate system on `work/bursyar-admin-studio` (`1e91743`, PR 199). It is not in the V4 candidate.
**Conclusion: Mission 54 does not break its contract, and no Admin Studio file was changed.**

## The shared contract

Admin Studio reads **no public CSS custom property**. Its review edition applies a published theme and content through
these public selectors:

- Theme: `body`, `#app .hero`, `#app .header`, `#app footer`, `#app p`, `#app button`, `#app h1`, `#app .primary-link`
- Content: `#bx-hero-title`, `.bx-lead`, `.editorial-nav a`, `.bx-footer`, `.logo-mark`, `.hero-copy`

Mission 54 changes no markup, so all of them still resolve. Token names and values are unchanged.

## Configurable and protected values

| Configurable in Admin Studio (validated) | Protected (not exposed) |
| --- | --- |
| Primary, secondary, accent, background, surface, text, border, success, error and button colours | Status meaning: `--ok`, `--bad`, `--warn` and their backgrounds |
| Font per language from a fixed list | Status labels and assessment results |
| Body size 16, 18 or 20; heading, weight, leading, spacing, radius, width | Focus ring, touch-target sizes, reduced motion |
| Layout, header, footer, card and button style from fixed lists | Free-form CSS, scripts and unvalidated values |

Colours must be six-digit hex and pass contrast checks (4.5:1 for text, 3:1 for borders). Mission 54 adds no setting and
loosens no check.

## Verified on a trial merge of both branches

The merge conflicts only in `package.json`, because Admin Studio has that file on one line. The same conflict exists
without Mission 54. It was resolved in a throwaway worktree and not committed.

| Area | Evidence | Result |
| --- | --- | --- |
| Roles, theme and contrast validation, versions, review, publishing, rollback, archive, backup | `admin/studio.test.js` | 10 of 10 pass |
| Draft isolation, publishing, theme on the public page, rollback, Pashto content, fallback to defaults | `admin/edition-check.mjs` on Mission 54 CSS | Pass |
| Studio build | `vite build admin/web` | Pass |
| Studio screens and live preview: 11 modules, three languages, six widths, axe | `admin/browser.mjs`, with one assertion stepped over (below) | 33 of 33 pass |

As written, `admin/browser.mjs` stops at the Audit screen: it expects Tab to land on a control inside the page, and that
screen has none. The same stop occurs with the untouched `316c0d2` styles, so Mission 54 does not cause it. The Dari and
Pashto results come from a scratch copy that logs that assertion instead of stopping; every other assertion was kept.

Firebase-emulator sign-in for Admin Studio was not run.

## Observations for PR 199 (not changed here)

- `success`, `error`, `accent` and `secondary` are validated and saved but not applied to the public page. An editor
  could change them and see nothing happen.
- `#app p{font-size:…!important}` sets every paragraph to 16–20px, including captions and metadata, overriding the
  public type scale.
- The content selector `.editorial-nav a` replaces only the first navigation link.
