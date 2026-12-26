# Final regression results

## Local run on the combined tree

Tree `807e05f`, Node 24.24.0, Chromium 159 on Linux. **51 of 53 commands passed.** Exit codes: [evidence/regression-exit-codes.txt](evidence/regression-exit-codes.txt).

| Group | Passed |
| --- | --- |
| Unit and integration | 1,392 tests: 1,387 pass, 0 fail, 5 skipped |
| Other server checks (audit, evaluation, storage, capacity, release check) | 5 of 5 |
| Firebase emulator suites, including accounts, email, journey and persistence | 10 of 10 |
| Main browser, dashboard, sign-in, research, documents | 12 of 12 |
| Missions 24 to 40, OCR, build, routes, accessibility, widths | 18 of 18 |
| Extra checks outside pull-request CI | 5 of 7 |

The unit-test command makes up the 51st pass. The scholarship freshness check also passed; its rows need re-reading from about 6 January 2027.

**The two failures** are `motion-story-smoke` and `full-page-cls`. Both report the Pashto layout jump, M42-07. In a separate check at 390 px, the jump exceeded the limit in 11 of 12 loads of the combined code and 10 of 12 loads of #195, so #197 and #198 did not cause it. Both checks first hit this audit's own 110-second cap and were rerun without it.

**The five skipped tests** need optional Python tools: two for Presidio, two for Docling and one for Crawl4AI. GitHub runs the Docling and Presidio jobs on the separate heads. Crawl4AI was not run.

**Browser version:** the project pins a newer Chromium build than the one available here. GitHub used the pinned one.

## GitHub CI

| Commit | GitHub Actions |
| --- | --- |
| `4bfdd76` (#195) | All green |
| `ae8b848` (#197) | All green |
| `cfc9098` (#198) | All green, in three runs; includes desktop WebKit |
| `aca014f` (#198 plus staging files) | All green |
| **#197 and #198 combined** | **No run exists** |

- An AWS Amplify preview has stayed "in progress" on `ae8b848` and `cfc9098`. Its comment reports a branch limit. It is not a test.
- One earlier `verify` run failed on `a3b2179` because of a timing slip; #202 fixed it.
- Desktop WebKit on Linux is not an iPhone.

## Three different kinds of evidence

| Kind | State |
| --- | --- |
| Local tests on the combined code | Done, results above |
| Hosted verification | **None** |
| Human approval | **None** |

## Repeat the probes

Use Node 24 and a checkout with `npm ci` and `npm run prepare:ocr` done. From `evidence/scripts/`:

```bash
export AUDIT_ROOT=/path/to/checkout AUDIT_DIST=/path/to/audit-build
```

```bash
node build-dist.mjs "$AUDIT_ROOT" "$AUDIT_DIST"
```

```bash
node edit-flag-ui.mjs pdf yes
```

Each command used is printed above its output in [probe-results-merged.txt](evidence/probe-results-merged.txt). The parser, eligibility, proxy, page-memory and slow-network probes are the Mission 39 and 40 scripts, on their own branches.
