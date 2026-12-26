# Mission 33 — Defect Closure

Date: 2026-12-24 (UTC)
Project: BursYar (`AfghanistanianHub/BursYar`)
Draft PR: [#194](https://github.com/AfghanistanianHub/BursYar/pull/194)
Branch: `work/mission32-final-release-candidate`
Baseline HEAD: `7269ecca44bbe1adf7513447f9b508fc5468906b`
Final source commit: `4616510ad8a528826aea0991d2e5283b9dcb3aee` (implementation, tests, scripts and CI wiring; the Mission 33 documentation/evidence commit is the direct child on the same branch)
Mission 28 evidence baseline: `audit/mission28-final-hosted-acceptance` at `3b7a9bf10cfb6ab172753cdd9ce560fdbed1acba` (`docs/mission28/`)

Public release is **NOT authorized**. No merge to `main` was performed. No production backend, database, Firebase project or Vercel SSO setting was changed.

---

## 1. Defect Closure Summary

| Defect | Priority | Component | Status on final source | Proof |
| --- | --- | --- | --- | --- |
| `M28-D02` — cross-tab saved-scholarship data loss during erasure confirmation | P1 (data loss) | `src/research-explorer.js`, `src/student-dashboard.js` | **CLOSED — verified** | [DATA-INTEGRITY-PROOF.md](DATA-INTEGRITY-PROOF.md); [baseline raw JSON](evidence/raw/m28-d02-baseline-two-tab.json); [fixed raw JSON](evidence/raw/m28-d02-fixed-two-tab.json) |
| `M28-D01` — live Firebase `UNAUTHORIZED_DOMAIN` + immediate fallback triggering `TOO_MANY_ATTEMPTS_TRY_LATER` | P2 (email delivery) | `src/auth-email.js`, `src/auth.js`, `src/auth-status.js`, `src/account-panel.js`, `src/account-security.js`, `src/main.js` | **CLOSED — verified** | [AUTH-REMEDIATION.md](AUTH-REMEDIATION.md); [baseline raw JSON](evidence/raw/m28-d01-baseline-email.json); [fixed raw JSON](evidence/raw/m28-d01-fixed-email.json) |
| Erasure prompt did not receive focus when shown dynamically | Accessibility defect confirmed during Mission 28 review | `src/student-dashboard.js` | **FIXED — automated/keyboard verified**; manual screen-reader gate `M26-B04` remains open | [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md#3-accessibility); [320px report](evidence/raw/mission31-erasure-320.json) |

No new product features, redesign, paid providers, external email services, dependency upgrades, or production Firebase changes were introduced.

---

## 2. What Changed

### M28-D02 — authoritative saved state and snapshot-bound confirmation

- `src/research-explorer.js`
  - `syncSavedScope()` no longer trusts a one-time in-memory copy: every read refreshes from `loadResearchSaved(storage())`; account epoch changes only when the active account changes.
  - `getSavedResearchIds()` always returns the fresh account-scoped list.
  - A `window` `storage` listener watches the account-scoped saved key and saved-sync metadata key, dispatches `bursyar:research-saved` and a scoped `bursyar:research-saved-external` event `{accountId, key}` for the active account, and ignores other identities.
- `src/student-dashboard.js`
  - An external-change listener re-runs saved sync for the matching enrolled account while `#dashboard/saved` is open, rebinding any visible erasure prompt to the new snapshot and server `erasedAt` watermark.
  - Stale Discard/Keep decisions are rejected by the unchanged Mission 27 snapshot + watermark validation in `src/saved-sync.js`; the user is re-prompted, newer local records are preserved, and erased data is never resurrected.
  - When the erasure reconciliation prompt appears or its snapshot/watermark key changes, focus moves to `#dashboard-saved-reconcile-title` (`tabindex="-1"`, `preventScroll: true`); unchanged renders preserve the previous focus restoration rules. The key resets when leaving the saved view or switching accounts.
- `src/saved-sync.js` was not modified; Mission 27 server-watermark and ambiguous-conflict semantics are preserved. No device wall-clock time is used for saved-state reconciliation.

### M28-D01 — bounded email recovery without consuming Firebase quota

- `src/auth-email.js`
  - `actionCodeSettings` keeps exact registered-host/HTTPS/loopback checks and adds `allowLoopback` (default `true` for compatibility with existing direct helper tests). `src/auth.js` passes `allowLoopback: Boolean(import.meta.env.DEV && import.meta.env.VITE_FIREBASE_AUTH_EMULATOR)`, so live builds omit loopback continue URLs before any request is made.
  - `createEmailDeliveryGuard` remembers rejected continue origins, enforces a per-action/per-normalized-email cooldown (60 s default; explicit Firebase `retryAfter` respected when it is in the future and within 10 minutes; capped at 10 minutes), coalesces duplicate in-flight requests in the same tab, and never retries automatically.
  - Guard state is shared across tabs of the origin through `localStorage` (falling back to `sessionStorage`, then in-memory); if storage rejects writes, the in-memory state is retained instead of being reset by a failing `getItem`.
  - `auth/unauthorized-domain` and `auth/unauthorized-continue-uri` become one failed request plus cached origin + cooldown (`auth/email-continue-unsupported`); `auth/too-many-requests` is handled explicitly with cooldown; generic failures do not invent a cooldown.
  - `emailAuthProblem` maps cooldown/unsupported/unauthorized/too-many errors to the existing localized `tooMany` copy.
- `src/auth.js`
  - The Firebase SDK is wrapped through a `Proxy` so verification and reset sends go through the guard; `settingsForEmail` omits a cached unsupported origin at request time.
  - Account creation reports `verificationSent: false` with `verificationReason` (`tooMany` or `delivery`) and `verificationRetryAfter` when applicable. Mandatory email verification is unchanged: the account stays unverified and private features stay closed until verified.
- `src/auth-status.js`
  - `createdEmailFailed` and `verificationSendFailed` with `reason: 'tooMany'` and an active `retryAfter` show the localized cooldown title/body (`verificationTooManyBody` + `t.tooMany`), withhold resend, and never claim the email was sent. After expiry they re-describe the generic failure copy and re-offer resend. One bounded timer re-emits at expiry and re-arms if a clock adjustment makes it fire early.
  - Rate-limited verification checks (`actionMessage` with `retryAfter`) follow the same cooldown behavior.
- `src/account-panel.js`, `src/account-security.js`, `src/main.js`
  - Forward `retryAfter` into notices; disable resend during cooldown in the account panel and account settings, re-enabling after expiry; password-reset throttling is not logged as an unexpected client fault.
- No new user-visible strings were added: all recovery guidance reuses existing EN/FA/PS keys in `src/auth-copy.js`, `src/auth-status.js` and `src/dashboard-copy.js`.

### Tests, scripts and CI wiring

- `tests/mission33-remediation.test.js` — 15 unit/source-wiring tests for fresh reads, storage events/account isolation, stale Discard/Keep re-prompt, loopback exclusion, guard one-attempt/cache/cooldown/coalescing/generic retry/broken-storage fallback/shared cross-tab state, cooldown views/timer and resend-button wiring.
- `verification/mission33-two-tab-browser.mjs` — real Vite app, real engine API + SQLite `DocumentStore`, mocked identity only; 54 checks across Scenarios A–G; baseline run at `7269ecc` failed 19 checks including silent loss of `kaust-2027` after stale Discard in EN/FA/PS.
- `verification/mission33-email-delivery-browser.mjs` — real Vite app, real `src/auth.js`, real Firebase Auth emulator account creation, scripted `accounts:sendOobCode` responses; 58 checks in EN/FA/PS; baseline run at `7269ecc` exited 1 without showing the localized failure/cooldown view.
- `verification/mission31-erasure-320-browser.mjs` — added `prompt-auto-focus-heading` assertion (EN/FA/PS at 320 px).
- `package.json` — added `test:mission33-two-tab` and `test:mission33-email`.
- `.github/workflows/web-checks.yml` — added the Mission 33 email step to the `emulator` job and the two-tab step to the `browser` job.

---

## 3. Scope, Security and Non-Claims

- Production/review isolation, persistent SQLite, mandatory email verification, account boundaries, student-owned tasks, evidence-grounded eligibility, server-authoritative evaluation clock, immutable unknown semantics and disabled unapproved Phase C rules are unchanged.
- Existing EN/FA/PS localization is reused. `docs/TRANSLATION-REVIEW.json` remains **317 pending rows, 0 approved**; no native-speaker approval is claimed.
- Synthetic Mission 28 accounts/permissions were not modified or reactivated; no pilot access was granted.
- Manual VoiceOver/NVDA screen-reader approval is **not** claimed (`M26-B04` remains open). Automated focus, Tab order, 320 px RTL/LTR and ARIA checks are reported in [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md).
- The existing 17 dev-tooling advisories are recorded for Mission 30; no dependency was upgraded.

---

## 4. Open Release Gates

The two application defects are closed. Release remains **NO-GO** for owner/human gates tracked in [INDEPENDENT-AUDIT-HANDOFF.md](INDEPENDENT-AUDIT-HANDOFF.md): `M26-B01` protected-preview interactive SSO smoke, `M26-B02` live Google OAuth/linking, `M26-B03` native-speaker translation review, and `M26-B04` manual screen-reader pass. Full verification and actual CI identifiers are in [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md).
