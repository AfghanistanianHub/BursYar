# PR #201 — BursYar Research Studio: Mission 02 Security Hardening + Mission 03 Security Closure, Architecture Refinement and Integration Readiness

> Complete replacement description for draft PR #201 (`work/bursyar-research-studio` → base `work/bursyar-admin-studio`, stacked on draft PR #199). **GitHub PR body update was attempted on 2026-12-25 after push and failed with HTTP 403** (`Resource not accessible by personal access token`). The PR body was **not updated**; this file is the complete replacement and the results are recorded in `TEST-RESULTS.md`, `MISSION-03.md` and the final mission report.

## Summary

This PR delivers the trilingual Research Studio V1.0 (Mission 02) and Mission 03: the parse5 security advisory fix, a server-enforced capability policy and architecture split, an evaluation of single-owner administration, preservation of least privilege, an executable fail-closed protected staging configuration, and an integration-readiness review of PRs #197/#198/#199/#201. All work is on a draft, isolated branch. **No merge, production deployment, public hosting activation, real collaborator account, paid AI service or billable infrastructure was created.**

## Dependency security closure

- Advisory **GHSA-wp8c-jm64-5g84 / CVE-2026-133245** (parse5, CVSS v4 8.7 high, affected `>=7.0.0 <8.1.1`, patched `8.1.1`) affected direct production dependency `parse5@8.0.1` imported by `engine/source-fetch.js`.
- Fixed with the smallest compatible change: `parse5 8.0.1 → 8.1.1` plus lockfile `entities 8.1.0 → 9.0.0` required by parse5 8.1.1. Commit `a7e5836b295f3b8efac5ee11f734b611ad344d53` touches only `package.json` and `package-lock.json`.
- No audit suppression, no threshold change, no unrelated upgrades.
- Verification: `npm audit --omit=dev` exits **0** with **0 vulnerabilities**; installed `parse5 8.1.1`, `entities 9.0.0`. Full `npm audit` still exits 1 with **17 pre-existing dev-only advisories** in the `firebase-tools` toolchain tree (14 moderate, 2 high, 1 critical); recorded and not hidden (separate toolchain mission needed).

## Architecture refinement

- `admin/research-access.js`: central policy with 28 capabilities, 29 allowed actions, MFA-required capabilities, recent-auth flags and task-transition capabilities. Unknown action → 400; unknown role/capability → 403; deny by default. Session returns additive `researchCapabilities` for UI presentation only.
- `admin/research-workflow.js`: pure draft/task state-transition predicates.
- `admin/research-audit.js` + `admin/research-schema.js`: single audit writer; research DDL moved out; append-only UPDATE/DELETE triggers on `research_events`, `research_draft_events` and Studio `events`.
- `admin/web/research-presentation.js`: localized copy/label/DOM/alert helpers extracted from `research-ui.js`; UI derives control visibility only from the server-issued `researchCapabilities` list (no client-side policy fallback; a missing list grants no controls) and never authorizes requests.
- `admin/research.js` and `admin/store.js`: use the modules; removed dead legacy-scholarship branches in `store.change()` so publication has one path through `publishScholarship` / `validate('scholarship')`.
- Preserved: public request/response contracts, SQLite schema compatibility, existing `revisions`/`live` publication projection, exact-version approval + hash binding, EN/FA/PS behavior. No unnecessary rewrite.
- Regression tests added before/with the refactor: `admin/research-architecture.test.js` (4 tests) and `admin/staging.test.js` (6 tests); existing `admin/research.test.js`, `studio.test.js`, rules tests still pass.

## Permission and least-privilege summary

| Role | Research workspace | Admin Studio | Key limits |
| --- | --- | --- | --- |
| `super` | owner | 10 modules (no `scholarship`) | MFA globally; exact-version approve/publish/archive/reverify; account ops dual-control emulator-only |
| `lead` | Verification Lead supervisor | none | MFA globally; source approve/retire, request changes, notes, tasks; **no GitHub/Firebase/Render/Vercel/Cloudflare credentials, no student data, no owner actions** |
| `researcher` | own drafts/tasks/links/reports | none | Research actions only; staging additionally requires invited verified email + MFA |
| `reviewer`/unknown | none (403) | none | Read-only reviewer role deliberately **not implemented**; default deny |
| other inherited Admin roles | none (403 for research/scholarship) | existing PR #199 kinds | Legacy `scholarship` kind/route closed for every role |

- Server-side enforcement at HTTP gate and action boundary; all writes require recent auth (≤300s); session max 30 min; verified email; blocked-UID check; immediate revocation path.
- Legacy unstructured `kind: 'scholarship'` and search route closed for every role.
- Scholarship evidence/source provenance, freshness, deterministic eligibility and publication projection preserved.

## Single-owner administration evaluation (design only)

[SINGLE-OWNER-ADMIN.md](SINGLE-OWNER-ADMIN.md) evaluates mandatory MFA, recent reauthentication, explicit server nonce/confirmation, invitation-only access, verified email, immediate suspension/token revocation, tamper-resistant append-only audit and recovery/emergency access. It documents residual risk (single compromised owner credential), optional cooling-off/out-of-band notice and prerequisites. **No code changed in `admin/accounts.js`; dual control and the emulator-only 503 guard remain; real account administration is not enabled.**

## Protected staging (fail-closed; NO-GO pending owner approval)

- `admin/staging.approval.json` checked in with `"approved": false`; `admin/staging.js` + `admin/runtime.js` + `admin/server.js` + `admin/http.js` + `admin/ops.mjs` + `admin/staging-seed.mjs` enforce approval and isolation.
- Proposed exact values: project **`bursyar-studio-staging-m03`**; exact origin **`https://studio-staging.bursyar.app`**; storage `/var/lib/bursyar-studio-staging`; credentials `/run/secrets/bursyar-studio-staging.json`; backups `/var/backups/bursyar-studio-staging/`; test identities `test-owner@example.invalid`, `test-lead@example.invalid`, `test-researcher@example.invalid` (validator accepts only `test-*@*.invalid|*.test`).
- Staging HTTP mode requires invited verified email + MFA + research role for every role, exact Host/Origin, strict CSP (no loopback/emulator/http/unsafe-eval), HSTS, frame denial, COOP/CORP, nosniff, no-referrer, Permissions-Policy. Residual: `style-src 'unsafe-inline'` for existing styles.
- `npm run studio:staging:check` exits **1** today: `Staging configuration rejected: Staging not approved`. `studio:staging:seed` refuses until approved, then creates one synthetic draft only.
- Hosting options and planning ceiling **USD 10/month** (estimates only, no purchase): **A (recommended)** private host/VPS + Cloudflare Tunnel/Access + Firebase = **$0–$10/month**; **B** existing machine + Tailscale + Firebase = **$0–$4/month** (owner must approve exact `*.ts.net` hostname); **C** managed container + IAP = **$5–$15+**, not recommended. Firebase Auth/TOTP estimated $0–$4; confirm Spark vs Blaze/Identity Platform before enabling billing. No production Firebase/DNS/Cloudflare/Render/Vercel setting changed; no production data; synthetic records and test identities only; backup/restore/rollback documented in [STAGING.md](STAGING.md).

## Integration readiness (review only; no merges)

[INTEGRATION-READINESS.md](INTEGRATION-READINESS.md) contains the dependency graph, merge simulations, shared files, dependency/version/script diff, auth and scholarship schema compatibility and safe order.

- PR #197 (`ae8b848`, base mission34 `4bfdd76`) + PR #198 (`cfc9098`, base mission34) merge **cleanly**. PR #198 head contains merged PR #200/#202 commits (Mission 39/40); confirm scope before integration.
- PR #199 (`1e91743`, base `main c0b52e9`) + PR #201 merge cleanly (stacked).
- PR #199 + PR #197 and PR #199 + PR #198 each conflict **only in `package.json`** (single-line main vs multi-line mission34; regenerate `package-lock.json`). Overrides are identical across refs; no other cross-PR source overlap.
- mission34 changed `engine/auth.js` (optional `pilotEnrollment` param, compatible 3-arg call), `src/research-catalog.js` (+ `researchCycleClosed`, deadline behavior) and `data/research-verifications.json`; rebase #201 onto that baseline and rerun auth/catalog/browser tests; do not revert catalog data for old fixtures.
- **Recommended order:** confirm PR #198 scope → merge #197 + #198 into mission34 → CI on mission34 → promote mission34 to main with separate approval → rebase #199 onto updated main resolving `package.json`/lockfile while keeping `parse5@8.1.1` and the union of scripts/deps → CI → rebase #201 including Mission 03 → full verification and CI → merge only with separate owner approval. No merge/rebase/retarget was performed.

## Documentation

Updated/added under `admin/research-studio/`: `README.md`, `MISSION-03.md`, `ARCHITECTURE.md`, `PERMISSIONS.md`, `SECURITY-REVIEW.md`, `STAGING.md`, `staging.env.example`, `SINGLE-OWNER-ADMIN.md`, `INTEGRATION-READINESS.md`, `ONBOARDING-LEAD-EN.md`, `ONBOARDING-LEAD-FA.md` (Dari; native review required), `ONBOARDING-AND-ADMIN.md`, `LIMITATIONS-AND-COST.md`, `TEST-RESULTS.md`, `PR-201-DESCRIPTION.md` (this text).

## Verification evidence (boundary separated)

Code state verified: `47f1887` (parent `a7e5836`; base `0bf4431`), plus post-audit fixes in `7ef570edbde232771033a8b440c359647b6a2c38` rechecked with focused 41/41, `npm test` 955/950 pass/5 skip, `studio:build` and Research browser (61 axe runs). Later docs-only commits do not change these code paths.

| Boundary | Result | Evidence |
| --- | --- | --- |
| **Local** | **PASS** | `npm test` exit 0: **955 tests, 950 pass, 5 pre-existing skips** (2 Presidio, 1 Crawl4AI, 2 Docling optional runtimes), 0 fail; research freshness 13 rows 0 overdue; focused tests **41/41**; `npm run test:evaluation` exit 0 (**60 checks**, offline fixtures, no semantic-model/live-Meta claim); `npm run build` exit 0; `npm run studio:build` exit 0; `node admin/research-browser.mjs` exit 0 (**61 axe runs**, 30 view/language checks × 6 widths); `node admin/browser.mjs` exit 0 (10 modules × EN/FA/PS × 6 widths, edition iframe, mobile draft/review); backup/restore unit tests pass; `node admin/staging-check.mjs` exit 1 expected (`Staging not approved`) |
| **Emulator** | **PASS (local disposable only)** | `npm run studio:auth` exit 0 (browser SDK sign-in/out; role-claim gate, verified email, privileged MFA, suspension, role removal, revocation, lead source review, dual-control account lifecycle); `npm run studio:firestore` exit 0 (**252 checks**); `npm run studio:storage` exit 0 (**10 checks**); `npm run test:emulator` exit 0 (**58 checks**); all `liveFirebaseVerified: false` |
| **Hosted staging** | **NOT RUN** | No owner approval/provisioning; manifest `approved: false`; STAGING.md section 7 checks pending |
| **Live authentication** | **NOT RUN** | No live project; TOTP enrollment/challenge, Console sign-up disabled, live token revocation/Identity Toolkit unverified |
| **Production** | **NOT RUN / NO-GO** | No deploy, hosting, DNS/Cloudflare/Render/Vercel change or real account |

Failures/skips: all 5 skips are pre-existing optional-runtime tests. The first Auth emulator attempt failed on missing Chromium `libglib-2.0.so.0` due to container library path, not application code; rerun with the local ignored `.work` browser environment passed. Full audit dev advisories: 17 pre-existing (not suppressed).

**GitHub CI on `7ef570e` is GREEN:** `BursYar web checks` run [51858036437](https://github.com/AfghanistanianHub/BursYar/actions/runs/51858036437) (`pull_request`) and run [51858032626](https://github.com/AfghanistanianHub/BursYar/actions/runs/51858032626) (`push`) both completed **success**, with all 7 jobs successful in each (`verify`, `emulator`, `browser`, `docling-integration`, `presidio-integration`, `trafilatura-integration`, `macos-helper`). The final docs-only commit triggers a fresh run recorded in the final mission report.

**External checks on `7ef570e`:** Vercel Preview Comments and Vercel commit status succeeded; `Amplify Gen 3: bursyar (preview)` **failed** (external preview deployment check, not part of the workflow; no production settings changed by this mission). Repository-configured integrations ran automatically on push.

**PR #201 body update:** retried after push via GitHub MCP and **failed with HTTP 403** (`Resource not accessible by personal access token`). The PR body was not updated; this file is the complete replacement description.

## Independent audit

One independent `freebuff-auditor` review ran after the Mission 03 code and docs changes. Scores: **specification compliance 82/100, architecture 55/100, correctness 84/100, security 84/100, maintainability 58/100** (four-dimension report: SPEC 8/10, DESIGN 5/10, CORRECTNESS 8/10, QUALITY 6/10). It found no runtime failure in the exercised local surface. Fixed after the audit: onboarding/assistant route through the single audit writer; removed the client-side capability fallback (UI uses only server-issued capabilities, fail closed); corrected staging private-access wording and added no-token/ wrong-Host GET tests; corrected stale authorization descriptions in SECURITY-REVIEW/ARCHITECTURE. Accepted follow-up (documented in LIMITATIONS-AND-COST.md): persistence/validation remain mostly in `admin/research.js` and views remain in `admin/web/research-ui.js`; repository/per-view extraction was deferred to avoid a destabilizing rewrite. Full record in [MISSION-03.md](MISSION-03.md).

## Release restrictions and GO/NO-GO

- Draft/isolated branch only; no merge into main; no production deploy; no public hosting; no real collaborator accounts; no paid AI; no weakened controls; no billable infrastructure. PR #197/#198/#199 untouched.
- **Local review: GO** (local/emulator evidence only).
- **CI / dependency security: GO** — production audit clean and `BursYar web checks` runs 51858036437/51858032626 on `7ef570e` passed all 7 jobs; external Amplify Gen 3 preview check failed (non-workflow integration, recorded).
- **Protected staging: NO-GO** until owner approves project, origin, test identities, hosting option and ≤ USD 10/month budget, provisions the isolated project and completes hosted staging checks.
- **Real collaborator onboarding: NO-GO** until staging verification, reviewed single-owner/dual-control decision, runbook, external audit sink, native review and owner approval.
- **Production release: NO-GO** until staging/live verification, human security/accessibility/native reviews, integrated PR stack, migration/backup/rollback and owner sign-off.
