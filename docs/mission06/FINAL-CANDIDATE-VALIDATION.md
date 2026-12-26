# Mission 06 — Phase 1 final candidate validation

Date: 2026-12-26 (UTC). Environment: isolated Linux workspace (Ubuntu 24.04), Node `v24.22.1`, npm `11.19.1`, Chromium `159.0.8154.6` (Playwright `chromium-1255` headless shell with the extracted library set), Temurin JRE `21.0.13.1+2`, PostgreSQL `16.16` binaries extracted to ignored `.work/pg` (no system install), local Firebase emulators (`demo-bursyar`) with synthetic accounts. Local synthetic fixtures only; no real data or live services.

## 1. Candidate identity

| Item | Value |
| --- | --- |
| PR | #204, draft, open, base `main`; no merge |
| Base `main` | `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (unchanged) |
| Starting head | `994d6d282a3683c91ce7f85db93d57d01188ce13` (parent `a61fc58f84354e5e58b62e018947b7dc0caf9175`) |
| Mission 06 code commit | `116d3a928049501a0f2bf45fc234768761da379f` — fail-closed WebAuthn gate, tests, staging doc note |
| Mission 06 docs commit | Head commit of PR #204 containing this package; exact SHA in the live PR body |
| PR #203 integrated snapshot | `4e03bf39876e2b00b8dbac585ce033dedb3f953a` (original PR #203 untouched; snapshot at PR #204 integration) |
| PR #203 live head (NOT integrated) | `3b34a6ab72afc7568a93eb554722b86d8ec77605` — draft, open, branch `work/mission41-final-closure`, base `work/mission34-public-beta-readiness`, 35 commits, updated `2026-12-26T06:40:37Z`; 18 commits ahead of the snapshot, not in PR #204; see section 6 |
| Other original PRs | #197, #198, #199, #201 remain open and untouched |

## 2. Executed validation matrix

| Check | Result | Detail |
| --- | --- | --- |
| `npm test` at starting head `994d6d2` | PASS | 1,456 tests, 1,451 pass, 0 fail, 5 pre-existing skipped; research freshness gate passes |
| `npm test` after WebAuthn commit `116d3a9` | PASS, exit 0 | **1,458 tests, 1,453 pass, 0 fail, 5 skipped**; research freshness 13 shipped rows, 0 overdue |
| `npm run release:check` on clean tree at `994d6d2` | PASS, exit 0 | Clean tree; RELEASE.md parse; hostname agreement; research freshness; build stamped `994d6d2`; release rehearsal four scenarios PASS |
| `npm run test:evaluation` | PASS, exit 0 | **60/60 checks**; `OFFLINE_EXCERPT_FIXTURES_NOT_LIVE_META`; no live Meta or semantic-accuracy claim |
| `npm run build` | PASS, exit 0 | Vite production build + OCR asset preparation |
| `npm run studio:build` | PASS, exit 0 | Admin Studio bundle build |
| `npm audit` | PASS, exit 0 | 0 vulnerabilities (info/low/moderate/high/critical all 0); **852 dependencies** (246 prod, 474 dev, 147 optional) |
| `npm audit --omit=dev` | PASS, exit 0 | 0 vulnerabilities; same dependency metadata |
| `npm run localization:audit` | PASS, exit 0 | 371 worksheet rows, 27 annotated, 12/12 patches verified, 27 unregistered findings checked (0 unregistered), 0 placeholder drift, 0 Pashto strings with Latin digits |
| `node scripts/mission05-localization-workflow.mjs export --check` | PASS, exit 0 | 371 canonical + 80 supplement = **451 pending**, **0 approved**; packets up to date |
| `node --test tests/mission05-localization-workflow.test.js` | PASS, exit 0 | **5/5 tests** including proposal-language regression |
| Independent proposal-language fixture check | PASS, exit 0 | Injected notes fixture: Dari packets get Dari proposals; Pashto packets get Pashto proposals; canonical and supplement both correct (section 3) |
| `node --test admin/session-policy.test.js admin/webauthn-policy.test.js admin/staging.test.js admin/research-architecture.test.js` | PASS, exit 0 | **17/17 tests** after WebAuthn guard |
| `node --test tests/document-extraction.test.js tests/mission05-ocr-language-fallback.test.js` | PASS, exit 0 | **27/27 tests** |
| `npm run test:mission38` | PASS, exit 0 | 18/18 tests |
| Multilingual OCR browser script `node verification/mission05-multilingual-ocr.mjs` | PASS, exit 0 | **30 unique checks** (script prints live checks and final summary, so 60 `PASS` lines); EN/FA/PS, RTL, fallback, privacy, first-party-only |
| `npm run test:ocr` | PASS, exit 0 | `OCR REAL-INTEGRATION PASSED` |
| `npm run test:mission41-browser` | PASS, exit 0 | D-15 tabs, enlargement, mobile dialog, retained PDF and single-photo source preview passed in EN/FA/PS |
| `npm run studio:browser` (with local edition preview server on 4191) | PASS, exit 0 | **3 languages × 10 Admin Studio kinds × 6 widths** (320–1440), LTR for EN and RTL for FA/PS, no overflow, keyboard focus checks, axe scans at 375/1440, mobile draft/review passed |
| `npm run studio:research-browser` | PASS, exit 0 | **30 view/language × 6-width checks**, **61 axe runs**, researcher/lead/owner flows, session/logout (`RESEARCH_BROWSER_OK`) |
| `npm run studio:auth` (before and after WebAuthn change) | PASS, exit 0 | Auth emulator: role-claim gate, verified email, privileged MFA, role matrix, suspension, role removal, revocation, lead source review, dual-control account lifecycle |
| `npm run studio:firestore` | PASS, exit 0 | **252 checks**, local Firestore emulator; `liveFirebaseVerified:false` |
| `npm run studio:storage` | PASS, exit 0 | **10 checks**, local Storage emulator; `liveFirebaseVerified:false` |
| `npm run test:emulator` | PASS, exit 0 | **58 checks**, local emulator + fake model; `liveFirebaseVerified:false`, `liveMetaVerified:false` |
| `npm run test:auth-browser` | PASS, exit 0 | **102 checks, 24 axe scans, 39 screenshots**; EN/FA/PS phone + desktop, local Auth emulator |
| `npm run test:mission34-public-beta` | PASS, exit 0 | **88 checks, 30 axe scans, 0 violations**; EN/FA/PS |
| `npm run test:mission34-capacity` | PASS, exit 0 | Local only: idle 86 MiB; 25 students 225 req p95 212 ms; 100 students 900 req p95 395 ms; 200 students 1,800 req p95 1,041 ms, 137 MiB; one account 300 req → 240×200 + 60×429 |
| `PG_BIN="$PWD/.work/pg/bin" npm run test:mission34-storage` | PASS, exit 0 | `REHEARSAL PASSED`: SQLite 1,500 accounts (39 MiB), backup 302 ms, restore 178 ms; PostgreSQL 16.16 schema/self-test; dump 77 ms / restore 75 ms; later deletion replayed; privileges intact (section 4) |
| `npm run studio:staging:check` | FAIL-CLOSED, exit 1 | `Staging configuration rejected: Staging not approved`; manifest `approved:false`, `allowedEmails:[]`, `ownerApprovalRef:""` |

Not rerun in Mission 06: the broader public/document browser suites listed in Mission 05 (Mission 25/38/39/40 browser, document-* browser, public `test:browser`, Mission 24/31/33 etc.). Mission 06 changed only session/staging policy, tests and documentation; affected Studio, Auth, OCR and localization suites were rerun. The starting-head CI `browser` job passed on `994d6d2` (section 5).

## 3. Independent verification of the localization proposal-language fix

- Source reviewed: `scripts/mission05-localization-workflow.mjs` stores `proposals: {fa, ps}` per row from `note.proposals[language]` only when the row's current string exists. `packetFor(model, kind, language)` writes `row.proposals?.[language] ?? ''` into `proposed_translation`.
- Real data inspection: the 451-row manifest is up to date. `docs/mission31/review-notes.json` currently has 27 entries, all preserve/explanation entries with **no `proposals` key**. The manifest therefore has 0 rows with non-empty proposal text today. This is expected; the fix matters when future review notes add proposals.
- Focused regression test `tests/mission05-localization-workflow.test.js` (5/5 pass) injects distinct Dari and Pashto proposals for a canonical row and a supplement row and asserts the language-specific `proposed_translation` and `proposal_explanation`.
- Independent check executed separately from the test file: built a model with injected notes for one canonical and one supplement row (`proposals.fa` and `proposals.ps` distinct), serialized both languages, parsed the TSVs, and confirmed Dari packets carry only Dari proposals and Pashto packets carry only Pashto proposals for both kinds. Result: `INDEPENDENT_PROPOSAL_LANGUAGE_OK`, exit 0.
- Registry statuses remain PENDING: `export --check` confirms **451 pending, 0 approved**; no translation was approved by machine or by Mission 06.

## 4. Backup, recovery and rollback rehearsal

`PG_BIN="$PWD/.work/pg/bin" npm run test:mission34-storage` ran on disposable local databases and removed them at the end. Observed final line:

```text
REHEARSAL PASSED ... postgres_backup_restore: {"dumpMs":77,"restoreMs":75,"averageStoredRowBytes":1104,"result":"restored, later deletion replayed, privileges intact"}
```

The run also verified SQLite backup during writes, restore equality, later deletions preserved, restart after kill, rollback-to-PR194 compatibility, PostgreSQL schema migration and least-privilege grants. This is a local disposable rehearsal only; hosted staging backup/restore/rollback is **NOT RUN**. Details: [BACKUP-RECOVERY-EVIDENCE.md](BACKUP-RECOVERY-EVIDENCE.md).

## 5. CI and PR evidence

**Starting head `994d6d2` (observed via GitHub API):**

- PR #204: open, `draft: true`, head `994d6d282a3683c91ce7f85db93d57d01188ce13`, base `main`, mergeable.
- 18 check runs: 16 GitHub Actions jobs (two each of `verify`, `browser`, `scan-webkit`, `emulator`, `macos-helper`, `trafilatura-integration`, `presidio-integration`, `docling-integration`) all `completed` / `success`; `Vercel Preview Comments` `completed` / `success`; combined commit status `success`.
- `Amplify Gen 3: bursyar (preview)` was still `in_progress` (not a failed check). It was not waited on.
- This CI evidence applies to `994d6d2`. CI for the Mission 06 code commit `116d3a9` and the final docs commit runs after push; the exact final-head status is recorded in the live PR body and the hand-off message. Any failed required check blocks local GO acceptance.

## 6. Mission 43 and PR #203 / Mission 42 coordination

**Mission 43:**

- Remote heads checked at Mission 06 start: no `mission43`/`mission-43` branch exists. Remote heads include `work/mission04-integration-candidate` at `994d6d2`, `feat/mission-04-journey-navigation`, `feat/mission-06-entry-polish` and many older branches; none is a Mission 43 branch.
- GitHub issue/PR search for `mission 43` returned only PR #204 (this Mission 05/06 work) and old PR #182 (Mission 13); no Mission 43 PR.
- Open source PRs #197, #198, #199, #201, #203 remain draft/open. Mission 06 did not modify them. PR #203 was fetched read-only for comparison.
- Mission 43 coordination recheck at hand-off: remote heads and PR search were re-run; still no Mission 43 branch or PR. Re-check remote refs before any future merge.
- Mission 06 changes are on the PR #204 branch only: `admin/staging.js`, `admin/session-policy.js`, new `admin/webauthn-policy.js`/tests, `admin/research-studio/STAGING.md` and `docs/mission06/`; it does not touch `src/document-extraction.js` or Mission 43-related OCR assets/scripts.

**Material coordination gap — live PR #203 advanced with Mission 42 changes (M06-B14):**

- PR #204 integrates PR #203 at snapshot `4e03bf39876e2b00b8dbac585ce033dedb3f953a`. Live PR #203 head is now `3b34a6ab72afc7568a93eb554722b86d8ec77605` (`work/mission41-final-closure`, draft, open), updated `2026-12-26T06:40:37Z`. `4e03bf3` is an ancestor of the live head; the live head is **not** an ancestor of PR #204 head (not integrated).
- 18 commits were added after the snapshot (`5906c42`, `5555377`, `36f499d`, `6131fd7`, `6cf3b89`, `3b34a6a` and earlier merge/fix/doc commits). They implement Mission 42 OCR document-language work: new `src/ocr-language.js` (154 lines), `src/document-extraction.js` (140 lines changed), `src/document-intelligence.js`, `src/documents.js`, `engine/documents.js`, `engine/profile-staging.js`, `scripts/mission31-localization-audit.mjs`, Mission 42 tests/verification scripts and `docs/mission42/`.
- `src/document-extraction.js` is the direct overlap with the PR #204 candidate (PR #204 carries the Mission 05 bounded OCR language-fallback change; live PR #203 decouples OCR document language from the interface language). Comparing PR #204 head to live PR #203 for that file differs by 111 insertions / 75 deletions. PR #204 does not contain `src/ocr-language.js`.
- Live PR #203 `docs/TRANSLATION-REVIEW.json` has **382 pending / 0 approved** (11 added rows) versus PR #204's **371 canonical + 80 supplement = 451 pending / 0 approved**. The Mission 06 localization audit, workflow fix check, 451-row packets and 80 policy rows were executed on the PR #204 snapshot only; the 382-row PR #203 registry was not reviewed here.
- **Decision:** PR #204 remains the verified snapshot based on PR #203 `4e03bf3`. Mission 06 did not merge the 18 live PR #203 commits, did not modify PR #203 and makes no verification claim for the live PR #203 head. Before PR #204 is merged or used to build staging, the owner must decide either (a) keep the verified snapshot and treat Mission 42 as a separate future integration, or (b) authorize a Mission 42-integrated descendant and rerun the affected Phase 1 validation (OCR suites, localization workflow/audit/counts, Studio/OCR browser checks, full suite, evaluation, builds, security audits, release check and CI on the new head). This is a material coordination gap for merge/staging, not a regression in the current PR #204 head. Recorded as M06-B14 in [BLOCKER-REGISTER.md](BLOCKER-REGISTER.md).

## 7. Observations and deviations (not material regressions)

- **Live PR #203 / Mission 42 overlap:** recorded in section 6 and M06-B14. It is a candidate-scope and coordination gap for merge/staging, not a failed check or regression at PR #204 head. Mission 06 evidence applies to PR #204's integrated PR #203 snapshot `4e03bf3`, not to PR #203 live head `3b34a6ab`.
- **Timing-sensitive existing test:** in one combined targeted run of 47 tests (before the WebAuthn change), `tests/document-extraction.test.js` test “OCR worker arriving after deadline is terminated without recognition” failed (`terminated` 0 vs 1). It passed 24/24 in three isolated reruns, 27/27 with the fallback test file, and in both full `npm test` runs. It is an existing 10 ms deadline test, not changed by Mission 06; treat as a load-sensitive flake and not a product regression. The final full suite passes.
- **Browser harness port collision:** starting `studio:browser` and `studio:research-browser` concurrently made both use port 4192; the Research run failed with `EADDRINUSE` and the Admin run timed out. Sequential runs passed. The Admin Studio suite also needs the local edition preview server on port 4191 (`node admin/public-server.mjs` with `FIREBASE_PROJECT_ID=demo-bursyar`), as in Mission 04; without it the edition iframe cannot load. No product defect.
- **Auth emulator rerun environment:** the first post-WebAuthn `studio:auth` rerun failed only because the shell did not export `LD_LIBRARY_PATH`/`FONTCONFIG_FILE`; Chromium could not load `libglib-2.0.so.0`. With the correct environment it passed exit 0. No product defect.
- **Pashto OCR remains probabilistic:** the synthetic Pashto local OCR check again read `لېسانس` as `لبسانس` (the script accepts either because the shipped model has produced both). Synthetic fixtures only; no real-document accuracy claim.
- **Firebase CLI notice:** `firebase-tools` 15.40.0 warns that v16 will require Java 25 or newer. Local emulators ran with JRE 21. This affects future local emulator upgrades, not staging (staging does not run emulators).

## 8. Phase 1 conclusion

No material regression was found at PR #204 head, and the Phase 1 stop condition was not triggered for that snapshot. Local candidate validation passes on executed checks for the PR #204 snapshot (PR #203 at `4e03bf3`). Live PR #203 has advanced with Mission 42 changes that are not in PR #204; merge/staging must not proceed until the owner resolves M06-B14 and, if a Mission 42-integrated descendant is chosen, the affected validation is rerun on that descendant. Provisioning did not start because Phase 2 prerequisites (credentials/accounts/host) are not available; see [INFRASTRUCTURE-PLAN.md](INFRASTRUCTURE-PLAN.md) and [CREDENTIALS-AND-APPROVALS-REQUEST.md](CREDENTIALS-AND-APPROVALS-REQUEST.md).
