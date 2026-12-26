# BursYar Research Studio — Mission 02 Readiness Report

> **Follow-up:** Mission 03 ([MISSION-03.md](MISSION-03.md)) resolves the parse5 advisory (`a7e5836`), refines the architecture (`47f1887`) and replaces the staging plan with an executable fail-closed gate. Mission 02 statements below about the open parse5 blocker, the plan-only staging gate and remaining capability-check duplication are superseded by Mission 03; the rest of this report remains the Mission 02 baseline record.

**Date:** 2026-12-25
**Branch:** `work/bursyar-research-studio`
**Draft PR:** #201 (base `work/bursyar-admin-studio`, parent PR #199)
**Baseline implementation commit:** `e23bfcc`
**Verification boundary:** local fixtures and local Firebase emulators only. No live/staging/production verification.

## 1. Completed work

- Audited research, scholarship, admin, publication, backup and account endpoints; closed legacy authorization exposure; enforced deny-by-default server-side authorization.
- Implemented final role matrix: Project Owner (`super`), Verification Lead (`lead`), Researcher (`researcher`); unknown/read-only reviewer roles default-denied. Added lead API/UI support, supervisor review flow and trilingual role label.
- Removed legacy Admin Studio `scholarship` kind for every role, removed legacy scholarship search route, added HTTP and store denials, and updated tests to assert the corrected model.
- Enforced verified email, global MFA presence for `super`/`lead` (emulator verifies phone second factor and denies no-factor tokens), server-side role/token validation, session age (30 min), recent auth (5 min), suspension, role removal/grant, refresh-token revocation, existing-session invalidation, emergency deny and cross-workspace isolation.
- Added and ran Auth emulator lifecycle test, Firestore rules emulator test, Storage rules emulator test, static rules tests, expanded API/unit authorization tests and backup compatibility tests.
- Resolved Audit view keyboard-navigation regression by rendering the read-only log in a focusable named region; both browser suites pass without weakening assertions.
- Updated Research browser checks for lead read-only boundary, expired session and logout during in-flight request.
- Prepared protected staging configuration, environment template, isolation rules, costs and rollback plan; `stagingProject` remains `null` and nothing was deployed.
- Added English and Dari Verification Lead onboarding packages, marked Dari for native review.
- Updated architecture, permissions, workflow, security review, limitations/cost, onboarding and test evidence documents.
- Prepared PR #201 update and documented merge sequence/conflict points with PR #199. No merge, deployment, production auth change, hosting activation or real account creation.

## 2. Security vulnerabilities discovered and resolved

1. **Legacy researcher scholarship API exposure (release blocker):** inherited `researcher` role held legacy `kind: 'scholarship'` and could call legacy search/mutation routes directly. Fixed: removed kind from every role, removed search route, denied at HTTP and `store.change()`, rewrote legacy tests to assert 403.
2. **Incomplete privileged MFA enforcement:** MFA was checked only on selected actions. Fixed: `super` and `lead` tokens require `firebase.sign_in_second_factor` globally; `weak`/`leadweak` tokens denied at session.
3. **Missing supervisor role / ambiguous reviewer boundary:** added `lead` with supervisor-only capabilities and no authoring/owner powers; read-only reviewer explicitly not implemented and returns 403.
4. **Firestore/Storage verification blocker:** local Java 21 JRE enabled emulators; added Firestore rules emulator (252 checks) and Storage deny-all rules/emulator (10 checks: anonymous and authenticated contexts, each rejected with `storage/unauthorized`); static rule tests added.
5. **Audit view Tab failure:** focusable named `role="region"` wrapper fixed keyboard focus; existing assertion retained and passes.
6. **Lifecycle coverage gaps:** Auth emulator script now covers role-claim-gated access (direct Auth emulator sign-up succeeds but a no-claim account gets 403 from Studio), unverified email denial, second-factor MFA (phone factor in emulator), role matrix, forged fields, dual-control lifecycle, token revocation, fresh sign-in, lead review and isolation. Public sign-up disabling in the Firebase project is not testable in the emulator and remains a staging setting.
7. **Direct API/workflow bypass tests:** added forged-field, legacy/Admin role denial, lead boundary, material-change approval invalidation and backup partial-table rejection tests.

Open/unverified boundaries: no live Firebase check, no hosted staging check, real account operations emulator-only, no human penetration test, no native-language review.

## 3. Final permission matrix

| Capability | Researcher | Verification Lead | Owner (`super`) |
| --- | --- | --- | --- |
| Admin Studio kinds | none (403) | none (403) | 10 kinds (no `scholarship`) |
| Legacy `scholarship` kind/search | denied 403 | denied 403 | denied 403 |
| Research views | own scope | all research scope | all scope |
| Create/save/verify/submit drafts | own only | no | no |
| Request changes | no | yes | yes |
| Add verification notes | no | yes | yes |
| Source submit | yes | yes | yes |
| Source approve/retire | no | yes | yes |
| Source human check | visible approved sources | all approved sources | all approved sources |
| Links / onboarding checklist | own only | no | no |
| Approve exact version | no | no | yes (owner only) |
| Publish | no | no | yes (owner only) |
| Reverify / archive | no | no | yes (owner only) |
| Comments / mark read | visible threads | all threads | all threads |
| Acknowledge feedback | researcher only | no | no |
| Tasks create / approve / return / complete | no | yes | yes |
| Task start / submit | assigned task | no | no |
| Reports | own metrics | team, optional filter | team, optional filter |
| Account lifecycle | no | no | dual-control owners; emulator harness only |
| Legacy Admin publish/approve/archive | 403 | 403 | Admin kinds only; legacy scholarship 403 |
| AI assistant | unavailable | unavailable | unavailable |

Global session rules: verified email; non-blocked UID; token age < 30 min; MFA (`firebase.sign_in_second_factor`) globally for `super` and `lead`; recent auth ≤ 5 min for writes. Unknown roles including `reviewer` default-deny 403. Full action matrix and checks are in [PERMISSIONS.md](PERMISSIONS.md).

## 4. Test results and evidence

Environment: Node v24.22.1, npm 11.19.1, Linux container, 2026-12-25. Chromium Headless Shell 159.0.8154.6 via Playwright 1.65.2; Java 21 JRE local ignored `.work/jre`; firebase-tools 15.34.1.

| Check | Command | Observed result |
| --- | --- | --- |
| Full Node suite + research freshness | `umask 022; npm test` | Exit 0. 945 tests: 940 passed, 5 skipped, 0 failed; `check-research` passed |
| Research + Studio API tests | `node --test admin/research.test.js admin/studio.test.js` | 26/26 passed |
| Deterministic evaluation | `npm run test:evaluation` | Exit 0; 60 checks passed; offline fixture mode; `liveMetaVerified: false` |
| Studio build | `npm run studio:build` | Exit 0 |
| Main build | `npm run build` | Exit 0 |
| Auth emulator | `npm run studio:auth` | Exit 0; browser SDK PASS + role-claim-gated lifecycle PASS (phone second factor; direct sign-up no-claim account denied by Studio) |
| Firestore rules emulator | `npm run studio:firestore` | Exit 0; 252 checks passed |
| Storage rules emulator | `npm run studio:storage` | Exit 0; 10 checks passed (anonymous + authenticated, `storage/unauthorized`) |
| Rules static tests | `node --test tests/firebase-rules.test.js` | 5/5 passed |
| Existing Auth+Firestore emulator suite | `npm run test:emulator` | Exit 0; 58 checks passed |
| Admin browser regression | `node admin/browser.mjs` (public test edition 4191) | Exit 0; 10 modules × 6 widths × EN/FA/PS; edition iframe; Audit Tab held; mobile draft/review passed |
| Research browser + axe | `node admin/research-browser.mjs` | Exit 0; `RESEARCH_BROWSER_OK`; 61 axe runs; 30 view/language width groups; lead, expired-session and in-flight logout checks passed |
| GitHub Actions `verify` job | PR #201 CI | **FAIL (inherited)**: `npm audit --omit=dev` exits 1 on `parse5@8.0.1` high advisory GHSA-wp8c-jm64-5g84; reproduced locally. Not suppressed or silently upgraded. See TEST-RESULTS.md |

Skipped (5, pre-existing in this environment; not claimed passed): two Presidio tests, one Crawl4AI test, two Docling tests (real optional runtimes/fixtures absent). The independent Mission 02 audit reviewed commit `8ca84ee`; findings were fixed in the follow-up commit (lead feedback dashboard regression + test, Storage emulator specificity/authenticated context, truthful emulator wording, `app.js` non-TOTP guard, source-check doc wording, closure-state cleanup). Remaining design debt (large closures, duplicated capability checks, CI `parse5` advisory) is recorded below.

Evidence files: [TEST-RESULTS.md](TEST-RESULTS.md), [SECURITY-REVIEW.md](SECURITY-REVIEW.md), [screenshots/](screenshots/). Logs were kept in ignored `.work/` during verification.

## 5. Remaining blockers

1. No owner-approved non-production Firebase project, staging origin, credentials, access path or budget; staging is not deployed. `admin/runtime.js` keeps `stagingProject = null`; server origin is loopback-only.
2. Real Firebase/staging verification not possible without that project: live TOTP enrollment/challenge (emulator covers phone second factor only), live public-sign-up disabled setting, live token revocation, live Identity Toolkit and hosted staging checks remain unverified.
3. Real account lifecycle (`admin/accounts.js`) is emulator-only and returns 503 elsewhere. Real collaborator onboarding/offboarding needs an owner-approved Auth Admin runbook or separately reviewed change.
4. Independent human security review, native Dari/Pashto review (including `ONBOARDING-LEAD-FA.md`), assistive-technology/WCAG audit and owner sign-off are outstanding.
5. PR #199 is not merged; this branch is stacked on it.
6. Five optional runtime tests are skipped in this environment.
7. GitHub Actions `verify` fails at `npm audit --omit=dev` on the inherited production dependency `parse5@8.0.1` (high advisory GHSA-wp8c-jm64-5g84); remediation requires an owner-approved dependency update.
8. The GitHub integration token returned HTTP 403 when updating the PR #201 body; all Mission 02 evidence is in the pushed commit, `admin/research-studio/MISSION-02.md` and (if write scope allows) a PR comment. The PR body still shows the old pre-Mission-02 text.

## 6. Staging configuration and estimated costs

Plan and exact gate: [STAGING.md](STAGING.md) and [staging.env.example](staging.env.example). Summary:

- Dedicated non-production Firebase project; Auth Email/Password only, public sign-up off (Console setting, not emulator-verified), verified email, MFA required for `super`/`lead` with **TOTP as the staging enrollment policy** (server enforces presence of `firebase.sign_in_second_factor`; browser login supports TOTP and rejects a phone-only hint); Firestore `firestore.rules`; Storage disabled or deny-all `storage.rules`.
- Server on loopback behind owner-approved TLS reverse proxy/VPN/allowlist; separate `STUDIO_HOME`; `STUDIO_MODE=staging`; no `FIREBASE_AUTH_EMULATOR_HOST`, no Vercel/Render, no `NODE_ENV=production`; service credentials only in host secret store.
- Synthetic records and named test identities only; no production student data.
- Required code gate before staging: set `stagingProject` in `admin/runtime.js` and exact approved HTTPS `origin` in `admin/server.js` (plus origin/CSP allowlist updates) in a reviewed change. Do not enable by env alone.
- Costs (non-binding estimate, owner budget required): staging ~$5–$45/month (Firebase $0–$5, private compute $5–$20, access control $0–$15, TLS/domain $0 if existing, backups $0–$5, AI $0). Production not costed/approved.
- Rollback: disable ingress, stop server, revoke/disable test accounts and tokens, preserve/backup SQLite, rotate service account key, verified restore via `admin/ops.mjs` to a new file, delete staging project only with owner approval; never touch production.

## 7. Required owner decisions

1. Approve or reject a dedicated staging Firebase project ID, exact HTTPS staging origin, access path/allowlist/VPN owner and named staging test identities.
2. Approve staging budget ceiling/cost owner and the reviewed code change for `stagingProject` and origin/CSP.
3. Approve a real collaborator onboarding/offboarding runbook and name the two dual-control owner operators (account operations are currently emulator-only).
4. Decide whether a read-only reviewer role is required; if yes, define read scope before implementation.
5. Confirm source-verification policy and whether a two-person source approval rule is required.
6. Approve/hold native Dari/Pashto copy review and independent security/accessibility review.
7. Decide if/when AI assistance is wanted; no provider is configured or approved.
8. Confirm merge order for PR #199 and PR #201 and later production go/no-go after staging evidence.
9. Confirm no production auth/hosting/DNS changes until separate approval.

## 8. PR and commit references

- Repository: `AfghanistanianHub/BursYar`
- Research branch: `work/bursyar-research-studio`
- Draft PR: #201 — https://github.com/AfghanistanianHub/BursYar/pull/201 (base `work/bursyar-admin-studio`)
- Parent PR: #199 — Admin Studio (`work/bursyar-admin-studio`, untouched)
- Baseline implementation commit: `e23bfcc`
- Mission 02 changes: commits on `work/bursyar-research-studio` after `e23bfcc`; exact head is reported in PR #201 and the final delivery message.
- Merge sequence: merge PR #199 to `main` first (its own review/approval), then retarget/rebase PR #201 onto the merged `main` (or updated base) after resolving conflicts, rerun verification, then merge PR #201 separately. Do not merge either now; do not deploy.
- Conflict/coordination points: `admin/schema.js`, `admin/http.js`, `admin/store.js`, `admin/fixture.js`, `admin/web/ui.js`, `admin/research.test.js`, `admin/studio.test.js`, `tests/firebase-rules.test.js`, `package.json` scripts, and docs shared with PR #199. Preserve in any merge: closed legacy `scholarship` kind/route for every role, `groups.researcher = []`, global privileged MFA for `super`/`lead`, lead supervisor scope, owner-only publication/approval/archive/reverify, Audit focusable region, 10-module owner Admin Studio assertion and storage deny-all rules. New Research Studio files (`research.js`, `research-policy.js`, `research-ui.js`, `research-copy.js`, emulator scripts, rules files, Mission 02 docs) are additive.
- No merge into `main`, no production deployment, no public hosting activation, no real accounts, no production auth changes, PR #199 not modified.

## 9. Separate GO / NO-GO decisions

- **Local review: GO.** All local/emulator verification above passed; use for code/doc review only.
- **Protected staging: NO-GO.** Configuration is prepared and fail-closed, but no owner approval exists for project, origin, credentials, access path or budget, and no staging tests have run. Stop at owner-approval boundary.
- **Real collaborator onboarding: NO-GO.** Requires staging verification, owner-approved real-account lifecycle runbook with dual control, native-language review, named collaborators and owner authorization.
- **Production release: NO-GO.** Requires protected staging verification, live Firebase verification, real-account lifecycle approval, human security review, native-language/accessibility review, production migration/backup/rollback rehearsal, budget/monitoring, merged PR #199 base and owner sign-off.

Independent audit status: a single independent agent audit is requested after these edits; its findings and fixes will be recorded before final delivery. This report is not human security certification.
