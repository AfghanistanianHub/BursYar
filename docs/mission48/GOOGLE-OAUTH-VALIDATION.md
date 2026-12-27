# Mission 48 — Google OAuth Validation

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Mission 48B code candidate / CI:** `c353127664383896e704422373be9fc7ca82a42d`; web checks
  run `52090281668` and Visual and UX run `52090281646` completed `success`.
- **Live Google OAuth status: NOT RUN.** No real Google account, Firebase project, or hosted
  staging deployment was used. The local Auth emulator uses a synthetic Google credential, not
  Google's OAuth servers.

## 1. Chosen redirect architecture (Vercel)

Firebase's official redirect guidance warns that cross-origin `signInWithRedirect` can fail when a
browser blocks third-party storage. Mission 48 selects a **same-origin Firebase auth handler proxy**
for production/staging contract targets:

- `VITE_AUTH_HANDLER_MODE=same-origin` makes the client use the current origin as its auth domain.
- `vercel.json` adds host-scoped rewrites only for `bursyar.vercel.app`:
  - `/__/auth/:path*` → `https://afghanistanian-scholarships.firebaseapp.com/__/auth/:path*`
  - `/__/firebase/init.json` → `https://afghanistanian-scholarships.firebaseapp.com/__/firebase/init.json`
- Requests from other hosts do not match the production `has` host gate and do not receive the
  production auth handler; existing preview routing stays on the review backend.
- CSP `frame-src` is `'self' https://accounts.google.com`; wildcard `https://*.firebaseapp.com`
  was removed. `connect-src` allows only self plus Google identity/token/API endpoints.
- Runtime `resolveAuthDomain` fails closed for unknown/malformed hosts and never trusts temporary
  `*.vercel.app` deployments as authorized auth hosts.
- Staging contract uses same-origin too, but its separate Firebase handler/project is currently
  `owner_action_required`; staging rewrites targeted to a non-production project must be added by
  the owner before use.
- Preview and local keep `firebase-hosted`; preview hides Google when no review Firebase project is
  configured and shows actionable host guidance (no dead-end staging link and no production link)
  instead of a dead button. Local emulator supports the synthetic Google flow for tests only.

### Required Firebase / Vercel settings (owner action)

1. Firebase Console → Authentication → Settings → Authorized domains: exact
   `bursyar.vercel.app` for production; exact `staging.borsiyeh.com` for staging (separate project).
   Never wildcard or temporary `*.vercel.app` domains.
2. Google OAuth redirect URI: `https://bursyar.vercel.app/__/auth/handler` (production) and
   `https://staging.borsiyeh.com/__/auth/handler` (staging project).
3. Vercel production environment: `VITE_AUTH_HANDLER_MODE=same-origin`, exact
   `VITE_AUTH_AUTHORIZED_HOSTS=bursyar.vercel.app`, and matching `VITE_FIREBASE_*`.
4. Keep Vercel deployment protection enabled on staging and preview.
5. Do not ask students to disable browser privacy/storage protections; same-origin proxy is the
   supported path.

## 2. Google lifecycle coverage in code/tests

| Lifecycle case | Implemented behavior | Local evidence | Hosted/genuine status |
|---|---|---|---|
| New Google account registration | Firebase sign-in creates identity; verification/server enrollment still required | Auth emulator: synthetic Google account starts unenrolled; private `/api/profile` 403; server claim enrolls after policy check | NOT RUN |
| Existing Google sign-in / returning user | Same UID restored; account summary providers reflected | Auth emulator linking/google sign-in checks; unit tests for account summary | NOT RUN |
| Google account chooser / multiple accounts | Provider popup/redirect owns chooser; pending link store is UID/account-bound | Pending-link TTL/single-use/mismatch tests; no genuine multi-account chooser test | NOT RUN |
| Popup success | Result bound to operation gate and account request ID | Operation gate/account binding tests | NOT RUN in browser |
| Popup cancellation | Mapped to `cancelled` with no stale error; pending state cleared appropriately | `emailAuthProblem` tests, pending link cancellation test | NOT RUN in browser |
| Popup blocked | Falls back to supported redirect path with host/availability guidance; no silent dead button | Host guard and sign-in action wiring in Mission 48 tests; source assertions | NOT RUN in browser |
| Redirect fallback / restoration | Same-origin auth handler in production contract; redirect outcome restoration handled on load | Environment validator tests pin rewrites/CSP/host routing; source wiring tests | NOT RUN |
| Network interruption / slow connections | Timeout copy (`timeout`), operation gate holds until settlement, no duplicate operations | `new sign-in failure copy...`; operation gate test; busy/timeout mappings | NOT RUN in browser |
| Browser privacy restrictions / third-party storage blocking | Same-origin auth handler proxy; preview/local fail closed/hide Google with host guidance | Contract + validator + host tests | NOT RUN |
| Mobile Safari / Android Chrome / desktop browsers | Same-origin redirect architecture follows Firebase best practice; no browser-specific hack | CI Chromium and desktop WebKit synthetic suites passed on `c353127…`; no genuine provider or physical device | NOT RUN |

## 3. Account linking and UID integrity evidence

- Pending Google credentials live in memory only (`src/auth-linking.js`), TTL 10 minutes,
  single-use; cleared on mismatch, cancellation, expiry, sign-out, or unrelated auth change.
- `npm run test:auth-emulator` (40 checks, PASS) exercised synthetic Google + email/password
  identities against the local Firebase Auth emulator and backend:
  - new Google account unenrolled; private profile refused until server claim;
  - Google collision with existing password account either refused then linked with the same UID
    (or emulator merged into the same UID — observed `linking: "merged_by_firebase"`), no duplicate
    student record; account lists `google.com`; signing in via Google opens the same UID.
  - Mode reported: `LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS`, `liveFirebaseVerified:false`.
- Unit coverage confirms mismatch/cancellation clears pending credential and no email-only merge
  path exists.

## 4. What is NOT proven

The following are **NOT RUN** and cannot be replaced by emulator/mocks/fixtures:

- Real Google OAuth consent screen, account chooser, multi-account selection, popup/redirect on
  production/staging hosts.
- Same-origin `/__/auth*` proxy behavior on Vercel, cookie/partition behavior, or CSP headers from
  live responses.
- Private browsing behavior, mobile Safari, Android Chrome, desktop Firefox/Chrome/Safari/Edge.
- Staging synthetic Google sign-in/registration.
- Browser-based verification scripts (`test:auth-browser`, `test:auth-mission22-browser`,
  `verification/auth-linking-browser.mjs`, `verification/auth-feedback-browser.mjs`, signed-out and
  other auth browser suites) passed in CI on `c353127…` (synthetic/mocked Firebase outcomes; real
  SDK against the Auth emulator where applicable). These are not genuine Google OAuth evidence.

## 5. Owner/provider actions before Google OAuth can be marked PASS

1. Resolve the shared-Firebase conflict (`docs/mission42/OWNER-DECISIONS-2026-12-27.md` records an
   owner choice to keep production Firebase for staging) against the Mission 48 isolation contract;
   then approve and configure a separate staging/review Firebase project, Authorized domains,
   OAuth redirect URIs, and Vercel env/rewrites. Keep the unresolved legacy Amplify URL out of
   scope claims.
2. Confirm Vercel preview/staging protection remains enabled.
3. Approve synthetic identities and real test inboxes; run Phase 14 rows 12–14 and 26–30 on
   `https://staging.borsiyeh.com` only, never production accounts or real student documents.
4. Only after independent review, CI, and staging evidence, roll production
   `VITE_AUTH_HANDLER_MODE=same-origin` and verify handler callback/headers.
