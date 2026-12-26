# Mission 33 — M28-D01 Authentication Email Remediation

Date: 2026-12-24 (UTC)
Defect: `M28-D01` (P2 — live Firebase `UNAUTHORIZED_DOMAIN` fallback burns `sendOobCode` quota and hits `TOO_MANY_ATTEMPTS_TRY_LATER`)
Affected component: `src/auth-email.js` and the verification/reset callers in `src/auth.js`, `src/auth-status.js`, `src/account-panel.js`, `src/account-security.js`, `src/main.js`
Baseline: `7269ecca44bbe1adf7513447f9b508fc5468906b`
Final source commit: `4616510ad8a528826aea0991d2e5283b9dcb3aee`

No production Firebase settings were changed. No external email service was added.

---

## 1. Confirmed Live Evidence

Mission 28 live Firebase evidence (preserved in [evidence/raw/mission28-auth-registration.json](evidence/raw/mission28-auth-registration.json) and [evidence/raw/mission28-verify-send.json](evidence/raw/mission28-verify-send.json)):

- `POST accounts:sendOobCode` (`VERIFY_EMAIL`) with a loopback `continueUrl` returned `400 UNAUTHORIZED_DOMAIN`.
- The old `sendWithContinueFallback` immediately retried without `actionCodeSettings`; live Firebase had already consumed the per-account quota on the rejected call, so the retry failed `400 TOO_MANY_ATTEMPTS_TRY_LATER` on both synthetic accounts.
- No verification email was delivered; students saw a rate-limit banner on first registration.
- After waiting about 65 seconds, `sendOobCode` without `continueUrl` returned `200 OK`.

---

## 2. Remediation Design

### 2.1 Avoid unsupported continue URLs while preserving host checks

- `actionCodeSettings({origin, authorized, hosts, allowLoopback = true})` keeps the exact origin validation: `authorized` must be true, URL must have no credentials, hostname must be in the registered allowed-host set, HTTPS is required except loopback HTTP, and the returned URL is `${url.origin}/#dashboard/account`.
- Loopback URLs (`localhost`, `127.0.0.1`, `[::1]`, `::1`) are only emitted when `allowLoopback` is true. The default `true` preserves existing direct-helper tests; `src/auth.js` passes `allowLoopback: Boolean(import.meta.env.DEV && import.meta.env.VITE_FIREBASE_AUTH_EMULATOR)` so **live builds omit loopback continue URLs on the first request**.
- Unregistered preview hosts already yielded `undefined` from `actionCodeSettings`; the exact authorized-host check is unchanged.

### 2.2 Bounded email delivery guard

`createEmailDeliveryGuard` in `src/auth-email.js`:

- **Shared origin state:** guard state (cached unsupported origins + per-action/email cooldown deadlines) is stored in `localStorage` so all tabs of the origin share it, with `sessionStorage` and in-memory fallbacks. If storage rejects writes while reads return `null`, the in-memory copy is retained (`storageFailed`) instead of being dropped.
- **Unsupported continue URL:** on `auth/unauthorized-domain` or `auth/unauthorized-continue-uri`, the guard makes **no immediate fallback request**. It caches the origin (bounded to 8 entries), sets a cooldown (default 60 s), and throws `auth/email-continue-unsupported` with `retryAfter`/`retryAfterMs` and `causeCode`. Subsequent requests from that origin omit the continue URL on the first try.
- **Explicit throttling:** `auth/too-many-requests` sets a cooldown (60 s, or Firebase's `retryAfter` when it is in the future within 10 minutes; capped at 10 minutes) and preserves the error with `retryAfter`/`retryAfterMs`.
- **Duplicate prevention:** concurrent requests for the same action and normalized email in a tab join the in-flight promise. While a cooldown is active (including a cooldown written by another tab), further requests are rejected locally with `auth/email-cooldown` before any network call.
- **No automatic retry loop:** the guard never retries automatically; the next attempt is the student's explicit resend after the cooldown expires.
- **Generic failures:** non-throttle errors (e.g. network/internal) do not create a cooldown, so an explicit retry is still possible.

### 2.3 Auth, status and UI integration

- `src/auth.js` wraps the Firebase SDK through a `Proxy` and routes `sendEmailVerification` and `sendPasswordResetEmail` through the guard. `settingsForEmail()` checks the cached unsupported origins before sending, so the safe retry omits the rejected continue URL.
- Account creation (`action: 'create'`) still creates the account and keeps mandatory verification: the student stays unverified and private features remain closed. If verification mail fails, it returns `verificationSent: false` with `verificationReason` (`tooMany` or `delivery`) and `verificationRetryAfter` when available.
- `emailAuthProblem` maps `auth/too-many-requests`, `auth/email-cooldown`, `auth/email-continue-unsupported`, `auth/unauthorized-continue-uri` and `auth/unauthorized-domain` to the existing localized `tooMany` key.
- `src/auth-status.js`:
  - `createdEmailFailed` and `verificationSendFailed` with `reason: 'tooMany'` and a future `retryAfter` show `createdEmailFailedTitle` / `verificationTooManyTitle`, the localized `verificationTooManyBody(email)`, and `t.tooMany`. The resend action is withheld; the banner never claims the email was sent.
  - After the cooldown expires, the same notice is re-described with the generic failure body and the resend action returns without a reload or polling loop. One bounded timer emits at expiry; if a clock adjustment makes it fire early, it re-arms instead of leaving resend withheld forever.
  - Rate-limited verification check (`actionMessage` with `retryAfter`) also withholds resend until expiry.
- `src/account-panel.js` forwards `reason`/`retryAfter`, disables resend during cooldown, and does not log reset throttling as an unexpected client fault.
- `src/account-security.js` forwards `retryAfter` and keeps the resend button disabled during cooldown, re-enabling it with one bounded timer after expiry.
- `src/main.js` forwards `retryAfter` for resend and check notices.

All recovery copy reuses existing localized strings in EN, FA and PS. No new translation rows were added; `docs/TRANSLATION-REVIEW.json` remains 317 pending rows / 0 approved.

---

## 3. Flows Verified

### Verification email (registration, resend, verification check)

1. **Registration / first verification send (emulator mode):** first request carries the loopback continue URL; scripted `UNAUTHORIZED_DOMAIN` is handled with exactly one `sendOobCode` request (no immediate fallback). Banner shows localized `createdEmailFailedTitle` + `verificationTooManyBody` and never shows a sent claim; resend is withheld; account remains unverified.
2. **Duplicate during cooldown:** an immediate duplicate request is blocked locally with zero additional network calls.
3. **Cooldown expiry:** a single timer re-emits; resend action returns; retry omits the rejected continue URL on the first try; an in-flight duplicate joins the same request.
4. **Success:** localized `verificationSentTitle`/`verificationSentBody` and account-panel status appear only after the send resolves.
5. **EN / FA / PS:** localized cooldown, never-claim-sent, duplicate-blocking, resend-omits-URL, success and zero page-error checks pass in all three languages.

### Password reset

1. **Firebase throttling (`TOO_MANY_ATTEMPTS_TRY_LATER`):** localized `t.tooMany` shown (not `resetSent`, no raw Firebase/provider text), exactly one request, duplicate during cooldown blocked, safe retry after cooldown succeeds.
2. **Unauthorized continue domain (`UNAUTHORIZED_DOMAIN`):** exactly one request; localized cooldown guidance (not sent claim); duplicate blocked; after cooldown the safe retry omits the continue URL and succeeds.
3. **EN / FA / PS:** localized throttle and unauthorized guidance are not English fallbacks for FA/PS; zero page errors in every locale.

---

## 4. Evidence

- Baseline run of the final script against `7269ecc`: **exit 1; `passed: false`** — the final script stopped at the first localized recovery assertion (`createdEmailFailedTitle` expected, baseline showed the old `createdSentTitle` "Your account was created"), with zero failures from a completed run. Report: [`evidence/raw/m28-d01-baseline-email.json`](evidence/raw/m28-d01-baseline-email.json). The script's baseline report records `passed:false` and the assertion error; Mission 28 live raw repro (above) proves the quota failure.
- Fixed run (`npm run test:mission33-email`, inside `firebase emulators:exec --config firebase.emulator.json --project demo-bursyar --only auth`): **exit 0; 58/58 checks pass** in EN, FA and PS. Report: [`evidence/raw/m28-d01-fixed-email.json`](evidence/raw/m28-d01-fixed-email.json).
- Screenshots in `evidence/screenshots/`: `m33-{en,fa,ps}-verification-unauthorized-cooldown.png`, `m33-{en,fa,ps}-verification-resend-sent.png`, `m33-{en,fa,ps}-reset-after-cooldown.png`.

The regression uses the real Vite app, real `src/auth.js`, and real Firebase Auth emulator account creation; only `accounts:sendOobCode` responses are scripted to reproduce live error codes without touching any production project. It is included in the `emulator` CI job.

---

## 5. Boundaries and Non-Claims

- No production Firebase settings or projects were touched; live production Firebase email delivery was not re-run (prohibited). The emulator confirms client behavior for the live error codes.
- Duplicate coalescing of two requests issued at the exact same instant from two different tabs is per-tab; cross-tab guard state (unsupported-origin cache and cooldown) is shared through origin storage, so a retry/resend after a failure is blocked in every tab during the cooldown. A cross-tab in-flight lock was not added.
- Cooldowns use client clock timestamps and are bounded (60 s default, 10 min cap); no blocking waits or automatic retry loops were introduced.
- Mandatory email verification remains enforced: no code path treats a failed send or skipped verification as verified.
