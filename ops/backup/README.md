# Off-provider backup and alerts

**Status, 2026-12-24: built and rehearsed on made-up accounts only. Nothing is deployed, and no student data has been copied.** Copying real records needs the owner's separate approval.

| Part | Runs on | Does |
| --- | --- | --- |
| `backup.mjs` | Render cron job, hourly | Sends the deletion list every hour and a full dump once a day, encrypted first |
| `worker.js` | Cloudflare Worker | Adds files to a private bucket in the EU. Checks every 5 minutes and emails the owner |
| `restore.mjs` | The restore operator's computer | Fills a new database and deletes again the accounts on the deletion list |

What protects the files:

- Only the private key opens them. It is never on Render or Cloudflare. **If it is lost, no copy can be opened.**
- The Worker refuses anything unencrypted. It has no way to read, replace or delete a file for a caller.
- The database user can read the BursYar tables and change nothing. If it cannot see the rows, the job fails instead of saving an empty copy.
- The file name and its public details hold only a time, a checksum and the number of accounts.

Someone who steals the upload key cannot read backups, but could add a false one. Compare the time and the number of accounts before restoring.

## Checks

```bash
node --test ops/backup/worker.test.js
npm install --no-save miniflare@5 && node ops/backup/rehearsal.mjs
```

The rehearsal needs `age` and the PostgreSQL server programs.

## Set up

Steps marked **owner** cannot be delegated. Test on a made-up database first; use the production address only after approval.

1. **Owner:** turn on two-step sign-in for Cloudflare.
2. **Owner:** in Cloudflare, open Storage and databases, R2, and switch it on. It asks for a payment method. Expected cost: zero.
3. **Owner:** on your own computer run `age-keygen -o bursyar-backup-key.txt`. Keep the file offline in two places. Share only the line that starts with `age1`.
4. Create the bucket `bursyar-backups` with the jurisdiction **EU**. This cannot be changed later. Leave public access off.
5. Bucket rules: lock `dumps/` and `ledgers/` for 14 days; delete `dumps/` after 35 days and `ledgers/` after 60. Do not lock `state/`.
6. In Email Service, onboard `borsiyeh.com` for sending. This adds mail records to its DNS, which **needs approval**. Then add and confirm the owner's address as a destination.
7. From this folder run `npx wrangler deploy`. In the dashboard set `ALERT_FROM`, `ALERT_TO`, and the secret `UPLOAD_TOKEN` (`openssl rand -hex 32`). Add `HEALTH_URL` once the server no longer sleeps.
8. In the database run `role.sql` with a new random password.
9. On Render create a cron job from the `Dockerfile` here, schedule `7 * * * *`, with:

| Setting | Value |
| --- | --- |
| `BACKUP_DATABASE_URL` | Session pooler address with the user `bursyar_backup.PROJECT`. The direct address may need IPv6 |
| `BACKUP_AGE_RECIPIENT` | The public key, `age1...` |
| `BACKUP_WORKER_URL` | The Worker's https address |
| `BACKUP_UPLOAD_TOKEN` | Same as `UPLOAD_TOKEN` |

10. Prove the alarm: pause the cron job for 4 hours and confirm that the email arrives.

## When an alert arrives

| Email says | Do |
| --- | --- |
| Daily backup or Hourly deletion list | Open the cron job's log on Render. It names the failing step. Fix it and run the job once by hand |
| "it holds N accounts, the earlier one held M" | Stop. The job may point at the wrong database, or records are missing. If the drop is expected, delete `state/monitor.json` from the bucket |
| Website server | Open `/health`, then the service on Render |
| Nothing, and no weekly email either | The alarm is broken. Check the Worker and its email settings |

## Restore

Someone other than the author should follow this once before launch, with made-up data.

1. Name one operator. Suspend `bursyar-api`.
2. If the old database still answers, save its newest deletion list with the query at the top of `database/replay-erasures-after-restore.sql`.
3. From the bucket, download the newest file in `dumps/` and the newest file in `ledgers/`. Each list is complete; adding a few earlier ones is a harmless extra check.
4. Create a **new** project. Never restore over the damaged one.
5. Run:

```bash
export RESTORE_DATABASE_URL='postgresql://...'
node ops/backup/restore.mjs --identity bursyar-backup-key.txt --dump DUMP.age --ledger LEDGER.age --live-ledger erasures.json
```

6. The command stops if a file is damaged, rows are missing, the target is not new, or public roles can reach the records.
7. Point the server at the new project. Check `/health`, sign in with two test accounts, save, and confirm that neither sees the other's records.
8. Reopen, write down the times, and tell affected students. Keep the old project until the owner agrees to remove it.
9. Create the backup user in the new project and update the cron job, or backups stop.

Without a deletion list, deleted accounts can come back. The command then needs `--accept-missing-ledger`, and the owner must agree in writing.

## Not yet proven

- The job image has not been built, and the rehearsal used PostgreSQL 16. The hosted server runs 17.
- No real Supabase, R2 bucket or email delivery has been used.
- Signing in and opening records after a restore was tested at the database, not through the website.
