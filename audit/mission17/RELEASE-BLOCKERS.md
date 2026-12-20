# Mission 17 — Release Blockers

Candidate: `fc9d8cd` (RC `60dfb04` + PR #184 `355a803` + PR #186 `69a2bac`). Severity: P0 = data or security exposure; P1 = false eligibility or broken core flow; P2 = production-reachable wrong result that fails closed, or a governance gate; P3 = polish.

## Blockers (must close before the combined candidate goes to `main` or production)

### B-1 (P2, production-reachable): the evaluation API passes no clock, so a valid future `testExpiry` hides an IELTS/TOEFL pass

- **Where:** `engine/http.js:181` calls `evaluateReviewedScholarship(scholarship, profile)` without `evaluationNow`. Since PR #184, `testExpiryCheck` (`engine/eligibility.js:152`) returns `unknown/evaluation_clock_unavailable` whenever a `testExpiry` is stored and no clock is given.
- **Who is affected:** any student who fills in the optional "Certificate expiry date as reported on your document" field (`src/profile-form.js`) or maps it from a document (`src/documents.js`). For example, an IELTS result valid until 2027-06 loses `met` on every IELTS/TOEFL rule.
- **Reproduced on the candidate** (`evidence/raw/m11-pr184-probes.txt`):
  - IELTS pass, declared future expiry 2030-01-01, no clock → `unknown evaluation_clock_unavailable`.
  - The same input with a clock → `met`.
  - Before PR #184 (`60dfb04`), the same input without a clock gave `met`.
- **Why it blocks:** it fails closed, so it is not a false `met`. But it silently degrades the product's core output for a common, honest input. It was reported on PR #184 (review section 4.1) and is still unfixed at `355a803`.
- **Fix:** pass an explicit server clock from `/api/evaluate`, as `evaluateReviewedScholarship(scholarship, profile, {evaluationNow: new Date().toISOString()})`. The production engine is deliberately clockless today; its deadline rule compares the submission time with the deadline and never reads "now". So there is no safe engine-only fix: without a clock, the engine cannot tell a future expiry from a past one. Ignoring a self-declared expiry when no clock is given would reopen a false `met` for an expired certificate.
  - Passing the server clock adopts RULE-10 question 1 (the server is the clock authority). That is the design the register itself describes, and the Mission 11 worksheet recommends approving it, but it is not yet owner-approved. **Record OWNER-DECISIONS D-10a first.**
  - With the clock: a declared future expiry keeps `met`; a declared past expiry gives `unknown/unverified_test_expiry`; a verified past expiry gives `not_met/test_score_expired`, as RULE-05's fail-closed default already describes.
  - If the owner declines D-10a, the alternative is to keep `unknown`. In that case the profile form and the result copy must explain that an entered expiry date makes language results unknown, so students are not misled.
- **Gate:** a regression test through `createInferenceServer` → `/api/evaluate` asserting that a declared future expiry keeps `met` and a verified past expiry never yields `met`. Then rerun `npm test` and the Mission 11 scripts (21/21, 7/7).

### B-2 (P2, governance): owner visual acceptance of the Mission 16 composition

- **What:** PRs #185/#186 change the approved homepage composition. Page length drops about 40 %, the workbench is reordered to put documents first, the research filters move into a drawer, and a dialog close button is added.
- **Why it blocks:** the owner's standing rule (project record, 2026-12-13) is that the approved design is frontend `b051a8f` and that visual differences are reported before merging. Mission 16's own docs record owner visual review as pending.
- **Evidence for the owner:**
  - `evidence/screenshots/` holds RC `60dfb04` and candidate `fc9d8cd` side by side at 390 and 1920 px for home and find, in en/fa/ps.
  - The reference screenshots of `b051a8f` are in the project's `approved-reference-b051a8f/` folder.
- **Gate:** the owner records "Mission 16 composition accepted" (name, date) on PR #186. Nothing technical blocks.

### B-3 (P3 copy, cheap): two new Mission 16 strings are ungrammatical

These are AI-assisted findings, not native-speaker approval.

- **Dari** `workbench.noDocsNote` (`src/home-copy.js`): "…شواهد **موجودنبوده** صادقانه نامشخص می‌مانند." The word is a non-word (missing space and wrong verb form).
  - Suggested: "هنوز سند آماده ندارید؟ می‌توانید پروفایل خود را دستی وارد کنید؛ شواهدی که ندارید صادقانه «نامشخص» نشان داده می‌شوند."
- **Pashto** `workbench.noDocsNote`: "…**نشت شواهد** به په رښتیني ډول نامعلوم پاتې شي." «نشت» is not standard here.
  - Suggested: "…هغه شواهد چې نه یې لرئ، په رښتیا سره «نامعلوم» ښودل کېږي."
- **Gate:** correct both strings, then rerun `npm test` (the copy tests) and `node verification/public-route-matrix.mjs`. A native-speaker sign-off is recommended (OWNER-DECISIONS D-15).

## Release-day gates (operational, not code defects)

- **G-1:** CI green on the final integration head: verify, emulator, browser, docling, trafilatura, presidio, macos-helper.
- **G-2:** Deploy the Render backend **before** the Vercel frontend. The candidate frontend reads the new `/api/me` capabilities `savedScholarships` and `qualification`. Render does not auto-deploy.
- **G-3:** After the Render deploy, run the hosted smoke test:
  - an unverified email/password account gets `403 email_not_verified`;
  - a verified account without the pilot claim gets `403 account_not_enrolled`;
  - Google sign-in works;
  - `/health` reports the new backend SHA.
- **G-4:** Research freshness. Five shipped rows fall due inside the release window:
  - `sfu-communication-phd-2027` on 2026-12-25;
  - `auw-bachelor`, `uts-twente-2027`, `adb-jsp` and `radboud-2027` on 2026-12-28.
  - `npm test` fails once any row is overdue. Re-read those sources or release before 2026-12-25, and rerun `npm run check:research` on release day.

## Non-blocking findings (track, do not hold the release)

- **N-1 (P2, latent, needs an admin action to exploit): the provider check is a denylist, not an allowlist.** On the candidate, a token carrying the pilot claim is **allowed** in three cases: `google.com` with `email_verified:false`, `github.com` unverified, or a `custom` provider (`evidence/raw/auth-probe.txt`). Only `anonymous` and `phone` are refused, and the email check applies only to `password`.
  - Exploiting this needs an administrator to grant the pilot claim to such an account, or a non-Google provider to be enabled in Firebase.
  - Recommendation (code, not a production setting): allow only `google.com` and `password`, and require `email_verified === true` for both. The owner should confirm in the Firebase console that only Google and Email/Password are enabled.
- **N-2 (P3, latent): day aggregation in `work_experience`.** For verified, complete histories, `totalDays ≥ minimum × 31` gives `met` across separate jobs; two 16-day jobs meet 1 month (`m11-pr184-probes.txt`). This is unreachable in production: no catalog, compiler or profile path emits `work_experience`, and the PR #184 guard test passes. It needs an owner decision under RULE-09 (D-09) before the rule is ever wired.
- **N-3 (P3): the PR #186 contrast fix is targeted.** It removes interpolation only on `#analysis-consent > .primary-link[type="submit"]`. Every other `.site :is(button,.primary-link,.button)` still transitions background and color over 0.22 s (`src/design-system.css:135`), so any test that runs axe within 0.22 s of a disabled→enabled change can hit the same transient false positive. This is not a user-facing WCAG failure, because steady states pass.
  - Optional hardening: drop `background`/`color` from that shared transition, or make the test wait for `getAnimations()` to finish before axe. Do not weaken axe.
- **N-4 (P3, test flake): `verification/account-dialog-focus.mjs` step 6 is timing-sensitive.** It presses Tab right after `#/find` renders, so focus can land before route focus settles. It failed 1 of 4 runs under CPU load. It is not in any CI workflow, so it blocks nothing.
  - Fix: wait for `.is-route-focus` to be applied, or for `document.activeElement` to equal `#bx-workbench-title`, before pressing Tab.
- **N-5 (P3): axe returns `incomplete` (needs review), not pass, for color contrast on some Pashto/Dari text.** In the frozen-transition reproduction, PS cases had the same colors as EN/FA but axe did not decide them. The automated contrast check is weaker in Arabic-script locales, so a manual contrast spot-check in ps is part of the screen-reader session (FINAL-RELEASE-AUDIT §7).
- **N-6 (P3): mixed digit systems in RTL.** The hero card counter and the story thread counter render Latin "1 / 4" and "1/6" (`dir="ltr"` added in #186), while nearby counts use Eastern Arabic digits ("۳ بیاکتنې شوې", "۱۳"). Pick one convention per locale (D-15).
- **N-7 (P3): Iranian-Persian terms in the Dari UI.** "پیشخوان" (dashboard) and "ناوبری" (navigation) are Iranian usage; Afghan Dari more commonly uses «داشبورد» and «رهنمایی». They are used consistently, so this is a terminology choice for the native reviewer (D-15), not an error.
- **N-8 (P3): `email_verified` is read from the ID token,** so a token issued before an email change stays valid for up to 1 hour. Carried over from the PR #183 review.
- **N-9 (info): Chromium 158 here vs 159 in CI,** and no hosted-preview run. CI on `69a2bac` (Chromium 159) is green, which covers this gap for the PR heads.
