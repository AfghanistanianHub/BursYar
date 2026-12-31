# Accessibility report

Standard: WCAG 2.2 AA. The 44×44px product target is stricter than the standard and is reported separately. This is not a conformance claim: no screen reader or real assistive technology was used.

## Confirmed failures

| Success criterion | Finding | Scope |
|---|---|---|
| 1.4.11 Non-text contrast (AA) | BY-01: field borders 1.50–1.68:1, needs 3:1 | Every form, all languages and engines |
| 2.4.7 Focus visible (AA) | BY-03: in forced colours, focus changes only a 1px border from black to near-black | Text fields and selects; emulated in Chromium |

## Improvements that are not WCAG AA failures

| Finding | Why it is not a failure |
|---|---|
| BY-09 focused chapter link is partly cut off | 2.4.11 only fails when the item is entirely hidden |
| BY-11 h1 to h3 on `/find` | Best practice; headings are still marked up correctly |
| BY-12 3px overflow at 200% text, English | No content or function is lost |
| BY-13 controls under 44px | All meet the 24px rule or fall under its inline exception, except one 107×21px dashboard link whose spacing exception was not checked |
| BY-14 11px text | No minimum size in WCAG; text contrast passes axe |

## What passed

| Area | Result | Where |
|---|---|---|
| axe, WCAG A and AA rules | 0 violations in 144 page scans and 78 state scans | Chromium, EN / FA / PS |
| Page structure | One h1 per page; language and direction set | All pages, 3 engines |
| Keyboard | Every stop reachable, visible and indicated (BY-09 aside) | 4 public pages; dashboard and account |
| Mobile menu | Escape closes it and focus returns to the button | 390px |
| Account dialog | Focus stays inside; errors are linked and receive focus | 320 to 1440px |
| Reflow | No horizontal scroll at 320px | All pages, 3 engines |
| Text spacing | No overflow with WCAG spacing applied | 4 public pages, 390px |
| Reduced motion | No animation running | Home |
| Consent checkboxes | Clickable labels extend the 24px box | Documents, profile |

## Dari and Pashto

Layout mirrors correctly, English titles and emails keep their own direction, and dates use local calendars and digits. Four defects affect only these languages: BY-04 (counter order), BY-07 (bullet outside its panel), BY-08 (Western digits), and the larger share of BY-09 in Pashto. **Wording was not reviewed.** Strings marked UNREVIEWED in the code still need a fluent speaker; nothing in this audit approves them.

## Still to verify

- NVDA or TalkBack with Dari and Pashto voices, and VoiceOver on iOS.
- Real Windows High Contrast.
- Browser zoom at 400% on a real device.
- Announcements while OCR runs.
