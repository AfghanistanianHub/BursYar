# Mission 48 — Authentication Forensic Audit

- **Date:** 2026-12-27
- **Repository:** `AfghanistanianHub/BursYar`
- **Work branch:** `freebuff/bff9ce68e1ab45694c2ac88c`
- **Audited baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Implementation/test candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
- **Mission 48B code candidate / CI:** `c353127664383896e704422373be9fc7ca82a42d`; web checks run `52090281668` and Visual and UX run `52090281646` completed `success` (commits `fea5e24…`, `1f5146f…`, `6d04bb8…`, `c353127…` documented in `INDEPENDENT-AUDIT-HANDOFF.md`).
- **OCR clearance baseline:** `1c707bf1a1fe4bfe368de00a3ca4f7fa2af66e13/audit/mission42/FINAL-OCR-CLEARANCE-ff7f45a.md` (still tied to `ff7f45a…`)
- **Scope:** student-facing BursYar only. Admin Studio, Research Studio, OCR pipeline, and eligibility rules were not modified.

## 1. Executive summary

The recurring student authentication failures were not one bug. They were several independent
failure modes spread across the client, the authentication provider boundary, the backend
authorization check, the email delivery guard, account switching, and deployment configuration.

| Area | Baseline finding | Mission 48 change |
|---|---|---|
| Backend provider policy | Rejected anonymous/phone only; other non-password providers and a missing provider claim could pass. | Explicit frozen allowlist: `google.com` and `password` only; missing/other providers return 401. |
| Origin/domain errors | `unauthorized-domain`, `unauthorized-continue-uri`, and `email-continue-unsupported` were mapped to the rate-limit (`tooMany`) outcome. | Dedicated configuration-fault path (`emailOriginNotAuthorized`) with its own title, body, and action policy; never treated as a cooldown. |
| Registration outcome | Account creation, optional display-name update, and verification request were reported as one outcome. A profile-update failure looked like a failed registration. | `createEmailAccount` returns separate creation, profile-update, and verification results; UI shows the account exists and asks for verification instead of re-registering. |
| Duplicate email requests | Concurrent tabs could both send verification/reset email and consume provider quota. | Cross-tab request lease (`15 s`) with unique owner ID, sanitized persistence, stale-lease recovery, and per-action/per-address cooldown. |
| Account switching | Stale notices, action messages, and capabilities could render against a different signed-in account. | UID/account binding on notices, action messages, capabilities, security actions, and operation results. |
| Late/timeout responses | Timed-out or superseded auth operations could still mutate the UI or lock controls, or a late create success was dropped. | Operation gate serializes identity actions until settlement; timed-out create success is still delivered to the rendered account dialog; stale mounts are ignored. |
| Provider linking | Pending Google credential had no bounded lifetime or single-use/mismatch clearing semantics. | In-memory pending link store with 10-minute TTL, single use, and clear on cancellation, expiry, sign-out, or account change. |
| Host guidance | Unknown/loopback/preview hosts could be offered a production recovery link; host allowlist accepted too much. | Exact-host allowlist; fail-closed for unknown hosts; staging/preview never redirected to production; temporary Vercel hosts rejected. |
| Google redirect architecture | Cross-origin `signInWithRedirect` to `*.firebaseapp.com` is unreliable when browsers block third-party storage. | Host-scoped same-origin `/__/auth*` and `/__/firebase/init.json` proxy rewrites selected by `VITE_AUTH_HANDLER_MODE=same-origin`; preview/local fail closed or hide Google with actionable guidance. |
| Environment isolation | Staging contract referenced production Firebase/backend/storage; no automated drift check existed. | Explicit environment contract in `config/auth-environments.json`, validator, CI release gate, and `.env.example` documentation. Staging/preview are `owner_action_required` until a separate non-production Firebase project is configured. |
| CSP trust | `frame-src` allowed every `https://*.firebaseapp.com` subdomain. | Wildcard removed; production CSP allows only `'self'` and `https://accounts.google.com`. |

## 2. Entry points mapped

| Lifecycle entry point | Student-facing code | Backend boundary |
|---|---|---|
| Email/password registration | `src/account-panel.js`, `src/auth.js`, `src/auth-registration.js`, `src/auth-email.js` | None until verification; private APIs require verified identity and server enrollment. |
| Email/password sign-in | `src/sign-in-action.js`, `src/account-panel.js`, `src/auth.js` | `engine/auth.js` identifies Firebase identity; enrollment is resolved server-side. |
| Google registration/sign-in | `src/sign-in-action.js`, `src/account-panel.js`, `src/auth.js`, `src/auth-host.js` | Same backend identity check; provider must be `google.com`. |
| Verification request/resend/check | `src/account-security.js`, `src/auth-email.js`, `src/auth-status.js` | Verified-email requirement is checked by backend policy and enrollment checks. |
| Password reset request/complete | `src/account-panel.js`, `src/account-security.js`, `src/auth-email.js` | Firebase handles action code; backend sees only later sign-in token. |
| Google/email linking | `src/account-panel.js`, `src/account-security.js`, `src/auth.js`, `src/auth-linking.js` | One Firebase UID remains the identity key for documents, plans, saved scholarships. |
| Session restore / sign-out / account switch | `src/main.js`, `src/auth.js`, `src/auth-operation.js`, `src/auth-status.js` | Private endpoints must re-authorize every request; sign-out clears client account bindings. |
| Private endpoints | Student dashboard and feature modules | Profile, documents, OCR-reviewed content, saved scholarships, plans, assessments, AI consent, export, deletion all remain behind existing authorization gates. |

## 3. Independently reproduced or confirmed defects

All items below were reproduced or confirmed before the fix and are recorded with full fields in
[`DEFECT-REGISTER.md`](DEFECT-REGISTER.md).

- **M48-D01** Backend accepted unsupported/missing sign-in providers.
- **M48-D02** Origin/continue-URL rejection was shown as a rate limit.
- **M48-D03** Partial registration success was reported as registration failure.
- **M48-D04** Cross-tab duplicate verification/reset sends consumed quota.
- **M48-D05** Stale notices and capability could appear on another account.
- **M48-D06** Late/timeout responses and simultaneous sign-in operations raced.
- **M48-D07** Pending Google link credential had no TTL or clear-on-mismatch rule.
- **M48-D08** Host guidance could send staging/preview users toward production.
- **M48-D09** Staging/preview environment contract was missing or contaminated by production values.
- **M48-D10** Google redirect architecture depended on cross-origin third-party storage.
- **M48-D11** CSP wildcard trusted any `*.firebaseapp.com` frame.
- **M48-D12** Failure copy did not distinguish timeout, busy, in-flight, and origin faults.
- **M48-D13** Late registration success/stale dialog mount could be lost or painted incorrectly.
- **M48-D14** No permanent authentication regression gate existed.

Previously fixed controls that needed protection without weakening are listed as `M48-R01`–`M48-R04`
in the register (token refresh/server-authoritative capability, verification/enrollment isolation,
account data isolation, and OCR/Mission 42 coordination).

## 4. Environment audit summary

The checked-in contract now records: production (`bursyar.vercel.app`), staging
(`staging.borsiyeh.com`), preview (no stable host), local (`localhost`/`127.0.0.1` with
`demo-bursyar` Auth emulator), and planned public domains (`borsiyeh.com`, `www.borsiyeh.com`,
`borsiyeh.org` as `planned_not_active`, fail closed).

Key findings:

- The production Firebase project is `afghanistanian-scholarships` with auth domain
  `afghanistanian-scholarships.firebaseapp.com`; production backend is
  `https://bursyar-api.onrender.com`; storage scope is `production`; enrollment stays
  `closed_pilot`.
- Staging and preview do **not** have an approved separate Firebase project in this contract.
  They are deliberately `owner_action_required` with `firebaseProjectId: null` and
  `firebaseAuthDomain: null`. The validator fails deployment validation until the owner configures
  a separate non-production project; it never silently substitutes production.
- `npm run validate:auth-env` passes 113 static/repository checks and reports two owner actions
  (staging and preview Firebase configuration). See [`ENVIRONMENT-CONTRACT.md`](ENVIRONMENT-CONTRACT.md).

## 5. Mission 42 coordination

The OCR pipeline was not redesigned or modified by Mission 48. PR #203's independent OCR fixes
were preserved by merge commit `fea5e24…`:

- **C42-09** fixed in `engine/deterministic.js` (`38beaa1…`) and covered by its test fixture
  (provider claim aligned in `1f5146f…` only).
- Flaky stalled-OCR test fixed in `1596fef…`; M42-01–06 second review
  (`docs/mission42/SECOND-REVIEW-M42-01-06.md`) found no blocker.

The following Mission 42 items remain open and must not be reported as closed by Mission 48:

- Multilingual conflicting GPA feedback.
- Remaining JPEG dimension guard edge case.
- Translation registry reconciliation — registry updated from 387 to 401 pending rows for Mission 48
  strings; human review remains pending.
- **M42-07** physical-device verification remains open.

The independent OCR clearance remains tied to `ff7f45a…`; a focused independent recheck is still
needed before relying on that clearance for changed OCR/eligibility content. OCR unit/regression
tests pass in full `npm test` and CI; browser OCR suites passed in CI browser job `161067211433`
and WebKit scan job `161067211400` on `c353127…` (mocked/local fixtures, not hosted).

## 5a. Independent audit corrections

The single independent audit reviewed the first candidate (`1d64b158…` plus docs `7d919b2…`).
Its actionable findings were fixed in `a23e2db0…`: matching password sign-in now keeps the pending
Google credential through the pre-resolve auth listener and consumes it from the signed-in email;
uid-bound notices/capabilities fail closed for signed-out or partial accounts; preview guidance has
no dead-end staging link; and the validator permits host-scoped staging auth rewrites only for an
active, configured contract host targeting its own Firebase authDomain. Behavioral tests were added
for each. The audit's cosmetic/duplication suggestions were left as future cleanup.

## 6. Verification boundary

Observed on the verified code candidate `c353127…`:

- **GitHub Actions PASS:** web checks run `52090281668` (all nine jobs, including Chromium,
  desktop WebKit, Firebase Auth/Firestore emulators, auth release gate, localization and OCR
  suites) and Visual and UX run `52090281646` completed `success`.
- Local full `npm test` at `6d04bb8…` content: 1494 tests, 1489 pass, 0 fail, 5 skipped; focused
  auth/account-panel tests at `c353127…`: 56/56 pass.
- `npm run test:mission48`: 27/27 pass; `npm run validate:auth-env`: 113 checks, 2 owner actions.
- `npm run test:auth-emulator`: 40 checks pass locally (`LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS`;
  `liveFirebaseVerified:false`); CI emulator job also passed.
- `npm run build` in CI browser job, `npm run release:check` in CI verify job, evaluation suites,
  research gate, localization audit, and `npm audit --omit=dev` pass as recorded in
  [`REGRESSION-RESULTS.md`](REGRESSION-RESULTS.md).

Not observed and therefore **NOT RUN**:

- Hosted staging acceptance (all 30 matrix rows) — blocked by independent review, owner
  deployment approval, unresolved shared-Firebase contract conflict, staging Firebase/backend/
  storage alignment, and synthetic identity approval.
- Actual live Google OAuth, actual inbox receipt for verification/password-reset email, real
  cross-device/private browsing behavior, and physical-device tests.

## 7. GO/NO-GO summary

| Decision | Verdict | Reason |
|---|---|---|
| A. Authentication implementation | **GO (local)** | Source defects fixed with regression tests; hosted evidence still required before release. |
| B. Automated regression tests | **GO** | Full suite and Mission 48 suite pass locally; CI PASS on exact code candidate `c353127…` (runs `52090281668`, `52090281646`). |
| C. Emulator verification | **GO (synthetic/local)** | Auth emulator passes 40 checks locally; CI emulator job `161067211730` passed Auth+Firestore, auth browser, Mission 22/24/25/33/34 and workspace suites; hosted/auth genuine evidence still required. |
| D. Backend authorization | **GO (code) / verify deployment** | Explicit provider allowlist and tests pass; deployed staging/backend alignment not verified. |
| E. Hosted staging authentication | **NO-GO** | NOT RUN; preconditions unmet. |
| F. Actual Google OAuth | **NO-GO** | NOT RUN with genuine provider; same-origin architecture and contract validated only statically/unit-tested. |
| G. Actual email verification and recovery | **NO-GO** | NOT RUN against real inbox; emulator and unit behavior pass. |
| H. Account integrity | **GO (local evidence)** | Linking store, UID binding, and emulator tests pass; hosted account lifecycle NOT RUN. |
| I. Physical-device compatibility | **NO-GO** | NOT RUN. |
| J. Public release readiness | **NO-GO** | Hosted acceptance, owner approvals, unresolved legacy Amplify URL, shared-Firebase conflict, independent review, and public-domain activation not complete; CI is green on code candidate `c353127…`. |
