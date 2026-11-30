# Release readiness — integrated candidate

Evidence for the combined student workspace and intelligence workstreams on
`work/academic-profile-workspace`. This document separates what was actually
exercised from what is still blocked; a passing unit test is not a live check.

- Integration HEAD: **`5e0f984`**
- Merge of PR #131 into the PR #130 branch: **`cf60eba`** (clean, shared merge base `1294218`)
- Integration branch base: **`4570cbb`** (`work/restore-approved-ai-studio-hero`)
- PR #130 remains the single integration vehicle. PR #129 is contained in both
candidates; PR #131 is merged into this branch, not duplicated. Nothing from
this candidate is on `main`; section 7 records the accidental push that was
rolled back, including the restored production alias.

## 1. Integration sequence

| Step | Revision | Result |
| --- | --- | --- |
| 1. Language policy workstream (#129) | `1294218` | Merged into both later branches |
| 2. Student workspace (#130) | `23486fa` | Includes #129 via `f8c3fdd`; 782 tests at the time |
| 3. Intelligence V2/V3 (#131) | `5abba5c` | Includes #129 via `3187a6c`; 19-test benchmark |
| 4. Merge #131 into the #130 branch | `cf60eba` | No conflicts; three-way base `1294218` |
| 5. Contract fixes for the merged product | `5e0f984` | 811 tests, policy dispatch, localized vocabulary, idempotency fix |

The merge was performed with `git merge --no-ff`; the intelligence code was not
rewritten or cherry-picked. The only intelligence-owned test changed was
`verification/intelligence-v3.test.mjs`, where one assertion pinned
`language:<policy>:<barrier>` as the PathFinder record id. The durable account
plan already uses `language:<barrier>`; keeping that id means a completed step
survives a policy change and a reassessment, and the intelligence test now
asserts the shared contract.

## 2. Shared-contract findings and fixes

| Finding | Why it mattered | Fix |
| --- | --- | --- |
| `GET /api/language` called the UBC evaluator directly | Students targeting Oxford or ETH were shown UBC thresholds as if they were the reviewed policy | The route dispatches by an allowlisted `policy` id across UBC, Oxford and ETH; the panel offers the reviewed policies and the server still computes every verdict |
| New credential types and classifications had no labels | `bachelor_incomplete`, `foundation`, `bridging`, `transfer_credit` were not selectable, and their classifications printed as raw codes in fa/ps | Eleven credential types and ten classifications now have en/fa/ps labels; the editor emits the new values |
| New qualification and language guidance codes had no copy | The plan card and academic record fell back to English words in Dari and Pashto | Added localized action, evidence and reassessment labels for every merged code and barrier |
| PathFinder emitted `language:<policy>:<barrier>` | The account plan reconciles `language:<barrier>`; the two ids could never match | PathFinder's `recordStepId` now matches the durable plan id; a contract test asserts it |
| The client request validator rejected any query | `/api/language?policy=…` failed before reaching the network | A bounded same-origin query (`key=value`, ASCII, 160 chars) is accepted; URLs, fragments, encoded paths and extra separators are still refused |
| A reused plan `requestId` replayed any payload | A retry key reused for a different edit reported the old record as saved | A put replay now requires the same expected version and the same record; a delete replay requires a completed delete |
| Browser proxies dropped the query while forwarding | The harness silently tested UBC after a policy switch | The persona, dashboard and main browsers preserve the search string |

## 3. Verification actually run

All commands below ran in this cloud workspace on 2026-11-30 against `5e0f984`
(except where marked as an earlier run).

| Check | Result |
| --- | --- |
| `npm test` | **811/811**, 0 failed; research gate 12 rows, 0 overdue |
| `npm run test:evaluation` | **60/60**, offline fixtures; no model-accuracy claim |
| `npm run test:intelligence` | **19/19** |
| `npm run test:acceptance` | 36 focused tests plus all seven persona API journeys, `{"ok":true}` |
| `npm run test:personas` | Seven personas: upload → review → qualification → language → assessment → plan → two devices → reassessment → deletion |
| `npm run test:personas:browser` | Seven journeys, **27 screenshots**, 0 axe violations, 0 overflow in the 18-cell matrix, 0 unexpected console errors; includes a live policy switch to Oxford and back |
| `node verification/dashboard-browser.mjs` | Pass; academic record, editor, axe, Dari at 390px, plan card, second browser context |
| `npm run build` | Exit 0; entry 157.24 kB (gzip 47.19), dashboard 59.28 kB (19.26), documents 60.00 kB (20.74), language 26.66 kB (8.58), PDF runtime 365.18 kB (107.81) |
| `npm run release:check` | Not re-run after the merge. The prior run at `23486fa` exited 0 except the two RELEASE.md rows that record the earlier release |
| GitHub Actions | **SUCCESS on `ca3d993`** (run `46390899762`): verify, emulator, browser, macos-helper and Vercel Preview Comments all pass; the earlier run on `18252d7` also passed |

Rendered evidence is under `verification/artifacts/personas/` (git-ignored);
full-size images were inspected at 1440px and 390px in English and Dari for the
academic, language, evidence and guidance panels.

## 4. Readiness matrix

Statuses: **live-verified** · **locally verified** · **emulator-verified** ·
**mocked** · **partial** · **blocked** · **not implemented**.

| Area | Status | Evidence | Remaining gap |
| --- | --- | --- | --- |
| Integrated revision / regression | Locally verified | 811 tests, evaluation, intelligence, persona API and browser, dashboard browser, build | CI has not run on the new commits yet |
| Academic workspace | Locally verified | Dashboard browser, persona browser, `tests/academic-profile.test.js`, `tests/qualification-api.test.js` | No live hosted account; fa/ps copy awaits fluent review |
| Language record (UBC/Oxford/ETH) | Locally verified | Policy dispatch unit and HTTP tests, policy selector in persona browser, rendered panels | Live issuer data and admissions decisions do not exist |
| Document reader and evidence review | Locally verified | Prior OCR/review/library suites and persona chain; reader history tests | Large-PDF/OCR suite was not re-run in this batch |
| Assessment, PathFinder and plans | Locally verified | 36 acceptance tests, 10 deletion-durability tests, dashboard two-context journey | Live Supabase write and background reassessment are unavailable |
| Security and data integrity | Locally verified | Cross-account tests, watermarks, stale-create refusal, replay-integrity tests, bounded request paths | No independent external audit; live infrastructure untested |
| Visual and interaction quality | Partial | Full-size persona/dashboard screenshots in en/fa/ps at 320–1920px; axe and overflow checks | This batch inspected the changed panels, not every surface at every width |
| Performance and reliability | Partial | Build chunk sizes; prior constrained-device measurement (FCP 704 ms, 176 KB, 9.5 MB heap); OCR worker is terminated | No new large-PDF, memory or slow-network benchmark in this batch |
| Deployed backend | **Blocked** | `https://bursyar-api.onrender.com/health` → no response (curl 000) | No Render credentials or logs in this workspace |
| Vercel preview and production | **Blocked for public access** | Preview `dpl_C2GYSTAYmmnW3g232dB64CmUaXp8` for `ca3d993` is READY/STAGED at `bursyar-81a0d3glh-afghan-hub-s-projects.vercel.app`; `ssoProtection.deploymentType` is `all`; `/` and `/health` → 302 Vercel Authentication. Production is back on `dpl_7DaAvqwXK5JaMyhvjnE7gm1FH9b8` (`2162be3`) | Owner must sign in to the preview. Production is not this candidate |
| Google OAuth / live account sync | **Blocked** | Emulator-backed tests only; no Firebase credentials in the workspace | Needs the owner's Firebase project and an approved test account |
| Supabase persistence | **Blocked** | Adapter tests pass locally; Render environment variables are not readable here | Needs the deployed service and server-side credentials |
| Document issuer verification | **Not implemented** | `/api/verifications` answers 503 by design | No issuer integration exists |

## 5. Critical student-facing acceptance checks

Run these in order. The first is the fast contract and journey gate; the browser
commands need Chromium and the workspace's `LD_LIBRARY_PATH`/`FONTCONFIG_FILE`
setup when running without root.

```bash
npm run test:acceptance        # contracts + plan durability + language + security + 7 persona APIs
npm run test:personas          # full API chain, two devices, reassessment, deletion
npm run test:personas:browser  # rendered panels, policy switch, axe, 27 screenshots
node verification/dashboard-browser.mjs   # dashboard, academic editor, Dari RTL at 390px
npm test                       # complete unit/API gate + research freshness
npm run build
```

| Journey | Acceptance evidence |
| --- | --- |
| Sign-in and account capability | Emulator: `npm run test:emulator` (not re-run here) |
| Upload → extraction → review → correction | `verification/document-ocr-integration.mjs`, `verification/document-review-browser.mjs`, persona chain |
| Qualification interpretation and editor | `tests/academic-profile.test.js`, dashboard browser |
| Language record and policy selection | `tests/language-profile.test.js`, `tests/integration-contracts.test.js`, persona browser |
| Assessment → PathFinder → plan | `tests/assessment-plan.test.js`, `tests/pathfinder-*`, `test:acceptance` |
| Two-device sync, stale writes and deletion | `tests/plan-sync.test.js`, `tests/plan-deletion-durability.test.js`, persona chain |
| Reassessment | `tests/plan-guidance.test.js`, persona chain |
| Export and erase | `tests/verification-api.test.js`, `tests/remote-documents.test.js`; rendered buttons are asserted, not clicked |
| Trilingual and responsive rendering | Persona browser 3 × 6 matrix, dashboard browser, axe scans |

## 6. Release blockers

1. **Backend unavailable.** The Render host does not answer, so the Vercel
   rewrite `/api → bursyar-api.onrender.com` cannot work. This is the first
   blocker for any live student journey.
2. **Preview is behind Vercel Authentication.** The project enforces SSO on all
   deployments; the owner must sign in or deliberately change that setting.
   Production currently serves a commit from `main` (`2162be3`), not this branch.
3. **No credentials in this workspace.** Live Supabase writes, Google OAuth,
   server environment configuration and account-scoped persistence cannot be
   verified from here. None were fabricated or simulated as live.
4. **Translations are unreviewed.** `docs/TRANSLATION-REVIEW.json` still records
   that Dari and Pashto need a fluent reviewer.
5. **Reassessment is student-triggered.** There is no background job.
6. **Issuer verification does not exist.** The UI reports the honest 503 state.

## 7. Operational incident and remediation

During delivery, a `cloud_git push` without an explicit branch pushed `HEAD`
to `main` instead of the integration branch. That advanced `main` from
`2162be3` to `18252d7` and triggered Vercel production deployment
`dpl_DkNn2iDRDtx8UeVvddTpAk36rpi3`. The owner was asked and explicitly
authorized restoring the branch.

Remediation performed:

- Production was rolled back to the last approved build,
  `dpl_7DaAvqwXK5JaMyhvjnE7gm1FH9b8` (`2162be3`); `bursyar.vercel.app` now
  resolves to that deployment.
- `main` was reset to `2162be3`; the integration work remains only on
  `work/academic-profile-workspace` at `18252d7`.
- The accidental main CI run is not evidence for this candidate; the PR run
  for `work/academic-profile-workspace` is.

No duplicate PR was opened. No other production configuration was changed.
