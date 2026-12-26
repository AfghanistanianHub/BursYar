# Mission 37 — Security Remediation

Date: 2026-12-24. Baseline: `4bfdd761c0202d7e303b0feface4032357cce73b`.
Scope: trusted client-address resolution for per-address rate limiting
(M35-DEF-01), plus a review-only measurement route. No hosted configuration is
changed by this pull request.

## 1. What changed

| File | Change |
| --- | --- |
| `engine/request-limits.js` | Retires `BURSYAR_TRUSTED_PROXY_HOPS`. Adds explicit `BURSYAR_CLIENT_ADDRESS_MODE` (`off`, `socket`, `proxied`, `ingress`), CIDR and ingress-secret validation, canonical address normalisation, and a fail-closed `clientAddress(req, policy)` resolver. `createRequestLimits` returns `clientAddress` and `invalid`. |
| `engine/proxy-diagnostic.js` (new) | Review-only, token-gated topology description with keyed HMAC buckets and no raw addresses. |
| `engine/http.js` | Uses `clientAddress(req, limits.clientAddress)`. Adds the optional `proxyDiagnostic` route; production never constructs it. |
| `engine/server.js` | Constructs the diagnostic only when `RENDER_EXTERNAL_URL` equals the isolated review URL. Logs the address mode and diagnostic presence without the token. |
| `scripts/mission37-proxy-measure.mjs` (new) | Read-only measurement client with redacted output; `npm run proxy:measure`. |
| `verification/mission37-local-probe.mjs` (new) | Local synthetic evidence probe (no network). |
| `tests/mission37-proxy-trust.test.js` (new) | 13 tests for configuration, modes, normalisation, HTTP limits, diagnostic redaction and real-server gating. |
| `tests/mission37-baseline-repro.test.js` (new) | 3 baseline-compatible regression tests. |
| `tests/mission34-limits.test.js` | Replaces the two hop-count tests; HTTP address test uses `proxied` with a loopback CIDR. |
| `.env.example`, `docs/mission34/*` | Retires the hop setting and points to Mission 37. |

`vercel.json` and `render.yaml` were audited and intentionally left unchanged.
No billing, plan, domain, environment or secret on a live service was touched.

## 2. Configuration

| Variable | Values / bounds | Default | Behaviour |
| --- | --- | --- | --- |
| `BURSYAR_CLIENT_ADDRESS_MODE` | `off`, `socket`, `proxied`, `ingress` (exact lowercase) | `off` | Selects the trust source. Any other value is invalid and leaves mode `off`. |
| `BURSYAR_TRUSTED_PROXY_CIDRS` | 1–64 comma-separated IPs/CIDRs; IPv4 prefix ≥ /8, IPv6 prefix ≥ /16; no IPv4-mapped IPv6 | unset | Required by `proxied`. Bare IP means /32 or /128. Duplicates are removed. Any malformed, empty or over-broad entry invalidates the whole setting. |
| `BURSYAR_INGRESS_SECRET` | 32–512 printable ASCII characters (`\x21`–`\x7e`) | unset | Required by `ingress`. Only a SHA-256 digest is kept in memory. |
| `BURSYAR_TRUSTED_PROXY_HOPS` | retired | unset | Ignored. An empty value or `0` is tolerated silently; any other value is listed in `invalid` and never enables trust. |
| `BURSYAR_PROXY_DIAGNOSTIC_TOKEN` | 32–512 printable ASCII characters | unset | Used only when the isolated review condition is true. Never logged. |

Other limits (`BURSYAR_LIMIT_*`, `BURSYAR_ROUTE_CONCURRENCY`) are unchanged.
Their reviewed bounds, defaults and fail-safe handling of invalid values are
unchanged.

An invalid value never disables a rate limit; it only keeps per-address trust
off and adds the setting name to `limits.invalid`. `engine/server.js` logs the
invalid names and the effective mode at startup.

## 3. Resolution rules

Address text is parsed with the project's existing `ipaddr.js` dependency. A
valid address must be a single IPv4 or IPv6 value, without whitespace, zone
index, port, brackets or comma. Unspecified (`0.0.0.0`, `::`), multicast and
broadcast values are refused. `ipaddr.process` maps IPv4-mapped IPv6 aliases
(for example `::ffff:198.51.100.7`) to IPv4, and IPv6 is written in canonical
lowercase, so one real address has one bucket key.

### `off` (default)

Always returns `null`. Forwarding headers and provider-named headers are never
read. The per-address bucket is off. Global anonymous, per-account, concurrency
and body/connection limits still apply.

### `socket`

Returns the canonicalised TCP peer `req.socket.remoteAddress`. No HTTP header
influences it. If Render variables are present (`RENDER=true`,
`RENDER_EXTERNAL_URL` or `RENDER_SERVICE_ID`), the configuration is treated as
invalid and falls back to `off`, because on Render the TCP peer is a shared
proxy and would collapse all students into one bucket.

### `proxied`

1. Parse the TCP peer. It must match one of `BURSYAR_TRUSTED_PROXY_CIDRS`;
   otherwise return `null` (no header read, no fallback to the peer).
2. Read `X-Forwarded-For` as a string. Missing, empty or non-string → `null`.
3. Walk comma-separated entries from right to left:
   - parse the entry; an invalid entry anywhere in the walked suffix → `null`
     (never skipped);
   - if the entry is not in a trusted CIDR, return its canonical form as the
     client;
   - if it is trusted, increment the skip count; more than 16 consecutive
     trusted entries → `null`;
   - if no untrusted entry exists (all trusted) → `null`.
4. Entries left of the resolved client are never parsed or used, so forged or
   malformed prefixes cannot change or break the result.

Parsing work is bounded by the HTTP header limit and the 16-hop cap. Memory
use is constant per request.

### `ingress`

1. Require `x-bursyar-ingress-secret` to be a string of at most 512 characters
   whose SHA-256 digest equals the configured digest with `timingSafeEqual`.
   Otherwise return `null`. At the HTTP handler, ingress mode refuses every
   request without the valid secret with `403 ingress_required`, including
   direct requests and `/health` (D-14).
2. Require the explicit `x-bursyar-client-ip` header. It must be a valid single
   address; an invalid or missing explicit header returns `null` and is never
   replaced by another header (D-17). `X-Forwarded-For` is not read in ingress
   mode.

The shared secret is the trust anchor, not the TCP peer. The ingress must
overwrite `x-bursyar-client-ip` with the real client address on every request.
The HTTP handler refuses requests without the secret, so direct access cannot
bypass the ingress header once ingress mode is configured. This is why
enabling `ingress` requires a verified ingress configuration and a health check
that carries the secret.

IPv6 bucket keys use the /64 network (`clientBucketKey`), while IPv4 keeps the
exact address and diagnostics keep the exact canonical address (D-18). A valid
credential never peeks at or consumes the address-failure bucket, so students
behind one shared address are not locked out by other failures there (D-19).

A legacy numeric hop count or any missing/malformed policy object returns
`null`.

## 4. Options compared (decision boundary)

The mission requires comparing authenticated ingress, provider-supported
trusted headers and edge rate limiting. A static hop count is included as the
rejected baseline.

| Option | Security properties | Prerequisites / cost | Evidence status | Assessment |
| --- | --- | --- | --- | --- |
| Static hop count (baseline) | Cannot distinguish client from proxy by position. Either accepts forged entries or collapses students. | None. | Defect reproduced; see [DEFECT-REPRODUCTION.md](DEFECT-REPRODUCTION.md). | **Retired.** Never enable. |
| `socket` peer | Strongest direct-connection identity; no header trust. | Only when no proxy is in front, or with proxy protocol support (not implemented). Refused on Render. | Unit and HTTP tests pass. | Safe fallback for direct self-hosted deployment; not usable behind Render as configured. |
| `proxied` CIDR walk | Skips only explicitly trusted addresses and stops at the first untrusted entry; ignores forged prefixes; works across mixed chain lengths. | Requires the complete, exclusive list of proxy/egress CIDRs for every path to the backend. Vercel currently publishes no egress ranges for this plan; Render internal ranges are not a published contract; a direct Render path needs its peer ranges trusted too. Must include every edge in the chain (e.g. Cloudflare only if actually in use). | Tests pass with synthetic trusted ranges; hosted ranges **not measured**. | Viable after measurement if all ingress paths can be enumerated and no arbitrary caller connects from a trusted range. Do not guess CIDRs. |
| `ingress` shared secret | Independent of proxy chain shape. Every HTTP request without the valid secret is refused with 403 (origin isolation in code). The explicit `x-bursyar-client-ip` header is required for address limits; XFF is never a fallback. | An ingress that authenticates to the backend, sets `x-bursyar-ingress-secret` and overwrites `x-bursyar-client-ip` on every path (including health checks). Vercel `routes` transforms can set request headers from environment variables (candidate mechanism); Render health checks and any direct path must also carry the secret. Requires secret creation, rotation and review. | Unit, HTTP and diagnostic tests pass; no hosted ingress configured. | Strongest option that does not depend on measuring dynamic egress ranges, and it refuses direct callers in code; still requires an infrastructure/secret decision and ingress header configuration. |
| Provider-supported trusted headers (`True-Client-IP`, `X-Real-IP`, `X-Vercel-Forwarded-For`, `CF-Connecting-IP`) | Only safe if the provider overwrites the header on every path and strips caller values. | Provider-specific and path-specific. Vercel overwrites XFF/X-Real-IP on rewrites; Render overwrites True-Client-IP and strips X-Real-IP; Cloudflare is not in path so `CF-Connecting-IP` is forged input. A header that is merely appended or passed through is spoofable. | Not implemented as a separate mode because there is no single header verified across both direct Render and Vercel-rewritten paths. | Not sufficient alone. `proxied` or `ingress` is the reviewed mechanism. |
| Edge rate limiting (e.g. Vercel WAF) | Coarse network-level throttling before the app; can reduce load. Vercel WAF is available on all plans with a Hobby allowance. | Plan/rule limits, configuration and alerting; rules cannot see Firebase accounts and do not replace per-account or app-level limits. | Not configured or tested; no plan verification. | Possible defence-in-depth later. Not a substitute for a trustworthy client address and out of scope for this code change. |
| Direct Render access | If the backend is reachable directly, a Vercel-only header trust assumption is bypassable. | Hosted routing/network control not changed here. | Unknown. | Must be resolved as part of the ingress decision. |

### Decision boundary

The code supports all reviewed modes, but **the choice of mode and trust
material requires an infrastructure decision by the owner after hosted
measurement**. This pull request stops at that boundary:

- production and the review service keep the default `off`; no variable was
  set on Render or Vercel;
- recommended sequence:
  1. run the redacted measurement in
     [HOSTED-VALIDATION-PROCEDURE.md](HOSTED-VALIDATION-PROCEDURE.md) on the
     isolated review service with owner approval;
  2. if every path to Render can be described by a stable, exclusive CIDR list
     (including direct Render access if it remains reachable), consider
     `proxied`;
  3. otherwise, or if Vercel egress cannot be enumerated, use `ingress` with a
     shared secret delivered by an authenticated ingress that overwrites the
     client header on every path, and block direct backend access;
  4. keep `off` if neither can be guaranteed; do not weaken the check;
  5. optionally add edge rate limiting as defence-in-depth, not as a
     replacement.
- Before enabling anything, re-run the full verification suite and record a
  fresh approval and rollback plan.

## 5. Review-only diagnostic and measurement

`createProxyDiagnostic` returns `null` unless `isolatedReview` is true.
`engine/server.js` sets `isolatedReview` only when `RENDER_EXTERNAL_URL`
equals `https://bursyar-release-review.onrender.com`. A token is required
(32–512 printable characters); only its digest and HMAC bucket key are kept.

`GET /api/proxy-diagnostic` with `x-bursyar-diagnostic-token`:

- consumes one unit from the global anonymous bucket (429 if exhausted);
- returns 404 for a non-GET method or wrong/missing token;
- when disabled (production, or no valid token), the route falls through to
  the normal 404 path;
- returns `mode`, `peer` (`present`, `family`, `scope`, `trustedProxy`,
  `bucket`), `client` (`resolved` and the same fields when resolved),
  `forwardedFor` (`present`, `malformed`, `truncated`, `entries` up to 32 with
  `valid`, `family`, `scope`, `trustedProxy`, `bucket`).

A bucket is the first 12 hex characters of HMAC-SHA256 keyed from the
diagnostic token over `kind:canonical-address`. Equal buckets mean equal
addresses; raw addresses, headers, cookies and the token never leave the
process. The measurement script compares buckets in memory and prints only
booleans, counts and a redacted origin label (`loopback` or `ip-literal` instead
of an IP-literal host). It requires https origins (plain http only for loopback
tests), sends preview cookie/bypass credentials only to the rewritten path,
never to the direct Render origin, and refuses preview credential options
without a rewritten path. Its pass rules require a resolved, spoof-stable
bucket for every probed path in any non-`off` mode and the same resolved bucket
across both paths when both are probed; mode `off` must resolve no client.

## 6. Preserved contracts

- Per-account limits: `user`, `write`, `assess`, `heavy`, `userInFlight`
  unchanged; proven by tests for default, proxied, ingress and invalid config.
- Global signed-out bucket and fail-closed auth unchanged; 401/403 responses
  are not opened by any address mode.
- Bounded resources: auth concurrency, route slots, queue, body bytes,
  connections and rate buckets are unchanged. The new parser adds constant
  per-request work bounded by header size and the 16-trusted-hop cap; CIDR
  list size is capped at 64.
- EN/FA/PS interface, eligibility semantics, catalog and authorization
  contracts are untouched.

## 7. Operational requirements before enabling a mode

1. Complete the hosted measurement with owner approval; do not guess CIDRs or
   proxy counts.
2. Choose the mode at the decision boundary above and document the evidence.
3. Set the variable on the isolated review service first, verify the startup
   log (`Client address mode: <mode>.`), and confirm no `Invalid request
   limits...` line names the chosen setting.
4. If the mode is `ingress`, keep the secret in the service's environment or
   secret store, deliver it from the authenticated ingress on every path
   (including `/health`), set the explicit `x-bursyar-client-ip` header, and
   confirm direct requests without the secret receive `403 ingress_required`.
5. Rotate secrets/tokens on exposure; remove the diagnostic token after
   measurement and confirm the startup log no longer says `Proxy diagnostic
   enabled on the isolated review service.`
6. Remember that limiter state is per process. Before scaling to more than one
   instance, replace the in-memory buckets or pin traffic to one instance.
7. Do not enable per-address limits in production until the deployment
   topology has been verified.

## 8. Rollback

- On the branch: `git revert` the Mission 37 commit(s). No data schema, store,
  API contract or live configuration changed.
- Because no Render/Vercel environment variable is changed by this PR,
  production remains at the previous effective client-address mode (`off`) and
  no hosted rollback is needed. If a mode is enabled later after separate
  approval, rollback is: set `BURSYAR_CLIENT_ADDRESS_MODE=off` (and remove the
  related secret/CIDRs/token), restart the service, and confirm the startup log
  shows `Client address mode: off.` Per-account and global limits stay active
  in both states.
