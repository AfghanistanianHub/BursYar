# Standard authentication — hosted configuration requirements

Scope: Mission 05, standard account experience on the existing Firebase project
`afghanistanian-scholarships`. This document records the hosted settings the
app needs. Nothing in this file was applied to a hosted project from this
workspace. No production credential, budget or deployment was touched.

The app code and emulator tests are complete without these settings. Email
sign-in and account creation stay unavailable on a hosted build until the
owner approves and enables the Email/Password provider. Google sign-in keeps
its existing pilot behaviour.

## What is implemented in the repository

| Requirement | Implementation |
| --- | --- |
| Google sign-in | `src/auth.js` popup with redirect fallback, `prompt=select_account`; existing session persistence |
| Email/password sign-in and registration | `accountAction('signIn')`, `accountAction('create')`, validation in `src/auth-email.js`, forms in `src/account-panel.js` |
| Email verification | Verification email on creation, resend and "I have verified it" (`refreshVerification` reloads the user and refreshes the ID token); server refuses unverified password sessions with `403 email_not_verified` |
| Password reset | `accountAction('resetPassword')` sends the Firebase reset email; unknown addresses and wrong passwords share one message |
| Sign-out and session persistence | Default is browser-session persistence; "Keep me signed in on this device" opts into local persistence until sign-out; sign-out clears the opt-in flag |
| Display name and account settings | Display name is optional at registration, editable in Account → Sign-in and security, and stored only on the Firebase sign-in profile; Account settings shows methods, verification state, password change email, Google linking, personal details, download and data deletion |
| Google/email collisions | `auth/account-exists-with-different-credential` keeps the Google credential in memory only, asks for the existing password once, then links Google to the same UID; no duplicate account. This works for popup sign-in, redirect fallback and the private-panel sign-in button. |
| Pilot-enrolment and protected routes | `engine/auth.js` requires the `bursyarDemo` claim for private data; password sessions also require `email_verified=true`; `#dashboard/...` deep links are preserved while signed out and open the account dialog with a reason; an unenrolled signed-in account sees the refusal reason on private panels |
| Localization | English, Dari and Pashto copy in `src/auth-copy.js`, `src/auth-feedback.js`, `src/sign-in-action.js`, `src/auth-host.js`; fa/ps strings remain flagged unreviewed in `docs/TRANSLATION-REVIEW.json` |

The account dialog keeps the existing focus repair: opening it moves focus into
the dialog, a late auth redraw does not drop dialog focus, and closing returns
focus to the account trigger.

## Hosted configuration required (FreeMilk / owner)

These are console and host-environment actions. They are **PENDING**; none was
performed by this workspace.

1. **Firebase project `afghanistanian-scholarships` → Authentication → Sign-in method.**
   - Keep **Google** enabled as today.
   - Enable **Email/Password** only after owner approval. Enabling this provider
     allows anyone with the public web API key to create a Firebase sign-in
     account. That account gets no private BursYar access until a trusted admin
     grants the `bursyarDemo` claim, and password accounts also need a verified
     email address, but provider enablement is still the owner's decision.
   - If approval is withheld, leave the provider disabled. BursYar then explains
     that email sign-in is not enabled for this version and Google remains
     available.
2. **Authentication → Settings → Authorized domains.**
   - Keep `bursyar.vercel.app`.
   - Add any hosted preview hostname that must run sign-in (exact hostname,
     no wildcard) to both Firebase authorized domains and the host's
     `VITE_AUTH_AUTHORIZED_HOSTS` value. Local development uses `localhost` and
     `127.0.0.1`.
   - Firebase must authorize the host before verification or reset emails can
     return to it. `src/auth-host.js` treats an undeclared host as unavailable
     before the click and offers the main site.
3. **Authentication → Templates → Email address verification and Password reset.**
   - Confirm the project's sender identity and templates are acceptable for the
     pilot.
   - The action-code continue URL is built as
     `https://<registered origin>/#dashboard/account` only for an authorized
     origin; an unregistered preview omits the continue URL instead of making
     Firebase refuse the send.
4. **Authentication → Settings → User account protection.**
   - Email enumeration protection is recommended. The UI already gives the same
     reset response and the same wrong-credential message for unknown addresses
     and wrong passwords.
   - Do not enable anonymous sign-in. `engine/auth.js` rejects anonymous tokens.
5. **Vercel preview environment variables (public identifiers only).**
   - Preview builds fail closed until the separate review Firebase project is configured in
     `config/auth-environments.json`, preview is marked active, and the preview variables are set.
     An unconfigured preview cannot pass the Mission 50 build guard; do not reuse production
     Firebase values or add temporary preview hosts.
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`,
     `VITE_FIREBASE_AUTH_DOMAIN` — the separate review project values for preview.
   - `VITE_AUTH_AUTHORIZED_HOSTS` — empty for preview builds; never temporary hostnames.
   - `VITE_PUBLIC_SITE_URL` — unset for preview builds.
   - `VITE_ACCESS_REQUEST_URL` — optional HTTPS request-access page for an
     unenrolled pilot account; if unset the button is hidden.
   - Never put server secrets in `VITE_*` variables.
6. **Render backend environment.**
   - `FIREBASE_PROJECT_ID` and `FIREBASE_WEB_API_KEY` (or the existing
     application-default credential) must continue to verify Firebase ID tokens.
     With the public-key mode, `engine/firebase-account-check.js` also rejects
     disabled/revoked accounts.
   - `BURSYAR_ORIGIN` must match the frontend origin allowed by CORS.
7. **Pilot enrolment.**
   - Grant `bursyarDemo: true` only through a trusted admin process for approved
     pilot accounts. Do not grant it automatically on sign-up.
   - Password accounts must verify their email address before the claim can
     open private routes.
   - Do not open registration or remove the enrolment gate without explicit
     owner approval.

## Verification commands

Synthetic `example.test` accounts only; no production project or model call.

```bash
# Google + email/password, verification, duplicate, wrong password, reset,
# linking, account switching, revoked session, disabled account, erase boundary.
npm run test:auth-emulator

# Real dialog in en/fa/ps at phone and desktop widths, axe scans, keyboard,
# verification, display-name edit, reload persistence, account switching.
npm run test:auth-browser

# Google ↔ password collision screen in English and Dari (RTL), including
# redirect fallback and the private-panel sign-in button.
node verification/auth-linking-browser.mjs
```

All three are wired into `.github/workflows/web-checks.yml`. The emulator job
runs the two emulator-backed commands; the browser job runs the linking screen.

## Hosted verification still required

After FreeMilk / the owner applies the settings above:

- complete one real Google sign-in and one real email/password registration,
  verification and reset on the hosted domain;
- confirm the verification and reset emails arrive and return to
  `https://bursyar.vercel.app/#dashboard/account`;
- confirm an unverified or unenrolled account is refused private data;
- confirm sign-out, reload persistence and a two-account switch keep data
  separate in the hosted environment.
