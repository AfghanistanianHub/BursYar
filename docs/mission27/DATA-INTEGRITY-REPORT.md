# Mission 27 Data Integrity Report — Saved Scholarship Synchronization (M27-02)

## Scope and evidence basis

- Repository: `AfghanistanianHub/BursYar`
- Remediation branch: `work/mission27-hosted-functional-fixes`
- Baseline (this branch starts at): `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` (PR #191, Mission 26 review-only authorization)
- Reviewed PR #190 head: `691bc002e412ad19a5eba8ce337f627cccdd4911`
- Target release candidate: `mission24/functional-remediation` (PR #191 base branch)
- The Mission 26 Google Antigravity report referenced by the request was not present in the workspace or available as an attachment. This report therefore uses the seven-defect list, direct inspection of the baseline code, and the existing unit and browser regression suites as its reproduction evidence (see `DEFECT-CLOSURE.md`, "Evidence basis").

No server schema, engine route, Firestore rule, Firebase claim, authorization boundary, eligibility policy gate, or hosting setting was changed. In particular, `engine/documents.js` is untouched. The saved-scholarship protocol (`GET /api/saved-scholarships`, `PUT /api/saved-scholarships` with optimistic `version`, `requestId`, and the account erasure watermark `erasedAt`) is unchanged.

## Failure mode in the baseline

When an account was erased, the server reset the saved-scholarship row and recorded a new `erasedAt` watermark in account plan metadata. A device that had not yet observed that erasure still held its local saved list and sync metadata. On its next sync, `saved-sync.js` treated the erase as authoritative only when there were no pending local edits. If the stale device had a legitimate new save made after the erasure (or had any local dirty state), the old three-way merge could treat pre-erasure local IDs as additions and push them back, resurrecting records the student had deleted. The opposite failure was also possible: blindly dropping local edits on any unacknowledged `erasedAt` would silently delete legitimate saves made after the erasure on a stale device.

## Remediation design (client-side only)

Implemented in `src/saved-sync.js`, with callers updated in `src/research-explorer.js`:

1. **Per-record local attribution (`addedAt`)**
   - Sync metadata (`bursyar:research-saved-sync:v1:account:<uid>`) now carries an additive `addedAt` map: scholarship id → ISO timestamp of when this device added that id.
   - `recordSavedLocalChange(storage, accountId, {added, removed, now})` (exported, with injectable `now` for deterministic tests) sets `addedAt[id]` on add, removes it on removal, marks the list dirty, rotates `requestId`, and persists the metadata.
   - Research explorer save/remove, clear-list, and bulk clear flows call `recordSavedLocalChange`; guest/unscoped flows and existing `markSavedDirty` callers remain compatible.
   - Loading older metadata without `addedAt` yields an empty map; unknown/malformed entries are discarded by `cleanAddedAt`.

2. **Unacknowledged erasure reconciliation**
   - On every sync, after the `GET` response and after re-reading local state and metadata (so edits made while the request was in flight are included), the client checks `unacknowledgedErase = !!remote.erasedAt && meta.erasedAt !== remote.erasedAt`.
   - When true, only local ids whose `addedAt` exists, parses, and is **strictly later** than the server `erasedAt` are retained. Missing, malformed, or earlier-or-equal timestamps are dropped from local storage before any write. This prevents pre-erasure records from being restored.
   - If no ids remain, the device settles against the remote state: it acknowledges the new `erasedAt`, stores `base = remote.ids`, clears `addedAt`, sends no write, and returns `synced`.
   - If legitimate post-erasure ids remain, they are merged against the remote list with `base = null` (union of server-visible ids and the attributed post-erasure ids only). The push sends `version = remote.version`, a fresh `requestId`, the target ids, and the server's exact `erasedAt` watermark. The old watermark acknowledgement is deliberately kept in local metadata until the server accepts the write so a failed/retried request re-runs attribution instead of treating pre-erasure IDs as acknowledged saves.

3. **Acknowledged erasure and normal merge**
   - Once `meta.erasedAt === remote.erasedAt`, later local saves are legitimate new records and use the normal three-way merge (`base`, local, server visible ids). The server's `erasedAt` is still sent on writes when present, preserving account-erasure semantics on every mutation.
   - When a PUT succeeds, a marker check detects saves/removals made during the PUT. If newer local changes exist, they remain dirty with a new `requestId` and are merged against the committed result for the next sync; otherwise `addedAt` is cleared and the list settles clean.
   - On `409 conflictError`, the sync retries once (attempt 0 → 1), re-reading remote state and metadata. If a newer erasure arrived during the conflict, the attribution filter runs against the newer watermark and drops records that now predate it.

4. **Epoch and session cancellation**
   - Existing account-switch epoch checks (`isCurrent`, `clearSavedSyncMeta`) remain in force: a response for a previous account/session cannot write local data or metadata. Concurrent syncs remain serialized per account by the existing promise chain and re-read the latest local edits after each network step.

## Semantic guarantees and tests

Executable unit tests in `tests/saved-sync-races.test.js` (real `syncSavedScholarships`, fake storage/request only; no live services):

| Scenario | Test |
| --- | --- |
| Pre-erasure local records stay deleted; legitimate post-erasure save survives and is pushed with `erasedAt` | `M27-02 post-erasure legitimate saves survive while pre-erasure records stay deleted` |
| Fresh device with never-synced local save acknowledges erasure, writes nothing, and only keeps saves attributed after erasure | `M27-02 fresh device acknowledges erasure without writing and can then save a new record` |
| Two stale devices with different post-erasure saves converge without resurrecting erased ids | `M27-02 multiple devices keep post-erasure saves, converge, and never resurrect erased ids` |
| A local save made while a post-erasure PUT is in flight survives and is committed by the next serialized sync | `M27-02 concurrent save during post-erasure PUT survives and is committed next sync` |
| A newer erasure arriving during a PUT conflict drops records that now predate the new watermark | `M27-02 a newer erasure during PUT conflict drops records that now predate it` |
| Existing erasure, in-flight edit, account-switch and conflict regressions | `erasure on another device clears stale local edits rather than resurrecting them`; `edit while GET is pending survives and is committed`; `switching account during GET aborts without writing data or metadata`; `an edit during PUT stays dirty and is committed on the following sync` |

Executable browser evidence in `verification/mission27-hosted-functional-browser.mjs` (real Vite app, real engine HTTP API with SQLite `DocumentStore`, synthetic account; report `docs/mission27/evidence/mission27-browser-report.json`):

- `M27-02-setup-two-saved`: a signed-in device saves two scholarships and syncs them.
- `M27-02-erase-accepted`: the account is erased through the real engine API (`status=200`, `erasedAt` watermark returned).
- `M27-02-post-erasure-new-survives`: a new legitimate scholarship saved after the erasure survives a stale-browser reload and auto-sync against `erasedAt`; the server ends with only the new id.
- `M27-02-erased-not-resurrected`: previously erased ids are absent after post-erasure sync and after a later explicit sync.
- `M27-02-fresh-device-no-erased`: a fresh device sees only the post-erasure record and none of the erased records.
- Screenshots: `docs/mission27/evidence/screenshots/02-post-erasure-new-saved.png`, `03-fresh-device-after-erasure.png`.

## Residual boundaries and operational notes

- The engine protocol has no per-record tombstone history beyond the account `erasedAt` watermark, so attribution relies on the saving device's clock being sane relative to the server watermark. A device clock far behind can conservatively drop a legitimate post-erasure save (it is not resurrected; user can save again); a device clock far ahead could theoretically over-attribute an old local record. Fixing that class of clock-skew ambiguity requires a server-side erased-id ledger or signed watermark, which is outside Mission 27's restriction on modifying the active review backend. No such backend change was made.
- Local metadata changes are additive to the existing `bursyar:research-saved-sync:v1:account:<uid>` JSON object. Existing consumers ignore unknown fields, though rolling back to a pre-Mission-27 client would stop writing `addedAt` and would not provide post-erasure attribution.
- Clearing/deleting data continues to call `clearSavedResearch({clearSyncMeta: true})` for synced saves, removing local metadata and invalidating in-flight work through the epoch counter.
- No production or hosted review data was touched; all tests used temporary SQLite files and synthetic fixtures.
