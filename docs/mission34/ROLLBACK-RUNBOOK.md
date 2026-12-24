# Rollback runbook

Nothing here has been done on a hosted service. Every step on `bursyar-api` needs the owner.

## 1. Emergency: return to the closed pilot (no code change)

1. Render → `bursyar-api` → Environment: **delete** `BURSYAR_ENROLLMENT_MODE` (or set `closed_pilot`).
2. Save and deploy the **same commit**. Autodeploy is off, so check that the deploy really ran.
3. Open `/health`. `capabilities.enrollment` must show `mode: closed_pilot` with reason `default` or `configured`.
4. Check with a verified account without pilot access: `/api/profile` answers 403.

The running server keeps its old mode until it restarts. If minutes matter, suspend the service first; that stops everyone.

After this, pilot members keep working. Beta students see that private tools are closed, and their data is kept. **They cannot export or delete it in the app.** Before doing this for longer than an emergency, decide how those requests are handled.

Tested locally: the switch, the refusal, the message in three languages, and that records are still there after reopening.

## 2. Roll back the release

Reference: draft PR #194, `2155bf5d822421fb51ae90271925c981f10d651c`. Production today: `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`.

1. Take a backup.
2. Do section 1 first. Older code does not know `BURSYAR_ENROLLMENT_MODE` and always runs the closed pilot.
3. Render: deploy the previous commit. Vercel: promote the previous production deployment. Do both, so page and server match.
4. Check `/health` for the commit, then sign in with a pilot account and open documents and plans.

Never go back further than `c0b52e9`: older versions lack the email-verification fix (PR #183).

There is no database change to undo. `2155bf5` reads and writes the same SQLite file (rehearsed). Settings that start with `BURSYAR_LIMIT_` are ignored by older code. Going back to `c0b52e9` with current data was not rehearsed.

## 3. Restore data

Only for lost or damaged data: [STORAGE-BACKUP-RESTORE.md](STORAGE-BACKUP-RESTORE.md). Always into a new file or project, always with the list of later deletions.

## 4. Deployment order for an approved launch

1. Every item in [PUBLIC-BETA-RELEASE-BLOCKERS.md](PUBLIC-BETA-RELEASE-BLOCKERS.md) is closed and the owner approves in writing.
2. Backup, and a restore test.
3. Deploy the server **without** the enrollment settings. Check `/health`: closed pilot.
4. Merge the approved pull request into `main`. **The merge itself publishes the website**: Vercel deploys `main` to `bursyar.vercel.app`, and the Render static site `bursyar-web-preview` follows `main` too. Check with a pilot account.
5. Set the two enrollment settings and deploy the same commit. `/health` must show `public_beta`, `configured`.
6. Check with one new verified account, one unverified account, and two accounts that must not see each other's records.
7. Watch closely for the first 24 hours. If in doubt, section 1.
