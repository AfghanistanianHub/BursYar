# Release readiness — integrated candidate

Evidence for the combined student workspace and specialist policy corrections on
`work/academic-profile-workspace`. This register separates **live**, **preview**,
**locally verified**, **emulator-verified**, **mocked**, **blocked** and
**not implemented** checks. A passing unit test is not a live check.

- Candidate source: **`6d575fe`** — merge of `b90d592` (branch safety, cold-start
  budgets, RTL presentation) and Copilot `abcc861` (`work/specialist-policy-fixes`,
  PR #132). The merge base is `858f27a`; no policy module was rewritten.
- Code-bearing candidate: **`8e55236`** — the source candidate `6d575fe` plus
  the RTL hero regression test and this register. The final head adds only this
  documentation/test follow-up.
- Branch / PR: `work/academic-profile-workspace` / PR #130, open and draft,
  base `work/restore-approved-ai-studio-hero`.
- `main`: **`2162be3`**, untouched. Production is the previously approved
  deployment, not this candidate.
- Copilot: PR #132 (`abcc861`) is open against this branch and is **integrated
  by merge** into `6d575fe`. Do not merge PR #132 separately; it is contained in
  this candidate.

## 1. What changed in this delivery

| Area | Change | Evidence |
| --- | --- | --- |
| Push safety | Fail-closed guard refuses missing destinations, `main`/`master`/`production`, unauthorized branches, deletions, force flags and non-fast-forwards. Tracked pre-push hook and a runbook for the server-side ruleset. | `scripts/dev/push-guard.mjs`, `.githooks/pre-push`, `tests/push-guard.test.js`, `docs/BRANCH-PROTECTION.md`; acceptance **45/45** includes the 9 guard tests |
| Cold starts | First account probe raised from 20 s to the shared 60 s `FIRST_REQUEST_TIMEOUT_MS`; academic-profile GET/PUT raised from 15 s to 60 s. | `src/auth.js`, `src/academic-evidence-form.js`; live cold `/health` took **26.2 s** during this batch |
| RTL presentation | Transcript facsimile no longer flex-shrinks beside a longer RTL button; hero copy wraps; meta aligns to the reading direction. Progress fractions are `<bdi dir="ltr">`, the scholarship selector shows the title instead of the raw id, the native file picker is styled, and the Account privacy card has a real grouped layout. | `src/hero-document-demo.css`, `src/student-dashboard.js`, `src/local-workflow.js`, `src/documents-storyboard.css`, `src/student-dashboard.css`; screenshots inspected at 1440/390 in fa/ps; hero geometry **12/12** |
| Specialist corrections | Oxford direct versus pre-sessional thresholds, ETH issuer-verified English-instruction evidence, UBC evidence excerpt, catalogue readiness, and PathFinder action deduplication. | Copilot commit `abcc861` merged at `6d575fe`; intelligence **21/21**, evaluation **60/60**; `recordStepId` unchanged |

No production deployment, no merge into `main`, no force-push and no repository
permission change was performed.

## 2. Verification actually run

All commands below ran in this cloud workspace on **2026-11-30** against the
code-bearing head **`8e55236`**; the final docs/test commit changes no runtime
code. A row says when it covers an earlier run.

| Check | Result | Scope |
| --- | --- | --- |
| `npm test` | **823/823**, 0 failed, 9.56 s; research gate 12 rows, 0 overdue | Local unit/API |
| `npm run test:evaluation` | **60/60**; offline source-derived and synthetic fixtures only, no model-accuracy claim | Local offline |
| `npm run test:intelligence` | **21/21**, including `PathFinder deduplicates identical durable record steps without changing their ids` | Local intelligence |
| `npm run test:acceptance` | **45/45** focused tests plus all seven persona API journeys, exit 0 | Local contracts + personas |
| `npm run test:personas:browser` | Seven journeys, **27 screenshots**, exit 0; axe/overflow assertions part of the script | Local browser |
| `npm run test:workspace` | **27 authenticated scenes**, exit 0, restored emulator session after reload | Emulator-backed browser |
| `npm run test:emulator` | **58 checks**, passed; `liveFirebaseVerified:false`, `liveMetaVerified:false` | Firebase Auth/Firestore emulator |
| `node verification/dashboard-browser.mjs` | Passed; academic editor, plan card, Dari RTL at 390 px and two-context sync | Local browser |
| `node verification/document-ocr-integration.mjs` | **PASSED**, wall **15.75 s**, peak child RSS **499,192 KiB (≈487 MiB)**; scanned PDF/PNG/JPG, Dari OCR, 5 MB and 6-page rejection, idempotency, 409, offline first-party assets | Local real UI + Tesseract |
| `node --test tests/gateway-resilience.test.js tests/document-request.test.js tests/plan-sync.test.js` | **18/18**, 3.78 s | Local reliability |
| `node --test tests/hero-geometry.test.js` | **12/12**, including the new RTL transcript regression assertion | Local geometry |
| `npm run build` | Exit 0, **1.62 s**; entry 158.47 kB (gzip 47.74), dashboard 59.41 kB (19.30), documents 59.95 kB (20.72), PDF runtime 365.18 kB (107.81) | Local production build |
| GitHub Actions on delivery head | **SUCCESS on `8e55236`** — run `46480441207` (pull_request) and run `46480420578` (push), both "BursYar web checks"; all 9 check runs green: verify, emulator, browser, macos-helper and Vercel Preview Comments | CI |
| Vercel preview on delivery head | **READY/STAGED** `dpl_GjC5pXRigeTk6adjw5b67QqgbWht` at `https://bursyar-9bbd6b17d-afghan-hub-s-projects.vercel.app`; branch alias `https://bursyar-git-work-academic-profile-4d1b4d-afghan-hub-s-projects.vercel.app`; `/` returns 302 Vercel Authentication | Preview |

Rendered evidence is under `verification/artifacts/` (git-ignored). The changed
homepage hero was inspected at 1440 px in Farsi and at 390 px in Farsi and
Pashto: the transcript is a full 152 px facsimile, `Degree awarded: Bachelor of
Science` is no longer clipped, the meta line is start-aligned in RTL, and no
horizontal overflow was present.

## 3. Live infrastructure evidence

Read-only probes, no deployment attempted:

| Target | Observed on 2026-11-30 | Meaning |
| --- | --- | --- |
| `GET https://bursyar-api.onrender.com/health` | **200** in **26.224 s** during a cold probe; `ok:true`, build `7dbd75f6889ea09e96c129831bec40c463b6e64e` | The canonical backend URL is correct and the service is not suspended; cold starts can exceed 20 s, so the new 60 s first-request budget is the correct fix |
| `GET /api/language?policy=ubc` | **404** `{"error":"Not found"}` | The live build predates the candidate policy route; candidate API compatibility is **not deployed** |
| `GET /api/scholarships`, `GET /api/profile` | **401** `{"error":"Sign in with an approved account"}` | Routing and auth fail-closed behaviour are live, but no authenticated live journey was possible |
| `GET https://bursyar.vercel.app/` and `/health` | **302** to `https://vercel.com/sso-api?...` | Vercel Authentication protects production and the rewritten health path |
| `GET https://bursyar-q7viuh7z7-afghan-hub-s-projects.vercel.app/` | **302** to the same SSO endpoint | The `858f27a` preview is READY but not publicly inspectable; the owner must sign in |
| Vercel production record | Alias was reassigned to `dpl_7DaAvqwXK5JaMyhvjnE7gm1FH9b8` (`2162be3`) **76 s after** the accidental `dpl_DkNn2iDRDtx8UeVvddTpAk36rpi3` (`18252d7`) assignment. The accidental record remains in history as a rollback candidate. | Production is the approved `2162be3` build, not this candidate; both records retain historical alias arrays, so the serving commit cannot be inferred from `/` (SSO) |
| Supabase project `rurgmyiiytesknsfwjjl` (`BursYar`) | `ACTIVE_HEALTHY`, Postgres 17.11.0 | The connected project is the correct BursYar project |
| BursYar tables | `bursyar_documents.owner_state`, `bursyar_quota.budgets`, `bursyar_quota.buckets` all **RLS enabled** | Durable state lives in dedicated schemas, not `public` |
| BursYar policies | `owner_state`: **0 policies** (deny-by-default for anon/authenticated); `budgets` and `buckets`: only `server_only` for `service_role`, `ALL` | Browser roles cannot read or write quotas; server access is required |
| BursYar functions | `bursyar_document_compare`, `bursyar_document_read`, `bursyar_quota_initialize`, `bursyar_quota_reserve`: all **SECURITY INVOKER**, `search_path=""` | No security-definer escalation or mutable search path |
| BursYar row counts | 1 `owner_state`, 1 `budget`, 3 `buckets` | Existing live rows are present; no rows were read or written beyond counts |
| GitHub `main` | `protected:false`, no branch protection and **no rules** | Server-side protection is still an owner action; the local guard is not a substitute |
| Vercel project | `gitProviderOptions.createDeployments:"disabled"` yet the accidental `main` push produced a production deployment | Treat **every** push to `main` as a production deploy; do not rely on the dashboard label |
| Render | `autoDeploy:false` in `render.yaml` | A GitHub push does not deploy the backend; deployment is explicit |

The Supabase checks above are **live-read verified**. No live write, no live
Google OAuth round trip, no session expiry/recovery against the hosted project
and no account export/erasure against live data were performed. The emulator
suite is the only executed verification of those auth and isolation paths.

## 4. Readiness matrix

| Area | Status | Evidence | Remaining gap |
| --- | --- | --- | --- |
| Branch push safety | **Locally verified** | 9 guard tests, tracked hook, CLI rejection of `main`, runbook | `main` remains unprotected and has no ruleset; owner must apply `docs/BRANCH-PROTECTION.md` |
| Candidate regression | **Locally verified + CI** | 823/823, acceptance 45/45, evaluation 60/60, intelligence 21/21, build 1.62 s; GitHub Actions SUCCESS on `8e55236` | None for the tested head |
| Live backend health | **Live verified** | `/health` 200, build `7dbd75f`, 26.2 s cold | Candidate routes are absent from the live build |
| Candidate backend contract | **Blocked** | `/api/language?policy=ubc` is 404 on the live service | No Render dashboard credentials in this workspace; the owner must deploy the candidate Sha |
| Supabase schema and RLS | **Live-read verified** | 3 tables, RLS, server-only quota policy, invoker functions, empty search path | No live write or authenticated session; no server credential here |
| Auth and account isolation | **Emulator-verified** | 58 emulator checks; 27 workspace scenes | Real Google OAuth, hosted session expiry/recovery and live account sync remain blocked |
| Preview deployment | **Preview verified for `8e55236`** | READY/STAGED `dpl_GjC5pXRigeTk6adjw5b67QqgbWht`; preview and branch alias; `/` returns 302 SSO | Owner must sign in; SSO `deploymentType:"all"` still blocks public access |
| Visual and interaction quality | **Locally verified** | 27 persona screenshots, 27 workspace scenes, dashboard matrix, fixed hero at 1440/390 in fa/ps | The Vercel preview could not be inspected because of SSO; fa/ps fluent review remains pending |
| Performance and reliability | **Locally verified, partial** | OCR 15.75 s / 499,192 KiB peak child RSS; 18/18 resilience; 5 MB and 6-page limits | No large-PDF (100 MB+) benchmark; the constrained-network measurement (FCP 704 ms, 176 KB, 9.5 MB heap) is from a prior batch, not re-run on this head |
| Production | **Live verified, old build** | `2162be3` alias; `/` and `/health` return 302 | Production is not this candidate and must not be described as released |
| Fluent Dari/Pashto review | **Blocked** | `docs/TRANSLATION-REVIEW.json` | A fluent reviewer has not signed off |
| Issuer verification | **Not implemented** | `/api/verifications` answers 503 by design | No issuer integration exists |
| Background reassessment | **Not implemented** | Reassessment is student-triggered | No scheduled job |

## 5. Release blockers and owner actions

1. **Deploy the candidate backend explicitly.** The live Render service runs
   `7dbd75f`; the candidate backend code is in `6d575fe`. In the Render dashboard,
   open `bursyar-api` and use **Deploy a specific commit** for `6d575fe` (the
   delivery commit adds only tests/docs). `autoDeploy:false` means no push will
   do this. After it is healthy, `/api/language?policy=ubc` must stop returning
   404. No Render credential or dashboard access exists in this workspace.
2. **Preview access is an owner decision.** `bursyar.vercel.app` and every
   preview still return `302` to Vercel Authentication. Either sign in to the
   Vercel account that owns `afghan-hub-s-projects`, or explicitly authorize
   changing Deployment Protection so **Preview stays protected and Production is
   unprotected**. This workspace did not change that setting.
3. **Live auth and persistence need an enrolled test account.** Emulator tests
   are real Auth/Firestore emulator runs, not live proof. Live Google OAuth,
   session expiry/recovery, Supabase writes and account export/erasure require
   the owner's Firebase project, an approved account and the deployed backend.
4. **Apply the server-side branch ruleset.** `main` is unprotected and has no
   rules. Apply the exact ruleset in `docs/BRANCH-PROTECTION.md`; the local
   pre-push hook cannot stop a tool that bypasses hooks.
5. **Commission the fluent fa/ps review.** `docs/TRANSLATION-REVIEW.json` still
   records the gap; passing axe and RTL checks do not make the copy fluent.
6. **Issuer verification and background reassessment are not implemented.** Do
   not represent the 503 verification endpoint or the student-triggered
   reassessment as complete.

The newest preview is `https://bursyar-9bbd6b17d-afghan-hub-s-projects.vercel.app`
(`dpl_GjC5pXRigeTk6adjw5b67QqgbWht`, READY/STAGED). The owner must be signed in
to the Vercel team to open it; a `302` is the expected protection response, not a
broken deployment.

## 6. Operational incident and correction

A `cloud_git push` without an explicit branch previously pushed `HEAD` to
`main`, advancing it from `2162be3` to `18252d7` and triggering Vercel production
deployment `dpl_DkNn2iDRDtx8UeVvddTpAk36rpi3`. With explicit owner authorization,
`main` was reset to `2162be3` and the production alias was reassigned to the
approved `dpl_7DaAvqwXK5JaMyhvjnE7gm1FH9b8`; the accidental record remains as a
rollback candidate.

The correction in this delivery is both procedural and executable: every
`cloud_git push` must pass an explicit
`branch: "work/academic-profile-workspace"`; `scripts/dev/push-guard.mjs` rejects
`main`, deletions, force flags and non-fast-forwards; and
`docs/BRANCH-PROTECTION.md` records the ruleset the owner must apply. No
repository permission, production setting or `main` content was changed to
produce this register.
