# Mission 37 — M35-DEF-01 Defect Reproduction

Date: 2026-12-24. Baseline: `4bfdd761c0202d7e303b0feface4032357cce73b`.
Environment: Node.js v24.22.1, npm 11.19.1, Linux sandbox; no network or hosted
service used. All addresses are synthetic RFC 5737 documentation ranges or
private proxy stand-ins.

## 1. Defect statement

The baseline `clientAddress(req, hops)` in `engine/request-limits.js` selects
`chain[chain.length - hops]` from a filtered `X-Forwarded-For` list. It assumes
one static proxy count fits every request path and trusts whatever entry sits
at that index.

A direct request to Render and a request rewritten through Vercel can have
different chain lengths and different entries to the left of the real client.
With one fixed count:

- too small a count (or a count matching a shared hop) selects a proxy internal
  or egress address, so distinct callers share one per-address bucket (collapse);
- too large a count reaches caller-supplied entries on the left, so an attacker
  picks a fresh bucket for each request (spoof);
- no single count returns the real client for both shapes at once.

The limitation matters because the per-address bucket gates protected requests
before token verification. Exhausting a shared bucket returns 429 to unrelated
students, including students with valid tokens.

The hosted topology is **not measured**. This document reproduces the
algorithmic defect with synthetic shapes; it does not assert that a particular
hosted chain exists or that an exploit occurred.

## 2. Executable regression test

File: `tests/mission37-baseline-repro.test.js`.

The test imports only `clientAddress` and `createRequestLimits` from the engine
under test and `createInferenceServer` for HTTP checks, so the same file runs
on the baseline and on the candidate. It has three tests:

1. **No static hop count identifies the real client in both chain shapes.**
   For `hops` 0–5, resolve two synthetic shapes:
   - direct-to-Render with forged prefix:
     `203.0.113.99, 198.51.100.10, 104.23.160.178, 10.25.100.135`;
   - Vercel rewrite with an extra egress hop:
     `198.51.100.10, 192.0.2.44, 104.23.160.178, 10.25.100.135`.
   Every result must be either the real client `198.51.100.10` or `null`.
2. **The retired hop setting cannot activate a spoofable or collapsing
   per-address bucket.** On the baseline, `BURSYAR_TRUSTED_PROXY_HOPS=3` is not
   reported as invalid and does not expose a fail-closed `clientAddress` policy.
3. **An explicit trusted-proxy policy resolves one client across mixed chain
   lengths and ignores forged prefixes.** Eleven failed auth attempts for one
   client behind a trusted chain, each with a different forged left prefix,
   must yield ten 401 responses and a 429 on the eleventh; a second client must
   still get 401 and not share the bucket. On the baseline the new policy
   settings are ignored and the eleventh response is 401.

### Baseline result

Command, run from an extraction of the baseline commit with the test file copied
in:

```sh
git archive 4bfdd761c0202d7e303b0feface4032357cce73b | tar -x -C /tmp/m37-baseline
cp tests/mission37-baseline-repro.test.js /tmp/m37-baseline/tests/
cd /tmp/m37-baseline && node --test tests/mission37-baseline-repro.test.js
```

Result: **exit 1, 3 tests, 0 passed, 3 failed.** Raw log:
`docs/mission37/evidence/raw/baseline-m37-repro.log`.

| Test | Baseline failure |
| --- | --- |
| 1 | `hops=1: a direct chain resolved "10.25.100.135" instead of 198.51.100.10 or null` |
| 2 | `the retired hop setting is reported`: baseline `invalid` does not include `BURSYAR_TRUSTED_PROXY_HOPS` and `limits.clientAddress` is absent |
| 3 | `the eleventh failure for the same real client is refused even with a new forged prefix`: `401 !== 429` because the explicit policy is ignored |

### Fixed result

Same test file, no test changes, run in the candidate tree:

```sh
node --test tests/mission37-baseline-repro.test.js
```

Result: **exit 0, 3 tests, 3 passed, 0 failed.** Raw log:
`docs/mission37/evidence/raw/fixed-m37-repro.log`.

## 3. Static hop-count table

Reproduced locally with `verification/mission37-local-probe.mjs` against the
baseline module. Output is saved in
`docs/mission37/evidence/raw/m37-local-probe.json`.

Shapes (real client is `198.51.100.10`; `203.0.113.250` is forged;
`10.25.100.135` stands in for Render's internal proxy; `192.0.2.44` stands in
for an extra edge/egress hop):

- **A — direct, forged prefix:** `203.0.113.250, 198.51.100.10, 10.25.100.135`
- **B — rewritten, short:** `198.51.100.10, 10.25.100.135`
- **C — rewritten, extra edge:** `198.51.100.10, 192.0.2.44, 10.25.100.135`

| `hops` | A: direct, forged prefix | B: rewritten, short | C: rewritten, extra edge | Problem |
| --- | --- | --- | --- | --- |
| 0 | `null` | `null` | `null` | Off; per-address bucket unused |
| 1 | `10.25.100.135` | `10.25.100.135` | `10.25.100.135` | Collapse: shared proxy internal for every caller |
| 2 | `198.51.100.10` | `198.51.100.10` | `192.0.2.44` | Works for A and B, collapses C onto the extra hop |
| 3 | `203.0.113.250` | `null` | `198.51.100.10` | Spoof: accepts the forged left entry in A |
| 4 | `null` | `null` | `null` | No entry at that index |
| 5 | `null` | `null` | `null` | No entry at that index |

No row returns the real client for all three shapes. Rows 2 and 3 each fail at
least one shape in a security-relevant way. A static count also cannot detect
whether the caller's entry is a valid address, canonicalise equivalents, or
tell a proxy hop from a client.

## 4. Candidate behaviour on the same inputs

With `BURSYAR_CLIENT_ADDRESS_MODE=proxied` and
`BURSYAR_TRUSTED_PROXY_CIDRS=10.25.0.0/16,192.0.2.0/24` (and a trusted loopback
peer in the local probe), the same shapes resolve to `198.51.100.10` in every
case. A forged prefix, a malformed left entry and a long forged prefix are
ignored. An untrusted peer, an all-trusted chain, a missing header, a trailing
empty entry, a malformed suffix, a port or bracket form, and more than 16
consecutive trusted entries all return `null`. IPv6 and IPv4-mapped IPv6 inputs
resolve to one canonical address. Full output is in
`docs/mission37/evidence/raw/m37-local-probe.json`.

## 5. Scope and limitations

- The tests use synthetic documentation addresses only. They reveal no student
  IP, token or cookie.
- Chain shapes are illustrative of the two failure modes, based on provider
  documentation and third-party observations. They are not measurements of the
  hosted service.
- The capacity script failure in the cloud sandbox (ECONNRESET under the
  100-student burst) also happens on the unmodified baseline; it is recorded in
  [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md), not attributed to this
  defect.
- Reproducing the defect does not require changing any live service.
