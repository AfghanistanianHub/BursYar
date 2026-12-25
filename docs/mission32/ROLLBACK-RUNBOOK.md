# Mission 32 — Rollback Runbook

Date: 2026-12-23 (UTC)
Repository: `AfghanistanianHub/BursYar`
Candidate branch: `work/mission32-final-release-candidate`
Integration base: `work/mission31-localization-integration` `9e85380f027d2b862bfc622f6564771c23a45700`
Implementation commits: `6148818cc448a50ef5e72517227d6cb0952d57bd` (registry, generator, tests), `d0fcdb631be8dd233d48211b73e617a9e8aadb73` (erasure confirmation heading focus target)
Draft PR: see the pull-request page and the final handoff message (draft, unmerged, no public release authorized).

Mission 32 is a documentation, test and translation-registry change plus a two-line accessibility fix in `src/student-dashboard.js` (`heading.tabIndex = -1` on the erasure confirmation heading) on a client-only branch. It does not change the server protocol, database schema, Firebase settings, Render services, Vercel settings, production data or `main`. No data repair is implied by a rollback.

## 1. What was changed

| Area | Change | Rollback impact |
| --- | --- | --- |
| `docs/TRANSLATION-REVIEW.json` | One new pending row, `src/home-copy.js::instrument.paperAria`; total 317 pending rows, 0 approved | Data-only registry queue; the app reads no copy from this file. Reverting removes the review row, not UI behavior. |
| `docs/mission31/*` generated artifacts | Regenerated worksheets, manifest and `SHA256SUMS` for 317 rows; generator updated to verify `addedInMission32` rows and `registeredAs` findings; `review-notes.json` records the closure | Documentation only. |
| `tests/mission32-release-candidate.test.js` | New registry/worksheet gates | Test-only. |
| `src/student-dashboard.js` | 2 lines: `heading.tabIndex = -1` (plus comment) so the erasure confirmation heading can receive programmatic focus; it stays out of the Tab order. Found when `test:mission31-browser` failed in EN/FA/PS. | Reverting removes the programmatic focus target; visual rendering is unchanged and Tab order is unchanged, but the 320 px erasure focus-order check fails again. |
| `docs/mission32/*` | This runbook set and evidence | Documentation only. |

No file under `engine/`, `database/`, `firebase*`, `render.yaml`, `vercel.json`, `public/` or `.github/workflows/` changed in Mission 32, and the only `src/` change is the two-line `tabIndex` fix in `src/student-dashboard.js`. Earlier mission commits remain unchanged.

## 2. Before merge (current state)

1. Keep the draft PR unmerged. Close it, or leave it open as a draft, if the candidate is abandoned.
2. Delete or leave the branch `work/mission32-final-release-candidate` untouched. The candidate preview is a Vercel preview deployment; it can be disabled or deleted in the Vercel project `bursyar` without changing production, the production alias or deployment protection.
3. No backend, database, Firebase or Render action is needed: Mission 32 made none.
4. Do not weaken Vercel Authentication or generate a protection bypass while rolling back or while investigating the preview.

## 3. After a future merge or integration (only after explicit owner approval)

The candidate is not merged in Mission 32. If a later owner-approved integration lands it on another branch:

1. Revert the Mission 32 commits in reverse order, or revert the merge commit with `git revert -m 1 <merge-commit>`. The Mission 32 implementation commits are the registry/test commit `6148818cc448a50ef5e72517227d6cb0952d57bd`, the focus fix `d0fcdb631be8dd233d48211b73e617a9e8aadb73`, and the documentation/evidence commits under `docs/mission32/`.
2. Reverting `6148818` restores the 316-row registry and the Mission 31 generated artifacts; `homeCopy.instrument.paperAria` returns to the unregistered-finding list without any rendered change. Reverting `d0fcdb6` removes the heading's programmatic focus target; rendering is unchanged, but the Mission 31 320 px erasure focus-order check fails again. Do not revert `d0fcdb6` unless you also accept that accessibility regression.
3. Run the rollback verification on the reverted tree:

```bash
npm ci --no-audit --no-fund
npm test
npm run test:evaluation
npm run test:evaluation:kit
npm run check:research
npm run build
npm run localization:audit
```

`npm run localization:audit` should regenerate the 316-row Mission 31 state with exit 0. Do not hand-edit generated worksheets.

4. Restore any later documentation-only CI bookkeeping in the target branch's PR description; no code or data rollback is needed beyond the reverts.

## 4. Protected preview rollback (frontend only)

- Vercel project: `bursyar` (`prj_doNm7kwcWaHXg66t1bJOfEo3XRTQ`), team `team_Y05xe0lqP2ATXkB4JLUNycKQ`.
- Production host: `https://bursyar.vercel.app` (untouched; never used for this candidate).
- The candidate branch preview is a preview deployment only. It is protected by the project's existing Vercel Authentication and routes `/api/*` and `/health` to the review backend by `vercel.json`.
- To roll back the preview UI, disable or delete the candidate preview deployment, or promote the previously accepted preview deployment for the review flow. Do not change production aliases, DNS, protection settings or Firebase configuration.
- The candidate preview for Mission 28 is `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` (branch alias of deployment `dpl_CfUUTgrp8qmYdUH53PndV1bBU9AE`, path `CfUUTgrp8qmYdUH53PndV1bBU9AE`, built from `757c935`; see `PROTECTED-PREVIEW-RUNBOOK.md`, `RELEASE-CANDIDATE.md` and `evidence/raw/preview-deployment.md`). A docs-only delivery commit rebuilds the same branch alias with unchanged source. The last known Mission 24 preview deployment (prior accepted review UI) was `dpl_4fnntPsW4pNG4YXgQu5jScniK3bi` at `https://bursyar-9xwy3sjtq-afghan-hub-s-projects.vercel.app`, branch alias `https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app`; use only after confirming its protection and review-backend compatibility in the dashboard.

## 5. Review backend rollback (only if the owner changes it for the candidate)

The candidate backend tree equals commit `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` (`git diff 72d32c6..HEAD -- engine/` is empty). Mission 32 did not deploy or reconfigure the review backend. Mission 26 last recorded the review service `bursyar-release-review` at deployment `dep-dcldfel9fdbs73f0csig` (commit `72d32c6…`) with persistent review storage. Confirm the live values in the Render dashboard before changing anything.

If the owner updates the review service for Mission 28 (for example `BURSYAR_ORIGIN` to the candidate preview origin, or branch-scoped storage configuration), rollback is:

1. In Render, restore the previous `BURSYAR_ORIGIN` value (the exact previous allowed origin, for example the Mission 24 preview alias recorded in Mission 26) and keep `BURSYAR_STORAGE_SCOPE=review`; never set `BURSYAR_STORAGE_SCOPE=production` and never set `BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE` on the hosted review service.
2. Roll back `bursyar-release-review` to the last accepted deployment (`dep-dcldfel9fdbs73f0csig`, commit `72d32c6…`) if a new deployment was made. Do **not** roll back to `dep-dckq6qe1egvs73aj74cg` / `fbf4ab6…` (Mission 22): that build lacks the Mission 24/25 document limits, review-scope storage and provenance changes and uses ephemeral `/tmp` storage.
3. Re-read `GET https://bursyar-release-review.onrender.com/health` and confirm `ok: true`, `documentStorage.available: true`, `planStorage.available: true`, `localAssessment.available: true`, Meta disabled (`provider_config_missing`), `deterministicOnly: true`, and the restored commit/`persistence`/`scope` fields.
4. Confirm no-token `GET /api/me` and `PUT /api/profile` return `401`, and an unauthorized origin returns `403`. These are read-only configuration checks, not hosted acceptance.

If an isolated review Supabase schema was applied later by the owner (not done in Mission 32), back up synthetic review rows first, then on the **isolated review project only**:

```sql
BEGIN;
DROP FUNCTION IF EXISTS public.bursyar_review_document_read(text);
DROP FUNCTION IF EXISTS public.bursyar_review_document_compare(text,bigint,jsonb);
DROP SCHEMA IF EXISTS bursyar_review_documents CASCADE;
COMMIT;
```

This never touches production `bursyar_documents` or its RPCs. If a persistent SQLite review file is used instead, stop the review service, restore the previous SQLite file from backup or remove only synthetic review rows created during testing, then restart the previous deployment. Production student data is not part of review.

## 6. Firebase and Vercel branch configuration rollback

Mission 32 changed no Firebase or Vercel configuration. If the owner adds the candidate preview hostname for Mission 28:

- Remove the candidate hostname from Vercel Preview `VITE_AUTH_AUTHORIZED_HOSTS` (branch-scoped value) and from Firebase Authentication → Authorized domains if it was added solely for this candidate.
- Keep all pre-existing production/authorized domains, email/password verification, Google gating and pilot-enrollment rules unchanged.
- Never remove or disable mandatory email verification, never grant pilot enrollment to unverified accounts, and never reactivate temporary synthetic accounts or permissions.

## 7. Data and saved-scholarship integrity

- Mission 32 changes no localStorage key, saved-sync metadata, erasure watermark or sync algorithm. Mission 27's server-watermark reconciliation remains the behavior; see `docs/mission27/DATA-INTEGRITY-REPORT.md`.
- Rolling back only Mission 32 leaves every saved list, erase acknowledgement and keep/discard marker intact.
- Rolling back further to a pre-Mission-27 build would restore known data-loss defects (M26-D01/D02); do not present such a build as a rollback that satisfies the current candidate requirements.
- The safe production anchor remains `main` at `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (after PR #183 email-verification security hotfix). **Never roll back production to `07a3c59`**, which removed email verification.

## 8. Emergency stop

- Remove or disable the candidate preview deployment or close the draft PR.
- Do not merge to `main`; do not publish the public site; do not deploy `bursyar-api`; do not change production Firebase settings or production databases.
- If a temporary review configuration was changed, restore the values in section 5 and record the deployment ID, commit and health response in the Mission 28/hosted-acceptance log.
