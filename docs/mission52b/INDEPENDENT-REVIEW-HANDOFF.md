# Mission 52B — Independent Review Handoff

**Date:** 2026-12-28  
**Repository:** `AfghanistanianHub/BursYar`  
**Draft PR:** [#207](https://github.com/AfghanistanianHub/BursYar/pull/207) (draft; targets `work/mission34-public-beta-readiness` at `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b`; **do not merge**)  
**Branch:** `work/mission52b-final-visual-remediation`  
**Audited baseline:** `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b`  
**Integration base:** `ede8a74` (PR #195 baseline plus Mission 50 commits `c99be3e`, `a41da09`, `ede8a74`)  
**Mission 50 corrective head integrated:** `af27f5fe0a019ee8c186977a3db3c7c122f62337`  
**Concurrent remote DOC-01/DOC-02 work merged:** commits `1c4842b`..`fd4ea6b`; merge commit `be9e14d4f62e0500c69a880857fb84f6b9c07af7`  
**Final implementation SHA:** `b7d76eb2ad751a43fe2411d5ddfd41d6d55b343a` (follow-ups `25b4bbd`, `b7d76eb` on merge `be9e14d`)  
**Final docs/handoff head and its CI runs:** docs-only handoff commit on top of `b7d76eb`; its fresh CI runs are reported on PR #207 checks and in the final review message

## Candidate commits

| Commit | Purpose |
|---|---|
| `e78e893` … `10d0219` | Prior Mission 52B remediation, tests, suites, CI wiring, evidence and review-round fixes on this branch (pre-reconciliation history) |
| `5ff9905`, `479798c`, `b8d17a9`, `af27f5fe` | Mission 50 corrective branch commits merged intact |
| `efc45f207b09fa6b183e15e77c99e19557939a5d` | Merge commit (parents `10d02197b43dee27853f29f935919ff3a578b15d` + `af27f5fe0a019ee8c186977a3db3c7c122f62337`); includes C50-01 account-panel visibility expectation resolution |
| `78f55d12cdb7669aab5e3dce8fcbea8e0a0da2b3` | First reconciliation implementation: font fallback metrics, hero measure stability, WebKit dashboard reflow fix, FA/PS mobile note size, account dialog focus trap, server startup log race fix, mock export updates, final matrix/stability scripts wired, evidence regenerated, six required docs |
| `1c4842b`, `53ecc12`, `fe4aa86`, `dd9b40b`, `1f74362`, `fd4ea6b` | Concurrent remote DOC-01/DOC-02 implementation commits pushed to this branch during reconciliation (document management/reader, recovery tests/browser suite, localization registry, docs) |
| `be9e14d4f62e0500c69a880857fb84f6b9c07af7` | Merge commit (parents `78f55d12…` + `fd4ea6bb…`); conflicts in `VERIFICATION-RESULTS.md` and `INDEPENDENT-REVIEW-HANDOFF.md` resolved; no remote work discarded |
| `25b4bbddd83744f1fd740ed4088d754cbb45f5f9` | Follow-up: `identityEndsSession` added to doc-recovery browser mock; merged-head counts/evidence; first CI attempt failed `mission52b` stability |
| `b7d76eb2ad751a43fe2411d5ddfd41d6d55b343a` | Final implementation commit: dedicated `Newsreader Liberation Fallback` face at 100% before Georgia/DejaVu faces and font stacks; both-font Chromium stability evidence; CI iteration note; all four CI runs pass |

A docs-only handoff commit on top of `b7d76eb` records the exact final implementation SHA and its CI run IDs; the docs-only head's own fresh CI runs are reported on draft PR #207 checks and in the final review message.

### CI runs on final implementation SHA `b7d76eb`

| Event | Workflow | Run ID | Conclusion | Run URL |
|---|---|---:|---|---|
| push | BursYar web checks | 52265671609 | success | https://github.com/AfghanistanianHub/BursYar/actions/runs/52265671609 |
| push | Visual and UX checks | 52265671692 | success | https://github.com/AfghanistanianHub/BursYar/actions/runs/52265671692 |
| pull_request | BursYar web checks | 52265681713 | success | https://github.com/AfghanistanianHub/BursYar/actions/runs/52265681713 |
| pull_request | Visual and UX checks | 52265681657 | success | https://github.com/AfghanistanianHub/BursYar/actions/runs/52265681657 |

**CI iteration:** the first run on follow-up `25b4bbd` failed the `mission52b` job at `npm run test:mission52b-stability` in `BursYar web checks` push [52262576859](https://github.com/AfghanistanianHub/BursYar/actions/runs/52262576859) and pull_request [52262585153](https://github.com/AfghanistanianHub/BursYar/actions/runs/52262585153); `Visual and UX checks` push `52262576899` and pull_request `52262585222` passed. Reproduction with Liberation Serif fonts (Ubuntu CI font set) showed the English desktop hero fitting 2 lines before the 3-line Newsreader face arrived (52.3-69.4px vertical reflow at 1024/1440/1920). Fixed in `b7d76eb`; Chromium stability passed 186/186 with Liberation fonts and 186/186 with default DejaVu fonts, and all four CI runs on `b7d76eb` passed.

**CI caveat for earlier push run `52230732675`:** an earlier head failed `verify` only at `npm test`; public logs did not expose the failing test name (GitHub logs endpoint returned 403). A local parallel reproduction found two failures, both fixed: (1) `tests/mission34-enrollment.test.js` start-up log/race before `server.listen` was ready (`engine/server.js` now logs in the listen callback); (2) `tests/auth-feedback-surface.test.js` scanned auth mocks that lacked the new `identityEndsSession` export (added to dashboard and document-loss browser mocks). The pre-DOC-merge full rerun passed 1562 tests: 1557 pass, 0 fail, 5 skipped. After merging the remote DOC work, the full suite initially failed one `auth-feedback-surface` check because the new doc-recovery browser mock lacked `identityEndsSession`; after adding it, full suite passed 1572 tests: 1567 pass, 0 fail, 5 skipped. The historical CI failure is not claimed as diagnosed with certainty; fresh CI runs for the final SHA `b7d76eb` are listed above and all passed (including `verify` with `npm test`).

## Audit reports, recovery package and dispositions

- The seven authoritative Mission 52 audit reports (`VISUAL-AUDIT.md`, `DEFECT-REGISTER.md`, `RESPONSIVE-AUDIT.md`, `RTL-LTR-AUDIT.md`, `AUTHENTICATION-UX-AUDIT.md`, `ACCESSIBILITY-AUDIT.md`, `FREEBUFF-IMPLEMENTATION-HANDOFF.md`) were **not available** in the repository or workspace and were not reviewed.
- **All 24 report-level findings remain `NOT VERIFIED`** for report reconciliation. No finding is marked FIXED solely from local tests. Local implementation observations and checks are recorded per finding in `FINAL-DEFECT-CLOSURE.md`.
- The DOC-01/DOC-02 recovery package was **not available**. **DOC-01 and DOC-02 are `INCOMPLETE`** for report-level/recovery reconciliation; no recovery evidence was fabricated. A concurrent remote workstream pushed implementation commits `1c4842b..fd4ea6b` to this branch; those were merged in `be9e14d`, not discarded. Their implementation notes are retained in `DOCUMENT-MANAGEMENT-READER.md`; local checks after merge (recovery unit 10/10, recovery browser 69/69, document-loss 56/56 in 3 browsers) are recorded in `DOCUMENT-WORKSPACE-STATUS.md` without marking recovery closure.

## Protected-preview-only confirmation

Confirmed before push from repository configuration and recorded owner evidence; no deployment or protection setting was changed:

- `.github/workflows/web-checks.yml` has no deploy step (tests, build, artifact upload only).
- `vercel.json` production host `bursyar.vercel.app` rewrites to production services; every other host rewrites to isolated `bursyar-release-review.onrender.com`.
- `render.yaml` sets `autoDeploy: false`; `scripts/build.mjs` runs the fail-closed auth/deployment guard for hosted builds.
- `docs/mission48/OWNER-ACTIONS.md` OA-01 records the coordinator's 2026-12-27 confirmation: Amplify Gen 3 preview push/PR triggers disabled, preview access control enabled for all deployments with restricted IAM Identity Center group, Vercel production branch `main`, staging bound to `work/mission34-public-beta-readiness`, branch pushes create protected previews. One historical legacy Amplify URL remains an owner follow-up and is **not** claimed secure.
- No fresh Vercel/AWS API query was available in this workspace (Vercel MCP required sign-in earlier); no production credentials/domains/DNS/deploy keys were added.

## Local verification summary

| Check | Observed result |
|---|---|
| Full `npm test` (merged head) | 1572 tests, 1567 pass, 0 fail, 5 skipped (exit 0); Mission 52B units 53/53; recovery units 10/10 |
| `npm run build` | exit 0 on merged head `25b4bbd` (`✓ built in 8.34s`) and after final CSS fix `b7d76eb` (`✓ built in 10.68s`) |
| `npm run validate:auth-env` | exit 0 |
| Localization (merged head) | 175 changed/new strings, 553 pending rows (37 added by DOC-01/02), 267 verified registered rows, 0 drift, 0 Pashto Latin digits; `PENDING_HUMAN_REVIEW` |
| `npm audit --omit=dev` | exit 0, 0 vulnerabilities |
| Final 3-browser matrix (pre-DOC-merge `78f55d1`) | Chromium 819/819, Firefox 819/819, WebKit 819/819; 24 combos per browser (EN/FA/PS × 320–1920 px); 72 browser/language/width targets total |
| Responsive / RTL / reflow (pre-DOC-merge `78f55d1`) | Chromium 559/559, Firefox 559/559, WebKit 559/559 |
| Stability / CLS / font-swap | Chromium 186/186 on final code `b7d76eb` with default DejaVu fonts (max CLS 0.0757, en-360) and 186/186 with CI-like Liberation Serif fonts (max CLS 0.0307); pre-DOC-merge `78f55d1` Chromium also 186/186 (max CLS 0.0755); WebKit 156/156 geometry pass; Firefox 84/84 geometry checks pass, **font-swap geometry NOT VERIFIED** |
| Document loss / workspace browser (rerun on merged head) | Chromium 56/56, Firefox 56/56, WebKit 56/56 |
| DOC-01/DOC-02 recovery browser (merged head) | Chromium 69/69 checks pass, 0 fail (EN/FA/PS; mocked auth/extraction, real engine API + SQLite) |
| Auth emulator / CSP / existing auth suites | Mission 52B auth 4 scenarios/130 checks pass in Chromium, Firefox (after test-only innerText fix) and WebKit, and passed again on merged head in all three browsers; Mission 50 auth 11 scenarios/104 checks in Chromium and WebKit (pre-merge and merged-head reruns pass); CSP 22 checks/0 violations in Chromium and WebKit (pre-merge and merged-head reruns pass); linking 3 scenarios/40 checks, feedback 3/27, Mission 22 auth 37, Mission 33 email 58, auth experience 105 + 24 axe scans — all pass |
| Dashboard geometry | Chromium 4/4 combinations passed (`en@320`, `fa@320`, `ps@320`, `fa@1280`), 8 checks, 0 fail; report timestamp `2026-12-28T08:39:21Z` |
| Low-bandwidth benchmark | `final-reconcile` 19/19 checks pass, 0 fail (2 runs, Chromium CDP); cold 400 kbit/s first visible text median EN 478 / FA 480 / PS 512 ms, worst 488 / 488 / 540 ms |
| Fresh CI on final implementation SHA `b7d76eb` | All four workflow runs `success`: push `BursYar web checks` `52265671609`; push `Visual and UX checks` `52265671692`; pull_request `BursYar web checks` `52265681713`; pull_request `Visual and UX checks` `52265681657` (links in CI section above). Docs-only handoff head CI is reported on PR #207 checks and in the final review message. |

Full per-run details and limits are in `VERIFICATION-RESULTS.md`.

### Final reconciliation fixes verified

- Per-weight local DejaVu fallback font metrics in `src/fonts.css` and stable hero `em`/`rem` measures reduced Chromium max CLS to 0.0755 on pre-merge `78f55d1` and 0.0757 on final code with DejaVu fonts (limit 0.10); final `b7d76eb` adds the Liberation Serif display fallback face after CI reproduction of a desktop hero reflow, passing 186/186 with Liberation fonts (max CLS 0.0307) and 186/186 with DejaVu fonts. WebKit geometry checks pass with fallback ratio verified. Firefox geometry is honestly reported `NOT VERIFIED` because its Playwright engine ignores `size-adjust` on `local()` fallback faces.
- WebKit dashboard reflow at 1440→1152/960 px is fixed by unfloating the borrowed `.local-step legend` inside `#student-dashboard`.
- FA/PS account keep-signed-in note is 13 px at ≤768 px.
- Account dialog Tab focus stays inside the modal in all 3 browsers; Escape closes dialog and account details and focus returns to the account summary (`activeTag: SUMMARY` in saved evidence).
- Matrix touch rules use 44 px at ≤760 px and 24 px minimum above (project M52-17 breakpoint); auth text floor applies at ≤768 px and dashboard text floor at all widths.

## Evidence and screenshots

- **Before baseline (`ede8a74`):** `docs/mission52b/evidence/before/` — 36 PNG files and `baseline-metrics.json`.
- **After final candidate:**
  - `docs/mission52b/evidence/after/final-matrix/` — 18 Chromium key-width screenshots (EN/FA/PS at 320/390/1440 px for auth and plan states).
  - `docs/mission52b/evidence/after/mission52b-final-matrix-{chromium,firefox,webkit}.json`.
  - `docs/mission52b/evidence/after/mission52b-responsive-{chromium,firefox,webkit}.json`; responsive PNGs at 320/390/1440 px for EN/FA/PS.
  - `docs/mission52b/evidence/after/mission52b-stability-{chromium,firefox,webkit}.json`; `docs/mission52b/evidence/after/mission52b-stability-chromium-liberation.json` (final code with CI-like Liberation fonts).
  - `docs/mission52b/evidence/after/auth/` — 7 auth UX screenshots.
  - `docs/mission52b/evidence/after/dashboard/` — 12 dashboard screenshots plus `report.json`.
  - `docs/mission52b/evidence/after/documents/` — 18 document preview/cancel/enlarge/OCR screenshots (6 each for Chromium, Firefox and WebKit).
  - `docs/mission52b/evidence/after/doc-recovery/` — DOC-01/DOC-02 recovery browser report and selected screenshots from the merged-head run.
  - `docs/mission52b/DOCUMENT-MANAGEMENT-READER.md` — implementation notes from the concurrently merged remote DOC workstream (implementation-level notes; recovery package still absent).
  - `verification/artifacts/mission52b-documents/*-document-loss-report.json` and document-loss screenshots in the local workspace.
  - Benchmarks in `docs/mission52b/evidence/benchmarks/`.
- Audit-report referenced screenshots were unavailable; the before set is a genuine rebuild/run of `ede8a74`, not fabricated.

## Safety boundaries checked

- No changes to Firebase, Render, Vercel, AWS, DNS, database configuration, deployment protection or production data.
- No changes to Admin Studio or Research Studio.
- Mission 48–50 auth security corrections preserved; Mission 50 commits `5ff9905`, `479798c`, `b8d17a9`, `af27f5fe` are ancestors of the candidate.
- Mission 42 OCR/uncertain-evidence semantics, consent, privacy, pilot enrollment and no-browser-persistence of document contents preserved (original page previews remain in browser memory only).
- Concurrent remote DOC-01/DOC-02 commits `1c4842b..fd4ea6b` were merged, not discarded; no force-push was used (first push was rejected and resolved by merge `be9e14d`).
- No merge to `main` or `work/mission34-public-beta-readiness`; no staging deployment; no public release; no force-push.

## Owner decisions and pending human actions

1. **Audit reports and DOC-01/DOC-02 package:** supply the seven reports and recovery package for true report-level reconciliation; all 24 findings stay `NOT VERIFIED` and DOC-01/DOC-02 `INCOMPLETE` until then.
2. **Human translation review:** 553 pending strings in `docs/TRANSLATION-REVIEW.json` (175 changed/new; 37 rows added by merged DOC-01/DOC-02 work; 267 verified registered rows) remain `PENDING_HUMAN_REVIEW`; fluent Dari/Pashto reviewers must decide `دانشگاه` / `پوهنتون` and all new/changed copy. No translation was approved by automation.
3. **Navigation destinations (M52-24):** all six destinations remain. Any change requires owner approval.
4. **Release boundary:** keep PR #207 draft until independent review accepts this packet; merge, staging deployment and public release require explicit separate authorization.
5. **Pending verification decisions:** schedule real-device, screen-reader, hosted-auth and real mobile network checks; resolve the legacy Amplify URL follow-up from OA-01.

## Pending verification / limitations

- **Firefox font-swap geometry NOT VERIFIED:** Playwright Firefox ignores `size-adjust` on `local()` fallback faces; its Layout Instability API is also unavailable. Firefox still passed 84 geometry checks, 559 responsive checks and 819 matrix checks.
- **Desktop WebKit on Linux** is not iOS Safari or a physical phone.
- **Real devices and screen readers** were not tested; automated axe/keyboard checks are not manual WCAG 2.2 AA conformance.
- **Hosted authentication/live staging** was not tested; all auth evidence is local Auth emulator/unit evidence.
- **Low-bandwidth timing** uses Chromium CDP throttling only, not real mobile hardware.
- **Protected preview:** no fresh Vercel/AWS API query was possible; OA-01 recorded confirmation is the basis; one legacy Amplify URL remains unresolved owner follow-up.
- **Missing evidence:** seven audit reports and DOC-01/DOC-02 recovery package were absent; all report-level dispositions remain `NOT VERIFIED` and DOC-01/DOC-02 `INCOMPLETE` even after merging the remote DOC implementation. Recovery browser checks use mocked authentication and mocked extraction/OCR (real engine API/SQLite); screenshots were not individually manually reviewed.
- **Result provenance:** matrix/responsive/pre-merge stability rows were observed on `78f55d1` before the remote DOC merge; full suite, DOC recovery suites, document-loss, localization, merged-head build and auth/CSP reruns were executed on merge `be9e14d` plus follow-up `25b4bbd`. Final implementation `b7d76eb` is CSS/evidence-only, revalidated locally with build and Chromium stability in both font sets and by fresh CI (`verify`, browser, emulator, WebKit and `mission52b` jobs), which is the authoritative final confirmation.
- **Earlier CI failure:** historical run `52230732675` failed `verify` at `npm test`; exact CI test name unavailable (logs 403). Two local failure causes were found and fixed; clean full rerun passed (pre-DOC: 1562/1557; merged: 1572/1567) and fresh CI is recorded above.

## Rollback procedure

No cloud, deployment, database or protected-branch change was made, so rollback needs no infrastructure action.

1. **Before any merge (current state):** close draft PR #207 and delete the remote branch `work/mission52b-final-visual-remediation` if rejected; target branch and `main` are untouched.
2. **Local/isolated branch rollback:** revert the docs-only handoff commit, then `b7d76eb`, then `25b4bbd`; revert merge `be9e14d` with `git revert -m 1 be9e14d` to undo the concurrent DOC work and return to `78f55d1`; revert merge `efc45f2` with `git revert -m 1 efc45f2` to return to first-parent Mission 52B head `10d0219` (or reset the isolated branch to `10d0219` only if discarded before sharing). Do not push a force update. If Mission 50 fixes must be kept while discarding the merge commit, cherry-pick `5ff9905`, `479798c`, `b8d17a9`, `af27f5fe` in order after reverting the merge. To keep the remote DOC work but drop the merge topology, cherry-pick `fd4ea6b`'s history onto the chosen base instead of force-pushing.
3. **If later promoted in an authorized release:** revert the squashed merge commit on the release branch and redeploy the previous approved artifact via the existing release procedure; no new secrets or data migrations were added.
4. **Docs/evidence-only rollback:** removing `docs/mission52b/` returns to clean code state; no application behavior depends on these files.

## Suggested independent review checklist

- Read `FINAL-DEFECT-CLOSURE.md` against the actual Mission 52 audit reports when supplied (not present here); keep report-level statuses `NOT VERIFIED` until reconciled.
- Review `src/runtime-loaders.js`, `src/stale-build.js`, `src/documents.js` for M52-04 work guards, bounded retry URLs, unknown-probe handling, modal alertdialog focus trap/inert background, confirmation-before-refresh and WebKit retry URL behavior.
- Review `src/sign-in-action.js`, `src/auth-status.js`, `src/account-panel.js`, `src/mission52b-auth.css`, `src/ltr-isolate.js`, `src/main.js` for M52-03/05/07/08/14/23 and Mission 50/48 auth integrity, including the account dialog focus trap and visible unverified-account feedback.
- Review `src/fonts.css`, `src/design-system.css`, `src/mission52b-public.css` for font fallback metrics, hero measure stability, WebKit legend reflow fix and mobile text/touch floors.
- Review merged DOC-01/DOC-02 work: `DOCUMENT-MANAGEMENT-READER.md`, `engine/documents.js` (delete restoration precedence, 50 metadata/5000 request-key tombstones, snapshot/restore/erasure), `src/documents.js` (structured library, alertdialog delete, page reader/preview/fullscreen/manual transcription), `src/mission52b-documents.css`, `tests/mission52b-documents-recovery.test.js`, `verification/mission52b-doc-recovery-browser.mjs`. Keep DOC-01/DOC-02 `INCOMPLETE` until the recovery package is supplied.
- Review `DOCUMENT-WORKSPACE-STATUS.md` against the missing DOC-01/DOC-02 package; decide deletion/restoration semantics: current code restores the earlier manual declaration via the `previousFact` chain and otherwise restores another document's fact or removes unsupported fields, but deleting any one document clears the owner's entire `profile_history` table (`DELETE FROM profile_history WHERE owner=?`). Owner/reviewer should accept or change that history clearing before promotion.
- Confirm pending human translation review, protected-preview/legacy Amplify follow-up, and release boundary before any promotion.
