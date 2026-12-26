# Mission 21 — Verification Results

- **Date of runs:** 2026-12-20 (UTC)
- **Repository:** `AfghanistanianHub/BursYar`
- **Branch:** `work/mission21-final-protected-preview` (isolated; not merged)
- **Baseline (Mission 18 RC / PR #187 head):** `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`
- **Audited Mission 19 commit:** `af4df23f35872c214fad03309ae91b9d1f840821` (tree `c1c4c2eb8fa2d32e82bb55f2f75f61f0b2bc450e`; single commit, parent `fbf4ab6...`)
- **Mission 21 code commit verified here:** `6a904551a48835fbf8cfb18405193da17ceebc28`
- **Documentation commit:** follows on the same branch; it changes `docs/mission21/` only.

All commands below were run on the code commit above in the isolated Linux cloud workspace unless marked otherwise.

## Environment (honest record)

- Node `v24.22.1`, npm `11.19.1`; `npm ci` from the unchanged lockfile (824 packages). `package.json` gained only the `test:ai-consent-browser` script; `package-lock.json` is unchanged.
- Playwright `1.65.2` with Chromium `159.0.8154.6` (headless shell downloaded by `npx playwright install chromium`). The container had no GUI libraries and no root, so the Playwright dependency set and a Temurin JRE `21.0.13.1` for Firebase emulators were unpacked under `/tmp` and used through `LD_LIBRARY_PATH` / `JAVA_HOME` only. Nothing was installed into the repository or system configuration.
- Firebase emulators ran locally (`demo-bursyar`, `auth` on 9099 and `firestore` on 8088). No live Firebase project, Google sign-in or hosted backend was used for tests.
- From the sandbox, `github.com` was reachable; direct connections to `*.onrender.com` timed out. Review-backend and production `/health` were read through the web-fetch tool (see [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md)).
- Browser suites log `ECONNREFUSED 127.0.0.1:8080` lines from the Vite proxy while they stub `/api`; the same lines appear on the baseline and are not failures.

## Required command results

| Command | Exit | Result observed | Raw summary |
|---|---|---|---|
| `npm test` | 0 | **1,195 tests: 1,190 pass, 0 fail, 5 skipped, 0 cancelled.** Research gate ran inside the same command: 13 shipped rows, 0 overdue as of 2026-12-20. | `evidence/raw/npm-test-summary.txt` |
| `npm run build` | 0 | Built `dist/` with Vite 5.66s (includes `prepare:ocr`). | `evidence/raw/build-summary.txt` |
| `npm run test:evaluation` | 0 | 60 checks, `passed: true`; mode `OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`; `liveMetaVerified: false`, `semanticModelAccuracyEvaluated: false`. | `evidence/raw/evaluation-summary.txt` |
| `npm run test:evaluation:kit` | 0 | 5 tests, 5 pass, 0 fail. | `evidence/raw/evaluation-kit-summary.txt` |
| `npm run check:research` | 0 | Research check as of 2026-12-20: **13 shipped rows, 0 overdue**; no research row or recheck date was changed. | `evidence/raw/check-research.txt` |
| `npm run test:emulator` | 0 | 58 checks, `passed: true` (`LOCAL_EMULATORS_WITH_FAKE_MODEL`). | `evidence/raw/emulator-summary.txt` |
| `npm run test:auth-emulator` | 0 | 40 checks, `passed: true` (`LOCAL_AUTH_EMULATOR_SYNTHETIC_ACCOUNTS`). | `evidence/raw/auth-emulator-summary.txt` |
| `npm run test:auth-browser` | 0 | 102 checks, 39 screenshots, 24 axe scans, `passed: true`. | `evidence/raw/auth-browser-summary.txt` |
| `npm run test:ai-consent-browser` | 0 | **48 checks, 11 screenshots**, all states listed in DEFECT-CLOSURE M20-03; zero page errors, zero external requests, zero `/api/analyze` calls. | `evidence/raw/ai-consent-browser-summary.txt` |
| `npm run test:ocr` | 0 | `OCR REAL-INTEGRATION PASSED`; 66 PASS lines. | `evidence/raw/ocr-summary.txt` |
| `node verification/public-route-matrix.mjs` | 0 | 4 routes × 3 locales × 9 widths = **108 screenshots** plus 6 zoom-200 checks; all assertions pass; axe WCAG 2.2 AA violations 0; rendered M20-06 assertions pass. | `evidence/raw/public-route-matrix-report.json` |
| `node verification/account-dialog-focus.mjs` | 0 | Focus, late-rerender, Escape restoration and keyboard focus-ring checks passed (en/fa/ps × 390/1440). | `evidence/raw/account-dialog-focus.txt` |
| `npm run test:browser` | 0 | Parallel browser suite: **15 cases, `passed: true`, 243 s** (5 cases per language; see summary). | `evidence/raw/browser-summary.txt` |
| `npm run test:workspace` | 0 | Workspace visual inspection passed for **32 scenes** (auth + Firestore emulator, real `src/` modules, synthetic account). | `evidence/raw/workspace-visual-summary.txt` |
| `node verification/signed-out-browser.mjs` | 0 | passed; modes `signedOut`, `notConfigured`, `offline` × en/fa/ps. | `evidence/raw/signed-out-browser-summary.txt` |
| `layout-sweep.mjs dist m21 --axe` (Mission 17/20 reused script) | 0 | `m21: 18 locale/width cases, 0 failed checks`; mission 17 layout sweep with axe (same incomplete-node counts as before) | `evidence/raw/layout-sweep-summary.txt` |
| `consent-contrast-repro.mjs dist m21` (Mission 17 reused script) | 0 | `m21: 0 of 6 locale/width cases show a contrast violation` | `evidence/raw/consent-contrast-summary.txt` |

**Five skipped tests (same optional local tools as baseline, not installed):** real Presidio ×2, Crawl4AI, Docling ×2 (the last is "research recheck uses real PDF text without updating source evidence"). They are not related to Mission 21 and no test was skipped to make a result pass.

## Mission 17 / 18 / 19 / 20 regression evidence

| Check | Result | Raw |
|---|---|---|
| Mission 17 `independent-regressions.audit.mjs` (synthetic counterexamples, `BURSYAR_ROOT` = this repo) | 21/21 pass, 0 fail | `evidence/raw/m17-independent-regressions.txt` |
| Mission 17 `final-regressions.audit.mjs` | 7/7 pass, 0 fail | `evidence/raw/m17-final-regressions.txt` |
| Mission 17 `auth-probe.mjs` on this repo vs M18 baseline `fbf4ab6` (engine snapshot) | exit 0; **byte-identical output** | `evidence/raw/m17-auth-probe.txt` |
| Mission 17 `pr184-probes.mjs` vs M18 baseline | exit 0; **byte-identical output** | `evidence/raw/m17-pr184-probes.txt` |
| Mission 18 `tests/mission18-evaluate-clock.test.js` | included in `npm test` (0 fail); evaluation clock and engine files untouched | `evidence/raw/npm-test-summary.txt` |
| Mission 19 `tests/mission19-visual.test.js` (4 tests), `tests/ai-consent-copy.test.js` | included in `npm test`; unchanged by Mission 21 | `evidence/raw/npm-test-summary.txt` |
| Mission 21 `tests/mission21-closure.test.js` (4 new unit tests) | included in `npm test`; 4/4 pass | `evidence/raw/npm-test-summary.txt` |
| Mission 20 reused `m20-probe.mjs` on M21 `dist` | 39 rows (27 page rows + 6 zoom + 6 nav): **issues [], 0 overflow, 0 page errors, find/check/prepare axe 0** | `evidence/raw/m21-probe.json` |

Layered safety check: `git diff --name-only fbf4ab6..6a90455` lists only 16 files (12 from Mission 19 + `package.json`, `src/ai-consent.js`, `src/workspace-refinements.css`, `verification/mission21-ai-consent-browser.mjs`, `tests/mission21-closure.test.js`, `verification/public-route-matrix.mjs`). Nothing under `engine/`, `api/`, `scripts/`, `data/`, `database/`, `public/`, Firebase files, `vercel.json`, `render.yaml`, `package-lock.json` or `.github/` changed. Eligibility semantics, unknown handling, server evaluation clock, email verification, pilot authorization, storage and Phase C/V4 policies are untouched. `main` stayed at `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`.

## Responsive verification at the required widths

Widths: **320, 360, 390, 430, 768, 1024, 1280, 1440, 1920 px**; locales EN, FA, PS; routes Home, `#/find`, `#/check`, `#/prepare`.

- `public-route-matrix.mjs`: **108/108 route×locale×width cases pass**, each with axe WCAG 2.2 AA (0 violations), no horizontal overflow (`scrollWidth - innerWidth <= 1`), one visible `h1`, correct `dir`/`lang`, target-size >= 24px, skip-link/keyboard navigation, labels and reduced-motion checks. Screenshots: `evidence/screenshots/home/` (27), `filters/` (9), `check/` (3 at 390px), `prepare/` (3 at 390px); remaining matrix screenshots stay in `verification/artifacts/public-route-matrix/` (git-ignored build artifact).
- `m20-probe.mjs`: 27 page rows at the same 9 widths × 3 locales for home/find/check/prepare: 0 home/find/check/prepare overflow, 0 page errors, 0 axe violations on find/check/prepare; filter columns 1 below 640px, 2 at 768px, 3 at >=1024px in every locale; selected filter labels untruncated in all 27 rows; `#source-url` `dir=ltr` and `text-align:left` in FA/PS; heading first lines «با آنچه دارید» (FA) and «له هغه څه پیل کړئ» (PS) at all widths; quick-profile click → `#profile-mount` focused, tools view, Back → `#/prepare` in all rows.
- 200% root text at 1024px and 1440px: overflow **0** in EN/FA/PS (matrix assertion + probe rows); zoom screenshots `evidence/screenshots/zoom200/`.
- Mobile navigation panel at 320/390px: 14px gap on both sides in EN/FA/PS.
- Before/after hero screenshots: `evidence/screenshots/before-after/m18-*.png` (Mission 18 baseline) and `m19-*.png` (Mission 19 candidate), copied from the independent Mission 20 audit evidence; M21 home screenshots at 320/360/390/430px are in `evidence/screenshots/home/`.

## CI evidence

### PR #187 (Mission 18 RC, head `fbf4ab6...`, open draft, base `main`)

Read live on 2026-12-20 through the connected GitHub tool:

- PR #187 is **open, draft, unmerged**, head `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`, base `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`, `mergeable_state: unstable`.
- Combined status: `success` (Vercel deployment completed).
- Check runs (16 returned, two runs each for most jobs): `verify`, `emulator`, `browser`, `macos-helper`, `presidio-integration`, `trafilatura-integration`, `docling-integration`, `Vercel Preview Comments` all **success**; `Amplify Gen 3: bursyar (preview)` **failure** (pre-existing on this head; unrelated to Mission 21 code). Mission 21 did not modify PR #187 or its branch.

### Mission 21 branch checks

- Vercel preview deployment for code commit `6a90455`: **READY**, details in [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md).
- GitHub Actions on documentation head `64062df` (code tree identical to `6a90455`), snapshot 2026-12-20T21:12:47Z: **all non-Amplify check runs completed `success`** — `verify`, `emulator`, `browser`, `macos-helper`, `presidio-integration`, `trafilatura-integration`, `docling-integration` (two runs each, from push and pull_request events) and `Vercel Preview Comments`. `Amplify Gen 3: bursyar (preview)` was still `in_progress` at the snapshot; the same check failed on PR #187's baseline head — a pre-existing external Amplify job, not a required Mission 21 check. Full record: `evidence/raw/ci-mission21.txt`.
- Draft PR [#188](https://github.com/AfghanistanianHub/BursYar/pull/188): open draft, base `work/mission18-release-ready-2026-12-20` (`fbf4ab6...`), head `work/mission21-final-protected-preview`, not merged. A docs-only record commit follows `64062df` on the same branch and triggers a fresh CI run on the final docs head; confirm it is green on PR #188 before owner integration.

## Not run / unavailable checks (stated as not passed)

- **Real screen readers** (VoiceOver, NVDA, JAWS, TalkBack): not available in the Linux workspace. Automated axe scans and keyboard/DOM checks are not screen-reader tests. Manual procedure is in [HUMAN-ACCEPTANCE.md](HUMAN-ACCEPTANCE.md) §3.
- **Native Afghan Dari / Pashto review:** requires fluent human readers. New `neutralTitle` FA/PS strings are `PENDING_NATIVE_REVIEW`; no native approval is claimed.
- **Hosted signed-in preview smoke on Vercel:** the preview is protected by existing Vercel deployment protection; unauthenticated requests to `/` and `/health` returned `302` to `vercel.com/sso-api`. The sandbox did not bypass protection, so the owner must run the authenticated smoke in [HUMAN-ACCEPTANCE.md](HUMAN-ACCEPTANCE.md) §4.
- **Live Firebase / Google sign-in:** emulator-only; no live Firebase settings or providers were touched.
- **Live Meta / paid inference providers:** not called or enabled; evaluation runs explicitly report `liveMetaVerified: false`.
- **Mission 20 `m20-url.mjs` / `m20-select.mjs` scripts rerun verbatim:** they hard-code `/tmp/dist-m18` and `/tmp/dist-m19`; their checks are covered by the expanded public-route-matrix rendered assertions and the reused `m20-probe.mjs` (URL alignment, filter label fit, filter contrast axe incomplete nodes unchanged).
- **Amplify Gen 3 preview failure on PR #187:** observed failure on the existing RC head; on PR #188 the same check was still `in_progress` at the 21:12:47Z snapshot. No Mission 21 change was made to Amplify/Vercel/Firebase configuration.
