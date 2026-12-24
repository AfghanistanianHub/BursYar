# Backup and disaster recovery

## Finding

**Production student records are not backed up.** This is a confirmed release blocker (B34-01).

| Check | Observation, 2026-12-24 |
| --- | --- |
| Provider backup | The Supabase organization is on the Free plan. Daily backups start with Pro ([docs](https://supabase.com/docs/guides/platform/backups)) |
| Scheduled job | None. The only scheduled GitHub workflow is `research-freshness.yml` |
| Backup command in the repository | `scripts/storage-backup.mjs` handles **SQLite only**, unencrypted. Production uses Supabase |
| Evidence of a manual production dump | None found |
| Production volume | 1 record owner, 14 MB database (counts only; no record was opened) |
| Review service | SQLite on a Render disk. Mission 34 reports daily disk snapshots kept 7 days; Render advises against restoring a database from them |
| Restore ever tested on Supabase | No. Mission 34 rehearsed only on local PostgreSQL 16 and SQLite, with synthetic data |

The current volume makes this the cheapest moment to fix it.

## Three design gaps

1. **The deletion list is stored only in the live database.** Each deleted account keeps an `erasedAt` mark in its own row. After a restore, `database/replay-erasures-after-restore.sql` deletes those accounts again, but it needs that list from "the newest database that can still be read". If the project is lost, so is the list.
2. **Shared project.** A Supabase restore covers the whole project, so restoring BursYar would also roll back the other product's tables.
3. **Sign-in accounts are separate.** Records are keyed to a hash of the Firebase user ID. If a Firebase account were lost and created again, its records could not be matched. Firebase accounts need their own export plan.

## Proposed targets (owner approves)

| | Target |
| --- | --- |
| Data loss, normal failure (RPO) | At most 24 hours |
| Deletion list | At most 1 hour old |
| Time to restore (RTO) | 4 hours, once a named operator starts |
| Retention | Provider copy 7 days, off-provider copy 35 days |
| Restore test | Before launch, then every quarter and after any schema change |

A 24-hour loss means a student could lose a day of edits. If that is not acceptable, run the off-provider dump every 6 hours; the extra cost is cents. Point-in-time recovery ($100 a month) is not needed yet.

## Proposed design

**Layer 1. Supabase Pro**, in a project that holds only BursYar production. Daily backup, 7 days.

**Layer 2. Encrypted copy outside Supabase**, in Cloudflare R2. *Needs the owner's explicit approval, because it copies student data to another provider and out of Canada.*

R2 can guarantee storage in the EU or the US ([list](https://developers.cloudflare.com/r2/reference/data-location/#available-jurisdictions)). **It has no Canadian option**, and a "location hint" is only best effort. The database itself is in Canada. I recommend the EU setting, fixed when the bucket is created, so that the Privacy Policy can name one place. Cloudflare would hold only files it cannot read. If the records must stay in Canada, use AWS S3 in Canada (Central) for this layer instead.

1. A daily job runs `pg_dump` for the `bursyar_documents` and `bursyar_quota` schemas only.
2. It encrypts the file **before** upload with a public key. The private key stays with the owner, offline, in two places. R2 also encrypts at rest, with keys that Cloudflare manages, so step 2 is the protection that counts. **If the private key is lost, no copy can be opened.**
3. It sends the dump and a manifest (checksum, row counts, schema version, source commit) to a small Worker that can only add new files. The job runs on Render, because a Worker cannot run `pg_dump`.
4. A scheduled Worker emails the owner if no new valid copy arrives in 26 hours, or if `/health` fails. A silent failure is the main risk of this design, so the same Worker also sends a short "still running" email every week. **If that email stops, the alarm itself is broken.**

**Layer 3. Deletion list**, separate from the dumps. The same scheduled job runs hourly for this and writes only the owner hash and deletion time. It holds no profile or document data, but a hash is still personal information and must be protected and named in the Privacy Policy.

Do not use GitHub Actions artifacts for any of this: the repository is public.

### Access

| Role | May | May not |
| --- | --- | --- |
| Dump job, database | Read the two schemas | Write, or read other schemas |
| Dump job, Cloudflare | Send new files to the upload Worker | Hold an R2 key. Cloudflare has no write-only R2 key, so a direct key could also read and delete |
| Upload Worker | Add a file under a new name | Overwrite, delete, or return file contents |
| Restore operator | Read and decrypt, with two-step sign-in, for a named event | Change retention |
| API server | Nothing in the backup account | Everything there |

Keep the bucket private, with no public address. Turn on two-step sign-in for the Cloudflare account **before** the first copy is stored, because the same account also controls the domains. Keep the job in its own service so the API never holds backup credentials.

### Retention and deletion

- Lifecycle rules delete each dump after 35 days, and each deletion-list file after 60.
- A deleted student's data therefore remains in encrypted backups for up to 35 days. The Privacy Policy must say so.
- Do not edit single records inside backups. Re-apply deletions at every restore.
- Keep the deletion list at least as long as the oldest backup, plus a margin: 60 days.
- A [bucket lock](https://developers.cloudflare.com/r2/buckets/bucket-locks/) of 14 days stops a leaked key or a faulty job from overwriting or deleting recent copies. It wins over the lifecycle rule. An account administrator can still remove the lock, so it does not protect against a stolen Cloudflare login.

### Restore procedure

1. Name one operator. Stop writes: suspend `bursyar-api`.
2. Get the newest deletion list from the live database **and** from Layer 3, and merge them.
3. Restore into a **new** project. Never over the damaged one.
4. Compare checksum and row counts with the manifest.
5. Run `replay-erasures-after-restore.sql` with the merged list. **No list, no reopening**, unless the owner accepts in writing that deleted accounts may return.
6. Check permissions: only the server role may run the BursYar functions.
7. Point the server at the new project. Check `/health`, then test sign-in, read, save and isolation with two synthetic accounts.
8. Reopen, record the times, and tell affected students. Keep the old project until the owner agrees to remove it.

### Restore test that counts as evidence

With **synthetic** accounts only, in a temporary project:

- [ ] Create accounts A, B and C. Take the backup.
- [ ] Delete B. Change A. Confirm the hourly list contains B.
- [ ] Treat the source as lost: use only the off-provider dump and list.
- [ ] After the restore, A is at its backup state, C is identical, and **B is still deleted**.
- [ ] A signed-out call gets 401, and A cannot read C.
- [ ] Time from start to a working `/health` is under 4 hours.
- [ ] A person other than the author followed the written steps.
- [ ] A deliberately broken dump raises the alarm.

Record date, operator, commit, checksums and times.

## Cost

Layer 1: $25 a month. Layers 2 and 3 with alerts, on Cloudflare: about $1 a month. Details: [INFRASTRUCTURE-COST-COMPARISON.md](INFRASTRUCTURE-COST-COMPARISON.md).

## Code, added after the audit

On 2026-12-24 the owner chose Cloudflare with EU storage and approved building and testing with made-up data. The job, Worker, restore command, tests and steps are in [`ops/backup`](../../ops/backup/README.md). A full loss and restore passed locally with 2,000 made-up accounts: records identical, and an account deleted after the backup stayed deleted.

**The blocker stays open.** Nothing is deployed, no real record is backed up, and the hosted restore test above has not been done.
