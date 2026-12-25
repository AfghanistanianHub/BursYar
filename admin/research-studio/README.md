# BursYar Research Studio V1.0 — Mission 02 Security Hardening

**Release decision: NO-GO for production, public hosting and real collaborator onboarding. NO-GO for protected staging until the owner authorizes a separate Firebase project and origin (see [STAGING.md](STAGING.md)). GO for local review and emulator verification on this branch.**

Research Studio is a restricted, least-privilege research and scholarship verification workspace added to Admin Studio. It uses the same `/api/studio` HTTP boundary, SQLite store, role checks, MFA and recent-session checks, audit trail, revisions and local test-edition publication pipeline. It adds no npm packages, no paid services and no external network calls.

The work is on branch `work/bursyar-research-studio` and targets `work/bursyar-admin-studio` (PR #199) through draft PR #201. PR #199 is not modified, merged or deployed. Do not merge to `main`.

## Mission 02 changes

- Closed legacy `kind: 'scholarship'` Admin Studio access for every role, including owner; removed the legacy search route; added HTTP and store denials and updated tests to assert denial.
- Added `studioRole: 'lead'` (Verification Lead) with server-enforced supervisor scope: reads all research work, approves/retires sources, requests changes, adds notes, creates and transitions tasks, but cannot author drafts, approve, publish, archive or reverify. Read-only reviewer is not implemented and returns 403.
- Enforced MFA globally for `super` and `lead` sessions. Researchers have no Admin Studio kinds.
- Verified Auth lifecycle, Firestore rules and Storage rules in local Firebase emulators (role-claim-gated access, direct emulator sign-up without claim denied by Studio, verified email, phone second-factor MFA, suspension, role removal/grant, token revocation, existing-session invalidation, cross-workspace isolation, published-only public reads, deny-all private writes/storage; public sign-up disabling and TOTP enrollment are staging-only checks).
- Fixed the inherited Audit view Tab regression with a focusable named region; both Admin Studio and Research Studio browser suites pass.
- Added protected staging configuration template and owner-approval gate; not deployed.
- Added English and Dari Verification Lead onboarding packages (Dari requires native review).
- Added API tests for lead matrix, legacy/Admin denials, forged fields, approval invalidation and backup compatibility.

## Documents

| Document | Contents |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Components, data model, API, store and UI integration |
| [PERMISSIONS.md](PERMISSIONS.md) | Final role/action matrix, enforcement points, revocation |
| [WORKFLOW.md](WORKFLOW.md) | State machine, gates, exact-version approval, sources, tasks and messages |
| [ONBOARDING-LEAD-EN.md](ONBOARDING-LEAD-EN.md) | Verification Lead onboarding package (English) |
| [ONBOARDING-LEAD-FA.md](ONBOARDING-LEAD-FA.md) | Verification Lead onboarding package (Dari; native review required) |
| [ONBOARDING-AND-ADMIN.md](ONBOARDING-AND-ADMIN.md) | Researcher onboarding and owner/admin guide |
| [SECURITY-REVIEW.md](SECURITY-REVIEW.md) | Controls, threat notes, Mission 02 findings, open risks |
| [STAGING.md](STAGING.md) | Protected staging plan, environment, costs, rollback, approval gate |
| [staging.env.example](staging.env.example) | Placeholder environment template; no secrets |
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
- Trilingual EN/FA/PS interface with RTL, brand palette `#FEFDFB`, `#1A1A1A`, `#D8D0C8`, `#1E3A5F`, keyboard focus handling and no added dependencies.

## Security boundary summary

- Local disposable fixture tests and local Firebase emulators passed.
- No live or staging Firebase project was connected. Real TOTP enrollment/challenge against a live project and hosted deployment are **not verified**.
- Real account provisioning is disabled outside the local Auth emulator harness. Real collaborator onboarding needs owner approval and a separate runbook.
- See [SECURITY-REVIEW.md](SECURITY-REVIEW.md), [STAGING.md](STAGING.md) and [TEST-RESULTS.md](TEST-RESULTS.md).
