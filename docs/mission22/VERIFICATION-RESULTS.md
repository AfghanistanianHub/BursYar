# Mission 22 Verification Results

All commands were run on `security/mission22-hosted-auth-remediation` at code commit `cba6f2a3f444b56cf54dbaa990ad607da8f7a325` with the final production build. Raw summaries are stored in `evidence/raw/`.

| Check | Result | Raw evidence |
| --- | --- | --- |
| `npm test` | 1204 tests: 1199 pass, 0 fail, 5 skipped; research gate 13 rows, 0 overdue | `raw/npm-test-summary.txt` |
| `npm run build` | Passed (`vite build`, 7.78s) | final build log, not committed |
| `npm run test:evaluation` | 60 checks, `passed: true` (live Meta verified false by design) | `raw/evaluation-summary.txt` |
| `npm run test:evaluation:kit` | 5 tests pass | `raw/evaluation-kit-summary.txt` |
| `npm run test:auth-emulator` | 40 checks pass | `raw/auth-emulator-summary.txt` |
| `npm run test:auth-browser` | 102 checks pass, 39 screenshots, 24 axe scans | `raw/auth-browser-summary.txt` |
| `npm run test:auth-mission22-browser` | 37 checks pass, 20 screenshots; EN/FA/PS, delayed responses, remount persistence, failed verification email + resend, server-authoritative enrollment, preview-host inline note | `raw/mission22-auth-browser-summary.txt` |
| `npm run test:ai-consent-browser` | 48 checks pass, 11 screenshots | `raw/ai-consent-browser-summary.txt` |
| `npm run test:emulator` | 58 checks pass | `raw/emulator-summary.txt` |
| `npm run test:workspace` | 32 workspace visual scenes pass | `raw/workspace-visual-summary.txt` |
| `npm run test:ocr` | `OCR REAL-INTEGRATION PASSED` (66 PASS lines) | `raw/ocr-summary.txt` |
| `node verification/account-dialog-focus.mjs` | Passed | `raw/account-dialog-focus.txt` |
| `node verification/public-route-matrix.mjs` | Passed: 4 routes × 3 locales × 9 widths = 108 screenshots, zoom 200, automated axe 2.2 AA checks | `raw/public-route-matrix-report.json` |
| `npm run test:browser` | 15 cases pass (3 languages × 5 viewports), parallel wall time 286s | `raw/browser-summary.txt` |
| `verification/auth-feedback-browser.mjs` | 24 localized sign-in feedback cases pass with simulated Firebase outcomes | `raw/auth-feedback-browser-summary.txt` |
| `verification/auth-linking-browser.mjs` | 36 linking and collision recovery checks pass | `raw/auth-linking-browser-summary.txt` |
| `verification/signed-out-browser.mjs` | Passed for `signedOut`, `notConfigured`, `offline` in EN/FA/PS | `raw/signed-out-browser-summary.txt` |
| `verification/dashboard-browser.mjs` | Dashboard browser checks passed | `raw/dashboard-browser-summary.txt` |

## Hosted verification (real Firebase + real Render backend)

| Check | Result | Raw evidence |
| --- | --- | --- |
| Hosted API verification | 18/18 checks passed against `afghanistanian-scholarships` and `https://bursyar-release-review.onrender.com` | `raw/hosted-api-verification.json` |
| Hosted browser verification | 17/17 checks passed on the production build served at a preview-style host with same-origin proxy to Render; 7 screenshots; 33 proxy requests; 0 page errors | `raw/hosted-browser-verification.json`, `evidence/hosted/` |

Hosted API checks confirmed: synthetic registration; verification email delivered to a disposable inbox; password reset email delivered; wrong credentials rejected; unverified `/api/me` returns `email_unverified` with `enrolled: false`; unverified `/api/profile` returns 403 `email_not_verified`; invalid/anonymous tokens return 401; verification oobCode applied; verified `/api/me` returns `closed_pilot` with `enrolled: false` and all capabilities `false`; verified `/api/profile` returns 403 `account_not_enrolled`.

Hosted browser checks confirmed the visible user journey with the real backend: registration banner visible without opening the account menu; loading state visible; verification email received and applied; Account verified followed by server refusal; sign-out; incorrect-credentials outcome; sign-in successful followed by not-enrolled; dashboard entry with account menu closed; sign-out.

## Not verified here

- Signed-in browser smoke of the Vercel preview itself: Vercel protection redirects both `/` and `/health` to `vercel.com/sso-api` (`302`). No bypass was created. Owner smoke steps are in [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md).
- Firebase Authorized domains console list: no console/admin access. Email/password works on the hosted project; Google on the preview host remains gated until the owner adds the exact preview hostname in Firebase and `VITE_AUTH_AUTHORIZED_HOSTS`.
- Remote GitHub Actions result for the new CI step: not awaited here; the step was added to the existing emulator job and the same command passed locally.
