# Mission 37 — Verification Results

Date: 2026-12-24. Baseline: `4bfdd761c0202d7e303b0feface4032357cce73b`
(`work/mission34-public-beta-readiness`).
Branch: `security/mission37-trusted-proxy-hardening`.
Environment for local checks: Node.js v24.22.1, npm 11.19.1, Linux cloud
sandbox. No live service was contacted.

## 1. Commit and CI record

- Baseline commit: `4bfdd761c0202d7e303b0feface4032357cce73b`
  (`work/mission34-public-beta-readiness`).
- Source commit: `177be2299eddc363be43de09ca48229a132fea1b` ("Harden trusted
  proxy resolution and rate-limit address trust (Mission 37)").
- Draft PR: #197, targeting `work/mission34-public-beta-readiness` from
  `security/mission37-trusted-proxy-hardening`.
- Final documentation head: the verification update commit that adds this CI
  record. Its own SHA and its GitHub Actions results are recorded in PR #197
  and the final report, because a commit cannot contain its own SHA.

### GitHub Actions ("BursYar web checks") for source commit `177be22`

Both runs completed with conclusion `success`:

| Event | Run number | Run ID | URL | Result |
| --- | --- | --- | --- | --- |
| `push` | 1311 | 51581429247 | https://github.com/AfghanistanianHub/BursYar/actions/runs/51581429247 | success (all 7 jobs) |
| `pull_request` | 1312 | 51581479778 | https://github.com/AfghanistanianHub/BursYar/actions/runs/51581479778 | success (all 7 jobs) |

| Job | Push run 51581429247 | PR run 51581479778 |
| --- | --- | --- |
| `verify` | success (job 159424158278) | success (job 159424327096) |
| `emulator` | success (job 159424157934) | success (job 159424327231) |
| `browser` | success (job 159424158071) | success (job 159424327460) |
| `trafilatura-integration` | success (job 159424157737) | success (job 159424326777) |
| `docling-integration` | success (job 159424158153) | success (job 159424327348) |
| `presidio-integration` | success (job 159424158225) | success (job 159424327081) |
| `macos-helper` | success (job 159424157547) | success (job 159424327183) |

The `verify` job ran the full unit suite, build pre-flight, evaluation, storage
and capacity rehearsals and release pre-flight on the runner; the emulator and
browser jobs ran the JavaScript/UI suites locally unavailable in the sandbox.

## 2. Local checks

| Check | Result | Notes / evidence |
| --- | --- | --- |
| `node --test --test-reporter=spec tests/mission37-proxy-measure.test.js tests/mission37-proxy-trust.test.js tests/mission37-baseline-repro.test.js tests/mission34-limits.test.js` | **Pass**, exit 0 | 33 tests, 33 passed, 0 failed. 5 measurement-script tests, 13 proxy-trust tests, 3 regression tests, 12 Mission 34 limit tests (2 changed). |
| `node --test tests/mission37-baseline-repro.test.js` on baseline extraction | **Fail as expected**, exit 1 | 3 tests, 0 passed, 3 failed. Log: `docs/mission37/evidence/raw/baseline-m37-repro.log`. |
| `node --test tests/mission37-baseline-repro.test.js` on candidate | **Pass**, exit 0 | 3 tests, 3 passed. Log: `docs/mission37/evidence/raw/fixed-m37-repro.log`. |
| `npm test` | **Pass**, exit 0 | 1,345 tests; 1,340 passed; 0 failed; 5 skipped; 0 cancelled; 245,831.86 ms. Includes the new tests. |
| `npm run build` | **Pass**, exit 0 | Vite production build completed (built in 4.62 s). |
| `npm run test:evaluation` | **Pass**, exit 0 | 60 checks, `passed: true`; offline fixture mode, no claim about live meta or semantic model accuracy. |
| `npm run test:evaluation:kit` | **Pass**, exit 0 | 5 tests, 5 passed, 0 failed. |
| `npm run check:research` | **Pass**, exit 0 | Every shipped row inside its provenance window as of 2026-12-24. |
| `npm audit --omit=dev` | **Pass**, exit 0 | 0 vulnerabilities in production dependencies. |
| `npm audit` (all dependencies) | **Exit 1**, 12 advisories reported | 11 moderate, 1 high. All are in the development-only `firebase-tools@15.40.0` transitive tree (`glob`, `minimatch`, `tar`, and their dependants). Not fixed here: `npm audit fix --force` proposes a breaking downgrade of `firebase-tools`; no production dependency is affected. |
| `node verification/mission37-local-probe.mjs --baseline=/tmp/m37-baseline --out=docs/mission37/evidence/raw/m37-local-probe.json` | **Pass**, exit 0 | Synthetic local probe; output in `docs/mission37/evidence/raw/m37-local-probe.json`. |
| Local measurement script against a synthetic loopback diagnostic server | **Pass**, exit 0 | `scripts/mission37-proxy-measure.mjs` produced `checks.passed: true` with startup mode `off`; `host` is reported as `loopback`, and grep for `127.0.0.1`, the synthetic spoof address and the token in stdout and the `--out` file returned 0 hits. Output: `docs/mission37/evidence/raw/m37-measure-local-run.json`. This is a loopback test of the script, not a hosted measurement. |
| `npm run test:mission34-capacity` | **Fail locally**, exit 1 | ECONNRESET (`fetch failed`) during the 100-student burst after the 25-student batch passed. The unmodified baseline extraction (`4bfdd76`) fails the same way in this sandbox. Not attributed to Mission 37; the CI `verify` job passed in both source runs, including this step. |
| `npm run test:mission34-storage` | **Not passed locally** | The full rehearsal did not finish in this sandbox in about 8 minutes (slow disk fsync during the initial SQLite fill) and was cut short by a runner restart. A reduced `REHEARSAL_ACCOUNTS=30` retry failed with `database is locked` during SQLite backup in this sandbox. Neither is counted as passed or attributed to Mission 37. The CI `verify` job passed in both source runs, including the full storage rehearsal with the runner's PostgreSQL. |
| `npm run release:check` | **Not run locally** | It requires a clean tree and owns the build stamp/rehearsal flow; the CI `verify` job passed in both source runs, including this check. |
| Firebase emulator and browser suites | **Not run locally** | This sandbox has no Java runtime and no installed Playwright browser cache (and non-root home restrictions). The CI `emulator` and `browser` jobs passed in both source runs; see section 1. |

## 3. Requirements traceability

Each required test area maps to executable tests in
`tests/mission37-proxy-trust.test.js` (`M37-PT`),
`tests/mission37-baseline-repro.test.js` (`M37-BR`), or updated
`tests/mission34-limits.test.js` (`M34-L`):

| Requirement | Coverage |
| --- | --- |
| Direct backend requests | `M37-PT` "socket mode uses only the TCP peer..." and "socket mode limits direct requests by the TCP peer and ignores spoofed headers"; `M37-BR` direct chain shape; `M34-L` HTTP address test uses `proxied` with loopback peer. |
| Legitimate proxied requests | `M37-PT` proxied and ingress unit/HTTP tests with proxy suffixes and authenticated ingress headers. |
| Spoofed forwarding headers | `M37-PT` forged left prefixes ignored, spoofed `True-Client-IP`/`X-Real-IP`-style headers not used, wrong ingress secret rejected without consuming an address bucket, socket ignores headers; `M37-BR` different forged prefix on each of 11 attempts; measurement script sends synthetic spoof headers and compares in memory. |
| Missing or malformed headers | `M37-PT` missing/empty `X-Forwarded-For`, trailing empty entry, malformed suffix, port/bracket forms, non-string header, missing/wrong/oversized ingress secret, invalid explicit ingress header, missing policy. |
| IPv4 and IPv6 | `M37-PT` canonical IPv6, IPv4-mapped alias collapse, IPv6 proxy suffix, IPv6 trusted proxy CIDR, invalid `0.0.0.0`, `::`, multicast, broadcast, zone; local probe IPv6 cases. |
| Mixed proxy-chain lengths | `M37-BR` both chain shapes and third HTTP test; `M37-PT` mixed chain lengths, large forged prefix, single-entry chain, extra trusted edge hop. |
| Distinct students | `M37-PT` proxied/ingress separate students behind the same proxies; per-account 30-request limit for alice while bob still gets 200; `M37-BR` `badother` gets 401. |
| Authenticated and unauthenticated requests | `M37-PT` 10 failed authenticated tokens + 11th 429; signed-out requests 401 then 429 at address bucket; valid authenticated bob unaffected; default off global signed-out 429; `M37-BR` signed-in failure flow. |
| Invalid deployment configuration | `M37-PT` invalid modes, retired hops, 16 malformed CIDR forms, 9 malformed secret forms, 64-CIDR limit, socket refused with Render variables, CIDR/secret alone does not enable; HTTP test shows no address bucket, global limit and valid account still work; real-server log test shows invalid names and mode `off`. |
| Safe fallback when no trustworthy address exists | `off` returns null; untrusted peer returns null without reading headers or falling back to peer; malformed/missing/all-trusted/too-many-trusted chains return null; invalid settings fall back to `off`; `socket` refused on Render. |
| Review-only redacted diagnostic | `M37-PT` review/token gating, no address/token/secret appears in diagnostic response or real-server logs, route absent without option and on production-like server even when token is set, review server enables only with exact isolated review URL. |
| Privacy-safe measurement client | New `tests/mission37-proxy-measure.test.js`: preview cookie/bypass sent only to the rewritten path; IP-literal host and bucket values absent from output; cleartext non-loopback origin and out-of-scope credential flags refused; non-`off` mode with no resolved client fails; spoof-changed bucket fails; cross-path bucket mismatch fails; matching stable candidate buckets pass. |

## 4. What is not verified

- Hosted proxy topology was not measured. The diagnostic route and measurement
  script are prepared and locally tested only.
- No hosted load test was run; no live Render, Vercel, Cloudflare or Firebase
  configuration was changed.
- No production per-address limit was enabled; the default remains
  `BURSYAR_CLIENT_ADDRESS_MODE=off`.
- Local browser and emulator suites were not run in this sandbox; both CI
  jobs passed for the source commit (section 1).
- The local capacity failure is an observed sandbox limitation reproduced on
  the unmodified baseline, not a pass. The CI `verify` job passed for the
  source commit, including the capacity step.
- No claim is made that M35-DEF-01 was exploited on the hosted service, nor
  that the synthetic chain shapes equal the hosted chain.

## 5. Remaining operational requirements and rollback

Operational requirements are detailed in
[SECURITY-REMEDIATION.md](SECURITY-REMEDIATION.md) section 7 and the
measurement steps in
[HOSTED-VALIDATION-PROCEDURE.md](HOSTED-VALIDATION-PROCEDURE.md). In summary:
complete an owner-approved hosted measurement on the isolated review service,
select a trustworthy source at the decision boundary, keep production `off`
until then, verify startup logs, keep secrets out of logs/repository, and
remember the limiter is per process.

Rollback: `git revert` the Mission 37 commit(s) on this branch. No schema,
storage format, API contract or live service configuration changes. If a mode
is enabled later after separate approval, set `BURSYAR_CLIENT_ADDRESS_MODE=off`
and remove related variables/secrets, restart, and confirm the startup log
shows `Client address mode: off.` Per-account and global limits remain active.

## 6. Evidence index

All files under `docs/mission37/evidence/raw/` contain only synthetic
addresses, local results or loopback host values; they contain no student
addresses, tokens or cookies.

| File | Content |
| --- | --- |
| `baseline-m37-repro.log` | Baseline extraction test output: 3 tests, 3 failed. |
| `fixed-m37-repro.log` | Candidate test output: 3 tests, 3 passed. |
| `m37-local-probe.json` | Synthetic baseline static-hop table and candidate policy results. |
| `m37-measure-local-run.json` | Local loopback run of the redacted measurement script (mode `off`). |

Scripts: `verification/mission37-local-probe.mjs`,
`scripts/mission37-proxy-measure.mjs`.
