# Mission 22: Hosted Authentication Remediation

Date: 2026-12-21
Branch: `security/mission22-hosted-auth-remediation`
Baseline: `3ab48cf1f4e1f3b47d33d4775d9a5fb2cc8fa8ea`
Code commit: `cba6f2a3f444b56cf54dbaa990ad607da8f7a325`
Draft PR #188 / Mission 21 branch: untouched

## Incident

On the Mission 21 hosted preview, registration produced no visible confirmation or next step, and sign-in produced no visible result. The failure was in the browser auth feedback path, not in Firebase email/password delivery or backend token validation.

## Root causes found

1. **One-shot `memory.flash` status.** The account panel stored outcomes in an in-memory `memory.flash` value. A dashboard mount or account-panel remount consumed or cleared it before a user could read it. Outcomes also disappeared on language changes.
2. **Unhandled auth outcomes.** Registration with a failed verification email (`createdEmailFailed`) produced no message and no resend action. Sign-in did not map email-not-verified, wrong credentials, closed pilot or unreachable backend to a persistent visible outcome. The account panel had no bounded timeout or retry action.
3. **Preview host gating polluted global status.** On a host outside `VITE_AUTH_AUTHORIZED_HOSTS`, Google sign-in gating wrote into the shared action status and could overwrite an email action's feedback instead of keeping inline guidance local.
4. **Async auth state races and menu state.** `onAuthStateChanged` / `refreshPilotAccess` races could complete after a remount and drop the pending notice. The account menu also stayed open after leaving the dashboard.
5. **Hosted build configuration confirmed.** The Vercel preview build received only `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_AUTH_DOMAIN`. `VITE_AUTH_AUTHORIZED_HOSTS` is preview-scoped to branch `work/restore-approved-ai-studio-hero` only, so the Mission 22 preview host correctly gates Google sign-in and shows inline guidance. Email/password works on the preview origin.

## What changed

- **Shared status store** (`src/auth-status.js`): notice code, action, capability, busy flag and expiry live outside component memory. Persisted renderer (`describeAuthOutcome`) produces EN, FA and PS copy for every required outcome; a language switch re-renders the same state. Includes `withTimeout`, `AUTH_ACTION_TIMEOUT_MS = 20000` and `AUTH_SLOW_MS = 8000`.
- **Persistent visible banner** (`src/student-dashboard.js`): `#auth-banner` lives directly under the dashboard title, outside the account panel and menu. It subscribes to the shared store, survives account-panel remounts and language switches, and resets only on an explicit auth transition or dismiss. Leaving the dashboard closes the account menu.
- **Account panel** (`src/account-panel.js`, `src/account-security.js`, `src/sign-in-action.js`, `src/auth-email.js`, `src/main.js`): every auth action sets a loading/busy state, has a bounded timeout, and sets an explicit outcome code. Failed verification-email delivery shows a persistent error and a **Resend verification email** action. Backend/capability failures show a retry action. Verification checks force a fresh ID token (`refreshVerification`).
- **Server-authoritative pilot access** (`src/auth.js`, `src/main.js`): `getAccountCapability` returns `status` and `reason`; 401 means `enrollment: 'unknown'` with `unauthorized`, other non-OK responses mean `unreachable`/`backend`. Firebase sign-in success never sets `enrolled`; only a server `/api/me` response with `enrolled: true` does. The UI shows "Sign-in successful" together with "Account not enrolled in the pilot" for signed-in, unenrolled accounts. Server refusals (`email_unverified`, `account_not_enrolled`) remain enforced by the backend.
- **Localized copy** (`src/auth-copy.js`, `src/auth-status.js`): EN, FA and PS for registration success, verification email sent, delivery failed + resend, verification required, account verified, sign-in successful, incorrect credentials, not enrolled in pilot, network/backend error, password reset requested, loading, slow request and retry. New FA/PS strings remain flagged `UNREVIEWED pending fluent human review`.
- **Inline preview-host note** (`src/account-panel.js`, `src/design-system.css`, `src/student-dashboard.css`): Google gating guidance on an unauthorized host is rendered inline in the account panel (`.bx-auth-host-note`) and no longer overwrites the global action status.
- **Regression coverage**: `tests/mission22-auth-status.test.js` (9 unit tests), `verification/mission22-auth-regression-browser.mjs` (37 browser checks, 20 screenshots), `package.json` script `test:auth-mission22-browser`, and a CI step in `.github/workflows/web-checks.yml`.

## Visible outcome map

| Requirement | Outcome code / behaviour |
| --- | --- |
| Registration successful | `auth-registration-success` banner persists under dashboard title; visible without opening the menu |
| Verification email sent | `auth-verification-sent`; shown with the registration outcome and re-rendered after remount/language switch |
| Verification email delivery failed, with resend | `auth-email-delivery-failed`; persistent error plus Resend action; account stays unverified until the link is opened |
| Email verification required | `auth-verification-required`; from server refusal or unverified sign-in; includes verification-email resend/check action |
| Account verified | `auth-account-verified`; only after fresh ID token + server acceptance; shows server-confirmed enrollment state separately |
| Sign-in successful | `auth-sign-in-success`; loaded only after Firebase sign-in, then capability check resolves; never implies pilot enrollment |
| Incorrect credentials | `auth-invalid-credentials`; mapped from Firebase `auth/invalid-credential`, `auth/wrong-password`, `auth/user-not-found` |
| Account not enrolled in pilot | `auth-not-enrolled`; shown alongside Sign-in successful when `/api/me` returns `enrolled: false` (for example `closed_pilot`) |
| Network or backend error | `auth-backend-error`; bounded timeout and retry action; retries re-run the failed action |
| Password reset requested | `auth-password-reset-requested`; shown after Firebase accepts the reset email; delivery-failure errors stay visible |

## Hosted verification

Hosted verification used the production build, the real Firebase project `afghanistanian-scholarships`, and the real Render review backend `https://bursyar-release-review.onrender.com` (health `ok`, commit `fbf4ab65…`, storage and local assessment available). No emulator was involved in the hosted checks.

- **Hosted API verification: 18/18 checks passed** (`evidence/raw/hosted-api-verification.json`). Covered synthetic registration with a disposable inbox, verification email delivery (`noreply@afghanistanian-scholarships.firebaseapp.com`, subject `Verify your email for BursYar`), password reset email delivery, wrong-credentials rejection, unverified `/api/me` → `email_unverified` / `enrolled: false`, `/api/profile` → 403 `email_not_verified`, invalid and anonymous tokens → 401, oobCode application, verified `/api/me` → `closed_pilot` / `enrolled: false`, and `/api/profile` → 403 `account_not_enrolled`.
- **Hosted browser verification: 17/17 checks passed, 7 screenshots, 33 proxy calls, 0 page errors** (`evidence/raw/hosted-browser-verification.json`). Covered the real preview-style host, inline Google note without status pollution, real registration → persistent banner visible without opening the menu, loading state observed, real verification email delivered and applied → Account verified → server refusal (not enrolled), sign-out, wrong credentials, hosted sign-in → dashboard with closed menu and visible Sign-in successful + not enrolled (no false enrolled claim), and sign-out.

The sandbox cannot open the Vercel preview in a browser because protection redirects to Vercel SSO (`302` to `vercel.com/sso-api`). Hosted browser verification therefore ran the production build on a local preview-style host (`http://preview.m22.test:<port>`) with a same-origin proxy to the Render backend. The proxy strips the browser `Origin` header because the review backend rejects tested origins with `403 Origin denied`; GET `/api/me` works without `Origin`. See [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md) for the owner smoke gate, the preview URL and the backend origin limitation.

## Synthetic identities

Only synthetic identities with disposable inboxes were used. They were not granted pilot access and no claims or allowlists were changed. No passwords, inbox credentials or tokens are stored in this repository or in the evidence files.

- One earlier hosted synthetic account was registered but its verification link was not opened (the disposable inbox login normalized a dot out of the local part). It remains unverified and `/api/me` returns `enrolled: false`; no access exists.
- One hosted synthetic account was verified in the API check and one in the hosted browser check. Both were server-classified `closed_pilot` (`enrolled: false`) with every capability `false`.
- Emulator identities are ephemeral and cleared with the emulator.

## Evidence

- `evidence/raw/hosted-api-verification.json`, `evidence/raw/hosted-browser-verification.json`
- `evidence/hosted/`: real Firebase + Render hosted browser screenshots (`hosted-01` through `hosted-07`; selected 01, 02, 03, 05, 06, 07 copied)
- `evidence/screenshots/`: emulator regression screenshots for EN/FA/PS persistence, remounting, failed email delivery/resend, server-authoritative enrollment, backend retry and preview-host inline note
- [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md): full regression matrix
- [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md): protected preview, deployment facts and owner gates

## Security and scope preserved

- No changes to `main`, production deployment, Firebase security settings, authorized domains, email templates or provider configuration.
- No automatic pilot enrollment or allowlist changes; mandatory email verification and backend token validation remain enforced.
- Vercel protection remains enabled; no protection bypass was generated or used.
- Account isolation, eligibility and qualification semantics are unchanged.
