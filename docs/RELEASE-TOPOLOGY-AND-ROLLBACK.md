# Verified release topology and rollback — 2026-12-17

Status: reconciliation only. Nothing was promoted, merged into `main`,
redeployed, re-configured or billed. No credentials were used and no paid
inference was triggered.

Branch: `work/rc-integration-2026-12-16` (PR #160).

## 1. Topology

| Role | Host | Service | Reached by |
| --- | --- | --- | --- |
| Frontend (production) | `https://bursyar.vercel.app` | Vercel project `bursyar`, static `dist/` | Students. The only hostname whose `/api` and `/health` reach the production backend |
| Frontend (previews) | every other `*.vercel.app` host: branch aliases and per-deployment URLs | the same Vercel project | Reviewers. `/api` and `/health` reach the review backend |
| Production backend | `https://bursyar-api.onrender.com` | Render web service `bursyar-api`, free plan, `autoDeploy: false` | The production hostname, and direct probes |
| Review backend | `https://bursyar-release-review.onrender.com` | a separate manual Render service, not in `render.yaml` | Preview hostnames, and direct probes |

`vercel.json` is the only place the routing lives. Vercel matches a rewrite's
`has` host exactly and takes the first match, so the production hostname is a
host-scoped row and the catch-all rows are the review backend. A branch that
has no row — any new integration branch, any per-deployment URL — is routed by
the same leftover rule, to the review backend, and cannot write to production
student data.

## 2. What was read live — 2026-12-17

Read-only HTTP GETs with no credentials. Both Render services answered after a
free-plan cold start: the first probes returned Render's `503` HTML
`Application loading` interstitial, later probes returned `200` JSON. A cold
start is not an error state.

| Endpoint | Result |
| --- | --- |
| `GET https://bursyar-api.onrender.com/health` | `200`; `build.commit` = `a99791f46b9f3e6116840011bb717bac781f5d9f` |
| Production backend capabilities | `documentStorage.available: true`, `planStorage.available: true`, `localAssessment.available: true`, `sourceRetrieval.available: true` (`public_web_unverified`), `deterministicOnly: true`, `inferenceVerified: false` |
| Production backend Meta | `state: disabled`, `reason: meta_credentials_missing` — supersedes every earlier "Meta configured" record |
| Production backend consent | `groqConsent: {offered: true, provider: "bedrock", regions: ["AF","CA"], version: 1}` |
| `GET https://bursyar-release-review.onrender.com/health` | `200`; `build.commit` = `ba8cd17f8fe1f8684f1b2ab1559abfba2fc9a760`; both stores available; Meta `disabled` (`provider_config_missing`); `deterministicOnly: true` |
| `GET https://bursyar.vercel.app/` and `/health` | `401` `Protected deployment` — Vercel Authentication is on (`vercel_auth_enabled: true`, `password_enabled: false`, `auto_vercel_auth_redirect: true`) |
| `GET <RC integration preview alias>/health` | `401` `Protected deployment` — the same protection covers preview aliases |
| `GET https://bursyar-api.onrender.com/api/scholarships` | `401` `{"error":"Sign in with an approved account","code":"unauthorized"}` |
| `GET https://bursyar-api.onrender.com/api/verifications/providers` | `401`, the same body |

## 3. What could not be measured

1. **The frontend's production Git SHA and deployment ID.** Every Vercel host
   answers `401` before the app or the rewrite runs, so neither the served
   build stamp nor `/health` through the hostname is readable. The SHA is
   **not inferred** from the manifest. Last recorded, measured 2026-11-22 in
   [`RELEASE.md`](../RELEASE.md): frontend `main` @
   `2162be3e21962db23bdb022586bdf0e491ffaa96`, deployment
   `bursyar-otgc3du9d-afghan-hub-s-projects.vercel.app`; its rollback pair is
   `dpl_7DaAvqwXK5JaMyhvjnE7gm1FH9b8`.
2. **Live routing through any Vercel hostname.** Unreadable for the same
   reason. Proven offline instead: the first-match resolver `rewriteFor` in
   `scripts/release-check.mjs` and `tests/rc-preview-routing.test.js`.
3. **An authenticated preview leg.** The review backend is awake but its
   `BURSYAR_ORIGIN` is not readable without dashboard access, and no
   synthetic enrolled account exists in this environment. A preview on any
   other host is refused at `403 Origin denied` — fail-closed, not a write to
   production.
4. **Firebase authorized domains.** Project `afghanistanian-scholarships`;
   `bursyar.vercel.app` was recorded as registered 2026-11-01 and was not
   re-read today. `src/auth-host.js` carries the build-time list — `bursyar.vercel.app`,
   `localhost`, `127.0.0.1`, `bursyar.firebaseapp.com`, `bursyar.web.app` — plus
   a Vercel Preview-scoped `VITE_AUTH_AUTHORIZED_HOSTS`. On any other host the
   account panel already says honestly, before the attempt, that sign-in needs
   a registered address, and offers the main site; the popup check is not
   bypassed. `docs/PRODUCT-DESIGN-COMPLETION-STATUS.md` recorded that the
   restore-approved preview host was missing from Firebase's list and that
   `VITE_AUTH_AUTHORIZED_HOSTS` was set for one branch only. Neither the
   integration preview host nor this branch's Preview variable was readable
   here.
5. **Supabase applied state.** The migrations are checked in; whether the
   production project has them applied is unverified without credentials.
6. **AI inference.** `inferenceVerified: false` on both backends, by design.
   Meta is disabled; Bedrock consent is offered but no provider runs, so
   `/api/analyze` is deterministic-only on production today.

## 4. Configuration as verified offline

| Concern | Value on this branch |
| --- | --- |
| Node pin | `package.json` `engines.node`: `>=24.12 <25`; `render.yaml` `NODE_VERSION`: `24.22.1`; CI `node-version: '24'` |
| npm pin | `package.json` `packageManager`: `npm@11.9.0`; `verify` installs `npm@11.9.0` globally; `.npmrc` skips the ONNX runtime download |
| Storage — documents | Single-owner snapshot per account: SHA-256 owner hash (64 hex), 10 documents, 20 history entries, 1 MiB state; Supabase schema `bursyar_documents`, RLS on, `service_role` only; or a local owner-only SQLite file |
| Storage — quota | `database/durable-quota.sql` — provider limits and atomic reserves, keyed by a 64-hex owner hash |
| Migration compatibility | `durable-documents.sql` and `durable-quota.sql` are additive; `upgrade-2026-12-{bedrock,groq}-quota.sql` only register provider rows. No existing table, Auth setting or community schema is altered |
| CSP | `default-src 'self'`; `script-src 'self' 'wasm-unsafe-eval' https://apis.google.com https://www.gstatic.com`; `connect-src 'self'` plus Firebase token hosts only (API calls are same-origin `/api` rewrites; no backend host is named, D-20); `frame-src` Google sign-in; `object-src 'none'`; `frame-ancestors 'self'` |
| Other headers | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, HSTS one year with subdomains, `Permissions-Policy` with camera, microphone, geolocation, payment and usb off |
| `no-store` | `vercel.json` for `/api/:path*` and `/health`; the gateway sends `cache-control: no-store` on every JSON response |
| API authentication | Bearer Firebase ID token; `401 unauthorized` when missing or invalid; `403 account_not_enrolled` for a signed-in account without the pilot claim; `405` for an unused method; `403 Origin denied` for a foreign `Origin` |
| OCR | Local PDF.js and Tesseract assets, prepared at build; not a server capability and not reported in `/health` |
| Privacy scanner | Mandatory for every external provider (`BURSYAR_PRESIDIO_PYTHON`); `/health` does **not** report it. Production has no provider running, so the gate is not yet exercised |
| CORS | No permissive CORS: `BURSYAR_ORIGIN` is `https://bursyar.vercel.app` and the gateway rejects every other `Origin` |

## 5. Gaps that remain

1. **BY-01 — production is behind Vercel Authentication.** A student on
   `bursyar.vercel.app` gets Vercel's `401` JSON, not the app. This is an
   owner setting in Vercel. The runbook's row describes this as a `302` to
   `vercel.com/sso-api`; today's answer is a `401` `Protected deployment`
   body with `auto_vercel_auth_redirect: true`, which is the same setting —
   a browser may still be redirected. It also blocks the release smoke from
   reading the frontend. Never record a bypass-token run as a
   student-facing green.
2. **No isolated preview backend can be used end to end** until the review
   backend's `BURSYAR_ORIGIN` names the host being tested, or a preview
   account is enrolled; and every Vercel host must be reachable, so the same
   Vercel Authentication setting applies.
3. **The scanner is not provisioned**, so every external AI reading fails
   closed at `503`; Meta is disabled and Bedrock has no reviewed entry.
4. **Firebase authorized domains** must include whichever hostname is used for
   Google sign-in.
5. **The 13 research rows** must stay inside their recheck window (verified on
   the last CI run, not re-checked here).

## 6. Release topology, for owner approval

One release is one commit SHA on both sides, promoted in this order:

1. Run the gates on the candidate commit: `npm ci`, `npm test`,
   `npm run test:evaluation`, `npm run build`, `npm run release:check`.
   A green build is not acceptance.
2. Deploy the backend from that same commit (Render, explicit deploy — the
   service has automatic deploys off), then read
   `GET https://bursyar-api.onrender.com/health` and record
   `capabilities.build.commit`.
3. Deploy the frontend from that commit (Vercel, explicit production
   deployment), then record its Git SHA and deployment ID from the Vercel
   dashboard. A `vercel.json` change — including this routing change — takes
   effect only on that deployment.
4. Only then record the pair in `RELEASE.md` and re-run
   `node scripts/release-smoke.mjs https://bursyar.vercel.app`. With BY-01 on,
   the smoke reports the protection line; that is expected, not a pass.

The routing change on this branch needs no backend dependency: the review
backend is already deployed and the production backend is unchanged.

## 7. Rollback procedure

Rolling back is a promotion, not an undo. Nothing here needs a data migration
reversed: the storage scripts are additive and the routing change touches only
`vercel.json`.

Frontend:

1. Vercel dashboard → project `bursyar` → Deployments → promote the previous
   production deployment. The last recorded one is
   `dpl_7DaAvqwXK5JaMyhvjnE7gm1FH9b8` (`RELEASE.md` *Rollback*); confirm it
   is the intended pair before promoting.
2. Promoting it also restores the previous `vercel.json` routing, because the
   rewrites are part of the deployment.
3. Never unpublish the hostname; never turn off Vercel Authentication or
   weaken a header to get a green smoke.

Backend:

1. Render dashboard → service `bursyar-api` → deploy the previous commit
   (`7dbd75f6889ea09e96c129831bec40c463b6e64e` in the manifest; use the SHA
   the last accepted release recorded).
2. Confirm `GET https://bursyar-api.onrender.com/health` reports it. Documents,
   profiles, plans and verification records are unaffected — the existing
   schema holds both directions.

After either rollback: re-read both `/health` endpoints, re-check the
frontend only if protection allows it, and record what was observed. A
successful deploy or a healthy `/health` is not an acceptance test.
