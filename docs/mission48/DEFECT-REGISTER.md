# Mission 48 — Defect Register

- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Implementation/test candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Mission 48B code candidate / CI:** `c353127664383896e704422373be9fc7ca82a42d`; web checks
  run `52090281668` and Visual and UX run `52090281646` completed `success`.
- **Evidence legend:** **PASS** = observed local or CI test result; **NOT RUN** = unavailable,
  hosted-only, or deliberately blocked; **CI** = GitHub Actions on exact pushed SHA. CI PASS below
  applies to code candidate `c353127…`; hosted acceptance remains NOT RUN.

Each defect records reproduction, root cause, changed files, implementation, regression tests,
actual local result, remaining limitation, and owner/provider actions.

---

## M48-D01 — Backend accepts unsupported or missing sign-in providers

- **Severity:** Critical (authorization boundary).
- **Reproduction:** `engine/auth.js` only denied anonymous/phone; a Firebase token with
  `firebase.sign_in_provider = 'github.com'` or a missing claim passed the provider policy check.
- **Root cause:** Incomplete denylist, plus a stale reference to `DISALLOWED_PROVIDERS`; no explicit
  supported-provider allowlist for every enrollment mode.
- **Changed files:** `engine/auth.js`; provider fixtures in the API/engine tests (e.g.
  `tests/account-capability.test.js`, `tests/server.test.js`, `engine/routing.test.js`, and the
  fixture files listed in the commit diff); `tests/mission48-auth-reliability.test.js`.
- **Implementation:** Frozen `SUPPORTED_SIGN_IN_PROVIDERS = ['google.com', 'password']`,
  `isSupportedProvider`, `identify` rejects missing/unsupported providers with 401 `unauthorized`.
  Review enrollment and verified-email checks do not bypass provider policy or production isolation.
- **Regression tests:** `backend accepts only google.com and password, in every enrollment mode,
  including a missing claim`; `verified email and review enrollment never bypass provider policy or
  production isolation`; `unverified password accounts are refused before enrollment and verified
  ones still need the server policy`.
- **Actual results:** PASS locally as part of `npm run test:mission48` (27/27) and full `npm test`
  (1489 passed, 0 failed at `6d04bb8…` content); CI auth-release-gate and verify jobs passed on
  `c353127…`.
- **Remaining limitations:** Real Firebase token signature/issuer/audience verification was not
  exercised against hosted staging in Mission 48; deployed backend SHA must be aligned.
- **Owner/provider actions:** Deploy the reviewed backend at the same candidate SHA before hosted
  acceptance; verify `/health` build commit.

## M48-D02 — Origin/domain rejection misclassified as rate limiting

- **Severity:** High.
- **Reproduction:** `emailAuthProblem` mapped `auth/unauthorized-domain`,
  `auth/unauthorized-continue-uri`, and `auth/email-continue-unsupported` to `tooMany`; the UI
  showed a resend cooldown instead of a configuration fault, and could hide resend or mislead the
  student. The Mission 33 guard still caches the rejected origin and omits the continue URL on the
  next explicit attempt.
- **Root cause:** Error mapping folded deployment/origin faults into the throttling bucket; status
  view had no distinct origin outcome.
- **Changed files:** `src/auth-email.js`, `src/auth-status.js`, `src/auth-copy.js`,
  `tests/auth-email.test.js`, `tests/auth-email-verification.test.js`,
  `tests/mission22-auth-status.test.js`, `tests/mission33-remediation.test.js`,
  `verification/auth-feedback-browser.mjs`, `verification/mission33-email-delivery-browser.mjs`,
  `tests/mission48-auth-reliability.test.js`, `docs/TRANSLATION-REVIEW.json`.
- **Implementation:** New `emailOriginNotAuthorized` copy key; origin errors map to it; origin
  cooldown is distinct from `tooMany`; `createdEmailFailed`/`verificationSendFailed` retain
  `reason:'tooMany'` only for real throttling; recovery copy is actionable (owner configures
  authorized domain/continue URL, student refreshes/uses another host) and does not claim quota
  exhaustion. Continue-fallback call count in `src/auth.js` remains exactly three.
- **Regression tests:** `origin and continue URL rejections are configuration faults, never rate
  limits`; `origin failure view is distinct from throttling, never offers resend during cooldown,
  and recovers after expiry`; updated Mission 22/33 assertions.
- **Actual results:** PASS in Mission 48 suite (27/27), post-audit focused auth set (103/103), and full `npm test`.
- **Remaining limitations:** Real hosted Firebase rejection (authorized domain missing) not
  triggered. `test:mission33-email` passes locally (58 checks) and in CI emulator job
  `161067211730` on `c353127…`.
- **Owner/provider actions:** Add exact staging/production hosts to Firebase Authorized domains and
  continue URL allowlist; run hosted smoke after approval.

## M48-D03 — Partial registration success reported as registration failure

- **Severity:** High.
- **Reproduction:** `createUserWithEmailAndPassword` succeeded, then `updateProfile` failed;
  existing code propagated the failure as registration failure even though the Firebase account
  existed, inviting a retry that would hit `email-already-in-use`.
- **Root cause:** Account creation, optional profile update, and verification-email request were
  coupled in one try/catch and one UI outcome.
- **Changed files:** `src/auth-registration.js` (new), `src/auth.js`, `src/auth-status.js`,
  `src/account-panel.js`, `src/auth-copy.js`, translation registry, `tests/mission48-auth-reliability.test.js`.
- **Implementation:** `createEmailAccount` separates creation, profile update, and verification
  request outcomes; returns `profileUpdated`, `profileUpdateProblem`, and verification outcome;
  status view appends `createdProfileUpdateNote` to `createdSent` when the account exists but the
  name was not saved; registration outcome 1–7 categories are represented in UI copy and flow.
- **Regression tests:** `createdSent records a failed optional display name without claiming
  registration failed`; `registration separates account creation, optional profile update and
  verification request`.
- **Actual results:** PASS in Mission 48 suite (27/27) and full suite.
- **Remaining limitations:** Real Firebase `updateProfile` failure and email delivery on hosted
  staging not executed.
- **Owner/provider actions:** Verify Firebase profile/email templates in staging project; run hosted
  synthetic registration after approval.

## M48-D04 — Cross-tab duplicate verification/reset sends consume quota

- **Severity:** High.
- **Reproduction:** Two tabs creating email delivery guards against the same shared storage could
  both start a request, or a guard could release another guard's lease (owner collision).
- **Root cause:** In-flight state was per-instance or stored without a unique owner ID; no short
  cross-tab lease with stale recovery and owner-checked release.
- **Changed files:** `src/auth-email.js`, `src/account-panel.js`, `src/account-security.js`,
  `tests/auth-email.test.js`, `tests/auth-email-verification.test.js`,
  `tests/mission48-auth-reliability.test.js`.
- **Implementation:** `EMAIL_LEASE_MS = 15_000`; per-guard unique `guardId`; `inflight` entries
  sanitized, persisted, and cleared only by their owner; expired leases are reclaimed; a second tab
  gets a sanitized `auth/email-in-flight` result without sending; cooldown remains shared.
- **Regression tests:** `a second tab cannot double-send a verification or reset email while the
  first is on the network`; `an expired cross-tab lease does not lock email forever and a new owner
  releases only its own lease`; existing Mission 33 guard tests pass.
- **Actual results:** PASS locally; Mission 48 suite 27/27 and post-audit focused auth set 103/103.
- **Remaining limitations:** Real two-browser/two-profile timing not run; unit test uses shared
  storage simulation.
- **Owner/provider actions:** Monitor Firebase email quota; configure billing/abuse alerts only
  after owner approval.

## M48-D05 — Stale notices/capabilities paint on another account

- **Severity:** High (account-switch data leakage / misleading status).
- **Reproduction:** A notice created for UID A remained visible after account B signed in; a
  capability resolved for A could be shown while B was active.
- **Root cause:** Status notices, action messages, and capability state had no account binding;
  async results were not checked against current UID.
- **Changed files:** `src/auth-operation.js` (new), `src/auth-status.js`, `src/main.js`,
  `src/account-security.js`, `src/account-panel.js`, `tests/mission48-auth-reliability.test.js`.
- **Implementation:** `noticeBelongsToAccount` and `capabilityBelongsToAccount` now fail closed:
  data carrying a UID is hidden when `account` is null, signed out, missing a UID, or has a
  different UID; only data with no UID is treated as general page state. Null capability remains
  allowed as "no server answer yet". UID is carried on notices/action messages and capability;
  account-change invalidation clears stale private status; security actions check `stillCurrent(uid)`.
- **Regression tests:** `notices, action messages and capabilities never paint on a different
  account` (now also asserts signed-out, `undefined`, empty-object and partial-account cases);
  `late timeout success still renders and account actions bind to the account that started them`.
- **Actual results:** PASS in Mission 48 suite.
- **Remaining limitations:** Rendered browser UI and account-switch paths pass in CI browser
  and emulator jobs on `c353127…` (mocked/local emulator evidence); hosted staging account
  switching NOT RUN.
- **Owner/provider actions:** None for code; perform account-switch check during hosted acceptance.

## M48-D06 — Late, timed-out, or simultaneous auth operations overwrite sessions

- **Severity:** High.
- **Reproduction:** Starting a second identity action while the first was in flight allowed
  interleaving; a timed-out call could release controls while still running; late sign-in/redirect
  results could apply after a newer account action.
- **Root cause:** No serialized operation gate with settlement tracking; no operation identifier
  binding between UI request and result; timeout handling rejected before the provider settled.
- **Changed files:** `src/auth-operation.js` (new), `src/auth.js`, `src/main.js`,
  `src/account-panel.js`, `src/account-security.js`, `src/sign-in-action.js`,
  `src/auth-feedback.js`, `src/auth-copy.js`, tests.
- **Implementation:** `createOperationGate()` admits one identity operation at a time and holds the
  gate until the underlying promise settles; `withTimeout` gives a student-facing timeout without
  allowing a duplicate operation; `authActionRequest` binds results; late create success is
  delivered to the account panel and triggers `account-updated`; sign-in/redirect/link/change-password
  paths use the gate and account binding.
- **Regression tests:** `one identity operation runs at a time and a timed-out call holds the gate
  until it settles`; `late timeout success still renders and account actions bind to the account
  that started them`; existing mission22/33 race tests.
- **Actual results:** PASS locally.
- **Remaining limitations:** Real slow-network/popup-blocked browser flows NOT RUN (hosted/browser
  prerequisites unmet).
- **Owner/provider actions:** Run slow-network and blocked-popup scenarios in Phase 14 staging.

## M48-D07 — Pending Google link credential lifetime and reuse

- **Severity:** Medium (security/account integrity).
- **Reproduction:** A pending link credential could survive account switching/cancellation and be
  reused later; account mismatch did not consistently clear it.
- **Root cause:** Pending credential stored without bounded TTL, single-use consumption, or
  clear-on-mismatch/account-change rules.
- **Changed files:** `src/auth-linking.js` (new), `src/auth.js`, `src/account-security.js`,
  `tests/mission48-auth-reliability.test.js`.
- **Implementation:** `createPendingGoogleLinkStore` keeps credentials in memory only, TTL 10
  minutes, single use, and clears on mismatch, cancellation, sign-out, and account change. Its
  `accountChanged(user, previousUid)` transition keeps the pending credential during a matching
  password sign-in whose `onAuthStateChanged` listener fires before the sign-in promise resolves,
  and clears it for a different account, sign-out, or partial/no-email account. `accountAction('signIn')`
  consumes the credential using the signed-in account's own email before `linkWithCredential`;
  never stores passwords/OAuth tokens in localStorage; account collision uses supported Firebase
  credential linking and keeps one UID.
- **Regression tests:** `pending Google credential expires, is single-use, and clears on mismatch
  or cancellation`; post-audit behavioral test `a matching password sign-in keeps the pending
  Google credential through the auth listener and links one UID` (simulates listener-before-promise
  ordering, different account, sign-out, same-account refresh, partial account); emulator suite
  `npm run test:auth-emulator` reports `linking: "merged_by_firebase"` with 40 checks passed.
- **Actual results:** PASS locally; emulator PASS (`liveFirebaseVerified:false`).
- **Remaining limitations:** Real Google popup/redirect collision and account chooser NOT RUN.
  Synthetic browser linking suite `verification/auth-linking-browser.mjs` passes locally (36
  checks) and in CI browser job `161067211433` on `c353127…` after the redirect-remount fix.
- **Owner/provider actions:** Register exact OAuth redirect handlers; run hosted both-order linking
  checks with approved synthetic identities.

## M48-D08 — Host guidance and allowlist could route users to production

- **Severity:** High (environment isolation/security).
- **Reproduction:** On loopback/preview with an origin rejection, the old guidance offered a
  production recovery link; temporary Vercel/firebaseapp/web.app hosts could be treated as
  authorized; staging could be handed the production recovery URL; Google button could remain
  visible without actionable host guidance.
- **Root cause:** Host classification and recovery URL selection were not exact-host allowlisted;
  no host availability guard before Google sign-in.
- **Changed files:** `src/auth-host.js`, `src/auth.js`, `src/sign-in-action.js`,
  `src/account-panel.js`, `tests/auth-host.test.js`, `verification/auth-feedback-browser.mjs`,
  `tests/mission48-auth-reliability.test.js`, `tests/mission48-environment.test.js`.
- **Implementation:** Exact host allowlist/classification (production/staging/preview/development);
  rejects malformed/wildcard/temp hosts and declared `.firebaseapp.com`/`.web.app` hosts; unknown or
  unconfigured preview never receives a production recovery URL; staging recovery is null; preview
  also has no dead-end staging link while staging is pending owner action; Google guard shows an
  actionable host box with exact host guidance rather than silently hiding or offering production.
- **Regression tests:** `host guidance is exact-host-only, never sends staging or preview to
  production, and declares same-origin auth domains`; rewritten `tests/auth-host.test.js`; env suite
  drift/allowlist checks.
- **Actual results:** PASS locally; `auth-feedback-browser`, `signed-out-browser`, and related
  auth/visual browser checks pass in CI browser job `161067211433` on `c353127…`.
- **Remaining limitations:** Hosted preview/staging deployment hostname behavior and genuine
  provider UI are NOT RUN; browser script expectations cover the new copy/no production link.
- **Owner/provider actions:** Keep preview/staging protected; never add temporary Vercel hostnames
  to Authorized domains; verify new preview manually once browser tooling is available.

## M48-D09 — Staging/preview environment contamination and missing drift validator

- **Severity:** Critical (could expose production auth/storage from staging).
- **Reproduction:** Repository review showed staging values linked to production Firebase/backend;
  `VITE_AUTH_AUTHORIZED_HOSTS` had branch-specific older preview entries without a matching
  final-closure entry; no validator existed to catch drift before deployment.
- **Root cause:** Environment configuration was implicit and duplicated across Vercel rewrites,
  workflow, env example, and documentation.
- **Changed files:** `config/auth-environments.json` (new), `scripts/validate-auth-environment.mjs`
  (new), `vercel.json`, `.env.example`, `package.json`, `.github/workflows/web-checks.yml`,
  `tests/mission48-environment.test.js`.
- **Implementation:** Explicit environment contract with fail-closed validation; staging/preview
  marked `owner_action_required` with null Firebase values; planned public domains inactive;
  validator checks contract consistency, Vercel host-gated auth rewrites/CSP, workflow cheap gate
  and release job, `.env.example` documentation, and never echoes API keys. Auth rewrites are
  permitted only for active, configured, non-emulator HTTPS contract hosts and must target that
  host's own Firebase authDomain; a configured active staging host may own its staging rewrite
  while unknown/temporary/planned hosts and production targets are rejected (so OA-04 is
  compatible with validation). `VITE_AUTH_HANDLER_MODE` selects same-origin for production
  contract; preview/local keep firebase-hosted with Google hidden unless configured.
- **Regression tests:** `tests/mission48-environment.test.js` (9 tests): checked-in contract
  consistency, repository drift fail-closed, production alignment and drift failures, staging
  isolation, preview never trusting temporary hosts, local loopback-only, contract mutations,
  missing rewrite/CSP/wrong project detection, and post-audit `a configured staging auth rewrite
  passes validation and cannot target production or an unknown host`.
- **Actual results:** `npm run validate:auth-env` PASS static (113 checks, 2 owner actions, exit 0).
  `--env production|staging|preview|local` exits 1 with deployment failures because Vercel
  environment variables and separate staging/preview Firebase config are intentionally not set
  in this workspace (10/18/5/7 failures) — fail closed as designed.
- **Remaining limitations:** Separate staging/preview Firebase project IDs/auth domains are unknown
  (owner action); deployment-time validator must run with Vercel env in the target environment.
- **Owner/provider actions:** See `OWNER-ACTIONS.md` (OA-01 to OA-06): create/choose separate
  non-production Firebase project, fill contract, set Vercel env per environment, add exact
  rewrites and Authorized domains, align Render staging backend/storage.

## M48-D10 — Google redirect breaks under third-party storage blocking

- **Severity:** High (Google sign-in availability).
- **Reproduction:** Cross-origin `signInWithRedirect` to a `firebaseapp.com` auth domain relies on
  third-party storage in browsers that block it (privacy modes / modern Safari/Firefox policies).
  The repo had no same-origin auth handler proxy and preview hosts were not explicitly excluded
  from Google sign-in.
- **Root cause:** Auth handler architecture and deployment configuration were not aligned with the
  official Firebase redirect best practices for Safari/browser storage partitioning.
- **Changed files:** `vercel.json`, `config/auth-environments.json`, `scripts/validate-auth-environment.mjs`,
  `src/auth.js`, `src/auth-host.js`, `src/sign-in-action.js`, `src/account-panel.js`,
  `.env.example`, `tests/mission48-*`.
- **Implementation:** Host-scoped Vercel rewrites for `/__/auth/:path*` and
  `/__/firebase/init.json` to the production Firebase auth handler only when the host is
  `bursyar.vercel.app`; production contract uses `authHandlerMode: "same-origin"`; CSP allows frames
  from self and Google accounts only; runtime resolves same-origin auth domain with fail-closed
  behavior for unregistered hosts; preview/local use firebase-hosted with Google hidden and
  actionable guidance when unavailable.
- **Regression tests:** `host guidance is exact-host-only...declares same-origin auth domains`;
  environment suite `static repository validation pins the same-origin auth proxy, CSP, host
  routing and CI gate`; production align/drift test.
- **Actual results:** PASS statically/unit-tested; **actual Google OAuth NOT RUN**.
- **Remaining limitations:** Vercel host-scoped rewrites/CSP and Firebase OAuth callback
  registration cannot be verified locally; production Vercel env `VITE_AUTH_HANDLER_MODE=same-origin`
  must be set by owner; handler cookie/proxy behavior on protected deployments untested.
- **Owner/provider actions:** Set production Vercel env vars; verify Firebase Authorized domains and
  OAuth redirect URI `https://bursyar.vercel.app/__/auth/handler`; test real Google sign-in only on
  approved protected staging first; coordinate production rollout after approval.

## M48-D11 — CSP wildcard trusts any `*.firebaseapp.com` frame

- **Severity:** Medium (security hardening).
- **Reproduction:** `vercel.json` CSP contained `frame-src 'self' https://*.firebaseapp.com ...`,
  allowing framing from any Firebase-hosted subdomain.
- **Root cause:** Broad wildcard used to make popup/redirect auth work instead of explicit hosts.
- **Changed files:** `vercel.json`, `scripts/validate-auth-environment.mjs`, `tests/mission48-environment.test.js`.
- **Implementation:** Wildcard removed from `frame-src`; production policy uses `'self'` and
  `https://accounts.google.com`. Validator fails if wildcard returns; connect-src remains restricted
  to self and Google Identity Toolkit/secure token/Google APIs endpoints.
- **Regression tests:** environment test asserts no wildcard frame-src and host-routed auth
  rewrites; repository drift test fails on wildcard CSP.
- **Actual results:** PASS static validator and tests.
- **Remaining limitations:** Live response headers on Vercel not inspected (no deployment).
- **Owner/provider actions:** Verify CSP response headers after owner-approved deployment.

## M48-D12 — Ambiguous failure copy for timeout/busy/in-flight/origin states

- **Severity:** Medium (student recovery confusion).
- **Reproduction:** Timeout, busy, cross-tab in-flight, and origin configuration failures fell back
  to generic retry copy; users could not distinguish request accepted vs delivery failure vs
  configuration fault.
- **Root cause:** Copy keys and feedback mappings did not cover the new failure classifications.
- **Changed files:** `src/auth-copy.js`, `src/auth-feedback.js`, `src/auth-email.js`,
  `src/auth-status.js`, `src/sign-in-action.js`, `src/account-panel.js`,
  `docs/TRANSLATION-REVIEW.json`, `scripts/mission31-localization-audit.mjs`, generated
  `docs/mission31/*` worksheets, tests.
- **Implementation:** New EN/FA/PS strings for timeout, busy, in-flight, origin not authorized,
  operation in progress, profile update note, and verification origin title/body; all registered
  `PENDING_HUMAN_REVIEW` (401 registry rows). No claim of human translation approval.
- **Regression tests:** `new sign-in failure copy exists in all languages and maps timeout and
  in-progress states`; `auth dictionaries keep the same keys in English, Dari and Pashto with the
  new strings pending review`; full localization tests updated to exact 401-row registry.
- **Actual results:** Localization audit PASS (401 pending, 0 placeholder drift, 12/12 patches,
  0 unregistered); local tests PASS.
- **Remaining limitations:** Dari/Pashto wording has not been human-reviewed; actual email
  delivery/accepted distinction cannot be observed without hosted inbox.
- **Owner/provider actions:** Human translator review of the Mission 48 worksheet rows; keep
  PENDING until reviewed.

## M48-D13 — Dialog-rendering race and late registration success

- **Severity:** Medium.
- **Reproduction:** Closing/reopening the account dialog while a registration promise was in flight
  could let the old mount paint into a new dialog or drop a successful late outcome; callback
  handlers used stale DOM references.
- **Root cause:** Account panel handlers did not check mount identity after awaits; late create
  success had no event path to refresh the current dialog.
- **Changed files:** `src/account-panel.js`, `src/sign-in-action.js`, `src/auth.js`,
  `src/main.js`, `src/account-security.js`, tests.
- **Implementation:** `isCurrentMount()` guards async renders; late registration success invokes
  the account-updated path; shared jump focuses visible button/email field; recovery link uses
  only contract-provided `recoveryUrl`; mount/render sequence checks.
- **Regression tests:** `late timeout success still renders and account actions bind to the
  account that started them`; existing mission22/33 wiring tests.
- **Actual results:** PASS locally in jsdom/unit tests.
- **Remaining limitations:** Synthetic browser dialog interaction and focus restoration pass in
  CI browser/emulator jobs on `c353127…`; hosted browser dialog interaction NOT RUN.
- **Owner/provider actions:** Repeat close/reopen and late-success flow during hosted browser
  acceptance.

## M48-D14 — No permanent authentication regression gate

- **Severity:** High (recurrence prevention).
- **Reproduction:** Regression failures could recur because CI did not run a dedicated environment
  contract validator or Mission 48 auth suite, and staging host drift was only discovered by manual
  inspection.
- **Root cause:** Authentication checks were scattered across historical tests without a mandatory
  pre-deployment consistency step.
- **Changed files:** `.github/workflows/web-checks.yml`, `package.json`,
  `scripts/validate-auth-environment.mjs`, `config/auth-environments.json`,
  `tests/mission48-auth-reliability.test.js`, `tests/mission48-environment.test.js`.
- **Implementation:** Added `validate:auth-env` and `test:mission48` scripts; `web-checks.yml`
  runs validator in verify step and adds dedicated `auth-release-gate` job running validator,
  Mission 48 suite, and authentication node tests. The workflow ran on the isolated candidate
  branch after protected-preview-only behavior was verified.
- **Regression tests:** environment suite asserts CI has the dedicated Mission 48 job and scripts
  exist; Mission 48 suite 27 tests.
- **Actual results:** Local `npm run test:mission48` PASS 27/27; `npm run validate:auth-env` PASS
  113 checks. **CI PASS on `c353127…`:** web checks run `52090281668` (`verify`
  `161067211521`, `auth-release-gate` `161067211459`, `browser` `161067211433`, `emulator`
  `161067211730`, `scan-webkit` `161067211400`, and others all `success`) and Visual/UX run
  `52090281646` `success`.
- **Remaining limitations:** Branch protection / required-check configuration was not re-queried;
  CI green does not replace independent review or hosted acceptance. Prior candidate SHAs
  `1f5146f…` and `6d04bb8…` had failed intermediate runs, fixed in `c353127…`.
- **Owner/provider actions:** Keep preview protection enabled; resolve the unresolved legacy
  Amplify URL and the shared-Firebase owner-decision conflict; complete independent review and
  hosted acceptance prerequisites.

---

## Regression-protected historical controls

### M48-R01 — Token refresh after verification and server-authoritative capability

- **Severity:** High (historical control; no regression allowed).
- **Reproduction/risk:** After email verification, cached ID tokens must refresh before backend
  authorization is retried; UI capability must come from the server, not from Firebase sign-in.
- **Root cause (historical):** Prior Missions 22/33 fixed token freshness and server capability.
- **Changed files:** `tests/mission48-auth-reliability.test.js` (coverage); integration points in
  `src/main.js`/`src/auth.js` preserve existing behavior.
- **Implementation:** Test asserts `verification refresh forces a fresh token and private capability
  stays server-authoritative`; no weakening of gates. No OCR/eligibility change.
- **Regression tests:** `verification refresh forces a fresh token and private capability stays
  server-authoritative`; existing auth-status tests.
- **Actual results:** PASS in Mission 48 suite and full suite.
- **Remaining limitations:** Actual refreshed token acceptance by hosted backend NOT RUN.
- **Owner/provider actions:** Validate refreshed token on staging during Phase 14.

### M48-R02 — Unverified, unenrolled, and review isolation

- **Severity:** Critical (historical security gate).
- **Reproduction/risk:** Unverified password accounts must be refused before enrollment; verified
  accounts still need server policy; review enrollment must not grant production access.
- **Root cause (historical):** Existing server-authoritative enrollment gates.
- **Changed files:** `tests/mission48-auth-reliability.test.js`; existing engine tests and fixtures;
  no gate weakened.
- **Implementation:** Tests combine provider allowlist with unverified/enrollment/review cases;
  enum remains closed pilot; public beta untouched.
- **Regression tests:** `verified email and review enrollment never bypass provider policy or
  production isolation`; `unverified password accounts are refused before enrollment and verified
  ones still need the server policy`.
- **Actual results:** PASS locally.
- **Remaining limitations:** Hosted staging synthetic enrollment NOT RUN.
- **Owner/provider actions:** Approve synthetic identities; configure review enrollment in staging.

### M48-R03 — Account data isolation and sign-out cleanup

- **Severity:** High (historical gate).
- **Reproduction/risk:** Stale private info must not remain after sign-out/account switch; saved
  student data must not be silently discarded.
- **Root cause (historical):** Existing account-bound storage/UI guards.
- **Changed files:** `src/account-security.js`, `src/main.js`, `src/account-panel.js`,
  `src/auth-status.js` account binding; existing tests unchanged in meaning.
- **Implementation:** All async account actions check current UID; notices/capabilities bind to
  UID; sign-out catches and clears binding; full suite includes existing data-isolation tests.
- **Regression tests:** `notices, action messages and capabilities never paint on a different
  account`; `late timeout success still renders and account actions bind to the account that
  started them`; existing Mission 22/27/34 suites in `npm test`.
- **Actual results:** PASS locally; 5 tests skipped by existing conditional runner, 0 failures.
- **Remaining limitations:** Synthetic browser two-tab regression passes in CI browser job
  `161067211433`; hosted multi-tab, private-browsing, and shared-device behavior NOT RUN.
- **Owner/provider actions:** Include hosted account switching/shared-device checks in Phase 14
  after resolving the shared-Firebase conflict.

### M48-R04 — Mission 42 OCR/eligibility coordination without regression

- **Severity:** High (independently cleared pipeline boundary).
- **Reproduction/risk:** Any change to OCR or eligibility unknown semantics could invalidate the
  independent OCR clearance tied to `ff7f45a…`.
- **Root cause (historical):** Mission 42 open items remain outside Mission 48 scope.
- **Changed files:** None in OCR pipeline by Mission 48; PR #203's independent fixes
  (`engine/deterministic.js` C42-09 fix `38beaa1…`, flaky stalled-OCR test fix `1596fef…`) were
  preserved by merge commit `fea5e24…`. Registry reconciliation only updates
  `docs/TRANSLATION-REVIEW.json` and generated Mission 31 worksheets for Mission 48 strings.
- **Implementation:** No OCR redesign by Mission 48, no unknown-semantics weakening. C42-09 fix
  from PR #203 is present; M42-01–06 second review found no blocker. OCR unit/regression tests run
  inside `npm test`; OCR browser suites run in CI.
- **Regression tests:** Full `npm test` includes Mission 24/41/42 journal, OCR language, damage,
  JPEG guard, and uncertain-evidence unit tests; all pass. CI browser job runs Mission 38/39/40/
  41/42 + transcript/table OCR regressions, document OCR integration, and scan-webkit Mission 40.
- **Actual results:** Local unit coverage PASS; CI on `c353127…` PASS (browser `161067211433`,
  scan-webkit `161067211400`); translation registry audit PASS (401 pending, 0 drift).
- **Remaining limitations:** Multilingual conflicting GPA feedback, JPEG dimension guard edge,
  translation human review, and M42-07 physical-device verification remain open. Independent OCR
  clearance stays tied to `ff7f45a…` until a focused independent recheck.
- **Owner/provider actions:** Keep OCR clearance tied to original SHA; schedule focused recheck for
  any candidate that changes OCR/eligibility content; retain M42-07 as open; resolve shared
  Firebase conflict and legacy Amplify URL before hosted acceptance.
