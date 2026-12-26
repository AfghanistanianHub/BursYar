# Verification results

Commit under test: `4e03bf39876e2b00b8dbac585ce033dedb3f953a`, clean install from the lock file. Node 24.24.0, npm 11.21.3, Chromium 159, 4-core Linux container, 2026-12-26. Every command, exit code and duration: [evidence/exit-codes.txt](evidence/exit-codes.txt).

## Summary

| Group | Result |
| --- | --- |
| `npm test` | exit 0. 1,405 tests: 1,400 passed, 0 failed, 5 skipped |
| `npm run build` | exit 0 |
| `npm run release:check` | exit 0, `passed: true` |
| `npm run test:evaluation`, `npm run test:evaluation:kit` | exit 0 |
| `npm run check:research` | exit 0. Fails after 2027-01-06 unless sources are read again |
| `npm run localization:audit` | exit 0. 371 rows, all pending |
| `npm run test:mission34-storage`, `npm run test:mission34-capacity` | exit 0 |
| 10 sign-in and emulator suites | all exit 0 |
| 34 browser suites, including Missions 24 to 41 | all exit 0 |
| `npm audit --omit=dev` | exit 0, 0 vulnerabilities |
| `npm audit` | **exit 1**, 12 development-only advisories |
| `npm run benchmark:mission38` without options | **exit 2**: it needs a baseline copy that was not made. Rerun with `--phase=accuracy --variants=standard` and `--variants=high`: exit 0 |

**The 5 skipped tests** need optional Python tools: Presidio (2), Crawl4AI (1) and Docling (2). CI has passing jobs for Presidio and Docling. No CI job was found for Crawl4AI, so that test has no result anywhere.

**Failures seen outside the main run.** In a scratch copy under `/tmp`, the storage-persistence test fails because it correctly treats `/tmp` as temporary. One email cooldown timing test (M28-D01) failed once there while other suites were running. Both pass in the main run.

## CI on the same commit

| Run | Trigger | Result |
| --- | --- | --- |
| [51874088059](https://github.com/AfghanistanianHub/BursYar/actions/runs/51874088059) | push | success, 8 of 8 jobs |
| [51874092747](https://github.com/AfghanistanianHub/BursYar/actions/runs/51874092747) | pull request | success, 8 of 8 jobs |

Jobs: verify, emulator, browser, scan-webkit, trafilatura, docling, presidio, macos-helper.

## Independent checks written for this audit

Run from the candidate root. `<S>` is `docs/mission42/scripts`.

| Command | Result | Evidence |
| --- | --- | --- |
| `node <S>/ingress-e2e.mjs .` | exit 0 | `ingress-e2e.txt` |
| `node <S>/account-isolation.mjs .` | exit 0 | `account-isolation.txt` |
| `node <S>/mutation-check.mjs <scratch copy>` | 11 of 14 breakages caught by 7 related test files. The full suite catches 1 more, so 12 of 14. | `mutation-check.txt`, `mutation-full-suite.txt` |
| `node <S>/parser-language.mjs .` | M42-12, M42-13 | `parser-language.txt` |
| `node <S>/repeated-fields.mjs .` | M42-09 | `repeated-fields.txt` |
| `node <S>/uncertain-to-result.mjs . [date]` | M42-02 | `uncertain-to-result.txt` |
| `node <S>/rollback-data.mjs . <4bfdd76 copy>` | exit 0 | `rollback-data.txt` |
| `node <S>/translation-reconcile.mjs .` | 371 pending, 0 term conflicts | `translation-reconcile.txt` |
| `node <S>/ui-matrix.mjs <en, fa or ps>` | 492 checks passed, 2 contrast reports (M42-16) | `ui-matrix.txt` |
| `node <S>/default-language.mjs` | M42-01 | `default-language.txt` |
| `node <S>/jpeg-header-bypass.mjs` | M42-06 | `jpeg-header-bypass.txt` |
| `node <S>/fresh-accuracy.mjs . standard <label> <out>` | 0 wrong values in 120 page readings | `fresh-accuracy.txt` |
| `pages.mjs`, `hostile-files.mjs`, `kill-same-tab.mjs`, `slow-network.mjs` | all finished as described | `scan-stress.txt` |

Browser scripts first need `AUDIT_ROOT=<candidate>`, `node <S>/build-dist.mjs <candidate> <dist>` and `AUDIT_DIST=<dist>`. That build replaces only the sign-in module. Page pictures come from running `fresh-accuracy.mjs` with `DUMP=/tmp/m42-img`. The UI matrix also needs any page without result labels saved there as `plain.jpg`. The page-limit script needs Linux cgroup v1 and root. Several scripts are adapted from the Mission 39 and 40 audits.

## Interface and languages

Real scans were read, enlarged, saved and decided at 320, 390, 768 and 1440 px in English, Dari and Pashto. Reading direction, no sideways scrolling, visible names on page tabs, dialog fit, Escape, focus return, localized errors and automated accessibility rules were checked.

No registered row uses پوهنتون in Persian or دانشگاه in Pashto.

**Translations: 451 rows wait for a fluent reader and none is approved.** The 371 in the release documents are 317 earlier rows and 54 from Missions 38 to 41. Another 80 from Mission 34 are kept in a separate file (M42-10).

## Not done

Real phones, Safari on iPhone, real screen readers, fluent language review, live Google sign-in, live email, hosted load, hosted address measurement, hosted pages, and the owner's original 19-page PDF. WebKit was not run locally because its download is blocked here.
