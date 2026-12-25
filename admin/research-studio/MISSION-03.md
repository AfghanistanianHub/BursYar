# Mission 03 — Security Closure, Architecture Refinement and Integration Readiness

Date: 2026-12-25. Branch: `work/bursyar-research-studio` (draft PR #201, base draft PR #199). Scope executed within isolated development branches only. **No merge to main, no production deployment, no public hosting activation, no real collaborator account, no paid AI and no billable infrastructure.**

## 1. Dependency security blocker — resolved

| Item | Evidence |
| --- | --- |
| Advisory | GHSA-wp8c-jm64-5g84 / CVE-2026-133245 — parse5 denial of service through incorrect low-surrogate pairing; CVSS v4 8.7 (high); affected `>=7.0.0 <8.1.1`; patched `8.1.1` |
| Dependency path | **Direct production dependency** `parse5` pinned `8.0.1` in `package.json`, imported by `engine/source-fetch.js` (`import {parse} from 'parse5'`); not transitive |
| Remediation | Exact update `parse5 8.0.1 → 8.1.1`; lockfile updates `entities 8.1.0 → 9.0.0` as required by parse5 8.1.1. Commit `a7e5836b295f3b8efac5ee11f734b611ad344d53` changes only `package.json` and `package-lock.json`; no suppression, no threshold change, no unrelated upgrade |
| Verification | `npm audit --omit=dev` exit 0, **0 vulnerabilities**; installed `parse5 8.1.1` / `entities 9.0.0`; `npm test` passes `engine/source-fetch` and 955-test suite |
| Remaining advisories | Full `npm audit` exits 1 with **17 pre-existing dev-only advisories** in the `firebase-tools` toolchain tree (14 moderate, 2 high, 1 critical), recorded in ignored `.work/m03-audit-all.json`; not hidden; separate toolchain upgrade needed |

**CI confirmed:** GitHub Actions `BursYar web checks` runs **51858036437** (`pull_request`) and **51858032626** (`push`) both completed **success** on pushed commit `7ef570edbde232771033a8b440c359647b6a2c38`; all 7 workflow jobs succeeded in both runs, including `verify`, `emulator`, `browser`, `docling-integration`, `presidio-integration` and `trafilatura-integration`. The Mission 02 red `verify` job was caused by this advisory and is now green. External repository integrations also ran on push: Vercel Preview Comments and Vercel commit status succeeded; `Amplify Gen 3: bursyar (preview)` failed (external preview deployment check, not part of the workflow; no production settings changed). See section 9.

## 2. Architecture refinement — completed and tested

| Responsibility | Module | What changed |
| --- | --- | --- |
| Authorization | `admin/research-access.js` | Central pure capability policy: 28 capabilities, 29-action `ACTION_POLICY`, MFA-required set, task-transition capabilities, server enforcement. Unknown actions 400, unknown roles/capabilities 403; deny-by-default. |
| Workflow | `admin/research-workflow.js` | Pure draft/task transition predicates; unknown states/transitions deny. |
| Audit logging | `admin/research-audit.js` + `admin/research-schema.js` | One writer for `research_events` + central `events`; append-only UPDATE/DELETE triggers on `research_events`, `research_draft_events` and Studio `events`. |
| Presentation | `admin/web/research-presentation.js` | Localized copy/label/DOM/alert helpers extracted from `research-ui.js`; UI gates controls from server-issued `researchCapabilities` for presentation only. |
| Validation/persistence | `admin/research-policy.js` + `admin/research.js` | Existing strict parsing, gates, exact-key validation, resource scope checks and SQLite transactions preserved. Dead legacy-scholarship branches in `store.change()` removed so publication has one path (`publishScholarship` / `validate('scholarship')`). |

Preserved: public request/response contracts, SQLite schema compatibility, existing `revisions`/`live` publication pipeline, EN/FA/PS behavior. Regression tests were added (`admin/research-architecture.test.js`, `admin/staging.test.js`) and focused suite passed **41/41**. No unnecessary rewrite of the UI or handler was performed.

### Independent audit

One independent `freebuff-auditor` review was run after the Mission 03 changes (HEAD `6829665` at audit time; no files changed by the auditor). It exercised the focused tests, full `npm test`, Research browser, staging preflight, production audit and integration merge-trees; it found no runtime failure in the exercised local surface.

| Requested category | Score | Auditor's four-dimension score |
| --- | --- | --- |
| Specification compliance | **82 / 100** | SPEC 8/10 |
| Architecture | **55 / 100** | DESIGN 5/10 |
| Correctness | **84 / 100** | CORRECTNESS 8/10 |
| Security | **84 / 100** | QUALITY 6/10 |
| Maintainability | **58 / 100** | — |

Named gaps fixed after the audit (rechecked with focused 41/41, `npm test` 955/950 pass/5 pre-existing skips, `studio:build` exit 0 and Research browser exit 0 with 61 axe runs):

1. **Audit writer leak:** `onboarding` and `assistant` called `log()` directly; both now go through `createResearchAudit().event(...)`, so `research_events` + `events` are written by one writer for every research action. No direct `log()` calls remain in `admin/research.js`.
2. **Client capability fallback:** `research-ui.js` imported `capabilitiesForSessionRole` and derived capabilities locally when the session list was absent. The fallback was removed; the UI now uses only the server-issued `researchCapabilities` list (missing list grants no controls, fail closed).
3. **Staging private-access wording:** `STAGING.md`/`SECURITY-REVIEW.md` no longer claim every HTTP request is token-authenticated. Every `/api/studio` request requires verified invited email + MFA + research role; static GET serves only the SPA shell/assets after exact `Host` and has no Studio data. The Node app does not authenticate the private proxy; Cloudflare Access/Tailscale in front of loopback is documented as a provisioning-time prerequisite and unverified. Staging HTTP test now also asserts no-token API → 401 and wrong-Host GET → 403.
4. **Stale authorization descriptions:** `SECURITY-REVIEW.md` and `ARCHITECTURE.md` now describe the central capability policy (including `super`-only `draft.approve/publish/archive/reverify`) and the single audit writer instead of literal role checks/direct `log()`.

Accepted follow-up (not hidden): the audit rated architecture 55/100 and maintainability 58/100 because `admin/research.js` (~1,900 lines) still owns most validation/persistence/resource scoping in one closure and `admin/web/research-ui.js` (~1,700 lines) still renders all views in one SPA module. Persistence/repository extraction and per-view modules are scoped follow-up refactoring; they were not done here because the audit classified them as a non-runtime-blocker follow-up and Mission 03 says to avoid unnecessary rewrites. This limitation is recorded in LIMITATIONS-AND-COST.md. Remaining pre-staging/production requirements: hosted staging verification, live auth verification, external immutable audit export, CSP inline-style cleanup, human reviews, integration/CI closure.

## 3. Single-owner account administration — evaluated, not enabled

[SINGLE-OWNER-ADMIN.md](SINGLE-OWNER-ADMIN.md) designs and evaluates a secure single-owner alternative: mandatory MFA, recent reauthentication (120s proposed for sensitive operations), explicit server nonce/confirmation, invitation-only access, verified email, immediate suspension/token revocation, append-only audit, recovery/emergency access and optional cooling-off/out-of-band notice. Residual risk: one compromised owner credential cannot be stopped by a second human; layered controls and external immutable audit reduce but do not remove that risk.

**Decision:** dual control in `admin/accounts.js` and the emulator-only 503 boundary are unchanged. Real account administration remains **disabled**. No second owner was created. Activation requires independent review, external audit sink, rehearsed recovery drill and explicit owner approval in a separate code change.

## 4. Least privilege — preserved

- Verification Lead (`lead`) has no Admin Studio kinds, no GitHub/Firebase/Render/Vercel/Cloudflare credentials and no student data; server policy restricts lead to supervisor actions (source approve/retire, request changes, notes, task create/decide, team-scope read, reporting).
- Researcher data boundaries preserved (own drafts/tasks/links, own reports, no Admin Studio kinds); `reviewer`/unknown roles default-deny; read-only reviewer role not implemented.
- Owner-only exact-version `approve`, `publish`, `archive`, `reverify` enforced server-side; exact version + hash checks remain; legacy scholarship kind closed for every role.
- Server-side authorization and central capability policy; scholarship evidence, source provenance, freshness and deterministic eligibility behavior unchanged. English and Dari onboarding packages updated with least-privilege/staging notes; Dari still needs native review.

## 5. Protected staging — executable fail-closed configuration, NO-GO pending approval

**Proposed exact values (require owner confirmation):** Firebase project `bursyar-studio-staging-m03`; exact origin `https://studio-staging.bursyar.app` (hostname `studio-staging.bursyar.app`); storage `/var/lib/bursyar-studio-staging`; credentials `/run/secrets/bursyar-studio-staging.json`; backups `/var/backups/bursyar-studio-staging/`; test identities `test-owner@example.invalid`, `test-lead@example.invalid`, `test-researcher@example.invalid` (validator requires test-only `test-*@*.invalid|*.test`).

**Executable gate:** `admin/staging.approval.json` checked in with `"approved": false`; `admin/staging.js` + `admin/runtime.js` reject unapproved/missing config, non-staging mode, production/Render/Vercel/emulator flags, wrong project, non-exact/non-HTTPS origin, non-test emails and bad paths. `admin/http.js` staging mode requires invited verified email + MFA + research role for every role, exact Host/Origin, strict CSP (no loopback/emulator/http/unsafe-eval), HSTS, XFO DENY, COOP/CORP, nosniff, no-referrer and Permissions-Policy. `admin/staging-check.mjs` exits **1** with `Staging configuration rejected: Staging not approved` today. `admin/staging-seed.mjs` refuses until approved, then seeds one synthetic draft only. `admin/ops.mjs` validates staging manifest/path.

**Hosting options and costs (planning ceiling USD 10/month, estimates only):**

| Option | Estimated cost/month | Assessment |
| --- | --- | --- |
| **A. Private host/VPS + Cloudflare Tunnel + Cloudflare Access (recommended)** | $0–$10 (VPS $0–$6 or existing host, Cloudflare free tier, Firebase $0–$4, local encrypted backup $0) | Fits ceiling; exact origin, private access, TLS/HSTS, no inbound ports |
| B. Existing machine + Tailscale | $0–$4 | Free/private; owner must approve exact `*.ts.net` hostname instead of proposed hostname; availability depends on machine |
| C. Managed container + IAP | $5–$15+ | Likely exceeds ceiling or needs extra persistent disk/proxy; not recommended |

Firebase Auth + TOTP is estimated $0–$4 for a handful of test identities; confirm Spark vs Blaze/Identity Platform requirement before enabling billing. Firestore reads minimal, Storage unused ($0), AI $0. **No infrastructure was provisioned or purchased.**

**No production data, synthetic records only, test identities only, private access, separate credentials/storage, backup/restore and rollback procedures** are specified in [STAGING.md](STAGING.md) and [staging.env.example](staging.env.example). Nothing in production Firebase/DNS/Cloudflare/Render/Vercel was changed.

## 6. Integration readiness — analysis only, no merges

[INTEGRATION-READINESS.md](INTEGRATION-READINESS.md) covers dependency graph, merge simulations, shared files, dependency versions, auth/schema/build-script compatibility and the safe sequence.

- PR #197 (`ae8b848`, base mission34 `4bfdd76`) and PR #198 (`cfc9098`, base mission34) merge cleanly with each other. PR #198 head contains merged PR #200/#202 commits (Mission 39/40) — confirm scope with author.
- PR #199 (`1e91743`, base `main c0b52e9`) and PR #201 (stacked) merge cleanly with each other.
- PR #199 + PR #197 and PR #199 + PR #198 each conflict only in `package.json` (single-line `main` vs multi-line mission34; lockfile must be regenerated). Overrides are identical across refs; no cross-PR source overlap beyond `package.json`.
- mission34 changed `engine/auth.js` (adds optional `pilotEnrollment`, compatible default), `src/research-catalog.js` (+ `researchCycleClosed`, deadline behavior) and `data/research-verifications.json`. Rebase #201 onto that baseline and rerun auth/catalog/browser tests; do not revert catalog data to satisfy old fixtures.
- **Recommended order:** confirm PR #198 scope → merge #197+#198 into mission34 (clean) → CI on mission34 → promote mission34 to main with separate approval → rebase #199 onto updated main, resolve `package.json`/lockfile keeping parse5 8.1.1 and all script/dep sets → CI → rebase #201 including Mission 03 onto updated #199, rerun full verification → CI → merge #201 only with separate approval. No deploy follows automatically. No merge/rebase/retarget was performed in Mission 03.

## 7. Documentation and GitHub evidence

Updated/created in `admin/research-studio/`: `README.md`, `MISSION-03.md`, `ARCHITECTURE.md`, `PERMISSIONS.md`, `SECURITY-REVIEW.md`, `STAGING.md`, `staging.env.example`, `SINGLE-OWNER-ADMIN.md`, `INTEGRATION-READINESS.md`, `ONBOARDING-LEAD-EN.md`, `ONBOARDING-LEAD-FA.md`, `ONBOARDING-AND-ADMIN.md`, `LIMITATIONS-AND-COST.md`, `TEST-RESULTS.md`, `PR-201-DESCRIPTION.md`. `MISSION-02.md` remains the earlier report.

**PR #201 description:** the complete Mission 02 + Mission 03 replacement is [PR-201-DESCRIPTION.md](PR-201-DESCRIPTION.md). Mission 03 retried the GitHub MCP `update_pull_request` after push; it **failed again with HTTP 403** (`Resource not accessible by personal access token`). The PR body was **not updated**; the replacement description remains in the repository and the technical results are recorded here and in TEST-RESULTS.md. GitHub write access for the token is required from the owner to apply it.

## 8. Final verification (boundary separated)

| Boundary | Result | Details |
| --- | --- | --- |
| **Local** | **PASS** | `npm test` exit 0: 955 tests, 950 pass, **5 pre-existing skips** (2 Presidio, 1 Crawl4AI, 2 Docling optional runtimes), 0 fail; research freshness 13 rows 0 overdue; focused tests 41/41; `test:evaluation` exit 0 (60 checks); `npm run build` exit 0; `studio:build` exit 0; Research browser exit 0 (30 view/language checks × 6 widths, **61 axe runs**); Admin browser exit 0 (10 modules × 3 languages × 6 widths, edition iframe, mobile draft/review); backup/restore tests pass; staging preflight exits 1 as designed. Post-audit fixes (`7ef570e`) rechecked: focused 41/41, `npm test` 955/950 pass/5 skip/0 fail, `studio:build` exit 0, Research browser exit 0 (61 axe runs) |
| **Emulator** | **PASS (local disposable only)** | Auth emulator exit 0 (`PASS` SDK sign-in/sign-out + role/MFA/suspension/revocation/dual-control lifecycle); Firestore rules exit 0 (252 checks); Storage rules exit 0 (10 checks); full emulator suite exit 0 (58 checks); all `liveFirebaseVerified: false` |
| **Hosted staging** | **NOT RUN** | No approval/provisioning; staging manifest `approved: false`; STAGING.md section 7 checks pending |
| **Live authentication** | **NOT RUN** | No live project; TOTP enrollment/challenge, Console sign-up disabled, live token revocation/Identity Toolkit unverified |
| **Production** | **NOT RUN / NO-GO** | No deploy, hosting, DNS, Cloudflare, Render, Vercel or real accounts |

Failures: the first Auth emulator attempt failed only because Chromium system libraries were not on `LD_LIBRARY_PATH` (missing `libglib-2.0.so.0`); re-run with the ignored `.work` library/font/wrapper environment passed. No application test failed on the final code state. Exact commands/logs and CI/PR status are in [TEST-RESULTS.md](TEST-RESULTS.md).

## 9. Commits, CI and PR status

| Item | Value |
| --- | --- |
| Baseline Mission 02 HEAD | `0bf4431b6fc642816d61e5582914bc78bc944840` |
| Dependency fix | `a7e5836b295f3b8efac5ee11f734b611ad344d53` (`fix(deps): update parse5 to 8.1.1 for GHSA-wp8c-jm64-5g84`) |
| Architecture/staging code | `47f18874cd5545129076a5b409700e401b9d2e9e` (`Refactor research authorization and add fail-closed staging gate`) |
| Initial Mission 03 docs | `6829665e5612fd74dff7861be485d0baca131ce9` (`Document Mission 03 security closure, staging design and integration readiness`) |
| Post-audit fixes + evidence | `7ef570edbde232771033a8b440c359647b6a2c38` (`Fix Mission 03 audit gaps and record independent audit evidence`) |
| Branch push | `0bf4431..7ef570e` pushed to `origin/work/bursyar-research-studio` (fast-forward) |
| CI on `7ef570e` | **GREEN** — run [51858036437](https://github.com/AfghanistanianHub/BursYar/actions/runs/51858036437) (`pull_request`) and run [51858032626](https://github.com/AfghanistanianHub/BursYar/actions/runs/51858032626) (`push`): both `completed / success`, 7/7 jobs success each (`verify`, `emulator`, `browser`, `docling-integration`, `presidio-integration`, `trafilatura-integration`, `macos-helper`) |
| External checks on `7ef570e` | Vercel Preview Comments: success; Vercel commit status: success; `Amplify Gen 3: bursyar (preview)`: **failure** (external preview deployment automation, not in the workflow; no production settings changed) |
| PR #201 description update | Retried after push; **HTTP 403** `Resource not accessible by personal access token` — PR body not updated. Complete replacement in [PR-201-DESCRIPTION.md](PR-201-DESCRIPTION.md) |
| Final docs/CI evidence commit | Docs-only commit at branch HEAD after this update; full SHA in final mission report |

## 10. Release restrictions compliance

Draft/isolated branch only (`work/bursyar-research-studio`); no merge to main; no production deploy; no public hosting activation; no real collaborator accounts; no paid AI; no weakened controls; no billable infrastructure provisioned. No production Firebase, DNS, Cloudflare, Render or Vercel settings changed. PR #197/#198/#199 untouched. Repository-configured external preview integrations ran automatically on push: Vercel preview checks/status succeeded and the Amplify Gen 3 preview deployment failed; Mission 03 did not configure or modify these integrations and did not activate production hosting.

## 11. GO / NO-GO (separate decisions)

- **Local review: GO** — local/emulator/browser verification passed with pre-existing optional-runtime skips disclosed.
- **CI / dependency security: GO** — `npm audit --omit=dev` clean and parse5 8.1.1; GitHub Actions `BursYar web checks` runs 51858036437 (`pull_request`) and 51858032626 (`push`) on `7ef570e` both completed **success** with all 7 jobs green; dev-only advisories remain recorded; external Amplify Gen 3 preview check failed (non-workflow integration).
- **Protected staging: NO-GO** — waiting for owner approval of project/origin/test identities/hosting option/budget and provisioning; executable gate is ready and rejects today.
- **Real collaborator onboarding: NO-GO** — needs staging verification, reviewed single-owner or dual-control decision, account lifecycle runbook, external audit sink, native review and owner approval.
- **Production release: NO-GO** — needs staging/live verification, human security and accessibility/native reviews, integrated PR stack, migration/backup/rollback and owner sign-off.

## 12. Remaining blockers and owner decisions

1. Approve or change exact staging project ID, exact HTTPS origin (`https://studio-staging.bursyar.app`), hosting option A/B/C and cost ceiling ≤ USD 10/month; fill `allowedEmails` and `ownerApprovalRef`.
2. Authorize provisioning of separate staging Firebase project with sign-up disabled, TOTP MFA, verified test emails, exact API key/domain restrictions, rules deployment and private access proxy; then run hosted staging verification.
3. Decide keep dual control vs approve reviewed single-owner model, external immutable audit storage and recovery/break-glass procedure.
4. Approve integration sequence and confirm PR #198's merged PR #200/#202 scope; separately authorize merges/rebase of #197/#198/#199/#201.
5. Commission human security review, native Dari/Pashto review, accessibility/assistive-technology audit and production readiness plan.
6. Decide whether to update the 17 dev-only toolchain advisories in a separate dependency mission.
7. Apply [PR-201-DESCRIPTION.md](PR-201-DESCRIPTION.md) once the owner has GitHub PR write access (Mission 03 retry confirmed HTTP 403; PR body not updated). CI on `7ef570e` is green; final docs-only commit CI is recorded in the final report.
