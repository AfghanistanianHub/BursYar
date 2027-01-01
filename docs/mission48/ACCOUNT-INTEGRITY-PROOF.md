# Mission 48 — Account Integrity Proof

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Mission 48B code candidate / CI:** `c353127664383896e704422373be9fc7ca82a42d`; web checks
  run `52090281668` and Visual and UX run `52090281646` completed `success`.
- **Principle:** one student data identity per Firebase UID. Email strings never merge accounts.
  Firebase sign-in success never opens BursYar private data by itself.

## 1. Identity and account binding controls

| Control | Implementation | Evidence |
|---|---|---|
| Operation serialization | `src/auth-operation.js`: `createOperationGate()` admits one identity operation; gate stays held until underlying promise settles, so timeout does not allow duplicate operations | `one identity operation runs at a time and a timed-out call holds the gate until it settles` PASS |
| Request binding | `authActionRequest`/operation identifier in `src/main.js`, `src/auth.js`, `src/account-panel.js`, `src/account-security.js`, `src/sign-in-action.js`; superseded results ignored | Mission 48 tests + source wiring tests PASS |
| Notice/action binding | `noticeBelongsToAccount` fails closed for uid-bound notices when account is null/partial/other; UID carried on notices/action messages; account change clears stale private status | `notices, action messages and capabilities never paint on a different account` PASS (includes signed-out and partial-account cases) |
| Capability binding | `capabilityBelongsToAccount` fails closed for uid-bound capabilities when account is null/partial/other; null capability is allowed only as "no server answer yet" | Same test + emulator account switching PASS |
| Security action binding | `stillCurrent(uid)` before name update, resend, check, link Google, change password; mount guard | `late timeout success still renders and account actions bind to the account that started them` PASS |
| Pending Google credential | Memory-only `createPendingGoogleLinkStore`, TTL 10 min (`PENDING_GOOGLE_LINK_TTL_MS`), single-use, cleared on mismatch/cancel/sign-out/different account; `accountChanged(user, previousUid)` preserves it through a matching-address password sign-in whose listener fires before the promise resolves | `pending Google credential expires, is single-use, and clears on mismatch or cancellation` PASS; `a matching password sign-in keeps the pending Google credential through the auth listener and links one UID` PASS |
| Stale dialog/mount | `isCurrentMount()` guards async renders; redirect issue consumption deferred until panel is current (`c353127…`); late create success delivered to current account dialog/updated path; recoveryUrl only from trusted contract | `late timeout success renders...` PASS; synthetic browser linking/dialog flows PASS in CI; hosted dialog flow NOT RUN |
| Sign-out | Explicit sign-out clears client bindings; failures bound to account; no stale private info rendered after sign-out/switch | Mission 48 tests; existing suite; browser sign-out NOT RUN |
| Storage privacy | Passwords, OAuth credentials, action tokens never stored in app localStorage/diagnostic logs; link credential memory-only; email guard stores only sanitized cooldown/lease/inflight maps | Unit tests and source review PASS |

## 2. Linking in both registration orders

### A. Email/password first, Google later

1. Student creates email/password account, verifies email, signs in.
2. Starts Google linking from account security; pending credential is memory-only and bound to the
   current operation/account.
3. If Google credential already belongs to another account, Firebase returns
   `auth/account-exists-with-different-credential`; no automatic merge by email string. Collision
   carries deliverable email only; credential stays memory-only.
4. Student proves ownership with the existing password; supported Firebase `linkWithCredential`
   keeps the original UID and attaches `google.com`.
5. Pending credential consumed once; cancellation/mismatch/expiry/sign-out clears it.
6. Profile, documents, saved scholarships, plans remain under the original UID.

Local emulator evidence: synthetic Google collision either required refusal-then-link with same UID
or emulator merged into the existing UID (observed `linking: "merged_by_firebase"`); in both cases
exactly one user record existed, account listed `google.com`, and Google sign-in opened the same
UID. Checks passed in 40-check emulator run (`liveFirebaseVerified:false`).

### B. Google first, email/password later

- Google identity signs in as verified Google user; if not enrolled, backend still returns
  `enrolled:false` and private routes are 403.
- Adding password credential goes through current-UID/mount-checked account security; credential
  already in use/collision errors are mapped (`credentialInUse`, `alreadyLinked`, `recentLogin`,
  `linkExpired`) without creating another UID or moving data.
- Email/password sign-in afterward opens the same UID if linking succeeded; if not linked, Firebase
  enum/collision rules prevent silent account takeover.

## 3. Provider collision, cancellation, expiry, account switching

| Scenario | Required behavior | Local evidence |
|---|---|---|
| Account collision (Google vs password) | Recoverable pending credential only in memory; explicit ownership proof; no email-only merge | Unit pending-link tests; emulator collision/linking PASS |
| Credential already in use | Mapped to `credentialInUse`; no data transfer | Mapping tests PASS; hosted NOT RUN |
| Incorrect password during linking | `wrongCredentials`; pending credential cleared on mismatch/failed attempt per flow | Unit tests PASS; hosted NOT RUN |
| Cancelled linking | Pending store cleared on cancellation; no stale prompt | Unit test PASS |
| Expired pending credentials | 10-minute TTL; expired credential unusable | Unit test PASS |
| Different selected Google account | Mismatch clears pending credential; account binding refuses cross-account use | Unit test PASS |
| Account switching | Notices/action messages/capability/security actions bound to current UID; switching back preserves original account data | Emulator account switching PASS; unit PASS |
| Provider reconnection / previously linked | `provider-already-linked` mapped to `alreadyLinked`; summary uses provider data | Mapping/summary tests PASS |
| Duplicate profile / data transfer | No code path copies profile/documents between UIDs; erase removes data but keeps Firebase sign-in account | Emulator erase check PASS |

## 4. Server-authoritative access proof

Local emulator and backend suite confirmed:

- New Google account: authenticated, `enrolled:false`, `/api/profile` 403 until server-granted
  enrollment claim; then 200.
- New password account: `email_unverified`; even an early admin enrollment claim does not open
  private routes; private write returns 403 `email_not_verified` until verification code applied
  and fresh ID token obtained.
- Verified enrolled account can save/read personal details; another account cannot read them;
  switching back restores first account details and enrollment.
- Revoked session token is refused with 401 on `/api/me` and `/api/profile`, and fresh sign-in
  recovers; disabled account token refused and sign-in explained as disabled.
- Provider allowlist rejects unsupported/missing provider claims even with verified email/review
  enrollment; unverified accounts refused before enrollment.

## 5. Not proven / limitations

- Hosted staging account lifecycle (all 30 Phase 14 rows) is **NOT RUN**.
- Genuine Google account chooser, multi-account selection, real popup cancellation/blocked popup,
  hosted browser restart persistence, private browsing, shared device, and physical/mobile
  browsers are **NOT RUN**. Synthetic browser suites passed locally and in CI browser/emulator
  jobs on `c353127…` (Chromium and desktop WebKit scan regression); these are not hosted evidence.
- Emulator reports `liveFirebaseVerified:false`; it is synthetic evidence and cannot substitute
  for genuine protected-hosted authentication evidence.
- Actual two-tab timing is covered by shared-storage unit simulations; real browser tabs not run.
- Staging/preview Firebase separation is still owner action; staging account isolation cannot be
  verified until configured. PR #203's owner-decisions record chooses shared production Firebase
  for staging, which conflicts with the Mission 48 contract; Mission 48B left the contract
  unchanged and surfaced the conflict.

## 6. Owner actions

See `OWNER-ACTIONS.md`: resolve the shared-Firebase conflict, configure a separate staging
Firebase project (or approved contract change), approve synthetic identities, run both linking
orders and account switching on protected staging, verify UID/data preservation and cleanup, and
keep physical-device checks open (M42-07). Keep the unresolved legacy Amplify URL out of scope
claims.
