# Mission 41 — Security regression report

Scope: independent Mission 39 audit items D-13 to D-21 plus production
dependency review. Baseline: PR #195 `4bfdd761c0202d7e303b0feface4032357cce73b`;
integrated PR #197 (`ae8b848137dc3f437a53a722167bbd171b4e9adf`) and PR #198
(`cfc90982e7e46ff92872bc9a3eab9c52853b9591`). Implementation commit:
`3a4966da71f42b47b33b7ac79161ee64642c51ac`.

## 1. Proxy trust and ingress boundary (D-13, D-14, D-17, D-18, D-19)

| Boundary | Old behavior | New behavior | Regression evidence |
| --- | --- | --- | --- |
| Direct access in `ingress` mode (D-14) | Requests without the secret could still reach `/health` and, if `x-bursyar-client-ip` was absent, could reach address handling via XFF. | `engine/http.js` checks `ingressAuthorized` before routing. Missing/wrong secret returns `403 {error:'Ingress authentication required', code:'ingress_required'}` for every path, including `/health`. | `tests/mission37-proxy-trust.test.js` HTTP test asserts no-secret direct request 403, `/health` no-secret 403, wrong-secret 403, valid-secret request 200. Helper test in `tests/mission41-defect-closure.test.js`. |
| Client address source in `ingress` (D-17) | Explicit header won if present; otherwise leftmost `X-Forwarded-For` was used. | Explicit `x-bursyar-client-ip` is required. `X-Forwarded-For` is never read as a fallback. Invalid/missing explicit header resolves `null` and consumes no address budget. | Unit and HTTP tests use XFF-only requests with valid tokens; address failures stay at 401 (no 429 bucket) and direct no-secret gets 403. Probe JSON `fixed.ingress.xffOnlyRejected` is `null`. |
| IPv6 accounting (D-18) | Exact IPv6 address key, so one /64 had many buckets. | `clientBucketKey` uses canonical `/64` for IPv6 and exact address for IPv4; `clientAddress` keeps exact canonical address for diagnostics. | `M37` IPv6 test exhausts one address in a /64 and gets 429 for a different address in the same /64; a different /64 gets its own 401; `M41 D-18` table test and probe `fixed.bucket_keys`. |
| Shared address lockout (D-19) | `admitIdentity` peeked at the address-failure bucket before authentication, refusing valid students on a shared/NAT address. | No pre-auth peek. Failed authentication consumes the bucket; an exhausted bucket converts that failure to 429. Valid students behind an exhausted shared IPv4/IPv6 bucket are admitted. `403` policy errors do not consume it. | `M37` proxied and ingress tests admit `carol` after exhausting the address bucket; IPv6 /64 test admits a valid student after 10 failures; `M41` helper tests. |
| Per-address limiting (D-13) | Limiter existed but trusted address source was not proven for hosted topology. | **Dispositioned, disabled by default.** `BURSYAR_CLIENT_ADDRESS_MODE` remains `off`; no trusted CIDRs, no ingress secret configured; per-account and global limits remain active. Default still returns mode `off`. | `M41 D-13`, existing `tests/mission37-proxy-trust.test.js` default/off tests, `tests/mission34-limits.test.js`; `docs/mission37/evidence/raw/m37-local-probe.json`. |

Hosted ingress is **not configured** by this mission. `docs/mission37/`
(`SECURITY-REMEDIATION.md`, `PROXY-THREAT-MODEL.md`,
`HOSTED-VALIDATION-PROCEDURE.md`) and `.env.example` were updated so the
operational instructions match the stricter ingress contract: every path
including health checks must carry the secret, and the explicit client header
must be overwritten by the ingress. The diagnostic probe was regenerated with
the new expectations and metadata-only fields (`docs/mission37/evidence/raw/m37-local-probe.json`).

## 2. Environment-specific CSP (D-20)

- `vercel.json` production CSP `connect-src` now contains only
  `'self'`, `https://identitytoolkit.googleapis.com`,
  `https://securetoken.googleapis.com` and `https://www.googleapis.com`.
  `https://bursyar-api.onrender.com` was removed.
- API requests use the existing same-origin rewrite; no backend host is allowed
  across environments.
- `scripts/release-check.mjs` now requires `'self'` in `connect-src` and rejects
  any CSP that contains the backend host. `tests/release-check.test.js` adds a
  rejection case for a CSP naming that host; `tests/runbook-drift.test.js`
  checks the documented runbook wording. `docs/OWNER-UNBLOCK-PACKET.md`,
  `docs/RELEASE-TOPOLOGY-AND-ROLLBACK.md` and `docs/OCR-PIPELINE.md` were
  updated.
- `npm run build` passes. No hosted deployment or production header change was
  made; the draft PR only changes the repository configuration.

## 3. Dependency advisories (production vs development)

Audit date: 2026-12-26 (Node v24.22.1, npm 11.19.1).

| Command | Result | Detail |
| --- | --- | --- |
| `npm audit --omit=dev` | **Exit 0, 0 vulnerabilities** | No production dependency advisory. |
| `npm audit` (all) | **Exit 1, 12 advisories** | 11 moderate, 1 high, 0 critical. All are in the development-only `firebase-tools@15.40.0` transitive tree (`archiver`, `archiver-utils`, `exegesis`, `firebase-tools`, `gaxios`, `gcp-metadata`, `glob`, `google-gax`, `minimatch`, `rimraf`, `tar`, `zip-stream`). The high advisory is in `tar`; the others are moderate path/DoS issues in the CLI's archive/glob dependency chain. |

Disposition: production dependencies are clean. The advisories affect local
emulator/CLI tooling only; they are not loaded by the application or engine
runtime. `npm audit fix --force` would downgrade `firebase-tools` across
breaking versions and is not applied. Development-only advisories are accepted
for this release candidate and should be reviewed when `firebase-tools` has a
compatible update.

## 4. Controls not changed / not locally verified

- No live Render, Vercel, Cloudflare, Firebase or Supabase configuration was
  changed. No production secret, ingress, CIDR or deployment setting was
  changed.
- Firebase auth emulator, workspace auth suite and browser auth journeys need a
  Java runtime, which is absent in this sandbox. They are covered by the
  GitHub Actions `emulator`, `browser` and `verify` jobs on the final commit.
- The local browser suites use the installed Chromium headless shell with
  local font/library paths; no real mobile device, Safari WebKit job or real
  screen reader was exercised locally. GitHub CI runs the repository's WebKit
  scan job and browser/accessibility matrix.
- `npm run release:check` locally completed build-stamp, `/health` parity and
  the four-scenario smoke rehearsal, then stopped at the last pre-flight row
  because this local clone has no `origin/main` reference (the recorded
  `RELEASE.md` branch is `main`). It returned exit 1 for that environment-only
  reason; the workflow's `verify` job runs the full check on GitHub.
