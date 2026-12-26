# Mission 18 — Final Release Runbook

- **Repository:** `AfghanistanianHub/BursYar`
- **Candidate code commit:** `c1849d912493fae04d23f910e343583603c7287b` (integration branch `work/mission18-release-ready-2026-12-20`, documentation commit follows)
- **Safe production rollback target:** `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (`main` after PR #183, retains the email-verification gate)
- **Forbidden rollback target:** `07a3c591580e69cac169c70b00d7d9137c269fd8` (`07a3c59`) removed the email-verification check. **Never deploy or roll back to it.**
- **Status:** procedure prepared, **not executed**. No merge to `main`, no production deployment and no hosting/Firebase setting change occurred in Mission 18.

## 1. Release topology and the automatic-Vercel risk

- **Backend:** Render web service `bursyar-api` (`plan: free`, `autoDeploy: false`, `healthCheckPath: /health`). It is deployed explicitly from the Render dashboard. Production `BURSYAR_ORIGIN` is `https://bursyar.vercel.app`.
- **Frontend:** Vercel project for `bursyar.vercel.app`, which **auto-deploys on a push/merge to `main`**. The frontend and `vercel.json` rewrites ship together in the Vercel deployment.
- **API routing (`vercel.json`):** production host `bursyar.vercel.app` rewrites `/api/*` and `/health` to `https://bursyar-api.onrender.com`; every other (preview) host rewrites to `https://bursyar-release-review.onrender.com`.
- **Critical consequence:** merging the release PR into `main` immediately triggers a Vercel production deployment. The candidate frontend expects candidate backend capabilities (`savedScholarships`, `qualification` on `/api/me`). Therefore the Render backend **must** already be running the candidate commit before `main` is merged. Do not rely on deploying the frontend after the merge.

## 2. Preconditions before any production step

All must be true and recorded before the owner merges:

1. Draft release PR head is the verified candidate code plus documentation; GitHub CI is green on that exact head (verify, emulator, browser and audit jobs relevant to this repository).
2. `npm test`, `npm run build`, `npm run check:research`, `npm run test:evaluation`, `npm run test:evaluation:kit` and the Mission 17 regression scripts are green on the exact candidate commit. See [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md).
3. Owner manual acceptance gates are resolved or explicitly deferred by the owner: native Dari/Pashto review (D-15), screen-reader session, and protected preview smoke where access is available. These are not silently marked passed.
4. Research freshness is valid on release day: run `npm run check:research`; all rows inside their review window (13 rows, 0 overdue on 2026-12-20 after the five-row recheck). If the release slips past the next review window, genuinely re-read due official sources before release.
5. Render and Vercel dashboard access is available to an authorized owner/operator. No paid plan is needed; do not purchase services.
6. Confirm the intended release commit SHA and the previous accepted production backend/frontend deployment IDs are recorded. The known security-gated production baseline is `c0b52e9` on both sides (Vercel's current production deployment for `main` `c0b52e9` is the frontend rollback anchor; record its deployment ID before promotion).
7. No Firebase provider or hosting setting change is part of this release; do not change them.

## 3. Backend-first deployment (Render, explicit)

1. In the Render dashboard, open service `bursyar-api` → **Deploy** an explicit commit. Use the exact merged release commit SHA (the candidate commit that will be on `main`; if the merge creates a new merge commit, its tree must equal the candidate tree and the backend must be deployed from that exact SHA being released).
2. Do not enable auto-deploy. Do not change the free plan or environment secrets.
3. Wait for the deploy and health check. Then verify:
   - `GET https://bursyar-api.onrender.com/health` returns `200` with `ok: true`.
   - `capabilities.build.commit` equals the deployed release SHA.
   - `/api/me` capabilities include `savedScholarships` and `qualification` (candidate backend ready for candidate frontend). Confirm the exact response from the candidate backend before merging.
4. Run the hosted backend security smoke with synthetic test identities only (never real student data):
   - unverified email/password account → `403 email_not_verified`;
   - verified email/password account without the pilot claim → `403 account_not_enrolled`;
   - anonymous and phone authentication → denied (`401`);
   - authorized Google account → signs in;
   - authorized verified password account → signs in.
   - Confirm account isolation, profile/document persistence, saved scholarships and plan endpoints respond as expected.
5. If the backend deploy fails, the `/health` SHA is wrong, capabilities are missing, or any security gate fails: **stop. Do not merge to `main`.** The current production backend remains at the last accepted deployment; do not point the production frontend at an incompatible backend.

## 4. Frontend promotion (automatic on `main` merge)

1. Only after step 3 passes, the owner merges the draft release PR to `main` (squash/merge as the owner chooses; keep the released tree identical to the verified candidate tree).
2. Vercel auto-deploys the new `main` commit to production. In the Vercel dashboard, confirm the production deployment's Git commit SHA equals the released main SHA and record the deployment ID.
3. Do not promote the deployment manually before the backend step; if auto-deploy is delayed or fails, manually redeploy the **same main commit** in the Vercel dashboard rather than promoting a branch preview.
4. Verify with an authenticated owner session (do not bypass Vercel Authentication):
   - `https://bursyar.vercel.app/` serves the candidate build under the existing protection setting;
   - `/health` through the production host reports the candidate backend SHA;
   - authentication gates behave as in step 3;
   - profile persistence, document review/recovery, saved scholarships, plan task persistence, and EN/FA/PS language switching work;
   - responsive layouts at 320, 390, 768, 1024, 1440 and 1920 px; RTL/LTR and accessibility spot checks.
5. Use only synthetic test identities. Do not weaken Vercel Authentication, CSP or security headers to make a smoke pass. Never record a bypass-token run as student-facing acceptance.
6. Record the deployed backend SHA, frontend commit SHA/ID, timestamp, operator and smoke observations in the release record. Any failed gate triggers rollback (section 6).

## 5. Protected hosted preview (when access becomes available)

The preview is currently blocked (see [RELEASE-CANDIDATE.md](RELEASE-CANDIDATE.md)). To prepare it later using existing authorized infrastructure only:

1. Deploy the candidate commit to the isolated review backend (`bursyar-release-review.onrender.com`) — currently `ba8cd17...`, which lacks `savedScholarships`/`qualification` and is **not** a candidate preview. Record `/health` commit after redeploy.
2. Confirm the review backend's `BURSYAR_ORIGIN` allows the preview hostname being tested; do not weaken it to a wildcard.
3. Ensure the preview hostname is authorized for Google sign-in in Firebase if Google auth is part of the preview test; do not change production settings for this.
4. Create a Vercel preview deployment from the candidate branch; `vercel.json` routes preview `/api` and `/health` to the review backend. Confirm the backend `/health` SHA matches the candidate and the Vercel build SHA matches the candidate branch commit.
5. Do not bypass Vercel deployment protection; use authorized access. Do not deploy the preview to production or promote it.
6. Verify authentication, profile persistence, document review, saved scholarships, plan tasks, EN/FA/PS switching and responsive layouts with synthetic identities only.
7. If credentials, permissions or a compatible isolated backend remain unavailable, report the blocker again; do not purchase paid infrastructure.

## 6. Rollback

Rollback is a promotion of the previous known-good, security-gated state. Storage changes are additive; no data migration must be reversed.

**Safe targets:**

- Backend and frontend baseline: `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` (production `main` after PR #183; has the email-verification gate).
- Use the previous accepted production deployment SHA/ID recorded before release if it is `c0b52e9` or a later commit that retains the email gate.
- **Never roll back to `07a3c59` (`07a3c591580e69cac169c70b00d7d9137c269fd8`)** or any commit without the PR #183 email-verification check.

**Frontend rollback (Vercel):**

1. Vercel dashboard → project → Deployments → promote the recorded previous production deployment for `c0b52e9` (or the last accepted security-gated deployment). Promoting restores its `vercel.json` rewrites too.
2. Do not unpublish the hostname, disable Vercel Authentication, or weaken headers.

**Backend rollback (Render):**

1. Render dashboard → service `bursyar-api` → deploy the rollback target SHA `c0b52e9` (or record the exact previously accepted security-gated SHA). Keep `autoDeploy: false`.
2. Wait for `/health` and confirm `capabilities.build.commit` equals the rollback target.

**Order:** For an application-level regression, roll back the frontend first (the older frontend does not call new capabilities), then roll back the backend. If the new backend itself is failing, roll back the backend first; the older frontend tolerates the prior backend. Never leave the candidate frontend against the `c0b52e9` backend.

**After either rollback:**

1. Read `GET https://bursyar-api.onrender.com/health` and confirm the backend SHA is the security-gated target.
2. Re-check the hosted frontend under authorized access where possible; if protection blocks it, record that as observed, not as a pass.
3. Re-verify the security gates with synthetic identities: unverified password → `403 email_not_verified`; verified without claim → `403 account_not_enrolled`; anonymous and phone → denied; authorized Google/verified password → allowed.
4. Record what was observed, when, and by whom. A healthy `/health` or successful deploy is not acceptance.

## 7. Post-release guardrails

- Do not publish Eligibility Intelligence V4 or enable any Phase C transition; production gated types remain disabled pending the unapproved RULE decisions.
- Do not change Firebase or hosting settings as part of this release.
- Track N-1 / D-16 (provider allowlist) separately; it is not part of this release.
- Keep research rows inside their review windows via `npm run check:research`.
- Keep the rollback anchors (`c0b52e9` deployments and SHAs) recorded in the release record.
