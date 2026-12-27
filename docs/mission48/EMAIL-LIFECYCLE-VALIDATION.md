# Mission 48 — Email Lifecycle Validation

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Mission 48B code candidate / CI:** `c353127664383896e704422373be9fc7ca82a42d`; web checks
  run `52090281668` and Visual and UX run `52090281646` completed `success`.
- **Actual inbox delivery status: NOT RUN.** No real Gmail/non-Gmail inbox or real Firebase
  project email was used. Provider request acceptance and emulator action-code completion are not
  proof that a live email reached a student's inbox.

## 1. Registration outcome separation

`src/auth-registration.js` separates these outcomes instead of collapsing them into one error:

| Outcome | Representation | UI result |
|---|---|---|
| 1. Account creation failed | error from Firebase create call | Mapped error copy; no account exists; safe retry |
| 2. Account created, optional profile update failed | `profileUpdated:false` + `profileUpdateProblem` | Account exists; verification copy plus `createdProfileUpdateNote`; never invites duplicate registration |
| 3. Account created, verification request failed | verification error kept separately | Account exists; mapped verification failure copy (origin fault / cooldown / network / retry) |
| 4. Account created, verification request accepted | `createdSent` | Verification pending; copy says request accepted and to check inbox/spam; not "delivered" |
| 5. Email verified | refreshed user / backend response | Prompt/retry authorization with fresh token |
| 6. Authenticated but not enrolled | server capability `enrolled:false` | Enrollment status; no private controls |
| 7. Authenticated and authorized | server capability allows | Private dashboard/data |

Email validation: trimmed address, length/format guard, enumeration-protected error messages
(duplicate address shows `emailInUse` only where Firebase explicitly reports it; wrong password and
unknown address share `wrongCredentials`). Password rules: 8–128 characters; Firebase policy errors
(`weak-password`, `password-does-not-meet-requirements`) mapped to `weakPassword`. Passwords and
action tokens are never stored in app localStorage or diagnostic logs.

## 2. Verification request / resend / check

- **Request guard:** `src/auth-email.js` preserves Mission 33 protections:
  - action code settings use `https://<registered origin>/#dashboard/account` only when the exact
    host is authorized; never attaches credentials; HTTPS required except loopback in emulator mode;
  - live builds omit loopback continue URLs (`allowLoopback:false`) to avoid consuming quota on
    unregistered domains;
  - one explicit `sendWithContinueFallback` retry without settings when Firebase rejects
    `unauthorized-domain`/`unauthorized-continue-uri`; exactly three call sites remain in
    `src/auth.js` (surface test enforces);
  - no automatic retry loop after throttling; the next attempt is the student's explicit resend.
- **Cooldown:** shared per-action/per-address cooldown; one bounded timer re-emits state at
  `retryAfter` expiry so resend returns without reload; clock adjustment re-arms; expired cooldown
  re-offers `resendVerification` while retaining `reason:'tooMany'` rather than overwriting with a
  false sent claim.
- **Cross-tab lease:** `EMAIL_LEASE_MS=15_000`, unique `guardId` per guard, sanitized persisted
  in-flight entry, owner-checked release, expired lease reclaim; another tab receives
  `auth/email-in-flight` without sending.
- **Origin/configuration rejection:** `emailOriginNotAuthorized` title/body/actions distinct from
  rate limiting; never shown as `tooMany`; on loopback/preview there is no production recovery
  link; guidance tells owner to configure exact host/allowed domain, and student to refresh/use a
  supported host. Cached rejected origin makes the next explicit request omit continue settings.
- **Check verification:** checks current account/mount; forces fresh token refresh; server
  capability remains authoritative for private access.

## 3. Password reset and recovery

- Request uses the same delivery guard (cooldown/in-flight/origin handling) and exact-host
  continue URL validation; unknown address responses never reveal whether an account exists
  (enumeration protection; unknown reset is indistinguishable in tests).
- Return destinations are validated against the contract allowlist; `actionCodeSettings` rejects
  credentials in URL, non-HTTPS non-loopback, and unauthorized hosts, preventing open redirects.
- Reset completion is handled by Firebase action code; new password validation applies on next
  sign-in; old password must be rejected; sessions/refresh tokens revocation behavior is verified
  in emulator/backend tests below.
- Action links/tokens are not logged or persisted in application storage.

## 4. Evidence obtained locally

| Check | Result | Scope |
|---|---|---|
| `npm run test:mission48` | PASS 27/27 | Covers origin/config copy, cooldown view, registration outcome separation, email in-flight across tabs, lease expiry/owner release, profile-update note, copy keys in EN/FA/PS, account binding. |
| `npm run test:auth-emulator` | PASS 40 checks | Synthetic local Auth emulator (`demo-bursyar`): verification email request, apply verification code, `reload` + fresh ID token, verified/enrolled profile save, duplicate address, wrong password vs unknown address, weak password, password reset request/confirm, old password rejected, new password opens same UID, used reset link rejected (`linkExpired`), unknown reset outcome not distinct, revoked session token refused and fresh sign-in recovers, disabled account refused, data erase separate from sign-in account. Mode `LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS`, `liveFirebaseVerified:false`. |
| Focused auth/release/localization tests | PASS 103/103 post-audit (89/89 pre-audit baseline) | Includes Mission 22/27/33 regressions, auth-email, verification, feedback surface, Mission 48 suite; mission31 localization also passes in full `npm test`. |
| `npm run localization:audit` | PASS | 401 pending rows; placeholder drift 0; patches 12/12; unregistered 0. |
| `npm test` | PASS | Local full run at `6d04bb8…` content: 1494 tests, 1489 pass, 0 fail, 5 skipped; CI verify job on `c353127…` PASS. |
| `npm run test:mission33-email` | PASS | Local PASS 58 checks with Chromium runtime workaround; CI emulator job `161067211730` PASS on `c353127…` (synthetic emulator evidence; not real inbox delivery). |
| Actual email receipt to Gmail/non-Gmail | NOT RUN | Requires owner-approved hosted staging + test inboxes. |
| Expired/invalid/already-used live links, other-device/browser verification | NOT RUN | Emulator covers used reset link only; live links/other devices not run. |
| Hosted domain rejection and quota limits | NOT RUN | Real Firebase unauthorized-domain/quota not triggered. |

## 5. Remaining limitations and owner actions

- A provider accepting a verification/reset request is recorded as accepted, not as inbox delivery.
  Real Gmail and non-Gmail delivery, spam behavior, expiry, and link landing must be verified on
  `https://staging.borsiyeh.com` with owner-approved synthetic inboxes.
- Staging must use a separate non-production Firebase project per the Mission 48 contract; note
  the unresolved conflict with `docs/mission42/OWNER-DECISIONS-2026-12-27.md`, which records an
  owner choice to keep the shared production project. Owner/auditor must resolve that conflict
  before configuring Authorized domains and email templates. Do not use production accounts or
  real student documents.
- Keep email verification mandatory for private access; do not weaken enrollment gates.
- Monitor email quota/delivery failures per `MONITORING-AND-ROLLBACK.md`; no paid monitoring
  service is enabled.
