# Mission 25 Persistent Storage Readiness

Date: 2026-12-22 (UTC)
Baseline: `21f500006bd097d9f5d71526ead1eab3cf32da4c`
Final implementation commit: `1936b2137c5d125937fcd362ad24570fbb6879aa`
Branch: `mission24/functional-remediation`
Migration reviewed: `database/durable-review-documents.sql` (review-only, additive; **not applied live**)

## Executive status

**Ready on the branch; live review storage remains an owner/ChatGPT deployment action.** The SQL migration and application storage adapters satisfy the review/production isolation, access-control, isolation, conflict, restart, export/delete and capacity requirements in local/unit verification. No SQL was applied to production or any live project and no credentials or paid infrastructure were created.

The hosted review service `https://bursyar-release-review.onrender.com` still runs commit `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` with `/tmp` SQLite. Mission 25's application guards will *refuse* to start review storage on ephemeral SQLite once the new backend is deployed, unless the development-only override `BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE=1` is set. **Do not set that override on the hosted review service.** Configure the isolated review Supabase project (preferred) or a verified persistent disk path outside `/tmp`, `/var/tmp` and the OS temp directory.

## Migration review: `database/durable-review-documents.sql`

| Requirement | SQL / implementation | Verification |
| --- | --- | --- |
| Review/production isolation | Creates separate schema `bursyar_review_documents` and table `owner_state`. No production `bursyar_documents` schema, table, row, function or policy is referenced, altered or dropped. New RPCs are review-specific names. | `tests/mission24-review-storage.test.js` statically asserts no production object SQL and no `CREATE POLICY`; SQL inspected line by line |
| No anonymous / authenticated access | `REVOKE ALL ON SCHEMA bursyar_review_documents FROM PUBLIC, anon, authenticated`; table revokes `ALL` from `PUBLIC, anon, authenticated`; executes revoked on both functions from `PUBLIC, anon, authenticated`. Only `service_role` gets schema `USAGE`, table `SELECT, INSERT, UPDATE`, and function `EXECUTE`. | Same test asserts every revoke/grant; it also asserts no non-comment line grants to `PUBLIC`/`anon`/`authenticated` |
| RLS | `ALTER TABLE bursyar_review_documents.owner_state ENABLE ROW LEVEL SECURITY;`; no permissive policies are created, so only a role that bypasses RLS (Supabase `service_role`) can access it. | SQL assertion |
| No review access to production RPCs | Application `rpcNamesForScope` maps production to `bursyar_document_read`/`bursyar_document_compare` and review to `bursyar_review_document_read`/`bursyar_review_document_compare`. `createDocumentStorage` refuses Supabase configuration on the review service (`RENDER_EXTERNAL_URL=https://bursyar-release-review.onrender.com`) unless `BURSYAR_STORAGE_SCOPE=review`. `RemoteDocumentStore` reports `persistence: "supabase_review"` and `isolatedReview: true`. | `tests/mission24-review-storage.test.js` (mock RPC endpoints, startup read probe, refusal of review-service/production-scope mix) and `tests/mission25-storage-boundaries.test.js` |
| RPC safety | `public.bursyar_review_document_read(text)` and `public.bursyar_review_document_compare(text,bigint,jsonb)` are `SECURITY INVOKER`, `SET search_path = ''`, reference only `bursyar_review_documents.owner_state` and `pg_catalog` built-ins. They validate owner hash `^[a-f0-9]{64}$`, non-null state, and revision `0..9007199254740989`. `compare` inserts with `ON CONFLICT DO NOTHING` at revision 0 or updates `WHERE owner_hash=… AND revision=p_revision` with `revision=revision+1`, returning `ROW_COUNT=1`; stale revisions return `false`. | Static assertions plus mock CAS tests |
| Additive / transactional | Entire script wrapped in `BEGIN; … COMMIT;`. Rollback is separate and drops only the two review functions and the review schema. | SQL inspection; `tests/mission24-review-storage.test.js` |
| Capacity constraints | Table `CHECK`: state is an object; `documents` array length `<= 10`; `history` array length `<= 20`; `profile` is string or null; required keys `documents`, `history`, `profile`; `octet_length(state::text) <= 1048576`. Owner key is SHA-256 of verified UID (application rejects `family:` keys and hashes per-owner internally). | `tests/mission25-storage-boundaries.test.js`; SQL assertions |

Notes and limits found during review:

- `service_role` is granted `SELECT, INSERT, UPDATE` only (no `DELETE`); erasure is a state update to an empty snapshot plus account watermarks, so `DELETE` privilege is intentionally unnecessary.
- The migration expects Supabase-style roles (`anon`, `authenticated`, `service_role`). It must be applied only to an isolated Supabase project/database, never production student data.
- The migration has **not** been executed against a live Postgres/Supabase project in Mission 25; no isolated review project credentials/owner approval exist in this environment. Unit tests inspect the SQL text and simulate the RPC/CAS contract; they do not replace a live migration check.

## Application storage review

### Implementations

- `engine/documents.js` — `DocumentStore` SQLite store (local and persistent-disk mode). Owns per-owner tables for documents, profile, profile history, personal details, AI consent, plans, plan metadata and saved scholarships. Validates uploads, text sizes (TXT 12 KB, extracted 48 KB), 50-page provenance, 10-document limit (`429`), and per-request idempotency (`requestId` + `409` on changed retry).
- `engine/remote-documents.js` — `RemoteDocumentStore` (Supabase private RPC mode). Each request restores the owner snapshot into an in-memory `DocumentStore`, runs one DocumentStore method, then commits the whole snapshot only if it changed and only through the owner/revision CAS RPC. No disk/cache fallback if storage is unavailable (`503`).
- `engine/document-storage.js` — selects Supabase or SQLite from environment; startup runs a read-only `profile('__bursyar_storage_readiness_v1__')` probe before reporting storage available; classifies SQLite path as `ephemeral` (`/tmp`, `/var/tmp`, OS temp dir) or `persistent`; refuses ephemeral review SQLite unless explicit development override; refuses conflicting URL/key plus `BURSYAR_DOCUMENT_DB` or family grants.
- `engine/http.js` — authenticated API routes; document/profiles/plans endpoints require verified account and consent; body/text/provenance validation; export (`GET /api/export`) and erase (`DELETE /api/erase`); no public document URLs and no third-party inference in deterministic mode.
- `database/durable-review-documents.sql` — isolated review schema/RPCs (above). `database/durable-documents.sql` (production) was not modified.

### Requirement-by-requirement verification

| Requirement | Status and evidence |
| --- | --- |
| Review/production isolation | Code and SQL enforce separate schemas/RPC names and refuse mixed review/production configuration; no live configuration changed. `tests/mission24-review-storage.test.js`, `tests/mission25-storage-boundaries.test.js`. |
| No anon/authenticated database access | SQL revokes all access from `PUBLIC`, `anon`, `authenticated`; service-role-only grants; RLS enabled; functions revoked and granted only to `service_role`. Existing production migration retained its own revokes. |
| No review access to production RPCs | Scope guard + review RPC names; test asserts every mock endpoint uses `bursyar_review_document_*` and never `bursyar_document_*`; review service with Supabase and missing `BURSYAR_STORAGE_SCOPE=review` fails startup. |
| Document and account isolation | Owner key is SHA-256 of authenticated UID; family-scoped keys rejected; direct fetch/update for another owner returns 404/no rows; `tests/mission25-storage-boundaries.test.js` verifies second account sees empty state and cannot fetch first account's document; existing `tests/documents.test.js` isolation tests pass; Mission 24 journey step 19 verifies account isolation in browser. |
| Concurrent writes and conflict recovery | Optimistic CAS (`read` then `compare`); writes retry up to 3 compare attempts against fresh state; conflicting stale revision returns `false` and retries; exhausted retries return `409`. Refused mutations (no snapshot change) are not committed, so they do not burn a revision or overwrite another device. Test verifies two concurrent review-scoped uploads from independent stores merge into two documents. Existing plan/task conflict tests pass. |
| Persistence after restart | New Mission 25 test closes the whole Chromium process, restarts the API and reopens a new `DocumentStore` on the same SQLite file; the persistent browser profile restores the keep-signed-in session and the dashboard/API show the document text, accepted profile facts, saved scholarship and completed task. `npm run test:mission25-persistence` passed; report [evidence/raw/reports/m25-persistence.json](evidence/raw/reports/m25-persistence.json). Remote review scope also survives a new store instance in `tests/mission25-storage-boundaries.test.js` (mock CAS DB). |
| Export and deletion | `GET /api/export` returns profile/personal details/AI consent/documents/plans/saved scholarships (`issuerAuthenticated: false`); `DELETE /api/erase` clears owner rows and writes plan watermarks; document deletion removes the document and derived facts while preserving user-owned fields (journey steps 18–19). Review-scope mock test verifies export contains both documents and profile, then `eraseOwner` leaves an empty export. |
| 1 MiB per-owner capacity — no silent loss / usable recovery | `MAX_STATE_BYTES = 1,048,576`; writes are refused **before** any CAS call when compact JSON exceeds `MAX_WRITE_STATE_BYTES = 1,032,192` **or** when the computed Postgres `jsonb::text` byte size (compact JSON plus one space after every structural `:` and `,` outside strings; matches Postgres spacing for the validated state shapes) exceeds `1,048,576`. Refusal returns `413`; the committed snapshot stays byte-identical and no revision is committed; retry stays refused; deleting one document restores capacity and the previously refused plan succeeds. `tests/mission25-storage-boundaries.test.js` verifies 10 × 48 KB documents approaching the ceiling, repeated 413 atomicity, recovery, and the JSONB-spacing helper (including the case where a fixed margin alone would be insufficient). |
| 413 user experience | `src/document-request.js` maps HTTP 413 to `storageLimitError` (and preserves it through the request catch). `src/documents.js` adds EN/FA/PS copy: storage is full, delete a document or plan you no longer need, then try again. The new copy is registered as `PENDING` in `docs/TRANSLATION-REVIEW.json` (287 pending strings total) for human Dari/Pashto review. Unit test asserts mapping, non-leakage of the synthetic token and pending translation registration. |
| 10-document limit — no silent loss / usable recovery | `DocumentStore.upload` throws `429` at 10 documents before insert; `RemoteDocumentStore` does not commit on refusal (test verifies snapshot byte-identical and original docs readable). Client maps `429` to existing `limitError` copy. |
| Plan capacity separate from snapshot | Plans are bounded by `MAX_ACTIVE_PLANS = 12`, `MAX_PLAN_BYTES = 32 KiB` per record and `MAX_PLANS_BYTES = 200 KiB` total; `putPlan` refuses over-budget writes before changing rows (`code: 'limit'`), so a plan write cannot mutate then fail the whole-snapshot budget. Capacity test exercises plans filling the shared 1 MiB ceiling and recovery by document delete. |
| Ephemeral review SQLite blocked | `classifySqlitePersistence` detects temp directories; review storage rejects ephemeral SQLite unless `BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE=1`; `/health` reports `persistence` and `scope`; `BURSYAR_STORAGE_SCOPE=review` with a persistent `BURSYAR_DOCUMENT_DB` reports `persistence: "sqlite"`, and the isolated review service reports `scope: "review"`. Tests cover ephemeral/persistent paths and override behavior. |

## Exact deployment manifest for ChatGPT (storage portion)

This manifest is advisory only; Mission 25 does not apply it, deploy it, or hold secrets.

| Item | Exact value / instruction |
| --- | --- |
| Target service | Render `bursyar-release-review` (not in `render.yaml`; manually managed) |
| Repository | `AfghanistanianHub/BursYar` |
| Branch | `mission24/functional-remediation` |
| Final verified backend SHA | `1936b2137c5d125937fcd362ad24570fbb6879aa` (implementation commit; docs-only commits add no backend code) |
| Isolated review database | A dedicated Supabase project/schema for review only. **Never** the production `bursyar_documents` project or live student data. |
| Migration file | `database/durable-review-documents.sql` |
| Migration apply step | In the isolated review Supabase SQL editor/psql, run the whole file in one transaction (`BEGIN; … COMMIT;`). Requires `anon`, `authenticated`, `service_role` roles (standard Supabase). |
| Migration post-check | Verify schema `bursyar_review_documents` exists; `owner_state` has RLS enabled; `anon`/`authenticated` have no schema/table/function privileges; `service_role` has schema usage, table `SELECT/INSERT/UPDATE`, and function execute; production `bursyar_documents` objects are unchanged. |
| Review env vars (server-only, Render dashboard; never in files/chat/commits) | `BURSYAR_ORIGIN=https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app`<br>`BURSYAR_STORAGE_SCOPE=review`<br>`BURSYAR_DOCUMENT_SUPABASE_URL` = isolated review Supabase project URL<br>`BURSYAR_DOCUMENT_SUPABASE_KEY` = isolated review project server-only service-role/secret key<br>`BURSYAR_HOST=0.0.0.0`<br>`FIREBASE_PROJECT_ID` and `FIREBASE_WEB_API_KEY` (existing hosted auth settings; no secrets in this document)<br>`PORT` is provided by Render; `RENDER_EXTERNAL_URL` and `RENDER_GIT_COMMIT` are injected by Render. |
| Forbidden/conflicting env | Do **not** set `BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE`; do **not** set `BURSYAR_DOCUMENT_DB` while Supabase URL/key are configured (startup refuses conflicting config); do **not** reuse production Supabase credentials; do **not** set `BURSYAR_STORAGE_SCOPE=production` on the review service. Leave AI provider keys/config unset so the review service stays deterministic-only. |
| Alternative persistent disk | Only if Supabase review approval is unavailable: set `BURSYAR_DOCUMENT_DB` to a verified persistent disk path outside `/tmp`, `/var/tmp` and the OS temp directory (with private `0700` directory / `0600` file and enough disk space); no Supabase URL/key; ensure `/health` reports `persistence: "sqlite"` and `scope: "review"`. |
| Expected health | `GET /health` → `200`, `ok: true`, `capabilities.build.commit` = deployed SHA (`1936b21…` for the implementation commit; if deploying the final docs head, that head's SHA with the identical engine tree), `capabilities.documentStorage: {available: true, persistence: "supabase_review", scope: "review"}` (or `persistence: "sqlite"` for persistent disk), `capabilities.planStorage.available: true`, `deterministicOnly: true`, `meta.state: "disabled"`. Full shape in [HOSTED-DEPLOYMENT-HANDOFF.md](HOSTED-DEPLOYMENT-HANDOFF.md). |

## Deployment and rollback procedure (storage migration)

### Apply

1. Owner/ChatGPT approves and creates an isolated review Supabase project (do not touch production).
2. Back up/snapshot the review project as appropriate; apply `database/durable-review-documents.sql` transactionally; run the post-check queries (schema/RLS/grants; production untouched).
3. In Render `bursyar-release-review`, set `BURSYAR_STORAGE_SCOPE=review` and the isolated review `BURSYAR_DOCUMENT_SUPABASE_URL`/`BURSYAR_DOCUMENT_SUPABASE_KEY` (server-only); remove `BURSYAR_DOCUMENT_DB` if present; ensure `BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE` is unset; update `BURSYAR_ORIGIN` to the exact stable preview hostname (see handoff).
4. Deploy the backend SHA from the manifest. Verify startup succeeds (the read probe must pass) and `/health` reports `build.commit`, `persistence: "supabase_review"`, `scope: "review"`.
5. Run a synthetic authenticated write → service restart/redeploy → read-back; verify export and erase; verify a second synthetic account is isolated; check no production database/RPC traffic occurs.

### Rollback

1. **Render app rollback:** redeploy previous review deployment `dep-dckq6qe1egvs73aj74cg` (commit `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d`) and restore the previous `BURSYAR_ORIGIN` (Mission 22 origin). This old backend returns to `/tmp` ephemeral SQLite and the old 12 KB/56 KB limits; export or delete synthetic review records first if they must be retained.
2. **Review schema rollback (only on the isolated review Supabase project; back up review rows first):**
   ```sql
   BEGIN;
   DROP FUNCTION IF EXISTS public.bursyar_review_document_read(text);
   DROP FUNCTION IF EXISTS public.bursyar_review_document_compare(text,bigint,jsonb);
   DROP SCHEMA IF EXISTS bursyar_review_documents CASCADE;
   COMMIT;
   ```
   Then remove or replace review storage env values; never point the review service at production RPC scope. Production `bursyar_documents` and its RPCs are untouched.
3. **Persistent-disk rollback:** restore the previous review deployment/env; keep or archive the persistent disk file as needed; ephemeral `/tmp` is not acceptable for a genuine review pilot.

## Remaining blockers / owner actions

- Owner approval + isolated review Supabase project to apply the migration; no live migration run in Mission 25.
- Render environment updates and deployment of the verified backend SHA (ChatGPT-managed); no Render credentials in this task.
- Authorized hosted preview session and owner-controlled synthetic hosted accounts/pilot claims for hosted verification; Vercel SSO and origin settings remain unchanged.
- Human Dari/Pashto review of all 287 pending strings (including new `storageLimitError` copy) and manual screen-reader testing remain outstanding from Mission 24.
- No production database changes and no production release authorized.
