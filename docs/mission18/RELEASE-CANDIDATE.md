# Mission 18 — Release Candidate

- **Repository:** `AfghanistanianHub/BursYar`
- **Integration branch:** `work/mission18-release-ready-2026-12-20`
- **Integration base (PR #182):** `60dfb0482c898ecaeaeb8c11f05b07b8aeeac662`
- **Baseline `main`:** `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`
- **Final code commit:** `c1849d912493fae04d23f910e343583603c7287b` (tree `cb54c0817a5c3e9e457e2ffc6123f20a3a00abb2`)
- **Documentation commits:** `633d6396d1a46e1d38283f9afb3d8d59ac55d8d4` adds `docs/mission18/`; a follow-up documentation-only commit records the PR-creation access blocker. Neither changes code, data or tests.
- **Status:** verified release candidate; **unmerged, undeployed**. Branch pushed to `origin` at `633d6396d1a46e1d38283f9afb3d8d59ac55d8d4` (plus the docs-only status note). **Draft PR creation blocked:** the connected GitHub tool returned `403 Resource not accessible by personal access token` on `POST /pulls`. No draft PR exists yet; create it from the pushed branch (base `main`). Mission 18 ends after owner review.

## Branch history

| Commit | Purpose |
|---|---|
| `60dfb04` | PR #182 RC integration base |
| `f519a31` | Merge PR #184 (`355a803006bcdf025798d97a667ea011b69a7b36`) into the integration base |
| `506994f` | Merge PR #186 (`69a2bac4a90d1b98b72ff401080be7ac291b3a9a`), which contains PR #185 (`63508fce8396693671807306219f662e1edf6711`); tree `cb420a8b77dcb28119e2738bee6a9febc7b9d11e` |
| `bf97784` | Merge `origin/main` `c0b52e9` into the candidate |
| `f535dd7` | Mission 18 fixes: B-1 server clock, B-3 copy, research recheck, focus-test hardening |
| `c1849d9` | Deterministic hardening of `verification/account-dialog-focus.mjs` step 6 (test-only) |

The tree after the #184 merge matched the Mission 17 candidate exactly; after the #186 merge it was `cb420a8b77dcb28119e2738bee6a9febc7b9d11e`. Merging `origin/main` produced textual conflicts only in `engine/auth.js` and `engine/http.js`; both were inspected manually and resolved in favour of the candidate, which already carries the PR #183 email-verification gate and the PR #184 engine changes. The resulting tree remained `cb420a8b...`, so the deployed #183 security protection is retained without weakening.

Ancestry was verified in Git on the final candidate:

- `c0b52e9` (main after #183) is an ancestor.
- `60dfb04` (#182) is an ancestor.
- `355a803` (#184) is an ancestor.
- `69a2bac` (#186) is an ancestor.
- `63508fc` (#185) is an ancestor through #186.

## Included pull requests and status

| PR | SHA | Handling | Status after Mission 18 |
|---|---|---|---|
| #182 | `60dfb04` | Integration base | Included; PR left open, not closed |
| #183 | `12cb3a1` (merged as `c0b52e9`) | Security hotfix retained via `main` merge | Already merged in `main`; protection retained |
| #184 | `355a803` | Merged into candidate | Included; PR left open, not closed |
| #185 | `63508fc` | Not merged separately; already inside #186 | **Superseded by #186**; standalone NO-GO from Mission 17; left open |
| #186 | `69a2bac` | Merged with complete history | Included; PR left open, not closed |
| New draft release PR | Branch head | Target `main`, **draft** | **Not created — blocked** by GitHub connector `403 Resource not accessible by personal access token`; branch pushed and ready for draft PR creation |

Superseded PR #185 must not be merged separately. Existing pull requests were not closed in Mission 18 so their review threads remain available.

## Candidate contents

- **B-1 closed:** explicit server UTC `evaluationNow` from `/api/evaluate`; injectable `evaluationClock` is server-side only; request clock ignored; deterministic API regression tests added.
- **B-2 closed:** owner accepted the Mission 16 composition as the visual baseline (D-14); visual changes preserved, no redesign.
- **B-3 closed:** exact owner-provided Dari and Pashto `workbench.noDocsNote` strings; AI-assisted draft, native review still pending.
- **Small accessibility hardening:** `verification/account-dialog-focus.mjs` now waits for the queued dialog-close state and the route-focus state; 10/10 consecutive passing runs on the final code.
- **Research freshness:** five due rows genuinely re-read from official pages on 2026-12-20; ledger and evidence updated; 13 rows, 0 overdue.
- **Security retained:** unverified password accounts get `403 email_not_verified`; verified accounts without the pilot claim get `403 account_not_enrolled`; anonymous and phone auth are denied; Google and authorized verified password sign-in remain supported.
- **Not changed:** production settings, Firebase configuration, hosting configuration, deployments, paid infrastructure, V4 publication, Phase C policy gates (remain disabled), RULE-02–RULE-13 decisions.

## Protected hosted preview

**Status: BLOCKED — no compatible protected candidate preview was produced.** The precise blocker is:

1. `https://bursyar.vercel.app/` returns `302` to Vercel Authentication, so the production frontend is protected and was not bypassed.
2. `vercel.json` rewrites `/api/*` and `/health` for the production host to `https://bursyar-api.onrender.com`, and for **all preview hosts** to `https://bursyar-release-review.onrender.com`. The production backend is at `c0b52e9` (before candidate capabilities); production deployment is not authorized.
3. The only isolated review backend, `https://bursyar-release-review.onrender.com/health`, reports build commit `ba8cd17f8fe1f8684f1b2ab1559abfba2fc9a760` and lacks the candidate `/api/me` capabilities (`savedScholarships`, `qualification`). A Vercel branch preview would therefore silently route to an incompatible backend. It was deliberately not presented as a candidate preview.
4. No Render connector or deployment credentials are available in this workspace, and the Vercel connector requires the user to sign in again. A branch preview also requires the compatible review backend, an allowed `BURSYAR_ORIGIN`, a Firebase authorized domain for the preview host and Vercel protection access.
5. No paid infrastructure was purchased and no protection was bypassed. The backend-first procedure and preview prerequisites are in [FINAL-RELEASE-RUNBOOK.md](FINAL-RELEASE-RUNBOOK.md).

Branch `work/mission18-release-ready-2026-12-20` is pushed to `origin` at `633d6396d1a46e1d38283f9afb3d8d59ac55d8d4`; the connected GitHub connector refused draft PR creation with `403 Resource not accessible by personal access token` (`POST /repos/AfghanistanianHub/BursYar/pulls`). Create the draft PR from the compare page: https://github.com/AfghanistanianHub/BursYar/compare/main...work/mission18-release-ready-2026-12-20?expand=1 — keep it draft. No PR was created, so no merge and no main push occurred. Production deploys come from Vercel's production branch (`main`) on merge/push, and Render `bursyar-api` has `autoDeploy: false`, so an unmerged draft PR cannot trigger production deployment.

## Outstanding manual acceptance gates

- **Native language review:** named native Dari and Pashto speakers review the Mission 16 copy (D-15), including the corrected `workbench.noDocsNote` strings and the N-6/N-7 terminology notes.
- **Screen-reader session:** real screen-reader testing was unavailable; the Mission 17 manual procedure remains pending, including the ps/fa contrast spot-check (N-5).
- **Protected hosted preview:** accessible only after the review backend is redeployed from the candidate and access/origin/domain prerequisites are met; then verify `/health` SHA, frontend build SHA, authentication, profile persistence, document review, saved scholarships, plan tasks, EN/FA/PS switching, responsive layouts and API compatibility with synthetic identities only.
- **Draft PR creation and CI:** the connector token cannot create pull requests (403); once the owner opens the draft PR from the pushed branch, confirm GitHub CI on the final integrated head (not yet observed).
- **Production release gates (not executed):** backend-first deploy, `/health` SHA, hosted security smoke, research check on release day, then automatic Vercel deployment on `main` merge. See [FINAL-RELEASE-RUNBOOK.md](FINAL-RELEASE-RUNBOOK.md).
- **Follow-ups, not part of this release:** N-1/D-16 provider allowlist, N-2/RULE-09 day aggregation, N-3 shared foreground/background transition hardening, N-8 one-hour token `email_verified` staleness.

## Evidence index

- [OWNER-APPROVALS.md](OWNER-APPROVALS.md)
- [BLOCKER-CLOSURE.md](BLOCKER-CLOSURE.md)
- [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md)
- [FINAL-RELEASE-RUNBOOK.md](FINAL-RELEASE-RUNBOOK.md)
- [Research recheck 2026-12-20](../RESEARCH-RECHECK-2026-12-20.md)
