# Security review

Scope: Research Studio on `work/bursyar-research-studio` against the Admin Studio baseline (`work/bursyar-admin-studio`, PR #199), including Mission 02 security hardening and Mission 03 security closure. This is a design and implementation review with automated tests. It is not a human penetration test or certification.

## Controls

### Authentication, authorization and least privilege

- Every Studio request passes the HTTP gate: same-origin POST, JSON object body, verified Firebase bearer token, verified email, explicit allowed role, non-blocked UID, session age under 30 minutes.
- Research roles are strictly separated:
  - `super` → `session.research = 'owner'`.
  - `lead` → `session.research = 'lead'` (Verification Lead supervisor).
  - `researcher` → `session.research = 'researcher'`.
  - Every other role, including unknown role `reviewer`, gets 403 before the research handler runs. A read-only reviewer role is not implemented and is default-denied.
- Researchers have **no Admin Studio content kinds** (`groups.researcher = []`). They cannot call `page`, `notice`, `theme`, `image`, `translation`, `account`, `report`, `audit`, `edition`, `services` or `scholarship`.
- The legacy unstructured `kind: 'scholarship'` Admin Studio kind is **closed for every role, including owner**. It is removed from `admin/schema.js`, denied at the HTTP edge (`admin/http.js`), denied again in `store.change()` (`admin/store.js`), and the legacy scholarship search route is removed. Scholarship publication is possible only through Research Studio exact-version approval and publication.
- Authorization is enforced per action through the central capability policy in `admin/research-access.js`: `ACTION_POLICY` maps all 29 allowed actions to capabilities; researcher capabilities (`draft.create/edit/verify/submit`, `link.manage`, `task.work`, `onboarding.manage`, `research.own`), supervisor capabilities (`research.supervise`, `draft.review/note`, `source.approve/retire`, `task.create/decide`) and owner-only capabilities (`draft.approve/publish/archive/reverify`, held only by `super`) are denied by default when absent. Resource-level checks stay server-side in `admin/research.js`: researcher draft edits require `draft.owner === uid`; thread access checks draft visibility or task assignment; reports override researcher scope from the authenticated UID; unknown roles/capabilities return 403.
- All research writes require recent authentication (≤ 300 seconds). Recent-auth checks and exact-key body validation run before mutations.
- **Global privileged MFA:** tokens for `super` and `lead` must carry `firebase.sign_in_second_factor` on every request. Missing MFA (`weak`, `leadweak` fixture tokens) is rejected with 403 at the session gate. Owner-only publication/approval/archive/reverify, supervisor source approval/retirement, task creation and supervisor task decisions remain MFA-gated.
- Visibility filtering is server-side: researchers receive only their own drafts, tasks, links, reports and threads; `lead` receives all research drafts, sources, threads, tasks, team reports and dashboard, but has no draft authoring, link management, onboarding, publication, archive or reverify powers; owner sees all.
- Revoking a role, blocking a UID, suspending an account or revoking refresh tokens invalidates existing sessions through server checks and Firebase token revocation. Stored history is retained for audit.
- Account mutations (suspend, restore, role change, delete) require two distinct active verified owners (requester ≠ approver) and revoke refresh tokens. The account harness is available only against the disposable Auth emulator project `demo-bursyar`; real hosted account lifecycle is not enabled (see Staging and blockers).

### Publication integrity

- Approval is bound to one exact version: `submitted_version`, `approved_version` and a SHA-256 `approved_hash` are stored. Any save creates a new immutable version and clears submission/approval fields, so an approval cannot be reused for changed data.
- `approve` requires owner MFA, recent auth, two explicit confirmations (`confirmSource`, `confirmLanguages`) and a publishing gate with zero errors.
- The publish-mode gate converts the draft with `toScholarshipRecord` and runs the same `validateScholarship` function used by publication. If the converted record cannot be stored, the gate reports `record_invalid` and blocks approval.
- `publish` re-checks state, version, hash and the publish gate inside the write transaction, then writes the existing `scholarship` revision/live tables through the Admin Studio store callback. Publication is atomic with the research state change.
- Any material change to an approved draft invalidates the previous approval and requires a new owner decision (verified by API test).
- `archive` withdraws the live record through the existing archive path and keeps revisions and research history.
- Public projection (`admin/projection.js`) only receives public localized fields; evidence, notes, internal state and research versions never enter the public edition.
- Saving an edited published draft creates a new version in `reverification` without changing the live record.

### Evidence and source integrity

- Every stated requirement needs a linked source and an evidence excerpt (≥ 8 characters). Unknown requirements must have an empty value, source and evidence (enforced by the parser and editor).
- Source evidence is mandatory (≥ 20 characters). Afghan eligibility claims need evidence; unreviewed is allowed only as a warning.
- Verification checks block duplicates against live or existing non-archived records; publish requires a stated future closing date, fresh approved source and verification date within 30 days.
- Custom sources are `pending` until a supervisor approves with MFA, and an approved custom source has unknown freshness until a human logs a `source_check`.
- No automatic URL fetching, scraping, OCR or AI extraction occurs. Nothing from an external page is ingested automatically.

### Input and browser safety

- Every action uses exact-key validation with type and length limits; unexpected extra keys (including forged `role`, `studioRole`, `mfa`, `uid` fields) return 400/403. Unknown fields and oversized values are rejected.
- Official source URLs use `officialSourceUrl`: https only, no credentials, hashes, non-default/localhost/private hosts, IP literals, single-label hosts, reserved characters, or length over 2000.
- All dynamic UI content is rendered with `textContent`; no `innerHTML`, no user HTML and no user-supplied styles. External links are `https` only with `rel="noopener noreferrer"`, `target="_blank"` and `dir="ltr"`.
- SQL uses parameterized prepared statements. No raw string interpolation of user input.
- Existing 750 KB body limit, same-origin/content-type checks and body validation apply before dispatch. HTTP 401/403 denials are logged.
- UI errors show localized generic messages without internals.
- The AI assistant has no provider. Calls return `available: false` with `provider_not_configured`, accept no user content and write no suggestion.

### Audit

- Every research action, including `mark_read`, writes an `events` row through `log(uid, 'research:<action>', '<resource>/<id>/<owner>')` and a structured `research_events` row used by reports. No request bodies or credentials are stored.
- Draft versions, draft events, notes, source checks, messages, acknowledgements and task transitions retain actor and UTC time.

### Firestore and Storage boundary

- `firestore.rules` allows only `get`/`list` of `scholarships` where `resource.data.status == 'published'`. All client writes and all other collections are denied by explicit and default rules.
- `storage.rules` denies every client read and write. Research Studio media and student documents are never served from Firebase Storage.
- The server uses SQLite, not client Firestore, for Research Studio drafts, versions, notes, sources, tasks, audit and account data. Published scholarship projection is computed from the server store.
- Verified with local emulators: Firestore rules emulator 252 checks passed (anonymous, student, researcher, lead, owner and forged-claims contexts; public published reads allowed; private collections, role changes, approval/audit writes and all writes denied). Storage rules emulator 10 checks passed (anonymous and authenticated contexts; download, URL, upload ×2 and delete all rejected with `storage/unauthorized`).
- Not verified against live Firebase project settings; see blockers.

## Threat notes and test coverage

| Threat | Mitigation | Evidence |
| --- | --- | --- |
| Researcher uses legacy `kind: 'scholarship'` or Admin Studio endpoints | Kind removed for all roles; 403 at HTTP and `store.change()` | `admin/research.test.js`, `admin/studio.test.js` legacy denial tests |
| Researcher tries owner actions (approve, publish, archive, source approval/retirement, notes, task decisions) | Role check; owner-only final decisions; 403 | `admin/research.test.js` authorization and lead tests |
| Lead tries owner-only decisions or researcher authoring | Capability policy: `super`-only `draft.approve/publish/archive/reverify`; researcher-only `research.own`/draft-authoring capabilities; `lead` holds supervisor capabilities only | `admin/research-architecture.test.js` matrix; `admin/research.test.js` authorization and lead tests; browser lead boundary test |
| Unknown role (`reviewer`) or forged role/body keys | Default deny; exact-key parser; forged fields rejected | `admin/research.test.js`, `admin/emulator.mjs` |
| Researcher reads or edits another researcher's draft/thread/report/links | Server-side scoping; 404/403 | isolation and report tests; emulator cross-workspace checks |
| Privileged token without MFA | Global session check requires second factor for `super` and `lead` | `admin/studio.test.js` (weak), `admin/research.test.js` (leadweak), emulator MFA tests |
| Approval reused after draft changes | New version clears approval; hash + version checks; material-change test | `admin/research.test.js` workflow and approval invalidation tests |
| Unreviewed/fabricated requirements published | Verify/publish gates; unknown-empty rule; evidence length checks | validation/unknown/conflicts tests |
| Duplicate or conflicting record published | Duplicate blocking; warnings for drafts/catalog | workflow/validation tests |
| Malicious source URL | `officialSourceUrl` validator | URL security test |
| Stale source or old verification published | Freshness + human check + 30-day window; injected clock | freshness/gate test |
| XSS through names, comments, tasks or labels | `textContent`, URL validator, link attributes; CSP | Browser verification, code review |
| Stale write / race overwrite | Optimistic version checks and immediate transactions | Workflow and store tests |
| Removed role/suspended account keeps session | Server blocked/role checks; refresh token revocation; fresh sign-in check | `admin/emulator.mjs` suspend/restore/role removal/grant/revocation tests |
| Direct Firestore/Storage reads or writes; forged claims | Rules default deny; published-only read; storage deny-all | `admin/firestore-emulator.mjs`, `admin/storage-emulator.mjs`, `tests/firebase-rules.test.js` |
| AI data leak or suggestion accepted as evidence | Provider absent; no content accepted | AI test |
| Keyboard trap or lost focus in Audit view | Audit log rendered inside focusable named region (`role="region"`, `aria-label`, `tabIndex=0`) | `admin/browser.mjs` Tab assertion retained and passing |

## Mission 02 vulnerabilities discovered and resolved

1. **Legacy researcher scholarship exposure (release blocker).** The inherited `researcher` role still had the legacy `kind: 'scholarship'` Admin Studio kind from PR #199, allowing direct API creation of unstructured scholarship drafts and access to the legacy search route. Removed from all roles, removed the search route, added HTTP and store denials, and rewrote tests to assert denial instead of preserving legacy access. Existing tests updated for the new permission model.
2. **Privileged MFA gap.** MFA was enforced only on selected owner actions and not globally on every request. Now `super` and `lead` sessions require a second factor globally; weak/no-MFA tokens are denied at session.
3. **Missing supervisor role / unclear reviewer boundary.** Added `studioRole: 'lead'` with server-enforced supervisor scope and no owner-only or authoring powers. Read-only reviewer is not implemented and unknown `reviewer` returns 403.
4. **Firestore verification blocker.** Java 21 was installed locally and the dedicated Firestore rules emulator test was added and run (252 checks). Storage rules deny-all was added and emulator-verified (10 checks: anonymous + authenticated, each must fail with `storage/unauthorized`).
5. **Audit view Tab regression.** The Admin Studio Audit view had no focusable element, so Tab moved focus out of the page and the existing assertion failed. Fixed by rendering the read-only log inside a focusable, named region. The assertion was not weakened; full Admin Studio browser test passed.
6. **Incomplete lifecycle tests.** Expanded Auth emulator test covers role-claim-gated access (direct Auth emulator sign-up succeeds but an account without `studioRole` gets 403 from Studio), verified email, privileged second-factor MFA (phone factor in emulator), role matrix, legacy denials, forged body keys, dual-control suspend/restore/role change/role removal/role grant/delete, token revocation, fresh sign-in, emergency denial, lead source review and researcher isolation. Public sign-up disabling in Firebase Console is a separate untested project setting.
7. **Backup compatibility.** Kept pre-research backup restore support, rejected partial research table sets, verified full restore through `copyVerified`; added test coverage. Full backup tool uses strict table checks.

## Open risks and limits

- **No live Firebase/staging verification.** Auth, Firestore rules and Storage rules were verified only against local disposable emulators (`demo-bursyar`). Real Firebase project settings, public sign-up disabled setting, real TOTP enrollment/challenge, live token revocation, live Identity Toolkit and hosted deployment remain unverified. The emulator tests phone second factor only; the Studio server enforces the presence of `firebase.sign_in_second_factor` (any configured factor), while browser sign-in supports TOTP and rejects a phone-only hint with a clear error. No staging project exists or is authorized.
- **Production server remains locked.** `admin/runtime.js` keeps `stagingProject = null`; server only runs against `demo-bursyar` locally. Staging needs an owner-approved project, origin changes and credentials (see STAGING.md).
- **Real account lifecycle disabled outside emulator.** `admin/accounts.js` only operates against `demo-bursyar` with `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` (returns 503 otherwise). Real collaborator onboarding/offboarding needs an owner-approved Auth Admin runbook or a separately reviewed change.
- **Source trust is human.** The URL validator blocks unsafe schemes/hosts, but cannot prove a website is official. Supervisor/owner source approval and human source checks are the trust boundary. There is one owner; no two-person source approval rule.
- **SQLite is single-instance.** No distributed lock, rate limiter, immutable external audit sink or retention policy. The existing Studio threat notes on hosting still apply.
- **No native-speaker review.** Interface copy and the Dari onboarding translation need native review. Automated axe checks do not certify full WCAG 2.2 conformance.
- **No human penetration test or independent security certification.** The earlier agent audit and this Mission 02 review are automated/self-review. A separate independent audit is requested after these changes.
- **Legacy Admin Studio roles unchanged.** `content`, `translator`, `support`, `analyst`, `auditor` keep their PR #199 Admin Studio kinds; they have no research or scholarship access. Any role changes in PR #199 must preserve the closed legacy scholarship boundary.
- **Production separate concerns.** No production deployment, real collaborator accounts, public hosting, DNS or production auth changes were made.

## Verification summary

| Area | Command | Result |
| --- | --- | --- |
| API/unit authorization and workflow | `node --test admin/research.test.js admin/studio.test.js` | 26 tests passed (see TEST-RESULTS.md for details) |
| Auth emulator lifecycle | `npm run studio:auth` | Passed browser SDK check and full lifecycle script (see TEST-RESULTS.md) |
| Firestore rules emulator | `npm run studio:firestore` | 252 checks passed |
| Storage rules emulator | `npm run studio:storage` | 10 checks passed (anonymous + authenticated, `storage/unauthorized`) |
| Firestore/Storage static rules | `node --test tests/firebase-rules.test.js` | 5 tests passed |
| Admin browser regression + Audit Tab | `node admin/browser.mjs` | Exit 0; 10 modules, audit Tab fixed, mobile draft/review passed |
| Research browser + accessibility | `node admin/research-browser.mjs` | Exit 0; 61 axe runs, lead/expired/logout checks passed |
| Full suite, builds, evaluation, emulator suite | see TEST-RESULTS.md | Recorded after final edits |

The earlier independent audit reviewed commit `0a63149`; a second independent audit reviewed Mission 02 commit `8ca84ee`. Its verified findings were fixed: lead-authored feedback now appears in the researcher dashboard and can be acknowledged (with regression test); Storage emulator checks now require `storage/unauthorized` in anonymous and authenticated contexts; Auth emulator evidence wording was corrected (direct emulator sign-up succeeds but no-claim accounts are denied; public sign-up must be disabled in the Firebase project; phone factor tested, TOTP not exercised); `app.js` handles non-TOTP MFA hints without crashing; source-check metric wording was corrected; unused test scaffolding and mutable request state were removed; CI `verify` failure (inherited `parse5` advisory) and the failed PR-body update (HTTP 403 token scope) are recorded in TEST-RESULTS.md and MISSION-02.md. Remaining audit design items (large closures, duplicated capability checks) are recorded as follow-up, not silently claimed as fixed. This is not human security sign-off.

## Mission 03 security closure

### Dependency advisory resolved

- **Advisory:** GHSA-wp8c-jm64-5g84 / CVE-2026-133245, "parse5 has denial of service through incorrect low-surrogate pairing", CVSS v4 8.7 (high), affected `>= 7.0.0 < 8.1.1`, patched `8.1.1`.
- **Dependency path:** `parse5` is a **direct production dependency** pinned in `package.json` (`8.0.1` before this mission) and imported by `engine/source-fetch.js` (`import {parse} from 'parse5'`). It is not transitive and not a dev-only package.
- **Remediation:** exact version update `parse5` `8.0.1` → `8.1.1` in `package.json` and lockfile; `entities` moves `8.1.0` → `9.0.0` because parse5 8.1.1 requires it. Commit `a7e5836b295f3b8efac5ee11f734b611ad344d53` changes only `package.json` and `package-lock.json`. No suppression, no audit-level change and no unrelated upgrade.
- **Audit result:** `npm audit --omit=dev` exits 0 with 0 vulnerabilities. Full `npm audit` exits 1 with 17 pre-existing dev-only advisories in the `firebase-tools` toolchain tree (14 moderate, 2 high, 1 critical: `cross-spawn`, `tar`, `ws`, `minimatch`, `rimraf`, `semver`, `hono`, `@hono/node-server`, `archiver`, `archiver-utils`, `zip-stream`, `exegesis`, `firebase-tools`, `gaxios`, `gcp-metadata`, `glob`, `google-gax`). These are not hidden and were not fixed here because that would be an unrelated dependency upgrade; they are recorded for a separate toolchain update.

### Architecture and authorization

- `admin/research-access.js` is the single server-enforced capability policy: 28 capabilities and 29 allowed actions. Any unknown action is rejected (400); any unknown role, unknown capability or capacity mismatch is denied (403). Authorization cannot be granted by the browser: session `researchCapabilities` is additive presentation data only.
- MFA-required capabilities and recent-auth flags are part of the policy table. The HTTP gate still enforces MFA globally for `super`/`lead`, verified email, role allowlist, non-blocked UID and 30-minute session age. Task transitions carry their own capabilities (`task.work` for start/submit, `task.decide` for approve/request_changes/complete).
- `admin/research-workflow.js` isolates pure draft/task transition predicates; `admin/research-audit.js` centralizes audit writes; `admin/research-schema.js` holds the research DDL and append-only triggers; `admin/web/research-presentation.js` holds UI copy/DOM helpers. `admin/research.js` retains validation, persistence and resource scope checks; `admin/web/research-ui.js` derives only UI gating from session capabilities.
- Public request/response contracts, SQLite table compatibility and EN/FA/PS behavior are unchanged. The dead legacy-scholarship branches inside `store.change()` were removed so publication has one path through `publishScholarship` / `validate('scholarship')` and exact-version approval is never reimplemented in the store.
- Regression tests: `admin/research-architecture.test.js` covers the capability/action matrix, MFA/stale/deny enforcement, workflow transitions and append-only audit triggers.

### Tamper-resistant audit

Append-only SQLite triggers now reject `UPDATE` and `DELETE` on `research_events`, `research_draft_events` and the Studio `events` table (`admin/store.js`). The architecture test asserts that both update and delete fail with a trigger error. Limit: a local SQLite file can still be altered by someone with filesystem control. An external immutable audit export (hash chain + owner-controlled storage) is required before real accounts/production and is recorded under open risks.

### Protected staging fail-closed gate

- `admin/staging.approval.json` is checked in with `"approved": false`; `admin/staging.js` validates approval reference, exact staging project pattern, exact HTTPS origin (`https://studio-staging.borsiyeh.com` proposed), test-only invited emails, storage/credentials outside the repo and absence of production/Render/Vercel/emulator flags. `admin/staging-check.mjs` exits 1 today with `Staging configuration rejected: Staging not approved`.
- Staging HTTP mode requires invited verified email + MFA + research role for every `/api/studio` request from every role (including researcher), plus exact Host/Origin; it adds strict CSP with no loopback/emulator/`http:`/`unsafe-eval` sources, HSTS, frame denial, COOP/CORP, nosniff, no-referrer and Permissions-Policy. Tests cover the rejection matrix, token gate, no-token denial, GET Host gate and headers. Static GET serves only the SPA shell/assets after exact Host and contains no Studio data. **Private network access is not authenticated by the Node app**; it depends on the provisioning-time Cloudflare Access/Tailscale proxy in front of loopback and is an unverified prerequisite (STAGING.md section 7). Residual: `style-src 'unsafe-inline'` remains for existing UI styles; hosted staging headers are not yet verified because staging is not provisioned.
- `admin/staging-seed.mjs` refuses to run while unapproved and seeds one synthetic draft only. `admin/ops.mjs` validates the staging manifest and path. Unit tests exercise approved-manifest validation, backup/restore gating and staging HTTP behavior using disposable temporary files only.

### Least privilege and single-owner review

- Verification Lead (`lead`) receives no Admin Studio kinds, no GitHub/Firebase/Render/Vercel/Cloudflare credentials and no student data; server policy restricts supervisor actions to source approval/retirement, review feedback, notes and tasks. Owner-only exact-version `approve`, `publish`, `archive` and `reverify` remain enforced. No read-only reviewer role exists; unknown `reviewer` is default-denied.
- Single-owner account administration is evaluated in [SINGLE-OWNER-ADMIN.md](SINGLE-OWNER-ADMIN.md) (mandatory MFA, fresh reauth, server nonce/explicit confirmation, invitation-only, verified email, immediate suspension/token revocation, append-only audit, recovery/emergency access). It is design-only. `admin/accounts.js` dual control and the emulator-only 503 boundary are unchanged; real account provisioning stays disabled.
- Staging proposal, hosting options (recommended Option A within the USD 10/month planning ceiling) and owner approval gate are in [STAGING.md](STAGING.md). No production Firebase/DNS/Cloudflare/Render/Vercel setting was modified.

### Independent audit (Mission 03)

One independent `freebuff-auditor` review ran after the changes. Scores: specification compliance **82/100**, architecture **55/100**, correctness **84/100**, security **84/100**, maintainability **58/100** (SPEC 8/10, DESIGN 5/10, CORRECTNESS 8/10, QUALITY 6/10). It found no runtime failure in the exercised local surface and verified the parse5 closure, capability counts, merge-tree analysis, tests and audit counts. Fixed after the audit: onboarding/assistant now use the single `createResearchAudit` writer; the client capability fallback was removed (UI uses only server-issued capabilities, fail closed); staging docs no longer overstate static-GET authentication and mark private proxy enforcement as an unverified provisioning prerequisite; stale role-check descriptions were corrected. Accepted follow-up documented in LIMITATIONS-AND-COST.md: persistence/validation remain largely in `admin/research.js` and views remain in `admin/web/research-ui.js`; full repository/per-view extraction was not done to avoid a destabilizing rewrite. Staging/private-proxy, live auth and hosted checks remain NOT RUN. See [MISSION-03.md](MISSION-03.md) for the full audit/fix record.
