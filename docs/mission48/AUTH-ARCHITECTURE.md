# Mission 48 — Authentication Architecture

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Scope:** student-facing web client, auth helper modules, and backend provider policy.

## 1. Design goals

1. Firebase authentication success is **not** BursYar authorization. Private access needs a
   verified/eligible identity and a server-authoritative capability (closed pilot, review, or
   future public beta).
2. One student identity = one Firebase UID. Account linking must preserve UID, profile, documents,
   saved scholarships, and plans; email-string equality alone never merges accounts.
3. Async work is bound to an operation and an account. Superseded or stale work must not paint or
   mutate the current UI.
4. Unknown or unregistered hosts fail closed. No wildcard auth domains, no automatic trust of
   temporary Vercel URLs, no staging/preview redirect to production to complete auth.
5. External provider failures are classified accurately and recoverably (origin/config fault,
   quota/rate limit, in-flight duplicate, timeout, network, unverified, unenrolled).

## 2. Client modules and responsibilities

| Module | Responsibility |
|---|---|
| `src/auth.js` | Firebase wrapper: sign-in/register/linking/sign-out; host availability guard before Google; resolves auth domain (`same-origin` vs `firebase-hosted`); delegates registration and pending-link state. Public surface kept compatible with existing surface tests; exactly three `sendWithContinueFallback(` call sites preserved. |
| `src/auth-operation.js` | `createOperationGate()` serializes identity operations and holds until settlement; `noticeBelongsToAccount`; `capabilityBelongsToAccount` (null capability allowed only when unscoped). |
| `src/auth-linking.js` | `createPendingGoogleLinkStore`: memory-only pending Google credential, 10-minute TTL (`PENDING_GOOGLE_LINK_TTL_MS`), single use, clear on mismatch/cancel/sign-out; `accountChanged(user, previousUid)` keeps the credential through a matching-address password sign-in whose auth listener fires before the promise resolves, and clears it for a different account or partial/signed-out user. |
| `src/auth-registration.js` | `createEmailAccount`: separates account creation, optional display-name update, and verification-request outcomes; avoids reporting a profile-update failure as failed registration. |
| `src/auth-host.js` | Exact-host allowlist and environment classification (production/staging/preview/development); rejects malformed/wildcard/temp hosts and declared provider domains; computes safe recovery URL/site URL; no production recovery for staging/preview/unknown hosts. |
| `src/auth-email.js` | Password/email validation, error→copy mapping (origin fault vs rate limit vs in-flight/timeout), action-code settings/continue URL fallback, cross-tab delivery guard with cooldown and unique-owner 15 s lease. |
| `src/auth-status.js` | Single status/capability state store; binds notices/action messages/capability to UID; cooldown timer emits once at expiry; origin error view distinct from `tooMany`; profile-update note; three-language copy keys. |
| `src/auth-feedback.js` | Maps auth outcomes to user feedback/copy and timeout/busy states. |
| `src/auth-copy.js` | EN/FA/PS copy dictionary (new strings pending human review). |
| `src/account-panel.js` | Account dialog controller: create/sign-in tabs, create-outcome rendering, late success delivery, mount guards, timeout handling, recovery URL. |
| `src/sign-in-action.js` | Entry sign-in action controller: host gate and actionable host box, timeout, shared focus jump, redirect/pop-up handling. |
| `src/account-security.js` | Account settings actions (name, resend/check verification, link Google, change password); every action checks `stillCurrent(uid)` and current mount. |
| `src/main.js` | Wires auth state into UI: notices, action messages, capability UID binding, account-change invalidation, sign-out error binding. |
| `src/student-dashboard.js` | Existing consumer of `describeAuthOutcome` and account binding; unchanged in Mission 48. |
| `engine/auth.js` | Backend identity verification: explicit allowlist `['google.com','password']`, rejects anonymous/phone/other/missing providers, preserves token and enrollment/isolation gates. |

## 3. Authentication state model

The UI combines the Firebase user, server capability, notice, action message, and busy/slow flags
into one described outcome. The Mission 48 contract covers these logical states:

| Logical state | Source of truth | Student-visible handling |
|---|---|---|
| Signed out | no Firebase user | Sign-in/register controls only. |
| Authenticating | operation gate busy | Progress state; duplicate identity actions are blocked until settlement. |
| Registration pending | create operation in flight | Busy state; dialog close does not lose late success. |
| Account created | create success | Account exists; verification step follows. |
| Verification request accepted | verification send resolved | Copy distinguishes provider acceptance from actual inbox delivery. |
| Verification request failed | mapped error | Origin fault vs quota/cooldown vs network/generic with correct next action. |
| Email unverified | Firebase user with `emailVerified=false` | Verification-pending screen; resend cooldown; check verification. |
| Email verified | refreshed user / backend response | Prompt/retry server authorization; fresh token forced before retry. |
| Checking server authorization | capability pending | No private controls; bounded waiting and slow feedback. |
| Authorized | server capability authorized | Private dashboard and student data. |
| Not enrolled | server capability not enrolled | Enrollment status; no private data leak; review/production separated. |
| Account disabled | Firebase/backend error | Disabled copy; no private controls. |
| Session expired | backend 401 / expired token | Re-authenticate; clear stale private bindings. |
| Backend unavailable | network/5xx/cold start | Recoverable error with retry; never claims auth success as access. |
| Rate limited | `tooMany` / quota error | Cooldown view; resend withheld until timer expiry; no auto-retry loop. |
| Configuration unavailable | origin/host/missing config | Actionable configuration/host guidance; no production fallback for non-production hosts. |
| Recoverable error | mapped generic/timeout | Retry with operation/account binding. |

`describeAuthOutcome` is the central presenter that turns this state into title/body/actions. The
Mission 48 changes add account binding, origin fault presentation, timeout/busy status, and profile
update notes without introducing private controls before server authorization.

## 4. Operation and account binding

```text
UI action (sign in / register / link / resend / check / password)
        │
        ├─ host guard (Google only) ──► blocked host guidance (no dead button)
        ├─ createOperationGate().run(key, fn) ──► one identity operation in flight
        │        └─ underlying promise settles before gate releases (timeout ≠ free retry)
        ├─ authActionRequest id captured ──► result applied only if request is current
        └─ result carries uid ──► notice / actionMessage / capability rendered only for same uid
```

- **Cross-tab email lease:** `localStorage` (with `sessionStorage`/memory fallback) stores
  `bursyar:email-delivery:v1` with cooldowns and in-flight lease. Each guard has a unique `guardId`;
  only the owner clears its lease; expired leases (15 s) are reclaimed; storage failures fall back
  safely.
- **Cooldown timer:** one bounded `setTimeout` tied to `retryAfter` re-emits state when the cooldown
  expires so the resend action returns without reload. It re-arms on clock adjustment; there is no
  automatic send retry.

## 5. Sign-in / registration flows

### Email/password registration

1. Validate email/password (8–128 characters; enumeration-protected error messages).
2. Gate acquires; `createEmailAccount` calls Firebase account creation.
3. If creation fails: map error to copy; gate releases after promise settlement.
4. If creation succeeds: optional profile update; a failure is stored as
   `profileUpdateProblem` and does **not** fail registration.
5. Send verification email through delivery guard (continue URL only for exact registered host;
   loopback continue URL omitted outside emulator; origin rejections cached and next explicit
   attempt omits settings; no auto-retry).
6. UI outcome: `createdSent` (with optional profile note) or verification request failure, plus
   pending verification state. Retrying does not create a duplicate account.

### Google sign-in / registration

1. Host guard verifies current origin is allowed and Google is available for this environment.
   Preview/local without Google config show actionable host guidance instead of a silent dead
   button.
2. Production contract uses `authHandlerMode: "same-origin"`; Vercel serves host-scoped
   `/__/auth/:path*` and `/__/firebase/init.json` proxies to the exact Firebase project's handler,
   so redirect auth uses first-party storage. Preview/local use `firebase-hosted` only where
   configured; unknown hosts fail closed.
3. Popup flow handles success, cancellation, popup blocked, and network errors; redirect fallback
   is used only under supported configuration and redirect restoration is handled on load.
4. New Google user still passes through verification/enrollment policy exactly like email users;
   Google sign-in never grants BursYar private access by itself.

## 6. Google/email account linking

Both orders preserve one UID:

- **Email first, Google later:** Student signs in with password, starts Google link; if Google
  credential belongs to an existing account, Firebase returns collision; supported Firebase
  credential linking is used after ownership proof; a pending credential is memory-only, TTL 10 min,
  single-use, cleared on mismatch/cancel/sign-out/auth change.
- **Google first, email later:** Student signs in with Google, adds password credential through
  account security with current-UID/mount checks; collision/credential-in-use errors are mapped
  without merging by email string.

Pending credentials never enter localStorage, diagnostic logs, or another account's UI.

## 7. Backend authorization boundary

`engine/auth.js` runs for every private endpoint. The Mission 48 policy layer:

1. Verifies the Firebase token using existing signature/issuer/audience/expiry checks.
2. Requires a supported sign-in provider (`google.com` or `password` from the frozen allowlist);
   missing/other providers are rejected with 401 `unauthorized`.
3. Preserves verified-email requirements where policy requires them.
4. Resolves enrollment server-side from claims/configuration: review enrollment, production
   enrollment, and public-beta gates remain separate. A review credential cannot open production;
   a staging credential cannot open production; Firebase auth success alone never opens private
   endpoints.
5. All private routes (profile, documents, OCR-reviewed content, saved scholarships, plans,
   assessments, AI consent, export, deletion) continue to use the same authorization wrapper; no
   gate was weakened and public enrollment remains inactive.

## 8. Environment and auth handler architecture

- **Production:** exact host `bursyar.vercel.app`, Firebase project
  `afghanistanian-scholarships`, auth domain `afghanistanian-scholarships.firebaseapp.com`,
  contract `same-origin`, backend `https://bursyar-api.onrender.com`, storage `production`,
  enrollment `closed_pilot`.
- **Staging:** stable host `staging.borsiyeh.com`, review backend `bursyar-release-review.onrender.com`,
  storage `review`; separate non-production Firebase project required (currently
  `owner_action_required`, null Firebase fields).
- **Preview:** no stable host, never trusts temporary `*.vercel.app` URLs, review backend/storage,
  separate review Firebase project required or Firebase unconfigured; Google hidden when not
  configured.
- **Local:** loopback only, `demo-bursyar` Auth emulator, HTTP loopback allowed only in emulator
  mode.
- **Planned public:** `borsiyeh.com`, `www.borsiyeh.com`, `borsiyeh.org` declared inactive and
  fail closed until explicit owner activation.

## 9. Failure behavior

- **Provider unavailable/network:** bounded timeout, clear retry, no duplicate automatic sends.
- **Quota/rate limit:** cooldown message, resend withheld, single timer re-enables action.
- **Origin/continue URL rejected:** configuration-fault message, cached origin avoidance for next
  explicit request, no `tooMany` mislabel, no production link on non-production host.
- **Backend cold start/5xx:** server-authoritative capability remains unset; UI shows recoverable
  backend error instead of false authorization.
- **Account switch/sign-out:** all notices, action messages, capability, and security actions are
  UID/mount bound; stale private content is cleared.

## 10. Architectural limits carried forward

- Mission 48 did not change OCR, eligibility, Admin Studio, Research Studio, or Firebase rules.
- Same-origin auth handler proxy, hosted OAuth, real inbox delivery, and browser storage behavior
  require owner-approved staging/production deployment and were **NOT RUN**.
- Separate staging/preview Firebase project is unresolved by design and blocks hosted acceptance.
