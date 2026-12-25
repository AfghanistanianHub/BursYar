# Test results and evidence

Date: 2026-12-25. Branch: `work/bursyar-research-studio` (draft PR #201, stacked on draft PR #199). Primary code state tested: commit `47f1887` (parent `a7e5836` parse5 fix, base `0bf4431`), followed by post-audit fixes in `7ef570edbde232771033a8b440c359647b6a2c38` (single audit writer for onboarding/assistant, no client capability fallback, staging docs/tests). The post-audit state was rechecked with focused 41/41, full `npm test` (955 tests, 950 pass, 5 pre-existing skips, 0 fail), `studio:build` exit 0 and Research browser exit 0 (61 axe runs); see the audit-fix section. Docs-only commits after those code states do not change this evidence. All evidence below is local or local-emulator evidence unless the GitHub CI section is cited; it is not hosted staging, live authentication or production evidence.

## Summary

| Check | Command | Exit | Observed result |
| --- | --- | --- | --- |
| Unit/API/security tests + research gate | `umask 022; npm test` | 0 | **955 tests, 950 passed, 5 skipped, 0 failed**; `check-research.mjs`: 13 shipped rows, 0 overdue as of 2026-12-25 |
| Focused Mission 03/admin/security tests | `node --test admin/research-architecture.test.js admin/research.test.js admin/studio.test.js admin/staging.test.js tests/firebase-rules.test.js` | 0 | **41 tests, 41 passed, 0 failed** |
| Production dependency audit | `npm audit --omit=dev` | 0 | **0 vulnerabilities**; installed `parse5 8.1.1`, `entities 9.0.0` |
| Full audit (includes dev toolchain) | `npm audit --json` | 1 | **17 vulnerabilities: 14 moderate, 2 high, 1 critical** — all in the pre-existing `firebase-tools` dev dependency tree; not suppressed. Recorded locally in ignored `.work/m03-audit-all.json`. |
| Evaluation | `npm run test:evaluation` | 0 | 60 checks passed; mode `OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`; 6 source-derived + 6 synthetic uncertainty fixtures + 8 synthetic Oxford policy scenarios in en/fa/ps; mocked interpretations; no semantic-model accuracy claim and no live Meta verification |
| Public site build | `npm run build` | 0 | Vite build completed in 11.47s; no deployment |
| Admin web build | `npm run studio:build` | 0 | 29 modules built in 1.47s into ignored `.work/studio` |
| Staging fail-closed preflight | `node admin/staging-check.mjs` | 1 (expected) | stderr: `Staging configuration rejected: Staging not approved` |
| Research browser + accessibility | `node admin/research-browser.mjs` | 0 | `RESEARCH_BROWSER_OK`; 30 view/language checks × 6 widths passed; **61 axe runs**; verify/submit, lead read-only boundary, expired session/logout, owner approve/publish and reverify/archive, notification/unread passed |
| Admin browser regression | `node admin/browser.mjs` (with local public edition preview on `127.0.0.1:4191`) | 0 | 10 modules × EN/FA/PS × 6 widths passed; `scholarship` absent; edition iframe, mobile draft/review passed |

## Skipped tests (existing optional tool integrations)

All 5 skips are pre-existing tests for optional real runtimes that are not installed in this environment. No new test was skipped.

1. `real Presidio guards the analysis route before quota and inference` (`tests/analysis*.test.js` Presidio optional runtime)
2. `real Presidio patterns detect synthetic English, Dari and Pashto details`
3. `Crawl4AI reads saved HTML and cross-checks visible English, Dari and Pashto text`
4. `Docling reads real synthetic PDF text and rejects unsupported snapshots`
5. `research recheck uses real PDF text without updating source evidence`

## Auth emulator coverage

Command: `npm run studio:auth` with `JAVA_HOME=.work/jre/jdk-21.0.13.1+2-jre` and the local Chromium library/font wrapper environment. Exit **0**.

- `PASS browser Firebase SDK sign-in and sign-out`
- `PASS Firebase Auth emulator role-claim-gated access, verified email, privileged second-factor MFA, role matrix, suspension, role removal, revocation, lead source review and dual-control account lifecycle`
- Uses disposable `demo-bursyar` Auth emulator and synthetic identities only. It exercises the emulator's phone second-factor challenge; **live TOTP enrollment/challenge, live token revocation, Identity Toolkit and public sign-up console settings are not verified**.

## Firestore and Storage rules emulator coverage

| Command | Exit | Result |
| --- | --- | --- |
| `npm run studio:firestore` | 0 | `LOCAL_FIRESTORE_EMULATOR`, **252 checks passed**, `liveFirebaseVerified: false`; published scholarship read allowed, private/write/forged claims denied |
| `npm run studio:storage` | 0 | `LOCAL_STORAGE_EMULATOR`, **10 checks passed** (anonymous + authenticated, each `storage/unauthorized`), `liveFirebaseVerified: false` |
| `npm run test:emulator` | 0 | `LOCAL_EMULATORS_WITH_FAKE_MODEL`, **58 checks passed**, `liveFirebaseVerified: false`, `liveMetaVerified: false` |

Static rule tests are in `tests/firebase-rules.test.js` (5 tests passed in the focused run and in `npm test`).

## Backup, restore and staging gate tests

- Included in `admin/studio.test.js` and passing in `npm test`: `concurrent edits, daily allowlist, exclusive backup and restore preserve audit and emergency denial`; `backup compatibility accepts pre-research backups and rejects partial research schemas`.
- Included in `admin/staging.test.js` (6 tests): fail-closed unapproved manifest/check/seed/ops, approved config acceptance, rejection matrix, staging token gate, strict CSP/headers and staging HTTP gate. Temporary files only; no real staging database, credentials or project.
- `admin/research-architecture.test.js` (4 tests): capability/action matrix, MFA/stale/deny enforcement, workflow transitions and append-only audit triggers (UPDATE/DELETE rejected).
- `node admin/staging-check.mjs` with the checked-in unapproved manifest exits **1** as designed.

## Verification boundary (explicit separation)

| Boundary | Status | Evidence / reason |
| --- | --- | --- |
| **Local verification** | **PASS** | Unit/API/security tests (955 total, 5 pre-existing skips), focused Mission 03 tests (41), evaluation (60 checks), public build, admin build, Research browser/axe (61 runs), Admin browser regression, staging fail-closed preflight (exit 1 expected) |
| **Emulator verification** | **PASS (local disposable emulators only)** | Auth emulator lifecycle, Firestore rules (252), Storage rules (10), full emulator suite (58); `liveFirebaseVerified: false` |
| **Hosted staging verification** | **NOT RUN** | No owner approval, no Firebase staging project, no hostname, no credentials, no budget authorization, nothing provisioned. Manifest is `approved: false`. |
| **Live authentication verification** | **NOT RUN** | No live Firebase project. TOTP enrollment/challenge, sign-up disabled setting, live token revocation, Identity Toolkit and hosted session headers are unverified. |
| **Production verification** | **NOT RUN / NO-GO** | No production deploy, hosting activation, DNS/Cloudflare/Render/Vercel change, production account or real collaborator account. |

## Post-audit fixes (independent audit)

The single independent audit scored specification compliance 82/100, architecture 55/100, correctness 84/100, security 84/100, maintainability 58/100. Named gaps fixed and rechecked:

- **Audit writer:** `onboarding` and `assistant` now call `createResearchAudit().event(...)`; no direct `log()` calls remain in `admin/research.js`.
- **UI capability fallback removed:** `admin/web/research-ui.js` uses only `session.researchCapabilities`; a missing list grants no controls.
- **Staging test/docs:** no-token `/api/studio` now asserted 401; wrong-Host GET asserted 403 with strict CSP; `STAGING.md`/`SECURITY-REVIEW.md` clarify that `/api/studio` needs invite+MFA+role while static GET serves only the SPA shell/assets after exact Host, and that private network/proxy enforcement (Cloudflare Access/Tailscale) is an unverified provisioning prerequisite.
- **Docs corrected:** capability policy replaces stale literal role-check wording in `SECURITY-REVIEW.md` and `ARCHITECTURE.md`.
- **Recheck:** focused tests 41/41 pass; `npm test` exit 0 (955 tests, 950 pass, 5 pre-existing skips, 0 fail); `npm run studio:build` exit 0; `node admin/research-browser.mjs` exit 0 with 61 axe runs; `RESEARCH_BROWSER_OK`.
- **Accepted follow-up (documented):** persistence/validation remain mostly in `admin/research.js` and all views remain in `admin/web/research-ui.js`; repository/per-view extraction deferred to avoid an unnecessary destabilizing rewrite. The auditor classified this as a non-runtime-blocker follow-up.

## Failures observed during this mission and resolution

- **First Auth emulator attempt:** exit 1 because Playwright Chromium could not load `libglib-2.0.so.0` when `LD_LIBRARY_PATH`/wrapper environment was not set (container missing system libraries). This was an environment setup issue, not an application failure. Re-run with the prepared ignored `.work/apt` libraries, `.work/chrome-wrapper.sh`, `FONTCONFIG_FILE` and Java 21 JRE: **exit 0**. Nothing from that workaround is committed or required on a normal review machine.
- No application test failed in the final code states `47f1887` and `7ef570e`.

## CI status and GitHub evidence

- **GitHub Actions CI on `7ef570e` is GREEN:** `BursYar web checks` run [51858036437](https://github.com/AfghanistanianHub/BursYar/actions/runs/51858036437) (`pull_request`) and run [51858032626](https://github.com/AfghanistanianHub/BursYar/actions/runs/51858032626) (`push`) both completed **success**; all 7 jobs succeeded in each run: `verify` (includes `npm audit --omit=dev`), `emulator`, `browser`, `docling-integration`, `presidio-integration`, `trafilatura-integration`, `macos-helper`. The browser job completed every verification/browser step including `verification/research-browser.mjs`; the earlier Mission 02 red `verify` job (inherited `parse5@8.0.1`) is fixed by `a7e5836`. No workflow job failed. The final docs-only commit at branch HEAD triggers a fresh run; its result is recorded in the final mission report.
- **External checks on `7ef570e`:** repository-configured external integrations also ran on push: `Vercel Preview Comments` (success), Vercel commit status (success), and `Amplify Gen 3: bursyar (preview)` (**failure**, deployment failed in the external AWS Amplify preview integration). The Amplify check is not part of the `BursYar web checks` workflow, is not required by the mission, and was not configured or modified here. It remains an unresolved external non-workflow check.
- **PR #201 description update:** Mission 02's attempt returned HTTP 403. Mission 03 retried GitHub MCP `update_pull_request` after push; it returned **HTTP 403** (`Resource not accessible by personal access token`). **The PR body was not updated.** [PR-201-DESCRIPTION.md](PR-201-DESCRIPTION.md) is the complete replacement text with Mission 02 + Mission 03 results; the technical evidence is in the repository docs and final report.

## Notes on environment and evidence files

- Local logs are in ignored `.work/m03-*.log`; none contain secrets. They are not committed.
- Playwright Chromium, Java 21 JRE, extracted libraries and fonts under `.work/` are ignored local tools. CI uses the repository workflow and normal runner dependencies.
