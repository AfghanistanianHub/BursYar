# Storage, backup and restore

All rehearsals used synthetic data in temporary local databases. No hosted database was read from, written to or restored.

## Hosted configuration, read on 2026-12-24 (settings only)

| | Production | Review |
| --- | --- | --- |
| Service | `bursyar-api`, Render free plan, no disk | `bursyar-release-review`, 0.5 CPU / 512 MB, 1 GB disk at `/var/data` |
| Private records | Supabase (`render.yaml`) | SQLite on the disk |
| Provider backups | **None.** The Supabase organization is on the Free plan, which [does not include backups](https://supabase.com/pricing.md) | Render disk snapshot every 24 hours, kept 7 days |

Two consequences:

1. **Production records have no automatic backup today.** This must be solved before public launch.
2. Render [advises against](https://render.com/docs/disks) recovering a database from a disk snapshot, because the file may be damaged. Use the backup command below for SQLite.

The Free plan also [pauses a project](https://supabase.com/kb/faqs/platform/free-project-pausing) after a week with too little activity.

## Is an infrastructure upgrade required?

Yes, before public launch: production storage needs scheduled backups. Either move the Supabase organization to Pro (daily backups, kept 7 days, from $25 a month) or run a scheduled encrypted `pg_dump` to a private place with a tested owner. The first is recommended because it does not depend on a person or a second system. This is the owner's purchase decision.

## Protection now built in for SQLite

- Size cap (`BURSYAR_DOCUMENT_DB_MAX_BYTES`, 400 MiB). At the cap, saving fails with a clear log name (`storage_capacity_reached`); reading and deleting still work.
- Integrity check when the file is opened. A damaged file is refused, never served.
- 400 MiB on the 1 GB disk leaves room for the journal and one backup copy. Keep other copies off that disk.

## SQLite: back up

```bash
node scripts/storage-backup.mjs backup --kind documents --source /var/data/FILE --directory /private/backups
node scripts/storage-backup.mjs verify --backup /private/backups/BACKUP
node scripts/storage-backup.mjs prune  --kind documents --directory /private/backups --max-age-days N
```

Kinds are `documents`, `verifications` and `quota`. The backup is consistent while the server is writing. Each file gets a manifest with a SHA-256 and row counts. Files are readable by the operator only; they are **not encrypted**, so store them on encrypted private storage.

## SQLite: restore

1. Stop the server.
2. Take the list of deleted accounts from the newest file that can still be read: `erasures --source CURRENT_FILE --out erasures.json`.
3. `restore --backup BACKUP --target NEW_FILE --erasures erasures.json`. It only writes a new file and never replaces one.
4. Point the server at the new file, start it, check `/health`, then sign in with a test account.
5. Keep the old file until the owner confirms.

## Supabase or PostgreSQL

Take a dump with a `pg_dump` of the server's major version or newer (the hosted server runs 17; the rehearsal used 16 for both sides). Restore into a **new** project or database. Then run `database/replay-erasures-after-restore.sql` with the deletion list; its header shows both commands. Check it before pointing the server at it.

## Deleted accounts and backups

Deleting an account removes its records at once, but older backups still hold them until those backups expire. A restore must therefore repeat later deletions; the restore command refuses to run without the list unless the operator states that none could be recovered. In that case deleted accounts may come back, and the owner must be told.

The retention period is **not decided**. It is the owner's decision and must match the approved Privacy Policy.

## Rehearsal results (`npm run test:mission34-storage`)

| Check | Result |
| --- | --- |
| 1,500 accounts with 3 documents each | 39 MiB, 26.6 KiB per account |
| Backup while another process writes | 118 to 123 ms locally, 299 ms in CI; every write succeeded |
| Restore | 116 ms locally, 301 ms in CI; sampled accounts identical; 2 later deletions kept |
| Killed without warning, then restarted | Opened, integrity check passed, saved records kept |
| Rollback | `2155bf5` reads and writes the same file, and this version reads it again |
| PostgreSQL 16 | Schemas applied, self-test passed, dump and restore done, deletion repeated, permissions intact |

Not rehearsed: a real Supabase backup or restore, and the Render disk.
