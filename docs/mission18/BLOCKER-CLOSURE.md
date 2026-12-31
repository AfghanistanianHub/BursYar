# Mission 18 — Blocker Closure

- **Candidate code commit:** `c1849d912493fae04d23f910e343583603c7287b` on `work/mission18-release-ready-2026-12-20`
- **Date:** 2026-12-20
- **Source audit:** Claude Mission 17 (`audit/mission17`), candidate `fc9d8cd`

| Blocker | Status | Evidence |
|---|---|---|
| B-1 — authoritative server clock | **Closed** | D-10a approved; implementation and API tests below |
| B-2 — visual approval | **Closed** | D-14 approved; accepted composition preserved; browser suites |
| B-3 — Dari/Pashto copy | **Closed** (native review pending under D-15) | Owner-provided strings in `src/home-copy.js`; copy and browser checks |
| N-4 — timing-sensitive account-dialog focus test | **Closed** | Deterministic wait fix; 10/10 consecutive runs |

## B-1 — Authoritative server clock (closed)

**Approval:** D-10a approved by the owner on 2026-12-20 (see [OWNER-APPROVALS.md](OWNER-APPROVALS.md)).

**Problem:** Before Mission 18, `POST /api/evaluate` called `evaluateReviewedScholarship(scholarship, profile)` with no clock. PR #184 made a stored `testExpiry` evaluate to `unknown/evaluation_clock_unavailable` without a clock, so a student with a valid future test expiry lost `met` on IELTS/TOEFL rules.

**Change (`engine/http.js`, commit `f535dd7`):**

- `serverEvaluationNow(clock)` normalizes a valid server `Date` to second-precision UTC (required by the engine's `isoClock`) and returns `null` for an invalid or missing clock.
- `createInferenceServer` accepts an injectable server-side `evaluationClock = () => new Date()`. Production uses the real server time; only tests inject a fixed clock.
- `/api/evaluate` calls `evaluateReviewedScholarship(scholarship, profile, {evaluationNow: serverEvaluationNow(evaluationClock)})`.
- The request body cannot supply or override the clock; only the explicit third argument reaches the deterministic engine.
- Deadline and submission-receipt semantics were not changed. No gated V4 transition was enabled.

**Deterministic API regression coverage:** `tests/mission18-evaluate-clock.test.js` uses `createInferenceServer` → `POST /api/evaluate` for all nine required cases:

| Required case | Tested behavior |
|---|---|
| Declared future expiry with otherwise satisfactory evidence → `met` | `testExpiry: '2030-01-01'` with IELTS pass → `met`, summary `met` (also with the default production clock and a request-supplied `evaluationNow` of 2020 ignored) |
| Verified past expiry → `not_met` | Verified `testExpiry: '2025-01-01'` → `not_met`, reason `test_score_expired` |
| Unverified past expiry → `unknown` | Declared `testExpiry: '2025-01-01'` → `unknown`, reason `unverified_test_expiry` |
| Missing necessary evidence → `unknown` | Missing language test → `unknown`, reason `missing_language_test` |
| Missing or invalid evaluation clock → `unknown` where required | `evaluationClock` returning `null`, invalid `Date`, or a non-Date string → `unknown`, reason `evaluation_clock_unavailable` |
| Invalid timezone → `unknown` | Rule with `anchorTimezone: 'Mars/Olympus'` → `unknown`, reason `unsupported_validity_window` |
| Unresolved timezone boundary → `unknown` | Evaluation instant on a validity boundary → `unknown`, reason `unresolved_validity_timezone` |
| Future-dated test evidence → `unknown` | Test dated after the server evaluation clock → `unknown`, reason `future_test_date` |
| Deadline receipts preserved | Early receipt `met`; late receipt `not_met`; wrong programme `unknown`; missing receipt `unknown` |

The file has five `test()` cases: (1) declared/unverified/missing/future-test/invalid-timezone cases, (2) default server clock and request-clock rejection, (3) unresolved boundary plus missing/invalid clocks, (4) verified past/future expiry and deadline receipts, (5) production catalog guard (work-experience routing, pathway routing, conditional admission and application rounds remain disabled). `npm test` passes.

**Historical probe note:** Mission 17's `pr184-probes.mjs` direct-engine probe still reports `unknown/evaluation_clock_unavailable` for a future declared expiry with no clock. That is correct engine behavior by design: the deterministic engine has no implicit clock. The API-level regression above proves that the production path now passes the server clock and returns `met`.

## B-2 — Visual approval (closed)

**Approval:** D-14 approved by the owner on 2026-12-20 (Mission 16 composition accepted as the new visual baseline).

**Preserved:** brand identity and tokens; shorter homepage; first scholarship card visible in the first viewport at 320–1920 px in all locales; progressive filter drawer closed below 768 px and open at/above 768 px; document-first workbench; account dialog keyboard behavior; RTL/LTR refinements; PR #186 consent-button contrast fix. No redesign was introduced in Mission 18.

**Evidence:** `layout-sweep.mjs dist candidate --axe` passed 18 locale/width cases (320–1920 px) with 0 axe violations, 0 overflow, one `h1` per page, no page errors, and the expected drawer state. `public-route-matrix.mjs` rendered 4 routes × 3 locales × 6 widths (72 screenshots). Mission 17 contrast reproduction passed with 0/6 violations. Browser suites are listed in [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md).

## B-3 — Language corrections (closed; native review pending)

**Approval:** D-15 approved with the native-review requirement. The corrections are AI-assisted owner-approved draft copy, not native-speaker approval.

**Change (`src/home-copy.js`, commit `f535dd7`):** `workbench.noDocsNote` replaced with the exact owner-provided Dari and Pashto strings, and the English source remains semantically equivalent:

- English: missing evidence stays honestly marked as unknown; manual profile entry remains available.
- Dari: `هنوز مدرکی آماده ندارید؟ می‌توانید اطلاعات پروفایل خود را دستی وارد کنید. مواردی که برای آن‌ها مدرک ندارید، «نامشخص» باقی می‌مانند.`
- Pashto: `لا مو اسناد نه دي چمتو کړي؟ کولای شئ د خپل پروفایل معلومات په لاسي ډول ثبت کړئ. هغه موارد چې اسناد ورته نه لرئ، «نامعلوم» پاتې کېږي.`

None of the three strings implies ineligibility. Copy tests (`npm test`), RTL/LTR rendering and the public route matrix passed. No other genuine translation defect needed a code change. Native-speaker review remains in the manual acceptance gates; N-6 (mixed digit systems) and N-7 (Iranian-Persian terms) are reviewer notes, not Mission 18 edits.

## Small accessibility hardening

### Account-dialog focus test (N-4) — closed

**Root cause:** after Escape, the native dialog closes and the test's `toBeFocused()` check can pass on native focus restoration before the queued dialog `close` event runs. The `close` handler closes the details and focuses the account summary. If the route changes in that gap, the late close event steals focus from `#bx-workbench-title`, fires `blur`, and clears `.is-route-focus`.

**Fix (`verification/account-dialog-focus.mjs`, commit `c1849d9`):**

- Change the hash in the current document so the real `hashchange` route handler runs (a fresh load intentionally skips route focus).
- Wait for the queued close handler's observable state (`details.account` no longer open) before changing the route.
- Wait for `#bx-workbench-title` to be visible, have `.is-route-focus`, and be focused before pressing Tab.

No assertion was weakened and no arbitrary delay was added. The test asserts that `.is-route-focus` clears on Tab and that the next genuine keyboard focus outline is at least 2 px. It passed 10/10 consecutive runs on the final code (`en`/`fa`/`ps` × 390/1440).

### Shared color transitions (N-3)

Mission 17's targeted contrast regression was reproduced with 0/6 violations on the candidate. No further reproducible contrast defect was found in Mission 18, so the shared 0.22 s foreground/background transition was not changed. It remains a follow-up hardening item (do not weaken axe tests).

### Screen reader

Real screen-reader testing is unavailable in this environment. The exact manual procedure from Mission 17 (`FINAL-RELEASE-AUDIT.md` §7) remains pending as an owner acceptance gate, including the ps/fa manual contrast spot-check (N-5).

## Research freshness (G-4) — verified

All five rows due between 2026-12-25 and 2026-12-28 were genuinely re-read from their official sources on 2026-12-20 UTC before any timestamp changed:

| Row | Source re-read | Result |
|---|---|---|
| `sfu-communication-phd-2027` | https://www.sfu.ca/communication/students/future-students/phd/how-to-apply.html | No requirement or deadline change; deadline `2027-01-15` |
| `auw-bachelor` | https://asian-university.org/admissions/ | Admissions open; no deadline printed; deadline stays `null` |
| `uts-twente-2027` | https://www.utwente.nl/en/education/scholarship-finder/university-of-twente-scholarship/ | No change; deadline `2027-04-01` |
| `adb-jsp` | https://www.adb.org/work-with-us/careers/japan-scholarship-program | No change; deadline stays `null` |
| `radboud-2027` | https://www.ru.nl/en/education/scholarships/radboud-scholarship-programme | No requirement or deadline change |

`lastCheckedAt` moved to `2026-12-20` only after comparison. The ledger now has 13 records (adds `auw-bachelor` and `radboud-2027` and updates `sfu`, `uts`, `adb`), and `tests/research-monitor.test.js` uses ledger date 2026-12-20 with the 13-record expectation. `npm run check:research` exits 0 with 13 rows and 0 overdue. Sources remain official-page reads with AI assistance, not human verification; the exact limitations and provenance are in [RESEARCH-RECHECK-2026-12-20.md](../RESEARCH-RECHECK-2026-12-20.md).

## Security gates retained

- Unverified password account → `403 email_not_verified`.
- Verified account without the pilot claim → `403 account_not_enrolled`.
- Anonymous and phone authentication → denied (`401`).
- Authorized Google and authorized verified password sign-in → allowed.
- Account isolation, deletion, saved scholarship synchronization, document recovery/privacy and export behavior → covered by emulator/auth/browser suites.
- No student data became publicly accessible.
- Residual N-1 (provider denylist instead of allowlist; unverified Google/GitHub/custom providers) is a separately tracked hardening item (D-16), not changed here.
- No Firebase provider configuration or production setting was changed.

## Remaining non-blocking follow-ups

- **N-1 / D-16:** replace provider denylist with allowlist (`google.com`, `password`, both requiring `email_verified === true`) after owner approval; confirm Firebase console providers.
- **N-2 / RULE-09:** day aggregation across separate jobs for `work_experience`; unreachable in production, needs owner decision before wiring.
- **N-3:** shared button/background-color transition can race with axe immediately after a state change; steady-state contrast is valid.
- **N-5:** axe returns `incomplete` for some ps/fa contrast cases; manual spot-check in screen-reader session.
- **N-6 / N-7:** RTL digit convention and Iranian-Persian terminology for native reviewer.
- **N-8:** `email_verified` from ID token can lag an email change by up to one hour.
- **N-9:** local Chromium 159.0.8154.6 matches CI's 159; hosted-preview run still unavailable (see [RELEASE-CANDIDATE.md](RELEASE-CANDIDATE.md)).
