# Account-synchronised application records

A reviewed assessment used to become a device-only plan. It is now one durable
**application record** per assessed scholarship, stored on the device for offline
use and in the student's own account for every other device.

Nothing here submits an application. `submitted` and `admission_confirmed` are
the student's own statements, shown with that sentence beside the control. No
deadline is estimated: a record either carries a date copied from the reviewed
source (with its page) or a date the student typed, or it says "no deadline
recorded".

## Where it is stored

Plans ride in the **existing private owner snapshot** used for documents
(`bursyar_documents.owner_state` in the BursYar Supabase project, or the
`BURSYAR_DOCUMENT_DB` SQLite file). There is no new table, schema, RLS policy,
secret or environment variable.

- One row per plan inside the snapshot: `owner, id, version, updated_at,
  deleted, request_id, data`.
- The owner key remains `sha256(firebase uid)`; a request never names an owner.
- The deployed Supabase CHECK constraint requires `documents`, `history`,
  `profile` and a 1 MiB ceiling but does **not** forbid extra keys, so a
  `plans` array is accepted by the schema already provisioned. This is true by
  inspection of `database/durable-documents.sql`; the live project has not been
  written to from this workspace (no server credentials), so production
  persistence of plans is **not** claimed as exercised.
- Local deployments (`BURSYAR_DOCUMENT_DB`) get the same behaviour from the
  SQLite table `plans` created by the existing schema initialiser; no migration
  step is required for a database that already exists.

## Record schema (version 1)

```
{
  schema: 1,
  scholarshipId,                 // matches the row id
  plan: <assessment plan v1>,     // immutable snapshot of the reviewed rules
  done: [stepId],                // `requirement:action` ids
  status: 'preparing' | 'submitted' | 'admission_confirmed',
  statusSetAt: ISO | null,
  deadline: null | {
    date: 'YYYY-MM-DD',           // must be a real calendar date
    source: 'catalog' | 'student',
    sourceUrl: https | null,      // required form for a catalog date
    recordedAt: ISO
  },
  notes: [{id, text (<=1000), createdAt}],
  history: [{id, kind, at, detail?}],
  conflict: null | {field, accountValue, detectedAt},
  previous: {statuses, digest, at} | undefined,   // reassessment delta
  createdAt, updatedAt
}
```

Limits enforced on both sides: 12 active plans per account, 32 KiB per record,
200 KiB for all live plans together, 20 notes, 40 history entries, 100 step ids,
1 MiB for the whole owner snapshot. The 200 KiB budget is checked before a plan
row changes, so an oversized write is refused with `limit` and leaves the
snapshot untouched; the client keeps the device copy, settles the operation and
reports it, so one record cannot block the rest of the outbox.

A deletion is kept as a tombstone for **30 days** (and at most 40 tombstones),
not pruned by count at the next write. A device that has not synced for longer
than the retention window may re-create a plan the account deleted; that is the
recoverable direction, and the local record is not silently dropped.

`deadline.source` has exactly two values. There is no `inferred` source, and the
UI never computes a date.

## API contract

| Request | Body | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/plans` | — | `{plans:[{id,version,updatedAt,deleted,record}]}` including tombstones | 401 anonymous, 403 guardian scope, 503 no store |
| `PUT /api/plans/:id` | `{version, requestId, record}` | `{ok:true, version, updatedAt, record, replayed?}` | 400 invalid shape, 404 invalid id, 409 `{code:'conflict', current}`, 429 plan limit |
| `DELETE /api/plans/:id` | `{version, requestId}` | `{ok:true, deleted, version}` | 409 conflict with `current` |
| `GET /api/export` | — | documents + profile + `plans` + verification requests | — |
| `DELETE /api/erase` | — | `{deleted:true}` (documents, profile, history, plans) | — |
| `GET /api/me` | — | `capabilities.plans` | 401 |

`version` is the concurrency token: `0` means "create". `requestId` is a UUID
kept by the client for the life of one pending operation; replaying it returns
the committed row (`replayed:true`) instead of creating a second version. An
invalid plan id is `404` / invalid body `400` — never a service fault.

Only a signed-in, enrolled account can reach these routes. The origin check,
token authentication and per-route concurrency queue are the same ones that
guard `/api/documents`. Guardian (`/api/family/<id>/...`) requests are rejected
with `403` before storage is touched: plans are personal, and no guardian-scoped
route exists for them.

## Synchronisation and conflicts

The device is the offline source of truth; the account is authoritative for what
it has committed.

1. **Load**: `loadPlans` reads the v2 envelope. If only the v1 key exists it is
   converted once, written as v2, and every converted plan is queued for upload
   with version 0. The v1 bytes are never modified or deleted, and a
   `v1-migrated` marker stops a deleted plan from being resurrected.
2. **Pull**: `GET /api/plans`. Rows without a pending local operation replace
   the local entry and become the new merge ancestor (`base`). A tombstone
   removes a local plan that has no pending write.
3. **Push**: every local change writes the device copy first and queues one
   operation per plan with a stable request id, then sends it. A network failure
   keeps the operation queued; nothing is dropped or reported as saved.
4. **Conflict** (HTTP 409): the client re-reads the committed row and performs a
   three-way merge between the last synced ancestor, this device and the
   account.
   - Fields only the account changed take the account value.
   - Fields only this device changed are pushed.
   - `done` unions both sides: a step completed on either device stays complete.
   - `notes` unions by note id; history unions by entry id.
   - Scalars both sides changed (`status`, `deadline`) keep this device's value
     and record the account's value in `conflict`, which the UI shows with
     "Use the account version" and "Keep mine".
   - The evaluated `plan` is replaced whole by the newer evaluation; two
     evaluations with identical timestamps keep the local one and record the
     other.
   - A stale **delete** never destroys a newer edit: the plan is re-fetched and
     kept with a `delete` conflict marker.
5. **Deletion**: a plan the account has seen becomes a tombstone (`deleted=1`,
   version+1). Tombstones are pruned four at a time as new plans are created.

## Privacy and retention

- The account copy is keyed by the hashed uid, like documents; no email, name or
  Firebase token reaches storage.
- Device storage is namespaced per account, so a second account on the same
  browser cannot read the first one's records.
- `DELETE /api/erase` removes every plan row with the documents and profile;
  "Delete all my data" also clears the device cache and outbox.
- `GET /api/export` includes the plans, so export is complete.
- Nothing is cached server-side, logged, or written to ephemeral disk.

## Verification (2026-11-30)

| Check | Result |
| --- | --- |
| `npm test` | 705/705 on the merge with the intelligence branch, including new `tests/plan-record.test.js`, `tests/plan-store.test.js`, `tests/plan-sync.test.js`, `tests/plans-api.test.js` |
| Server contract | CAS at version 0/1, request-id replay, cross-owner isolation, tombstone versions, 12-plan limit, malformed status/deadline/note rejection, export and erase include plans |
| Sync | two devices converge; concurrent step edits union; failed request keeps the queue; expired session keeps the queue; deletion propagates; stale deletion keeps the newer edit; legacy v1 uploads exactly once |
| Browser | `verification/dashboard-browser.mjs` records a deadline, status and note, reloads, opens a **second browser context with separate storage**, reads the record from the account, checks the second step there, syncs both ways and observes the deletion tombstone — with zero console errors on both devices |
| Visual | `verification/dashboard-visual.mjs` 108 shots, 0 failures (6 widths × 3 languages) |
| Workspace | `npm run test:workspace` 27 scenes with the real Auth emulator and SDK |

## Durable deletion (2026-11-30)

Tombstone retention alone cannot stop resurrection: a device that was offline
longer than the retention window sees no tombstone and would recreate the plan.
The archive now keeps two per-owner watermarks in a `plan_meta` table that is
never pruned with the tombstones:

- `pruned_through` — the newest tombstone version that pruning removed;
- `erased_at` — when the owner's record was erased.

A create whose `record.plan.evaluatedAt` is older than `prunedThrough` is refused
with `code: 'stale'`. A create for an id that has a tombstone is refused unless
the client sends `confirmNew: true`, and the client never sends it on its own.
`GET /api/plans` returns `prunedThrough` so a device learns the watermark on its
next pull. The dashboard shows a deleted-copy conflict with an explicit revive
action; nothing is recreated silently.

Storage is bounded rather than grown: plan history is capped at 64 KiB per plan,
the restore payload at 256 KiB, and the client outbox at 256 KiB. A capacity
failure settles that one operation; it does not block the queue.

`tests/plan-deletion-durability.test.js` (9 tests) covers age pruning, the
40-tombstone cap, the erasure watermark, no auto-recreate (no PUT is attempted),
the stale 409, remote erase, and the byte budgets.

### Not proven here

- A write to the **live** Supabase project from the deployed backend: requires
  deploying this commit and a server credential, which this workspace does not
  hold. The existing RPCs are unchanged and the snapshot schema accepts the new
  key by inspection only.
- Real Google OAuth and session expiry against Firebase: the suites use the
  Auth emulator (workspace) or a mocked auth surface (browser).
- Reassessment remains explicit ("Recheck saved plans"); there is no background
  job and no automatic inference.
