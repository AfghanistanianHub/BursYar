# Mission 37 — Proxy and Rate-Limit Threat Model

Status: review draft for the Mission 37 draft pull request. Date: 2026-12-24.
Baseline: `4bfdd761c0202d7e303b0feface4032357cce73b` (`work/mission34-public-beta-readiness`).
Branch: `security/mission37-trusted-proxy-hardening`.

This document covers M35-DEF-01, the trusted-proxy and per-address rate-limit
defect. It does not claim that a hosted exploit occurred. The hosted proxy
topology has not been measured yet.

## 1. What the baseline trusts

The API is a Node process on Render. `vercel.json` rewrites `/api/*` and
`/health` to the Render service. Firebase Authentication verifies ID tokens.
`engine/request-limits.js` keeps bounded in-process token buckets:

- per-account limits (`user`, `write`, `assess`, `heavy`, `userInFlight`);
- one global signed-out bucket (`anonymous`);
- a per-address failure bucket (`addressFailuresPerMinute`, default 60/min);
- bounded auth and route slots, queues, body memory and connections.

On the baseline, `clientAddress(req, hops)` used one static index into the
filtered `X-Forwarded-For` chain:

```js
const chain=String(req.headers['x-forwarded-for']??'').split(',').map(part=>part.trim()).filter(Boolean);
const value=chain[chain.length-hops];
```

The hop count came from `BURSYAR_TRUSTED_PROXY_HOPS`, bounded from 0 to 5
(default 0). The result was only checked with a loose character regex, not
parsed as an IP address.

The address bucket is checked in `admitIdentity` before token verification for
every request that reaches a protected route. A failed token check that is not
an authorization refusal (status other than 403) consumes one unit. Once the
bucket is empty, every request that resolves to that address gets 429, even a
request with a valid token. Therefore a wrong key has two distinct effects:

| Effect | Mechanism | Impact |
| --- | --- | --- |
| Spoofing | A caller puts an invented entry where the fixed hop index looks. Each request uses a fresh key. | Per-address auth-failure limit is bypassed. Token checks stay bounded by `authConcurrency`, `queue`, `anonymous` and the global limits, but one caller can spend that shared capacity and keep trying tokens. |
| Collapse | The fixed hop index resolves to a proxy internal, egress or edge address shared by many callers. | Failed token checks from one abusive client fill a bucket shared by unrelated students. Their requests, including valid-token requests, get 429 before authentication until the bucket refills. Unauthenticated and authenticated students can be affected. |

Account authorization remains fail-closed in both cases. A wrong address key
does not grant access to private data by itself. Account-level, global and
concurrency limits remain in place.

## 2. Trust boundaries

| Boundary | Input | Who controls it | Trust in the baseline | Trust after Mission 37 |
| --- | --- | --- | --- | --- |
| Browser to Vercel | HTTP headers, bearer token | Caller | `X-Forwarded-For` and other forwarding headers are caller input | Still caller input. Only read when the deployment enables `ingress`, `proxied` or `socket`. |
| Vercel rewrite to Render | Rewritten request headers | Vercel edge, caller for headers it does not overwrite | Assumed to fit a static index | No assumption. `ingress` requires an authenticated secret and an ingress that overwrites the client header; `proxied` requires measured trusted CIDRs. |
| Direct caller to Render | HTTP headers, TCP peer | Caller, Render edge | Assumed to have the same chain shape as a Vercel request | `off` by default. `proxied` walks from the right through explicitly trusted CIDRs. `socket` is refused on Render because the TCP peer is Render's proxy. |
| Render to Node | `req.socket.remoteAddress` | Render infrastructure, not headers | Used only if an index pointed at the left of the chain | Always the transport peer. Not client-controlled. |
| Operator environment | `BURSYAR_CLIENT_ADDRESS_MODE`, CIDRs, ingress secret, limits | Deployment owner | One integer hop count | Explicit mode plus required trust material. Any invalid value leaves per-address trust `off` and keeps reviewed defaults. |
| Review diagnostic | `x-bursyar-diagnostic-token` and incoming headers | Operator token, caller headers | Did not exist | Only on the isolated review service, only with a token of at least 32 characters. Returns classifications and keyed buckets, never addresses or secrets. |
| Logs | Startup line, limit log line | Server | No account or address in limit logs | Same; the diagnostic token is never logged. |

## 3. Hosted topology facts and unknowns

The design is constrained by provider behaviour that has been observed or
documented, but the exact chain for this deployment is still unmeasured:

- **Vercel** overwrites `x-forwarded-for` and `x-real-ip` with the client
  address and forwards them on external rewrites. Vercel publishes no egress
  address ranges for the project's current plan; Static IPs are a paid feature.
  A Vercel `routes` transform can set a request header from an environment
  variable; that is an option for an authenticated ingress, not applied here.
- **Render** appends entries to `X-Forwarded-For`, overwrites
  `True-Client-IP` and strips `X-Real-IP` according to provider documentation
  and third-party probes. The number and ranges of Render-internal hops are
  not fixed by any published contract used here.
- **Cloudflare** is not in the request path. `CF-Connecting-IP` is therefore
  ordinary caller input.
- **Direct Render access** can exist unless the service rejects it outside the
  reviewed path. This mission did not change or test hosted network rules.
- **Topology is unmeasured.** Third-party probe shapes in the tests and
  evidence are synthetic examples of two risks, not measurements of this
  service.

## 4. Threats and controls

| ID | Threat | Required property | Control in this change | Residual risk / status |
| --- | --- | --- | --- | --- |
| T-01 | Caller forges a left `X-Forwarded-For` entry to get a fresh per-address bucket. | The resolver must never read entries left of the first untrusted entry. | `proxied` walks right to left and stops at the first untrusted address. Entries left of it are never parsed or used. `ingress` requires the explicit client header after a constant-time shared-secret check and never reads `X-Forwarded-For` (D-17). | Controlled when an approved mode is configured. Default mode `off` ignores all forwarding headers. |
| T-02 | Wrong index selects a shared proxy/edge entry, collapsing distinct students into one bucket. | Proxy and edge hops must be skipped by identity, not by a count. | `proxied` skips only entries matching configured trusted CIDRs and returns the first untrusted address. Chain length does not affect the result when trusted hops are correctly listed. | Depends on correct CIDRs from a measured topology. No CIDRs are set in production by this PR. |
| T-03 | Provider-named headers (`True-Client-IP`, `X-Real-IP`, `X-Vercel-Forwarded-For`, `CF-Connecting-IP`, `Forwarded`) are mistaken for trusted input. | No header is trusted by name alone. | Only `X-Forwarded-For` is used in `proxied`/`ingress`, behind a peer or secret check. `socket` ignores every header. Spoofed provider headers do not change resolution. | Provider behaviour must still be confirmed by measurement before enabling `proxied` or `ingress`. |
| T-04 | Direct request to Render bypasses Vercel's overwrite. | A path with a different chain shape must fail safe. | `off` is the default. `socket` is refused when Render variables are present. `proxied` requires the TCP peer to be in the trusted CIDR list and any direct caller outside that list gets no address. `ingress` refuses every HTTP request without the valid shared secret with 403, including `/health` (D-14). | Hosted direct-access reachability is an infrastructure decision outside this mission. |
| T-05 | Invalid or incomplete deployment settings silently enable a weak source or disable limits. | Invalid client-address configuration fails closed; other limits keep reviewed defaults. | Unknown mode, malformed/oversized CIDRs, prefixes below /8 (IPv4) or /16 (IPv6), IPv4-mapped IPv6 CIDRs, empty list entries, too many CIDRs, short or non-printable secrets, missing material, and any retired hop value other than empty or `0` all leave `mode: off` and name the setting in `invalid`. Limits themselves never turn off. | Operator must read startup logs or CI configuration checks. No hosted config is changed here. |
| T-06 | Malformed or hostile address text splits one caller into many buckets or exhausts parsing work. | One canonical key per real address network; bounded parsing; malformed chains fail closed. | `ipaddr.js` parses addresses. IPv4-mapped IPv6 aliases become IPv4; IPv6 is canonicalised and limit bucket keys use its /64 network (D-18). Ports, brackets, zones, commas, whitespace inside, unspecified, multicast and broadcast values are refused. At most 16 consecutive trusted entries are walked; malformed suffixes return null. A malformed entry left of the resolved client is ignored. Valid credentials never peek at the address-failure bucket; only failed checks consume it, so a shared address is not locked out (D-19). | X-Forwarded-For is still bounded by Node's header size limit. No new unbounded storage is added. |
| T-07 | The diagnostic leaks student IPs, operator secrets or cookies. | Measurement output is redacted and gated. | Diagnostic is constructed only when `RENDER_EXTERNAL_URL` is exactly the isolated review URL. Token must be 32–512 printable characters. Response contains family, scope, trusted-proxy flags and 12-hex HMAC buckets keyed from the token. No raw address, header, cookie or token is returned or logged. Wrong token or wrong method gets 404. The measurement script prints no raw IP, IP-literal host, bucket or secret; it sends preview cookie/bypass credentials only to the rewritten path, rejects cleartext non-loopback origins, and fails if a non-`off` mode resolves no client or resolves different buckets across paths. | Token must be kept in the review service's environment and removed after measurement. |
| T-08 | Limiter state is per process; a second instance multiplies allowances. | Document the boundary; do not claim distributed limiting. | Unchanged. Mission 34 contract still requires one process or a future shared store before scaling out. | Out of scope for Mission 37; operational precondition remains. |
| T-09 | An ingress shared secret is stolen or leaked. | Secret is checked in constant time, kept out of logs, and can be rotated. | Only a SHA-256 digest is retained in memory. Comparisons use `timingSafeEqual`. Config rejects secrets outside 32–512 printable ASCII characters. Secret header value is never echoed. | Secret rotation and review-service env handling remain operator duties. |

## 5. Security goals preserved

- Per-account limits, the global signed-out bucket, auth-concurrency and route
  slots, queue limits, body memory budget and connection limit are unchanged
  in default and valid modes. Tests verify per-account 429 isolation, global
  anonymous 429, and fail-closed 401/403 authorization.
- An invalid address policy never disables rate limiting. It only keeps the
  per-address bucket off.
- Default production behaviour is `BURSYAR_CLIENT_ADDRESS_MODE=off`: the
  resolver returns `null` for every request until the owner approves a
  measured source.
- No eligible-interface, EN/FA/PS copy, scholarship catalog or authorization
  semantics are changed.

## 6. Out of scope and non-claims

- No hosted measurement was run; the topology is unmeasured.
- No live Render, Vercel, Cloudflare or Firebase configuration was changed.
- No hosted load testing was run.
- No public deployment, public beta or `main` change was made.
- No claim is made that M35-DEF-01 was exploited in production. The synthetic
  tests prove that the old code cannot satisfy the trust requirement.
- Network-level DDoS, credential stuffing, account takeover, provider account
  compromise, and multi-instance rate-limit consistency are outside this
  mission.

## 7. Related documents

- [DEFECT-REPRODUCTION.md](DEFECT-REPRODUCTION.md) — baseline failures and
  static-hop evidence.
- [SECURITY-REMEDIATION.md](SECURITY-REMEDIATION.md) — modes, algorithms,
  options and the infrastructure decision boundary.
- [HOSTED-VALIDATION-PROCEDURE.md](HOSTED-VALIDATION-PROCEDURE.md) — redacted
  measurement procedure.
- [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md) — local and CI evidence.
