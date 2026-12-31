# Mission 18 — Verification Results

- **Date:** 2026-12-20 (UTC)
- **Repository:** `AfghanistanianHub/BursYar`
- **Branch:** `work/mission18-release-ready-2026-12-20`
- **Final code commit:** `c1849d912493fae04d23f910e343583603c7287b` (tree `cb54c0817a5c3e9e457e2ffc6123f20a3a00abb2`)
- **Docs commit:** `633d6396d1a46e1d38283f9afb3d8d59ac55d8d4` (plus a docs-only note on the PR-creation blocker)
- **Environment:** Linux sandbox, Node v24.22.1, npm 11.19.1, Playwright Chromium 159.0.8154.6, Temurin JRE 21 for Firebase emulators. Local Chromium system libraries and fonts were provided from gitignored `.work/` setup; repository dependencies installed with `npm ci`.
- **Commit provenance:** Browser, emulator and audit suites were run against code commit `f535dd7`, whose application tree is identical to `c1849d9`; `c1849d9` changes only `verification/account-dialog-focus.mjs`. The hardened focus test was run 10 times against `c1849d9`. Core checks were re-run on the final head (documentation-only commit changes no code, data or tests).
- **Not run:** GitHub CI on the integrated branch (branch was pushed at `633d639...`, but draft PR creation failed with GitHub connector `403 Resource not accessible by personal access token`; no PR exists yet); protected hosted preview smoke (blocked, see below); native-speaker review; real screen-reader testing.

## Core engineering

| Command | Exit | Result |
|---|---|---|
| `npm test` | 0 | **1182 pass, 0 fail, 5 skipped**; includes `node --test`, the B-1 `/api/evaluate` clock regressions, the production catalog guard and the 13-row research gate |
| `npm run build` | 0 | Vite production build succeeded |
| `npm run test:evaluation` | 0 | 60 checks passed, `passed: true` |
| `npm run test:evaluation:kit` | 0 | 5/5 |
| `npm run check:research` | 0 | 13 rows, 0 overdue as of 2026-12-20 |

## Mission 17 audit regressions (reused scripts)

| Script | Exit | Result |
|---|---|---|
| `independent-regressions.audit.mjs` | 0 | 21/21 independent audit findings pass |
| `final-regressions.audit.mjs` | 0 | 7/7 final regressions pass |
| `pr184-probes.mjs` | 0 | Expected outputs; direct engine with no clock keeps future expiry `unknown` by design (API test covers server clock) |
| `auth-probe.mjs` | 0 | Expected security outputs; residual N-1 provider denylist remains, tracked |
| `consent-contrast-repro.mjs` | 0 | 0/6 contrast violations |
| `layout-sweep.mjs dist candidate --axe` | 0 | 18 locale/width cases (en/fa/ps × 320/390/768/1024/1440/1920): 0 axe violations, 0 overflow, one `h1` per page, no page errors, first scholarship card in first viewport, drawer closed <768 and open ≥768 on all cases |
| Production Phase C guard | 0 | Part of `tests/mission18-evaluate-clock.test.js` and the evaluation/kit checks; gated types remain disabled in the production catalog |

## Browser and integration suites

| Command / script | Exit | Result |
|---|---|---|
| `npm run test:browser` | 0 | 15 cases, wall time ~260 s |
| `npm run test:emulator` | 0 | 58 checks |
| `npm run test:auth-emulator` | 0 | 40 checks |
| `npm run test:auth-browser` | 0 | 102 checks, 39 screenshots, 24 axe scans |
| `npm run test:ocr` | 0 | OCR integration passed (local Chromium/font environment fixed for offline run) |
| `verification/public-route-matrix.mjs` | 0 | 4 routes × 3 locales × 6 widths (320/390/768/1024/1440/1920 px) = 72 screenshots |
| `verification/research-browser.mjs` | 0 | Research discovery and saved scholarships passed |
| `verification/plan-tasks-browser.mjs` | 0 | Application-plan task persistence passed |
| `verification/empty-plan-browser.mjs` | 0 | Empty-plan behavior passed |
| `verification/document-review-browser.mjs` | 0 | Document review passed |
| `verification/document-library-browser.mjs` | 0 | Document library/recovery passed |
| `verification/document-preview-browser.mjs` | 0 | Document preview/privacy passed |
| `verification/animation-accessibility.mjs` | 0 | 6 cases (reduced motion and accessibility) |
| `verification/dashboard-browser.mjs` | 0 | Isolated rerun passed; first run under parallel CPU load failed at line 223 (`toBeFocused` on `.dashboard-saved-empty a`). Disclosed as load-sensitive, not a product regression |
| `verification/account-dialog-focus.mjs` | 0 | **10/10 consecutive passes** on `c1849d9` after deterministic close-state/route-focus waits (en/fa/ps × 390/1440; keyboard focus rings, Escape restoration, late rerender) |

Locale/responsive coverage: English, Dari and Pashto at 320, 390, 768, 1024, 1440 and 1920 px were covered by the layout sweep and public route matrix; the account dialog was checked at 390 and 1440 px in all three locales.

## Security observations (retained PR #183 gate)

- Unverified password account → `403 email_not_verified` (auth-emulator/auth-browser/security probe).
- Verified account without pilot claim → `403 account_not_enrolled`.
- Anonymous and phone authentication → `401`/denied.
- Authorized Google and authorized verified password sign-in → allowed.
- Account isolation, deletion, saved scholarship synchronization, document recovery and privacy, and export behavior → covered by emulator and browser suites.
- Residual N-1: token with pilot claim and unverified `google.com`, unverified `github.com` or `custom` provider is still allowed by the denylist; not exploited in tests, awaits D-16 approval. No provider or production setting changed.

## Research verification

- Five due rows re-read from official URLs on 2026-12-20 before timestamps changed; no requirement, deadline or catalog claim required correction.
- Structured evidence, source URLs, review date, status, deadline notes, limitations and provenance: [RESEARCH-RECHECK-2026-12-20.md](../RESEARCH-RECHECK-2026-12-20.md) and `data/research-verifications.json` (13 records).
- `npm run check:research` exit 0; 13 rows, 0 overdue.

## Protected hosted preview — unavailable

- `GET https://bursyar-release-review.onrender.com/health` → 200, build commit `ba8cd17f8fe1f8684f1b2ab1559abfba2fc9a760`; `savedScholarships` and `qualification` capabilities absent.
- `GET https://bursyar-api.onrender.com/health` → 200, build commit `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (pre-candidate production, deployment not authorized); candidate capabilities absent.
- `GET https://bursyar.vercel.app/` → `302` Vercel Authentication.
- `vercel.json` routes every preview host to the review backend; that backend is incompatible with the candidate frontend, so no branch preview was reported as candidate-ready.
- Vercel connector required re-sign-in; no Render connector/credentials in workspace. No paid infrastructure, no bypass, no production deployment.

## Known limitations / gaps honestly recorded

- Native Dari/Pashto review pending (D-15); docs do not claim native approval.
- Real screen-reader session pending (Mission 17 manual procedure; includes ps/fa contrast spot-check N-5).
- Draft PR could not be created by the connected GitHub tool (`403 Resource not accessible by personal access token`); the branch is pushed. GitHub CI on the final integrated head is not yet observed.
- `dashboard-browser.mjs` can fail under heavy parallel CPU load at line 223; isolated rerun passed. Not in CI; noted for stability.
- Direct-engine `pr184-probes.mjs` future-expiry probe returns `unknown` without a clock by design; API coverage proves the production server clock fix.
- N-3 shared color transition, N-6 digits, N-7 terminology, N-8 token staleness, N-9 hosted preview gap remain as recorded in [BLOCKER-CLOSURE.md](BLOCKER-CLOSURE.md).
