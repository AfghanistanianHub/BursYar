# BursYar Research Studio V1.0

**Release decision: NO-GO for production, public hosting and real accounts. GO for isolated local review on this branch.**

Research Studio is a least-privilege researcher workspace added to the Admin Studio. It uses the same `/api/studio` HTTP boundary, SQLite store, role checks, MFA and recent-session checks, audit trail, revisions and local test-edition publication pipeline. It adds no npm packages, no paid services and no external network calls.

The work is on branch `work/bursyar-research-studio` and targets `work/bursyar-admin-studio` (PR #199) through a draft PR. PR #199 is not modified, merged or deployed.

## Documents

| Document | Contents |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Components, data model, API, store and UI integration |
| [PERMISSIONS.md](PERMISSIONS.md) | Role and action matrix, enforcement points, revocation |
| [WORKFLOW.md](WORKFLOW.md) | State machine, gates, exact-version approval, sources, tasks and messages |
| [ONBOARDING-AND-ADMIN.md](ONBOARDING-AND-ADMIN.md) | Researcher onboarding guide and owner/admin guide |
| [SECURITY-REVIEW.md](SECURITY-REVIEW.md) | Controls, threat notes, independent audit and open risks |
| [TEST-RESULTS.md](TEST-RESULTS.md) | Automated, browser, accessibility and build results |
| [LIMITATIONS-AND-COST.md](LIMITATIONS-AND-COST.md) | Known limits, cost and dependency report, GO/NO-GO conditions |
| [screenshots/](screenshots/) | EN/FA/PS screenshots from the local browser verification |

## What was delivered

- 10 researcher views: Dashboard, My Tasks, Discover Scholarships, Scholarship Database, Verification Queue, Research Sources, AI Research Assistant, Messages and Feedback, Reports, Research Guidelines.
- Structured scholarship editor where every stated requirement links to a source and an evidence excerpt; unknown fields stay explicitly unknown.
- Workflow: Discovered → Draft → Verification → Submitted for Review → Changes Requested / Approved → Published → Reverification → Archived.
- Owner-only exact-version approval, publication into the existing `scholarship` live revisions (local test edition), reverification and archive with audit history.
- Official source onboarding: catalog sources plus researcher-submitted custom sources that need owner approval and human freshness checks.
- Tasks, messages, feedback corrections, unread tracking, acknowledgements, onboarding checklist and real weekly/monthly/range reports.
- Trilingual EN/FA/PS interface with RTL, brand palette `#FEFDFB`, `#1A1A1A`, `#D8D0C8`, `#1E3A5F`, keyboard focus handling and no added dependencies.
- AI assistant is marked unavailable in this isolated Studio. No provider is configured and no data leaves the Studio.

## Quick local run

From the repository root (Node 24.12–24.x, npm 11):

```sh
npm ci --no-audit --no-fund
npm run studio:build
node --test admin/research.test.js admin/studio.test.js
npm run studio:research-browser   # needs Chromium via CHROMIUM or Playwright cache
node admin/server.js              # local Studio on 127.0.0.1:4190, starts locked
```

`admin/server.js` requires the existing Admin Studio runtime configuration and real Firebase authentication. It never accepts emulator tokens or fixture identities. The browser script uses the disposable in-memory fixture with synthetic roles only.
