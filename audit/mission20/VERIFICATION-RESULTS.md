# Mission 20 — Verification results

Environment: Linux sandbox, Node v24.24.0 (nodejs.org tarball, SHA-256 checked), npm `ci` from the unchanged lock file, Playwright 1.65.2 with the preinstalled Chromium build, local Java with Firebase emulators (`demo-bursyar`). Everything ran on `af4df23` unless marked otherwise. Raw logs are in `evidence/raw/`.

## Phase A

| Step | Result |
|---|---|
| Archive SHA-256 | match (`archive-sha256.txt`) |
| `sha256sum -c SHA256SUMS.txt` | 188/188 OK (`archive-sha256sums-check.txt`) |
| `git bundle verify` | OK, requires `fbf4ab6` |
| Ancestry, patch and file equivalence | see `phase-a-recovery.txt` |

## Core

| Command | Exit | Result | Baseline `fbf4ab6` |
|---|---|---|---|
| `npm test` | 0 | 1,191 tests, 1,186 pass, 0 fail, 5 skipped; research gate 13 rows, 0 overdue | 1,187 / 1,182 / 0 / 5 (run here) |
| `npm run build` | 0 | built | built |
| `npm run test:evaluation` | 0 | 60 checks, `passed:true` | — |
| `npm run test:evaluation:kit` | 0 | 5/5 | — |
| `npm run release:check` | 0 | `passed:true`, frontend row `af4df23`; backend not given (bookkeeping only) | — |

Skipped tests, the same 5 on both commits: real Presidio ×2, Crawl4AI, Docling ×2. They need optional local tools that are not installed, and they are not related to this change.

## Browser and emulator suites

| Command | Exit | Result |
|---|---|---|
| `npm run test:browser` | 0 | 15 cases, 239 s |
| `npm run test:auth-emulator` | 0 | 40 checks |
| `npm run test:auth-browser` | 0 | 102 checks, 39 screenshots, 24 axe scans |
| `npm run test:emulator` | 0 | 58 checks |
| `npm run test:workspace` | 0 | 32 scenes |
| `npm run test:ocr` | 0 | OCR real integration passed |
| `verification/public-route-matrix.mjs` | 0 | 72 screenshots, 4 routes × 3 locales × 6 widths |
| `verification/signed-out-browser.mjs` | 0 | signedOut, notConfigured, offline × en/fa/ps |
| `verification/account-dialog-focus.mjs` | 0 | en/fa/ps × 390/1440 |
| `verification/dashboard-browser.mjs` | 0 | passed |
| `verification/document-review-browser.mjs` | 0 | passed |
| `verification/document-library-browser.mjs` | 0 | passed, no off-origin writes |
| `verification/document-preview-browser.mjs` | 0 | consent gate passed en/fa/ps |
| `verification/document-production-gate-browser.mjs` | 0 | passed (PROD-NOTICE still the limits note) |
| `verification/plan-tasks-browser.mjs` | 0 | passed |
| `verification/empty-plan-browser.mjs` | 0 | passed |
| `verification/research-browser.mjs` | 0 | passed |
| `verification/animation-accessibility.mjs` | 0 | passed |

The browser runs logged `ECONNREFUSED 127.0.0.1:8080` lines. Those come from the Vite proxy while the suites stub the backend, and they also appear on the baseline. Three attempts to reach `firebase-public.firebaseio.com` were refused by the sandbox proxy. That is the Firebase CLI's update check, and no suite depends on it.

## Mission 17 audit scripts re-run (reused unchanged)

| Script | Exit | Result |
|---|---|---|
| `independent-regressions.audit.mjs` | 0 | 21/21 |
| `final-regressions.audit.mjs` | 0 | 7/7 |
| `pr184-probes.mjs` | 0 | output byte-identical to `fbf4ab6` |
| `auth-probe.mjs` | 0 | output byte-identical to `fbf4ab6` |
| `consent-contrast-repro.mjs` | 0 | 0 of 6 contrast violations |

## Mission 20 visual probes (both builds)

| Script | Coverage | Result |
|---|---|---|
| `layout-sweep.mjs --axe` | 18 cases (en/fa/ps × 320/390/768/1024/1440/1920), 4 routes | 0 failed checks on both builds |
| `m20-probe.mjs` | 27 cases (9 widths × 3 locales) on home, find (filters open), check and prepare; axe on find, check and prepare; quick-alt click and Back; 200% zoom at 1024/1440; nav at 320/390 | 0 overflow, 0 page errors, 0 axe violations on `af4df23`; differences listed in the audit |
| `m20-url.mjs` | `#source-url` scroll after typing and blur, en/fa/ps × 320/390 | same on both builds; scroll starts at 0 after blur |
| `m20-select.mjs` | contrast of filter selects (axe "incomplete") | `#1A1A1A` on `#FFFEFB`, about 17:1 |

## Not run, and why

- Hosted preview smoke and live Google sign-in: `*.vercel.app` and `onrender.com` are not reachable from this sandbox, and no hosted build of `af4df23` exists.
- Real screen readers: none available in this environment.
- Native-language review: needs a fluent human reader.
- GitHub CI: it runs once the branch is pushed. No PR was opened, because the brief says not to integrate.
