# Limitations, cost and release decision

## Known limitations

- **Isolated development branch only.** No production, staging, hosting, DNS, Cloudflare, Render, Vercel, Firebase project, real accounts or public-site deployment were touched. PR #199 is untouched; PR #201 remains a draft stacked on PR #199. Staging is an executable fail-closed gate with a checked-in **unapproved** manifest (`admin/staging.approval.json`, `approved: false`); no staging project or infrastructure exists.
- **Hosted staging and live authentication are not verified.** Auth, Firestore rules and Storage rules passed local disposable emulators. Auth emulator evidence uses role-claim gating and the emulator's phone second-factor challenge; live TOTP enrollment/challenge, public sign-up disabled in the Console, live token revocation, Identity Toolkit and hosted staging behavior are not verified because no staging project or owner authorization exists.
- **Real account lifecycle disabled outside emulator.** `admin/accounts.js` only operates against `demo-bursyar` with the local Auth emulator (`FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`); it returns 503 otherwise. Real collaborator onboarding/offboarding needs an owner-approved Auth Admin runbook or a separately reviewed feature. The single-owner alternative is design-only in [SINGLE-OWNER-ADMIN.md](SINGLE-OWNER-ADMIN.md); dual control stays in place until independent review and explicit owner approval.
- **Read-only reviewer not implemented.** Unknown role `reviewer` is rejected with 403 (default deny). A read-only reviewer role is not required or implemented; any future reviewer role is a separate scoped change with tests.
- **Legacy/Admin closure works; other Admin roles unchanged.** `content`, `translator`, `support`, `analyst` and `auditor` keep their PR #199 Admin Studio kinds and have no research or scholarship access. The unstructured legacy `scholarship` kind and search route are closed for every role; scholarship records change only through exact-version Research Studio approval and publication.
- **Append-only audit is local-file protection only.** SQLite triggers reject UPDATE and DELETE on `research_events`, `research_draft_events` and Studio `events` (tested), but someone with filesystem control can still tamper with the SQLite file. An external immutable audit export (hash chain, owner-controlled storage) and retention policy are required before real accounts/production.
- **Domain boundaries are only partially separated.** Mission 03 extracted capability policy, workflow predicates, audit writing, schema and UI presentation helpers, but `admin/research.js` (~1,900 lines) still owns validation, persistence and resource scope checks in one closure, and `admin/web/research-ui.js` (~1,700 lines) still renders all views in one SPA module. Persistence/repository extraction and per-view modules are scoped follow-up refactoring, not release blockers for local review and not done here to avoid destabilizing the draft. The single audit record writer is now used by all research actions (including onboarding and assistant).
- **Staging private network access is external.** The Node server enforces exact Host on static GET, Host+Origin+token on `/api/studio`, and invite/MFA/role checks on API calls; static GET serves only the SPA shell/assets with no Studio data. It does not authenticate the network/proxy itself. Cloudflare Access/Tailscale in front of loopback is a provisioning-time prerequisite and is not verified locally; the hosted network-deny test remains NOT RUN.
- **Residual staging CSP exception.** Staging CSP is strict and has no loopback/emulator/`http:`/`unsafe-eval` sources; `style-src 'self' 'unsafe-inline'` remains for existing UI styles and must be reviewed before production.
- **Dev dependency advisories remain.** `npm audit --omit=dev` is clean (0 vulnerabilities) after `parse5 8.1.1`. Full `npm audit` still reports 17 pre-existing dev-only advisories in the `firebase-tools` toolchain tree (14 moderate, 2 high, 1 critical). They are recorded, not suppressed; fixing them would be an unrelated dependency upgrade.
- **Single-instance SQLite.** Local and staging use a single SQLite file; no distributed lock, rate limiter or external immutable audit sink. The existing Studio threat notes on hosting still apply.
- **No human certification.** No native-speaker review (Dari/Pashto), no assistive-technology session audit, no human penetration test. Automated axe checks (61 runs) do not certify full WCAG 2.2.
- **PR stack and integration unresolved.** PR #197/#198 are based on `work/mission34-public-beta-readiness`; PR #199/#201 are based on `main`. `package.json` conflicts are expected on integration; see [INTEGRATION-READINESS.md](INTEGRATION-READINESS.md). PR #198 also contains merged PR #200/#202 commits whose scope needs confirmation. No merge was performed.
- **GitHub PR body update blocked:** Mission 03 retried the PR #201 description update after push and GitHub returned HTTP 403 (`Resource not accessible by personal access token`). The PR body remains stale; the complete Mission 02 + Mission 03 replacement is in [PR-201-DESCRIPTION.md](PR-201-DESCRIPTION.md), and the repo docs contain the evidence. Owner action with a token that has PR write permission is needed.
- **External preview check:** repository-configured external integrations ran on push. Vercel Preview Comments/status succeeded; `Amplify Gen 3: bursyar (preview)` failed (external AWS Amplify preview deployment). This is outside the `BursYar web checks` workflow and was not configured or modified by Mission 03; no production hosting or settings were changed. It remains an unresolved external check.

## Cost and dependency report

| Item | Status / estimate |
| --- | --- |
| npm production dependency audit | `npm audit --omit=dev` exit 0, **0 vulnerabilities**; `parse5` `8.1.1` (from `8.0.1`), `entities` `9.0.0` (required by parse5 8.1.1) |
| npm packages | No new runtime package added in Mission 03; only the targeted parse5/entities security update and two script entries (`studio:staging:check`, `studio:staging:seed`) |
| npm dev advisories | 17 pre-existing advisories in the `firebase-tools` tree (14 moderate, 2 high, 1 critical); out of scope for this mission, not suppressed |
| AI provider | $0; no provider configured, `assistant` returns `provider_not_configured`; no paid AI |
| Firebase / Firestore / Storage | $0 locally (emulator). Staging: Firestore/Storage unused or minimal ($0); Firebase Auth + TOTP estimated **$0–$4/month** for a handful of test identities. Confirm Spark vs Blaze/Identity Platform requirement before enabling billing |
| Protected staging (planning ceiling **USD 10/month**) | **Option A (recommended):** existing private host $0 or smallest VPS $5–$6 + Cloudflare Tunnel/Access free tier + backups $0 + Firebase $0–$4 = **$0–$10/month**. **Option B:** existing machine + Tailscale free + Firebase $0–$4 = **$0–$4/month** (exact `*.ts.net` hostname must be owner-approved). **Option C:** managed container with persistent disk + IAP = **$5–$15+**, likely exceeds ceiling; not recommended. Estimates only; no purchase or provisioning authorized |
| Production | **Not costed or approved.** Requires separate sizing, monitoring, incident response, backup retention, external audit sink and Firebase/Google Cloud budget approval |
| Operational effort | Owner review of exact-version approval/publication, source approvals, account governance; Verification Lead supervision of sources, review feedback and tasks; researcher evidence entry |

## Remaining blockers

1. **Owner authorization for staging:** exact dedicated non-production Firebase project ID (`bursyar-studio-staging-m04` proposed), exact HTTPS origin (`https://studio-staging.borsiyeh.com` proposed), hosting option/access-control owner, service credentials outside the repo, named invited test identities (`allowedEmails`), budget within USD 10/month and a reviewed commit setting `approved: true` with `ownerApprovalRef`. Staging stops at this boundary.
2. **Hosted staging verification:** all checks in STAGING.md section 7 are NOT RUN until staging is provisioned.
3. **Live Firebase verification:** live TOTP enrollment/challenge, public sign-up disabled setting, live token revocation, Identity Toolkit and hosted session/header behavior are unverified.
4. **Real account lifecycle / single-owner administration:** dual-control code remains emulator-only; the single-owner alternative needs independent security review, an external immutable audit sink, a rehearsed recovery/break-glass runbook and explicit owner approval before any separate code change.
5. **Human review:** independent human security review, native Dari/Pashto review (including `ONBOARDING-LEAD-FA.md`), assistive-technology/WCAG 2.2 audit and owner sign-off are outstanding.
6. **PR stack integration:** separate authorization required for PR #197/#198 into mission34, promotion of mission34 to main, then rebase/integration of PR #199 and PR #201 with `package.json`/lockfile resolution and full CI; confirm PR #198's merged PR #200/#202 scope first.
7. **Dev toolchain advisories:** 17 pre-existing advisories in `firebase-tools` dev tree need a separate dependency update and regression pass.
8. **External audit sink and CSP inline-style cleanup:** required before real accounts/production.
9. **GitHub evidence:** GitHub Actions CI on `7ef570e` is green (runs 51858036437 and 51858032626, all 7 workflow jobs successful). PR #201 description update failed with HTTP 403; apply [PR-201-DESCRIPTION.md](PR-201-DESCRIPTION.md) once the owner has PR write access. External Amplify Gen 3 preview check failed (non-workflow integration).

## GO / NO-GO

- **Local review: GO.** Local unit/API/security tests (955 total, 950 pass, 5 pre-existing optional-runtime skips), focused Mission 03 tests (41/41), evaluation (60 checks), public build, admin build, browser suites (61 axe runs + Admin regression), Auth/Firestore/Storage/full emulator suites and backup/restore tests passed. Evidence is local/emulator only.
- **CI / dependency security: GO.** `npm audit --omit=dev` exits 0 and parse5 is patched. GitHub Actions `BursYar web checks` runs 51858036437 (`pull_request`) and 51858032626 (`push`) on `7ef570e` both completed **success** with all 7 jobs green (`verify`, `emulator`, `browser`, `docling-integration`, `presidio-integration`, `trafilatura-integration`, `macos-helper`). Full `npm audit` dev toolchain advisories remain recorded; external `Amplify Gen 3` preview check failed (non-workflow integration).
- **Protected staging: NO-GO until owner approval and provisioning.** Executable fail-closed configuration is ready and tested (`approved: false`), but no owner-approved project, origin, credentials, access path or budget exist. Do not deploy.
- **Real collaborator onboarding: NO-GO.** Requires staging verification, owner-approved single-owner or dual-control decision, real account lifecycle runbook, external audit sink, native-language review and owner approval.
- **Production release: NO-GO.** Requires staging verification, live Firebase verification, human security review, native-language/accessibility review, production migration/backup/rollback rehearsal, budget/monitoring plan, integrated PR stack and owner sign-off.

Conditions before requesting a later staging decision:

- [ ] Owner approves the exact staging project ID, exact HTTPS origin/hostname, hosting option and cost within the USD 10/month planning ceiling.
- [ ] Owner fills `allowedEmails` with named test-only identities and `ownerApprovalRef`, and merges a reviewed manifest commit with `approved: true`.
- [ ] Provision the separate Firebase project with Email/Password only, public sign-up disabled, verified test emails, TOTP MFA enrolment, exact authorized domain/API key restriction, published-only Firestore rules and Storage deny-all.
- [ ] Put Cloudflare Access/Tailscale in front of loopback, verify no anonymous route and verify strict headers/CSP.
- [ ] Run all STAGING.md section 7 checks (invite/MFA/role denial, network denial, headers, expiry/reauth, backup/restore, no production data) and record commands/exit codes/date/commit.
- [ ] Approve a real collaborator onboarding/offboarding runbook and decide dual-control vs reviewed single-owner alternative (with external immutable audit export and recovery drill).
- [ ] Independent human security review of the integrated Admin + Research Studio change set; address findings.
- [ ] Native Dari/Pashto copy review (including `ONBOARDING-LEAD-FA.md`) and assistive-technology audit.
- [ ] Integrate PR #197/#198/#199/#201 in the documented safe sequence with full CI, lockfile/package resolution and separate merge approval.
- [ ] Review whether the read-only reviewer role is needed later; if yes, specify read scope and tests before implementation.
- [ ] If AI assistance is ever desired, approve a provider, data-processing terms, budget and suggestion-only workflow that never turns AI output into evidence.
- [ ] Re-run full tests, builds, browser verification and evaluation on the final integrated base, then obtain owner sign-off.
