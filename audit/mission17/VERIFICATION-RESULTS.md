# Mission 17 — Verification Results

- **Combined candidate:** `fc9d8cd2ad74ff0d2f098e6ee0587bfcb68ae85e` on `claude/project-thread-w6hn2g`
  - `60dfb04` (PR #182 head) + merge `afe84cc` of PR #184 head `355a803` + merge `fc9d8cd` of PR #186 head `69a2bac` (which contains PR #185 head `63508fc`).
  - Both merges were conflict-free; #184 and #186 touch disjoint files.
- **Main-merge trial:** `4b8a60a` (local only, not pushed): candidate + `origin/main` `c0b52e9`. Two textual conflicts (`engine/auth.js`, `engine/http.js`), resolved by taking the candidate side. The resulting tree is byte-identical to `fc9d8cd` (`git diff fc9d8cd 4b8a60a` is empty).
- **Environment:** Linux container, 4 cores; Node v24.22.3 and npm 11.19.1 (the repo requires `>=24.12 <25`); Temurin JDK for the Firebase emulators.
  - Playwright 1.65.2 ran against the pre-installed Chromium **158.0.8127.88**. CI uses 159.0.8154.6, which could not be downloaded here because `cdn.playwright.dev` is blocked.
- **Date:** 2026-12-20. All data was synthetic. No live Firebase, Google OAuth, Meta, Render or Vercel call was made.

Raw output for every row is in `evidence/raw/<name>.txt`. Proxy noise (`ECONNREFUSED` lines from the stubbed `/api` proxy) was stripped, and the local repo path was replaced with `<repo>`.

## Engineering suites (combined candidate `fc9d8cd`)

| Command | Exit | Result | Raw |
|---|---|---|---|
| `npm test` (`node --test` + research gate) | 0 | 1182 tests: 1177 pass, 0 fail, 5 skipped; research gate 13 rows, 0 overdue | `npm-test.txt` |
| `npm run build` | 0 | built in 4.87 s | `build.txt` |
| `npm run test:evaluation` | 0 | 60 offline checks, `passed:true`, no live Meta | `evaluation.txt` |
| `npm run test:evaluation:kit` | 0 | 5 pass / 0 fail, including RULE-04 task preservation | `evaluation-kit.txt` |
| `npm run check:research` | 0 | 13 shipped rows, 0 overdue as of 2026-12-20 (**5 rows fall due 2026-12-25 to 12-28**, see RELEASE-BLOCKERS G-4) | `check-research.txt` |
| `npm run test:emulator` | 0 | 58 checks (Auth + Firestore emulator) | `emulator.txt` |
| `npm run test:auth-emulator` | 0 | 40 checks (email verify, recovery, linking) | `auth-emulator.txt` |
| `npm run test:auth-browser` | 0 | 102 checks, 39 screenshots, 24 axe scans, en/fa/ps × phone/desktop | `auth-browser.txt` |
| `npm run test:ocr` | 0 | real OCR integration passed (PDF/image/manual recovery/privacy/no CDN) | `ocr.txt` |
| `npm run test:browser` | 0 | 15 cases (en/fa/ps × 320/390/768/1280/1440), axe, wall 209 s | `browser.txt` |
| `node --test tests/mission15-audit-regressions.test.js` | 0 | 23 pass / 0 fail | `mission15-regressions.txt` |
| `node --test` on main-merge trial `4b8a60a` | 0 | 1182 tests: 1177 pass, 0 fail | `npm-test-main-trial.txt` |

## Browser and route suites (combined candidate)

| Command | Exit | Result | Raw |
|---|---|---|---|
| `node verification/public-route-matrix.mjs` | 0 | 4 routes × 3 locales × 6 widths (320/390/768/1024/1280/1440), 72 screenshots, axe WCAG 2.2 AA, keyboard/reflow/reduced motion | `route-matrix.txt` |
| `node verification/account-dialog-focus.mjs` | **1**, then 0, 0, 0 | **Flaky.** The first run failed at `ps/1440 genuine keyboard focus outline visible` (focus was on an element with `outline: none`) while two production builds ran in parallel. Three reruns passed 6/6. See RELEASE-BLOCKERS N-4. | `account-dialog-focus*.txt` |
| `node verification/research-browser.mjs` | 0 | search, save, reload, export, clear, strict filters, mobile layout, axe; zero POSTs | `research-browser.txt` |
| `node verification/dashboard-browser.mjs` | 0 | passed | `dashboard-browser.txt` |
| `node verification/document-review-browser.mjs` | 0 | invalid files blocked before network; correction/rejection/acceptance, provenance, reload, deletion, duplicate guard, axe (en/fa/ps) | `document-review-browser.txt` |
| `node verification/document-library-browser.mjs` | 0 | `LIB-PRIVACY-NO-EXFIL`; regression passed | `document-library-browser.txt` |
| `node verification/document-preview-browser.mjs` | 0 | PDF/image preview consent gate (en/fa/ps) | `document-preview-browser.txt` |
| `node verification/plan-tasks-browser.mjs` | 0 | passed (desktop + mobile, 3 locales) | `plan-tasks-browser.txt` |
| `node verification/empty-plan-browser.mjs` | 0 | passed | `empty-plan-browser.txt` |
| `evidence/scripts/layout-sweep.mjs` (Mission 17) on candidate, `--axe` | 0 | 4 routes × en/fa/ps × **320/390/768/1024/1440/1920**: 0 axe WCAG 2.2 AA violations, 0 horizontal overflow, 1 visible h1, correct `lang`/`dir`, 0 page errors | `layout-sweep-candidate.txt` |
| same on RC baseline `60dfb04` (no axe) | 0 | baseline for the page-length and first-card comparison below | `layout-sweep-60dfb04.txt` |

## Independent audit regression scripts

The Mission 11 scripts were taken unchanged from the audit branch `claude/jolly-bohr-84w0q8` at `141ebd5` and copied to `evidence/scripts/`.

| Command | Exit | Result | Raw |
|---|---|---|---|
| `BURSYAR_ROOT=<repo> node --test independent-regressions.audit.mjs` | 0 | **21/21** (was 13/21 at #184's first head `76b1e78`, 6/21 at `60dfb04`) | `m11-independent.txt` |
| `BURSYAR_ROOT=<repo> node --test final-regressions.audit.mjs` | 0 | **7/7** FIN-01..07 | `m11-final.txt` |
| `node pr184-probes.mjs <repo>` | 0 | Probe table. Rows 2 and 6 show the two open items below. | `m11-pr184-probes.txt` |
| `node auth-probe.mjs <repo>` (Mission 17) | 0 | 10 synthetic token cases (see FINAL-RELEASE-AUDIT §4) | `auth-probe.txt` |
| `node consent-contrast-repro.mjs /tmp/dist-63508fc 63508fc` | **1** (expected) | PR #185 head: contrast violation reproduced in 4/6 cases | `contrast-repro-63508fc.txt` |
| `node consent-contrast-repro.mjs /tmp/dist-69a2bac 69a2bac` | 0 | PR #186 head: 0/6 cases | `contrast-repro-69a2bac.txt` |

## Measured Mission 16 effects (layout sweep, viewport height 844 px)

| Metric | `60dfb04` (RC) | `fc9d8cd` (candidate) |
|---|---|---|
| Home page height, en 390 / fa 390 / ps 390 | 13 495 / 13 576 / 13 971 px | 7 938 / 7 728 / 8 117 px (−41 to −43 %) |
| Home page height, en 1440 / fa 1440 / ps 1440 | 8 876 / 8 950 / 9 041 px | 5 150 / 5 261 / 5 423 px (−40 to −42 %) |
| `#/find` first scholarship card top, 390 px (en/fa/ps) | 1210 / 1198 / 1207 px (below the fold) | 506 / 522 / 503 px (card and title in the first viewport) |
| `#/find` first card in first viewport at 320 px | no (1313 px) | yes (563 / 520 / 520 px) |
| Filter drawer | not present | collapsed < 768 px, open ≥ 768 px, auto-open when a filter is active |

## CI status on GitHub (read 2026-12-20)

| Head | PR | Workflow runs | Result |
|---|---|---|---|
| `60dfb04` | #182 | 50539657627, 50539379838 (50539394069 browser cancelled, superseded) | all jobs success |
| `12cb3a1` / merge `c0b52e9` | #183 | 50555596538 / 50574498052 | all jobs success |
| `355a803` | #184 | 50575570758, 50575565445 | all jobs success |
| `63508fc` | #185 | 50584557612, 50584554810 | **browser failure** (color-contrast 3.91:1 on `#analysis-consent > .primary-link[type="submit"]`); others success |
| `69a2bac` | #186 | 50594323232, 50594320394 | all jobs success, including browser |

Amplify "Gen 3 preview" checks stayed `in_progress` on every head and are not counted.

## Not run, or not available here (not represented as passed)

- **Hosted Vercel and Render previews.** `*.vercel.app` and `onrender.com` are blocked by this sandbox. All browser evidence is local builds.
- **Live Firebase email delivery, Google OAuth popup, live Meta inference.**
- **Real screen-reader testing** (NVDA, JAWS, VoiceOver, TalkBack). See FINAL-RELEASE-AUDIT §7 for exact manual steps.
- **`npm run test:workspace`, `test:journey`, `test:live`, `release:check`, `rehearsal:smoke`.** They were not in the requested list, and `test:live` needs live services.
- **Native-speaker review.** The Dari and Pashto review in FINAL-RELEASE-AUDIT §7 is AI-assisted only.
