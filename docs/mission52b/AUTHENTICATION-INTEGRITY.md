# Mission 52B — Authentication Integrity

**Date:** 2026-12-28  
**Branch:** `work/mission52b-final-visual-remediation`  
**Final implementation SHA:** `b7d76eb2ad751a43fe2411d5ddfd41d6d55b343a` (follow-ups `25b4bbd`, `b7d76eb` on merge `be9e14d`; final commit changes font fallback CSS and evidence only)  
**Draft PR:** [#207](https://github.com/AfghanistanianHub/BursYar/pull/207) (targets `work/mission34-public-beta-readiness` at `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b`; draft, do not merge)

## Scope and preserved Mission 50 corrections

This reconciliation merged Mission 50 corrective commits into Mission 52B, preserving:

- `5ff9905` — fix(auth): close Mission 50 clearance defects and hosted guard gaps
- `479798c` — docs(audit): record Mission 50 final correction and Mission 52B handoff
- `b8d17a9` — test(auth): allow slower server startup in the final correction diagnostic test
- `af27f5fe` — docs(auth): record observed Vercel and GitHub Actions status for the corrected baseline

The merge commit is `efc45f2`. The code was not deployed, and Firebase, Render, Vercel, AWS, DNS, database configuration and deployment protection were not changed.

## Authentication controls observed in source

| Requirement | Observed implementation | Primary source / test |
|---|---|---|
| Provider allowlist and Google OAuth | Only configured providers are offered (Google via `GoogleAuthProvider` with `prompt: 'select_account'`, plus email/password). Backend rejects unapproved providers (for example `github` returns 401). | `src/auth.js`, `engine/http.js`, `tests/mission50-auth-remediation.test.js`, `tests/mission34-enrollment.test.js` |
| Popup / redirect fallback | Popup sign-in falls back to full-page redirect for `auth/popup-blocked` and `auth/operation-not-supported-in-this-environment`. A secondary popup Auth instance isolates a late Google answer so it cannot replace a newer main Auth session. Redirect errors and pending Google credentials are preserved across remounts. | `src/auth.js`; A49-02, A49-03, A49-15 in `tests/mission50-auth-remediation.test.js`; `verification/mission50-auth-emulator-browser.mjs` |
| Registration | Email and password fields appear before optional name fields. Duplicate-address registration feedback is neutral and localized in EN/FA/PS. | `src/sign-in-action.js`, `src/auth-copy.js`; M52-08 test, A49-20 test; Auth emulator browser scenario and 3-browser matrix |
| Email verification | Backend requires `email_verified === true` for every provider; unverified accounts get 403 `email_not_verified` on every private route. Resend uses a shared cooldown, quotas are throttled and not retried automatically, and cooldown hides resend without misreporting a failed check. Verification errors are visible inside the verification box without duplicate generic outcomes. | `src/auth.js`, `src/auth-status.js`, `engine/http.js`; A49-09/A49-14/A49-16 tests; `tests/mission52b-auth.test.js`; emulator browser scenarios |
| Password recovery | Reset requests use the same cooldown for known and unknown addresses (enumeration-safe). Recovery errors are localized; popup recovery, email limits and localized feedback have dedicated emulator coverage. | `src/auth.js`, `src/auth-copy.js`; C50-04 test; `verification/auth-feedback-browser.mjs` |
| Account switching / linking | Pending Google credential is consumed only for real link outcomes; linking failures are reported separately and transient failures keep the credential. Late auth events do not reset panel memory or rebuild a filled form. Late background checks apply only to the exact account checked. | `src/auth.js`, `src/main.js`; A49-02, A49-12 in `tests/mission50-auth-remediation.test.js`; C50-02, C50-03 in `tests/mission50-final-correction.test.js`; `verification/auth-linking-browser.mjs` |
| Session handling | Browser-session persistence by default; "keep me signed in" opt-in. Cross-tab sign-out/account-switch rules apply only when the sharing tab shows the same account; independent non-persisted sessions stay intact. Focus/visibility recheck covers session changes. Merged DOC-01/DOC-02 work also made `src/main.js` dispatch `bursyar:identity` on sign-in after sign-out so account-scoped panels reload. | `src/auth.js`, `src/main.js`; A49-04 test; `verification/mission50-auth-emulator-browser.mjs`; merged-head auth rerun |
| Enumeration resistance | Sign-in, registration and recovery feedback uses neutral, generic localized wording; known and unknown reset addresses share the same cooldown; forgot-password and verification flow responses do not disclose account existence. | `src/auth-copy.js`, `src/auth-status.js`, `src/auth.js`; `tests/mission50-auth-remediation.test.js`, `tests/mission52b-auth.test.js` |
| Private-route authorization | Server-authoritative checks on every private route: unauthenticated/disabled/foreign/anonymous/github/no-email tokens get 401 or 403 as specified, independent of client state. Backend `verifyEmail` fails closed when `FIREBASE_WEB_API_KEY` is missing. | `engine/http.js`, `engine/verify-email.js`; `tests/mission34-enrollment.test.js`, A49-09 test |
| Hosted build guard / preview boundary | Hosted Vercel/Render builds refuse `local`; an environment label cannot be relabelled; production and preview configurations fail closed when required values are missing or mismatched. `scripts/build.mjs` runs the guard. Preview hosts rewrite `/api` and `/health` to the isolated review backend; only the production hostname rewrites to production. No deploy step exists in `.github/workflows/web-checks.yml`; `render.yaml` has `autoDeploy: false`. | `scripts/build.mjs`, `vercel.json`, `render.yaml`, `.github/workflows/web-checks.yml`; `tests/mission50-auth-remediation.test.js`, `tests/mission50-final-correction.test.js`, `tests/rc-preview-routing.test.js` |

## Mission 52B auth UX fixes preserved

- Inline sign-in errors near the relevant controls with alert semantics, generic copy, retained email and password-field security; visible feedback for unverified-account actions.
- Transient success banners clear on later navigation; durable verification/enrollment states remain.
- Blocked-account dashboard and auth messages are complementary and keep the denial reason explicit.
- Account dialog has a Tab/Shift+Tab focus trap; Escape closes the dialog and returns focus to the account summary (observed in all 72 matrix combinations).
- Email addresses are isolated LTR and long addresses wrap without character loss in RTL.
- Added `identityEndsSession` to auth mocks in `verification/mission52b-dashboard-browser.mjs` and `verification/mission52b-document-loss-browser.mjs` so the auth-feedback surface test sees all `src/auth.js` exports.

## Verification observed

| Check | Environment | Observed result |
|---|---|---|
| Full `npm test` | Node | 1572 tests, 1567 pass, 0 fail, 5 skipped (includes Mission 50 auth remediation/final correction, Mission 52B auth, Mission 48, and auth-feedback surface checks; merged DOC work included) |
| `npm run validate:auth-env` | Node | exit 0, auth environment contract checks passed |
| `npm run test:mission52b-auth` (Chromium) | Local Firebase Auth emulator `demo-bursyar` | 4 scenarios, 130 checks pass, 0 fail; rerun also passed 130 checks on merged head |
| `npm run test:mission52b-auth` (WebKit) | Local Firebase Auth emulator | 4 scenarios, 130 checks pass, 0 fail; rerun also passed 130 checks on merged head |
| `npm run test:mission52b-auth` (Firefox) | Local Firebase Auth emulator | 4 scenarios, 130 checks pass, 0 fail after test-only fix: Firefox `innerText` strips bidi isolate characters, so `RTL_EMAIL` now checks DOM `textContent` for LRI/PDI and `innerText` for every visible email character (`/tmp/auth52b-firefox-rerun.log`); merged-head rerun also passed 130 checks |
| `npm run test:mission50-auth` | Auth emulator | Chromium: 11 scenarios, 104 checks pass, 0 fail; merged-head rerun also 11/104 pass |
| `BROWSER=webkit npm run test:mission50-auth` | Auth emulator | WebKit: 11 scenarios, 104 checks pass, 0 fail; merged-head rerun also 11/104 pass |
| `npm run test:mission50-csp` (Chromium and WebKit) | Local build server | Chromium 22 checks, 0 CSP violations; WebKit 22 checks, 0 CSP violations; exit 0 each; merged-head reruns also pass |
| Auth linking / feedback suites | Auth emulator | `test:auth-linking`: 3 scenarios, 40 checks pass; `test:auth-feedback`: 3 scenarios, 27 checks pass |
| Mission 22 auth regression, Mission 33 email delivery, auth experience axe suite | Auth emulator | Mission 22: 37 checks, 20 screenshots, passed; Mission 33 email: 58 checks, passed; auth experience: 105 checks, 24 axe scans, 39 screenshots, passed |
| Final auth/dashboard matrix | 3 browsers × EN/FA/PS × 320–1920 px, 24 combos per browser | 819/819 checks pass per browser: sign-in/create/recovery dialog fit, heading spacing, text floor, touch targets, Tab trap, Escape close with focus on summary, long-email isolation, dashboard/nav/skip-link/reflow |
| Fresh CI on final implementation `b7d76eb` | GitHub Actions push and pull_request | All four workflow runs passed (`52265671609`, `52265671692`, `52265681713`, `52265681657`), including `verify`, `emulator`, `auth-webkit` and `scan-webkit`; see `VERIFICATION-RESULTS.md` and `INDEPENDENT-REVIEW-HANDOFF.md`. `b7d76eb` does not change authentication code; local auth emulator reruns were executed on merged head `25b4bbd`. |

## Limitations — not verified

- **Hosted authentication and live staging were not tested.** All auth evidence is local Auth emulator or unit-level; it is not hosted acceptance.
- **Real devices and screen readers were not tested.** Live-region announcement quality/keyboard speech remain pending.
- **Firefox** auth emulator coverage is recorded above where run; desktop WebKit on Linux is not iOS Safari.
- **Protected preview / deployment protection:** recorded owner confirmation (`docs/mission48/OWNER-ACTIONS.md` OA-01) remains the basis; no fresh Vercel/AWS API query was possible in this workspace. One historical legacy Amplify URL remains an owner follow-up and is not claimed secure. Deploy settings were not changed.
- Human translation review of auth strings remains `PENDING_HUMAN_REVIEW` in `docs/TRANSLATION-REVIEW.json` (553 pending rows including merged DOC-01/DOC-02 strings).
