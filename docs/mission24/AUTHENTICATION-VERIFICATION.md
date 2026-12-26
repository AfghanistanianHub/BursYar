# Mission 24 Authentication Verification

Date: 2026-12-21 (UTC)
Baseline: `c4eced64252a003a3484b71758d015b28d2d4562`
Branch: `mission24/functional-remediation`
Implementation commit: `63e9addd039366ae9a53d259fa089b97cdeb9bde` (post-audit fixes; earlier Mission 24 implementation `f53b23d60b69d6215dc8711e5ad566ab39bea01e`)

## Security posture preserved

Mission 24 did **not** weaken mandatory email verification, Firebase token validation, pilot enrollment or deployment protection. No Firebase settings, authorized domains, email templates, pilot claims/allowlists, Render environment variables, Vercel protection settings or `main` were changed. No owned hosted synthetic accounts or pilot claims were created in Mission 24; no disposable public mailbox was used.

## Live infrastructure reconfirmation (2026-12-21T23:13:08Z)

Raw evidence: [evidence/raw/live-recon.json](evidence/raw/live-recon.json).

| Probe | Result |
| --- | --- |
| `GET https://bursyar-release-review.onrender.com/health` | `200`, `ok: true`, build commit `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`, `documentStorage.available: true`, `planStorage.available: true`, `localAssessment.available: true`, Meta disabled (`provider_config_missing`), `deterministicOnly: true` |
| `GET /api/me` with approved Mission 22 origin, no token | `401` `{"error":"Sign in required","code":"unauthorized"}` |
| `PUT /api/profile` with approved Mission 22 origin, no token | `401` `{"error":"Sign in with an approved account","code":"unauthorized"}` |
| `GET /api/me` from `https://evil.example` | `403` `{"error":"Origin denied"}` |
| Mission 24 preview origins (deployment and branch alias) | `GET /api/me` → `403 Origin denied` for both; `PUT /api/profile` → `403 Origin denied`; `GET /health` → `200` (origin middleware covers capability reads as well as writes). Raw probe: [evidence/raw/origin-probe.json](evidence/raw/origin-probe.json) |
| Mission 22 preview alias `/` (unauthenticated) | `302` to `https://vercel.com/sso-api` (Vercel Authentication) |
| Production `GET https://bursyar-api.onrender.com/health` | `200`, commit `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (unchanged, not deployed) |

The review backend accepts a single `BURSYAR_ORIGIN`, still pinned to the Mission 22 preview origin. The Mission 24 protected preview URL is in [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md). Until the owner updates the origin and redeploys the review backend, requests from the Mission 24 preview origins — including `GET /api/me` capability reads and `PUT /api/profile` — receive `403 Origin denied`; `/health` remains `200`.

## Hosted preview verification status

**The actual protected preview could not be executed in Mission 24.** Both the Mission 22 alias and the Mission 24 preview return `302` to Vercel SSO for unauthenticated browser requests. The owner prohibited weakening deployment protection, and no protection bypass was generated or used. In addition, there is no Mission 24-authorized hosted synthetic account with pilot enrollment. The sandbox cannot open the Google OAuth popup to Google's scripts and cannot receive hosted email.

Consequently, the following are **not** claimed as verified on the actual protected preview in Mission 24:

- Hosted email registration, verification email delivery, resend and verification link flow.
- Hosted Google OAuth popup, account picker, authorized-domain behavior and linking.
- Hosted password reset delivery and application.
- Hosted session persistence after browser refresh and browser reopening.
- Hosted student journey on the real preview (see [END-TO-END-RESULTS.md](END-TO-END-RESULTS.md)).

Prior Mission 22 hosted evidence remains valid for Mission 22 scope only: 18/18 hosted API checks with a disposable inbox and 17/17 hosted browser checks through a local preview-style host with a same-origin proxy to the review backend (see `docs/mission22/HOSTED-AUTH-REMEDIATION.md`). It did not cover Mission 24's 50-page PDF flow, page provenance, 48 KB text or review-scoped persistent storage.

## Automated authentication coverage on this branch

The emulator and browser suites below ran against the real Firebase Auth emulator, real frontend/API code and synthetic accounts unless noted. `npm test` is Node-only (no emulator), and `auth-linking-browser.mjs` uses simulated Firebase outcomes while the real linking semantics are proven in `test:auth-emulator`.

| Suite | Result | What it proves |
| --- | --- | --- |
| `npm test` | 1221 tests: 1216 pass, 0 fail, 5 skipped (existing skips) | Includes `tests/mission22-auth-status.test.js` (9 tests): outcome copy keys in EN/FA/PS, bounded timeouts, shared store persistence across subscribers, registration outcomes, sign-in never implying pilot access before server answer, slow capability wait/retry, email verification state precedence, surface contracts |
| `npm run test:emulator` | 58 checks passed (`LOCAL_EMULATORS_WITH_FAKE_MODEL`) | Auth + Firestore emulator baseline flows with fake model; no live Firebase claim |
| `npm run test:auth-emulator` | 40 checks passed (`LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS`) | Real Firebase Auth emulator flows: Google credential account is verified/Google-only and not enrolled until server claim; unverified account refused private writes (`403 email_not_verified`); verification email sent and OOB link verifies; pilot claim enrols only verified account; personal details read/write and cross-account isolation; duplicate email, wrong password, unknown address same outcome, weak password; password reset email, old password stops working, new password opens same UID, used reset link rejected, unknown reset address not distinguished; Google/password collision keeps one UID and no duplicate user; data erase succeeds while sign-in account remains; revoked session token refused with `401` on `/api/profile` and `/api/me`; fresh sign-in after session expiry works |
| `npm run test:auth-browser` | 102 checks, 39 screenshots, 24 axe scans, EN/FA/PS phone + desktop, passed | Browser auth experience: register/sign-in/out, reset dialog, account panel, language switching, dashboard reload after verification, editable display name persist after reload, keep-signed-in opt-in preference stored and used across reload, Google credential simulated through the emulator path, account switching without cross-account contamination, 0 page errors |
| `npm run test:auth-mission22-browser` | 37 checks, 20 screenshots, EN/FA/PS, passed | Mission 22 regression scenarios: registration banner survives remount/verification/sign-in; failed verification email delivery + resend; server-authoritative pilot access; preview-host Google gating inline note without overwriting global action status |
| `node verification/auth-linking-browser.mjs` | 36 checks passed in English and Dari (simulated Firebase outcomes) | Linking prompt/collision recovery screens, redirect fallback, private-link handling; real linking semantics proven in `test:auth-emulator` |
| `npm run test:ai-consent-browser` | 48 checks, 11 screenshots, EN/FA/PS, passed | AI consent states (checking, blocked, signIn, available, consented, withdrawal, backend save/check failure); external AI provider mocked/refused, no external requests |
| `npm run test:mission24-journey` | 21 journey checks passed | Real Auth emulator registration, verification OOB link, server enrollment claim, sign-out, fresh-context email/password sign-in, backend restart and data preservation (see [END-TO-END-RESULTS.md](END-TO-END-RESULTS.md)) |

Raw logs: [evidence/raw/logs/](evidence/raw/logs/) (`test-emulator.log`, `test-auth-emulator.log`, `test-auth-browser.log`, `test-auth-mission22-browser.log`, `test-ai-consent-browser.log`, `auth-linking.log`, `mission24-student-journey.log`, `npm-test.log`).

## Flow-by-flow matrix

| Required flow | Local / emulator status | Actual protected preview status |
| --- | --- | --- |
| Email registration | Verified in Auth emulator + browser suite; visible outcome copy | **Blocked:** preview SSO + no authorized hosted synthetic account; not executed in Mission 24 |
| Email verification | Verified with emulator OOB link; unverified writes refused `403`; dashboard reload after verification verified | **Blocked** (hosted email delivery/link not exercised; prior Mission 22 evidence only) |
| Verification email resend | Verified with failed-delivery simulation + resend action (Mission 22 regression browser, EN/FA/PS) | **Blocked** (no hosted delivery test) |
| Google OAuth sign-in | Emulator Google credential sign-in + simulated Google UI flow + un-enrolled server refusal verified; live Google popup scripts not reachable in sandbox | **Blocked:** Google is gated on preview host unless authorized domain + `VITE_AUTH_AUTHORIZED_HOSTS` are configured; live Google not executed |
| Email/password sign-in | Verified in Auth emulator + browser suite + Mission 24 journey fresh context | **Blocked** (preview SSO + no authorized hosted account) |
| Password reset | Verified in Auth emulator (email, old password invalid, new password same UID, replay rejected, unknown address indistinguishable) and browser reset dialog | **Blocked** (hosted email delivery not tested) |
| Incorrect credentials | Verified in Auth emulator (wrong password and unknown address same outcome) and UI outcome tests | **Blocked** |
| Expired sessions and token refresh | Emulator revokes session token → `/api/profile` and `/api/me` return `401`; fresh sign-in after expiry works; verification check forces fresh ID token (`refreshVerification`). Hosted automatic token refresh not independently probed in Mission 24 | **Blocked** |
| Account linking | Verified in Auth emulator (Google/password collision, one UID, no duplicate record, linked Google opens same account) and linking browser screens EN/FA | **Blocked** (needs hosted Google configuration and account) |
| Session persistence after refresh / browser reopening | Browser suite verifies reload/remount persistence and `bursyar:keep-signed-in` opt-in across reload; Mission 24 journey verifies fresh browser context sign-in sees prior data. A full browser-process close/reopen persistent-profile test was not separately automated locally | **Blocked** (not exercised on actual hosted preview) |
| Sign-out | Verified in browser suites and Mission 24 journey (dashboard hidden, public site restored, fresh context required) | **Blocked** |
| Clear pilot enrollment status | Verified: new accounts report `closed_pilot` / `email_unverified`; server-granted verified claim reports `enrolled: true`; UI never implies enrollment before server answer; unenrolled private writes refused | Live prerequisite blocked: no authorized hosted synthetic enrollment claims granted |
| Recovery from network errors/backend cold starts + visible feedback | Verified via Mission 22 auth status tests + auto-consent state tests: bounded timeouts, explicit outcomes, retry actions, `auth-email-delivery-failed`, `auth-verification-required`, sign-in/wrong credentials/not enrolled/network messages in EN/FA/PS | **Blocked** for live cold-start browser verification on the preview; backend health itself returned 200 after cold start |

## Remaining authentication actions for the owner

1. Provide an authorized reviewer session for the protected preview (SSO) without weakening protection, or run the hosted verification with recorded evidence.
2. Explicitly authorize owner-controlled synthetic hosted accounts and pilot enrollment claims; do not grant access to disposable public mailboxes or real students.
3. Update review backend `BURSYAR_ORIGIN` to the Mission 24 preview origin and deploy the Mission 24 backend commit; then rerun `/api/me`, `/api/profile` 401/403 probes and the hosted student journey.
4. If Google OAuth is required on the preview host: add the exact preview hostname to Firebase Authentication → Authorized domains and to Preview `VITE_AUTH_AUTHORIZED_HOSTS` for this branch; then verify popup, linking and authorized-domain action links on the hosted preview.
5. Record hosted email/verification/reset results with owner-controlled mailboxes; keep the translation review register `PENDING` until fluent reviewers sign off.
