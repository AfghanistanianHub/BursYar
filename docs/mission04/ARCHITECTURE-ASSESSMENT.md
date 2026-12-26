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

Measured benefit: the controller contains **no SQL and no SQLite calls**; draft workflow contains **no SQL**; validation and read models contain **no SQL**; repository is the single persistence boundary. New `admin/research-architecture.test.js` regression test enforces these boundaries and module size budgets. Focused suite: 40 tests passing across research/staging/studio/session/architecture modules; latest full suite 1,448 tests, 1,443 pass, 5 skipped, 0 fail (after PR #203 current-head sync).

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
- Independent-audit remediation: `studioActionAllowed(session,{recent,mfa})` centralizes action-level freshness/MFA gates used by `admin/http.js` for account operations/lookups and legacy publish/approve/archive. `admin/staging.js` `checkStagingToken` is now invitation-email allowlist matching only; `evaluateStudioSession` owns verified email and MFA (staging requires a second factor for every research role, including researcher). Unused `authTime` was removed from the session result.
- `admin/http.js` calls the policy once and neither `http.js` nor `staging.js` contains `auth_time`, `sign_in_second_factor` or duplicate verified-email logic (asserted by architecture tests).
- New `admin/session-policy.test.js` covers fresh/stale/expired/future-skew/blocked sessions, verified email, role allowlist, privileged MFA, researcher/demo, staging invariants and action-level recent/MFA gates. Existing staging/studio fixtures continue to pass unchanged.

### 2.4 Owner-domain staging gate

- `admin/staging.js` now enforces `OWNER_DOMAINS = ['borsiyeh.com', 'borsiyeh.org']` in addition to exact HTTPS origin, public-domain, real-port/path/query/fragment rejection, project pattern/mismatch, test-identity allowlist, storage/credentials outside repo and production/emulator rejection.
- Manifest updated to `approved: false`, project `bursyar-studio-staging-m04`, exact origin `https://studio-staging.borsiyeh.com`, empty `allowedEmails`, empty approval ref. Tests cover both owner domains accepted, old third-party domain rejected and lookalike domain rejected; staging-check/seed/ops still fail closed.

### 2.5 Integrated PR #203 (Mission 41) closure

Current-state audit found open PR #203 on the same Mission 34 baseline. Its initial audited head `d1591a8` had all GitHub Actions green; during the independent audit the remote head advanced to `4e03bf3` (`c93ebee` + `4e03bf3`; all required Actions checks success at `4e03bf3`, only optional Amplify preview remained non-green/in progress). Its commits add security/OCR/accessibility fixes without touching Admin/Research Studio:
- bounded proxy ingress (secret on all paths, explicit client header only, IPv6 /64, no pre-auth address denial),
- same-origin CSP (removes backend host),
- image-header dimension caps before decode,
- accessible page tabs/enlarge dialog, retained in-page preview during claim review, and `c93ebee` saved single-photo “View original page 1” access using the retained page when no saved page provenance exists,
- parser uncertainty for normalized localized GPA/inconsistent test claims, bidi-safe benchmark IDs and 371-row localization registry reconciliation.

Measured benefit: removes known open security/UI defects from the candidate rather than shipping around them; merges `e346971` (`d1591a8`) and `fcf456a` (`4e03bf3`) were clean and added only #203's implementation/docs on top of the already-merged #197/#198 history. PR #203 adds accessible review UI controls (defect closure, but outside the four originally named PRs), so inclusion remains owner decision M04-B11; both merges are reversible if strict scope is required. Pinned snapshot is `4e03bf3`; any later upstream change requires re-audit.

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

The single independent `freebuff-auditor` review was completed on the candidate after initial deliverables and PR #204 were present. Full report, scores and remediation status are committed in [INDEPENDENT-AUDIT.md](INDEPENDENT-AUDIT.md).

| Dimension (initial audit, before remediation) | Score |
| --- | ---: |
| SPEC | 7 / 10 |
| DESIGN | 6 / 10 |
| CORRECTNESS | 6 / 10 |
| QUALITY | 7 / 10 |
| Security | 8 / 10 |
| Maintainability | 6 / 10 |

Named gaps remediated after that snapshot: (1) merged PR #203 current head `4e03bf3` (`c93ebee` single-photo original-page fix) and reran tests; (2) committed this independent assessment instead of a placeholder; (3) deduplicated session/action/staging policy (`studioActionAllowed`, invitation-only `checkStagingToken`, staging MFA in session policy) with behavioral and architecture tests; (4) corrected STAGING-ARCHITECTURE to one exact origin per Studio process (multi-host requires separate instances or a future reviewed design); (5) updated stale PR #203 refs and documented the remaining scope decision. Residual items are explicit: PR #203 inclusion owner decision, 934-line `research.js`/~480-line shared-state view modules, source-regex SQL boundary test, doc repetition, timing-sensitive harness waits, final PR-head CI as the gate, and all hosted/live/unverified limits. No second auditor run was performed (one-review constraint); remediation was self-verified only. This self-assessment is not a substitute for the independent review.
