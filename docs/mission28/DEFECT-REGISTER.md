# Mission 28 — Defect Register

Date: 2026-12-24 (UTC)
Candidate Branch: `work/mission32-final-release-candidate`
Candidate HEAD: `7269ecca44bbe1adf7513447f9b508fc5468906b`
Implementation SHA: `d0fcdb631be8dd233d48211b73e617a9e8aadb73`
Preview Deployment: `dpl_CzgT13TNXSRLXr4ndCqe5v8WDxQv`
Review Backend: `bursyar-release-review` (`72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`)

No application source code was modified during Mission 28. Freebuff owns remediation of all confirmed application defects below.

---

## 1. Confirmed Application Defects (Prioritized)

| ID | Priority / Severity | Category | Component | Short Summary |
| --- | --- | --- | --- | --- |
| **`M28-D02`** | **#1 — P1 (Data Loss)** | Application Bug | `src/research-explorer.js` (`getSavedResearchIds`, `syncSavedScope`) | Cross-tab stale in-memory saved-scholarship cache silently wipes concurrent Tab 2 saves when Discard is clicked in Tab 1 during pending Mission 27 erasure confirmation. |
| **`M28-D01`** | **#2 — P2 (Auth Delivery)** | Application Bug | `src/auth-email.js` (`sendWithContinueFallback`) | Live Firebase `sendOobCode` consumes per-account rate-limit quota on `UNAUTHORIZED_DOMAIN`, causing immediate fallback retry without `actionCodeSettings` to fail with `TOO_MANY_ATTEMPTS_TRY_LATER`. |

**Totals:** P0 = `0`, **P1 = `1` (`M28-D02`)**, **P2 = `1` (`M28-D01`)**, P3 = `0`.

*(All nine Mission 26 defects `M26-D01`–`M26-D09` were regression-checked against Mission 27/31/32 fixes: `M26-D01`, `M26-D03`, `M26-D04`, `M26-D05`, `M26-D06`, `M26-D07`, and `M26-D08` passed cleanly; `M26-D02` passed all single-tab/cross-device/503/clock-skew/newer-erasure checks but exhibits cross-tab data loss `M28-D02`; `M26-D09` exhibits live Firebase quota failure `M28-D01`.)*

---

### `M28-D02` — P1 (Application Bug — Cross-Tab Saved-Scholarship Data Loss During Erasure Discard)

- **Defect ID:** `M28-D02`
- **Severity:** **P1** (Silent user data loss across concurrent browser tabs; prioritized first)
- **Candidate SHA:** `7269ecca44bbe1adf7513447f9b508fc5468906b` (implementation `d0fcdb631be8dd233d48211b73e617a9e8aadb73`)
- **Deployment Identity:** `dpl_CzgT13TNXSRLXr4ndCqe5v8WDxQv` (verified via live-service local browser build proxied to live `bursyar-release-review` `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`)
- **Browser / Device:** Google Chrome (Playwright Chromium headless, Linux)
- **Language & Viewport:** English (`en`, LTR), `1280×900` (affects all locales `en`/`fa`/`ps` and all viewports)
- **Affected Component:** `src/research-explorer.js` (`syncSavedScope()`, `getSavedResearchIds()`, `setSavedResearchIds()`) interacting with `src/saved-sync.js` snapshot binding (`M27-02`).

#### Reproduction Steps
1. Sign in as an enrolled review account with **"Keep me signed in"** checked (so Firebase Auth persists across tabs in the same browser context).
2. Ensure Tab 1 holds two unsynced local saved scholarships (`["chevening-2027", "gates-cambridge-2027"]`) while the server has an unacknowledged `DELETE /api/erase` watermark (`erasedAt`).
3. Open `#dashboard/saved` in Tab 1 and confirm the Mission 27 erasure confirmation panel (`.dashboard-saved-reconcile`) is displayed for the 2-item snapshot.
4. Open a second tab (Tab 2) in the same browser context, navigate to `#resources`, and click **Save** on a third scholarship (`kaust-2027`). Confirm `localStorage['bursyar:research-saved:v1:account:<uid>']` now contains `["chevening-2027", "gates-cambridge-2027", "kaust-2027"]`.
5. Switch back to Tab 1 (where the 2-item prompt is still open) and click **"Discard local saved scholarships"**.

#### Expected Behavior
Per Mission 27's snapshot-binding contract (`docs/mission27/DATA-INTEGRITY-REPORT.md`), Discard must inspect the current `localStorage` saved list, detect that the live list (`["chevening-2027", "gates-cambridge-2027", "kaust-2027"]`) no longer matches the 2-item snapshot shown in the prompt, reject the stale Discard decision, preserve `kaust-2027`, and re-prompt with all 3 items.

#### Actual Behavior
Tab 1's `getSavedResearchIds()` returns its stale in-memory `saved` array (`["chevening-2027", "gates-cambridge-2027"]`) without re-reading `localStorage` or listening to cross-tab `storage` events. Snapshot validation falsely succeeds, Discard clears the list and writes `[]` to `localStorage`, and `kaust-2027` saved in Tab 2 is **silently deleted** without re-prompting.

#### Evidence
Raw sanitized reproduction record: [`evidence/raw/m28-d02-cross-tab-repro.json`](evidence/raw/m28-d02-cross-tab-repro.json):
```json
{
  "capturedAtUtc": "2026-12-24T01:24:19Z",
  "lsBeforeDiscard": ["chevening-2027", "gates-cambridge-2027", "kaust-2027"],
  "lsAfterDiscard": [],
  "kaustSavedInTab2": true,
  "kaustSilentlyLostAfterTab1Discard": true,
  "tab1Reprompted": false
}
```

#### Root Cause
In `src/research-explorer.js` (lines 31–38):
```js
function syncSavedScope(){
 const uid=getCurrentAccountId();
 if(saved!==null&&uid===savedAccountId)return;
 savedAccountId=uid;
 saved=loadResearchSaved(storage());
 storageFailed=false;
}
export function getSavedResearchIds(){syncSavedScope();return [...saved];}
```
Once `saved` is populated for `uid`, `syncSavedScope()` short-circuits on every call and never re-reads `localStorage` or subscribes to `window.addEventListener('storage', ...)`.

#### Recommended Fix (for Freebuff)
1. Re-read `loadResearchSaved(storage())` inside `getSavedResearchIds()` (or always inside `syncResearchSaved`'s `readIds` callback before evaluating keep/discard snapshot equality and before writing).
2. Add a `window.addEventListener('storage', ...)` listener in `src/research-explorer.js` that refreshes `saved` and emits `bursyar:research-saved` when the account-scoped saved key changes in another tab.
3. Add a two-tab Playwright regression test to `verification/mission27-hosted-functional-browser.mjs` covering concurrent Tab 2 save during pending Tab 1 erasure confirmation for both Keep and Discard.

---

### `M28-D01` — P2 (Application Bug — Live Firebase Rate-Limit Failure on `sendWithContinueFallback`)

- **Defect ID:** `M28-D01`
- **Severity:** **P2** (Breaks first-attempt verification/reset email delivery whenever a host triggers `UNAUTHORIZED_DOMAIN` fallback on live Firebase)
- **Candidate SHA:** `7269ecca44bbe1adf7513447f9b508fc5468906b` (implementation `d0fcdb631be8dd233d48211b73e617a9e8aadb73`)
- **Deployment Identity:** Live Firebase Identity Toolkit (`afghanistanian-scholarships`) + candidate `src/auth-email.js`
- **Browser / Device:** Direct live Firebase Identity Toolkit HTTPS verification (`accounts:sendOobCode`)
- **Language & Viewport:** All languages (`en`/`fa`/`ps`), all viewports
- **Affected Component:** `src/auth-email.js` (`sendWithContinueFallback`, `actionCodeSettings`)

#### Reproduction Steps
1. Register a fresh synthetic user on live Firebase (`afghanistanian-scholarships`) and obtain its `idToken`.
2. Call `POST https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode` (`requestType: "VERIFY_EMAIL"`) with a `continueUrl` whose host is present in `VITE_AUTH_AUTHORIZED_HOSTS` / loopback allowlist (e.g. `127.0.0.1` or a new preview host not yet added to Firebase Authorized Domains).
3. Observe `400 UNAUTHORIZED_DOMAIN : Domain not allowlisted by project`.
4. Immediately invoke the `sendWithContinueFallback` retry (`accounts:sendOobCode` without `continueUrl`, matching `src/auth-email.js` lines 95–103).

#### Expected Behavior
The Mission 27 `M26-D09` fallback (`sendWithContinueFallback`) should succeed on the retry without `actionCodeSettings` and deliver the verification email using Firebase's default action handler.

#### Actual Behavior
Live Firebase **consumes the per-account `sendOobCode` rate-limit quota even on the rejected `UNAUTHORIZED_DOMAIN` call**. The immediate fallback retry fails **2 out of 2 times** (reproduced on both Account A `5ba3ISR8SAOGxtC7Qix5Y1er1e33` and Account B `kz9fuoHsmJUDiq6HJQbjeQCgrAq1`) with **`400 TOO_MANY_ATTEMPTS_TRY_LATER`**. No verification email is sent at all, and the student immediately sees the rate-limit cooldown banner on first registration. Delivery succeeds (`200 OK`) only after waiting ~65 seconds and calling `sendOobCode` without `continueUrl`.

#### Evidence
Raw sanitized logs:
- Failure on immediate fallback: [`evidence/raw/m28-auth-registration.json`](evidence/raw/m28-auth-registration.json) (`verifyWithCandidateContinueStatus: 400 UNAUTHORIZED_DOMAIN`, followed ~35–39 ms later by `verifyDefaultHandlerStatus: 400 TOO_MANY_ATTEMPTS_TRY_LATER` on both accounts).
- Recovery after 65 s cooldown: [`evidence/raw/m28-verify-send.json`](evidence/raw/m28-verify-send.json) (`sendVerifyStatus: 200` on both accounts).

#### Root Cause
Local unit tests and the Firebase Auth emulator do not enforce live Firebase's per-UID `sendOobCode` quota consumption on rejected `UNAUTHORIZED_DOMAIN` requests. Consequently, `sendWithContinueFallback`'s synchronous retry immediately collides with live rate limiting.

#### Recommended Fix (for Freebuff)
1. Do not send loopback (`localhost`/`127.0.0.1`) `continueUrl` when running against live Firebase (restrict loopback `actionCodeSettings` to emulator mode only).
2. Cache any `auth/unauthorized-domain` / `auth/unauthorized-continue-uri` failure for the current origin in `sessionStorage` so subsequent resend/reset calls after cooldown omit `actionCodeSettings` on the first request instead of burning quota again.
3. Enforce in release runbooks / preflight checks that any preview hostname added to `VITE_AUTH_AUTHORIZED_HOSTS` is added to Firebase Authorized Domains **before** traffic hits it.

---

## 2. Hosting, Configuration, Infrastructure & Human-Acceptance Items (Non-Application Bugs)

| ID | Classification | Status | Detail |
| --- | --- | --- | --- |
| `M28-CFG-01` | Hosting / Configuration (Resolved during Preflight) | **Resolved** | Render `bursyar-release-review` `BURSYAR_ORIGIN` initially returned `403` for the candidate preview origin; owner updated `BURSYAR_ORIGIN` to the exact candidate origin and added the candidate host to Firebase Authorized Domains; branch-scoped Vercel Preview `VITE_AUTH_AUTHORIZED_HOSTS` (`Ix6gKGXA2YmkCtaK`) was added and redeployed (`dpl_CzgT13TNXSRLXr4ndCqe5v8WDxQv`). |
| `M28-INFRA-01` | Infrastructure Observation | Open (Informational) | Production `bursyar-api.onrender.com` returned Cloudflare HTTP `429` on an unauthenticated preflight probe and timed out at `25 s` on a cold-start check before succeeding (`200`, `626.7 ms`, `enrolled: false`) once warm. Amplify Gen 3 preview `BRANCH_LIMIT_EXCEEDED` remains an unrelated AWS quota limit. |
| `M28-SEC-01` | Dependency Audit Item for Mission 30 | Open (Mission 30) | `npm audit --omit=dev` has `0` vulnerabilities; full `npm audit` reports **17 dev-tooling advisories** (`14` moderate, `2` high, `1` critical). Dependencies were not modified in Mission 28. |
| `M26-B01` | Owner-Assisted Access Gate | **BLOCKED** | Direct protected Vercel preview interactive SSO session cannot run in a non-interactive remote VM without violating the no-SSO-bypass prohibition. |
| `M26-B02` | Owner-Assisted Access Gate | **BLOCKED** | Live Google OAuth popup and Google account-linking flow require an interactive owner browser session on the protected preview. |
| `M26-B03` | Human-Acceptance Requirement | **PENDING_HUMAN_REVIEW** | All **317** Dari/Pashto translation rows in `docs/TRANSLATION-REVIEW.json` have `0` native-speaker approvals. |
| `M26-B04` | Manual Accessibility Gate | **NOT TESTED** | VoiceOver / NVDA manual screen-reader pass is unavailable in headless Ubuntu Linux. Confirmed live that `#dashboard-saved-reconcile-title` has `tabindex="-1"` (programmatic focus works) while initial focus remains on `#dashboard-title` on prompt appearance — real keyboard arrival and screen-reader announcement require human verification. |
