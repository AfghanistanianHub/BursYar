# Mission 04 — Domain and staging architecture proposal

Status: **proposal only. NO-GO for provisioning or DNS/hosting changes until the Project Owner gives separate written approval.** No Firebase project, VPS, Cloudflare rule, DNS record, Render/Vercel setting, secret or paid service was created or changed in Mission 04.

Owner domains available: `borsiyeh.com` and `borsiyeh.org` (purchased). USD 10/month planning ceiling applies to staging.

## 1. Proposed hostname architecture

All six hostnames below were evaluated as proposals. None is configured by this mission.

| Hostname | Proposed purpose | Environment / data | Isolation decision |
| --- | --- | --- | --- |
| `borsiyeh.com` (apex) | Canonical public student website (current Vercel frontend/static build; same-origin `/api` rewrite) | Production public, synthetic/approved public catalogue; verified student accounts when public beta is separately approved | Separate frontend deployment/CDN from Studio. Apex and `www` should be canonicalized later by owner DNS decision (not changed now). |
| `admin.borsiyeh.com` | Admin Studio (editorial/content/account workflows) for owner/authorized staff only | Production editorial SQLite on persistent Studio host; no student document content | Must **not** share the public CDN origin. Studio Node process + private SQLite volume are stateful and isolated from Vercel/Render public app. **Current `studioServer` accepts one exact `origin`/Host per process**; exposing this hostname requires its own approved process/deployment with exact Host/Origin `https://admin.borsiyeh.com` (no wildcard, no shared multi-origin claim) and MFA/role policy. |
| `research.borsiyeh.com` | Research Studio (researcher/lead/owner editorial research workflows) | Editorial research store; restricted to research roles | **Not supported as a second hostname on the same Studio process in current code.** Because the server validates one exact Host/Origin, exposing `research.borsiyeh.com` requires a separate approved Studio process/deployment (with its own SQLite store/credentials, or a future reviewed multi-origin design). The recommended first staging surface uses one canonical Studio hostname (`studio-staging.borsiyeh.com`) for both Admin and Research roles. |
| `studio-staging.borsiyeh.com` | Protected staging for Admin + Research Studio (the executable staging target) | Dedicated non-production Firebase project `bursyar-studio-staging-m04`, synthetic SQLite data, invited `test-*@*.invalid|*.test` identities only | **Isolated from production**: separate Firebase project, separate hostname, separate SQLite directory (`/var/lib/bursyar-studio-staging`), separate service credentials (`/run/secrets/bursyar-studio-staging.json`), Cloudflare Access allowlist, test-only identities. Recommended first staging surface. |
| `staging.borsiyeh.com` | Reserved option for a protected full-stack public-beta staging site (public student frontend + staging API) if the owner wants end-to-end student staging | Would need its own non-production Firebase web config + separate staging API/database | **Do not alias to Studio staging and do not share production API/data.** Not required for Studio staging; deferred unless the owner approves a separate public-beta staging scope/budget. |
| `api.borsiyeh.com` | Proposed canonical production API hostname behind existing API deployment | Production API only; public frontend can call same-origin `/api` rewrite and/or this host with exact CORS allowlist | Production only. **Never reuse for staging.** Public CSP should prefer same-origin rewrite; if the host is introduced, add it explicitly to exact CORS/connect policy with owner approval. No DNS/host change now. |
| `www.borsiyeh.com` / `borsiyeh.org` (not in the six, noted) | `www` canonical redirect to apex; `borsiyeh.org` defensive redirect to `https://borsiyeh.com` (no API/auth/staging on `.org`) | None | Keep `.org` out of staging/auth origins; only `borsiyeh.com`/`.org` are accepted by the staging validator if the owner later chooses an exact hostname. |

### Shared vs isolated infrastructure

| Item | May be shared? | Decision / rule |
| --- | --- | --- |
| Domain registrar/DNS account, Cloudflare account | Yes (same owner account) | DNS records changed only after separate owner approval; Cloudflare Access policies per hostname |
| TLS/edge (Cloudflare proxy/Tunnel) | Yes at edge, separate hostnames | Exact HTTPS origins, HSTS; no wildcard origin accepted by Studio staging validator |
| Studio Node application | Admin + Research roles may share **one exact-origin Studio instance** (e.g. `studio-staging.borsiyeh.com` staging, or one approved production Studio hostname). Separate hostnames (`admin.`/`research.`) require separate processes/stores in current code. | Current `studioServer`/CSP takes one exact `origin` and rejects any other Host header; no multi-origin allowlist exists. A dedicated staging process must be separate from production. Do not propose two hostnames against one process without a reviewed multi-origin implementation and tests. |
| Public frontend/CDN | Separate from Studio | Vercel public frontend; Studio must not be served under public CDN origin |
| Public API | Separate from Studio and staging API | Render/public API for student product; Studio uses its own local Node process/SQLite |
| Firebase project | **No** between staging and production | Staging: dedicated non-production project `bursyar-studio-staging-m04`; production: existing owner-approved project only |
| SQLite/editorial database & backups | **No** between staging and production | Separate paths/volumes/backup locations; staging synthetic only |
| Credentials/secrets | **No** between staging and production | Separate staging service account key; outside repo; `/run/secrets/...` |
| Browser cookies/auth domain | Host-only; no cross-subdomain cookie sharing | Public Firebase auth and Studio Firebase auth remain distinct origins/projects |

## 2. Protected staging configuration (executable, fail-closed)

Current checked-in manifest: `admin/staging.approval.json`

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

Current environment template: `admin/research-studio/staging.env.example` (`STUDIO_MODE=staging`, `NODE_ENV=staging`, `FIREBASE_PROJECT_ID=bursyar-studio-staging-m04`, `STUDIO_HOME=/var/lib/bursyar-studio-staging`, `GOOGLE_APPLICATION_CREDENTIALS=/run/secrets/bursyar-studio-staging.json`, exact `STUDIO_ORIGIN=https://studio-staging.borsiyeh.com`).

Enforced by `admin/staging.js`, `admin/runtime.js`, `admin/staging-check.mjs`, `admin/staging-seed.mjs`, `admin/ops.mjs`:

- **Manifest must be approved**: `approved === true`, non-empty `ownerApprovalRef`. Current manifest is `false`; `npm run studio:staging:check`, seeding and ops backup/restore all refuse with `Staging not approved` (exit non-zero).
- **Project separation**: ID must match `^bursyar-studio-staging-[a-z0-9][a-z0-9-]{1,20}$`; rejects `demo-bursyar`, names containing `prod`, mismatches with `FIREBASE_PROJECT_ID`, and any unapproved project. UI build receives `stagingProject = null` until approved.
- **Exact HTTPS origin**: must equal manifest origin; rejects HTTP, trailing slash, path, query, fragment, custom port, userinfo, localhost/IP/local suffixes, invalid hostname, and non-owner domains. Owner-domain check accepts only `borsiyeh.com` or `borsiyeh.org` (or subdomains). Exact hostname and Origin headers are required at runtime (wrong host/origin → 403).
- **Invitation-only test identities**: 1–20 unique addresses matching `test-*@*.invalid` or `test-*@*.test`; empty list rejected; real-person domains rejected; token email must match allowlist, be `email_verified === true`, carry MFA/second factor and a research role (owner/lead/researcher).
- **Storage and credentials**: `STUDIO_HOME` must be absolute, outside the repository and match the manifest; credentials path must be absolute, outside repo and match `/run/secrets/bursyar-studio-staging.json`.
- **Hosting policy**: staging mode rejects `NODE_ENV=production`, `VERCEL`, `RENDER`, Firebase Auth emulator settings, and demo mode mismatch. Non-staging runtime rejects production/Render/Vercel/emulator flags and any project other than `demo-bursyar` (local loopback demo only).
- **Headers**: strict CSP (`default-src 'none'`, `frame-ancestors 'none'`, `base-uri 'none'`, `form-action 'none'`, `object-src 'none'`, self scripts/connect + Firebase token hosts only, no loopback/emulator/unsafe-eval), HSTS, X-Frame-Options DENY, nosniff, no-store.
- **Audit/logging**: append-only SQLite audit triggers; staging seeding is synthetic; no production data permitted.

### Deployment/startup gates (all must pass before staging is exposed)

1. Owner written approval referencing exact manifest values (`approved: true`, `ownerApprovalRef`) in a reviewed commit.
2. Dedicated non-production Firebase project created; public sign-up disabled; email/password + TOTP (and/or owner-approved provider) configured; staging test identities created with verified emails and TOTP; no production claims/users.
3. Exact hostname `studio-staging.borsiyeh.com` DNS/Cloudflare Tunnel/Access configured by owner; allowlist limited to owner/test operators; no public unauthenticated route; direct origin port not reachable.
4. `/var/lib/bursyar-studio-staging` encrypted/private (`0700`), backups configured outside repo; `/run/secrets/bursyar-studio-staging.json` least-privilege service account outside repo.
5. Build/env fail-closed gate exits 0; staging seed only synthetic; CSP/header smoke check; audit/backup/restore drill.
6. All ten hosted verification checks in `admin/research-studio/STAGING.md` section 7 pass and are recorded in evidence. Until then **hosted staging verification: NOT VERIFIED / NO-GO**.

## 3. Cost proposal (USD/month planning ceiling: 10)

Domains are already purchased by the owner (sunk cost; not counted as monthly infra). No paid service is provisioned.

| Component | Option A (recommended): small private VPS/owner machine + Cloudflare Tunnel/Access | Monthly cost |
| --- | --- | ---: |
| Cloudflare DNS/Zero Trust Tunnel/Access | Free tier (up to 50 users for Access) | $0 |
| Staging Studio host | Smallest VPS ($4–$6) **or $0** on an existing owner-controlled machine | $0–$6 |
| TLS certificates | Cloudflare-managed | $0 |
| Firebase Auth/Firestore (staging project) | Spark/free quota; synthetic test identities only; no Blaze/paid plan | $0 |
| SQLite volume/local disk | Included in VPS/private host | $0 |
| Encrypted backup | Local encrypted volume $0; optional offsite immutability/backup $0–$2 | $0–$2 |
| **Total** | **within USD 10 ceiling** | **$0–$8** |

Fallback options documented in `admin/research-studio/STAGING.md`: private Tailscale HTTPS (same cost envelope) or owner-hosted LAN tunnel (no public ingress). Paid managed Node/SQLite hosting or Blaze/Firestore paid tiers are out of budget and require separate approval. Production hosting costs are unchanged by Mission 04.

## 4. Hosted staging verification status

**NOT RUN.** None of the ten hosted staging checks (fail-closed gate, invited TOTP/verified auth, role boundaries, direct Firestore/Storage rules, network isolation, headers, session expiry/recent auth, backup/restore, clean audit, no production data) has been performed on hosted infrastructure. Local/emulator equivalents are recorded in `VERIFICATION-RESULTS.md`; they do not replace hosted evidence.

## 5. Owner approval gate

Staging remains **NO-GO** until the owner separately approves:

1. exact staging Firebase project `bursyar-studio-staging-m04` (or a reviewed variant) as non-production;
2. exact hostname/origin `https://studio-staging.borsiyeh.com` (or owner-selected exact hostname on borsiyeh.com/.org);
3. hosting option (A recommended) and cost within USD 10/month;
4. named invited test identities (`allowedEmails`) and `ownerApprovalRef`;
5. reviewed commit setting `approved: true` plus staging build/service credentials stored outside repo;
6. staging DNS/Cloudflare changes, done separately from this mission;
7. confirmation that production hosting/auth/DNS/Cloudflare/Render/Vercel/production data remain untouched.
