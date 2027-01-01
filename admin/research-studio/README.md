# BursYar Research Studio V1.0 — Mission 03 Security Closure and Architecture Refinement

Mission 03 closes the dependency advisory, refines the Research Studio architecture, adds an executable fail-closed staging configuration and prepares integration readiness. Mission 02 delivered the trilingual Research Studio and its security boundary. Status: **draft PR #201**; no merge, deploy, hosting change, paid service or real account was created.

## Mission 03 changes

- **Dependency security:** `parse5` updated `8.0.1` → `8.1.1` (direct dependency used by `engine/source-fetch.js`) for GHSA-wp8c-jm64-5g84 / CVE-2026-133245; `entities` follows to `9.0.0` as required by parse5 8.1.1. `npm audit --omit=dev` exits 0 with zero vulnerabilities. No suppression, threshold change or unrelated upgrade. Pre-existing dev-only toolchain advisories are recorded, not hidden.
- **Architecture:** centralized server-enforced capability policy (`admin/research-access.js`), pure workflow transitions (`admin/research-workflow.js`), audit writer (`admin/research-audit.js`), research schema + append-only audit triggers (`admin/research-schema.js`), presentation helpers (`admin/web/research-presentation.js`). `admin/research.js` and `admin/web/research-ui.js` now use these modules. Public contracts, schema and EN/FA/PS behavior are preserved.
- **Single-owner administration:** [SINGLE-OWNER-ADMIN.md](SINGLE-OWNER-ADMIN.md) evaluates mandatory MFA, recent reauth, explicit confirmation, invitation-only, verified email, immediate suspension/token revocation, append-only audit and recovery/emergency access. Design only; dual control is preserved; real account administration stays disabled.
- **Least privilege:** preserved and documented in [PERMISSIONS.md](PERMISSIONS.md); Verification Lead needs no GitHub/Firebase/Render/Vercel/Cloudflare credentials or student data; owner-only exact-version publication; no read-only reviewer role.
- **Protected staging:** [STAGING.md](STAGING.md), `admin/staging.approval.json` (`approved: false`), `admin/staging.js`, `admin/staging-check.mjs`, `admin/staging-seed.mjs`, strict staging CSP and invite/MFA/verified-email gate. Exact proposed project `bursyar-studio-staging-m04`, origin `https://studio-staging.borsiyeh.com`, hosting options and USD 10/month planning ceiling are presented for owner approval. Nothing is provisioned.
- **Integration readiness:** [INTEGRATION-READINESS.md](INTEGRATION-READINESS.md) covers dependency graph, merge simulations, shared files, dependency versions, auth/schema/build compatibility and the safe integration sequence for PR #197, #198, #199 and #201. No merges performed.
- **GitHub evidence:** [PR-201-DESCRIPTION.md](PR-201-DESCRIPTION.md) is the complete replacement PR description with Mission 02 + 03 results. It is used only if GitHub blocks direct PR editing; the actual PR update status is recorded in [TEST-RESULTS.md](TEST-RESULTS.md) and the final report.

## Documents

| Document | Contents |
| --- | --- |
| [MISSION-03.md](MISSION-03.md) | Mission 03 report, verification boundary, blockers and GO/NO-GO decisions |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Components, data model, API, store/UI integration, Mission 03 module split |
| [PERMISSIONS.md](PERMISSIONS.md) | Final role/action/capability matrix and enforcement points |
| [WORKFLOW.md](WORKFLOW.md) | State machine, gates, exact-version approval, sources, tasks and messages |
| [SINGLE-OWNER-ADMIN.md](SINGLE-OWNER-ADMIN.md) | Single-owner account administration design and residual risk |
| [STAGING.md](STAGING.md) | Executable fail-closed staging requirements, proposal, costs, rollback, approval gate |
| [staging.env.example](staging.env.example) | Placeholder staging environment template; no secrets |
| [INTEGRATION-READINESS.md](INTEGRATION-READINESS.md) | PR #197/#198/#199/#201 graph, conflicts, compatibility and sequence |
| [PR-201-DESCRIPTION.md](PR-201-DESCRIPTION.md) | Complete replacement PR #201 description (Mission 02 + 03) |
| [ONBOARDING-LEAD-EN.md](ONBOARDING-LEAD-EN.md) | Verification Lead onboarding package (English) |
| [ONBOARDING-LEAD-FA.md](ONBOARDING-LEAD-FA.md) | Verification Lead onboarding package (Dari; native review required) |
| [ONBOARDING-AND-ADMIN.md](ONBOARDING-AND-ADMIN.md) | Researcher onboarding and owner/admin guide |
| [SECURITY-REVIEW.md](SECURITY-REVIEW.md) | Controls, threat notes, Mission 02/03 findings, open risks |
| [TEST-RESULTS.md](TEST-RESULTS.md) | Actual commands, exit codes, failures, skips and evidence |
| [LIMITATIONS-AND-COST.md](LIMITATIONS-AND-COST.md) | Known limits, cost and GO/NO-GO conditions |
| [MISSION-02.md](MISSION-02.md) | Mission 02 readiness report and owner decisions |
| [screenshots/](screenshots/) | EN/FA/PS screenshots from local browser verification |

## What was delivered

- 10 researcher views: Dashboard, My Tasks, Discover Scholarships, Scholarship Database, Verification Queue, Research Sources, AI Research Assistant, Messages and Feedback, Reports, Research Guidelines.
- Structured scholarship editor where every stated requirement links to a source and an evidence excerpt; unknown fields stay explicitly unknown.
- Workflow: Discovered → Draft → Verification → Submitted for Review → Changes Requested / Approved → Published → Reverification → Archived.
- Owner-only exact-version approval, publication, reverification and archive with audit history; any material change invalidates a previous approval.
- Verification Lead supervisor workflow for source approval, review feedback, notes and tasks.
- Official source onboarding: catalog sources plus custom sources with supervisor approval and human freshness checks.
- Trilingual EN/FA/PS interface with RTL, brand palette `#FEFDFB`, `#1A1A1A`, `#D8D0C8`, `#1E3A5F`, keyboard focus handling and no added UI dependencies.
- Mission 03 server-enforced capability policy, append-only audit triggers, staging fail-closed gate and integration analysis.

## Security boundary summary

- Local disposable fixture tests, local Firebase emulators and local browser checks passed (see [TEST-RESULTS.md](TEST-RESULTS.md) for exact results, including skipped tests).
- No live or staging Firebase project was connected. Real TOTP enrollment/challenge against a live project, live token revocation/Identity Toolkit, hosted staging and production verification are **not verified**.
- Real account provisioning is disabled outside the local Auth emulator harness. Real collaborator onboarding needs owner approval and a separate runbook.
- See [SECURITY-REVIEW.md](SECURITY-REVIEW.md), [STAGING.md](STAGING.md), [SINGLE-OWNER-ADMIN.md](SINGLE-OWNER-ADMIN.md) and [TEST-RESULTS.md](TEST-RESULTS.md).
