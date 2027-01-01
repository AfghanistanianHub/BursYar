# Mission 49: Authentication and security defect register

- **Code audited:** `c353127664383896e704422373be9fc7ca82a42d`. Documentation head `e39946897867d01fa00797ef0a2289e3f0f2ed91` changes only `docs/`.
- **Compared with:** `f092f78063df9b1d89c173f1f5c3bce0915dd593` (PR #203), now merged into staging.
- **Date:** 27 December 2026. Synthetic accounts and documents only. No application code was changed.
- **Evidence:** `evidence/results/` and `evidence/scripts/`.

**Severity:** *High* blocks release. *Medium* must be fixed or accepted in writing before public beta. *Low* should be fixed when convenient.
**Origin:** *New* means Mission 48 introduced it. *Existing* means it was also present on `f092f78`. *Setup* means it is outside the code.

| ID | Severity | Origin | Finding |
|---|---|---|---|
| A49-01 | **High** | New | The candidate's content security policy (CSP) breaks Google sign-in and slows email sign-in on phones |
| A49-02 | **High** | New | The redirect account-linking prompt is lost; the `c353127` fix does not work with real Firebase |
| A49-03 | Medium | Existing | Other Google redirect errors disappear without any message |
| A49-04 | Medium | Existing | Signing out in one tab leaves other tabs signed in ("keep me signed in") |
| A49-05 | Medium | New | The environment check does not protect deployments, and today's Vercel settings fail it |
| A49-06 | Medium | New | Tests hide A49-01 and A49-02, and one check requires the broken setting |
| A49-07 | Medium | Setup | Amplify preview jobs still start automatically |
| A49-08 | Medium | Setup | Staging and previews share production's Firebase project |
| A49-09 | Medium, unconfirmed | Existing | An old password session may survive when the real owner signs in with Google |
| A49-10 | Medium | Setup | Database server secrets are stored in the front-end Vercel project |
| A49-11 | Low | Setup | Public copies of the site exist outside the Vercel login wall |
| A49-12 | Low | Existing | A failed Google link is reported only as "Sign-in successful" |
| A49-13 | Low | Existing | A slow email request can be sent twice from two tabs |
| A49-14 | Low | Existing | Email can be resent without a wait; the quota error starts no wait |
| A49-15 | Low | New | A forgotten Google window blocks email sign-in |
| A49-16 | Low | Existing | The production policy does not check a verified address for Google sessions |
| A49-17 | Low | New | The owner setup list leaves out `FIREBASE_WEB_API_KEY` |
| A49-18 | Low | Setup | `main` has no branch protection |
| A49-19 | Low | Setup | Leftover settings and services |
| A49-20 | Information | Existing | Registration reveals that an address is already used |

---

## A49-01. The CSP breaks Google sign-in (High, new)

**What happens.** The user presses "Continue with Google", waits about 5 seconds and sees "Google sign-in could not finish. Please try again." On phones, the blocked helper frame also delays *every* page load's session check, including for email users: 5.8 s instead of about 1 s.

**Reproduction.** `evidence/scripts/csp.mjs` uses real builds, the real Firebase SDK and the real `vercel.json` headers in Chromium. Google's own pages were simulated.

| Case | Google sign-in | Session ready |
|---|---|---|
| Staging, today's settings, CSP live now | works | 0.8 s |
| Staging, today's settings, candidate CSP | **fails** | 0.8 s |
| Staging phone, CSP live now | works | 1.0 s |
| Staging phone, candidate CSP | **fails** | **5.8 s** |
| Production, today's settings, candidate CSP | **fails** | 0.9 s |
| Production, planned `same-origin` mode | **fails** | 1.0 s |
| Same, with Google's helper pages exempt from the app CSP | works | 0.9 s |

**Causes.**
1. `frame-src` no longer allows the Firebase helper address, which every current setting still uses.
2. The header rule `/(.*)` also covers `/__/auth/*`. Google's helper page starts with an inline script, which the app's `script-src` blocks.

**Limit.** The planned-mode rows assume Vercel adds these headers to proxied pages. Vercel's documentation shows header rules used with external rewrites, but I could not confirm it live because the login wall answers first. The rows using today's settings do not depend on this.

**Affected files.** `vercel.json`; `src/auth-host.js`; `scripts/validate-auth-environment.mjs` (lines 394-401); `tests/mission48-auth-reliability.test.js`.

**Required fix.**
1. Add the exact address `https://afghanistanian-scholarships.firebaseapp.com` (and later the staging project's) to `frame-src`. No wildcard.
2. Stop applying the app CSP to `/__/auth/*`. Give those pages their own policy, including `frame-ancestors 'self'`.
3. Correct the check at validator line 401.
4. Add a CI test with a real build, the real SDK and the real headers.

I tested parts 1 and 2 together: all four affected setups then worked (`evidence/results/csp-fix.txt`).

---

## A49-02. The redirect linking prompt is lost (High, new)

**What should happen.** A student has a password account and uses Google by full-page redirect, which happens when a popup is blocked. BursYar should say "use your password once to link Google".

**What happens.** The sign-in box opens **empty, with no explanation**. The Google credential is gone, so the accounts are not linked.

**Reproduction.** `evidence/scripts/link.mjs` and `rcause.mjs`: real `src/auth.js`, real SDK, Firebase Auth emulator. Google's collision answer was simulated.

| Version | Result |
|---|---|
| `f092f78` (staging baseline) | Prompt shown, password field focused |
| `c353127` (candidate) | **No prompt, no message, credential deleted** |
| `c353127` with one condition changed in memory | Prompt shown |

**Cause.** Firebase always sends a first "nobody is signed in" event at page load. `accountChanged()` in `src/auth-linking.js` treats it as a sign-out and deletes the pending credential. The `c353127` change handles only an immediate panel rebuild, not the one caused by this later event. It passed CI because the test replaces `src/auth.js` with a mock whose credential cannot be deleted.

**Impact.** No data is lost or exposed, and password sign-in still works. The user is left without guidance. It is rated High because it is a regression from staging and was reported as fixed.

**Affected files.** `src/auth-linking.js` (`accountChanged`), `src/auth.js` (`onAuthChange`), `src/account-panel.js` (`firstRender`), `verification/auth-linking-browser.mjs`.

**Required fix.** Clear the credential on a signed-out event only if someone was signed in before. Take the one-time redirect message only after the first auth event has rebuilt the panel. Test with the real `src/auth.js`.

---

## A49-03. Other redirect errors disappear (Medium, existing)

**Reproduction.** Cases R3 (disabled account) and R4 (address not authorised) in `redirect-candidate-c353127.txt`. The box opens with no message. The same happens on `f092f78`.
**Cause.** The first panel takes the one-time message and is then replaced before showing it.
**Affected file.** `src/account-panel.js` (`firstRender`).
**Required fix.** The second part of the A49-02 fix, with tests for both errors.

---

## A49-04. Sign-out does not reach other tabs (Medium, existing)

**Reproduction.** `evidence/scripts/tabs.mjs`, cases X1 and X2, through the real screens. Tick "keep me signed in", open a second tab, sign out there. The first tab still shows the account and **can still call the private API**. It also stays on the first account when another person signs in on the second tab. Reloading the first tab beforehand did not help.

**Why it matters.** On a shared computer, a person can believe they have signed out while another tab still opens their documents.

**Cause.** The Firebase SDK attaches its cross-tab listener to the first storage type only. The app then calls `setPersistence`, which changes the storage but does not move the listener (`@firebase/auth`, `PersistenceUserManager.setPersistence`).

**Affected files.** `src/auth.js` (`getSession`, `signOut`), `src/main.js`.
**Required fix.** Choose the storage when Firebase starts (`initializeAuth`), or send a sign-out message between tabs. Recheck the account when a tab regains focus. Add a two-tab sign-out and account-switch test.

---

## A49-05. The environment check does not protect deployments (Medium, new)

**Evidence.** CI runs `validate:auth-env` only in its static mode. Nothing runs the `--env` mode during a Vercel build. In Vercel, `VITE_AUTH_ENVIRONMENT`, `VITE_AUTH_HANDLER_MODE`, `VITE_PUBLIC_SITE_URL` and `BURSYAR_ORIGIN` are not set anywhere (names checked, values not recorded). A build that breaks the contract would still deploy.
**Affected files.** `package.json`, `vercel.json`, `.github/workflows/web-checks.yml`, `scripts/validate-auth-environment.mjs`.
**Required fix.** Run the `--env` check in the Vercel build for staging and production, and stop on failure. Set the variables first.

---

## A49-06. Tests hide the two High findings (Medium, new)

**Evidence.** The 36 linking checks and 24 feedback checks replace `src/auth.js` with a mock. No CI test runs Google sign-in under the real CSP. The emulator suite reports `merged_by_firebase`, so it does not test a real collision. Validator line 401 **requires** the setting that causes A49-01.
**Affected files.** `verification/auth-linking-browser.mjs`, `verification/auth-feedback-browser.mjs`, `verification/auth-email-emulator.mjs`, `scripts/validate-auth-environment.mjs`.
**Required fix.** Add real-SDK tests for popup, redirect and collision under the real headers. The scripts in `evidence/scripts/` can be a starting point.

---

## A49-07. Amplify previews still start automatically (Medium, setup)

**Evidence.** Mission 48 records that Amplify's automatic push and pull-request triggers were disabled. GitHub shows two new "Amplify Gen 3: bursyar (preview)" jobs **after** that: `1efeef9` at 19:47:05 UTC (later skipped, superseded) and `316c0d2` at 19:54:01 UTC ("Deploying preview", unfinished when last read). Both commits belong to open PR #195. The candidate's commits have no pull request and no Amplify job.
**Not known.** AWS needs a new sign-in, so I could not read the trigger setting, the preview's address or its access control.
**Required action (owner).** In AWS Amplify (us-east-2, app `bursyar`), check the trigger settings and that access control covers the new preview. Until then, assume that **opening a pull request starts an Amplify preview**.

---

## A49-08. Staging and previews share production Firebase (Medium, setup)

**Evidence.** Vercel gives the same three Firebase variables to production and to all previews. The candidate's own contract forbids this.
**Required action.** See `FIREBASE-ENVIRONMENT-DECISION.md`.

---

## A49-09. An old password session may survive (Medium, unconfirmed)

**Scenario.** Someone registers with another person's address and never verifies it. Later the real owner signs in with Google. Firebase keeps the same user ID and removes the unverified password.
**Reproduction (emulator only).** Case X5 in `tabs-candidate-c353127.txt`: the first person's old session **could still refresh**, and its new token said "password, address verified". The backend would accept it once that user ID is enrolled.
**Limit.** The emulator may differ from live Firebase, so this needs a hosted test (row 21 of the acceptance plan). The closed pilot reduces the risk because an administrator must enrol each account.
**Affected files.** `engine/firebase-account-check.js`, `engine/auth.js`.
**Required fix if confirmed.** The account check already asks Firebase for the account. Also refuse a `password` session when the account no longer has a password provider.

---

## A49-10. Server secrets in the front-end project (Medium, setup)

**Evidence.** On 27 December at about 03:03 UTC, a Supabase integration added production variables to the Vercel project, including `POSTGRES_*`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY` and `SUPABASE_JWT_SECRET`. I read names only. The front end does not need them. Vite exposes only `VITE_*` names, so I saw no leak.
**Required action (owner).** If this was not intended, disconnect the integration from this project and replace the keys.

---

## A49-11. Public copies outside the login wall (Low, setup)

| Address | Answer | Build |
|---|---|---|
| `bursyar.vercel.app`, `staging.borsiyeh.com` | 302 to Vercel login | protected |
| `bursyar.amplify.app` | **200, public** | `c0b52e9` (`main`) |
| `bursyar-web-preview.onrender.com` | **200, public**; redeploys on every `main` commit | `c0b52e9` (`main`) |
| `pr-155-gaz4--bursyar.amplify.app` | **200, public** | `7a3bb72` (old) |

These copies have no Firebase setup and no API connection (`/api/me` gives 404), so they expose no accounts. None of them sends a CSP. Any future `main` commit appears publicly on the Render copy at once.
**Required action (owner).** Decide whether each should exist. Remove or protect the old preview and the Render copy.

---

## A49-12. A failed Google link looks like success (Low, existing)

**Reproduction.** Cases L5 and L6 in `link.txt`. The password is right but linking fails (refused, or the network drops). The screen says only "Sign-in successful." Google is not linked. In the candidate the credential is also used up, so the user cannot simply retry; `f092f78` kept it after a failure (read from code).
**Affected files.** `src/auth.js` (`signIn` action), `src/account-panel.js`.
**Required fix.** Report "Signed in, but Google was not linked" and offer another try.

## A49-13. Duplicate email from two tabs (Low, existing; Mission 48 fixed it only in part)

**Reproduction.** Case M7 in `mail.txt`. The lock between tabs lasts 15 s but an action may wait 20 s. An 18-second answer led to two reset emails.
**Affected files.** `src/auth-email.js` (`EMAIL_LEASE_MS`), `src/auth-status.js` (`AUTH_ACTION_TIMEOUT_MS`).
**Required fix.** Make the lock longer than the timeout.

## A49-14. No wait after a successful resend (Low, existing)

**Reproduction.** Case X3: six clicks on "Send the link again" sent six emails. Case M4: `auth/quota-exceeded` shows "Too many attempts" but the next click calls Firebase again. The free Firebase plan allows [150 password-reset and 1,000 verification emails a day](https://firebase.google.com/docs/auth/limits).
**Affected file.** `src/auth-email.js`.
**Required fix.** Wait 60 s after each successful send, and also after the quota error.

## A49-15. A forgotten Google window blocks email sign-in (Low, new)

**Reproduction.** Case M1. While the Google window is open, email sign-in answers "Another sign-in is still finishing". After closing the window, email worked again only after 9.6 s.
**Affected files.** `src/auth-operation.js`, `src/auth.js`.
**Required fix.** Tell the user to close the Google window, or let email sign-in cancel the popup.

## A49-16. Google sessions and verified addresses (Low, existing)

**Reproduction.** `backend.txt`: a `google.com` token with `email_verified: false` and the pilot claim is accepted. The claim is still needed, and the review policy already demands a verified address.
**Affected file.** `engine/auth.js` (`identify`).
**Required fix.** Require `email_verified === true` for every provider.

## A49-17. A setting is missing from the owner list (Low, new)

`FIREBASE_WEB_API_KEY` is used by the backend's account check, but it is not in `OWNER-ACTIONS.md` or `config/auth-environments.json`. If staging moves to a new project without changing it, every sign-in there will be refused.
**Required fix.** Add it to both files and to the validator.

## A49-18. `main` has no branch protection (Low, setup)

GitHub reports `protected: false`. A direct push to `main` would reach production hosting.
**Required action (owner).** Require a pull request and passing checks.

## A49-19. Leftover settings and services (Low, setup)

- Four old branches have Vercel variables naming temporary addresses.
- `bursyar-9router-private-test` on Render is public and runs third-party code.

**Required action (owner).** Remove them if they are no longer needed.

## A49-20. Registration reveals a used address (Information, existing)

"An account already uses this address" confirms an account exists. The password-reset screen does not: known and unknown addresses give the same text (case X4). Accept this in writing, or use neutral wording.
