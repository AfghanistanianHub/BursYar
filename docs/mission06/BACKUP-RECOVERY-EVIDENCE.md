# Mission 06 — Backup, recovery and rollback evidence

Status: **local disposable rehearsal PASS; hosted staging drill NOT RUN; production NO-GO.** No hosted database, backup destination or staging host exists.

## 1. Local rehearsal executed (2026-12-26 UTC)

Command:

```sh
PG_BIN="$PWD/.work/pg/bin" npm run test:mission34-storage
```

Result: **exit 0, `REHEARSAL PASSED`**. The script creates disposable SQLite/PostgreSQL databases in a temporary directory and removes them at the end; no persistent or real data was used. Environment: PostgreSQL 16.16 binaries extracted to ignored `.work/pg`; Node v24.22.1.

Observed metrics from this run:

**SQLite (1,500 synthetic accounts; 39 MiB):**

- ~26.6 KiB per account with 3 documents; average write ~7.14 ms.
- Online backup while writes continue: **302 ms**, 66 writes during the backup window, slowest write 211 ms.
- Restore: **178 ms**; every sampled account identical; 2 later deletions were preserved (not undone by restore).
- Restart after kill: opened, integrity check passed, committed records kept.
- Rollback compatibility: PR194 (`2155bf5`) reads and writes the same file; this version reads it again.

**PostgreSQL 16 (local disposable server):**

- Production, review and quota SQL applied; storage self-test passed.
- Backup/restore: **dump 77 ms, restore 75 ms**, average stored row 1,104 bytes; result: “restored, later deletion replayed, privileges intact”.
- Least-privilege grants remained after restore.

Previous Mission 05 rehearsal also passed with similar values (dump 73 ms / restore 50 ms); Mission 06 re-executed the rehearsal on the current candidate, so this is fresh evidence.

## 2. Prepared Studio backup/restore/rollback controls

From `admin/research-studio/STAGING.md` and `admin/ops.mjs` (fail-closed until staging is approved):

- **Backup:** `STUDIO_MODE=staging FIREBASE_PROJECT_ID=bursyar-studio-staging-m04 STUDIO_HOME=/var/lib/bursyar-studio-staging node admin/ops.mjs backup /var/backups/bursyar-studio-staging/staging-<date>.sqlite` — creates destination exclusively with mode 0600, checks SQLite integrity and required tables. Must be run only with approved manifest/env; currently exits 1.
- **Restore drill:** `... node admin/ops.mjs restore /var/backups/.../staging-<date>.sqlite` — writes `<active>.restored`; never overwrites the active DB. Operator verifies, stops the server, keeps the old file and swaps.
- **Rollback/shutdown:** disable tunnel/Access route, stop Node, disable test accounts/revoke tokens/remove claims in the staging project, preserve SQLite/audit/backups, rotate the staging service account key (and web API key if exposed), and delete the staging project only with explicit owner approval after evidence retention. Never touch production resources.
- **Audit:** append-only triggers for `events`, `research_events`, `research_draft_events`; local backups/restores preserve audit history (verified in local rehearsal/tests). External immutable export is not implemented.

## 3. Hosted staging drill — NOT RUN

| Item | Status | Reason |
| --- | --- | --- |
| Staging SQLite backup on host | NOT RUN | No host/storage; manifest unapproved |
| Restore drill to `.restored`, verify, swap | NOT RUN | No host |
| Rollback/shutdown drill | NOT RUN | No host/tunnel/accounts |
| Audit history/draft versions preserved on host | NOT RUN | No host |
| Hosted PostgreSQL/managed DB drill | NOT RUN | Staging design uses SQLite; no managed DB provisioned |
| Off-host encrypted backup retention/copy test | NOT RUN | Owner decision and storage not supplied |

These are required hosted acceptance checks (Hosted check 8) and remain blockers for hosted staging GO. Run them on the staging host only after provisioning and owner approval, record commands/exit codes/date/SHA with no secrets.

## 4. Recovery ownership and gaps

- Backup destination `/var/backups/bursyar-studio-staging/` and host disk are prepared in the plan only; owner must confirm hosting option, encrypted disk, retention and any off-host copy.
- External immutable audit export/hash chain/signing and recovery-secret custody remain open owner decisions (M04-B08). They are required before real accounts or single-owner administration; they do not block the limited synthetic staging test scope once owner approves and provisions it.
- No backup of production data was requested, taken, restored or exposed.
