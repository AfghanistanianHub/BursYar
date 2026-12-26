# Mission 05 — PostgreSQL migration, backup, restore and rollback rehearsal

## 1. Environment (isolated, disposable)

- Local cloud workspace, Ubuntu 24.04, non-root uid; Node v24.22.1.
- Official Ubuntu 24.04 packages downloaded into ignored `.work/pg/debs`:
  `postgresql-16`, `postgresql-client-16`, `libpq5` version `16.16-0ubuntu0.24.04.1`.
- Extracted without system changes into ignored `.work/pg/root`; wrapper binaries in `.work/pg/bin` (sets `LD_LIBRARY_PATH` to extracted libs). No package installation, no service unit, no system settings, no repository edits, no external database.
- Script `verification/mission34-storage-rehearsal.mjs` creates temporary SQLite/PostgreSQL databases in a disposable directory and removes them at the end; no persistent data.

## 2. Command

```sh
PG_BIN="$PWD/.work/pg/bin" npm run test:mission34-storage
```

Log: `.work/m05-postgres-rehearsal.log` (ignored scratch log; command reproducible with PostgreSQL 16 binaries in `PG_BIN`).

## 3. Observed results — REHEARSAL PASSED (exit 0)

**SQLite baseline** (1,500 synthetic accounts; no real data):
- File 39 MiB, ~26.6 KiB/account with 3 documents, write ~9.83 ms each.
- Online backup while writing: 379 ms, 28 writes during backup window, slowest write 193 ms.
- Restore: 280 ms; sampled accounts identical; two later deletions preserved.
- Restart after kill: opened, integrity check passed, committed records kept.
- Rollback to PR194 (`2155bf5`): reads/writes the same file; this version reads it again.

**PostgreSQL 16 (local disposable server):**
- `postgres_schema: production, review and quota SQL applied; storage self-test passed` — production schema, review tables and quota SQL migrate cleanly and the storage self-test passes.
- `postgres_backup_restore: {"dumpMs":73,"restoreMs":50,"averageStoredRowBytes":1105,"result":"restored, later deletion replayed, privileges intact"}` — dump/restore completes, post-backup deletion replays on restore, and least-privilege grants remain intact.
- Final line: `REHEARSAL PASSED` with account/metrics summary.

## 4. Closure and limits

- **Closes Mission 04 blocker M04-B06 (local PostgreSQL rehearsal skipped).** The migration/backup/restore/deletion-replay/privilege rehearsal has now been executed locally against PostgreSQL 16.16 and SQLite.
- **Not a hosted rehearsal:** no managed PostgreSQL service was provisioned; no hosted password/credential/network/permission/retention/encryption/PITR configuration was tested. Hosted/staging production database backup, restore, rollback and retention remain owner/operator tasks before any real deployment.
- Rollback rehearsal covers SQLite rollback compatibility and PostgreSQL schema/restore behavior; no destructive changes were made to repository files or production systems.
