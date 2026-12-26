# Mission 06 — Protected staging infrastructure plan and verification

Status: **PLAN PREPARED AND VERIFIED AS FAR AS POSSIBLE; PROVISIONING STOPPED AT THE CREDENTIALS GATE.** No staging resource was created, deployed, registered in DNS or activated. No production resource was touched.

## 1. Owner-approved parameters (recorded from the Mission 06 instruction)

| Parameter | Approved value | Status |
| --- | --- | --- |
| Staging project | `bursyar-studio-staging-m04` (separate non-production Firebase project) | Not created; no Google/Firebase authorization in workspace |
| Exact origin | `https://studio-staging.borsiyeh.com` | Not active; DNS NXDOMAIN (no record) |
| Maximum recurring cost | USD 10/month across all staging resources | No spend; no billing enabled; exact Identity Platform quote needs Console check |
| Access | Invitation-only; no public route; no public sign-up | Designed and enforced fail-closed; tunnel/Access not provisioned |
| Identities/documents | Synthetic test identities and synthetic documents only | None created; proposed `test-*@*.invalid` identities only |
| Isolation | Separate authentication, database, storage, credentials and backups | Required in staging validator/config; no resources exist |
| Production | No shared production secrets or data; production untouched | Confirmed: no production resource read or changed |
| DNS/Cloudflare | Change only the exact staging subdomain after confirming no conflict | Conflict check done (section 3); no change made because no host/tunnel and no Cloudflare authority |

The Mission 06 instruction is owner authorization to create and deploy this isolated staging environment under these restrictions. It is not a substitute for the missing provider credentials, host access, exact allowlist, or the manifest fields that must be true before startup.

## 2. Why provisioning stopped here

The mission says: “Request additional owner approval if the cost ceiling cannot be met, credentials are needed, or existing production resources would be affected.” Credentials and authority are needed. This workspace has:

- no authorized Firebase/Google Cloud account (`firebase-tools 15.40.0 login:list` → `No authorized accounts`; no `gcloud` configuration);
- no Cloudflare credentials, tunnel or Access configuration (`cloudflared`/`wrangler` absent; DNS zone is on Cloudflare nameservers);
- no staging host/VPS or persistent disk. This workspace is an ephemeral cloud sandbox; staging needs an always-on loopback Node server with persistent SQLite and backups;
- no billing/payment authorization for a VPS or Identity Platform, only a USD 10/month ceiling;
- no filled staging environment or service credentials file, and no staging web API key.

The connected Vercel account was not used: the approved staging design rejects Vercel serverless hosting (`VERCEL`/`NODE_ENV=production` are rejected by `admin/staging.js`), needs a persistent SQLite file and runs a loopback Node server behind a private tunnel/Access proxy. Vercel cannot satisfy that design.

`admin/staging.approval.json` therefore remains fail-closed:

```json
{
  "approved": false,
  "projectId": "bursyar-studio-staging-m04",
  "origin": "https://studio-staging.borsiyeh.com",
  "allowedEmails": [],
  "studioHome": "/var/lib/bursyar-studio-staging",
  "ownerApprovalRef": ""
}
```

`npm run studio:staging:check` → exit 1, `Staging configuration rejected: Staging not approved` (executed 2026-12-26). Setting `approved: true` now would be false evidence and would not make a valid staging runtime exist; it is deliberately not done.

## 3. DNS and production-impact verification (read-only public queries)

Cloudflare DNS-over-HTTPS queries on 2026-12-26:

| Query | Observed result |
| --- | --- |
| `borsiyeh.com` NS | `moura.ns.cloudflare.com.`, `rosalyn.ns.cloudflare.com.` (zone is on Cloudflare) |
| `borsiyeh.com` A / AAAA / CNAME | No answer |
| `borsiyeh.com` MX / CAA | No answer |
| `borsiyeh.com` TXT | `"v=spf1 -all"` and `"v=spf1 ~all"` |
| `studio-staging.borsiyeh.com` A, AAAA, CNAME, TXT, NS, SOA, MX, CAA | **Status 3 (NXDOMAIN), no answer** — no existing record |
| `https://studio-staging.borsiyeh.com/` request | Could not resolve host (`curl` code 6); origin is not live |

Conclusion: the exact staging hostname is unused in public DNS. Adding a record for only this hostname would not overwrite an existing staging/production record, provided the owner/operator adds it only after the host and tunnel are ready. No Cloudflare API access exists here, so no record, Access application, tunnel or other setting was changed. Apex and other production routing were not touched.

## 4. Planned architecture

```text
Invited reviewer (owner/test identity)
        │  HTTPS, exact host studio-staging.borsiyeh.com
        ▼
Cloudflare DNS (proxied record for studio-staging only)
        ▼
Cloudflare Access policy (named invited emails; One-time PIN / IdP MFA)   [or Tailscale ACL if Option B]
        ▼
Cloudflare Tunnel (outbound, no inbound ports)                          [or tailnet HTTPS]
        ▼
127.0.0.1:4190  admin/server.js  (STUDIO_MODE=staging, approved manifest)
        ├── /api/studio → admin/http.js → admin/session-policy.js → admin/store.js (SQLite)
        ├── /var/lib/bursyar-studio-staging/.bursyar-studio/bursyar-studio-staging-m04/editorial.sqlite
        └── /run/secrets/bursyar-studio-staging.json (staging service account, mode 0600)
Firebase project bursyar-studio-staging-m04 (separate Auth users, rules, web API key)
        ├── Auth: email/password + TOTP (Identity Platform if required), invited verified identities only
        ├── Firestore: rules allow published-only client reads; no writes/private collections
        └── Storage: deny-all; bucket empty
Backups: /var/backups/bursyar-studio-staging/ (mode 0700, owner-held encrypted disk)
```

Key properties already checked locally by `admin/staging.test.js`, `admin/session-policy.test.js` and `admin/webauthn-policy.test.js`:

- Staging requires an approved manifest with owner reference, matching project ID, exact owner-domain HTTPS origin, unique `test-*@*.invalid|*.test` allowlist, absolute storage path outside the repository, credentials outside the repository, `STUDIO_MODE=staging`, and rejects `NODE_ENV=production`, `VERCEL`, `RENDER`, `FIREBASE_AUTH_EMULATOR_HOST` and wrong project IDs.
- Every staging `/api/studio` request requires a verified invited email, a second factor for every research role (owner, lead, researcher), a research role, session age < 30 minutes and non-blocked UID; writes require auth ≤ 300 s.
- Non-synthetic `super`/`lead` staging identities are refused by the new fail-closed WebAuthn guard; real accounts stay disabled.
- Strict staging CSP, HSTS, `X-Frame-Options: DENY`, `Cache-Control: no-store`, `nosniff` are implemented in `admin/http.js`/`admin/staging.js` and unit/HTTP tested. Live CDN/TLS header observation is **NOT RUN**.
- Network privacy depends on Cloudflare Access/Tailscale in front of loopback Node; the Node process does not authenticate the proxy. This is a provisioning-time requirement and is **NOT VERIFIED** locally.
- Synthetic seed only (`admin/staging-seed.mjs --researcher-uid <staging-test-uid>` creates `staging-synthetic-001`, never publishes). Never restore production data into staging.

## 5. Provisioned resource inventory and monthly cost

**Provisioned resources today: none.** **Actual spend today: USD 0.** No billing was enabled. No accounts, keys, databases, DNS records or tunnels exist.

| Resource | Planned quantity | Provisioned | Estimated monthly cost | Cost status |
| --- | ---: | --- | --- | --- |
| Firebase project `bursyar-studio-staging-m04` + Auth | 1 separate project | No | $0–$4 estimate for a few synthetic test identities | Planning estimate from Mission 05; **not verified in Console**. TOTP MFA needs Firebase Authentication with Identity Platform, a paid service (see section 7). |
| Firestore rules / database | minimal reads, unused by Studio server | No | $0 | Studio uses SQLite; rules deny writes; no production data |
| Firebase Storage | deny-all, empty | No | $0 | Not used for private documents in staging plan |
| Staging host: owner machine or smallest VPS | 1 loopback server | No | $0–$6 | Owner must choose host/operator; payment not authorized by this workspace |
| Persistent disk for SQLite + backups | encrypted volume on host | No | included in host or $0 local disk | Owner-held; no managed DB provisioned |
| Cloudflare DNS record for `studio-staging` + Tunnel + Access (Option A) | 1 hostname, 1 tunnel, 1 Access app | No | $0 (Zero Trust free tier up to 50 users, planning estimate) | Not re-quoted in Console |
| Tailscale alternative (Option B) | 1 private tailnet host | No | $0 (free tier estimate) | Requires exact `*.ts.net` origin in manifest (code change) |
| Staging service account key / credentials file | `/run/secrets/bursyar-studio-staging.json`, mode 0600 | No | $0 | Owner/operator provisioned; never committed |
| Backup directory | `/var/backups/bursyar-studio-staging/`, mode 0700 | No | $0 | Host-local encrypted disk; off-host copy decision needed |
| Synthetic test identities | 3 proposed (`test-owner`, `test-lead`, `test-researcher` @ `example.invalid`) | No | included in Firebase estimate | Not created; addresses are non-deliverable (section 8) |
| Billing / budget alert | USD 10/month ceiling + alert | No | — | Owner must confirm Identity Platform plan and billing before enabling |
| **Total** | — | **None** | **$0–$10 estimated, within approved ceiling** | **Exact quote unverified; no purchase made** |

Cost ceiling note: the USD 10/month ceiling appears achievable with Option A (owner machine or small VPS + Cloudflare free tier + small Firebase test set). It cannot be guaranteed until the owner confirms the Identity Platform plan, Cloudflare plan and VPS quote in the respective consoles. If the real quote exceeds USD 10/month, the mission requires additional owner approval before purchase. No recurring cost was incurred.

## 6. Provisioning procedure (prepared, not executed)

After the owner supplies the credentials/decisions in [CREDENTIALS-AND-APPROVALS-REQUEST.md](CREDENTIALS-AND-APPROVALS-REQUEST.md), an owner-authorized operator runs:

1. **Re-verify no conflict and candidate identity.** Re-run public DNS checks for `studio-staging.borsiyeh.com` (expect NXDOMAIN/no record), confirm `main`/production untouched, confirm the owner's M06-B14 decision on PR #203 live divergence/Mission 42 so the staging SHA is owner-approved, and record the approved `allowedEmails` and `ownerApprovalRef`.
2. **Create the separate Firebase project.** Use the owner's Google Cloud/Firebase account. Confirm it is not production. Upgrade to Identity Platform only if required for TOTP MFA and set a USD 10 budget alert. Disable public sign-up/self-registration; enable Email/Password and, only if owner approves an identity for it, Google provider. Enable TOTP MFA. Add only the exact staging host to authorized domains. Create a staging web API key restricted to the staging origin and Identity Toolkit. Deploy `firestore.rules`; verify publish-only reads; disable or deny-all Storage; keep bucket empty. Create the named synthetic test identities with custom `studioRole` claims (`super`, `lead`, `researcher`), verified email per the owner-approved method, TOTP enrollment, and no real student/researcher accounts.
3. **Prepare the host.** Provision the owner-chosen host/VPS with persistent encrypted disk. Create a dedicated OS user; create `/var/lib/bursyar-studio-staging` (0700) and `/var/backups/bursyar-studio-staging/` (0700). Place the staging service credential at `/run/secrets/bursyar-studio-staging.json` (0600, outside repo). Install Node 24 and prepare the build with `VITE_FIREBASE_PROJECT_ID=bursyar-studio-staging-m04` and the staging `VITE_FIREBASE_API_KEY` (public identifier, origin-restricted). Copy `admin/research-studio/staging.env.example` to a host secret/config store and fill it there; never commit it. Start `admin/server.js` bound to `127.0.0.1:4190` under a service manager with no public bind.
4. **Approve the manifest only when true.** In a reviewed commit, after steps 2–3 exist, set `approved: true`, exact `allowedEmails`, exact `ownerApprovalRef`. Run `npm run studio:staging:check` with the staging env; it must exit 0. Do not merge that commit to `main`; keep PR #204 draft unless the owner separately decides.
5. **Wire private access.** Create Cloudflare Tunnel mapping `studio-staging.borsiyeh.com` → `http://127.0.0.1:4190`, create a Cloudflare Access application allowing only named invited identities (deny everyone else), then add only the proxied DNS record for `studio-staging`. Do not modify apex or production records. (Option B: configure Tailscale ACL and change the manifest origin to the exact `*.ts.net` host in a reviewed commit; that requires a code change to `OWNER_DOMAINS` because the validator currently allows only `borsiyeh.com`/`borsiyeh.org`.)
6. **Seed synthetic data only.** Run `STUDIO_MODE=staging ... npm run studio:staging:seed -- --researcher-uid <uid>` to create `staging-synthetic-001` (never publish). No production imports.
7. **Execute hosted checks 1–15** in [HOSTED-ACCEPTANCE-RESULTS.md](HOSTED-ACCEPTANCE-RESULTS.md) on the exact candidate commit; record commit, date, operator, commands, exit codes and sanitized evidence. Any failure keeps hosted staging NO-GO.
8. **Rollback if needed.** Disable the tunnel/Access route, stop Node, disable test accounts/revoke tokens/remove claims, preserve SQLite/audit/backups, rotate the staging service account key and web API key, and delete the staging project only with explicit owner approval after evidence retention. Never touch production resources.

## 7. Cost and provider facts that need owner confirmation

- Firebase Authentication with Identity Platform is required for multi-factor authentication (TOTP). It is a paid service, with daily no-billing limits; TOTP MFA also requires verified email addresses. Sources: [Firebase TOTP MFA](https://firebase.google.com/docs/auth/web/totp-mfa), [Identity Platform vs Firebase Authentication comparison](https://docs.cloud.google.com/identity-platform/docs/product-comparison). Pricing is per monthly active user; phone/SMS has per-message charges; the exact TOTP behavior and USD 10 ceiling must be confirmed in the owner's Console before enabling billing: [Identity Platform pricing](https://cloud.google.com/identity-platform/pricing).
- Cloudflare Zero Trust free tier limits and VPS quotes are planning estimates from Mission 05 and were not re-confirmed through an authenticated account. No purchase was made.

## 8. Identity, Google sign-in and verified-email constraints (material owner decisions)

1. **Non-deliverable test emails:** the staging validator accepts only `test-*@*.invalid` or `test-*@*.test`. These addresses cannot receive Firebase verification/reset emails. For live staged tests, the operator must either (a) create synthetic users through the Admin SDK and mark `emailVerified: true` as an explicit operator verification step (owner-approved runbook, synthetic accounts only), or (b) approve a reviewed code change to accept deliverable owner-domain test aliases such as `test-*@borsiyeh.com`. Neither was done.
2. **Google sign-in check:** a `.invalid` synthetic email cannot be a Google account. The required hosted check “Google sign-in and verified email” therefore needs an owner decision: approve dedicated test Google accounts (possibly on the owner's domain, not real students/researchers) and a reviewed allowlist change, or mark live Google sign-in as **NOT RUN** for this staging scope. This is an open hosted-acceptance gap, not a pass.
3. **Test identities:** the Mission 05 proposals (`test-owner@example.invalid`, `test-lead@example.invalid`, `test-researcher@example.invalid`) are not created and not confirmed by the owner. The Mission 06 instruction did not name exact `allowedEmails` or an `ownerApprovalRef`.

## 9. Audit, identity and network decisions needed before real use

- External immutable audit export/hash-chain, retention, independent reviewer and recovery-secret custody remain open (M04-B08). Local append-only triggers are intact.
- Trusted client-address topology / D-13: `BURSYAR_CLIENT_ADDRESS_MODE` remains `off`; hosted load and proxy measurement are **NOT RUN**. Studio behind a tunnel needs address-rate-limit review because socket peers become loopback.
- WebAuthn: the new guard refuses real privileged staging identities until a reviewed WebAuthn verifier exists; see [WEBAUTHN-PREPARATION.md](WEBAUTHN-PREPARATION.md).
- Physical devices and real screen readers: **NOT RUN**.
