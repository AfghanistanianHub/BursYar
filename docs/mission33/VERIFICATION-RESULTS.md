# Mission 33 — Verification Results

Date: 2026-12-24 (UTC)
Baseline HEAD: `7269ecca44bbe1adf7513447f9b508fc5468906b`
Final source commit: `4616510ad8a528826aea0991d2e5283b9dcb3aee`
Branch: `work/mission32-final-release-candidate` (draft PR [#194](https://github.com/AfghanistanianHub/BursYar/pull/194))

Local environment: headless Ubuntu Linux cloud VM, Node v24.22.1, npm 11.19.1, Playwright 1.65.2 Chromium, Firebase CLI 15.34.1. Local Chromium runs used user-space extracted Chromium libraries, fontconfig and a portable JRE in `/tmp` because the VM image lacks those shared libraries; no repository dependencies or lockfile were changed for this workaround. CI runs on standard GitHub-hosted runners.

---

## 1. Required Regression Commands

All commands were run from the repository root on the Mission 33 tree. Results below are actual observed exits and check counts.

| Command | Exit | Observed result |
| --- | ---: | --- |
| `npm test` | 0 | **1281 tests, 1276 pass, 0 fail, 5 skipped**; includes 15 new `tests/mission33-remediation.test.js` tests and the research freshness gate |
| `npm run build` | 0 | Vite production build succeeded (~7.5 s; dist assets emitted) |
| `npm run test:evaluation` | 0 | 60 checks, `passed: true` (offline fixtures; no live semantic-model claim) |
| `npm run test:evaluation:kit` | 0 | 5 tests, 5 pass, 0 fail |
| `npm run check:research` | 0 | Every shipped row inside provenance window; nothing to re-read as of 2026-12-24 |
| `npm run test:auth-emulator` | 0 | Auth emulator email contract suite passed |
| `npm run test:auth-browser` | 0 | 102 checks, 39 screenshots, 24 axe scans; EN/FA/PS; phone + desktop; `passed: true` |
| `npm run test:auth-mission22-browser` | 0 | 37 checks, 20 screenshots; registration banner/remount, failed verification resend, server-authoritative pilot access, preview-host note; `passed: true` |
| `npm run test:mission27-browser` | 0 | 67 checks, 17 screenshots; Mission 27 hosted-functional saved-sync/erasure/password flows passed |
| `npm run test:mission31-browser` | 0 | 42 checks at 320 px in EN/FA/PS, including `prompt-auto-focus-heading`, Keep→Discard Tab order and visible focus ring |
| `npm run test:mission25-persistence` | 0 | `MISSION 25 BROWSER-PROCESS PERSISTENCE PASSED` |
| `npm run test:browser` | 0 | 15 cases across EN/FA/PS, `passed: true`, wall 300 s (parallel suite) |
| `npm run test:mission33-two-tab` | 0 | **54/54 checks pass**, 3 screenshots (new M28-D02 regression) |
| `npm run test:mission33-email` | 0 | **58/58 checks pass** in EN/FA/PS (new M28-D01 regression, real Auth emulator) |

Notes for exactness:
- `npm run test:browser` passed on the remediation tree before the final internal-audit polish commit; the full final-source CI workflow below re-ran the same browser job on `4616510` and passed.
- All other commands above were re-run after the final source polish (`npm test`, build, evaluation, kit, research, auth-emulator, auth-browser, auth-mission22-browser, mission27-browser, mission25-persistence, mission31-browser, mission33-two-tab, mission33-email).
- No existing assertion was removed or weakened. Existing source-pin tests (three `sendWithContinueFallback(` occurrences in `src/auth.js`, Mission 27 reconcile/watermark pins, Mission 22 notice shape) remain intact.

---

## 2. New Regression Proof (Baseline vs Fixed)

| Regression | Baseline `7269ecc` | Final source | Evidence |
| --- | --- | --- | --- |
| M28-D02 two-tab saved-state integrity | **exit 1; 53 checks, 34 pass, 19 fail** (silent loss of Tab 2's `kaust-2027` after stale Discard in EN/FA/PS; stale Keep not re-prompted; no auto-focus) | **exit 0; 54/54 pass** | [baseline JSON](evidence/raw/m28-d02-baseline-two-tab.json), [fixed JSON](evidence/raw/m28-d02-fixed-two-tab.json), [baseline screenshot](evidence/screenshots/baseline-en-after-stale-discard.png), [EN](evidence/screenshots/m33-en-reprompt-after-tab2-save.png)/[FA](evidence/screenshots/m33-fa-reprompt-after-tab2-save.png)/[PS](evidence/screenshots/m33-ps-reprompt-after-tab2-save.png) fixed screenshots, Mission 28 raw [repro](evidence/raw/mission28-d02-cross-tab-repro.json) |
| M28-D01 email recovery | **exit 1; `passed:false`** at the first localized failure assertion (old client showed `createdSentTitle`; no cooldown guidance); Mission 28 live evidence shows immediate fallback and `TOO_MANY_ATTEMPTS_TRY_LATER` | **exit 0; 58/58 pass** | [baseline JSON](evidence/raw/m28-d01-baseline-email.json), [fixed JSON](evidence/raw/m28-d01-fixed-email.json), Mission 28 raw [registration](evidence/raw/mission28-auth-registration.json) and [recovery](evidence/raw/mission28-verify-send.json) logs, [EN](evidence/screenshots/m33-en-verification-unauthorized-cooldown.png)/[FA](evidence/screenshots/m33-fa-verification-unauthorized-cooldown.png)/[PS](evidence/screenshots/m33-ps-verification-unauthorized-cooldown.png) cooldown screenshots |
| Prompt focus accessibility | Mission 28 observed `document.activeElement` on `#dashboard-title` when prompt appeared; new baseline script showed `BODY` (no auto-focus) | **42/42 checks at 320 px** including `prompt-auto-focus-heading` in EN/FA/PS | [Mission 31 320px JSON](evidence/raw/mission31-erasure-320.json) |

### Internal audit findings corrected before final source commit

An internal adversarial review of the remediation found and the team fixed: (1) guard in-memory cooldown lost when `setItem` throws while `getItem` returns `null` (now kept via `storageFailed`, with a unit regression); (2) cooldown timer not re-arming if it fired before `retryAfter` (now re-arms); (3) account-settings resend button re-enabled during cooldown (now stays disabled with a bounded re-enable timer); (4) guard state moved to origin-shared `localStorage` (sessionStorage/memory fallback) so unsupported-origin cache and cooldown apply across tabs; unused guard API removed.

---

## 3. Accessibility

- **Confirmed defect:** the dynamically shown erasure confirmation prompt did not receive keyboard focus; Mission 28 measured initial focus on `#dashboard-title` and the final-script baseline run measured `BODY`.
- **Smallest correction applied:** `src/student-dashboard.js` focuses `#dashboard-saved-reconcile-title` (`tabindex="-1"`, `preventScroll: true`) when the prompt appears or its snapshot/watermark key changes; unchanged renders keep existing focus restoration; leaving the saved view or changing account resets the state.
- **Verified automatically at 320 px in EN (LTR), FA (RTL), PS (RTL):** prompt fits viewport, no horizontal overflow, text direction correct, two accessible buttons, heading receives focus on arrival, Tab order Keep→Discard, visible focus ring (`outline: solid 2px`), no server write before choice. Raw report: [mission31-erasure-320.json](evidence/raw/mission31-erasure-320.json) (42/42 pass).
- **Not claimed:** manual VoiceOver/NVDA screen-reader approval (`M26-B04`) remains **NOT TESTED / OPEN**; automated checks do not substitute for human screen-reader review.

---

## 4. Dependency Audit (recorded for Mission 30)

`npm audit --json` at the final tree:
- Full dependency tree: **17 advisories** — 14 moderate, 2 high, 1 critical (packages: `@hono/node-server`, `archiver`, `archiver-utils`, `cross-spawn`, `exegesis`, `firebase-tools`, `gaxios`, `gcp-metadata`, `glob`, `google-gax`, `hono`, `minimatch`, `rimraf`, `semver`, `tar`, `ws`, `zip-stream`).
- Production dependencies (`npm audit --omit=dev`): **0 vulnerabilities**.
- No dependency upgrades or lockfile changes were made. `M28-SEC-01` remains assigned to Mission 30 independent security auditing.

---

## 5. GitHub Actions CI

Workflow: `BursYar web checks` (`.github/workflows/web-checks.yml`), triggered by push and pull request for the final source commit `4616510ad8a528826aea0991d2e5283b9dcb3aee`.

| Event | Workflow run | Run URL | Conclusion |
| --- | --- | --- | --- |
| `push` | `51513234794` | https://github.com/AfghanistanianHub/BursYar/actions/runs/51513234794 | success |
| `pull_request` | `51513241947` | https://github.com/AfghanistanianHub/BursYar/actions/runs/51513241947 | success |

| Job | Push job ID / conclusion | PR job ID / conclusion |
| --- | --- | --- |
| `verify` | `159199401508` / success | `159199424310` / success |
| `trafilatura-integration` | `159199401755` / success | `159199424373` / success |
| `docling-integration` | `159199401639` / success | `159199423910` / success |
| `presidio-integration` | `159199401183` / success | `159199424357` / success |
| `emulator` | `159199401525` / success | `159199424447` / success |
| `browser` | `159199401589` / success | `159199424419` / success |
| `macos-helper` | `159199401425` / success | `159199424457` / success |

The `emulator` job now runs `npm run test:mission33-email`; the `browser` job now runs `npm run test:mission33-two-tab`. Documentation/evidence changes were kept out of the source commit so CI on the final source tree was not cancelled by a docs push; the docs-only commit follows after this workflow completes.

---

## 6. Scope, Security and Translation Preservation

| Requirement | Status |
| --- | --- |
| Production/review isolation; no `bursyar-api`, production DB, production Firebase, or Vercel SSO changes | Preserved — no such changes made |
| Persistent SQLite storage; account authorization boundaries; student-owned tasks; evidence-grounded eligibility; server-authoritative evaluation clock; immutable unknown semantics; disabled unapproved Phase C rules | Unchanged |
| Existing EN/FA/PS localization | Reused existing keys; no new user-visible strings |
| `docs/TRANSLATION-REVIEW.json` | **317 pending rows, 0 approved**; no native-speaker approval claimed |
| Synthetic Mission 28 account permissions | Not modified or reactivated; no pilot access granted |
| No merge to `main`, no public deploy, no paid providers | Preserved |

---

## 7. Protected Preview and Remaining Blockers

- **Protected preview address:** `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app`
- **Observed 2026-12-24 04:56 UTC:** unauthenticated `GET /` returned `HTTP/2 302` to `https://vercel.com/sso-api?...` with `server: Vercel`, `strict-transport-security`, `x-frame-options: DENY`, `x-robots-tag: noindex`; SSO is active and was not bypassed. Authenticated preview contents and live Google OAuth/linking could not be verified in this non-interactive VM (`M26-B01`, `M26-B02`).
- **Remaining release blockers (owner/human):** `M26-B01` protected-preview SSO interactive smoke; `M26-B02` live Google OAuth popup/linking; `M26-B03` native-speaker review of 317 translation rows; `M26-B04` manual VoiceOver/NVDA screen-reader pass.
- **Delegated to Mission 30:** `M28-SEC-01` (17 dev-tooling advisories, 0 production) and independent release auditing.
- **Informational:** `M28-INFRA-01` production `bursyar-api` Cloudflare 429/cold-start observation from Mission 28 (not modified by this mission); Amplify preview `BRANCH_LIMIT_EXCEEDED` is an AWS quota limit unrelated to app code.

**Public release remains NOT AUTHORIZED.**
