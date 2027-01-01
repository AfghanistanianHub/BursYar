# Protected staging environment (executable, fail-closed)

Status: **NO-GO for provisioning and use until the Project Owner approves the exact project, hostname, invited test identities and budget.** Nothing in this mission provisioned infrastructure, created Firebase projects, changed DNS/Cloudflare/Render/Vercel, or deployed any build.

Mission 03 replaces the plan-only gate from Mission 02 with an executable, fail-closed configuration. `admin/staging.approval.json` is checked in with `"approved": false`; `admin/runtime.js`, `admin/staging.js`, `admin/http.js`, `admin/ops.mjs` and `admin/staging-seed.mjs` reject staging until a reviewed commit sets the approval values.

## 1. Proposed approval values (exact; owner must confirm)

| Item | Proposed value | Notes |
| --- | --- | --- |
| Firebase project ID | `bursyar-studio-staging-m04` | Dedicated non-production project. Must be globally unique; owner confirms availability. The validator rejects `demo-bursyar`, names containing `prod`, and any ID outside `bursyar-studio-staging-<id>`. |
| Exact HTTPS origin | `https://studio-staging.borsiyeh.com` | Exact match only: no wildcard, trailing slash, path, query, fragment or custom port. Requires owner control of `borsiyeh.com` DNS in Cloudflare (or the owner supplies another exact HTTPS hostname before approval). |
| Hostname | `studio-staging.borsiyeh.com` | Public DNS name in front of the private staging server through Cloudflare Tunnel + Cloudflare Access (or Tailscale HTTPS; see options). No public unauthenticated route. |
| Server bind | `127.0.0.1:4190` | Loopback only. The access proxy terminates TLS and forwards the original Host/Origin. |
| Staging storage | `/var/lib/bursyar-studio-staging` | Absolute path outside the repository; SQLite at `.bursyar-studio/bursyar-studio-staging-m04/editorial.sqlite`; directory mode `0700`. |
| Service credentials | `/run/secrets/bursyar-studio-staging.json` | Separate staging service account key or managed ADC outside the repository, mode `0600`. Never commit. |
| Proposed test identities | `test-owner@example.invalid`, `test-lead@example.invalid`, `test-researcher@example.invalid` | Validator accepts only unique `test-*@*.invalid` or `test-*@*.test` addresses (manual owner fill in the approval manifest). |
| Backup directory | `/var/backups/bursyar-studio-staging/` | Owner-encrypted private storage outside the repository; mode `0700`. |
| Owner approval reference | Set only at approval | A short decision ID/date recorded in `ownerApprovalRef`. |

Production Firebase project, production DNS, Cloudflare, Render and Vercel settings are untouched. Do not reuse a production project or import production data.

## 2. Executable fail-closed gate

`admin/staging.approval.json` currently has `approved: false`. The checked-in values are proposals only. Staging cannot start until a reviewed commit:

1. sets `"approved": true`;
2. keeps the exact approved `projectId` and `origin`;
3. lists the named invited test emails in `allowedEmails`;
4. confirms `studioHome` and sets `ownerApprovalRef`.

`validateStagingConfig()` in `admin/staging.js` rejects:

- an unapproved manifest or missing owner reference;
- `STUDIO_MODE !== 'staging'`, `NODE_ENV=production`, `VERCEL`, `RENDER` or `FIREBASE_AUTH_EMULATOR_HOST`;
- unapproved project names or a project/`FIREBASE_PROJECT_ID` mismatch;
- non-HTTPS, non-exact, local, IP-literal, path/query/port origins;
- missing or non-test invited emails;
- a storage path or credentials path inside the repository, a mismatched `STUDIO_HOME`, or missing credentials (server mode).

Runtime behavior:

- `admin/runtime.js`: `checkRuntime` returns null for local `demo-bursyar`; in staging mode it returns the validated configuration or throws.
- `admin/server.js`: uses the approved HTTPS origin, enables staging mode and passes invited emails to the HTTP gate. It refuses to start when approval or any value is missing.
- `admin/http.js` (via `admin/session-policy.js`): in staging, every **`/api/studio` request** must have a verified invited email, a second factor (`firebase.sign_in_second_factor`) and a research role (`super` → owner, `lead`, `researcher`). Other Admin Studio-only roles are denied in staging. The centralized session policy also checks non-blocked UID, session age < 30 minutes and recent auth for writes; `staging.js` owns only the invitation-email allowlist match. Static GET requests are limited to `/index.html` and `/assets/*`, require the exact `Host`, and serve only the SPA shell/assets (no Studio data or secrets); every data/API operation requires the authenticated staging token.
- **Private network enforcement is external:** the Node app does not authenticate the proxy or network itself. Cloudflare Access/Tailscale must sit in front of the loopback server and deny non-allowlisted networks/identities before any request reaches it. This is a provisioning-time prerequisite and is **not verified** by local tests (see section 7 item 5).
- `admin/web/app.js`: Firebase Auth initializes only when the manifest is approved and the build's `VITE_FIREBASE_PROJECT_ID` equals the approved staging project. The bundle cannot initialize against an unapproved project.
- `admin/ops.mjs` and `admin/staging-seed.mjs`: accept `STUDIO_MODE=staging` only with the approved manifest; both exit 1 while unapproved.
- `npm run studio:staging:check`: exits 1 with `Staging configuration rejected: Staging not approved` in the current commit. This is verified in `admin/staging.test.js`.

### Future real privileged administrators (WebAuthn preparation)

Staging currently accepts only synthetic `test-*@*.invalid|*.test` identities with TOTP. `admin/webauthn-policy.js` refuses any non-test `super` or `lead` staging identity until a reviewed WebAuthn verifier exists; there is no bypass flag and no real account is enabled. The guard is checked in `admin/session-policy.js` and covered by `admin/webauthn-policy.test.js` and `admin/session-policy.test.js`. Firebase Authentication's documented MFA factors are TOTP and SMS (Identity Platform upgrade required); passkeys are not a native documented Firebase MFA factor. Enabling real privileged administrators needs a reviewed WebAuthn/identity design (for example a passkey-capable OIDC provider or an application WebAuthn step-up verifier with credential recovery) plus explicit owner approval. See [docs/mission06/WEBAUTHN-PREPARATION.md](../../docs/mission06/WEBAUTHN-PREPARATION.md).

### Staging environment variables

Copy [staging.env.example](staging.env.example) to the host secret/config store and fill it there. Never commit a filled file.

| Variable | Required value |
| --- | --- |
| `STUDIO_MODE` | `staging` |
| `NODE_ENV` | unset or `staging` (never `production`) |
| `FIREBASE_PROJECT_ID` | approved staging project ID |
| `STUDIO_HOME` | approved staging storage path |
| `GOOGLE_APPLICATION_CREDENTIALS` | path outside the repository to staging service credentials |
| `VITE_FIREBASE_PROJECT_ID` | same staging project ID at build time |
| `VITE_FIREBASE_API_KEY` | staging web API key (public identifier; restrict to the exact staging origin and auth domain) |
| `FIREBASE_AUTH_EMULATOR_HOST`, `VERCEL`, `RENDER` | must be unset |

### Strict security headers and CSP (staging)

`admin/http.js` sends:

- `Content-Security-Policy`: `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; manifest-src 'self'; worker-src 'self'`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`
- `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`

The only CSP relaxation is `style-src 'self' 'unsafe-inline'` for the existing UI; it is documented as residual debt to remove before production. Staging CSP has no `127.0.0.1`, emulator, `http:` or `unsafe-eval` source. The local demo CSP is unchanged.

### Firebase project settings (manual, at provisioning)

Provisioning is **not authorized** yet. After owner approval, the owner or named operator creates the project and confirms in the Firebase/Google Cloud Console:

1. Authentication: Email/Password provider only. Disable public sign-up/self-registration; accounts are invitation-only.
2. Require verified email for every test account and enable email verification.
3. Enforce MFA. Enroll TOTP for all staging test owners, leads and researchers. The Studio rejects tokens without a second factor; browser login supports TOTP only.
4. Authorized domains: only the exact staging hostname. Restrict the web API key to that origin and the Identity Toolkit API.
5. Deploy `firestore.rules`; verify published-only client reads and deny all writes/private collections. Do not put production data in Firestore.
6. Disable Firebase Storage or deploy `storage.rules` deny-all; keep the bucket empty.
7. Create the three named test identities only. Do not invite real volunteers.
8. Set a billing budget/alert at USD 10 if Blaze or Identity Platform is required for MFA; do not purchase anything before owner approval. If the free plan supports TOTP MFA and the tiny test user set, keep it on the free tier.
9. Enable audit logging or record operator actions in the owner approval record. No production project keys or data.

## 3. Hosting options and expected cost (planning ceiling: USD 10/month)

These are estimates, not quotes or purchases.

| Option | Setup | Estimated monthly cost | Assessment |
| --- | --- | --- | --- |
| **A. Private host/VPS + Cloudflare Tunnel + Cloudflare Access (recommended)** | Loopback Node server on an owner-controlled machine or smallest VPS; Cloudflare Tunnel publishes only `studio-staging.borsiyeh.com`; Cloudflare Access (Zero Trust free tier, up to 50 users) allows only named emails; TLS at Cloudflare. | VPS $0–$6 (or $0 on an existing machine) + Cloudflare $0 + Firebase $0–$4 + backup $0 = **$0–$10** | Fits the ceiling and gives exact origin, private access, HSTS/TLS and no inbound ports. Keep the SQLite volume on local encrypted disk. |
| **B. Existing private machine + Tailscale** | Server on loopback; Tailscale HTTPS hostname such as `https://<device>.<tailnet>.ts.net`; Tailscale ACL restricts the small team. Owner sets that exact hostname in the manifest before approval (not the proposed hostname above). | $0 (Tailscale free tier) + Firebase $0–$4 = **$0–$4** | Free and private, but availability depends on the owner's machine and the exact hostname differs from the primary proposal. |
| **C. Managed container (Cloud Run/Fly/Render) + IAP/proxy** | Needs persistent disk for SQLite, always-on behavior and identity-aware proxy; some free tiers lack persistent disk or private access. | **$5–$15+** | Likely exceeds the ceiling or needs extra services; not recommended. Do not modify production Render/Vercel settings. |

Firebase Auth (Email/Password + TOTP) for a handful of test identities is estimated at **$0–$4/month**; exact plan requirements (Spark vs Blaze/Identity Platform) must be confirmed in the Console before enabling billing. Firestore reads are minimal (server uses SQLite); Storage is unused ($0); AI provider is not configured ($0); backups are local encrypted disk ($0). **Proposed total ceiling: USD 10/month. This is a planning ceiling, not authorization to spend.**

## 4. Synthetic data and isolation

- No production data, production backups, student records, real applicant documents, OCR output or live scholarship submissions.
- `admin/staging-seed.mjs --researcher-uid <staging-test-uid>` creates one clearly synthetic draft (`staging-synthetic-001`, "not a real scholarship") only after approval. It never publishes it. Use the built-in catalog for synthetic discovery; do not copy production records.
- Separate Firebase project, separate Auth user set, separate service credentials, separate web API key, separate `STUDIO_HOME` and SQLite file, separate backup directory.
- The staging SQLite file must be a new file; never restore production data into it.

## 5. Private access controls

- Bind the Node server to loopback only.
- Put Cloudflare Access (or Tailscale ACL) in front; allow only named staging test identities or the owner. No anonymous route, no shared password, no public link.
- The server checks exact `Host` (all requests, including static GET) and `Host` + `Origin` + bearer token (API) against the approved origin; the proxy must preserve them and must not add a wildcard route. Static assets contain no Studio data; unauthenticated callers cannot call the API or read stored records.
- The Node app does not itself verify the proxy/network identity. Private access depends on loopback binding plus Cloudflare Access/Tailscale; the hosted network-deny test (section 7 item 5) is mandatory and currently NOT RUN.
- IP/account rate limits stay active (`admin/http.js`); sessions expire after 30 minutes; writes require recent auth.

## 6. Backup, restore and rollback procedures

Run on the staging host with the approved manifest and non-secret runtime variables. `admin/ops.mjs` validates the staging manifest and path; it exits 1 while unapproved.

1. **Backup (stop the server first or accept a consistent snapshot):**
   ```sh
   STUDIO_MODE=staging FIREBASE_PROJECT_ID=bursyar-studio-staging-m04 \
   STUDIO_HOME=/var/lib/bursyar-studio-staging \
   node admin/ops.mjs backup /var/backups/bursyar-studio-staging/staging-<date>.sqlite
   ```
   The destination is created exclusively with mode `0600`; the tool checks SQLite integrity and required tables.
2. **Restore drill (never overwrite the active database):**
   ```sh
   STUDIO_MODE=staging FIREBASE_PROJECT_ID=bursyar-studio-staging-m04 \
   STUDIO_HOME=/var/lib/bursyar-studio-staging \
   node admin/ops.mjs restore /var/backups/bursyar-studio-staging/staging-<date>.sqlite
   ```
   This creates `<active>.sqlite.restored`; verify it, then swap it in after stopping the server and keeping the old file.
3. **Rollback/shutdown:**
   - Disable the Cloudflare Tunnel/Access route (or remove the Tailscale ACL); keep loopback only.
   - Stop the Node process. Do not delete the SQLite file or audit records.
   - In the staging Firebase project, disable test accounts, revoke refresh tokens and remove `studioRole` claims with owner-approved operator credentials.
   - Preserve the SQLite file and backup in private encrypted storage; rotate the staging service account key and, if exposed, the web API key.
   - Delete the staging Firebase project only with explicit owner approval after evidence retention. Never touch production Firebase, DNS, Cloudflare, Render or Vercel during rollback.

## 7. Hosted staging verification (NOT RUN — requires approval and provisioning)

After owner approval and provisioning, run and record each check in `TEST-RESULTS.md` (commands, exit codes, date, commit SHA; no secrets):

1. `npm run studio:staging:check` exits 0 only with the approved manifest and environment; confirm production/demo project IDs are rejected.
2. Test owner/lead/researcher sign-in works only with TOTP and a verified invited email; a token without MFA, an uninvited email, an unverified email or a non-research Admin Studio role returns 403. Confirm public sign-up is disabled in the Console.
3. Staging researcher cannot call Admin Studio kinds, legacy scholarship actions or account endpoints (403/404); staging lead cannot approve/publish/archive/reverify.
4. Direct Firestore/Storage client reads/writes with staging test accounts fail per rules; confirm published-only read and deny-all Storage.
5. Request from a non-allowlisted network fails at Cloudflare Access/Tailscale; direct loopback port is not reachable from outside.
6. Headers are present (`Strict-Transport-Security`, strict CSP without loopback/emulator, `X-Frame-Options: DENY`).
7. Logout, 30-minute expiry and 5-minute recent-auth rejection work in the hosted UI.
8. Backup and restore drill passes; audit history and draft versions survive.
9. `npm audit --omit=dev` is clean on the staging commit; full test, evaluation and browser evidence recorded.
10. No production data, real student data or production credentials appear in staging logs/storage.

Until these checks pass on a hosted deployment, the status is **hosted staging verification: NOT VERIFIED** and staging remains **NO-GO**.

## 8. Owner approval gate

Staging stays **NO-GO** until the owner provides written approval for:

1. the exact staging Firebase project ID (`bursyar-studio-staging-m04` or an owner-selected variant) and confirmation it is separate from production;
2. the exact HTTPS origin (`https://studio-staging.borsiyeh.com` or an owner-selected exact hostname) and who controls DNS/Cloudflare Access;
3. the hosting option (A, B or C) and cost owner, within the USD 10/month planning ceiling;
4. the named invited test identities (`allowedEmails`) and `ownerApprovalRef`;
5. the reviewed manifest commit (`approved: true`) and build credentials for the staging project;
6. a separate runbook for real account provisioning if real collaborators will ever use it;
7. confirmation that public hosting, production auth settings, DNS, Cloudflare, Render, Vercel and production data remain untouched.
