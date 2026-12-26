# Mission 06 — Security and privacy assessment

Status: **designed and locally verified controls; hosted staging not provisioned/verified; production/public release NO-GO.** No real accounts, real student documents, production secrets or production data were used.

## 1. Isolation and data protection

- Staging design requires a separate non-production Firebase project (`bursyar-studio-staging-m04`), separate Auth users/claims, separate service credentials, separate staging web API key, separate new SQLite file under `/var/lib/bursyar-studio-staging`, and separate backup directory. None exists yet; the checked-in validator and runtime fail closed.
- Only synthetic test identities (`test-*@*.invalid|*.test`) and synthetic data (`staging-synthetic-001`, never published) are permitted. No production data import; no real student/researcher accounts.
- No secrets were created, requested in chat, or committed. Environment variable name scan found no Firebase/Google/Cloudflare/Vercel/GitHub credential variables; Firebase CLI reports no authorized accounts; no `gcloud` config. The staging credential file is planned outside the repository at mode 0600.
- Public DNS check: `studio-staging.borsiyeh.com` has no record (NXDOMAIN); no DNS/Cloudflare production change was made.

## 2. Access, authentication and authorization

| Control | Current evidence | Hosted status |
| --- | --- | --- |
| Invitation-only staging | `admin/staging.js` exact `allowedEmails` with test-email pattern; `checkStagingToken`; `admin/http.js` gate. `admin/staging.test.js` passes | NOT RUN |
| Private network | Loopback bind `127.0.0.1:4190`; external Cloudflare Access/Tailscale required in front; Node does not authenticate proxy | NOT PROVISIONED / NOT VERIFIED |
| Verified email + second factor | `admin/session-policy.js` requires `email_verified` and TOTP second factor for staging owner/lead/researcher; browser login supports TOTP only; Auth emulator and session tests pass | Live TOTP/email NOT RUN |
| Role isolation | Research roles owner/lead/researcher only in staging; researcher gets no Admin Studio kinds; legacy `scholarship` closed; lead cannot approve/publish/archive/reverify; owner-only exact-version workflow. Unit/emulator/Research browser pass | Hosted NOT RUN |
| Session lifetime / recent auth | 30-minute max token age; writes require auth ≤ 300 s; revoked/blocked UID checks; session re-check after body read. Session policy tests + Auth emulator + Research browser logout/expiry pass | Hosted NOT RUN |
| Dual control | `admin/accounts.js` account mutations remain emulator-only (`demo-bursyar`) and require two distinct verified owners; real accounts disabled. Auth emulator dual-control lifecycle passes | Live NOT RUN; intentionally disabled |
| WebAuthn for future real privileged admins | New fail-closed guard `admin/webauthn-policy.js`: non-synthetic `super`/`lead` staging identities denied until a reviewed verifier exists; synthetic test identities keep TOTP; 17 targeted tests + full suite pass. No verifier/IdP/credentials exist | Real accounts disabled; see [WEBAUTHN-PREPARATION.md](WEBAUTHN-PREPARATION.md) |
| Staging config fail-closed | `studio:staging:check` exits 1 (`Staging not approved`); manifest `approved:false`; validator rejects production/VERCEL/RENDER/emulator/wrong project/non-owner origin/non-test emails/storage or credentials inside repo | Approved run NOT RUN |
| Headers/CSP | Strict staging CSP (`default-src 'none'`, `script-src 'self'`, no loopback/emulator/unsafe-eval; style `'unsafe-inline'` residual), HSTS, X-Frame-Options DENY, nosniff, no-referrer, COOP/CORP, Permissions-Policy. Unit/HTTP tests pass | Live headers/TLS NOT RUN |
| Rate limiting | Studio has in-memory per-IP (180/min) and per-UID (90/min) limits; local capacity probe confirms per-account limit 240×200 + 60×429 | Hosted D-13/proxy measurement NOT RUN; `BURSYAR_CLIENT_ADDRESS_MODE=off` |

Note for hosted verification: behind Cloudflare Tunnel, the Studio process sees the tunnel connector loopback address as the socket peer, so the per-IP bucket can become shared across all clients. Per-UID limits still apply. Review and measure this in hosted check 13 before relying on per-IP limits.

## 3. WebAuthn and MFA findings

- Firebase Authentication multi-factor (TOTP/SMS) requires Identity Platform, a paid service with daily no-billing limits; TOTP requires verified email. Passkeys are not a documented native Firebase MFA factor. Sources: [Firebase TOTP MFA](https://firebase.google.com/docs/auth/web/totp-mfa), [Identity Platform product comparison](https://docs.cloud.google.com/identity-platform/docs/product-comparison), [Identity Platform pricing](https://cloud.google.com/identity-platform/pricing).
- Mission 06 added a tested, fail-closed guard that refuses future real privileged staging identities until a reviewed WebAuthn verifier and identity design exist. It is not an implementation of WebAuthn. There is no bypass flag.
- Real privileged admin enablement still needs an owner-selected IdP/verifier, recovery design, audit export, hosted rehearsal and separate approval. Dual control remains in place.

## 4. Identity gaps for hosted testing

- `test-*@*.invalid` addresses are non-deliverable, so live verification/reset email cannot arrive. Operator-set `emailVerified` via Admin SDK for synthetic users needs an approved runbook, or the allowlist needs a reviewed change for deliverable owner-domain test aliases.
- Google sign-in cannot use `.invalid` addresses. The hosted Google sign-in check needs owner-approved test Google accounts and an allowlist change, or must be recorded NOT RUN. It is not claimed as passed.

## 5. Audit integrity

- Local SQLite triggers reject UPDATE/DELETE on `events`, `research_events`, `research_draft_events`; architecture test enforces single audit writer/append-only SQL; backups/restores preserve audit history in the local rehearsal.
- **Not implemented:** hash chain/signing, external immutable WORM/object-lock export, independent audit reviewer, recovery-secret custody. These remain prerequisites before real accounts/single-owner administration (M04-B08). Hosted audit export/integrity check is NOT RUN.

## 6. Supply chain and privacy verification (executed)

- `npm audit` and `npm audit --omit=dev`: exit 0, **0 vulnerabilities** across 852 dependencies (246 prod, 474 dev, 147 optional).
- Localization: mechanical audit passes; 451 rows remain PENDING, 0 approved; no machine approval; 80 policy rows require owner approval refs.
- OCR/privacy: synthetic fixtures only; saved photo upload body 186 bytes with no image preview; OCR assets first-party only; no off-origin requests in the multilingual browser script; output remains `not_verified` with pending claims.
- No real student documents or personal information were used anywhere.
- Residual risk: Pashto OCR is probabilistic (observed `لېسانس` → `لبسانس` on a synthetic fixture); no real-document accuracy claim.

## 7. Verdict

**Security and privacy: acceptable for continued local/emulator candidate work and for owner-authorized staging preparation. Hosted staging remains NO-GO until provisioned and verified; production/public release remains NO-GO and is prohibited.** No critical/high code vulnerability was found in executed checks; the open risks are missing hosted/live verification, identity gaps, unimplemented WebAuthn verifier, and unimplemented external immutable audit export.
