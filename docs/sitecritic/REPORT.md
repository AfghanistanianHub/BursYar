# SiteCritic report verification (2026-12-31)

Source report: https://www.sitecritic.ai/report/1e1bf52e-a67c-4346-b71d-3063b9008561

## 1. What SiteCritic actually audited

The report says it analyzed `staging.borsiyeh.com` on December 31, 2026. An unauthenticated probe of `https://staging.borsiyeh.com/` on the same day returned:

```
HTTP/2 302
location: https://vercel.com/sso-api?url=https%3A%2F%2Fstaging.borsiyeh.com%2F&nonce=...
server: Vercel
set-cookie: _vercel_sso_nonce=...; Max-Age=3600; Path=/; Secure; HttpOnly; SameSite=Lax
```

The report describes a Vercel account login screen: GitHub, Google, Claude, SAML and Passkey buttons, a "Sign Up" link, and Vercel's own bottom "Terms" and "Privacy Policy" links. BursYar has none of those sign-in providers. **SiteCritic audited Vercel's Deployment Protection login screen, not BursYar.** Deployment protection was not changed or disabled.

## 2. Candidate baseline

- Approved V4 candidate: `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b` (`work/mission34-public-beta-readiness`, PR #195 head).
- This branch was fast-forwarded to that exact commit before any edit.
- The candidate already has legal links in `src/home-shell.js` (footer Trust column) and in the account dialog (`src/account-panel.js`, create-account mode). They were kept, not duplicated or removed.

## 3. Finding status

| SiteCritic finding | Status | Evidence |
| --- | --- | --- |
| Clarify Email Login Flow | **Fixed** (on BursYar) | SiteCritic's text targeted the Vercel SSO screen. BursYar's real flow has no magic link, so the dialog now shows accurate, mode-specific guidance under the email field: sign-in explains the email + password step and points to the reset link; account creation explains that a verification link follows; reset keeps its own intro. English, Dari and Pashto copy added in `src/auth-copy.js`; rendered with `aria-describedby` in `src/account-panel.js`. No magic-link wording appears. |
| Enhance Footer Link Accessibility | **Already Compliant** | SiteCritic measured Vercel's protection screen, so its finding is a false positive for BursYar. The V4 candidate's footer and account-dialog legal links already pass WCAG AA in default, hover and keyboard-focus states, measured from computed styles in Chromium (table below). |

## 4. Measured contrast (computed styles, Chromium 159)

| Link and state | Foreground | Background | Ratio | Minimum | Result |
| --- | --- | --- | --- | --- | --- |
| Footer Privacy Policy / Terms, default | `#2b3947` | `#f5f2ec` | 10.56:1 | 4.5:1 | Pass |
| Footer Privacy Policy / Terms, hover | `#1e3a5f` | `#f5f2ec` | 10.29:1 | 4.5:1 | Pass |
| Footer legal link, keyboard focus text | `#2b3947` | `#f5f2ec` | 10.56:1 | 4.5:1 | Pass |
| Footer legal link, keyboard focus ring (2px) | `#16304f` | `#f5f2ec` | 11.97:1 | 3:1 | Pass |
| Footer bottom bar small text | `#616d78` | `#f5f2ec` | 4.74:1 | 4.5:1 | Pass |
| Account dialog Privacy Policy / Terms, default and hover | `#16304f` | `#fffefb` | 13.26:1 | 4.5:1 | Pass |
| Account dialog legal link, keyboard focus text | `#16304f` | `#fffefb` | 13.26:1 | 4.5:1 | Pass |
| Account dialog legal link, keyboard focus ring (3px) | `#3158d8` | `#fffefb` | 5.92:1 | 3:1 | Pass |
| New email guidance hint | `#59646f` | `#fffefb` | 5.99:1 | 4.5:1 | Pass |

## 5. Real-browser verification

Script: `verification/sitecritic-auth-legal-browser.mjs`

Matrix: English, Dari, Pashto at mobile 390x844, tablet 768x1024 and desktop 1280x900 (9 combinations). Each combination checks:

- mode-specific email guidance, `aria-describedby` wiring, hint placement and contrast;
- no magic-link wording, Google sign-in, password field, password recovery and reset intro;
- footer and account-dialog legal links: default, hover and keyboard-focus contrast, and focus-ring contrast;
- document and dialog direction (RTL for Dari and Pashto), email input stays LTR;
- axe-core WCAG 2.0/2.1/2.2 A and AA scan of the sign-in, create and reset dialogs (zero violations);
- keyboard open/close, Escape returns focus to the trigger, Tab stays inside the modal, Tab reaches legal links, Enter opens the linked policy page;
- dialog and footer overflow, viewport bounds and clipped controls.

| Label | Checks | Passed | Failed |
| --- | --- | --- | --- |
| Before (`316c0d2`) | 621 | 504 | 117 (all: email hint missing) |
| After | 621 | 621 | 0 |

Additional checks:

- `node --test tests/auth-email.test.js tests/design-system.test.js tests/mission34-copy.test.js tests/auth-feedback-surface.test.js`: 29 passed, 0 failed.
- `node verification/auth-feedback-browser.mjs`: 24 localized sign-in feedback cases passed.
- `npm run build`: passed.

## 6. Evidence files

- `before/results.json`, `after/results.json`: full per-check results.
- `before/` and `after/`: screenshots (sign-in, create-account and footer) for selected languages and widths. No visual difference exists for the footer legal links because they were already compliant.

## 7. Preview and PR

- Draft PR: https://github.com/AfghanistanianHub/BursYar/pull/210 (base `work/mission34-public-beta-readiness`, draft, not merged).
- Tested code commit: `5223d5ae5fd18227839e005e8e9ec2b1659bd838`.
- Protected preview URL (Vercel Deployment Protection unchanged; unauthenticated request returns 302 to `vercel.com/sso-api`): https://bursyar-git-freebuff-ebd4afc1ba65c-5136c1-afghan-hub-s-projects.vercel.app
- CI note: the `verify` job stops at `npm audit --omit=dev` because of a new moderate advisory in the existing `glob`/`minimatch` dependency chain. Dependencies were not upgraded; `npm run build` and `npm run release:check` pass locally.
