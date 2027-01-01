# Integration readiness — PR #197, #198, #199, #201

Date: 2026-12-25. Review only. **No merge, rebase, retarget, deploy or production change was performed.** All PRs stay draft and isolated.

## 1. Commit and branch inventory

| PR | Branch / head reviewed | Base | Merge-base with `main` | Files changed vs its base |
| --- | --- | --- | --- | --- |
| #197 Security hardening (trusted proxy) | `security/mission37-trusted-proxy-hardening` @ `ae8b848137dc3f437a53a722167bbd171b4e9adf` | `work/mission34-public-beta-readiness` @ `4bfdd76` | `c0b52e9` | 23 files |
| #198 Academic document intelligence/OCR | `security/mission38-academic-document-intelligence` @ `cfc90982e7e46ff92872bc9a3eab9c52853b9591` | `work/mission34-public-beta-readiness` @ `4bfdd76` | `c0b52e9` | 69 files |
| #199 Admin Studio | `work/bursyar-admin-studio` @ `1e917436cedb3a2074a605f1a630eda640e90e1c` | `main` @ `c0b52e9` | `c0b52e9` | 236 files (most are screenshots/evidence) |
| #201 Research Studio (this mission) | `work/bursyar-research-studio` @ `0bf4431` + Mission 03 commits | `work/bursyar-admin-studio` @ `1e91743` | `c0b52e9` | 81 files + Mission 03 files |

`work/mission34-public-beta-readiness` (`4bfdd76`) is **756 files / ~69,848 insertions ahead of `main`** (`c0b52e9`) and contains `main` as an ancestor. It already carries important shared changes, including `engine/auth.js` (pilot enrollment policy parameter), `src/research-catalog.js` (+ `researchCycleClosed`), `data/research-verifications.json`, multi-line `package.json`, and `parse5@8.1.1`.

## 2. Dependency graph

```text
main c0b52e9
├── work/mission34-public-beta-readiness 4bfdd76  (756 files ahead of main)
│   ├── PR #197  ae8b848  (2 commits; clean merge with #198)
│   └── PR #198  cfc9098  (contains merges of PR #200 and PR #202 on top of Mission 38)
└── work/bursyar-admin-studio 1e91743  (PR #199, based on main)
    └── work/bursyar-research-studio 0bf4431 + Mission 03  (PR #201, stacked on #199)
```

- #197 and #198 are stacked on #197's base `work/mission34-public-beta-readiness`. They are **not** based on `main` directly.
- #198's head is `cfc9098`, a merge commit from PR #202; its history contains PR #200 and PR #202 changes (Mission 39/40 scan reliability) in addition to Mission 38. Its file list includes `.github/workflows/web-checks.yml` and Mission 39/40 browser tests. Confirm whether those extra commits are intended in PR #198 or rebase/squash to the Mission 38 scope before integration.
- #199 is based on `main` and therefore predates the mission34 changes in `engine/auth.js` and `src/research-catalog.js`.
- #201 is stacked on #199; merging #201 before #199 would bring an incomplete parent. #199 remains draft and untouched by Mission 02/03 except for review notes.

## 3. Merge simulation (read-only `git merge-tree`)

| Pair | Result | Conflict |
| --- | --- | --- |
| #197 + #198 | Clean tree (`807e05f6`) | None |
| #199 + #201 | Clean tree (`28fdd1c9`) | None (stacked; expected additive) |
| #199 + #197 | Conflict | `package.json` only (content/reformat conflict) |
| #199 + #198 | Conflict | `package.json` only (content/reformat conflict) |
| #197 + #198 vs #199/#201 | No source overlap except `package.json` | Lockfile must be regenerated after package resolution |

Why `package.json` conflicts: `main` has a single-line `package.json`; `work/mission34-public-beta-readiness` reformatted it to multi-line and already set `parse5@8.1.1`. #197/#198 add scripts on the multi-line base; #199 rewrites the file from the single-line `main` base and adds Admin Studio dependencies, overrides and scripts. Git therefore reports a whole-file content conflict. `package-lock.json` auto-merges textually but must be regenerated from the resolved `package.json`.

## 4. Shared files and owners

| Area | Files touched | Notes |
| --- | --- | --- |
| `package.json` | #197, #198, #199, #201 (all four) | Only cross-PR file shared by all four. See section 5. |
| `package-lock.json` | #199, #201, #197/#198 via mission34 | Preserve `parse5@8.1.1` + `entities@9.0.0` and PR #199's added packages; regenerate lockfile after resolving `package.json`. |
| `admin/*` | #199, #201 (stacked; 14 shared files) | #201 modifies Admin Studio files from #199. No Admin Studio changes in #197/#198. |
| `engine/http.js`, `engine/server.js`, `engine/request-limits.js`, `engine/proxy-diagnostic.js` | #197 | No overlap with #198/#199/#201. |
| `engine/documents.js`, academic/OCR `src/*`, browser/benchmark verification | #198 | No overlap with #197/#199/#201 source files. |
| `.github/workflows/web-checks.yml` | #198 only | Adds Mission 38/39/40 browser steps and a WebKit job on top of mission34 workflow. #201 does not change it. |
| `engine/auth.js`, `src/research-catalog.js`, `data/research-verifications.json` | mission34 base (not #197/#198 diffs) | #199/#201 branch still has the older `main` versions. Rebase onto mission34/main and rerun auth and catalog-dependent tests. |
| `firestore.rules`, `storage.rules`, `firebase.emulator.json` | #201 only (rules added/tightened; `storage.rules` new). #199 did not include rules files. | No overlap with #197/#198. |

## 5. Dependency versions and build scripts

| Item | `main` | mission34 / #197 / #198 | #199 | #201 (pre-Mission 03 → after Mission 03) |
| --- | --- | --- | --- | --- |
| `parse5` | `8.0.1` (advisory) | `8.1.1` | `8.0.1` (advisory) | `8.0.1` → **`8.1.1`** (Mission 03 commit `a7e5836`) |
| `entities` | `8.1.0` | `9.0.0` (for parse5 8.1.1) | `8.1.0` | `8.1.0` → **`9.0.0`** |
| `@napi-rs/canvas` | — | — | `0.1.100` | `0.1.100` |
| `esbuild` (dev) | — | — | `0.25.12` | `0.25.12` |
| `playwright` (dev) | — | — | `1.65.2` | `1.65.2` |
| `firebase` / `firebase-admin` | `^13.1.0` / `^14.5.0` | same | same | same |
| `vite` (dependency) / `react` / `pdfjs-dist` | `^6.4.6` / `18.3.1` / `4.10.38` | same | same | same |
| Overrides | `@grpc/grpc-js`, `websocket-driver`, nested `firebase-tools`, Firestore API | identical | identical (no override change in #199) | identical |
| Scripts | 32 | 50 | 37 (32 + 5 `studio:*`) | pre-M03 40 (37 + 3 `studio:*`); after M03 42 (37 + 5 `studio:*`, 10 `studio:*` total) |

Integration resolution for `package.json`: start from the mission34 multi-line file (preserves `parse5@8.1.1`, the identical overrides and mission34 scripts), add #197's `proxy:measure`, #198's `test:mission38`, `test:mission38-browser`, `test:mission39-browser`, `test:mission40-browser`, `benchmark:mission38`, add #199's `@napi-rs/canvas`, `esbuild`, `playwright` and its 5 `studio:*` scripts (`build`, `start`, `edition`, `browser`, `auth`), then add #201's 5 `studio:*` scripts (`research-browser`, `firestore`, `storage`, `staging:check`, `staging:seed`). Do not accept #199/#201's old `parse5@8.0.1` or drop either script set. Regenerate `package-lock.json` with the project's npm version and verify `npm audit --omit=dev` is clean.

## 6. Authentication contract compatibility

- `engine/auth.js`: mission34 adds `pilotEnrollment` as an optional fourth argument to `identify`/`authenticate` and a `researchCycleClosed`-unrelated public-beta verification policy. `admin/http.js` calls `identify(header, verifier, projectId)` with three arguments; the default keeps the function compatible. After rebasing #201 onto mission34, rerun `admin/studio.test.js`, `admin/research.test.js`, `admin/staging.test.js` and the emulator scripts because `engine/auth.js` is used by the Studio HTTP gate.
- #197 changes trusted-proxy/rate-limit address handling in `engine/http.js` and `engine/server.js`, not token claims or Firebase auth. No auth contract conflict with #198/#199/#201.
- #198 changes document/OCR parsing and browser flows; it does not modify `engine/auth.js`, `admin/`, rules or Firebase claims.
- #199/#201 Admin Studio contract: verified Firebase token, `studioRole` claim, MFA presence for `super`/`lead` (and all staging sessions in Mission 03), 30-minute session age, 300-second recent auth for writes, `kind: 'research'` accepted only for `super`/`lead`/`researcher`, legacy `kind: 'scholarship'` and search route denied for every role. These files are inside the stacked #199/#201 pair; no other PR touches them.
- Shared risk after integration: `main` + mission34 auth change must be present in any combined branch; verify Studio sessions with the mission34 `identify` signature and staging invite/MFA gate.

## 7. Scholarship schema compatibility

- #199/#201 close the legacy Admin Studio `scholarship` kind for all roles while keeping `fields.scholarship` and `validate('scholarship', ...)` as the publication acceptance rule. #201 converts approved research drafts to that record shape and writes existing `revisions`/`live` tables inside one SQLite transaction.
- mission34 updates `src/research-catalog.js` (adds `researchCycleClosed`, changes `researchDeadlineState` so closed cycles count as past) and `data/research-verifications.json`. It keeps all exports used by #201 (`researchScholarships`, `researchSourceUrl`, `researchFreshness`, `researchCheckedOn`, `researchCheckedBy`, `researchCountries`, `researchDeadlineState`, `researchApplicantEligibility`, `researchLabel`, `filterResearch`). The change can alter freshness/deadline state for some catalog rows. Rebase #201 onto the mission34 catalog and rerun:
  - `admin/research.test.js` (catalog discovery, freshness and verification gates),
  - `admin/research-browser.mjs` (fixture uses `radboud-2027` and requires a future deadline),
  - `scripts/check-research.mjs` and `npm test`.
  Do not revert mission34 catalog data to make old fixtures pass; update synthetic fixtures if the catalog changes.
- #198's academic parser and qualification files do not touch `admin/research-policy.js` or `src/research-catalog.js`; no direct schema conflict. #197 has no schema changes.

## 8. Recommended safe integration sequence

Do not merge anything in Mission 03. When the owner separately authorizes integration, use this order:

1. **Resolve PR #198 scope first.** Confirm the merged PR #200/#202 commits (Mission 39/40) are intended in #198. If not, rebase/squash #198 to the Mission 38 commits and rerun its tests. This is a PR-owner decision.
2. **Integrate #197 and #198 into `work/mission34-public-beta-readiness`.** They merge cleanly with each other. Suggested order #197 then #198 (or reverse; both clean). Run the full CI/verify suite on the mission34 line: unit tests, evaluation, `release:check`, emulator, browser (including new WebKit scan job), `npm audit --omit=dev` (must be 0 with parse5 8.1.1). Keep both PRs draft until approved.
3. **Promote mission34 to `main` only after its own release approval.** This brings the auth, catalog and tooling baseline into `main` before Admin Studio lands.
4. **Rebase `work/bursyar-admin-studio` (#199) onto the updated `main`.** Resolve the single `package.json` conflict with the union described in section 5; regenerate `package-lock.json`; do not overwrite mission34's `parse5@8.1.1`, `engine/auth.js` or `src/research-catalog.js`. Rerun #199 tests, Studio browser checks, emulator/Firestore checks and full CI; verify the legacy scholarship closure and 10-module owner matrix still hold.
5. **Rebase `work/bursyar-research-studio` (#201, including Mission 03) onto the updated #199 branch (or merged main).** Resolve any `package.json`/docs conflicts; keep Mission 03 `staging:*` scripts, staging gate, capability policy, append-only audit triggers, parse5 8.1.1 and the mission34 catalog/auth baseline. Rerun the full Mission 03 verification set (unit, architecture, staging, emulator, browser, evaluation, builds, backup/restore) and CI.
6. **Merge #201 only after separate owner approval.** No production deploy, public hosting activation, DNS/Cloudflare/Render/Vercel change or real account creation is part of this sequence.

If the owner does not promote mission34 first, the only safe alternative is to keep #197/#198 isolated on mission34 and integrate #199/#201 on `main` in their own order, then perform one explicit rebase of the mission34 line when approved. In every order, the `package.json`/`package-lock.json` conflict and the auth/catalog compatibility tests are mandatory gates.

## 9. Verification limits of this review

- `git merge-tree` simulations were run locally on the fetched PR heads. Content conflicts were detected only for `package.json` in the simulated pairs; semantic conflicts (catalog row deadline changes, auth signature, generated lockfile) require the rebased branch and full tests to prove.
- No branch was merged or pushed by this review; no PR body was changed; no PR was retargeted.
- CI status of #197/#198/#199 was not re-run on a combined branch. Each PR's own CI evidence belongs to its author; the combined branch must pass CI after resolution.
