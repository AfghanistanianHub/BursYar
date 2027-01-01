# Mission 48 — Security Validation

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Mission 48B code candidate / CI:** `c353127664383896e704422373be9fc7ca82a42d`; web checks
  run `52090281668` and Visual and UX run `52090281646` completed `success`.
- **Scope note:** no production Firebase rules/settings, storage, database, DNS, Vercel protection,
  AWS Amplify settings, Admin Studio, Research Studio, OCR pipeline, or eligibility semantics were
  changed by Mission 48/48B (PR #203 OCR fixes were merged in).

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
- Full local test suite at `6d04bb8…` content: 1494 tests, 1489 pass, 0 fail, 5 skipped; CI
  verify job on `c353127…` runs full `npm test` and passed.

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
- Local `npm test` at `6d04bb8…` content: PASS (1494 tests, 1489 pass, 0 fail, 5 skipped);
  focused auth/account-panel tests at `c353127…`: 56/56 pass; CI verify job on `c353127…` PASS.
- `npm run test:mission48`: PASS 27/27.
- `npm run release:check`: PASS at candidate SHA after fetching `origin/main` ref; working tree
  clean, hostname agreement, research freshness, build stamp HEAD, rehearsal four scenarios pass.
  `RELEASE.md` was not edited; no release promotion happened.
- `npm run test:auth-emulator`: PASS 40 checks, synthetic accounts only,
  `liveFirebaseVerified:false`.
- **CI PASS on code candidate `c353127…`:** web checks run `52090281668` (all nine jobs,
  including browser Chromium, desktop WebKit, Firebase Auth/Firestore emulators, auth release
  gate, localization and OCR suites) and Visual and UX run `52090281646` completed `success`;
  Vercel Preview Comments passed. See `REGRESSION-RESULTS.md` for job IDs.
- Local browser environment: Chromium ran with runtime libraries extracted under `/tmp/sysroot`
  and `/tmp/fonts.conf`; CI runs the full supported environment. Local runs are supplementary;
  hosted evidence is still NOT RUN.

## 7. Constraints honored

- No merge into `main` or staging-bound base branch; pushes went only to the isolated candidate
  branch `freebuff/bff9ce68e1ab45694c2ac88c` after protected-preview-only behavior was verified;
  no publish, public beta, production pilot claims, DNS changes, AWS/Firebase production setting
  changes, storage/database changes, Vercel protection changes, Admin Studio/Research Studio
  changes, OCR redesign, or eligibility unknown-semantics weakening.
- No paid service purchased or enabled.
- New/changed localized strings remain `PENDING_HUMAN_REVIEW`; no human approval claimed.

## 8. Residual risks / owner actions

1. Live hosted auth, genuine Google OAuth, real email receipt, and hosted browser storage
   behavior are NOT verified; staging projection must wait for resolution of the shared-Firebase
   conflict, separate Firebase setup (or approved contract change), owner approval, and synthetic
   identities.
2. Push safety was verified from coordinator-confirmed AWS Amplify settings plus live probes and
   Vercel Preview Comments/Vercel status: no Amplify check run was created and Vercel endpoints
   redirect to SSO. The Vercel MCP connector required sign-in, so no fresh Vercel API query was
   possible. The unresolved legacy Amplify URL `https://pr-155-gaz4--bursyar.amplify.app/` still
   serves old build `7a3bb729…` and is not claimed secure; owner must resolve it.
3. Deployed backend SHA must be aligned with frontend candidate `c353127…`; the review server
   recorded in PR #203 owner decisions runs `4bfdd76…`. Release smoke on the real hostname is the
   only parity evidence.
4. Independent OCR clearance remains tied to `ff7f45a…`; C42-09 was fixed in PR #203 (`38beaa1…`)
   and merged, while multilingual GPA conflict feedback, JPEG edge, translation human review, and
   M42-07 physical-device verification remain open.
