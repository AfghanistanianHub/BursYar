# Mission 28 — Authentication Verification Report

Date: 2026-12-24 (UTC)
Candidate SHA: `7269ecca44bbe1adf7513447f9b508fc5468906b` (implementation `d0fcdb631be8dd233d48211b73e617a9e8aadb73`)
Preview Deployment: `dpl_CzgT13TNXSRLXr4ndCqe5v8WDxQv`
Firebase Project: `afghanistanian-scholarships` (live)
Review Backend: `https://bursyar-release-review.onrender.com` (`72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`)

---

## 1. Synthetic Test Identities (Owner-Authorized)

| Account | Synthetic Email | Firebase UID | Email Verified | Firebase `bursyarDemo` Claim | Review Allowlist (`BURSYAR_REVIEW_PILOT_UIDS_JSON`) | Production Access (`bursyar-api`) |
| --- | --- | --- | --- | --- | --- | --- |
| **Account A** | `landetava+bursyar-m28-a@gmail.com` | `5ba3ISR8SAOGxtC7Qix5Y1er1e33` | `true` (owner-verified) | **`false` (absent)** | Included (temporary review-only) | **`enrolled: false`** (`200`, all capabilities `false`) |
| **Account B** | `landetava+bursyar-m28-b@gmail.com` | `kz9fuoHsmJUDiq6HJQbjeQCgrAq1` | `true` (owner-verified) | **`false` (absent)** | **Excluded** (negative control) | Not enrolled |

Strong random synthetic passwords were generated locally, never printed/logged/committed, and deleted during cleanup.

---

## 2. Authentication Verification Matrix

| Check | Execution Mode | Outcome | Evidence / Notes |
| --- | --- | --- | --- |
| Vercel SSO protection active on candidate preview | Direct Protected Preview Edge | **PASS** | `ssoProtection: { enabled: true, deploymentType: "all" }`; unauthenticated `/`, `/health`, `/api/me` return `302` → `https://vercel.com/sso-api` (`evidence/raw/m28-preflight-full.json`). |
| Interactive Vercel SSO browser session (`M26-B01`) | Direct Protected Preview Edge | **BLOCKED (Owner-Assisted Required)** | Remote headless VM has no interactive browser takeover; `_vercel_share` / bypass tokens are strictly prohibited. |
| Email/password registration | Live Firebase Identity Toolkit | **PASS** | Both synthetic accounts registered (`200 OK`, `542.5 ms` A, `419.6 ms` B), starting `emailVerified: false` (`evidence/raw/m28-auth-registration.json`). |
| `sendWithContinueFallback` on unauthorized continue domain (`M26-D09` regression) | Live Firebase Identity Toolkit | **FAIL (`M28-D01`, P2)** | `UNAUTHORIZED_DOMAIN` consumed Firebase's per-account `sendOobCode` rate-limit quota; immediate retry without `continueUrl` failed **2/2** with `400 TOO_MANY_ATTEMPTS_TRY_LATER` (`evidence/raw/m28-auth-registration.json`). |
| Verification email delivery (after 65 s cooldown) | Live Firebase Identity Toolkit | **PASS** | Both verification emails delivered (`200 OK`, `537.9 ms` A, `381.4 ms` B; `evidence/raw/m28-verify-send.json`) and completed by owner in Gmail. |
| Password reset & candidate return URL (`continueUrl`) | Live Firebase Identity Toolkit | **PASS** | After owner added `bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` to Firebase Authorized Domains, `PASSWORD_RESET` with `continueUrl=https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app/#dashboard/account` returned **`200 OK` (`322.7 ms`)** (`evidence/raw/m28-live-config-verify.json`). |
| Incorrect password visible feedback (EN, FA, PS) | Live-Service Local Browser + Live Firebase | **PASS** | EN (`158.2 ms`, LTR): `"The email or password is not right. Check both, or reset your password."`; FA (`120.7 ms`, RTL): `"ایمیل یا رمز عبور درست نیست. هر دو را بررسی کنید یا رمز عبور را بازیابی کنید."`; PS (`146.7 ms`, RTL): `"برېښنالیک یا پټنوم سم نه دی. دواړه وګورئ یا پټنوم بیا جوړ کړئ."` Zero `"Firebase"` provider leakage (`evidence/screenshots/m28-02-wrong-password-fa.png`). |
| Unverified account initial state | Live Firebase Identity Toolkit | **PASS** | Both accounts started `emailVerified: false` before owner verification (`evidence/raw/m28-auth-registration.json`). |
| Verified-but-unenrolled Account B refusal (`M27-06`) | Live-Service Local Browser + Live Render | **PASS** | `/api/me` → `200`, `enrolled: false`; all 7 private endpoints → **`403 account_not_enrolled`**; dashboard renders `.dashboard-access[data-access-state="not_enrolled"]`, `0` private nav links, `0` private writes; Account route shows security + access note only (`evidence/screenshots/m28-03-accountB-not-enrolled.png`, `m28-04-accountB-account-route.png`). |
| Account switching (Account B → Account A) | Live-Service Local Browser + Live Firebase | **PASS** | Signing out B and signing into A cleanly unlocked enrolled private dashboard (`1003.9 ms`) with `0` stale Account B panels (`evidence/screenshots/m28-05-accountA-dashboard-home.png`). |
| Authorized review-only access (Account A) | Live-Service Local Browser + Live Render | **PASS** | `/api/me` → `200`, `enrolled: true` (via `BURSYAR_REVIEW_PILOT_UIDS_JSON` only; JWT `has_bursyarDemo_claim: false`). All review private routes functioned cleanly (`evidence/raw/m28-live-config-verify.json`). |
| Session persistence across browser reload | Live-Service Local Browser + Live Firebase | **PASS** | Full `page.reload()` preserved signed-in session and dashboard state (`1537.5 ms`). |
| Sign-out & fresh browser-process sign-in | Live-Service Local Browser + Live Firebase | **PASS** | Sign-out restored public site; launching a brand-new Chromium process and signing back into Account A recovered all saved records (`evidence/screenshots/m28-12-browser2-recovery-verified.png`). |
| Live Google OAuth popup (`M26-B02`) | Direct Protected Preview Edge | **BLOCKED (Owner-Assisted Required)** | Requires interactive personal Google OAuth consent on the Vercel-SSO-authenticated preview. Branch-scoped `VITE_AUTH_AUTHORIZED_HOSTS` (`Ix6gKGXA2YmkCtaK`) and Firebase Authorized Domain are verified live in preparation for owner execution. |
| Google account linking / collision flow (`M26-B02`) | Direct Protected Preview Edge | **BLOCKED (Owner-Assisted Required)** | Requires interactive Google OAuth popup on the protected preview. |

---

## 3. Evidence References

- [`evidence/raw/m28-auth-registration.json`](evidence/raw/m28-auth-registration.json)
- [`evidence/raw/m28-verify-send.json`](evidence/raw/m28-verify-send.json)
- [`evidence/raw/m28-live-config-verify.json`](evidence/raw/m28-live-config-verify.json)
- [`evidence/raw/suite1-auth-journey.json`](evidence/raw/suite1-auth-journey.json)
- Screenshots: `m28-02-wrong-password-fa.png`, `m28-03-accountB-not-enrolled.png`, `m28-04-accountB-account-route.png`, `m28-05-accountA-dashboard-home.png`, `m28-12-browser2-recovery-verified.png`.
