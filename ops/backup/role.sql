-- Read-only database user for the backup job. Run once, as the database owner, in
-- the project that holds BursYar records:
--   psql -v ON_ERROR_STOP=1 -v password="$BACKUP_PASSWORD" -f ops/backup/role.sql
-- BYPASSRLS lets it read every row of the tables granted below, and nothing else.
BEGIN;
CREATE ROLE bursyar_backup LOGIN NOINHERIT BYPASSRLS CONNECTION LIMIT 3 PASSWORD :'password';
ALTER ROLE bursyar_backup SET default_transaction_read_only=on;
GRANT USAGE ON SCHEMA bursyar_documents,bursyar_quota TO bursyar_backup;
GRANT SELECT ON ALL TABLES IN SCHEMA bursyar_documents,bursyar_quota TO bursyar_backup;
COMMIT;
