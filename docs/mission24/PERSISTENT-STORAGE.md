# Mission 24 Persistent Review Storage

Date: 2026-12-21 (UTC)
Baseline: `c4eced64252a003a3484b71758d015b28d2d4562`
Branch: `mission24/functional-remediation`
Implementation commit: `63e9addd039366ae9a53d259fa089b97cdeb9bde` (post-audit fixes; earlier Mission 24 implementation `f53b23d60b69d6215dc8711e5ad566ab39bea01e`)

## Current state audit

The live review backend `https://bursyar-release-review.onrender.com` reports `documentStorage.available: true` and `planStorage.available: true` at commit `fbf4ab6582ecb22d24f03a9de7ff1a484cad8a1d` (deployment `dep-dckq6qe1egvs73aj74cg`), but its SQLite file is under `/tmp` (owner-confirmed). `/tmp` is ephemeral: a restart, crash or redeploy can lose student documents, profiles, plans, tasks and saved scholarships. This was not acceptable for a genuine student journey.

Existing storage architecture audited:

- **`engine/documents.js` — `DocumentStore` (SQLite / in-memory working copy):** per-owner tables `documents`, `profiles`, `personal_details`, `profile_history`, `majority_transfers`, `ai_consent`, `plans`, `plan_meta`, `saved_scholarships`. A bounded per-owner snapshot contains documents, profile, history, personal details, AI consent, plans (versioned with tombstones/request IDs), plan metadata and saved scholarships. The owner key is derived from the verified identity; SQLite paths must be absolute and refuse public directories/symlinks. Export and erase methods already exist (`GET /api/export`, `DELETE /api/erase`).
- **`engine/remote-documents.js` — `RemoteDocumentStore`:** uses server-only private Supabase RPCs for per-owner revision compare-and-swap (`read` returns `{revision,state}`, `compare` commits only when revision matches), with a 1 MiB state ceiling, bounded retries on write conflict, and no cache/disk fallback when Supabase is unavailable.
- **`database/durable-documents.sql`:** production provisioning for schema `bursyar_documents.owner_state` with `public.bursyar_document_read` / `bursyar_document_compare` (service-role only, RLS enabled, security-invoker PL/pgSQL, validated owner hash). It was not modified and no production DB changes were made.
- **Gap found:** review and production shared the same RPC namespace and there was no guard against ephemeral SQLite in the isolated review environment. A review deployment could silently read/write production RPCs or keep student state in `/tmp`.

## Mission 24 changes prepared

1. **Explicit storage scope** (`BURSYAR_STORAGE_SCOPE=production|review`, default `production`):
   - `rpcNamesForScope` in `engine/remote-documents.js` returns production RPC names for `production` and review RPC names (`bursyar_review_document_read`, `bursyar_review_document_compare`) for `review`; any other scope throws.
   - `RemoteDocumentStore` records `persistence` (`supabase` / `supabase_review`) and `isolatedReview`.
   - When the review service (`RENDER_EXTERNAL_URL=https://bursyar-release-review.onrender.com`) or `scope=review` is detected, Supabase configuration without `BURSYAR_STORAGE_SCOPE=review` is refused: review can never silently use production RPCs.
2. **Ephemeral SQLite guard** (`engine/document-storage.js`):
   - `classifySqlitePersistence` detects `/tmp`, `/var/tmp` and the OS temp directory as `ephemeral`, otherwise `persistent` (SQLite store reports `persistence: sqlite_ephemeral|sqlite`).
   - Isolated review storage refuses ephemeral SQLite unless the explicit development override `BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE=1` is set. That override must **not** be set on the review service.
   - Capabilities report `documentStorage.persistence` and `documentStorage.scope` from `engine/server.js` / `engine/capabilities.js` so owners can verify the live posture in `/health`.
3. **Isolated review schema migration** (`database/durable-review-documents.sql`):
   - Additive only: creates schema `bursyar_review_documents`, table `owner_state` with owner SHA-256 hash PK, revision, constrained JSONB state (max 10 documents, max 20 history entries, profile shape, ≤1 MiB), RLS enabled.
   - Revokes all privileges from `PUBLIC`, `anon`, `authenticated`; grants only `service_role` usage/table privileges and execute on two new functions.
   - Creates `public.bursyar_review_document_read(text)` and `public.bursyar_review_document_compare(text,bigint,jsonb)` as `SECURITY INVOKER` with `search_path=''`, validating owner hash/revision and performing the same CAS insert/update semantics as production, but against `bursyar_review_documents.owner_state`.
   - No production table, schema, function or row is altered. The SQL is wrapped in `BEGIN; ... COMMIT;`.
4. **Tests** (`tests/mission24-review-storage.test.js`, 5 tests):
   - Review scope selects isolated review RPC names and reports `supabase_review` / `isolatedReview`.
   - Production/default scope keeps production RPC names and metadata.
   - `createDocumentStorage` rejects invalid scope, rejects review service configured for production RPCs, and selects review RPCs when configured properly (mocked fetch).
   - SQLite persistence classification detects ephemeral paths; isolated review refuses ephemeral SQLite; persistent path accepted.
   - Review migration is additive, creates a separate schema, enables RLS, revokes public/anon/authenticated, grants service_role only, and defines review-scoped RPCs without touching production functions.
5. **Restart and provenance integrity tests** (`tests/mission24-document-pipeline.test.js`, `verification/mission24-student-journey.mjs`):
   - Backend accepts 48 KB extracted PDF text with page provenance, restores it from the same SQLite file in a new store, and preserves claim `sourcePage`.
   - Malformed page provenance is rejected instead of trusted.
   - Editable-preview length changes clear page provenance in the browser test so saved state contains no inconsistent offsets (see [PDF-PIPELINE-REMEDIATION.md](PDF-PIPELINE-REMEDIATION.md)).
   - Full journey restarts the API process and `DocumentStore` from the same database file mid-session, then confirms profile, document, saved scholarship and plan task survive.

## Requirement coverage

| Requirement | Status on this branch | Evidence / note |
| --- | --- | --- |
| Strict user-level isolation | Implemented and verified locally | Owner hash from verified UID; family-prefixed owner rejected; Mission 24 journey second synthetic account sees empty profile/documents/saved list and direct document fetch returns `404`; existing `tests/documents.test.js` account isolation tests pass |
| Separation of review and production data | Implemented in code; migration prepared; **live configuration pending owner** | `BURSYAR_STORAGE_SCOPE`, separate review RPC namespace and `bursyar_review_documents` schema; review service refuses production RPC scope; no production DB changes made |
| Secure upload, retrieval and deletion | Verified locally | Authenticated API, consent required, strict text/provenance validation, bounded sizes; delete requires second UI confirmation, removes document and derived facts while preserving user-owned fields; journey steps 18–19 |
| Private storage with no public document URLs | Verified by architecture and tests | SQL revokes `PUBLIC`/`anon`/`authenticated`, grants `service_role` only; no public storage bucket/URL introduced; original bytes stay local and only reviewed text is uploaded |
| Profile persistence | Verified locally across restart and fresh browser context | Journey steps 08, 15–17; profile target degree and GPA survive backend restart and sign-in in new context |
| Qualification persistence | Verified locally | Profile/qualification facts stored in owner snapshot; existing qualification tests plus journey eligibility/profile round-trip; engine capability `qualification` requires storage |
| Saved scholarship persistence | Verified locally across restart | Journey steps 12–13, 17 (`1 saved scholarship` survives; sync to account verified) |
| Preparation plan and student task persistence | Verified locally across reload and restart | Journey steps 13–17; task `Portfolio PDF` completed and restored; versioned plan rows with request IDs in owner snapshot; `planStorage.available` reported |
| Duplicate detection | Verified in existing tests and UI copy | `tests/documents.test.js` (`an identical upload is marked as a copy instead of hiding in the library`, idempotent request retry); reader shows duplicate notice; journey uses unique synthetic doc |
| Export and deletion | Existing endpoints + journey deletion verified | `GET /api/export`, `DELETE /api/erase` retained; journey deletes synthetic document, derived GPA removed, user-owned degree retained; second account isolated |
| Recovery from interrupted operations | Verified locally | Idempotent `requestId` upload/retry + 409 on changed same-key retry; CAS executes up to 3 compare attempts on conflict; UI `mutationUncertain` guidance on lost responses; SQL migration is transactional |
| Data integrity after server restart | Verified locally with persistent SQLite | Journey restarts API/DocumentStore from same file and confirms preserved state; pipeline 48 KB provenance restore test |
| Safe migration and rollback | Prepared and unit-checked; **not applied live** | Additive migration in separate schema; rollback drops only review functions/schema; production untouched; live execution needs owner approval and review Supabase credentials |

## Live closure procedure (owner approval required)

The live review backend is **not yet persistent**. Nothing in this branch applies the migration automatically. To close M24-U04:

1. Approve an isolated review Supabase project/schema (never point review at production student data and do not apply the SQL to the production database as a shortcut).
2. Apply `database/durable-review-documents.sql` to the isolated review project only. Verify the schema, RLS and service-role-only grants.
3. On Render service `bursyar-release-review`, set server-only environment:
   - `BURSYAR_STORAGE_SCOPE=review`
   - `BURSYAR_DOCUMENT_SUPABASE_URL` and `BURSYAR_DOCUMENT_SUPABASE_KEY` for the isolated review project (server-only; never placed in a file, commit or frontend build).
   - Remove/avoid `BURSYAR_DOCUMENT_DB` while Supabase is configured (the code refuses conflicting configuration), and do not set `BURSYAR_ALLOW_EPHEMERAL_REVIEW_STORAGE`.
4. Deploy the Mission 24 backend commit to the review service (also update `BURSYAR_ORIGIN`, see [PROTECTED-PREVIEW.md](PROTECTED-PREVIEW.md)).
5. Verify `/health` reports `build.commit` = Mission 24 backend SHA, `documentStorage.available: true`, `persistence: "supabase_review"`, `scope: "review"`; run a synthetic account write → service restart/redeploy → read-back verification.
6. Alternative if Supabase review credentials are not approved yet: use a verified persistent disk path via `BURSYAR_DOCUMENT_DB` outside `/tmp`, `/var/tmp` and the OS temp directory; `/health` should report `persistence: "sqlite"` and `scope: "review"`. Ephemeral SQLite is refused for review once the Mission 24 backend is deployed unless the development override is set.

## Migration and rollback

- **Migration:** transactional SQL, additive only; creates a new schema, table, two functions; no existing schema/table/function is dropped or rewritten. No production student data is copied or migrated.
- **Application migration/rollback:** if a previous review deployment (`dep-dckq6qe1egvs73aj74cg` / `fbf4ab6`) is restored, it returns to `/tmp` SQLite and read-only endpoint behavior; export/back up any synthetic review records first. No production rollback is involved.
- **Schema rollback (review project only):**
  ```sql
  BEGIN;
  DROP FUNCTION IF EXISTS public.bursyar_review_document_read(text);
  DROP FUNCTION IF EXISTS public.bursyar_review_document_compare(text,bigint,jsonb);
  DROP SCHEMA IF EXISTS bursyar_review_documents CASCADE;
  COMMIT;
  ```
  This removes only review-scoped storage; production `bursyar_documents` and its RPCs are untouched. Back up review rows first if synthetic test data must be retained. If rollback deletes the schema, remove/clear the review Supabase env and redeploy the previous backend; do not leave the review service pointing at the production RPC scope.
- **Live verification gap:** the migration and rollback SQL have not been run against a live Supabase project in Mission 24 (no owner approval or review credentials). Unit tests inspect the SQL text and mock RPC calls; they do not replace a live migration check.

## Evidence

- `tests/mission24-review-storage.test.js` (5 tests, included in `npm test` final run: 1216 pass / 0 fail / 5 existing skips).
- `tests/mission24-document-pipeline.test.js` backend 48 KB/provenance/restart and malformed-provenance tests.
- `tests/documents.test.js` existing isolation, idempotency, duplicate detection, export/erase and bounds tests.
- `verification/mission24-student-journey.mjs` steps 08, 12–19; raw report [evidence/raw/mission24-student-journey.json](evidence/raw/mission24-student-journey.json); log `evidence/raw/logs/mission24-student-journey.log`.
- Live recon [evidence/raw/live-recon.json](evidence/raw/live-recon.json) (current live backend capabilities do not yet report Mission 24 persistence/scope).
