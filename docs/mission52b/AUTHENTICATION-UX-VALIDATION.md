# Mission 52B — Authentication UX Validation

> **UPDATED BY FINAL RECONCILIATION (2026-12-28):** See `AUTHENTICATION-INTEGRITY.md` and `VERIFICATION-RESULTS.md` for final auth integrity, counts and limitations. The 129-check counts below are historical; the final Mission 52B auth suite reports 130 checks per browser in Chromium and WebKit, with Firefox coverage updated for `innerText` bidi-control stripping. Hosted auth, real devices and screen readers remain unverified.

**Date:** 2026-12-28  
**Related findings:** M52-03, M52-05, M52-07, M52-08, M52-14, M52-23  
**Related files:** `src/sign-in-action.js`, `src/auth-copy.js`, `src/auth-status.js`, `src/account-panel.js`, `src/main.js`, `src/ltr-isolate.js`, `src/mission52b-auth.css`, `verification/mission52b-auth-browser.mjs`.

## Security boundaries preserved

Mission 48–50 authentication protections were kept: provider allowlists, email verification, pilot enrollment, session handling, generic enumeration-safe error messages, password field security and server-authoritative access. No Firebase configuration, auth domain, emulator-to-production rule or deployment protection was changed. Mission 50 regression checks (`tests/`, `verification/mission50-auth-emulator-browser.mjs`, `verification/mission50-csp-browser.mjs`) remained passing.

## UX changes

### M52-03 — Inline sign-in error visibility

- Rejected sign-in feedback is rendered in an error region directly next to the relevant email/password controls, not only at the top of the page.
- Uses error styling and accessible announcement semantics (`role="alert"` / live region, associated description), visible at 320, 360, 390 and 430 px.
- Invalid credentials, throttling, network failure and unauthorized-domain errors were tested separately and each displays the appropriate generic, enumeration-safe localized message.
- Entered email and focus are preserved; password fields keep secure defaults and clear/show behavior from Mission 50.
- Signed-in unverified accounts show specific resend/check action errors visibly inside the verification box (`.bx-auth-verify-feedback`) instead of hiding them in a visually hidden live region.

### M52-05 — Transient success notices clear on navigation

- Short-lived success confirmations (for example sign-in or saved-state toasts) clear after a later navigation or hash change.
- Actionable, durable states stay: unverified-email guidance, verification resend, pilot/enrollment status and signed-in account controls.
- The clearing logic lives in `src/auth-status.js` and is covered by unit and emulator browser tests.

### M52-07 — Duplicate blocked-account messages consolidated

- Blocked-account dashboard panel and authentication banner now carry complementary, non-duplicated copy.
- Both still state the denial reason explicitly (for example not enrolled in the closed pilot, or unverified); no reason was hidden.
- Duplicate verification outcome banners are suppressed.

### M52-08 — Registration field priority

- Account creation shows email and password first; optional name fields follow.
- Keyboard focus order and labels follow that priority; existing password managers and autocomplete semantics remain.

### M52-14 — Account heading spacing and duplicate verification errors

- Account heading spacing corrected in `src/mission52b-auth.css`.
- Duplicate generic verification error outcomes are consolidated into one visible verification box; the specific action error (still unverified, throttling, unauthorized email domain) is visible inside that box and no duplicate generic outcome block is drawn.

### M52-23 — Email isolation in RTL

- Email addresses are wrapped in LTR isolation using `src/ltr-isolate.js` (Unicode isolate characters plus CSS isolation), preserving every character.
- Long addresses wrap inside the viewport in Persian and Pashto at 320 px and wider, without horizontal overflow or truncation.
- Evidence screenshots: `docs/mission52b/evidence/after/auth/fa-320-long-email.png`, `docs/mission52b/evidence/after/auth/ps-320-long-email.png`, `docs/mission52b/evidence/after/auth/en-320-create-order.png`, `en-390-domain-error.png`, `en-390-navigation-guidance.png`, `fa-430-signin-error.png`, `en-320-signin-error.png`.

## Verification observed

### Mission 52B auth emulator browser suite

Command (run with the local Firebase Auth emulator, test project `demo-bursyar`, config `firebase.emulator.json`):

```bash
source /tmp/pw-env.sh
npm run test:mission52b-auth
```

| Browser | Scenarios | Checks | Result |
|---|---|---|---|
| Chromium | 4 | 129 | 129 pass, 0 fail |
| WebKit | 4 | 129 | 129 pass, 0 fail |

Scenarios include invalid credentials, throttled requests, network failure, unauthorized email domain, inline error placement at 320/360/390/430 px, transient success clearing after navigation, durable verification/enrollment states, blocked-account denial reason, registration field order, heading spacing, duplicate verification suppression and long-email RTL isolation.

### Related existing suites observed

| Suite | Observed result |
|---|---|
| `node verification/mission50-auth-emulator-browser.mjs` | 10 scenarios, 98 checks pass |
| `node verification/mission50-csp-browser.mjs` | exit 0, 0 CSP violations (rerun against final build) |
| `node verification/auth-linking-browser.mjs` | 3 scenarios, 38 checks pass |
| `node verification/auth-experience-browser.mjs` | 105 checks pass, 24 axe scans, 39 screenshots |
| `node verification/mission22-auth-regression-browser.mjs` | 37 checks pass, 20 screenshots |
| `node verification/mission27-hosted-functional-browser.mjs` | 67 checks pass, 17 screenshots |
| `node verification/mission34-public-beta-browser.mjs` | 88 checks, 30 axe scans, 0 violations |
| `tests/mission22-auth-status.test.js`, `tests/mission27-regressions.test.js`, `tests/firebase-account-check.test.js`, `tests/review-pilot-policy.test.js`, `tests/review-pilot-integration.test.js` | pass in full `npm test` |

Evidence screenshots are in `verification/artifacts/auth/` (39 files) and the selected stills in `docs/mission52b/evidence/after/auth/` (7 files).

## Pending — not verified

- **Hosted authentication** against live Firebase/production auth domains was not run; all auth evidence is local emulator evidence.
- **Firefox** auth browser checks were not run (binary unavailable).
- **Real devices** and **screen readers** were not tested.
- Human translation review of auth copy remains pending in `docs/TRANSLATION-REVIEW.json`.
