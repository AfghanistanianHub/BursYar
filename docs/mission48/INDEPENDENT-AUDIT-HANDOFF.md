# Mission 48 — Independent Audit Handoff

- **Handoff date:** 2026-12-27
- **Repository:** `AfghanistanianHub/BursYar`
- **Work branch:** `freebuff/bff9ce68e1ab45694c2ac88c`
- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Implementation/test candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
  (initial implementation `1d64b158932b9f6eb972c35ec4bafa858caad945`; single independent audit ran
  on `7d919b2c13eb0494db87c3fa3ec313413ad0e9fb`, and its actionable findings were fixed in `a23e…`).
- **Documentation commit:** the commit immediately following `a23e2db0…` that updates
  `docs/mission48/*`; use `git rev-parse HEAD` for the exact audit-time HEAD. Hosted/CI evidence
  must cite the exact pushed SHA; no second Mission 48 audit is planned.
- **OCR clearance reference:** `1c707bf1a1fe4bfe368de00a3ca4f7fa2af66e13/audit/mission42/FINAL-OCR-CLEARANCE-ff7f45a.md`
  (still tied to `ff7f45a…`).

## 1. What changed

56 paths in the implementation commit:

- **New auth helpers:** `src/auth-operation.js`, `src/auth-linking.js`, `src/auth-registration.js`.
- **Auth client implementation:** `src/auth.js`, `src/auth-host.js`, `src/auth-email.js`,
  `src/auth-status.js`, `src/auth-copy.js`, `src/auth-feedback.js`, `src/account-panel.js`,
  `src/account-security.js`, `src/sign-in-action.js`, `src/main.js`.
- **Backend provider policy:** `engine/auth.js`; provider fixtures updated across API/engine tests
  so legitimate test tokens declare `google.com`.
- **Environment contract and validator:** `config/auth-environments.json`,
  `scripts/validate-auth-environment.mjs`, `vercel.json`, `.env.example`, `package.json`,
  `.github/workflows/web-checks.yml`.
- **Tests:** new `tests/mission48-auth-reliability.test.js` (18 tests) and
  `tests/mission48-environment.test.js` (9 tests); intentional expectation updates in Mission 22/32/
  33/34/41/42/auth-host/release-copy tests; fixtures in listed API/engine tests.
- **Localization registry:** `docs/TRANSLATION-REVIEW.json`, `scripts/mission31-localization-audit.mjs`,
  regenerated `docs/mission31/*` worksheets (401 pending rows; no human approval).
- **Browser verification script expectations updated:** `verification/auth-feedback-browser.mjs`,
  `verification/mission33-email-delivery-browser.mjs` (could not execute in VM; Chromium missing
  `libglib-2.0.so.0`).
- **Docs:** all 13 deliverables under `docs/mission48/`.

Explicitly **not changed**: Admin Studio, Research Studio, OCR pipeline, eligibility rules/unknown
semantics, Firebase rules/configuration, production storage/database, DNS, Vercel protection,
`render.yaml`, or `RELEASE.md`. No push, merge to `main`, public publish, or deployment occurred.

## 2. Local verification summary (observed)

| Check | Result |
|---|---|
| `npm test` | PASS (final after audit fixes): 1486 tests, 1481 pass, 0 fail, 5 skipped, duration ~48.0 s; includes research gate. |
| `npm run test:mission48` | PASS 27/27 (including post-audit linking and staging-rewrite regression tests). |
| Focused auth/release/localization node tests | PASS 89/89 pre-audit baseline; post-audit focused auth set PASS 103/103. |
| `npm run validate:auth-env` static | PASS: 113 checks, 2 owner actions (staging/preview Firebase configuration). |
| Deployment-mode validator (`--env production/staging/preview/local`) | Exit 1 fail-closed in local workspace (missing env vars / separate Firebase config); alignment/drift tests pass in Mission 48 suite. |
| `npm run build` | PASS (`✓ built in 5.75s`). |
| `npm run release:check` | PASS at `a23e2db0…` after fetching `origin/main`; clean tree, hostname agreement, research freshness, build stamp HEAD, rehearsal four scenarios pass. `RELEASE.md` untouched. |
| `npm run test:evaluation` | PASS 60 checks (fixture/offline mode, not live model accuracy). |
| `npm run test:evaluation:kit` | PASS 5/5. |
| `npm run localization:audit` | PASS: 401 pending, 0 placeholder drift, 12/12 patches, 0 unregistered. |
| `npm run check:research` | PASS: 13 rows, 0 overdue as of 2026-12-27. |
| `npm audit --omit=dev` | PASS: 0 vulnerabilities. |
| `npm run test:auth-emulator` | PASS 40 checks, synthetic accounts only, `liveFirebaseVerified:false`, `linking:"merged_by_firebase"`. |
| `npm run test:emulator` | NOT RUN (environment): Firestore emulator needs Java (`Could not spawn 'java -version'`). |
| Browser suites (`test:browser`, `test:auth-browser`, `test:auth-mission22-browser`, `test:mission33-email`, focused auth browser scripts, Mission 24/27/31/33/38/39/40/41/42/OCR browser suites) | NOT RUN (environment): Chromium fails launch missing `libglib-2.0.so.0`; WebKit unavailable. |
| Hosted acceptance (30 rows) | NOT RUN: preconditions unmet. |
| CI on GitHub | NOT RUN: branch not pushed; deployment safety not verified; no run IDs. |

Full command table and exact outputs summary: `docs/mission48/REGRESSION-RESULTS.md`.

## 2a. Single independent audit outcome and fixes

The one required independent audit reviewed HEAD `7d919b2…` and reported four actionable
correctness gaps, all fixed in `a23e2db…`:

1. **Google/password linking race:** `onAuthStateChanged` could fire before
   `signInWithEmailAndPassword` resolved and cleared the pending credential. Fixed with
   `pendingGoogleLink.accountChanged(user, lastUid)`, signed-in-account email consumption, and a
   behavioral test simulating listener-before-promise ordering plus mismatch/sign-out/partial cases.
2. **Fail-open account binding:** uid-bound notice/capability helpers returned true when the
   account was null/partial. Fixed to require `account.uid === entry.uid`; tests cover signed-out,
   `undefined`, empty-object, and partial-account cases.
3. **Validator staging contradiction:** auth rewrites were restricted to the production host,
   blocking owner OA-04 staging activation. Fixed to allow only active, configured, non-emulator
   HTTPS contract hosts targeting their own authDomain; a new test proves valid staging rewrites
   pass while production-targeted, unknown-host, or missing rewrites fail.
4. **Preview dead-end link:** preview guidance offered the pending staging URL. Removed; preview
   has no recovery link while staging is unconfigured; tests/docs updated.

The audit's design/duplication suggestions (single host-policy generator, presenter refactor,
doc shortening) were not required for correctness and were left as future cleanup; they do not
change the verification boundary below. No second audit was requested, per the Mission 48 brief.

## 3. Focused review asks

Please audit against the Mission 48 brief, especially:

1. **Truthfulness of claims:** no PASS for hosted, browser, real OAuth, real inbox, CI, or
   physical-device checks; NOT RUN clearly recorded; no human translation approval claimed;
   independent OCR clearance not overstated.
2. **Backend authorization:** explicit provider allowlist, missing/unsupported provider 401,
   verified-email/enrollment/review/production isolation not weakened; no public-beta activation.
3. **Registration and email lifecycle:** outcomes 1–7 separated; no duplicate account on retry;
   enumeration protection; no passwords/OAuth credentials/action tokens in localStorage or logs;
   origin/continue rejection distinct from quota; Mission 33 cooldown + continue fallback preserved
   (exactly 3 `sendWithContinueFallback(` call sites; `src/auth.js` surface exports unchanged).
4. **Google OAuth architecture:** same-origin `/__/auth*` proxy correctness, host-gated rewrites,
   CSP (no wildcard), preview/local fail-closed/hidden Google, staging never routed to production,
   OAuth callback/cookie/security guidance, no instruction to weaken browser privacy.
5. **State machine/concurrency:** operation gate holds until settlement; late timeout success
   rendered; stale mount/operations ignored; notices/action messages/capability/security actions
   UID-bound; account switching clears stale private UI; no blank/infinite spinner paths.
6. **Linking integrity:** both orders, one UID, pending credential TTL/single-use/clear rules,
   membership/ownership proof, no email-string merge, no cross-account data movement.
7. **Environment contract:** staging/preview `owner_action_required` null Firebase prevents
   production contamination; planned public domains inactive; validator fail-closed and
   secret-safe; CI release gate configured; deployment-mode validator behavior documented.
8. **Regression quality:** tests assert real behavior, no weakened assertions; updated fixtures/
   counts are justified; Mission 42/OCR baseline untouched; 5 skipped tests are pre-existing
   conditional skips not caused by weakened Mission 48 assertions.
9. **Strict constraints:** no merge to main, no publish/provider/DNS/Vercel protection/storage/
   Admin/Research/OCR/eligibility changes, no paid services.

## 4. Open limitations / blockers for hosted acceptance

- Staging/preview Firebase project/authDomain are unknown; owner must configure separate
  non-production Firebase, Vercel env/rewrites, Render/storage alignment, and keep protection on.
- CI NOT RUN because deployment safety could not be confirmed; do not push until owner confirms
  protected-preview-only deployment. No CI run IDs exist.
- Browser/WebKit execution and Firestore emulator could not run in this VM; must run in CI or an
  environment with Chromium/WebKit dependencies and Java.
- Phase 14 all 30 rows NOT RUN; needs independent review, green CI, owner deployment authorization,
  synthetic identities/test inboxes, and approved staging.
- Mission 42 open items remain: C42-09, multilingual GPA conflict feedback, JPEG dimension guard
  edge, translation registry human review, M42-07 physical-device verification.

## 5. Reviewer verdict (to be completed by independent auditor)

- **Auditor:**
- **Reviewed SHA/HEAD:**
- **Date:**
- **Findings (severity, file, evidence):**
- **Verdict:** PENDING
- **Conditions / required fixes before hosted deployment:**
