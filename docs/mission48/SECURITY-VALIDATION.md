# Mission 48 — Security Validation

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Scope note:** no production Firebase rules/settings, storage, database, DNS, Vercel protection,
  Admin Studio, Research Studio, OCR pipeline, or eligibility semantics were changed.

## 1. Backend authorization and provider policy

`engine/auth.js` now applies a reviewed explicit supported-provider policy:

- `SUPPORTED_SIGN_IN_PROVIDERS = ['google.com', 'password']` is frozen.
- Anonymous, phone, custom/unsupported, and missing `firebase.sign_in_provider` claims are rejected
  with 401 `unauthorized`; the stale `DISALLOWED_PROVIDERS` reference is removed.
- Existing token verification (signature, issuer, audience, expiration), revocation, disabled
  account checks, verified-email requirements, and server-authoritative enrollment gates are
  preserved.
- Review enrollment never grants production access; staging credentials must not reach production;
  public beta remains closed/inactive; Firebase authentication success alone never grants BursYar
  access.
- All private endpoints (profile, documents, OCR-reviewed content, saved scholarships, plans,
  assessments, AI consent, export, deletion) remain behind the existing authorization wrapper.

Local evidence:

- Mission 48 tests: unsupported/missing provider rejected in every enrollment mode; verified email
  and review enrollment cannot bypass provider policy or production isolation; unverified password
  accounts refused before enrollment; verified accounts still need server policy.
- Auth emulator backend tests: unverified account refused private writes with 403
  `email_not_verified`; private profile 403 for unenrolled Google account; revoked/disabled tokens
  refused 401; another account cannot read personal details; erase removes data but not sign-in
  account.
- Full test suite (final after audit fixes): 1486 tests, 1481 pass, 0 fail, 5 skipped.

Remaining limitation: hosted token signature/issuer/audience verification and backend SHA
alignment were not exercised against the deployed staging/production backend in Mission 48.

## 2. Client secret and credential handling

- Passwords are handled only by Firebase SDK calls; never written to app localStorage, logs, or
  diagnostic payloads.
- OAuth credentials/pending Google link credentials live only in memory
  (`src/auth-linking.js`), TTL 10 minutes, single use, cleared on mismatch/cancel/sign-out/account
  change; never in localStorage/sessionStorage.
- Email action tokens/oob codes are not stored in application storage or logs.
- Email delivery guard stores only sanitized cooldown maps, rejected-origin flags, and in-flight
  lease metadata keyed by action/address (no password or action code).
- Validator checks API key presence without printing its value; scripts and docs contain no real
  keys/credentials.
- Error logging excludes sensitive auth codes/messages on unauthorized/error paths
  (`src/account-panel.js` exclusions) and shows mapped user copy, not raw provider text.

## 3. Host, redirect, and origin security

- Exact-host allowlist (`src/auth-host.js`) rejects malformed, wildcard, temporary
  `*.vercel.app`, and declared `.firebaseapp.com`/`.web.app` hosts; unknown hosts fail closed.
- Staging and preview never receive a production recovery URL; staging recovery is null.
- Planned public domains (`borsiyeh.com`, `www.borsiyeh.com`, `borsiyeh.org`) are
  `planned_not_active` fail-closed; no wildcard auth domains.
- No automatic trust of temporary Vercel deployment URLs in authorized hosts, contract, or preview.
- Continue URLs for verification/reset are validated against registered hosts, reject URL
  credentials, require HTTPS except loopback emulator, and land on the fixed `/#dashboard/account`
  path — no open redirect. Loopback continue URLs are omitted in live builds.
- Same-origin auth handler proxy rewrites are host-gated to `bursyar.vercel.app` only; other hosts
  cannot reach the production Firebase auth handler through those rewrites.
- CSP removes `https://*.firebaseapp.com` from `frame-src`; allows only `'self'` and
  `https://accounts.google.com` frames. `connect-src` stays restricted to self plus Google
  Identity Toolkit, Secure Token, and Google APIs; backend host is not allowed in CSP connect-src.
- `resolveAuthDomain` same-origin mode fails closed for unregistered hosts; preview/local behavior
  avoids dead Google button and never asks students to weaken browser privacy settings.

## 4. Account integrity and race security

- One identity operation at a time; gate holds until promise settles (timeout cannot free it for a
  duplicate action); superseded results ignored; mount guards prevent stale dialog writes.
- Notices, action messages, capability, and security actions bind to UID/current account; account
  change clears stale private status; no cross-account leakage.
- Cross-tab email lease uses unique owner IDs, sanitized persistence, stale lease reclaim, and
  owner-checked release; prevents quota-burning duplicate sends without permanent locks.
- Registration separates account creation/profile update/verification outcomes; profile-update
  failure does not invite duplicate account creation.
- Pending Google link store enforces TTL/single use/mismatch clearing; one UID kept; no merging by
  email string.

## 5. Email enumeration and recovery security

- Wrong password and unknown address share one `wrongCredentials` outcome; unknown reset address
  is not treated as a distinct outcome.
- Duplicate address shows `emailInUse` only where Firebase reports it; no account existence leak
  beyond provider's configured protection.
- Password reset uses validated continue destination; used reset link rejected as expired; old
  password rejected after reset; new password opens same UID in emulator.
- Verification remains mandatory for private access; admin early claim cannot enroll unverified
  address in emulator evidence.

## 6. Deployment and supply-chain checks

- `npm run validate:auth-env`: static PASS (113 checks, 2 owner actions). Deployment mode fails
  closed when env values or separate staging/preview Firebase config are absent.
- `npm audit --omit=dev`: PASS, `found 0 vulnerabilities`.
- `npm test`: PASS (1486 tests, 1481 pass, 0 fail, 5 skipped).
- `npm run test:mission48`: PASS 27/27.
- `npm run release:check`: PASS at candidate SHA after fetching `origin/main` ref; working tree
  clean, hostname agreement, research freshness, build stamp HEAD, rehearsal four scenarios pass.
  `RELEASE.md` was not edited; no release promotion happened.
- `npm run test:auth-emulator`: PASS 40 checks, synthetic accounts only,
  `liveFirebaseVerified:false`.
- CI is **NOT RUN** (branch not pushed due uncertain deployment safety); no run IDs exist.
- Browser/emulator limitations: Chromium lacks `libglib-2.0.so.0`; Firestore emulator needs Java
  (`Could not spawn java -version`); those suites are NOT RUN, not PASS.

## 7. Constraints honored

- No merge into `main`; no push, publish, public beta, production pilot claims, DNS changes,
  Firebase production setting changes, storage/database changes, Vercel protection changes,
  Admin Studio/Research Studio changes, OCR redesign, or eligibility unknown-semantics weakening.
- No paid service purchased or enabled.
- New/changed localized strings remain `PENDING_HUMAN_REVIEW`; no human approval claimed.

## 8. Residual risks / owner actions

1. Live hosted auth, real Google OAuth, real email receipt, and browser storage behavior are NOT
   verified; staging projection must wait for separate Firebase setup, owner approval, and
   synthetic identities.
2. Vercel protection and automatic deployment behavior could not be confirmed from this workspace;
   push stopped deliberately. Owner must confirm protected-preview-only behavior before any push.
3. Deployed backend SHA must be aligned with frontend candidate; release smoke on real hostname is
   the only parity evidence.
4. Human translation review and Mission 42 open items (C42-09, multilingual GPA conflict, JPEG
   edge, M42-07) remain open.
