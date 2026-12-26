# Mission 04: Unified integration, security closure and protected release candidate

> Draft integration PR — **do not merge without separate owner approval**. Base `main` (`c0b52e9`), head `work/mission04-integration-candidate`. No merge into `main`, no closure of original PRs, no deploy/production/DNS/Cloudflare/paid infrastructure/real accounts/new product features.

## Summary

This draft integrates the verified Mission 34 public-beta readiness baseline with the open product lines and closes security, integration and release-readiness gaps:

- **PR #197** (`ae8b848`, Mission 37 trusted-proxy hardening)
- **PR #198** (`cfc9098`, Mission 38–40 OCR/document intelligence, including merged #200/#202)
- **PR #199** (`1e91743`, Admin Studio)
- **PR #201** (`e619041`, Research Studio + Mission 03)
- **PR #203** (initial audited head `d1591a8`; current head advanced during independent audit to `4e03bf3`, incl. `c93ebee` saved single-photo original-page fix) — newly discovered current open draft on the same Mission 34 baseline; merged cleanly (`e346971`, `fcf456a`) because it closes security/OCR/accessibility defects already present in #197/#198. It adds accessible review tabs/enlargement/retained-preview UI controls (defect closure, outside the four originally named PRs), so inclusion is owner decision M04-B11 and reversible by reverting `fcf456a`/`e346971`. Snapshot pinned at `4e03bf3`; later upstream changes require re-audit.
- Mission 04: scoped dependency closure, server/UI architecture split, centralized session policy, owner-domain staging gate, documentation/deliverables.

Original PRs remain open and unmodified. Full details:

- [Integration report](docs/mission04/INTEGRATION-REPORT.md) · [Dependency graph](docs/mission04/DEPENDENCY-GRAPH.md) · [Conflict resolution](docs/mission04/CONFLICT-RESOLUTION.md)
- [Security report](docs/mission04/SECURITY-REPORT.md) · [Architecture assessment](docs/mission04/ARCHITECTURE-ASSESSMENT.md) · [Independent audit](docs/mission04/INDEPENDENT-AUDIT.md)
- [Staging architecture](docs/mission04/STAGING-ARCHITECTURE.md) · [Single-owner refinement](docs/mission04/SINGLE-OWNER-ADMIN-REFINEMENT.md)
- [Migration and rollback](docs/mission04/MIGRATION-ROLLBACK.md) · [Owner acceptance checklist](docs/mission04/OWNER-ACCEPTANCE-CHECKLIST.md)
- [Release blockers](docs/mission04/RELEASE-BLOCKERS.md) · [Verification results](docs/mission04/VERIFICATION-RESULTS.md) · [GO/NO-GO](docs/mission04/GO-NO-GO.md)

## Exact branch and commits

- Branch: `work/mission04-integration-candidate` (isolated disposable candidate; target `main` `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`)
- Verification base before docs: `6c5c1335c207e7729732d5c45c55631d105ba695`; docs commit `dea33d919dfe7cdcf97da9d6121a2d27be491401` (clean-tree `release:check` passed); PR #203 current-head merge `fcf456a` (`4e03bf3`); final audit-remediation commit is the PR #204 head (session/staging dedup + independent audit docs)
- Integration sequence: `524347c` (Mission 34 `4bfdd76`) → `ffcc261` (#197) → `f1d3b3b` (#198/#200/#202) → `3c9455a` (#199) → `3f1ddba` (#201) → `1718879` (scoped dependency overrides) → `f96a70b` (architecture/session/staging) → `f127963` (test stabilization) → `e346971` (#203 `d1591a8`) → `6c5c133` (timer test stabilization) → `dea33d9` (Mission 04 docs) → `fcf456a` (PR #203 `4e03bf3`) → audit-remediation commit (PR #204 head)

## Conflict resolution

Only two content conflicts occurred, both in `package.json` (PR #199, PR #201), resolved as deliberate union preserving Mission 34/#197/#198 scripts/dependencies + 10 Studio scripts + Research scripts; `package-lock.json` regenerated and locked with fresh `npm ci`. PR #203 auto-merged only `package.json`. All semantic overlap checks (auth optional enrollment arg, catalogue deadlines, storage/deny rules, Vercel CSP, proxy limits, OCR/parser, staging config) are documented with regression evidence. See [CONFLICT-RESOLUTION.md](docs/mission04/CONFLICT-RESOLUTION.md).

## Security and supply-chain closure

- All 17 previously reported development-only advisories are closed with narrowly scoped compatible overrides under `firebase-tools` (`tar 8.2.1`, `glob 14.0.9`, `minimatch 11.0.26`, `rimraf 6.1.6`, `gaxios 7.3.1`, `gcp-metadata 9.3.0`, `google-gax 6.18.1`) keeping the Mission 34 lockfile fixes (`cross-spawn`, `ws`, `parse5 8.1.1`, `entities 9.0.0`). `npm audit` and `npm audit --omit=dev` both exit 0; no suppression, no threshold weakening, no `--force`.
- Single centralized Studio session policy (`admin/session-policy.js`): 30-min sessions, 5-min recent auth, privileged MFA, verified email, staging invitation/MFA gate, and shared `studioActionAllowed` recent/MFA gate for account and publish/approve/archive actions. After independent audit, `checkStagingToken` is invitation-email allowlist only; session policy owns verified-email/MFA (staging requires a second factor for every research role including researcher); `http.js`/`staging.js` no longer re-derive token rules (architecture tests assert single source).
- Research capability policy preserved (28 capabilities, 29 actions, deny-by-default), owner-only exact-version approval/publication/archive/reverification, lead-isolated review, researcher scoping, legacy `scholarship` path closed.
- PR #203 fixes: ingress secret on every path including `/health`, explicit client-IP header only (no XFF fallback), IPv6 /64 buckets, post-auth shared-address accounting, same-origin Vercel CSP without backend host, image dimension header caps, accessible review tabs/dialog and retained in-page preview, parser uncertainty rules. `BURSYAR_CLIENT_ADDRESS_MODE` remains `off` (D-13).
- Staging manifest fail-closed (`approved: false`), project `bursyar-studio-staging-m04`, exact origin `https://studio-staging.borsiyeh.com`, owner-domain validation (`borsiyeh.com`/`borsiyeh.org`), test-only invitees, storage/credentials outside repo, no production/emulator flags.
- Architecture correction from independent audit: current `studioServer` validates one exact Host/Origin per process; `admin.borsiyeh.com` and `research.borsiyeh.com` are not supported as two hostnames on one process and would require separate approved instances (or a future reviewed multi-origin design). STAGING-ARCHITECTURE now states this explicitly; no multi-origin support is claimed.

## Architecture and maintainability

- `admin/research.js` 1,908 → 934 lines; persistence (`research-repository.js` 594), read models (`research-read.js` 476), draft workflow (`research-drafts.js` 410), validation (`research-validation.js` 115), constants (24). Architecture test enforces no SQL in controller/workflow/validation/read layers.
- `admin/web/research-ui.js` 1,701 → 173-line shell + four bounded view modules (288–483 lines); UI uses only server-issued capabilities, no client fallback. Studio build and browser flows with 61 axe runs pass.
- Staging owner-domain validator and session policy tests added (incl. behavioral tests for `studioActionAllowed` and staging researcher MFA); test timing races stabilized without weakening assertions. Independent audit scores at initial snapshot: SPEC 7, DESIGN 6, CORRECTNESS 6, QUALITY 7, Security 8, Maintainability 6 /10; named high/medium gaps were addressed or explicitly dispositioned in `docs/mission04/INDEPENDENT-AUDIT.md` (no second auditor run permitted).

## Verification (local + emulator; hosted staging and production NOT run)

- `npm test`: latest post-audit **1,448 tests, 1,443 pass, 0 fail, 5 pre-existing skips** (was 1,446/1,441 before PR #203 current-head sync), plus research freshness gate OK. Targeted post-audit suite 33/33 pass.
- `npm run test:evaluation`: 60 checks pass.
- `npm run build`, `npm run studio:build`, `npm run localization:audit`: pass (371 translation rows pending human review, 0 approved).
- `npm audit` / `npm audit --omit=dev`: both 0 vulnerabilities.
- Emulator: Auth 40 checks, Firestore rules 252, Storage rules 10, public-beta 88 checks/30 axe scans, Studio auth/dual-control/MFA, Mission 22 37 checks, Auth browser 102 checks/24 axe scans, Mission 24 journey, Mission 25 persistence, workspace 32 scenes — pass.
- Browser: public EN/FA/PS suite 15 cases (248 s), public route matrix 108 screenshots, dashboard visual 108 shots, Mission 24 PDF UI 6 checks + widths 27 checks, Mission 25 PDF, Mission 27 67 checks, Mission 31 320 px, Mission 33 two-tab 54 checks, Mission 38/39/40/41 OCR and browser (Mission 41 rerun includes saved single-photo original-page preview EN/FA/PS), document review/library/local PDF/preview (document-review rerun EN/FA/PS post-audit), Research browser (30 view/language width checks, 61 axe), Studio browser (30 view/language width checks), signed-out/auth feedback/linking — pass. Localization audit rerun post-audit exit 0. Suites before the PR #203 merge and post-merge/post-audit reruns are distinguished in [VERIFICATION-RESULTS.md](docs/mission04/VERIFICATION-RESULTS.md).
- Backup/restore: SQLite rehearsal passed (1,500 accounts; backup/restore/restart/rollback compatibility). **PostgreSQL rehearsal skipped locally** (no server binaries).
- **NOT RUN / NOT CLAIMED:** hosted staging (all ten checks), live Firebase/Google/email/TOTP, physical devices, real screen reader, private PDF on hosted staging, production deployment, production dependency changes beyond audit-verified lockfile/overrides. Desktop WebKit CI is not an iPhone.
- Clean-tree `npm run release:check` passed exit 0 at `dea33d9` (build stamp, RELEASE.md rows, frontend/backend commit parity, rehearsal smoke); it is rerun on the audit-remediation commit, and final required GitHub Actions checks on PR #204 head are the release gate (status recorded in PR checks/final hand-off).

## Single-owner administration

Refinement only: existing dual-control code and emulator-only account boundary remain; real accounts remain disabled. Proposal adds WebAuthn/TOTP requirement, 120-second re-authentication, single-use server nonce + typed confirmation, cooling-off, recovery/break-glass runbook, independent audit review and external immutable audit export — all prerequisites for a separate reviewed change and explicit owner approval. No dual-control protection disabled or relaxed. See [SINGLE-OWNER-ADMIN-REFINEMENT.md](docs/mission04/SINGLE-OWNER-ADMIN-REFINEMENT.md).

## Staging and domains (proposal only)

Evaluates all six proposed hostnames on `borsiyeh.com`/`borsiyeh.org`: public apex, `admin.`, `research.`, `studio-staging.` (chosen executable staging origin), `staging.` (reserved for optional full-stack public-beta staging), `api.` (production only); Studio stateful SQLite host isolated from public CDN/API, staging isolated with separate Firebase project/credentials/storage/Cloudflare Access. Planned cost $0–$8/month within USD 10 ceiling. **Nothing provisioned; DNS/Cloudflare unchanged; no approval implied.** See [STAGING-ARCHITECTURE.md](docs/mission04/STAGING-ARCHITECTURE.md).

## Independent audit

One read-only independent review was completed at `dea33d9`; full report with scores and remediation table: [docs/mission04/INDEPENDENT-AUDIT.md](docs/mission04/INDEPENDENT-AUDIT.md). It found PR #203 had advanced to `4e03bf3` including a saved single-photo review bug fix (integrated via `fcf456a` and re-verified), duplicated staging/session token checks (fixed with centralized session/action/staging policy and tests), the independent-assessment placeholder (this section/document fixes it), an unsupported multi-host Studio proposal (corrected to one exact origin per process in STAGING-ARCHITECTURE), and unapproved PR #203 review-UI scope (documented as reversible owner decision M04-B11). Residual items: large research modules/shared view state, source-regex SQL boundary test, doc repetition, timing-sensitive harness waits, final PR-head CI as gate, and all hosted/live/unverified limits. No second auditor run was performed (one-review constraint).

## Decisions and blockers

- **Local integration: GO** for draft review and owner acceptance testing.
- **Emulator: GO** for emulator evidence only.
- **Hosted staging: NO-GO** (not approved/provisioned; all hosted checks NOT RUN; manifest `approved: false`).
- **Production: NO-GO** (explicitly forbidden here; open gates include hosted staging, live auth/email, fluent localization 371 pending/0 approved, physical-device/screen-reader/private-hosted testing, PostgreSQL rehearsal, external immutable audit export, single-owner/dual-control decision, D-13 topology measurement, load test, owner data decisions).
- Consolidated register and exit criteria: [RELEASE-BLOCKERS.md](docs/mission04/RELEASE-BLOCKERS.md) and [OWNER-ACCEPTANCE-CHECKLIST.md](docs/mission04/OWNER-ACCEPTANCE-CHECKLIST.md).

## Review guide

1. Review integration/PR audit and dependency graph; confirm PR #203 inclusion decision.
2. Review security report and 17-advisory mapping; check overrides and lockfile.
3. Review architecture split and architecture boundary tests.
4. Review staging manifest/validator and domain/cost proposal; do not approve provisioning implicitly.
5. Review verification results and limits; run `npm test`/CI and owner checklist locally/emulators.
6. No merge/deploy/DNS/production action is part of this PR.
