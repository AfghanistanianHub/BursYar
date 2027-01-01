-- Run against a RESTORED COPY of the private document storage, before the server
-- uses it. A restore brings back accounts that were deleted after the backup was
-- made; this deletes them again. It is not a migration and changes no schema.
--
--   psql -v ON_ERROR_STOP=1 -v ledger="$(cat erasures.json)" -f database/replay-erasures-after-restore.sql RESTORED
--
-- erasures.json is taken from the newest database that can still be read:
--   SELECT coalesce(jsonb_agg(jsonb_build_object('owner',owner_hash,'erasedAt',state->'planMeta'->>'erasedAt')),'[]')
--   FROM bursyar_documents.owner_state WHERE state->'planMeta'->>'erasedAt' IS NOT NULL;
BEGIN;
CREATE TEMP TABLE erasure_ledger ON COMMIT DROP AS
 SELECT owner, max(("erasedAt")::timestamptz) AS erased_at, max("erasedAt") AS stamp
 FROM jsonb_to_recordset(:'ledger'::jsonb) AS e(owner text,"erasedAt" text) GROUP BY owner;
DO $$BEGIN
 IF EXISTS (SELECT 1 FROM erasure_ledger WHERE owner IS NULL OR owner !~ '^[a-f0-9]{64}$' OR erased_at IS NULL) THEN RAISE EXCEPTION 'Erasure ledger invalid'; END IF;
END$$;
-- A row whose own mark is at least as new already contains the deletion, so what
-- it holds came later and is kept.
UPDATE bursyar_documents.owner_state s
 SET revision=s.revision+1,
     state=jsonb_build_object('documents','[]'::jsonb,'profile',NULL,'history','[]'::jsonb,
      'planMeta',jsonb_build_object('prunedThrough',l.stamp,'erasedAt',l.stamp))
 FROM erasure_ledger l
 WHERE s.owner_hash=l.owner AND coalesce((s.state->'planMeta'->>'erasedAt')::timestamptz,'-infinity')<l.erased_at;
SELECT count(*) AS erasures_in_ledger FROM erasure_ledger;
COMMIT;
