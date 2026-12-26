# Mission 04 — Product-wide security report

Scope: integrated candidate `work/mission04-integration-candidate` at code head `6c5c133...` (Mission 34 baseline + PRs #197, #198/#200/#202, #199, #201 and discovered open PR #203). Evidence is automated local/emulator/browser verification plus code review; it is **not** a penetration test, live Firebase assessment, hosted staging verification or certification.

## 1. Summary verdict

- **Local/emulator security posture: acceptable for controlled owner acceptance and draft review.** No unresolved critical/high production dependency advisory; all 17 reported advisories closed; authorization boundaries are tested server-side.
- **Hosted staging: NO-GO** — not approved or provisioned; all hosted checks are NOT RUN.
- **Production: NO-GO** — out of scope and blocked by open verification/owner decisions listed at the end and in [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md).

## 2. Authentication and session lifecycle

- Admin/Research Studio uses one pure policy module, `admin/session-policy.js` (`evaluateStudioSession`, `isStudioSessionCurrent`), called once in `admin/http.js`.
  - Session age must be `< 1800 s` (30 minutes), with 30 s allowed future clock skew; negative/old/invalid `auth_time` and blocked UIDs return 401.
  - Recent authentication is `|now - auth_time| <= 300 s` (5 minutes), computed once and reused for write/recent checks.
  - Session expiry and blocked-UID state are re-checked after reading the request body to close in-flight revocation races.
- `engine/auth.js` verifies Firebase ID tokens (project, issuer, provider allowlist), rejects anonymous/phone, requires verified email for password sessions and public beta, and enforces enrollment policy (`productionPilotEnrollment` default = closed pilot). Mission 34's optional 4th argument does not weaken existing 3-argument callers.
- Studio login/logout, multiple sessions, expiry and in-flight logout were exercised in `admin/emulator.mjs`, `admin/research-browser.mjs` and browser auth suites (EN/FA/PS).
- Staging mode adds invitation-only verified email + MFA + research role via the same policy; fail-closed until manifest approval.

**Residual limit:** no live Firebase session/revocation verification; all auth evidence is emulator/synthetic.

## 3. Email verification and MFA

- Studio HTTP gate requires `email_verified === true` for every role.
- Privileged Studio roles `super` and `lead` require `firebase.sign_in_second_factor` on every request; owner-only and supervisor approval/decision capabilities also require MFA inside `admin/research-access.js`.
- Staging requires MFA for every session, including researcher, plus a matching allowlisted `test-*@*.invalid|*.test` identity.
- Public engine verifies email for password sessions and in public-beta mode; unverified sessions receive 403 `email_not_verified` before enrollment/enumeration logic.
- Evidence: `admin/studio.test.js`, `admin/research.test.js`, `admin/staging.test.js`, `admin/session-policy.test.js`, Auth emulator 40 checks, Studio auth emulator role/MFA/dual-control matrix, auth browser 102 checks / 24 axe scans, Mission 22 37 checks, Mission 34 public-beta 88 checks / 30 axe scans, Mission 33 email 58 checks.

**Residual limit:** real verification/reset email delivery, provider throttling quotas and live TOTP enrollment were not tested against hosted Firebase.

## 4. Role escalation and privilege boundaries

- Research authorization is central in `admin/research-access.js`: 28 capabilities, 29 actions, unknown action 400, unknown role/capability 403, deny-by-default.
- Role separation:
  - `super` → research owner; Admin Studio 10 modules (legacy `scholarship` kind closed for every role).
  - `lead` → supervisor: sources, tasks, review, notes; **no** draft authoring, link/onboarding, approve, publish, archive or reverify.
  - `researcher` → own drafts/tasks/links/messages/reports/onboarding only; no Admin Studio content kinds.
  - Other roles (including `reviewer`, `content`, `support`, `analyst`, `auditor`, unknown) are denied research access; reviewer has no research read implementation.
- Admin Studio account lifecycle remains dual-control (two distinct verified active owners; target snapshot check; refresh-token revocation) and is enabled only in the disposable Auth emulator project `demo-bursyar`. Any non-emulator runtime returns 503. Real collaborator account administration remains disabled.
- Evidence: `admin/research-architecture.test.js` role matrix and deny tests; `admin/research.test.js` authorization/isolation; `admin/emulator.mjs` role-claim, suspension, revocation and dual-control lifecycle; Research browser lead read-only boundary and owner-only approve/publish/archive/reverify flows.

## 5. API authorization

- Public engine private routes require validated Firebase bearer identity + enrollment; deterministic catalog routes are public/read-limited; CORS/Origin checks apply; per-process limits bound accounts, anonymous users, writes, assessments, heavy routes, in-flight work and total body memory.
- PR #197/#203 proxy hardening is integrated:
  - `BURSYAR_CLIENT_ADDRESS_MODE` remains **`off`** by default (per-address limiter disabled until hosted topology measurement/owner approval, D-13).
  - In `ingress` mode, the shared secret is required on every path including `/health` (403 `ingress_required`); explicit `x-bursyar-client-ip` is mandatory and `X-Forwarded-For` is never a fallback (D-14/D-17).
  - IPv6 failure buckets use /64, IPv4 exact; exact address kept for diagnostics (D-18).
  - No pre-auth address-bucket denial; valid students behind shared/exhausted addresses are admitted; failed auth consumes the bucket; 403 policy failures do not (D-19).
- Evidence: `tests/mission37-proxy-trust.test.js`, `tests/mission41-defect-closure.test.js`, `tests/mission34-limits.test.js`, `tests/request-limits*`, full unit suite; no hosted ingress was configured.

**Residual limit:** hosted topology/CIDRs/ingress secret and shared-address load behavior are still owner/operator gated.

## 6. Researcher and Verification Lead isolation

- All resource queries are scoped server-side by authenticated UID in the repository/read layer: researchers see only their own drafts, tasks, links, reports, threads and messages; lead sees team read/review data but no authoring/owner decisions; owner sees all.
- `lead` cannot call approve/publish/archive/reverify; `researcher` cannot call lead review/source approval/task decisions; cross-researcher reads/edits return 403/404.
- Evidence: `admin/research.test.js` isolation and lead tests, `admin/research-architecture.test.js`, `admin/research-browser.mjs` (researcher/lead/owner flows, 61 axe runs across EN/FA/PS views and widths), latest full 1,448-test suite (1,443 pass, 5 pre-existing skips, 0 fail) after PR #203 current-head sync and session/staging dedup.

## 7. Owner-only publication and approval

- Approval/publish/archive/reverify are `super`-only capabilities requiring MFA and recent auth.
- Approval is bound to exact `submitted_version`, `approved_version` and SHA-256 `approved_hash`; any save creates a new immutable version and clears approval. Approve requires two explicit confirmations and a zero-error publication gate; publish re-checks state/version/hash/gate in a transaction and writes public revision/live tables atomically.
- Public projection returns only public localized fields; evidence, internal notes, versions and research state never enter the public edition. Legacy `kind: scholarship` mutation paths are closed for every role; publication has one Research path.
- Evidence: `admin/research.test.js` version/hash invalidation, gate, duplicate/freshness and publish tests; browser owner approve/publish/reverify/archive flows; `admin/studio.test.js` legacy denial tests.

## 8. Student document privacy

- Browser-local extraction: original PDF/image bytes are sent only when the student explicitly submits reviewed text; local PDF/OCR path keeps original bytes on-device and only reviewed/extracted text is uploaded after consent. OCR/runtime assets load first-party from BursYar; tests assert no off-origin writes/exfiltration.
- Private document store is authenticated and ownership-scoped; per-user document/plan isolation and deletion are tested; Storage rules deny all client reads/writes (`storage.rules`); Firestore rules allow only published scholarship reads, deny drafts/private/user data.
- Consent gates: PDF/image preview consent across EN/FA/PS; document library review accept/correct/reject; legacy 12 KB backend guidance; duplicate protection; erasure and deletion ledger.
- Evidence: Mission 24 journey, PDF UI, widths; Mission 25 PDF/persistence; Mission 27; Mission 31; Mission 33; Mission 38–41 browser/unit; OCR real integration; document review/library/local-pdf/preview; Firestore 252 checks; Storage 10 checks; workspace 32 scenes.

**Residual limit:** real hosted private PDF storage/processing and real device memory behavior were not tested; Mission 38–41 explicitly document OCR digit/token limitations. Private PDF claim is limited to local/synthetic evidence.

## 9. OCR cancellation, recovery and resource limits

- Client limits: TXT 12 KB, PDF/image 20 MB, 50 pages, extracted text 48 KB, OCR language allowlist, bounded timeouts (PDF/image/high-accuracy/OCR load/stall), bounded raster/photo dimensions, PNG/JPEG header checks before decode (D-16), memory-conscious single-page scan reading, one smaller-memory retry, low-memory mode, bounded batch processing and abortable reads.
- Cancellation keeps already-finished pages visible for review, reports unread pages honestly, saves nothing until explicit confirmation; scan recovery/warnings for poor text layers, uncertain/unverified numeric/photo values and inconsistent IELTS/TOEFL claims (D-21). The Mission 41 review pane adds accessible tabs/enlargement and keeps source pages in memory only during pending claim review (D-15).
- Evidence: `tests/mission38-document-intelligence.test.js`, `tests/mission39-scan-fixes.test.js`, `tests/mission40-scan-reliability.test.js`, `tests/mission41-defect-closure.test.js`; HTML/JS browser suites for M38, M39, M40, M41 (EN/FA/PS, RTL/LTR); M24 PDF UI progress/cancel/legacy tests; M25 PDF; real OCR integration; local PDF browser (50-page cap, 51-page rejection, 48 KB text, no external requests); OCR unit/benchmark tests (synthetic benchmark 50 runs regenerated).

**Residual limits:** OCR accuracy is not guaranteed; synthetic benchmarks are not real-document guarantees; no physical-device memory/performance test.

## 10. Audit log integrity

- SQLite audit tables (`events`, `research_events`, `research_draft_events`) are append-only via triggers rejecting UPDATE/DELETE, plus append-only trigger tests; research audit writer centralises event records.
- Every account/research decision records actor, role, resource, action, version/hash/state where relevant, and time; audit survives backup/restore tests.
- **Not implemented:** external immutable audit export, hash chaining/signed daily digests and independent audit review. Required before real account administration or single-owner alternative approval; see [SINGLE-OWNER-ADMIN-REFINEMENT.md](SINGLE-OWNER-ADMIN-REFINEMENT.md) and blocker register.

## 11. Backup and restoration

- Local SQLite rehearsal: 1,500 synthetic accounts, 3 documents each, 39 MiB DB; backup during writes, restore verification every sampled account identical, later deletions preserved, restart-after-kill integrity passed, rollback to PR #194 reader/writer compatibility passed (`REHEARSAL PASSED`).
- **PostgreSQL branch was SKIPPED locally** because PostgreSQL server programs are not installed in this workspace; CI/operator must verify the Postgres rehearsal before hosted production use.
- Admin Studio `admin/ops.mjs` backup/restore unit tests cover verify/restore compatibility, partial-schema refusal, append-only audit, no overwrite/wrong-key, erasure ledger, deleted-account stays deleted.
- Evidence: `verification/mission34-storage-rehearsal.mjs`; `admin/studio.test.js`; `docs/mission34/STORAGE-BACKUP-RESTORE.md`.

**Residual limit:** hosted staging/production backup destination, retention and encryption are owner decisions; no hosted backup was configured.

## 12. CSP and security headers

- Studio server:
  - Demo CSP is loopback-limited; staging/production CSP is strict: `default-src 'none'; script-src 'self'; ... frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com`; no loopback/emulator/unsafe-eval.
  - Headers: `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Frame-Options: DENY`, `Cache-Control: no-store`, `Content-Type-Options: nosniff`; exact Host/Origin gate in staging; HSTS/CSP asserted in staging HTTP tests.
- Public Vercel config after PR #203: CSP `default-src 'self'`, scripts self + Google APIs/gstatic with wasm, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'self'`; `connect-src 'self'` + Firebase token/API hosts only (**no hardcoded Render/backend host**; release-check rejects it). Also `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, HSTS, Permissions-Policy denying camera/mic/geolocation/payment/USB; `/api` and `/health` no-store.
- Engine adds origin checks and security headers; tests cover CORS/headers; staging test covers CSP/headers.
- **Not verified:** live Vercel/Render/CDN header observation and Cloudflare Access/Tunnel behavior (not deployed/provisioned).

## 13. Secret management and supply-chain security

- No live credential patterns (`AIza...`, private keys, `sk-...`, `ghp_...`) were found in tracked files by pattern scan; tracked secret-named files are examples/docs/tests (` .env.example`, `admin/research-studio/staging.env.example`, `docs/CREDENTIAL-VERIFICATION.md`, UI test image/vector).
- Staging credentials path must be absolute, outside repo (`/run/secrets/bursyar-studio-staging.json`); staging store must be outside repo; secrets are injected by environment, never committed; `render.yaml` uses `sync: false` for secret env keys; CI workflow has `permissions: contents: read` and `persist-credentials: false`.
- Dependency closure (see section 14): 0 production and 0 full audit findings after scoped dev-toolchain overrides; lockfile committed; `npm ci` fresh; no `--force`, no audit suppression/threshold change.

**Residual:** `npm ls` prints override/peer annotations in deep optional/CLI trees; owner should include `npm ls` cleanliness in a future toolchain mission. No secrets were provisioned or exposed.

## 14. The 17 reported development-only advisories

Old state (Mission 03 recorded `.work/m03-audit-all.json`): 17 total — 1 critical, 2 high, 14 moderate; production audit (`--omit=dev`) was 0. Current state after lockfile/integration/overrides: **0 total, 0 prod, 0 critical/high/moderate/low/info**. No suppression, no `--force`, no threshold change.

| # | Package | Severity (old) | Chain / issue (old) | Resolution in candidate | Current audit |
| --- | --- | --- | --- | --- | --- |
| 1 | `@hono/node-server` | moderate | path handling; dev toolchain | Mission 34 lockfile update resolved via `firebase-tools 15.40.0` chain | 0 |
| 2 | `archiver` | moderate | via `archiver-utils`/`zip-stream`; dev only | lockfile + scoped overrides (`glob 14.0.9`, `minimatch 11.0.26`, `rimraf 6.1.6`) | 0 |
| 3 | `archiver-utils` | moderate | via `glob`; dev only | `glob 14.0.9` override | 0 |
| 4 | `cross-spawn` | **critical** (old) | command injection on Windows; dev only | Mission 34 lockfile had already moved to patched `cross-spawn` 7.1.2; verified absent in current audit | 0 |
| 5 | `exegesis` | moderate | via `glob`; dev only | `glob 14.0.9` override | 0 |
| 6 | `firebase-tools` | moderate | carrier of dev chain | bumped to 15.40.0 in baseline; scoped overrides complete closure | 0 |
| 7 | `gaxios` | moderate | via `rimraf`; dev only | `rimraf 6.1.6`, `gaxios 7.3.1` overrides | 0 |
| 8 | `gcp-metadata` | moderate | via `gaxios`; dev only | `gaxios 7.3.1`, `gcp-metadata 9.3.0` overrides | 0 |
| 9 | `glob` | moderate | AbortSignal cancellation bypass DoS; dev only | `glob 14.0.9` override | 0 |
| 10 | `google-gax` | moderate | via `rimraf`; dev only | `google-gax 6.18.1`, `rimraf 6.1.6` overrides under `firebase-tools` | 0 |
| 11 | `hono` | moderate | mount path forwarding; dev only | Mission 34 lockfile resolution + baseline update | 0 |
| 12 | `minimatch` | moderate | ReDoS; dev only | `minimatch 11.0.26` override | 0 |
| 13 | `rimraf` | moderate | via `glob`; dev only | `rimraf 6.1.6`, `glob 14.0.9` overrides | 0 |
| 14 | `semver` | moderate | ReDoS; dev only | Mission 34 lockfile resolution via updated toolchain | 0 |
| 15 | `tar` | **high** (old) | unpack DoS; dev only | `tar 8.2.1` scoped override under `firebase-tools` | 0 |
| 16 | `ws` | **high** (old) | memory exhaustion DoS; dev only | Mission 34 lockfile had already moved to patched `ws` 8.23.4; verified absent in current audit | 0 |
| 17 | `zip-stream` | moderate | via `archiver-utils`; dev only | lockfile + scoped overrides | 0 |

Evidence: `package.json` `overrides.firebase-tools`; regenerated `package-lock.json`; `npm ci` clean; `.work/m04-audit-all-post.json` and `.work/m04-audit-prod-post.json` both 0; installed `firebase-tools 15.40.0`, `tar 8.2.1`, `glob 14.0.9`, `minimatch 11.0.26`, `gaxios 7.3.1`, `gcp-metadata 9.3.0`, `parse5 8.1.1`, `entities 9.0.0`. (`google-gax 6.13.0` remains on a different production/optional path; audit reports no advisory for it. `npm ls` override annotations are a tooling note.)

## 15. Security findings and remaining blockers

| Finding | Status | Next gate |
| --- | --- | --- |
| Duplicated session rules in HTTP/staging | Fixed (`admin/session-policy.js`) | Reviewed by architecture tests |
| Staging origin not tied to owner domains | Fixed (`OWNER_DOMAINS` + tests) | Owner approves exact hostname/project |
| D-14/D-17 ingress secret, XFF fallback, D-18 IPv6 /64, D-19 shared-address pre-auth peek, D-20 CSP backend host, D-16 image header caps, D-21 parser uncertainty, D-15 review accessibility | Fixed in integrated PR #203 tree | Owner accepts PR #203 inclusion; hosted ingress not configured |
| D-13 per-address limits | Disabled by default (`off`) pending hosted measurement | Owner/operator approval |
| External immutable audit export / independent audit review | Not implemented | Required before single-owner/real accounts |
| Single-owner administration | Proposal only; dual control intact; real accounts disabled | Separate owner decision + reviewed implementation |
| Live Firebase/Google/email/MFA verification | NOT RUN | Hosted staging verification |
| Hosted staging/private PDF/real device/screen reader | NOT RUN | Owner approval/provisioning/test plan |
| PostgreSQL backup/restore | SKIPPED locally (no Postgres binaries) | CI/operator rehearsal |
| Fluent Dari/Pashto review | 371 rows pending, 0 approved | Human review |

No claim is made that live Firebase verification, physical-device testing, native-language approval or private PDF hosted testing has been completed.
