# Mission 48 — Independent Audit Handoff

- **Handoff date:** 2026-12-27 (updated after Mission 48B controlled integration)
- **Repository:** `AfghanistanianHub/BursYar`
- **Work branch:** `freebuff/bff9ce68e1ab45694c2ac88c` (the only branch pushed; no merge to
  `main` or the staging-bound base branch; PR #203 was not merged or edited)
- **Baseline SHA:** `ff7f45ac32bf2879ed6b0fa9d79ed7c6c2d47c28`
- **Implementation/test candidate SHA:** `a23e2db0a174c52a5d728ce1d183f4d98a118098`
  (initial implementation `1d64b158932b9f6eb972c35ec4bafa858caad945`; single independent audit ran
  on `7d919b2c13eb0494db87c3fa3ec313413ad0e9fb`, and its actionable findings were fixed in `a23e…`).
- **Original preserved candidate HEAD:** `0d80c887f0ad83a28f22826b3c30bbc4f85f7bb0`
- **PR #203 head reconciled (merged, not rebased):** `f092f78063df9b1d89c173f1f5c3bce0915dd593`
  (`work/mission41-final-closure`; includes independent OCR fixes `38beaa1…` for C42-09 and
  `1596fef…` for the flaky stalled-OCR test plus the M42-01–06 second review, and `c426959…` for
  the owner-decisions record).
- **Merge commit:** `fea5e2468cd6b664c60f2f3f140989c44b08d2cd` (parents `0d80c88…` and
  `f092f78…`). Its tree differs from PR #203 head by exactly Mission 48's 69 paths; both original
  commits `a23e2db…` and `0d80c88…`, and PR #203's OCR commits, remain ancestors of the branch.
- **Reconciliation fixture fix:** `1f5146f2d3941c98e4b613e27db83b56dd413e50` (adds the
  `firebase.sign_in_provider: "google.com"` claim to the new C42-09 test fixture only; no
  assertion or provider-policy change).
- **Verification/CI fix commit:** `6d04bb8b8a01683b71b0b67881005235a1024b1b` (adds the provider
  claim to synthetic browser verification-server fixtures and excludes the expected
  origin-rejection error from password-reset client error reporting).
- **Current code candidate / verified HEAD:** `c353127664383896e704422373be9fc7ca82a42d`
  (defers consuming the one-shot redirect issue until the account panel is the current mount,
  so a startup remount no longer loses the redirect-collision prompt).
- **Documentation commit:** the docs-only commit containing this update (after verified code
  candidate `c353127…`); obtain its exact SHA with `git log -1 -- docs/mission48`. The
  documentation commit's own CI run IDs are reported in the Mission 48B final coordinator
  message; they do not change the verified code candidate `c353127…`.
- **CI on code candidate `c353127…`:**
  - **BursYar web checks run `52090281668` — completed `success`.** Jobs: `verify` `161067211521`,
    `auth-release-gate` `161067211459`, `trafilatura-integration` `161067211122`,
    `docling-integration` `161067211413`, `presidio-integration` `161067211490`, `emulator`
    `161067211730`, `browser` `161067211433`, `scan-webkit` `161067211400`, `macos-helper`
    `161067211734` — all `success`.
  - **Visual and UX checks run `52090281646` — completed `success`**; job `visual-ux`
    `161067210449` `success`.
  - **Vercel Preview Comments check `161067375009` passed**; Vercel commit status `success`,
    target `https://vercel.com/afghan-hub-s-projects/bursyar/FkMeXcurHtZAQPkQW4umtiaHjBDb`.
  - **Mission 31 localization audit:** not triggered for `c353127…` (no registry/worksheet
    paths changed); last run `52085450344` on `1f5146f…` completed `success`.
- **Prior CI history on intermediate SHAs (kept for traceability):**
  - `1f5146f…`: web checks run `52085450382` `failure` (browser, scan-webkit, emulator);
    Visual and UX run `52085450327` `success`; Mission 31 run `52085450344` `success`.
  - `6d04bb8…`: web checks run `52088664899` `failure` only at browser step
    `Run node verification/auth-linking-browser.mjs`; its emulator job completed `success`;
    Visual and UX run `52088664805` `success`. The cause was fixed in `c353127…`.
- **OCR clearance reference:** `1c707bf1a1fe4bfe368de00a3ca4f7fa2af66e13/audit/mission42/FINAL-OCR-CLEARANCE-ff7f45a.md`
  (still tied to `ff7f45a…`; the independent clearance is not extended by Mission 48 or by the
  merged PR #203 C42-09 fix).

## 1. What changed

Mission 48 implementation (`a23e2db…`): 56 paths.

- **New auth helpers:** `src/auth-operation.js`, `src/auth-linking.js`, `src/auth-registration.js`.
- **Auth client implementation:** `src/auth.js`, `src/auth-host.js`, `src/auth-email.js`,
  `src/auth-status.js`, `src/auth-copy.js`, `src/auth-feedback.js`, `src/account-panel.js`,
  `src/account-security.js`, `src/sign-in-action.js`, `src/main.js`.
- **Backend provider policy:** `engine/auth.js`; provider fixtures updated across API/engine tests
  so legitimate test tokens declare `google.com`.
- **Environment contract and validator:** `config/auth-environments.json`,
  `scripts/validate-auth-environment.mjs`, `vercel.json`, `.env.example`, `package.json`,
  `.github/workflows/web-checks.yml`.
- **Tests:** `tests/mission48-auth-reliability.test.js` (18 tests) and
  `tests/mission48-environment.test.js` (9 tests); intentional expectation updates in Mission
  22/32/33/34/41/42/auth-host/release-copy tests; fixtures in listed API/engine tests.
- **Localization registry:** `docs/TRANSLATION-REVIEW.json`, `scripts/mission31-localization-audit.mjs`,
  regenerated `docs/mission31/*` worksheets (401 pending rows; no human approval).
- **Browser verification script expectations updated:** `verification/auth-feedback-browser.mjs`,
  `verification/mission33-email-delivery-browser.mjs`.
- **Docs:** all 13 deliverables under `docs/mission48/`.

Mission 48B reconciliation and CI fixes on the same branch:

- **`fea5e24…`** merges PR #203 head without rebasing, preserving `a23e2db…`/`0d80c88…` and
  PR #203's OCR work: C42-09 uncertain-rule fix in `engine/deterministic.js` (`38beaa1…`),
  flaky stalled-OCR test fix and M42-01–06 second review (`1596fef…`), and owner-decisions record
  (`c426959…`).
- **`1f5146f…`** changes only the new C42-09 test fixture token claim so it passes Mission 48's
  fail-closed provider allowlist.
- **`6d04bb8…`** updates synthetic token fixtures in 25 browser verification scripts (the
  verification servers' `verify` callbacks now declare `firebase.sign_in_provider: "google.com"`
  like the real provider tokens) and adds `emailOriginNotAuthorized` to the expected
  password-reset outcomes excluded from client-error reporting in `src/account-panel.js`.
- **`c353127…`** fixes a Mission 48 stale-mount regression in `src/account-panel.js`:
  `firstRender` now lets synchronous startup remounts settle and checks the mount before
  consuming the one-shot `takeRedirectIssue` value, so the redirect-collision password prompt
  opens on the live panel. Covered by `verification/auth-linking-browser.mjs` (36 checks pass).

Explicitly **not changed** by Mission 48 or Mission 48B: Admin Studio, Research Studio, OCR
pipeline logic (PR #203's OCR fixes were merged in, not authored by Mission 48), eligibility
unknown semantics, Firebase rules/configuration, production storage/database, DNS, Vercel
protection, AWS Amplify settings, `render.yaml`, or `RELEASE.md`. No merge to `main` or
`work/mission34-public-beta-readiness`, no public publish, no production change.

## 2. Local verification summary (observed)

| Check | Result |
|---|---|
| `npm test` (local, at `6d04bb8…` content) | PASS: 1494 tests, 1489 pass, 0 fail, 5 skipped, 0 cancelled; includes research gate. |
| Focused auth/account-panel tests (local, at `c353127…`) | PASS 56/56 (`mission48-auth-reliability`, `mission48-environment`, `mission22-auth-status`, `mission33-remediation`, `auth-feedback-surface`, `account-panel`). |
| `npm run test:mission48` | PASS 27/27 (18 reliability + 9 environment tests). |
| `npm run validate:auth-env` static | PASS: 113 checks, 2 owner actions (staging/preview Firebase configuration). |
| `npm run release:check` | PASS in CI verify job on `c353127…`; local PASS at `a23e2db…`. `RELEASE.md` untouched. |
| `npm test` in CI verify job on `c353127…` | PASS (job `161067211521`, `success`). |
| `npm run build` in CI browser job on `c353127…` | PASS (step 34 of browser job `161067211433`). |
| `verification/auth-linking-browser.mjs` (local, `c353127…`) | PASS 36 checks in English and Dari. |
| `verification/mission33-email-delivery-browser.mjs` (local with Chromium workaround) | PASS 58 checks; CI emulator job `161067211730` also passed on `c353127…`. |
| `verification/mission40-scan-recovery-browser.mjs` (local Chromium; CI Chromium + WebKit) | PASS locally in Chromium 159 (`MISSION 40 SCAN RECOVERY PASSED`); CI browser and `scan-webkit` job `161067211400` passed. |
| `verification/browser.mjs` (local single case `en:320`) | PASS; full matrix passed in CI browser job (`Run the multilingual browser suite`, `success`). |
| Other local browser scripts (`signed-out`, `research`, `semantic-search-cancellation`, `document-review`, `document-preview`, `document-library`) | PASS; remaining browser/OCR suites passed in CI browser job. |
| Browser suites in CI (`test:browser`, auth linking, signed-out, research, document, Mission 24/25/27/31/33/38/39/40/41/42 and OCR tables, build, public-route matrix, animation, responsive, production gate, remediation, pathfinder) | PASS — all steps of browser job `161067211433` and scan-webkit job `161067211400` succeeded on `c353127…`. |
| Firebase emulator suites in CI (`test:emulator`, `test:auth-emulator`, `test:auth-browser`, `test:auth-mission22-browser`, `test:mission33-email`, `test:mission34-public-beta`, `test:mission24-journey`, `test:mission25-persistence`, `test:workspace`) | PASS — emulator job `161067211730` succeeded on `c353127…` (Java Firestore, Auth emulator, Chromium with real SDK). |
| Local browser environment note | The VM originally lacked Chromium system libraries/Java. For local debugging, runtime libraries were extracted under `/tmp/sysroot` with `/tmp/fonts.conf`; CI runs the full supported environment. Local runs are supplementary, not hosted evidence. |
| Hosted acceptance (30 rows) | NOT RUN: preconditions unmet (see §5). |
| CI on code candidate `c353127…` | PASS: web checks run `52090281668`, Visual and UX run `52090281646`, all jobs and steps `success`. |

Full command table and CI job details: `docs/mission48/REGRESSION-RESULTS.md`.

## 2a. Single independent audit outcome and fixes (pre-48B)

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

## 3. Push-safety verification (Mission 48B)

- **Coordinator-verified AWS Amplify Gen 3 configuration (us-east-2):** preview automatic push
  and pull-request deployment triggers disabled; preview access control ENABLED, scope
  ALL_DEPLOYMENTS, IAM Identity Center restricted to BursYar-Preview-Reviewers; production
  unchanged; one historical Amplify URL unresolved. This workspace has no AWS console
  credentials, so it did not re-query AWS; it verified the observable effects below.
- **Amplify live probes (before and after each push, 2026-12-27):**
  - `https://bursyar.amplify.app/` → HTTP 200, production build stamp
    `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (`main`).
  - `https://pr-155-gaz4--bursyar.amplify.app/` → HTTP 200 serving old build
    `7a3bb72990303dfd271dc5d516967f79196f1d76`. **This unresolved legacy URL is not secured;
    do not claim all legacy URLs are protected.** Its build stamp did not change when the branch
    was pushed.
  - `https://pr-155-77ks--bursyar-yl72nb.amplify.app/` and
    `https://pr-160-wnvk--bursyar-yl72nb.amplify.app/` → HTTP 403.
  - **No Amplify check run or deployment** appeared for `1f5146f…`, `6d04bb8…`, or `c353127…`.
    On `c353127…`, GitHub reports 11 check runs (nine web-checks jobs, `visual-ux`, and Vercel
    Preview Comments) — all success, none from Amplify. A pre-existing Amplify check on PR #203
    head `f092f78…` (`161011429817`, "Deploying preview", started 07:06 UTC) predates the
    coordinator's configuration change and was not triggered by Mission 48B pushes.
- **Vercel protection and bindings:**
  - Recorded project facts in `docs/mission41/FINAL-CONSOLIDATION.md` §4: production branch
    `main`; staging bound to `work/mission34-public-beta-readiness`; a branch push creates a
    protected preview (Vercel Authentication: all).
  - The Vercel MCP connector requires sign-in, so a fresh Vercel API query was not possible;
    this limitation is disclosed rather than hidden.
  - Live probes on 2026-12-27 (before and after pushes, including after `c353127…`):
    `https://bursyar.vercel.app/`, `https://staging.borsiyeh.com/`, and PR #203 preview
    `https://bursyar-git-work-mission41-final-closure-afghan-hub-s-projects.vercel.app/` all
    return HTTP 302 to `https://vercel.com/sso-api` (Vercel SSO). No public Vercel content was
    observed.
  - Vercel Preview Comments passed and Vercel commit status was `success` on the candidate;
    protection was not weakened.
- **Remote refs verified after code-candidate push:** branch tip was `c353127…` at that
  verification snapshot; the later docs-only commit (`docs/mission48` only) moved the branch tip
  without changing code. `main` `c0b52e95…`; `work/mission34-public-beta-readiness` `4bfdd76…`;
  PR #203 head `work/mission41-final-closure` `f092f78…` — all unchanged except the isolated
  candidate branch.
- **Limit stated plainly:** absence of an Amplify check run plus unchanged live probes supports
  that these pushes did not update the legacy Amplify URL or trigger a public Amplify deployment.
  It is not a claim that the unresolved legacy URL itself is secure.

## 4. Reconciliation and shared-Firebase conflict (for auditor/owner)

- **Reconciled with PR #203 head `f092f78…`** by merge commit `fea5e24…` (not rebase), preserving
  the original Mission 48 commits and independent OCR fixes. The merge tree keeps PR #203 files
  and Mission 48's 69 paths.
- **Preserved OCR fixes:** C42-09 deterministic fix (`engine/deterministic.js`, `38beaa1…`),
  flaky stalled-OCR test fix + M42-01–06 second review (`1596fef…`), and the owner-decisions
  record (`c426959…`). Mission 48 did not redesign OCR or eligibility rules; clearance remains
  tied to `ff7f45a…`. The second review found no blocker in M42-01–06 and notes C42-09 fixed in
  PR #206. Remaining open OCR/Mission 42 items: multilingual conflicting GPA feedback, remaining
  JPEG dimension guard edge, translation human review, and M42-07 physical-device verification.
- **Shared-Firebase owner-decision conflict (unresolved):**
  `docs/mission42/OWNER-DECISIONS-2026-12-27.md` (merged from PR #203's history) records an owner
  decision to keep the production Firebase project `afghanistanian-scholarships` for staging,
  accepting that staging accounts also exist in production. That conflicts with Mission 48's
  checked-in isolation contract (`config/auth-environments.json` keeps staging/preview
  `owner_action_required` with `firebaseProjectId: null` / `firebaseAuthDomain: null` and
  says staging/preview must never use production Firebase). Mission 48B did not apply or change
  the contract, per instructions. The independent auditor/owner must resolve this conflict
  before hosted staging acceptance. The same PR #203 document also records staging review-server
  settings (running Mission 34 head `4bfdd76…`, auto-deploy off) and open items B2/C4; those are
  not aligned to this candidate.

## 5. Focused review asks

Please audit against the Mission 48 brief, especially:

1. **Truthfulness of claims:** no PASS for hosted, genuine Google OAuth, real inbox delivery,
   physical devices, or human translation review; CI PASS applies only to the exact pushed SHAs;
   the unresolved Amplify legacy URL is not claimed secured.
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
   rendered; stale mount/operations ignored; redirect collision prompt survives startup remount
   (`c353127…`); notices/action messages/capability/security actions UID-bound; account switching
   clears stale private UI; no blank/infinite spinner paths.
6. **Linking integrity:** both orders, one UID, pending credential TTL/single-use/clear rules,
   membership/ownership proof, no email-string merge, no cross-account data movement.
7. **Environment contract:** staging/preview `owner_action_required` null Firebase prevents
   production contamination; planned public domains inactive; validator fail-closed and
   secret-safe; CI release gate configured and passing; shared-Firebase conflict surfaced, not
   silently applied.
8. **Regression quality:** tests assert real behavior, no weakened assertions; updated fixtures
   only declare the legitimate `google.com` provider or exclude expected origin-rejection
   logging; the redirect-collision fix addresses a real stale-mount regression; 5 skipped tests
   are pre-existing conditional skips.
9. **Strict constraints:** no merge to main/base, no publish/provider/DNS/Vercel protection/AWS/
   Firebase/storage/Admin/Research/OCR/eligibility changes, no paid services.

## 6. Open limitations / blockers for hosted acceptance

- **Hosted Phase 14: all 30 rows NOT RUN.** No hosted staging evidence exists yet.
- **Independent Claude audit:** PENDING (this handoff).
- **Shared-Firebase conflict:** PR #203 owner-decision doc and Mission 48 isolation contract
  disagree; owner/auditor must resolve before staging Firebase configuration.
- **Staging/preview Firebase and Vercel/Render configuration:** contract still has
  `owner_action_required` with null Firebase for staging/preview; Vercel env vars, host-scoped
  staging auth rewrites, Firebase Authorized domains/OAuth redirect URIs/email templates, and
  staging backend SHA alignment are not configured/verified in this mission. The review server
  recorded in PR #203 runs `4bfdd76…`, not this candidate.
- **Synthetic identities/test inboxes:** NOT APPROVED.
- **Hosted auth evidence:** genuine Google OAuth, real verification/password-reset email receipt,
  hosted token refresh/backend authorization, physical-device Safari/Chrome/Firefox checks, and
  screen-reader/slow-network checks are NOT RUN.
- **Translation review:** 401 pending rows; no human approval claimed.
- **Legacy Amplify URL:** `pr-155-gaz4--bursyar.amplify.app` remains reachable on old build
  `7a3bb729…`; owner/coordinator must resolve; not claimed secured.
- **Mission 42/OCR:** C42-09 fix merged from PR #203, but independent OCR clearance remains tied
  to `ff7f45a…`; multilingual GPA conflict feedback, JPEG dimension guard edge, translation
  review, and M42-07 physical-device verification remain open.

## 7. Reviewer verdict (to be completed by independent auditor)

- **Auditor:**
- **Reviewed SHA/HEAD:** (code candidate `c353127664383896e704422373be9fc7ca82a42d`; docs commit
  follows it on `freebuff/bff9ce68e1ab45694c2ac88c`)
- **Date:**
- **Findings (severity, file, evidence):**
- **Verdict:** PENDING
- **Conditions / required fixes before hosted deployment:**
