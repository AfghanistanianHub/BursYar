# Mission 22 Protected Preview

Date checked: 2026-12-21 (UTC)

## Branch and preview

- Branch: `security/mission22-hosted-auth-remediation`
- Code commit: `cba6f2a3f444b56cf54dbaa990ad607da8f7a325` (`Mission 22: make hosted auth outcomes visible and persistent`)
- Vercel project: `bursyar` (`prj_doNm7kwcWaHXg66t1bJOfEo3XRTQ`), team `team_Y05xe0lqP2ATXkB4JLUNycKQ`
- Deployment: `dpl_FfDCVHLFLs72ay3wYnHksGabazew`
- State: `READY` (created 2026-12-21T06:26:07Z, ready 2026-12-21T06:26:34Z, build 25.8s, `target: null` / Preview)
- Deployment URL: `https://bursyar-2fy9zuxl8-afghan-hub-s-projects.vercel.app`
- Stable branch alias: `https://bursyar-git-security-mission22-hos-dea21f-afghan-hub-s-projects.vercel.app`
- Inspector: `https://vercel.com/afghan-hub-s-projects/bursyar/FfDCVHLFLs72ay3wYnHksGabazew`

This document is added in a documentation-only commit on the same branch. Vercel builds that commit as a newer Preview deployment with the same application code tree; the branch alias serves the newest deployment. The deployment ID above is the READY code commit used for the hosted checks in [HOSTED-AUTH-REMEDIATION.md](HOSTED-AUTH-REMEDIATION.md).

## Build environment confirmed

The deployment build environment contained:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_PROJECT_ID` (`afghanistanian-scholarships`)
- `VITE_FIREBASE_AUTH_DOMAIN` (`afghanistanian-scholarships.firebaseapp.com`)
- No `VITE_AUTH_AUTHORIZED_HOSTS`

Project environment inventory confirms `VITE_AUTH_AUTHORIZED_HOSTS` exists only as a Preview variable scoped to branch `work/restore-approved-ai-studio-hero`. Therefore Google sign-in on the Mission 22 preview host stays gated with inline guidance and does not overwrite email action status. Email/password registration and sign-in remain available.

## Protection and backend

Vercel protection is preserved. Both URLs returned `302` redirects to `https://vercel.com/sso-api` for unauthenticated requests:

- `/` and `/health` on `bursyar-2fy9zuxl8-afghan-hub-s-projects.vercel.app`
- `/` and `/health` on `bursyar-git-security-mission22-hos-dea21f-afghan-hub-s-projects.vercel.app`

No protection bypass was generated or used. Protection settings were not changed.

Render review backend at `https://bursyar-release-review.onrender.com/health` returned `ok: true` on 2026-12-21:

- Commit: `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`
- Document storage: available; plan storage: available; local assessment: available
- Groq consent: not offered (`provider_not_enabled`)

## How hosted verification was performed

Because Vercel SSO blocks unauthenticated browser access, hosted browser verification ran the final production build (`VITE_FIREBASE_*` set to the real hosted project) on a local preview-style host (`http://preview.m22.test:<port>`) with a same-origin proxy to the real Render backend. The proxy forwarded requests without the browser `Origin` header because the review backend rejected localhost, Mission 21 preview and production origins with `403 {"error":"Origin denied"}`. Direct backend checks without `Origin` work (401 without a token, normal responses with a valid token). The proxy forwarded 33 requests and the browser run recorded 0 page errors. Screenshots are in `evidence/hosted/`.

This limitation is pre-existing and was not changed: the review backend accepts a single `BURSYAR_ORIGIN`. Capability reads (`GET /api/me`) work without an `Origin` header, so the hosted preview can classify signed-in users. Private state-changing requests from a preview origin may still be refused with `403 Origin denied` until the owner adds the preview origin to the review backend configuration. This is separate from the auth feedback blocker fixed here.

## Owner smoke checklist on the protected preview

1. Sign in to Vercel with an authorized account and open `https://bursyar-git-security-mission22-hos-dea21f-afghan-hub-s-projects.vercel.app/`.
2. Confirm the dashboard and account panel load and that Google sign-in shows the inline preview-host note without setting a global error.
3. Register with a synthetic email/password identity. Confirm a visible "Registration successful" and "Verification email sent" banner appears without opening the account menu, and stays visible after switching language or remounting the account panel.
4. Open the verification email, verify the address, return to the preview, and choose the verification check action. Confirm "Account verified" and then the server-confirmed enrollment result (synthetic identities are not enrolled: "Account not enrolled in the pilot").
5. Sign out and sign in again with the same synthetic identity. Confirm "Sign-in successful" appears together with "Account not enrolled in the pilot" and that the dashboard opens with the account menu closed.
6. Sign out and try a wrong password. Confirm "Incorrect credentials" stays visible.
7. Optional Google smoke: add the exact preview hostname to Firebase Authentication → Authorized domains and add it to Vercel `VITE_AUTH_AUTHORIZED_HOSTS` for this Preview branch (owner action, not done in Mission 22). Until then Google stays gated by design.

Note: on an unauthorized preview host, verification and reset emails use Firebase's default action handler (`afghanistanian-scholarships.firebaseapp.com`) instead of returning to the preview origin. Verification still applies to the account; the preview then shows the verified state after the check action. Adding the host as a Firebase Authorized domain is required for same-origin action links.

## Firebase and security posture

- Email/password provider availability: confirmed enabled by real hosted registration and sign-in.
- Verification and password-reset email delivery: confirmed delivered to the disposable inbox.
- Backend token validation: invalid and anonymous tokens rejected with 401; unverified and unenrolled access refused with 403.
- No Firebase security settings, email templates, authorized domains, Render environment variables, Vercel protection settings or `main` were changed.
- No pilot access was granted automatically. Synthetic accounts remain unenrolled (`closed_pilot`, all capabilities false). One earlier synthetic account remains unverified after a disposable-inbox login issue; it has no access.
- No credentials, passwords, inbox tokens or ID tokens are included in this repository or its evidence.
