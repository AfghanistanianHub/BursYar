# Mission 04 — Unified integration report

Status: **draft integration candidate for independent review and owner acceptance. Not merged, not deployed, not provisioned.**

Date: 2026-12-26 (UTC)
Branch: `work/mission04-integration-candidate` (isolated, disposable candidate; draft integration PR targets `main`)
Baseline: `main` `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`
Verified code/verification head: `6c5c1335c207e7729732d5c45c55631d105ba695` (documentation-only commits follow this report).

## 1. Repository and pull-request audit

The current remote state was queried from GitHub on 2026-12-26. Exact remote heads were fetched and compared with local integration inputs. Nothing was merged into `main`, and no original PR was merged, closed, rebased or force-pushed.

Remote `main` at audit time: `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (unchanged from the Mission 04 starting point).

| PR | Title | Remote HEAD (verified) | Base | Mergeable / state | GitHub checks (observed) |
| --- | --- | --- | --- | --- | --- |
| #197 | Mission 37: harden trusted proxy and rate-limit address trust | `ae8b848137dc3f437a53a722167bbd171b4e9adf` | `work/mission34-public-beta-readiness` @ `4bfdd761c0202d7e303b0feface4032357cce73b` | `mergeable=true`, `unstable` | `verify`, `browser`, `emulator`, `trafilatura-integration`, `docling-integration`, `presidio-integration`, `macos-helper`: success ×2; Vercel status success; Amplify preview in progress (non-required) |
| #198 | Mission 38: high-accuracy local PDF, OCR and academic document intelligence | `cfc90982e7e46ff92872bc9a3eab9c52853b9591` | `work/mission34-public-beta-readiness` @ `4bfdd761c0202d7e303b0feface4032357cce73b` | `mergeable=true`, `unstable` | `verify`, `browser`, `scan-webkit`, `emulator`, `trafilatura`, `docling`, `presidio`, `macos-helper`: success ×3; Vercel status success; Amplify preview in progress |
| #199 | BursYar Admin Studio — isolated editorial workflows and authorization review | `1e917436cedb3a2074a605f1a630eda640e90e1c` | `main` @ `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` | `mergeable=true`, `unstable` | `verify`: **failure ×2** (recorded history: `npm audit --omit=dev` parse5 finding; fixed by candidate integration + #201 parse5 8.1.1); other Actions jobs success ×2; Vercel Preview Comments success |
| #201 | BursYar Research Studio V1.0 (isolated local milestone) | `e619041178316c10a5cfbfd48def7fae164cb98c` | `work/bursyar-admin-studio` @ `1e917436cedb3a2074a605f1a630eda640e90e1c` | `mergeable=true`, `unstable` | `verify`, `browser`, `emulator`, `trafilatura`, `docling`, `presidio`, `macos-helper`: success ×2; Vercel status success |
| **#203** (newly opened; discovered in this audit; head advanced during independent audit) | Mission 41: remaining defects and final engineering closure | `4e03bf39876e2b00b8dbac585ce033dedb3f953a` (was `d1591a8742eacc6431ff86d61bf35f6caa21ac86` at initial audit) | `work/mission34-public-beta-readiness` @ `4bfdd761c0202d7e303b0feface4032357cce73b` | `mergeable=true`, `unstable` | Initial audited head `d1591a8`: all GitHub Actions jobs (`verify`, `browser`, `scan-webkit`, `emulator`, `trafilatura`, `docling`, `presidio`, `macos-helper`, `reconcile`) success; Vercel success; **Amplify Gen 3 preview failure** (third-party preview, not a runtime/GitHub Actions failure). Head then advanced to `4e03bf3` adding `c93ebee` (saved single-photo original-page access fix) + `4e03bf3` (verification docs); integrated and verified via PR #204 CI |
| #200 | merged into #198 branch | head `dd23f993a85932198819edcb866a4b57beaf038a`; merge commit `a3b2179` | #198 branch | merged 2026-12-25T20:25:40Z | included in #198 tree |
| #202 | merged into #198 branch | head `3288653328a4529b19c08ff23547b31556a62c66`; merge commit `cfc9098` | #198 branch | merged 2026-12-25T21:35:04Z | included in #198 tree; closes Mission 40 reliability chain |

**Current-state decision on PR #203:** PR #203 was created after the Mission 04 brief was written and is an open, relevant draft PR on the same Mission 34 baseline. It contains defect and security closure for code already in #197/#198 (D-14..D-21: mandatory ingress authentication, explicit client-address header, IPv6 /64 buckets, no pre-auth shared-address denial, same-origin CSP, image-header dimension checks, accessible review tabs/dialog, retained in-page preview, parser uncertainty rules and localization reconciliation), plus saved single-photo original-page access (`c93ebee`). It did not touch Admin Studio or Research Studio files. The initial audited head `d1591a8` (commits `3a4966d`, `d1591a8`) was integrated via merge `e346971`. During the independent audit PR #203 advanced by two commits to `4e03bf3` (`c93ebee` fixes saved single-photo review original-page access and adds its browser/localization coverage; `4e03bf3` records verification docs). PR #203 merges cleanly on the candidate, so the current verified head `4e03bf3` was integrated via merge `fcf456a`; no original PR branch was modified. The integrated PR #203 snapshot is pinned to `4e03bf3`; if PR #203 advances again before merge, the delta must be re-audited rather than assumed. This is an integration decision for the owner/auditor to confirm; it can be removed by reverting merges `fcf456a`/`e346971` if the owner wants Mission 04 limited strictly to the four originally listed PRs. The original PR remains open and untouched.

Other older open draft PRs (#187–#195 etc.) are ancestor stack PRs (including #195 at `4bfdd76`, whose commit is the verified Mission 34 baseline already included here). They were not merged, closed or modified.

**CI limitation observed:** write access through the connected GitHub MCP token returned HTTP 403 (`Resource not accessible by personal access token`) in Mission 03; the PR #201 body replacement remains in `admin/research-studio/PR-201-DESCRIPTION.md`. The Candidate PR is opened through the connected repository tool; if PR body editing is restricted, the committed `docs/mission04/PR-DESCRIPTION.md` is the authoritative description.

## 2. Isolated integration branch

Baseline choice: `main` does not contain Mission 34 public-beta readiness, which is the verified base of #197/#198/#203 and the predecessor line of #199/#201. The candidate starts from `main` `c0b52e9` and merges the verified Mission 34 head `4bfdd76` as the first baseline merge, preserving `main` as an ancestor.

| Step | Commit / merge | Result |
| --- | --- | --- |
| 0 | `main` `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` | Release baseline |
| 1 | `524347cfa408500b469794234de17e6d1a563f26` | Mission 34 public-beta readiness `4bfdd761c0202d7e303b0feface4032357cce73b` integrated |
| 2 | `ffcc26128ac80a92f9dd8af278463dfb7bcc05d9` | PR #197 `ae8b848...` merged |
| 3 | `f1d3b3b98f85df42a991eb487c17415787808b1c` | PR #198 `cfc9098...` (includes merged #200/#202) merged |
| 4 | `3c9455a2d738164657484fdeaf3c004208f2f863` | PR #199 `1e91743...` merged; `package.json` conflict resolved deliberately |
| 5 | `3f1ddba84a2f5b46cd0f44432f75d7f9d306d829` | PR #201 `e619041...` merged; `package.json` conflict resolved deliberately |
| 6 | `17188797bacdeae1a1e039091771ca1ec10a47c6` | Scoped firebase-tools dependency overrides + regenerated lockfile; `npm ci`, full/prod audit 0 |
| 7 | `f96a70b02a72f89f2ad3ba9b22b606a1d3614765` | Architecture split (`admin/research-*`, `admin/web/research-views-*`), central session policy, owner-domain staging gate |
| 8 | `f1279638a419e2d24ddbf6698b0da4920b2ff0a0` | Test-timing stabilization (mission34 readiness wait, mission24 transient progress mock) |
| 9 | `e34697186d43db5903f839c535de8bb51a5f85d4` | PR #203 Mission 41 `d1591a8...` merged cleanly (adds `3a4966d`, `d1591a8`) |
| 10 | `6c5c1335c207e7729732d5c45c55631d105ba695` | Cooldown-timer test ordering stabilization |
| 11 | `dea33d919dfe7cdcf97da9d6121a2d27be491401` | Mission 04 deliverables under `docs/mission04/`; clean-tree `release:check` passed |
| 12 | `fcf456a...` | PR #203 current head `4e03bf3` merged cleanly (adds `c93ebee` single-photo original-page fix + `4e03bf3` docs) |
| 13 | audit-remediation commit (see PR #204 head) | Session/staging policy deduplication, architecture boundary tests, audit remediation docs |

No conflict markers remain. No original PR was pushed to or changed.

## 3. Dependency graph

See [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md) for the full graph and overlap matrix.

## 4. Conflict-resolution report

See [CONFLICT-RESOLUTION.md](CONFLICT-RESOLUTION.md). Summary: two content conflicts, both in `package.json` (PR #199 and PR #201), resolved by deliberate union; `package-lock.json` regenerated from the resolved manifest and locked with `npm ci`; all other merges clean, including the current-state PR #203 merge (git auto-merged only `package.json`). Semantic overlap checks covered auth signature compatibility, catalogue deadline helpers, Firestore/Storage rules, Vercel CSP, workflow schedules, staging configuration and UI styles; all are recorded with regression evidence.

## 5. Product-wide security closure

See [SECURITY-REPORT.md](SECURITY-REPORT.md). Key results:

- All 17 previously reported development-only advisories are resolved with narrowly scoped, compatible overrides/lockfile resolution. `npm audit` and `npm audit --omit=dev` both exit 0 with 0 vulnerabilities; no audit suppression or threshold change.
- Mission 34 auth compatibility verified: `engine/auth.js` optional `pilotEnrollment` defaults to closed production pilot; existing callers remain safe; password/public-beta verification remains enforced.
- Central session policy (`admin/session-policy.js`) replaces duplicated session lifetime, recent-auth, role/MFA and staging invitation decisions in `admin/http.js`.
- Research capability policy remains deny-by-default (28 capabilities, 29 actions); owner-only approval/publication/archive/reverification; lead supervision without owner decisions; researcher isolation.
- PR #203 closes proxy/ingress and CSP findings D-14..D-21 in the integrated tree.
- Residual non-verified items and blockers are listed in [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md).

## 6. Architecture and maintainability

See [ARCHITECTURE-ASSESSMENT.md](ARCHITECTURE-ASSESSMENT.md). `admin/research.js` reduced from 1,908 to 934 lines with SQL moved into `research-repository.js`, read models into `research-read.js`, draft workflow into `research-drafts.js`, validation gates into `research-validation.js`; Research UI shell reduced from 1,701 to 173 lines across a shell and four view modules; new architecture boundary tests enforce separation and server-issued capability use. Admin Studio and public/OCR UI changes from the integrated PRs were preserved.

## 7. Domain and staging architecture

See [STAGING-ARCHITECTURE.md](STAGING-ARCHITECTURE.md). The protected staging manifest is fail-closed with `approved: false`, project `bursyar-studio-staging-m04`, exact origin `https://studio-staging.borsiyeh.com`, owner-domain validation (`borsiyeh.com` / `borsiyeh.org`), test identities only, credentials and storage outside the repository, no production/emulator flags. Cost plan is within USD 10/month. Nothing was provisioned; DNS/Cloudflare were not changed.

## 8. Single-owner administration

See [SINGLE-OWNER-ADMIN-REFINEMENT.md](SINGLE-OWNER-ADMIN-REFINEMENT.md). Dual-control protections remain enabled and unchanged; real account administration remains disabled. The refinement defines strong MFA, 120-second reauthentication, explicit server-nonce confirmations, cooling-off, recovery/break-glass, independent audit review and external immutable audit export as prerequisites that would require a separate reviewed change and explicit owner approval.

## 9. Verification summary and evidence levels

Detailed command-by-command results are in [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md).

| Level | What was exercised | Decision |
| --- | --- | --- |
| Local (Node/unit/integration/build) | Full unit/integration suite, deterministic eligibility evaluation, production build, Studio build, research freshness gate, localization audit, supply-chain audit | **GO** for draft review and owner acceptance testing |
| Local browser (Chromium headless, synthetic/mock auth) | Public website EN/FA/PS, student dashboard routes and widths, document/PDF/OCR Mission 24/25/38–41, auth feedback/linking/signed-out, Admin Studio, Research Studio, accessibility (axe) and RTL/LTR responsive checks | **GO** with the stated limits (not real devices/screen readers/live services) |
| Emulator | Firebase Auth emulator, Firestore rules (252 checks), Storage rules (10 checks), public-beta auth browser scenarios (88 checks, 30 axe scans), Studio auth/dual-control/MFA, persistence/journey/workspace suites | **GO** for emulator evidence |
| Hosted staging | Not approved, not provisioned; all hosted staging checks **NOT RUN** | **NO-GO** |
| Production | Explicitly out of scope; no deployment/DNS/Cloudflare/production setting changed | **NO-GO** |

## 10. Deliverables index

- [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md)
- [CONFLICT-RESOLUTION.md](CONFLICT-RESOLUTION.md)
- [SECURITY-REPORT.md](SECURITY-REPORT.md)
- [ARCHITECTURE-ASSESSMENT.md](ARCHITECTURE-ASSESSMENT.md)
- [STAGING-ARCHITECTURE.md](STAGING-ARCHITECTURE.md)
- [SINGLE-OWNER-ADMIN-REFINEMENT.md](SINGLE-OWNER-ADMIN-REFINEMENT.md)
- [MIGRATION-ROLLBACK.md](MIGRATION-ROLLBACK.md)
- [OWNER-ACCEPTANCE-CHECKLIST.md](OWNER-ACCEPTANCE-CHECKLIST.md)
- [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md)
- [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md)
- [GO-NO-GO.md](GO-NO-GO.md)
- [PR-DESCRIPTION.md](PR-DESCRIPTION.md)
