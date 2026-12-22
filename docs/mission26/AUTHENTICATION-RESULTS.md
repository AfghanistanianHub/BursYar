# Mission 26 — Authentication Results

Date: 2026-12-22 (UTC)  
Firebase project: `afghanistanian-scholarships` (live hosted)  
Review backend: `https://bursyar-release-review.onrender.com` (commit `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`, PR #191 review-only server UID allowlist)  
Production backend (read-only capability checks only): `https://bursyar-api.onrender.com` (commit `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`)  
Authorized synthetic accounts (owner-controlled inbox `landetava@gmail.com`):
- **Account A:** `landetava+bursyar-m26-a@gmail.com` — UID `X6gYmcFGbRNl3nBK39QrprAsE2w1`
- **Account B:** `landetava+bursyar-m26-b@gmail.com` — UID `tgNpXKlbkgMdUGtxeN7zrBE83Zr1`

No passwords, ID tokens, refresh tokens, or secrets are recorded here or in raw evidence files. No Firebase custom claims were granted to either synthetic account.

---

## Summary Matrix

| Authentication Flow | Live API / Hosted Firebase | Real Browser UI (Exact Build → Live Firebase & Render) | Direct `vercel.app` SSO Edge | Overall Status | Notes / Defect |
| --- | --- | --- | --- | --- | --- |
| Email registration (A & B) | **PASS** | **NOT TESTED** (registered via live Firebase Identity Toolkit before owner inbox verification) | **BLOCKED** (Vercel SSO) | **PASS (API/Firebase)** | Both accounts created (`200`), display names updated (`200`), `emailVerified: false`, `customAttributes: null`. |
| Duplicate email registration | **PASS** | **NOT TESTED** | **BLOCKED** | **PASS (API/Firebase)** | Live Firebase returned `400 EMAIL_EXISTS`. |
| Verification email delivery (with preview `continueUrl`) | **PASS** | — | **PASS (owner verified)** | **PASS** | Live `sendOobCode` (`VERIFY_EMAIL`) with `continueUrl=https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app/#dashboard/account` returned `200` for both A and B (proves branch Firebase Authorized Domain is active). Owner confirmed receipt & verified both addresses. |
| Email verification applied | **PASS** | **PASS** | **PASS (owner verified)** | **PASS** | Fresh sign-in lookup confirmed `emailVerified: true` on both UIDs. |
| Verification resend | **OBSERVED RATE LIMIT** (`400 TOO_MANY_ATTEMPTS_TRY_LATER`) | **FAIL (`M26-D03`)** | **BLOCKED** | **FAIL (`P2` UX)** | Immediate resend (2 s after registration) hit Firebase `TOO_MANY_ATTEMPTS_TRY_LATER`. Code inspection (`src/main.js:763`, `src/auth-status.js:243`) confirmed `auth-status.js` ignores `notice.reason: 'tooMany'` and tells the user to click "Send the link again" immediately instead of displaying localized `tooMany` cooldown text (`M26-D03`). Delayed resend after cooldown was not re-triggered to avoid invalidating the owner's active verification link. |
| Correct password sign-in | **PASS** | **PASS** | **BLOCKED** | **PASS** | Verified live in API and Chromium UI for Account A (enrolled) and Account B (unenrolled & later enrolled). |
| Incorrect password & unknown email parity | **PASS** | **PASS** | **BLOCKED** | **PASS** | Both wrong password and non-existent address returned `400 INVALID_LOGIN_CREDENTIALS`. UI displayed `"The email or password is not right. Check both, or reset your password."` ([m26-auth-wrong-password.png](evidence/screenshots/m26-auth-wrong-password.png)). |
| Google OAuth sign-in | **NOT APPLICABLE** | **BLOCKED** (remote sandbox has no interactive Google account login) | **BLOCKED** (requires owner local browser) | **BLOCKED** | Build config verified: `VITE_AUTH_AUTHORIZED_HOSTS=bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app` is baked into `dist/assets/index-BVtCkTqp.js` and deployed on `dpl_CGe18ApPxTkZjs4j4PAU4D7Ljmei`. Interactive Google popup/linking requires owner execution on the live preview URL. |
| Password reset | **PASS** (live preview `continueUrl`) | **FAIL on `127.0.0.1` (`M26-D09`)** | **BLOCKED** | **PASS (hosted) / P3 local fallback (`M26-D09`)** | Live `sendOobCode` (`PASSWORD_RESET`) for Account B and an unknown address with preview `continueUrl` both returned `200` (enumeration protection verified). Running via `127.0.0.1` exposed `M26-D09`: `src/auth-host.js:10` lists `127.0.0.1` as authorized even though hosted Firebase rejects `127.0.0.1` with `UNAUTHORIZED_DOMAIN`, and `src/auth.js` lacks a fallback without `continueUrl`. Full password-change link completion was not executed to keep Account B's synthetic password unchanged for isolation tests. |
| Browser reload & session persistence | — | **PASS** | **BLOCKED** | **PASS** | Page reload preserved signed-in dashboard (`journey-02`). Full Chromium process close & reopen with `"Keep me signed in on this device"` (`bursyar:keep-signed-in=true`, IndexedDB `firebaseLocalStorageDb`) restored signed-in dashboard at both `/#dashboard` and `/#top` without re-entering credentials (`persist-01`, [m26-persist-01-browser-reopen-keep-signed-in.png](evidence/screenshots/m26-persist-01-browser-reopen-keep-signed-in.png)). |
| Sign-out & subsequent sign-in | — | **PASS** | **BLOCKED** | **PASS** | Sign-out hid `#student-dashboard`, restored public `.site`, cleared `keep-signed-in`, and fresh browser sign-in restored full server state (`persist-02`). |
| Unverified account rejection | **PASS** | **NOT TESTED** (verified before UI pass) | **BLOCKED** | **PASS** | `GET /api/me` → `200` (`enrolled: false`, `enrollment: "email_unverified"`, all 7 capabilities `false`). All 7 private routes (`PUT /api/profile`, `GET/POST /api/documents`, `GET /api/export`, `DELETE /api/erase`, `GET /api/saved-scholarships`, `GET /api/plans`) → `403 {"code":"email_not_verified"}`. |
| Unenrolled verified account rejection | **PASS** | **PASS (with `P2` UX defect `M26-D06`)** | **BLOCKED** | **PASS (security) / P2 UX** | Account B (verified, before review allowlist) received `GET /api/me` → `200` (`enrolled: false`, `enrollment: "closed_pilot"`) and `403 {"code":"account_not_enrolled"}` across all 7 private routes. UI displayed clear amber `"Sign-in successful ... not enrolled in the invitation-only pilot"` banner ([m26-auth-account-b-unenrolled.png](evidence/screenshots/m26-auth-account-b-unenrolled.png)), but primary hero card still displayed `"NEXT STEP: Check scholarship requirements → Open assessments"` (`M26-D06`). |
| Authorized review-only pilot access (PR #191) | **PASS** | **PASS** | **BLOCKED** | **PASS** | Both Account A and (after Checkpoint 2) Account B admitted via `BURSYAR_REVIEW_PILOT_UIDS_JSON` with `customAttributes: null`. `GET /api/me` on review backend returned `enrolled: true` and UI banner confirmed enrollment ([m26-journey-01-dashboard-enrolled.png](evidence/screenshots/m26-journey-01-dashboard-enrolled.png)). |
| Production isolation (no cross-env admission) | **PASS** | — | — | **PASS** | Read-only `GET https://bursyar-api.onrender.com/api/me` returned `enrolled: false` (`closed_pilot`) for both Account A and Account B; production rejected preview origin with `403 {"error":"Origin denied"}`. |
| Invalid / missing bearer token rejection | **PASS** | — | — | **PASS** | Missing or malformed `Authorization` header returned `401` on `/api/me`, `/api/documents`, `/api/profile`, `/api/export`, `/api/erase`. |
| Unauthorized origin rejection | **PASS** | — | — | **PASS** | `https://evil.example`, Mission 22 origin, `https://bursyar.vercel.app`, and deployment URL `https://bursyar-cr96mi8n7-afghan-hub-s-projects.vercel.app` all returned `403 {"error":"Origin denied"}` even with valid enrolled bearer tokens. |
| Visible loading, success, failure, recovery messages | — | **PASS (except `M26-D03`, `M26-D06`, `M26-D09`)** | **BLOCKED** | **PARTIAL PASS** | Clear visible feedback for wrong password, sign-in success, unenrolled status, enrolled status, and sign-out; 0 console/page errors. |

---

## Sanitized Raw Evidence

- Phase 1 (registration, verification send, resend rate-limit, wrong/unknown creds, unverified `403`): [evidence/raw/phase1_results.json](evidence/raw/phase1_results.json)
- Phase 2 (PR #191 review-only allowlist boundaries, unenrolled Account B `403`, production read-only `closed_pilot`, origin/token denial): [evidence/raw/phase2_auth_boundaries.json](evidence/raw/phase2_auth_boundaries.json)
- Post-restart & both-accounts production isolation: [evidence/raw/m26_post_restart_and_isolation.json](evidence/raw/m26_post_restart_and_isolation.json)
- Screenshots: [m26-auth-wrong-password.png](evidence/screenshots/m26-auth-wrong-password.png), [m26-auth-account-b-unenrolled.png](evidence/screenshots/m26-auth-account-b-unenrolled.png), [m26-journey-01-dashboard-enrolled.png](evidence/screenshots/m26-journey-01-dashboard-enrolled.png), [m26-direct-preview-sso-wall.png](evidence/screenshots/m26-direct-preview-sso-wall.png)
