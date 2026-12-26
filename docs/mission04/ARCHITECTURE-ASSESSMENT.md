# Mission 04 — Architecture and maintainability assessment

## 1. Starting point (Mission 03)

Mission 03's independent audit recorded architecture **55/100** and maintainability **58/100** (spec 82, correctness 84, security 84). The most consequential weaknesses identified:

1. `admin/research.js` was a 1,908-line controller mixing validation, SQL persistence, read models and draft workflow.
2. `admin/web/research-ui.js` was a 1,701-line single file mixing shell, state, navigation and ten views.
3. Session lifetime, recent-authentication, MFA and staging invitation checks were re-derived in more than one place (`admin/http.js`, staging token gate), creating drift risk.
4. Protected staging configuration assumed a generic third-party hostname rather than the owner's purchased domains.
5. Prior public/OCR integration carried known review/UI/security defect closure in an open Mission 41 PR (#203), discovered during this audit.

Mission 04 was instructed to avoid broad/cosmetic rewrites and make only changes with measurable benefits and regression coverage.

## 2. Changes made and measured benefits

### 2.1 Research server layering

| Module | Lines | Responsibility |
| --- | ---: | --- |
| `admin/research.js` | 934 (was 1,908, **−51%**) | HTTP action dispatch/composition root and resource controllers only |
| `admin/research-repository.js` | 594 | All research SQL, transactions and schema initialization |
| `admin/research-read.js` | 476 | Read views, reports, dashboard and assistant status |
| `admin/research-drafts.js` | 410 | Draft workflow handlers |
| `admin/research-validation.js` | 115 | Publication gate and requirement checks |
| `admin/research-constants.js` | 24 | Shared constants |

Measured benefit: the controller contains **no SQL and no SQLite calls**; draft workflow contains **no SQL**; validation and read models contain **no SQL**; repository is the single persistence boundary. New `admin/research-architecture.test.js` regression test enforces these boundaries and module size budgets. Focused suite: 40 tests passing across research/staging/studio/session/architecture modules; full suite 1,446 tests, 1,441 pass, 5 skipped, 0 fail.

### 2.2 Research UI split

| Module | Lines | Responsibility |
| --- | ---: | --- |
| `admin/web/research-ui.js` | 173 (was 1,701, **−90%**) | shell, shared state, nav/show dispatch, ctx assembly |
| `admin/web/research-views-drafts.js` | 396 | database/draft editor/findings/details |
| `admin/web/research-views-queue.js` | 483 | queue/workbench/review actions |
| `admin/web/research-views-more.js` | 288 | sources/assistant/messages/reports/guidelines |
| `admin/web/research-views-main.js` | 481 | dashboard/tasks/discovery/task/message forms |

Measured benefit: each view module stays below 600 lines; UI shell stays below 300 lines. `research-ui.js` consumes only `session.researchCapabilities` from the server and has **no local role→capability fallback** (enforced by architecture test). Regression evidence: `npm run studio:build` exit 0; `admin/research-browser.mjs` passed all researcher EN/FA/PS × 10 view × 6 width checks, 61 axe runs, lead read-only boundary, expired session/in-flight logout, owner approve/publish/reverify/archive and researcher notification flows (`RESEARCH_BROWSER_OK`).

### 2.3 Central session policy

- New pure `admin/session-policy.js` defines one result for: session TTL (1,800 s), recent-auth window (300 s), clock skew (30 s), blocked UID, verified email, role validity, privileged MFA and staging invitation/MFA requirement. `isStudioSessionCurrent` handles the post-body re-check.
- `admin/http.js` calls it once and no longer contains `auth_time`, `sign_in_second_factor` or staging-token duplication (asserted by architecture tests).
- New `admin/session-policy.test.js` covers fresh/stale/expired/future-skew/blocked sessions, verified email, role allowlist, privileged MFA, researcher/demo and staging invariants. Existing staging/studio fixtures continue to pass unchanged.

### 2.4 Owner-domain staging gate

- `admin/staging.js` now enforces `OWNER_DOMAINS = ['borsiyeh.com', 'borsiyeh.org']` in addition to exact HTTPS origin, public-domain, real-port/path/query/fragment rejection, project pattern/mismatch, test-identity allowlist, storage/credentials outside repo and production/emulator rejection.
- Manifest updated to `approved: false`, project `bursyar-studio-staging-m04`, exact origin `https://studio-staging.borsiyeh.com`, empty `allowedEmails`, empty approval ref. Tests cover both owner domains accepted, old third-party domain rejected and lookalike domain rejected; staging-check/seed/ops still fail closed.

### 2.5 Integrated PR #203 (Mission 41) closure

Current-state audit found open PR #203 on the same Mission 34 baseline (its own CI Actions green at `d1591a8`; only optional Amplify preview failed). Its two commits add security/OCR/accessibility fixes without touching Admin/Research Studio:
- bounded proxy ingress (secret on all paths, explicit client header only, IPv6 /64, no pre-auth address denial),
- same-origin CSP (removes backend host),
- image-header dimension caps before decode,
- accessible page tabs/enlarge dialog, retained in-page preview during claim review,
- parser uncertainty for normalized localized GPA/inconsistent test claims, bidi-safe benchmark IDs and 371-row localization registry reconciliation.

Measured benefit: removes known open security/UI defects from the candidate rather than shipping around them; merge was clean and added only #203's implementation/docs on top of the already-merged #197/#198 history. It is reversible by dropping merge `e346971` if the owner decides Mission 04 should exclude the newly opened PR.

### 2.6 Test-reliability stabilization

Three pre-existing timing races surfaced under repeated full/local runs and were fixed in test harnesses without weakening assertions:
- `tests/mission34-enrollment.test.js`: server-executable readiness now retries `/health` instead of racing asynchronous `listen()`;
- `verification/mission24-remediation-browser.mjs`: mocked page-2 delay lengthened so the exact transient progress assertion is observable;
- `tests/mission33-remediation.test.js`: cooldown test waits for both expiry and subscriber notification before resolving.
After fixes: full suite exit 0; mission24-browser exit 0.

## 3. Contract clarity

| Layer | Contract |
| --- | --- |
| Public engine | `engine/auth.js` verifies identity + enrollment; engine routes authorize via verified UID; request limits and CORS/proxy controls are in `engine/http.js`/`request-limits.js` |
| Admin Studio | `admin/http.js` session gate (central policy) → exact-key validation → `store.change()` publication path; legacy `scholarship` kind closed |
| Research Studio | `authorizeAction` / `requireCapability` deny-by-default → repository/read/draft modules → append-only audit; UI visibility uses server-issued `researchCapabilities` only |
| Staging | Manifest + environment must match fail-closed validator before Studio runtime/build exposes a project |

## 4. Remaining weaknesses and recommended next steps

1. `admin/research.js` (934 lines) and the four view modules (~480 lines each) are improved but still large; further splitting may be worthwhile only with owner value, not cosmetic churn.
2. `admin/store.js` and other Admin Studio modules remain large; not reshaped in Mission 04 to avoid a broad rewrite outside the highest-value Research workflow.
3. Session policy is now centralized but remains embedded in the Admin/Research Node server; if Admin and Research are ever deployed separately, the pure module should be reused by both rather than copied.
4. External immutable audit export, hash chaining/signing and independent audit review are not implemented (blocker for single-owner/real accounts).
5. Single-owner account administration is still a proposal; dual-control code and emulator-only boundary remain.
6. `npm ls` reports override/peer annotations in deep dev/optional CLI trees; clean dependency graph aesthetics should be revisited with a future firebase-tools upgrade.
7. Local test timing is still sensitive on very slow machines; three races fixed, but browser suites should be run under the repo's CI timeouts for release evidence.
8. Hosted staging, live auth, Postgres backup, physical-device and real screen-reader verification remain unverified and gate release decisions.

## 5. Independent assessment

An independent `freebuff-auditor` review is run once after candidate changes, per Mission 04. Its scores, named gaps and their remediation/status are appended in the final Mission 04 evidence and reported in the final hand-off (see `VERIFICATION-RESULTS.md` final audit section). This document's self-assessment is not a substitute for that independent review.
