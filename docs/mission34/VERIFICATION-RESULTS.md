# Verification results

Date: 2026-12-24 (UTC). Baseline `2155bf5d822421fb51ae90271925c981f10d651c`. Implementation commits: `ad42389` and `02513be52330c805abdee81f95120bbf388344ab`; the second is the last commit that changes code. Later commits hold documents only.

This file cannot contain the ID of its own commit. The pull request description names the final commit and its CI run.

## Local (Linux, Node 24, Chromium, Firebase emulators, PostgreSQL 16)

| Command | Result |
| --- | --- |
| `npm test` with the research gate | 1,323 tests: 1,318 passed, 0 failed, 5 skipped. Baseline: 1,281 / 1,276 / 0 / 5 |
| `npm run build` | Passed |
| `npm run test:evaluation` | 60 checks passed (offline fixtures, no claim about AI accuracy) |
| `npm run test:evaluation:kit` | 5 of 5 |
| `npm run test:mission34-public-beta` | Passed: 88 checks, 30 accessibility scans without violations, EN/FA/PS at 320, 390 and 1,280 px |
| `npm run test:mission34-storage` | Passed, SQLite and PostgreSQL |
| `npm run test:mission34-capacity` | Passed, figures in the infrastructure document |
| `npm run test:ai-consent-browser` | Passed (not part of CI) |
| `npm run test:mission33-email` | Passed |

The five skipped tests need optional Python tools (Presidio, Docling, Crawl4AI). CI jobs run the Presidio and Docling ones; the single Crawl4AI test runs nowhere, as before.

## GitHub CI

The workflow has seven jobs: `verify`, `emulator`, `browser`, `trafilatura-integration`, `docling-integration`, `presidio-integration`, `macos-helper`. They contain the full existing browser, emulator, Mission 22, 24, 25, 27, 31 and 33 suites. Mission 34 added three steps and removed none. Results per commit are in the pull request.

## Required public-beta cases

| Case | Where |
| --- | --- |
| Closed pilot by default; missing and invalid settings | `mission34-enrollment`, browser suite |
| Verified account without a claim is admitted | Both |
| Unverified, invalid-token and disabled accounts refused | Both |
| Two accounts cannot see each other's records | Both |
| Review list stays separate | `mission34-enrollment` |
| Limits, 429, memory, connections, cancellation | `mission34-limits`, capacity script |
| Backup, restore, deletion replay, restart, full disk | `mission34-storage`, rehearsal script |
| Closed and overdue listings | `mission34-freshness` |
| Back to closed pilot, data kept | Browser suite |
| New texts registered, no approval claimed | `mission34-copy` |

## Changes to existing tests

No test was removed. The clock in `tests/research-monitor.test.js` moved to 2026-12-23 with the new source readings. Two tests that matched exact source text were updated for moved code and still check the same behaviour.

## Not verified

- Anything hosted: public-beta mode, real Google sign-in, real email, load, Supabase backup, Render restart.
- A real screen reader, and fluent review of Dari and Pashto (382 registered rows pending after Mission 41 reconciliation and Mission 42 OCR-language copy, 0 approved).

## Mission 30 evidence

The archive's SHA-256 matched the expected value, its 15 inner files passed their checksums, and all 11 reports were read. Its audit commit `c5d06c2` is not on GitHub, so only the archive copy was checked.
