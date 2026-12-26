# BursYar Mission 04 — Unified integration, security closure and protected release candidate

Draft, isolated integration candidate on branch `work/mission04-integration-candidate` (base `main` `c0b52e9`; verified code head `6c5c133...` plus documentation commits). **Not merged, not deployed, not provisioned.**

## Decision at a glance

| Environment | Decision |
| --- | --- |
| Local integration | **GO** — draft review and controlled owner acceptance testing |
| Emulator | **GO** — emulator evidence only |
| Hosted staging | **NO-GO** — not approved/provisioned; all hosted checks NOT RUN |
| Production | **NO-GO** — out of scope and blocked by open verification/owner gates |

No merge into `main`, no merge/closure of original PRs, no public deployment, no production change, no paid infrastructure, no DNS/Cloudflare change, no real collaborator accounts, no security/privacy weakening, no new product features.

## Deliverables

| Document | Contents |
| --- | --- |
| [INTEGRATION-REPORT.md](INTEGRATION-REPORT.md) | Current PR audit (including newly opened #203), branch/commits, integration sequence, security/architecture/staging summary, evidence levels |
| [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md) | Branch/PR graph, exact remote refs, overlap matrix |
| [CONFLICT-RESOLUTION.md](CONFLICT-RESOLUTION.md) | Merge conflicts, resolutions, semantic compatibility checks, dependency override policy |
| [SECURITY-REPORT.md](SECURITY-REPORT.md) | Product-wide security review, 17-advisory mapping, findings and residuals |
| [ARCHITECTURE-ASSESSMENT.md](ARCHITECTURE-ASSESSMENT.md) | Mission 03 weaknesses addressed, measured line/coupling benefits, remaining weaknesses |
| [INDEPENDENT-AUDIT.md](INDEPENDENT-AUDIT.md) | Independent `freebuff-auditor` scores and named gaps, remediation status, residual weaknesses |
| [STAGING-ARCHITECTURE.md](STAGING-ARCHITECTURE.md) | All six proposed hostnames, shared vs isolated infrastructure, protected fail-closed staging config, USD 10 cost plan |
| [SINGLE-OWNER-ADMIN-REFINEMENT.md](SINGLE-OWNER-ADMIN-REFINEMENT.md) | Refined single-owner proposal; dual control and disabled real accounts retained |
| [MIGRATION-ROLLBACK.md](MIGRATION-ROLLBACK.md) | Approval-gated migration phases and layer-by-layer rollback plan |
| [OWNER-ACCEPTANCE-CHECKLIST.md](OWNER-ACCEPTANCE-CHECKLIST.md) | Owner acceptance-testing checklist distinguishing local/emulator/hosted staging/production |
| [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md) | Consolidated release-blocker register and exit criteria |
| [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md) | Full command-by-command verification matrix, skips, initial failures fixed, limits |
| [GO-NO-GO.md](GO-NO-GO.md) | Explicit per-environment GO/NO-GO decisions and promotion criteria |
| [PR-DESCRIPTION.md](PR-DESCRIPTION.md) | Authoritative description for the new draft integration PR |

## Quick facts

- 17 development-only advisories → **0 full audit / 0 production audit** with scoped compatible overrides; no suppression/`--force`.
- Unit/integration suite: **1,448 tests, 1,443 pass, 0 fail, 5 pre-existing skips** (latest post-audit rerun); evaluation 60/60; builds pass.
- Emulator: Auth 40, Firestore rules 252, Storage rules 10, public-beta 88 checks/30 axe scans, Studio auth/MFA/dual-control, persistence/workspace suites pass.
- Browser/accessibility: public EN/FA/PS, route/dashboard matrices, Mission 24/25/27/31/33/38–41, Admin Studio, Research Studio (61 axe runs), 320–1920 widths, RTL/LTR pass locally; hosted/live/device/screen-reader not claimed.
- Staging manifest remains `approved: false`; `studio:staging:check` exits non-zero; proposed project `bursyar-studio-staging-m04`, origin `https://studio-staging.borsiyeh.com`, planned cost $0–$8/month ≤ USD 10.
- PR #203 (Mission 41) was discovered open during the current-state audit; its head advanced from `d1591a8` to `4e03bf3` (`c93ebee` saved single-photo review fix + docs) during the independent audit and was re-integrated cleanly (`e346971`, `fcf456a`). Inclusion (incl. accessible review UI controls) remains owner decision M04-B11 and is reversible.
- Session/staging policy deduplicated after independent audit: `studioActionAllowed` and invitation-only `checkStagingToken`, with session policy owning verified email/MFA; architecture tests enforce single source.
