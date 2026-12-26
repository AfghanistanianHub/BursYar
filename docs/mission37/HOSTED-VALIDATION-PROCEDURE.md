# Mission 37 — Hosted Proxy-Topology Validation Procedure

Status: **prepared, not executed.** Date: 2026-12-24.
This procedure needs owner authorization and an operator action on the isolated
review service. No hosted request was sent and no hosted configuration was
changed as part of Mission 37. The hosted topology remains unmeasured.

It uses the review-only diagnostic route and
`scripts/mission37-proxy-measure.mjs` (`npm run proxy:measure`). The script
sends a small, fixed number of read-only GET requests with synthetic RFC 5737
addresses and prints only classifications, counts and equality results. It
never prints an IP address, diagnostic token, cookie, bypass secret or bucket
value.

## 1. Safety rules

- Use only the isolated review service (`https://bursyar-release-review.onrender.com`,
  whose `RENDER_EXTERNAL_URL` must equal that exact origin for the diagnostic
  to exist). Never set the diagnostic token on the production service.
- Keep Vercel Deployment Protection/SSO enabled. Do not weaken access to the
  protected preview. An owner session cookie or an owner-approved
  `x-vercel-protection-bypass` value is supplied only through an environment
  variable, and the script sends it **only** to the rewritten preview path.
  The direct Render origin never receives the preview cookie or bypass header.
- Both origins must use `https`. The script accepts plain `http` only for
  loopback local tests and refuses cleartext secrets to any other host.
- Do not use real student accounts, student addresses, staff addresses or
  production logs. Use only the synthetic documentation addresses built into
  the script.
- Do not perform hosted load testing. The script makes at most four GET
  requests per run (two per path); each consumes one unit of the global
  anonymous bucket (default 600/minute).
- Never paste the token, cookie or bypass value into chat, a commit, an issue,
  a command line or this repository. Pass secrets only through environment
  variables.
- This procedure does not change production mode. Production remains `off`
  until a separate owner decision after the evidence is reviewed.

## 2. Preconditions (operator, with owner approval)

1. Owner approves: the target review origin, the measurement window, the
   operator network label, and who runs the commands.
2. The isolated review service is running a commit that includes Mission 37.
   Deploying that commit to the review service, and restarting it after env
   changes, are operator actions outside this pull request.
3. Confirm the review service has `RENDER_EXTERNAL_URL=https://bursyar-release-review.onrender.com`
   and review storage scope (`BURSYAR_STORAGE_SCOPE=review`). Confirm it is not
   the production backend.
4. Confirm the effective client-address mode is `off` for the first
   (discovery) run. Read the startup log for `Client address mode: off.` and
   confirm there is no `Invalid request limits ignored...` line.
5. Generate a fresh diagnostic token of 32–512 printable ASCII characters
   (for example with a local password manager or `openssl rand -hex 32`),
   stored in the review service's environment as
   `BURSYAR_PROXY_DIAGNOSTIC_TOKEN` only. Do not reuse a production secret.
6. Restart the review service and confirm the startup log contains
   `Proxy diagnostic enabled on the isolated review service.` and does **not**
   contain the token value.
7. If a protected preview origin is tested, obtain an owner session cookie or
   an owner-approved protection-bypass value for the preview host. Keep the
   bypass header out of all logs and output.

## 3. Discovery run (mode `off`)

In the operator's local shell (never in CI, never committed). `--cookie-env`
and `--bypass-env` apply only to `--rewritten`; the direct path receives only
the diagnostic token (and, for the spoof probe, the synthetic headers):

```sh
export BURSYAR_PROXY_DIAGNOSTIC_TOKEN='<the review-only token>'
# Optional, only if the rewritten preview path needs protection credentials:
export BURSYAR_MEASURE_COOKIE='<owner session cookie header>'
# export BURSYAR_MEASURE_BYPASS='<owner-approved bypass value>'

npm run proxy:measure -- \
  --direct=https://bursyar-release-review.onrender.com \
  --rewritten=https://<approved-preview-origin> \
  --cookie-env=BURSYAR_MEASURE_COOKIE \
  --bypass-env=BURSYAR_MEASURE_BYPASS \
  --label=<neutral network label, e.g. operator-network-a> \
  --out=/tmp/mission37-discovery-<date>.json
```

If the review service has no protected preview origin, omit `--rewritten` and
the cookie/bypass options (the script refuses those credential options when
`--rewritten` is absent). Keep `--label` neutral (at most 64 printable
characters; no person, student or private address). Each path receives two
requests:

| Probe | Header added |
| --- | --- |
| `clean` | Only the diagnostic token (and optional cookie/bypass). No spoof headers. |
| `spoof` | Same, plus synthetic headers: `x-forwarded-for: 203.0.113.250`, `true-client-ip: 203.0.113.251`, `x-real-ip: 203.0.113.252`, `x-vercel-forwarded-for: 203.0.113.253`, `forwarded: for=203.0.113.254`. |

Exit codes: `0` means every probe returned 200 and all checks in
`checks.passed` passed; `1` means a probe failed or a check failed; `2` means a
usage or environment error (including a cleartext non-loopback origin, a
missing token, or preview credential options without `--rewritten`). A 3xx
from the protected preview is reported as `redirected_or_protected` (do not
follow redirects; the script uses `redirect: 'manual'`). A 404 means the
diagnostic is not enabled on that origin or the token is wrong. A 429 means the
anonymous budget was exhausted; wait for the bucket to refill.

The `checks` object reports `allProbesOk`, `spoofChecksOk`,
`resolvedClientsOk`, `crossPathOk` and `passed`. `passed` is true only when:

- every clean and spoof probe returned 200, and clean and spoof report the same
  mode;
- `spoofKeepsCleanRightmost` is true and `resolvedBucketStable` is not false;
- for mode `off`, both clean and spoof report `client.resolved: false`; for any
  non-`off` mode, both report `client.resolved: true` with
  `resolvedBucketStable: true`;
- when both paths are probed and any path uses a non-`off` mode,
  `crossPath.resolvedBucketSameBetweenPaths` is true.

A non-`off` mode that resolves no client, or resolves different buckets for
clean and spoof probes, fails with exit 1. It cannot produce a false pass from
an empty or ignored chain.

### What the redacted output contains

For each path (`direct`, `rewritten`):

- `probes.clean` / `probes.spoof`: HTTP status, effective `mode`, `peer`
  (`present`, `family`, `scope`, `trustedProxy`), `client` (`resolved` plus
  `family`, `scope` when resolved), and `forwardedFor` (`present`,
  `malformed`, `truncated`, `entries` with `valid`, `family`, `scope`,
  `trustedProxy`).
- `comparisons`:
  - `spoofKeepsCleanRightmost` — the spoof probe leaves the clean chain's
    rightmost entries equal in order (new spoof entries only appear on the
    left);
  - `spoofAddedLeftEntries` — how many extra entries the spoof probe added;
  - `resolvedBucketStable` — when either probe resolved a client, whether the
    resolved address bucket is equal for clean and spoof probes (false means a
    spoof header changed the trusted client);
  - `resolvedEntryIndexFromLeft` — position of the resolved client entry in
    the clean chain, as an index, when resolved.

`crossPath` (when both paths returned 200): entry counts for both chains,
`commonRightmostEntries` (shared suffix length), and, when both resolved, a
boolean `resolvedBucketSameBetweenPaths`.

Raw bucket values are compared in memory and are never written. Raw client or
peer IP addresses, header values, cookies, bypass secrets and the token are
never written. The `host` field is the origin domain name, or `loopback` /
`ip-literal` when the origin is an IP address, so an IP-literal host is never
printed. Labels must be neutral and must not identify a person or a private
address.

## 4. Interpreting the discovery output

Record the redacted JSON and the deployment commit. Use these observations:

| Observation | Meaning | Consequence |
| --- | --- | --- |
| `peer.scope` is `private` on the direct path | The TCP peer is a Render-internal proxy, not the student. | `socket` is not a valid mode on Render (the code refuses it there). |
| Clean `forwardedFor.entries` ends with private entries and contains the caller on the left | A proxy appends internal hops on the right. | These rightmost hops must be skipped by identity (`proxied` CIDRs). `ingress` ignores `X-Forwarded-For` completely and requires the explicit `x-bursyar-client-ip` header plus the shared secret. |
| Spoof probe adds entries on the left and `spoofKeepsCleanRightmost` is true | Spoof headers appear left of the real chain suffix. | A right-to-left trusted walk ignores them. In `ingress`, any `X-Forwarded-For` value is ignored; only the explicit client header after secret authentication is used. `off` must remain the safe default until verified. |
| `spoofKeepsCleanRightmost` is false or `resolvedBucketStable` is false | A spoof header changed the rightmost chain or the resolved client. | Do not enable the tested mode. Investigate the proxy overwrite behaviour first. |
| `forwardedFor.truncated` is true | More than 32 chain entries were present (or a very large chain was sent by a proxy). | Treat as suspicious; do not rely on the chain without another measurement. |
| Direct and rewritten `commonRightmostEntries` differ, or their entry counts differ | Direct-to-Render and rewritten requests have different chain shapes. | A static hop count is unsafe. Use a rule based on trusted CIDRs or authenticated ingress. |
| `crossPath.resolvedBucketSameBetweenPaths` is false in a candidate-mode run | The candidate policy resolves the same operator client differently across paths. | The policy is not ready; keep `off` and adjust the ingress/CIDRs. |
| Rewritten probe gets a redirect or 403 | Protection is still on and credentials were absent or wrong. | Keep protection on; obtain owner-approved credentials via env; do not disable SSO. |

Remember that the diagnostic runs in the current mode. In mode `off` the
`client.resolved` field is expected to be `false`; the clean chain, peer
classification and spoof comparison still reveal the topology. Do not treat
`passed: true` in mode `off` as proof that a per-address source is configured:
it only means the probes returned 200, clean and spoof both stayed unresolved,
and spoofing did not disturb the rightmost chain.

## 5. Optional candidate-mode validation (review only)

Only after the discovery run and owner approval:

1. Set a candidate source on the **isolated review service only**, for example
   `BURSYAR_CLIENT_ADDRESS_MODE=proxied` with candidate CIDRs derived from the
   discovery output, or prepare an authenticated ingress for `ingress`.
   - Do not use `socket` on Render.
   - For `ingress`, the ingress must send `x-bursyar-ingress-secret` and
     overwrite `x-bursyar-client-ip` on every request, including health checks;
     every request without the valid secret receives `403 ingress_required` and
     `X-Forwarded-For` is never a fallback. A preview rewrite that does not send
     the secret cannot validate `ingress` until the ingress is configured. That
     ingress setup is a separate infrastructure decision.
2. Restart the review service; read the startup log. The mode must match the
   candidate; no `Invalid request limits...` line may name the setting. If
   invalid, the code falls back to `off`.
3. Run the same measurement again, into a new redacted file. In candidate mode,
   both clean and spoof probes must report `client.resolved: true`; the spoof
   check must show the same resolved bucket (`resolvedBucketStable: true`); if
   both paths are probed and either uses a non-`off` mode,
   `crossPath.resolvedBucketSameBetweenPaths` must be `true`. The script enforces
   these rules and exits 1 otherwise.
   - For `ingress`, the probe script does not itself hold or send the ingress
     secret. Validate through a path where the configured authenticated ingress
     adds the secret and overwrites the client header. If the direct Render
     origin does not receive the ingress headers, its probe will stay
     unresolved and the run will fail; that correctly shows the direct path is
     not covered by the ingress. Keep `off` until the direct path is blocked or
     covered.
4. Repeat from a second neutral, owner-approved client network (for example a
   different operator connection or approved mobile hotspot). This checks that
   the result is not specific to one edge path. Do not use a student's network
   or real user address. Record both redacted files.
5. If any check fails, stop and keep `off`. Adjust only with a documented
   reason, then repeat. Do not weaken a check to make a run pass.

## 6. Cleanup after measurement

1. Remove `BURSYAR_PROXY_DIAGNOSTIC_TOKEN` from the review service, and remove
   any candidate `BURSYAR_CLIENT_ADDRESS_MODE` / CIDR / ingress variables from
   the review service unless the owner separately approves keeping them.
2. Restart the review service and confirm the startup log shows
   `Client address mode: off.` and does **not** show `Proxy diagnostic enabled
   on the isolated review service.`
3. Unset local shell variables (`unset BURSYAR_PROXY_DIAGNOSTIC_TOKEN
   BURSYAR_MEASURE_COOKIE BURSYAR_MEASURE_BYPASS`).
4. Store only the redacted JSON files and a short note (date, review commit,
   neutral network label, owner approval reference) in the private review
   record. Never store the raw token, cookie, bypass value or any access log
   containing addresses.
5. Record the outcome and the selected mode (or the decision to stay `off`) in
   the release review. Production changes, if any, require a separate approved
   change with its own verification and rollback.

## 7. Decision boundary

The measurement informs, but does not itself make, the infrastructure choice:

- `proxied` requires an exclusive, complete list of trusted proxy/egress CIDRs
  covering every path (including direct Render access if reachable). Vercel
  currently publishes no egress ranges for this plan.
- `ingress` requires an authenticated ingress that sends the shared secret and
  overwrites `x-bursyar-client-ip` on every path, including health checks;
  direct requests without the secret receive `403 ingress_required` in code.
- `off` remains the correct choice if neither can be guaranteed.

Nothing in this procedure authorizes enabling per-address limits in
production. Production stays `BURSYAR_CLIENT_ADDRESS_MODE=off` until the
topology has been verified and the owner approves a mode.
