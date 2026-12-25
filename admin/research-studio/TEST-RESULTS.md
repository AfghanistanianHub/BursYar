# Test results and evidence

Environment: Node v24.22.1, npm 11.19.1, Linux container, VM date 2026-12-25. Browser tests used Chromium Headless Shell 159.0.8154.6 through Playwright 1.65.2. Firebase emulators used a locally installed Java 21 JRE (`.work/jre/jdk-21.0.13.1+2-jre`, ignored, not committed) and firebase-tools 15.34.1. No real or staging accounts, projects or data were used.

Test edition: **LOCAL FIXTURES + LOCAL FIREBASE EMULATORS ONLY**. Live Firebase/staging/production were not verified.

## Summary (final worktree state before commit)

| Check | Command | Observed result |
| --- | --- | --- |
| Full Node suite + research freshness | `umask 022; npm test` | Exit 0. 945 tests: 940 passed, 5 skipped, 0 failed. `check-research` passed: every shipped catalog row was inside its freshness window as of 2026-12-25 |
| Research + Studio API tests | `node --test admin/research.test.js admin/studio.test.js` | 26 tests: 26 passed, 0 failed (post-audit combined run with `tests/firebase-rules.test.js`: 31/31 passed; also included in full suite) |
| Deterministic eligibility evaluation | `npm run test:evaluation` | Exit 0. 60 checks passed; mode `OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`; `liveMetaVerified: false`, `semanticModelAccuracyEvaluated: false` |
| Studio build | `npm run studio:build` | Exit 0; Vite built admin bundle into `.work/studio` |
| Main site build | `npm run build` | Exit 0; Vite build completed |
| Auth emulator lifecycle | `npm run studio:auth` | Exit 0. PASS browser Firebase SDK sign-in/sign-out; PASS role-claim-gated access, verified email, privileged second-factor MFA, role matrix, suspension, role removal, revocation, lead source review and dual-control account lifecycle |
| Firestore rules emulator | `npm run studio:firestore` | Exit 0. 252 rule checks passed across 6 contexts |
| Storage rules emulator | `npm run studio:storage` | Exit 0. 10 checks passed: anonymous + authenticated contexts × 5 operations (download, URL, upload ×2, delete), each denied with `storage/unauthorized` |
| Firestore/Storage static rule checks | `node --test tests/firebase-rules.test.js` | 5 tests passed |
| Existing Auth+Firestore emulator suite | `npm run test:emulator` | Exit 0. 58 checks passed; mode `LOCAL_EMULATORS_WITH_FAKE_MODEL`; `liveFirebaseVerified: false`, `liveMetaVerified: false` |
| Research Studio browser + accessibility | `node admin/research-browser.mjs` (with Chromium env) | Exit 0 (rerun after audit fixes). `RESEARCH_BROWSER_OK`; 61 axe runs; 30 view × language × 6-width groups passed; lead/expired/logout checks passed |
| Admin Studio browser regression | `node admin/browser.mjs` (public test edition on 4191) | Exit 0 (rerun after audit fixes). EN/FA/PS × 10 modules × 6 widths, edition iframe and mobile draft/review passed; Audit view Tab assertion passed with the focusable-region fix |
| GitHub Actions `verify` job | PR #201 CI | **FAIL (inherited dependency advisory)**: `npm audit --omit=dev` exits 1 on `parse5@8.0.1` high advisory GHSA-wp8c-jm64-5g84; reproduced locally (`AUDIT_EXIT=1`). Not suppressed or silently upgraded; see CI/audit section |

Skipped tests in `npm test` (5, pre-existing in this environment because external optional runtimes/fixtures are absent):

1. `real Presidio guards the analysis route before quota and inference`
2. `real Presidio patterns detect synthetic English, Dari and Pashto details`
3. `Crawl4AI reads saved HTML and cross-checks visible English, Dari and Pashto text`
4. `Docling reads real synthetic PDF text and rejects unsupported snapshots`
5. `research recheck uses real PDF text without updating source evidence`

These skipped tests are not claimed as passed.

## Auth emulator coverage (`admin/emulator.mjs`, 383 lines)

Runs only against `demo-bursyar` Auth emulator with synthetic identities. Verified:

- Direct Auth emulator sign-up (`accounts:signUp`) returns 200 because the emulator permits it, but the new account has no owner-issued `studioRole`; both Studio session and research requests return 403 (role-claim-gated access). The Studio has no sign-up endpoint. Public sign-up disabling is a Firebase Console/project setting and is **not verified by this emulator script**.
- Unverified email owner session is denied.
- Privileged MFA: `super` and `lead` with an enrolled **phone** second factor succeed in the REST challenge; `weak` and `leadweak` (no second factor) are denied at session. TOTP enrollment/challenge is **not exercised** by this script. `app.js` browser login prompts for a TOTP factor and now throws a clear error if only a non-TOTP factor is enrolled.
- Role matrix and legacy closure: researcher cannot call Admin Studio kinds, legacy `scholarship`, account or audit endpoints; unknown `reviewer` role 403; forged body keys rejected; cross-workspace isolation enforced.
- Lead can approve/retire sources; lead cannot approve/publish/archive/reverify or author drafts/links/onboarding.
- Dual-control account lifecycle: suspend, restore, role change, role removal, role grant and delete; requester ≠ approver; requester cannot approve own request; token revocation and existing-session invalidation; fresh sign-in after restore/role change gets new permissions; delete revokes access.
- Emergency denial (`deny`) blocks sessions and cannot be undone by normal restore.
- Browser Firebase SDK sign-in/sign-out check uses a synthetic analyst identity (no MFA required by policy); privileged emulator identities use the phone second-factor challenge.
- Lead correction/comment feedback appears in the researcher dashboard and can be acknowledged (new API regression assertion).

Live TOTP enrollment/challenge against a real Firebase project, live Identity Toolkit token revocation, live public-sign-up settings and production auth settings remain **unverified** (external project not authorized). Only the emulator's local role-claim gate and phone second-factor path are tested.

## Firestore rules emulator coverage (`admin/firestore-emulator.mjs`)

Uses `@firebase/rules-unit-testing` against local Firestore emulator port 8088 with `firestore.rules`. Contexts: anonymous, student, researcher, lead, owner, and forged-claims (`studioRole: 'super'`, `admin: true`, `role: 'owner'`).

For every context (252 checks total):

- Allowed: `get` of a published `scholarships/public` doc; query of `scholarships` with `status == 'published'`.
- Denied: read of `scholarships/draft`; unconstrained list of `scholarships`; create/update/delete of scholarships; read of private research draft/version/source/event/message/task/note/link, user, profile, document, student document, assessment, eligibility, role, audit, review log, quota, service policy and daily docs; list of all research drafts and all documents; writes to research drafts, draft versions, events, audit, roles, users and documents.

Rules static tests (`tests/firebase-rules.test.js`) also confirm no client allow rule exists beyond published scholarship reads and false, and that `storage.rules` has only `allow read, write: if false;`. Storage emulator test (`admin/storage-emulator.mjs`) runs Auth+Storage emulators, checks both anonymous and authenticated contexts, and asserts each of five operations fails with `storage/unauthorized` (not a generic/network error): read, download URL, upload to research drafts, upload to student documents and delete. 10 checks passed.

Not verified: live Firebase project rules deployment/settings.

## Unit/API/security tests

`admin/research.test.js` + `admin/studio.test.js`: 26 tests passed (included in the 945-test full suite). Added/updated coverage in Mission 02:

- Legacy `scholarship` kind denied for all roles at HTTP and store; legacy search route removed; Admin Studio denials for researcher/lead; forged `role`/`studioRole`/extra keys rejected; cross-workspace and cross-account isolation; unknown role 403; `leadweak` 403.
- Lead supervisor test: source approve/retire, request changes, notes, task creation/transition, full team read visibility; denied approver/publisher/archiver/reverify roles, draft authoring, links, onboarding.
- Material change invalidates approval and requires a new owner decision.
- Backup compatibility: pre-research DB accepted, partial research table set rejected, full DB restored and verified; backup tool table checks retained.
- Existing workflow, validation, URL security, freshness, XSS/browser, AI unavailable, reports, revocation, localization tests.

## Browser verification

### Research Studio (`admin/research-browser.mjs`)

Observed output: `RESEARCH_BROWSER_OK`, exit 0; 61 axe runs; 30 view×language×6-width groups; screenshots refreshed in `.work/research-shots` and curated copies in [screenshots/](screenshots/).

- Researcher workspace: lands on research dashboard; 10 views EN/FA/PS; `dir` ltr/rtl; no horizontal overflow at 320/375/390/768/1024/1440 px (180 width checks); axe tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` at 375/1440 px → 0 violations; populated FA editor check → 0 violations.
- End-to-end researcher flow (Radboud 2027): open editor, verify, submit for review.
- **New Lead browser check:** synthetic `lead` opens Research Studio, no Admin Studio nav, no workspace switch, sees workbench Request changes button, and has zero Approve, Publish, Archive and Reverify buttons. Passed.
- **New expired-session check:** researcher session token switched to expired identity; clicking a view triggers 401/expiry, returns to login screen and clears research nav. Passed.
- **New in-flight logout check:** delayed queue request; sign-out during request leaves the Sign in screen visible and clears research nav after the delayed response. Passed.
- Owner workspace: starts in Admin Studio with 10 modules (no `scholarship`); opens Research Studio; invalid report range keeps filters usable; approve exact version, publish to test edition, published database view, reverify, archive with dialog; researcher unread/mark-read flow.
- 69 screenshots regenerated locally; committed curated set kept aligned (see `screenshots/`).

### Admin Studio regression (`admin/browser.mjs`)

Observed exit 0: EN/FA/PS × 10 modules × 6 widths passed, including `audit` view; edition iframe check passed; mobile draft and review passed. The inherited Audit Tab assertion was **not modified**; the UI now renders the read-only audit log inside a focusable named region (`role="region"`, `aria-label`, `tabIndex=0`), so the existing assertion passes. The module count assertion was updated from 11 to 10 and now also asserts `scholarship` is absent, because Mission 02 intentionally removed the legacy Admin Studio scholarship module.

## Builds and evaluation

- `npm run studio:build`: exit 0.
- `npm run build`: exit 0 (Vite production build of the public reader site; no public deployment).
- `npm run test:evaluation`: exit 0, 60 checks passed in offline fixture mode, 6 source-derived fixtures, 6 synthetic uncertainty fixtures and 8 synthetic Oxford policy scenarios in en/fa/ps; mocked interpretations; no semantic-model accuracy claim and no live Meta verification.

## CI status and dependency advisory

GitHub Actions `verify` on PR #201 fails at the `npm audit --omit=dev` step (before tests). Local reproduction: `npm audit --omit=dev` exits 1 with `parse5 7.0.0 - 8.1.0` high severity advisory [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84). `parse5@8.0.1` is an inherited production dependency pinned in `package.json`/`package-lock.json` before this mission. The suggested remediation (`parse5@8.1.1`) is outside the exact pinned range. It was not suppressed, and the lockfile was not silently upgraded under the no-dependency-upgrade rule. The `emulator` job on PR #201 passed. This is a remaining inherited CI/security blocker for owner/release decision.

## Commands not run / external blockers

- No live Firebase or hosted staging checks: no owner-approved staging project, credentials, origin or budget. See [STAGING.md](STAGING.md).
- No real collaborator account creation or production authentication changes.
- No human penetration test, native-language review or assistive-technology session audit. Automated axe checks do not certify WCAG 2.2.
- Existing emulator suite (`npm run test:emulator`) and evaluation intentionally print `liveFirebaseVerified: false` / `liveMetaVerified: false`; these modes are local-only evidence.
- GitHub `verify` CI job remains red due to the inherited `parse5` audit advisory; the PR description update through the GitHub integration failed with HTTP 403 (token lacks write scope), so full Mission 02 evidence is in the pushed commit and `MISSION-02.md` rather than the PR body.

Container note: Chromium system libraries and fonts were absent. Playwright Chromium was downloaded to the user cache; Ubuntu libraries/fonts were extracted under ignored `.work/apt/` and passed with `LD_LIBRARY_PATH`/`FONTCONFIG_FILE`; a wrapper added `--no-sandbox --disable-dev-shm-usage --disable-gpu`. Nothing from that workaround is committed or needed on a normal review machine. Java 21 JRE was also placed under ignored `.work/jre/`.
