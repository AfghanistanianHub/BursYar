# Mission 04 — Owner acceptance-testing checklist

Use this checklist to accept or reject the draft integration candidate. Mark each line with evidence reference/date/name. **Nothing below is host-verified yet; local/emulator results are recorded in `VERIFICATION-RESULTS.md`. Hosted staging and production remain NO-GO until their sections pass and the owner signs.**

## 0. Scope and authorization

- [ ] Confirm Mission 04 did **not** merge into `main`, merge/close original PRs, deploy publicly, modify production, provision paid infrastructure, change DNS/Cloudflare, enable real collaborator accounts, weaken security/privacy or add product features.
- [ ] Confirm the disposable branch `work/mission04-integration-candidate` and exact candidate commit/PR reference.
- [ ] Decide whether the newly discovered open draft **PR #203** (Mission 41 closure) stays integrated (merges `e346971` for `d1591a8`, `fcf456a` for current head `4e03bf3`). It closes security/OCR/accessibility defects and saved-photo review regression and merges cleanly; it adds accessible review tabs/enlargement UI controls (defect closure, but owner should confirm they are in scope for “no new product features”) and changes no Admin/Research file. Record decision; both merges are reversible if strict four-PR scope is required.
- [ ] Read [INTEGRATION-REPORT.md](INTEGRATION-REPORT.md), [DEPENDENCY-GRAPH.md](DEPENDENCY-GRAPH.md), [CONFLICT-RESOLUTION.md](CONFLICT-RESOLUTION.md), [SECURITY-REPORT.md](SECURITY-REPORT.md), [ARCHITECTURE-ASSESSMENT.md](ARCHITECTURE-ASSESSMENT.md), [INDEPENDENT-AUDIT.md](INDEPENDENT-AUDIT.md).

## 1. Product integrity and visual identity

- [ ] Review public website in EN/Farsi/PS at mobile and desktop widths (320/375/390/768/1024/1440): Hero, navigation, typography, RTL/LTR, no overflow, approved visual identity preserved (local public route matrix/dashboard matrix evidence; no visual redesign in Mission 04).
- [ ] Review Admin Studio modules (10 owner modules) and public edition preview iframe in EN/FA/PS; drafts/review/publish unchanged where not in scope.
- [ ] Review Research Studio researcher/lead/owner views in EN/FA/PS; approve visual parity and the Research Studio UI split (no redesign).
- [ ] Review document review/PDF/OCR screens (including Mission 41 tabs/enlargement/source preview) in EN/FA/PS; confirm preserved interactions and accessibility.

## 2. Local and emulator evidence acceptance

- [ ] Full unit/integration suite reviewed: latest 1,448 tests, 1,443 pass, 5 pre-existing skipped, 0 fail; research freshness gate passes (`npm test`).
- [ ] Deterministic evaluation: 60 checks pass, offline/synthetic only, no live semantic accuracy claim.
- [ ] Production build and Studio build pass; localization audit passes with **371 registered rows pending human review, 0 approved**.
- [ ] Dependency audit: `npm audit` and `npm audit --omit=dev` both 0 vulnerabilities; all 17 previous dev-only advisories closed with scoped compatible overrides; no suppression/threshold shift/`--force`.
- [ ] Firebase emulator tests: emulator 58 checks, Auth emulator 40 checks, Studio auth/role/MFA/dual-control matrix, Firestore rules 252 checks, Storage rules 10 checks, public-beta 88 checks / 30 axe scans, Auth browser 102 checks / 24 axe scans, Mission 22 37 checks, Mission 33 email 58 checks, Mission 24 journey, Mission 25 persistence, workspace 32 scenes — reviewed.
- [ ] Browser local suites reviewed: public browser 15 EN/FA/PS cases, public route matrix 108 screenshots, dashboard visual 108 screenshots, Mission 24 widths 27 checks, Mission 25 PDF, Mission 27 67 checks, Mission 31 320px, Mission 33 two-tab 54 checks, Mission 38/39/40/41 OCR and browser, Mission 24 PDF UI 6 checks, document review/library/local PDF/preview, Research browser 61 axe runs, Studio browser 30 view/language width checks, signed-out/auth feedback/linking.
- [ ] Backup/restore: SQLite rehearsal passed (1,500 accounts, backup/restore/restart/rollback compatibility). **PostgreSQL rehearsal was skipped locally (no server binaries)** — accept plan to verify in CI/operator environment before production.
- [ ] Accept documented limits: no physical-device tests, no real screen-reader test, no live Firebase/Google/email/MFA verification, no hosted private PDF test, OCR accuracy limits, desktop WebKit CI is not an iPhone.

## 3. Security decisions and approvals

- [ ] Read [SECURITY-REPORT.md](SECURITY-REPORT.md) and [INDEPENDENT-AUDIT.md](INDEPENDENT-AUDIT.md); accept session-policy centralization (including action-level freshness/MFA helper and invitation-only staging predicate), role/MFA/isolation controls, owner-only publication and document privacy evidence.
- [ ] Accept PR #203 proxy/ingress and CSP fixes; confirm `BURSYAR_CLIENT_ADDRESS_MODE` remains `off` (D-13) until hosted topology measured and approved.
- [ ] Confirm dual-control account code remains intact; **no real account administration enabled**.
- [ ] Review [SINGLE-OWNER-ADMIN-REFINEMENT.md](SINGLE-OWNER-ADMIN-REFINEMENT.md) and decide: keep dual control, or approve a separately reviewed single-owner implementation for named operations.
- [ ] Decide external immutable audit export destination, retention, independent reviewer and recovery-secret custody (required before real accounts/single-owner).
- [ ] Confirm no secrets are committed; staging credentials/storage outside repo; no live secrets were provisioned or used.

## 4. Hosted staging approval (separate written approval required)

- [ ] Approve exact staging project `bursyar-studio-staging-m04` (non-production, separate from production) or a reviewed variant.
- [ ] Approve exact origin/hostname `https://studio-staging.borsiyeh.com` (owner-domain validator accepts only borsiyeh.com/borsiyeh.org) and Cloudflare DNS/Tunnel/Access owner.
- [ ] Approve staging hosting option (A recommended: private VPS/owner machine + Cloudflare Tunnel/Access) and monthly cost within USD 10 ceiling.
- [ ] Provide named invited test identities matching `test-*@*.invalid` / `test-*@*.test` and `ownerApprovalRef`.
- [ ] Approve reviewed commit setting `approved: true` and staging credentials outside repo (`/run/secrets/bursyar-studio-staging.json`), storage `/var/lib/bursyar-studio-staging`.
- [ ] Confirm separate DNS/Cloudflare change window; no production resources touched.

## 5. Hosted staging acceptance tests (NOT RUN — execute after approval/provisioning)

All ten checks in `admin/research-studio/STAGING.md` section 7 must be recorded with commands/exit codes/date/SHA and no secrets:

- [ ] `npm run studio:staging:check` exits 0 only with approved manifest/env; production/demo project IDs rejected.
- [ ] Sign-in works only for invited verified email + TOTP; uninvited, unverified, missing-MFA or non-research role gets 403; public sign-up disabled in Console.
- [ ] Staging researcher cannot call Admin Studio kinds/legacy scholarship/accounts; staging lead cannot approve/publish/archive/reverify.
- [ ] Direct Firestore/Storage client reads/writes fail per rules (published-only reads; Storage deny-all).
- [ ] Non-allowlisted network fails at Cloudflare Access/Tailscale; loopback port not externally reachable.
- [ ] Headers present (strict CSP no loopback/emulator, HSTS, X-Frame-Options DENY, no-store).
- [ ] Logout, 30-minute expiry and 5-minute recent-auth rejection work in hosted UI.
- [ ] Backup/restore drill passes; audit history and draft versions survive.
- [ ] `npm audit --omit=dev` is 0 on the staging commit; evidence recorded.
- [ ] No production data, real student data or production credentials appear in staging logs/storage.
- [ ] Additional owner checks if required: live browser EN/FA/PS RTL/LTR, axe/accessibility, mobile/desktop viewport, private document review on hosted staging, real TOTP enrollment, live email delivery/quota test.

Until these pass, hosted staging is **NOT VERIFIED / NO-GO**.

## 6. Production readiness (explicit separate approval required)

- [ ] All [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md) owner/verification gates cleared or explicitly accepted in writing.
- [ ] Fluent Dari/Pashto human review completed (371 pending rows currently 0 approved) or owner formally accepts unreviewed status before public launch.
- [ ] Live email delivery/quotas, live Google sign-in/account linking, real private PDF/device testing, real screen reader, hosted load test and staging/private evidence completed where required.
- [ ] PostgreSQL backup/restore rehearsal passed in the target environment; production backup retention/encryption approved; owner answers data export/deletion/account deletion/backup retention/first-weeks load questions.
- [ ] Clean up preview/review UIDs, synthetic accounts and temporary authorized domains; confirm public-beta enrollment/legal text settings remain closed unless separately approved.
- [ ] Verify `npm run release:check` on a clean checkout of the final release SHA, final CI green, build stamps and `/health` parity, rollback plan rehearsed, monitoring/alert owner named.
- [ ] Written production deployment approval naming exact SHAs and change window (not part of Mission 04).

## 7. Acceptance decision and sign-off

| Item | Decision (Accept / Reject / Defer) | Conditions / evidence reference | Name | Date |
| --- | --- | --- | --- | --- |
| Local integration candidate (draft PR) | | | | |
| PR #203 inclusion | | | | |
| Security report & residual risks | | | | |
| Architecture & maintainability assessment | | | | |
| Staging project/hostname/budget approval | | | | |
| Single-owner vs dual control | | | | |
| Hosted staging acceptance | | | | |
| Production readiness | | | | |

**Mission 04 recommendation:** accept the draft candidate for controlled owner review and local/emulator acceptance testing (**local/emulator GO**). Keep hosted staging and production **NO-GO** until the owner approvals, hosted checks and release gates in this checklist are complete.
