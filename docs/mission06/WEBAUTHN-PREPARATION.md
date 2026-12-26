# Mission 06 — WebAuthn enforcement preparation for future real privileged administrators

Status: **fail-closed guard prepared and tested; actual WebAuthn verification is NOT implemented; real accounts remain disabled; dual control unchanged.** No real privileged administrator account or credential exists.

## 1. What was added in Mission 06

Commit `116d3a928049501a0f2bf45fc234768761da379f`:

- `admin/webauthn-policy.js` — pure policy module:
  - `PRIVILEGED_ROLES = ['super', 'lead']`;
  - `isPrivilegedRole(role)`;
  - `requiresWebAuthnForIdentity({role, email, staging})` — true only for staging `super`/`lead` identities that are **not** synthetic `test-*@*.invalid|*.test` addresses;
  - `evaluatePrivilegedWebAuthn(...)` — for those real privileged staging identities always returns `{required:true, ok:false, reason:'webauthn_verifier_not_implemented'}`. There is no bypass flag and no configuration switch.
- `admin/session-policy.js` — `evaluateStudioSession` now also requires `privilegedWebAuthnOk` when `staging` is true. Synthetic staging test identities are unchanged (TOTP path). Local demo (non-staging) behavior is unchanged.
- `admin/staging.js` — exports `isStagingTestEmail`; the invited-email validator and the WebAuthn policy share the same synthetic-test-identity rule.
- `admin/webauthn-policy.test.js` — 1 test covering privileged roles, non-privileged roles, synthetic test exception, local non-staging behavior, and malformed/non-test emails.
- `admin/session-policy.test.js` — added a test: a staging `super` with a real email and TOTP gets 403 even if listed in `allowedEmails`; a synthetic `test-owner@example.invalid` owner still succeeds; local demo owner still succeeds.
- `admin/research-studio/STAGING.md` — documented the guard and Firebase limitation.

Verification executed after the change:

| Check | Result |
| --- | --- |
| `node --test admin/session-policy.test.js admin/webauthn-policy.test.js admin/staging.test.js admin/research-architecture.test.js` | **PASS, exit 0 — 17/17 tests** |
| `npm test` | **PASS, exit 0 — 1,458 tests, 1,453 pass, 5 skipped, 0 fail** |
| `npm run studio:auth` with the local emulator environment | **PASS, exit 0** (local demo and dual-control lifecycle unchanged) |

This guard does not verify a WebAuthn assertion. It makes the future real-account boundary safe by denying real privileged staging identities until a reviewed verifier and owner-approved identity design exist. It is intentionally not a substitute for WebAuthn.

The guard currently applies when `staging` is true, because staging is the only hosted mode today; local demo behavior is unchanged. Any future hosted or real-account mode must route privileged sessions through the same policy (extend the `staging` condition to that mode) before enabling real `super`/`lead` identities. Do not add a new hosted/real-account mode that bypasses `evaluatePrivilegedWebAuthn`.

## 2. Why more than a flag is needed (provider facts)

- Firebase Authentication multi-factor authentication (TOTP or SMS) requires the **Identity Platform** upgrade, which is a paid service. TOTP MFA also requires verified email. Sources: [Firebase TOTP MFA](https://firebase.google.com/docs/auth/web/totp-mfa), [Identity Platform vs Firebase Authentication](https://docs.cloud.google.com/identity-platform/docs/product-comparison).
- Firebase's documented second-factor claim is `firebase.sign_in_second_factor` for TOTP/SMS. The current staging browser login (`admin/web/app.js`) supports TOTP only.
- Passkeys/WebAuthn are not a documented native Firebase MFA factor. A real privileged-administrator WebAuthn requirement therefore needs either:
  1. an OIDC identity provider that performs WebAuthn/passkey authentication (Identity Platform supports OIDC providers), with Studio-side claim/role mapping; or
  2. an application-level WebAuthn step-up verifier in the Studio server: credential registry, challenge issuance/expiry/single-use, attestation/assertion signature verification against stored public keys, user-verification flag and origin/RP checks, credential recovery and revocation.

Neither option is implemented, configured or provisioned.

## 3. Future enforcement contract (not yet implemented)

Before any real privileged administrator is enabled, a separately approved and reviewed change must provide:

1. **Real identity path** — owner-approved identity provider/IdP choice, invitation record, verified email, explicit `studioRole`, no public sign-up. The staging allowlist validator must be changed in a reviewed commit from test-only emails to the approved real identities (do not bypass it). Extend the WebAuthn guard condition to every new hosted/real-account mode, not only staging.
2. **WebAuthn step-up** — server-side verified assertion only. Server-issued single-use challenge (short TTL), RP ID exactly the approved origin host, origin check, `userVerification: 'required'`, signature verification with stored credential public key, signature counter handling, replay prevention. Client JSON must never set a “verified” boolean.
3. **Replace the hard deny deliberately** — `evaluatePrivilegedWebAuthn` must accept only a verifier-produced result, not a caller-supplied object. Tests must cover wrong origin/RP ID, failed user verification, expired/replayed challenge, revoked credential, none-attestation vs approved attestation, and TOTP fallback denial for privileged roles.
4. **Recovery/break-glass** — second WebAuthn credential per admin or owner-controlled recovery procedure; sealed recovery codes/secret custody; documented break-glass runbook rehearsed in staging; no hidden backdoor account.
5. **TOTP role** — TOTP may remain as recovery only after WebAuthn, or for synthetic staging test identities only. Do not allow TOTP-only sessions for future real `super`/`lead` identities.
6. **Audit and dual control** — WebAuthn enrollment/removal/step-up events audited; keep existing dual-control account mutation requirement; real account enablement still needs external immutable audit export and owner decisions.

## 4. Current limits and owner decisions

- No WebAuthn credentials, passkey IdP, credential database, or recovery codes exist.
- No real accounts exist; staging accepts only synthetic test identities (none created yet).
- Real privileged admins stay blocked in staging by the fail-closed guard. Do not remove the guard or enable real accounts without the separate reviewed implementation above.
- Owner decision needed: choose the identity design (passkey-capable OIDC provider vs application WebAuthn step-up), budget (Identity Platform/IdP cost within USD 10/month must be confirmed), recovery ownership, and whether WebAuthn is mandatory before any real collaborator account.
- The Mission 05 single-owner review remains unchanged: dual control stays; single-owner not approved.
