# Mission 04 — Conflict-resolution report

All merges were made on the disposable branch only. Original PR branches and `main` were not changed.

## Merge results

| Merge | Files with conflicts | Resolution | Verification |
| --- | --- | --- | --- |
| `524347c` Mission 34 baseline `4bfdd76` | none | Fast merge of verified baseline | Baseline tests |
| `ffcc261` PR #197 `ae8b848` | none | Kept trusted proxy/request-limit changes | Full suite + later `mission37` tests |
| `f1d3b3b` PR #198 `cfc9098` | none | Kept Mission 38–40 document/OCR changes and merged #200/#202 history | OCR/Mission 24/25/38–40 suites |
| `3c9455a` PR #199 `1e91743` | `package.json` | Deliberate union: Mission 34/#197/#198 scripts and dependencies + 10 `studio:*` scripts + Studio files; preserved `parse5 8.1.1`, `entities 9.0.0`, all mission scripts | Studio tests, staging tests, build |
| `3f1ddba` PR #201 `e619041` | `package.json` | Deliberate union: kept #199 Studio scripts, all Mission 34/#197/#198 scripts, #201 scripts; resolved dependency union (`@napi-rs/canvas 0.1.100`, `esbuild 0.25.12`, `playwright 1.65.2`, `parse5 8.1.1`, `entities 9.0.0`) | Full suite, Studio build, browser flows |
| `1718879` dependency overlay | `package-lock.json` regenerated | Scoped overrides under `overrides.firebase-tools` (`tar 8.2.1`, `glob 14.0.9`, `minimatch 11.0.26`, `rimraf 6.1.6`, `gaxios 7.3.1`, `gcp-metadata 9.3.0`, `google-gax 6.18.1`) keeping existing `@opentelemetry/core`/`uuid` overrides; fresh `npm ci`; no `--force`, no suppression, no threshold change | `npm audit` 0, `npm audit --omit=dev` 0, CI/unit suite |
| `e346971` PR #203 `d1591a8` | none; git auto-merged `package.json` | Kept all existing scripts + `test:mission41-browser`; #197/#198 commits already present via their own merges; #203 applies only D-14..D-21 closure on top | Full suite + Mission 38–41/24/OCR reruns |
| `fcf456a` PR #203 `4e03bf3` (head advanced during audit) | none; git auto-merged `docs/mission38`, `docs/mission40` | Kept all existing scripts; adds `src/documents.js` saved single-photo original-page fallback (`c93ebee`), Mission 41 localization test/browser coverage and verification docs (`4e03bf3`) | Targeted session/unit tests + Mission 41 browser + document review/browser reruns; see verification results |

No conflict markers remain in the tree; `git status` was clean at the verification commit.

## Semantic conflicts checked (no textual conflict does not mean compatibility)

| Potential semantic conflict | Check / resolution | Evidence |
| --- | --- | --- |
| `engine/auth.js` Mission 34 optional `pilotEnrollment` argument vs Admin Studio `identify()` 3-argument calls | Existing callers get the default `productionPilotEnrollment` = closed pilot; no unsafe default. Mission 34 public-beta tests and Admin Studio auth emulator tests both pass | `tests/mission34-enrollment.test.js`, `admin/emulator.mjs` |
| `src/research-catalog.js` `researchCycleClosed` deadline helper vs Admin/Research publication | Preserved Mission 34 catalog contract; research tests and public catalog tests pass | `npm test` |
| Legacy Admin Studio `kind: scholarship` vs Research Studio publication | #201 closure preserved: legacy kind removed/denied for every role; publication only through exact-version Research workflow | `admin/studio.test.js`, `admin/research.test.js` |
| Firestore rules published-only vs Storage deny-all | #201 storage rules deny all client reads/writes; Firestore rules allow only published scholarship reads and deny all drafts/private collections | Firebase emulator suites: Firestore rules 252 checks, Storage rules 10 checks |
| `vercel.json` CSP from Mission 34 vs PR #203 same-origin CSP | Took #203 fix: `connect-src 'self'` + Firebase token hosts; removed hardcoded `bursyar-api.onrender.com` host; `scripts/release-check.mjs` now rejects backend host in CSP | `vercel.json`, `tests/release-check.test.js`, `npm run release:check` (clean-tree gate) |
| Proxy limits from #197 vs PR #203 ingress/auth fixes | Took #203's stricter contract: ingress secret required on every path including `/health`, explicit `x-bursyar-client-ip` only, IPv6 /64 bucket, post-auth address accounting, `BURSYAR_CLIENT_ADDRESS_MODE` stays `off` by default | `tests/mission37-proxy-trust.test.js`, `tests/mission41-defect-closure.test.js` |
| Mission 38–40 OCR extraction vs PR #203 parser/image/UI fixes | #203 applied on top of #198; Mission 40 behaviour preserved except deliberate D-21 uncertainty change for normalized localized GPA/IETLS/TOEFL; all Mission 38–41 browser and unit suites pass | `tests/mission40-scan-reliability.test.js`, `npm run test:mission41-browser`, Mission 38–40 browsers |
| Mission 03 staging origin vs owner domains | Deliberately changed proposed staging origin to `https://studio-staging.borsiyeh.com` and project `bursyar-studio-staging-m04`; original M03 historical docs kept as history; living STAGING/README/SECURITY/LIMITATIONS/env example updated; validator now enforces owner domains | `admin/staging.test.js`, `admin/session-policy.test.js` |
| Duplicate session-age/recent-auth/MFA checks in `admin/http.js` vs staging token gate | Replaced with single pure `admin/session-policy.js` used by the HTTP handler; staging token check composes inside it; old/staging/weak/expired fixtures still pass | `admin/session-policy.test.js`, `admin/studio.test.js`, `admin/staging.test.js` |
| Research Studio UI extraction vs tests/styles | UI kept in one shell + four view modules with a shared `state` object; fixed local variable shadowing (`draftState`) and `aria-current` during extraction; no visual redesign | `npm run studio:build`, `admin/research-browser.mjs` (61 axe runs, full flows) |
| Test-only timing changes | Two pre-existing timing races and one cooldown-timer ordering race surfaced during repeated full runs; test harness waits/mocks were made deterministic without changing security/functional assertions | Latest full suite pass: 1,448 tests, 1,443 pass, 5 skipped, 0 fail |

## Lockfile and override policy

- `package-lock.json` is committed and lockfile v3; `npm ci` was run from scratch after resolution.
- Overrides are scoped to `firebase-tools` (development-only toolchain) except existing shared `@grpc/grpc-js` and `websocket-driver` overrides inherited from the base line. No production dependency range was loosened.
- `npm ls` shows peer/override ordering annotations inside deep optional/CLI dependency trees; no vulnerability is reported by `npm audit`, and no runtime test failure was observed. This is recorded as a tooling-maintenance note, not suppressed.

## Evidence

- Integration commits and tests: `docs/mission04/VERIFICATION-RESULTS.md`
- Security: `docs/mission04/SECURITY-REPORT.md`
- Staging config: `admin/staging.approval.json`, `admin/staging.js`, `admin/staging.test.js`
