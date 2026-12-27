# Mission 50: Security validation

- **Candidate branch:** `freebuff/1d09fea0330eb392051ec84a`
- **Candidate code commit:** `a41da092d0362792dbcd11f99378fdba7488712f`
- **Mission 49 audit:** `dff3e771a4ef2b5df62452525034c9146a07f262`
- **Date:** 27 December 2026
- **Boundary:** Local synthetic validation only. No live Firebase, Google, Vercel, Render, email inbox or public deployment was used. No cloud settings were changed.

## 1. Content Security Policy validation

| Control | Implementation | Validation |
|---|---|---|
| App and Firebase helper are separated | `vercel.json` uses `/((?!__/auth/).*)` for the application CSP and `/__/auth/(.*)` for the Firebase helper CSP. Exactly one CSP rule applies to each route class. | Validator checks the rule count and route matching. CSP script asserts only one rule applies to `/` and to `/__/auth/iframe`. |
| No inline scripts in the application | App CSP `script-src` has no `'unsafe-inline'`. | Validator and `mission50-csp-browser.mjs` assert it. |
| Exact authorized origins only | App and helper CSP name exact `https://afghanistanian-scholarships.firebaseapp.com`; no wildcard Vercel, Firebase or Google origins. App `frame-src` allows Google account framing and `'self'`; helper `frame-src` allows exact auth domain and `'self'`. | Validator rejects wildcard auth origins and checks exact origins. CSP script confirms helper requests only use the exact configured origin. |
| Helper bootstrap works and cannot be framed broadly | Helper CSP alone allows `'unsafe-inline'`, includes `'self'`, `object-src 'none'`, `frame-ancestors 'self'`, and exact Google/Firebase sources. | Real production-build helper pages execute the inline bootstrap and set the handler title in Chromium and WebKit; 0 CSP violations. |
| Same-origin and firebase-hosted modes | Both real production build variants are tested. | 3 cases x 2 browsers, 22 checks per browser. |

## 2. Build and environment fail-closed validation

- `scripts/build.mjs` runs `validateRepository` on every build.
- A deployment build is detected when `VERCEL=1` or `VITE_AUTH_ENVIRONMENT` is set. The build then runs the deployment contract and stops on any failure.
- Failures print variable names only. No secret value is printed. Missing deployment credentials are never invented.
- `FIREBASE_WEB_API_KEY` is required by the contract and is declared `sync: false` in `render.yaml`.
- Local result: static build 137 checks pass; `VERCEL=1 VERCEL_ENV=production` without settings exits 1 with 11 failures; synthetic non-secret production settings pass 156 checks.
- No real deployment was run and no Vercel/Render/Firebase setting was changed.

## 3. Identity, provider and token validation

- `engine/auth.js` accepts only `google.com` and `password` sign-in providers. A missing or unsupported `firebase.sign_in_provider` is refused with 401.
- `engine/auth.js` requires `email_verified === true` for every provider before private access. A failure returns 403 `email_not_verified`.
- `engine/firebase-account-check.js` verifies the Firebase account lookup after Admin SDK token verification. It checks account count, `localId`, disabled state, tenant, `validSince` revocation metadata, and active-provider ownership:
  - `firebase.sign_in_provider` must be present (`lookup_provider_claim`);
  - the provider must appear in the account's `providerUserInfo` list (`lookup_provider_mismatch`).
- `createFirebaseVerifier` fails closed when `FIREBASE_WEB_API_KEY` is missing or invalid. There is no verify-only fallback that skips active-provider validation. A unit test covers the missing-key verifier.
- Synthetic STALE_SESSION evidence: an old unverified password refresh token still refreshes after a Google merge and claims `password`, the active-provider check rejects it, and the real HTTP backend returns 401 `unauthorized` for that stale token. A current unverified password token is refused by the private backend route with 403 `email_not_verified`.
- Unit tests cover forged tokens, wrong project/audience, unsupported providers, missing claims, revocation metadata and provider mismatch.
- **Residual:** live Firebase merge behavior still needs a hosted confirmation with synthetic identities before public release (A49-09).

## 4. Session isolation and cross-tab safety

- `src/auth.js` selects Firebase persistence with `initializeAuth` at startup and supplies `browserPopupRedirectResolver`. It no longer relies on a late `setPersistence` to move the cross-tab listener.
- `src/auth-sync.js` sends only `{type, uid, from, at}` identity metadata through BroadcastChannel/storage. It does not send tokens, passwords, email addresses or Google credentials.
- A remote sign-out ends the matching local account. A remote sign-in as another person reloads the tab so private screens cannot remain under the wrong identity.
- `recheckIdentity()` runs on focus/visibility (throttled) and ends the local session on disabled, revoked, expired or mismatched identity errors. Network failures keep the local session for offline recovery and rely on server authentication for private routes.
- The pending Google credential in `src/auth-linking.js` is memory-only, expires, is cleared on genuine sign-out, cancellation, expiration or account mismatch, and is preserved through the initial signed-out event and panel remount.
- Redirect errors are kept in memory as one-shot issues until the panel shows them or a new attempt starts.

## 5. Abandoned popup and concurrent identity operations

- One identity operation runs at a time through `src/auth-operation.js`.
- An abandoned Google popup is closed by the popup tracker. Its cancellation signal rejects the popup wait immediately instead of waiting for Firebase's internal poll, so email sign-in can proceed.
- Google popup sign-in runs on a separate in-memory Auth instance. A late popup result after cancellation clears only that secondary popup session. It cannot replace or sign out a newer email session in the main Auth instance. LATE_POPUP tests this with a delayed Google network answer released after email sign-in.
- Permanent link conflicts do not keep the credential or offer retry; transient failures keep the credential only for the matching account and offer an explicit retry.

## 6. Email delivery, cooldowns and duplicate prevention

- `createEmailDeliveryGuard` performs one bounded attempt per explicit request; it has no automatic retry loop.
- A successful send starts a 60-second per-action/per-address cooldown. `auth/too-many-requests` and `auth/quota-exceeded` also start a cooldown.
- Cross-tab lease duration is 30 seconds, longer than the 20-second visible action timeout, so an 18-second slow request cannot be sent twice from another tab.
- Unsupported continue origins are remembered for the browser session; a rejected continue URL falls back once without custom settings, then uses the cooldown.
- In-flight coalescing and cross-tab lease errors return `auth/email-in-flight` without a network call.
- Localized feedback exists in EN, FA and PS for cooldowns, quota, network, browser/popup, operation-in-progress and neutral duplicate registration.
- The duplicate registration copy does not confirm an existing account. Password reset keeps the same message for known and unknown addresses.

## 7. Privacy and logging

- Raw Firebase error messages are mapped to copy keys before display.
- Client error logging records only a fixed event/stage name, not tokens, email addresses, passwords, source text or raw provider errors.
- Cancel/popup-closed errors are treated as normal user cancellation and are not logged as client errors.
- The pending Google credential is never written to storage.
- Translation registry changes for the modified copy and new link-feedback strings were added to the pending human-review register; all 408 entries remain pending review. The localization reconciliation passes with source verification and no placeholder drift.

## 8. Checks completed and not completed

### Completed locally

- `npm run validate:auth-env` pass.
- Mission 50 unit suite pass (16 tests after deliverables).
- Full `npm test` pass: 1511 tests, 1506 pass, 0 fail, 5 skipped; engine/account/family/privacy tests pass (see regression results).
- Real SDK Auth emulator suite: 10 scenarios and 98 checks pass in Chromium and 98 in WebKit.
- Real production-build CSP suite: 22 checks pass in Chromium and 22 in WebKit.
- Auth email emulator: 43 checks pass. Auth-linking wrapper: 38 checks pass. Auth-feedback wrapper: 27 checks pass.
- Build guard fail-closed and synthetic production pass checks.
- Localization audit (408 pending rows, registered rows verified, 0 placeholder drift) and research freshness pass.
- OCR/eligibility/localization unit checks pass 59/59.

### Not completed in this environment or not authorised

- No live Google OAuth, live Firebase project, live email inbox, live Vercel header check, Render service check or protected staging test.
- No hosted test of A49-07, A49-08, A49-10, A49-11, A49-18 or A49-19.
- No physical phone or tablet test.
- No merge to `main`, staging deployment, cloud setting change, Admin/Research Studio change or public release authorization.

## 9. Conclusion

The code-level authentication defects A49-01 through A49-06, A49-09, A49-12 through A49-17 and A49-20 have remediation and automated evidence. The remaining owner/infrastructure findings are open and must not be described as closed. This validation supports an independent recheck and CI review, not a public release.
