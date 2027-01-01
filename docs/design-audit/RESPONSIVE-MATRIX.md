# Responsive matrix

**648 page loads were measured**; every one is a row in `responsive-matrix.csv` (page × language × viewport × browser). A further 87 interface-state checks are listed below. Cells show passed / tested.

## Widths and browsers

| Browser | Widths tested | Languages | Pages |
|---|---|---|---|
| Chromium | 320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280, 1440, 1920 | EN, FA, PS | 6 signed out, 6 signed in |
| Chromium landscape | 667×375, 844×390, 1024×768 | EN, FA, PS | 4 pages: check, find, home, prepare |
| Firefox 162.0.2 | 320, 390 (in a frame), 500, 768, 1440 | EN, FA, PS | 6 signed out |
| WebKitGTK 2.52.6 | 320, 390 (in a frame), 447, 768, 1440 | EN, FA, PS | 6 signed out |

Firefox and WebKitGTK would not shrink their windows to 390px, so the narrow widths were measured in a same-origin frame and the true window widths (500 and 447) are reported.

## Results by page

| Session | Page | Loads | No overflow | axe WCAG A/AA | Field contrast | Heading order | No console errors |
|---|---|---|---|---|---|---|---|
| signed out | home | 75 | 75/75 | 12/12 | 75/75 | 75/75 | 63/63 |
| signed out | find | 75 | 75/75 | 12/12 | 0/75 | 0/75 | 63/63 |
| signed out | check | 75 | 75/75 | 12/12 | 0/75 | 75/75 | 63/63 |
| signed out | prepare | 75 | 75/75 | 12/12 | 0/75 | 75/75 | 63/63 |
| signed out | privacy | 66 | 66/66 | 12/12 | 66/66 | 66/66 | 54/54 |
| signed out | terms | 66 | 66/66 | 12/12 | 66/66 | 66/66 | 54/54 |
| signed in | dashboard | 36 | 36/36 | 12/12 | 36/36 | 36/36 | 36/36 |
| signed in | documents | 36 | 36/36 | 12/12 | 0/36 | 36/36 | 36/36 |
| signed in | saved | 36 | 36/36 | 12/12 | 36/36 | 36/36 | 36/36 |
| signed in | assessments | 36 | 36/36 | 12/12 | 0/36 | 36/36 | 36/36 |
| signed in | verifications | 36 | 36/36 | 12/12 | 0/36 | 36/36 | 36/36 |
| signed in | account | 36 | 36/36 | 12/12 | 0/36 | 36/36 | 36/36 |

axe does not test border contrast (BY-01), so a page can pass axe and fail that column.

## Interaction checks (Chromium, EN / FA / PS)

| Check | Viewports | Result | Evidence |
|---|---|---|---|
| Tab order: every stop visible and with an indicator, 4 public pages | 390, 1440 | Pass, except the clipped chapter link (BY-09) | data/interact_*.json, fix2-*.json |
| Tab order, dashboard and account | 390, 667×375, 1440 | Pass | data/verify-*.json |
| Mobile menu: open, Escape, focus return | 390 | Pass | data/interact_*.json |
| Account dialog: fit, focus containment, linked errors | 320, 390, 667×375, 1440 | Pass | data/interact_*.json |
| 200% text, 4 public pages | 390 | Pass, except EN home by 3px (BY-12) | data/interact_*.json |
| WCAG text spacing, 4 public pages | 390 | Pass | data/interact_*.json |
| Reduced motion, home | 1440 | Pass: 0 running animations | data/interact_*.json |
| Forced colours, field focus | 390, 1440 | Fail (BY-03) | data/verify-*.json, extra-*.json |

## Interface states (Chromium, 390 and 1440, EN / FA / PS)

All 87 loaded with no overflow. 78 were scanned with axe: 0 violations.

| State | Result |
|---|---|
| Filters open; no results | Pass |
| Password recovery form and confirmation | Pass |
| Wrong password | Pass |
| Email not verified | Pass |
| Signed-out visitor opens the dashboard | Pass: sign-in dialog opens |
| Dashboard loading; service unavailable | Pass: clearly different from each other |
| Unsupported file | Pass |
| Real OCR of a synthetic image: running and review | Works; layout defects BY-06, BY-07 |
| Saved document review | Pass; numeral defect BY-08 |
| Invalid source address on /check | Pass |
| Documents in landscape, 667×375 | BY-10 |

## Not tested

- The protected staging site itself. It redirects to Vercel sign-in, which was left in place.
- Real phones, Safari on macOS or iOS, and real Windows High Contrast.
- Screen readers. Names, roles and errors were checked in code and by axe only.
- Signed-in pages, axe, zoom and states in Firefox and WebKitGTK; signed-in landscape beyond the spot checks above.
- Real Google sign-in, real emails, and saving or completing a source analysis with a live AI provider.
- An application plan or saved list with content; only the empty states were seen.
- True browser zoom at 400%. 320px reflow was tested as the usual equivalent.
- A separate scholarship detail page: none was found. Cards link to the official source.
