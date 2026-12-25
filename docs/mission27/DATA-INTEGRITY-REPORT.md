# Mission 27 Data Integrity Report — Saved Scholarship Synchronization (M27-02)

## Scope and evidence basis

- Repository: `AfghanistanianHub/BursYar`
- Remediation branch: `work/mission27-hosted-functional-fixes`
- Starting branch base: `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` (PR #191, Mission 26 review-only authorization)
- Reviewed PR #190 head: `691bc002e412ad19a5eba8ce337f627cccdd4911`
- Target release candidate / draft PR #192 base: `mission24/functional-remediation`
- Verified Mission 27 HEAD before this M27-02 redesign: `19b82fed95a28d3d782e18dc6b5892670b9b92f8` (all seven GitHub CI jobs passed)
- Mission 26 Antigravity evidence reviewed from branch `audit/mission26-hosted-acceptance`, commit `9e831f03c937c578bb612c9c826aa3dd368a393d`, path `docs/mission26/`: `DEFECT-REGISTER.md`, `HOSTED-ACCEPTANCE.md`, `PDF-VERIFICATION.md`, `AUTHENTICATION-RESULTS.md`, `PERSISTENCE-PROOF.md`, and `STUDENT-JOURNEY.md`. Defect-to-fix reconciliation is in `DEFECT-CLOSURE.md`.

No server schema, engine route, Firestore rule, Firebase claim, authorization boundary, eligibility policy gate, or hosting setting was changed. In particular, `engine/documents.js` is untouched. The saved-scholarship protocol (`GET /api/saved-scholarships`, `PUT /api/saved-scholarships` with optimistic `version`, `requestId`, and the account erasure watermark `erasedAt`) is unchanged.

## Server protocol review: no change required

The existing server contract already provides the authority needed for safe reconciliation:

- `GET /api/saved-scholarships` returns the account's current visible ids, row `version`, `updatedAt`, and the server-authored account erasure watermark `erasedAt` (or `null`).
- `PUT /api/saved-scholarships` requires the current `version`, a stable `requestId`, the target id list, and the exact current `erasedAt` watermark (omitted only when the account has never been erased). A stale `version` or mismatched `erasedAt` is rejected with a conflict.

That is sufficient for a client-side design that never trusts device wall-clock time:

- Automatic synchronization never writes local ids that are missing from server-visible ids while an erasure watermark is unacknowledged.
- The only way to push such ids is an explicit, localized user choice bound to the exact `erasedAt` value the student was shown.
- A stale watermark is rejected by the server; a newer erasure invalidates the earlier choice and asks again.
- Discarding local records performs no server write.

Because no server protocol or schema change is needed, there is no backend proposal awaiting owner review. The original Mission 26 D02 suggestion (comparing local update timestamps to `erasedAt`) was deliberately not used; it cannot distinguish a clock-skewed device's pre-erasure save from a post-erasure save and could silently drop legitimate records or over-attribute old ones.

## Failure mode in the baseline

When an account was erased, the server reset the saved-scholarship row and recorded a new `erasedAt` watermark. A device that had not yet observed that erasure still held its local saved list and sync metadata. The earlier Mission 27 revision attributed local saves by a per-id device timestamp (`addedAt`) versus `erasedAt`; that left a clock-skew ambiguity (a clock ahead could over-attribute old records; a clock behind could silently drop legitimate new saves). The even earlier baseline could merge a stale dirty list back into the server, resurrecting erased records, while a blind drop would silently lose legitimate post-erasure saves. The redesigned mechanism removes device-clock attribution entirely.

## Remediation design (client-side only)

Implemented in `src/saved-sync.js`, `src/research-explorer.js`, `src/student-dashboard.js`, `src/dashboard-copy.js`, and `src/student-dashboard.css`.

### 1. Server-authoritative acknowledgement, no wall-clock proof

- Per-account metadata (`bursyar:research-saved-sync:v1:account:<uid>`) is `{base, version, updatedAt, dirty, requestId, erasedAt, reconcile}`.
- `erasedAt` is the server erasure generation this device has **acknowledged**. It changes only after the client has safely settled against a server response for that exact watermark.
- `recordSavedLocalChange(storage, accountId, {added, removed})` marks the list dirty and rotates `requestId`; it stores no device timestamp. The `added`/`removed` arguments remain accepted for caller compatibility only.
- Legacy metadata containing `addedAt` or malformed/unknown marker fields is sanitized on load: timestamps are ignored, and only a valid `reconcile: {action: 'keep', erasedAt, ids}` marker (exact watermark plus the confirmed local-id snapshot) is retained. `Date.parse` is used only to validate that a stored/server watermark is a parseable timestamp, never to compare local edits to server time.

### 2. Unacknowledged erasure pauses for explicit user intent

After each `GET` (and after re-reading local state and metadata so in-flight edits are included):

- `unacknowledgedErase = !!remote.erasedAt && meta.erasedAt !== remote.erasedAt`.
- If true, the client computes `ambiguous = local ids not present in server-visible ids`.
- If `ambiguous` is non-empty and there is no valid decision for this exact watermark, `syncSavedScholarships` returns `{status: 'needsConfirmation', reason: 'erasure', ids, erasedAt, remoteIds, pushed: false, pulled: false}` **before any local list write, metadata write, or PUT**.
- If the local list is already contained in server-visible ids, settling cannot lose a local-only save or resurrect an erased record, so the device acknowledges the watermark and adopts the server view without asking.
- A decision or retry marker is valid only when its `erasedAt === remote.erasedAt` **and** its confirmed `ids` snapshot equals the current local saved list. A decision/marker for an older watermark or for a different local list is ignored and sync returns a fresh `needsConfirmation` with the current ids. Thus a save made between the prompt and the click, or while a discard/keep request is in flight, is never silently discarded or pushed unreviewed.

### 3. Explicit choices are localized, watermark-bound, and non-automatic

`src/student-dashboard.js` renders a `.dashboard-saved-reconcile` panel when `lastSavedSync` reports `needsConfirmation`:

- It shows a localized title, server erasure date, and localized keep/discard descriptions and buttons. Copy exists in English, Persian/Dari (`fa`), and Pashto (`ps`) in `src/dashboard-copy.js` (`savedReconcileTitle`, `savedReconcileBody`, `savedReconcileKeep`, `savedReconcileKeepNote`, `savedReconcileDiscard`, `savedReconcileDiscardNote`).
- While confirmation is pending, the normal Sync and Clear saved controls are hidden; the local saved list remains visible and unchanged. Buttons are disabled while the chosen request runs and keyboard focus is preserved across re-render.
- **Keep and sync to my account** (`keep`) first persists `reconcile: {action: 'keep', erasedAt, ids}` for that exact server watermark and confirmed local-id snapshot, then merges with `base = null` (union of server-visible ids and the chosen local ids) and pushes with the server's exact `erasedAt`. The copy explicitly warns that records from before the erasure may return if kept. On a successful response, the marker is cleared and `erasedAt` is acknowledged. On failure, the marker and dirty local list remain for a safe retry only when the local list still equals the confirmed snapshot; if a new local save appears before the retry, sync re-prompts with the updated snapshot instead of pushing it unreviewed.
- **Discard local saved scholarships** (`discard`) writes no server data. It is accepted only for the exact server watermark and the unchanged local snapshot the student saw; it then settles the local list to the current server-visible ids, records the acknowledgement, and clears the marker. If local storage write fails, local data and the previous acknowledgement remain unchanged and sync returns `needsConfirmation` immediately so the prompt stays visible.

### 4. Retries, conflicts, and concurrent work

- On `409 conflictError`, the client retries once, re-reading remote state and metadata. A newer erasure watermark invalidates the earlier confirmation and returns a fresh `needsConfirmation` for the new watermark; nothing is silently resurrected.
- A background or ordinary dirty PUT that races an erasure receives a conflict on retry, re-reads the watermark, and pauses for confirmation before writing local-only ids.
- Local edits made during a GET are included after the response. If the local list differs from a pending keep/discard snapshot, the accepted choice is rejected and a fresh `needsConfirmation` is returned with the current list; nothing is written. Local edits made during a confirmed keep PUT are preserved: when the PUT response returns, the client detects the changed request marker/local list, settles against the committed result with `dirty: true`, and merges the new edit on the next serialized sync (the watermark is then acknowledged, so the new save is a normal post-erasure save).
- Failed GET or failed discard write leaves local state untouched and keeps/returns the confirmation prompt; a failed keep PUT keeps the exact-watermark + exact-snapshot marker for retry. Account/session epoch checks abort in-flight GET/PUT work on account switch or sign-out without writing data or metadata. Concurrent syncs remain serialized per account.

### 5. Fresh devices and acknowledged generations

- A fresh device with empty local storage auto-acknowledges the server `erasedAt` without writing anything. A save made afterward is now part of the current acknowledged generation and syncs normally under the existing three-way merge with `erasedAt` sent on every write.
- A fresh device holding an offline save made before it ever reached the server cannot attribute that save to the pre- or post-erasure generation. On its first sync against an erasure it sees `ambiguous` ids and asks for explicit keep/discard rather than silently dropping or automatically resurrecting them.
- A stale device that saved before the erasure and/or offline after the erasure gets the same explicit prompt; the stale local list is preserved until the student chooses.

## Executable test matrix

`tests/saved-sync-races.test.js` uses real `syncSavedScholarships` with in-memory storage and a server double applying the engine's exact version/erasedAt conflict contract. `tests/saved-sync.test.js` exercises the real HTTP route contract.

| Requirement | Test(s) | What is proven |
| --- | --- | --- |
| Device clocks ahead and behind server time | `device clocks ahead and behind server time never decide the erasure generation`; `legacy metadata is handled without trusting addedAt or unknown markers` | Future/past `addedAt` values and device timestamps do not suppress or cause reconciliation; acknowledged-generation saves with wrong clocks sync normally |
| Stale sessions and fresh devices | `fresh device acknowledges an empty erasure automatically and later saves use the acknowledged generation`; `fresh device with an offline post-erasure save waits for explicit keep before pushing`; `switching account during GET aborts without writing data or metadata`; browser M27-02 fresh-device checks | Fresh device auto-acknowledges safely; offline fresh save asks; in-flight stale responses cancel |
| Offline saves before and after erasure | `unacknowledged erasure pauses automatic sync and never resurrects stale local edits`; `fresh device with an offline post-erasure save waits for explicit keep before pushing`; browser M27-02 stale-device save after erase | Local-only pre/post-erasure ids pause with zero writes until explicit choice |
| Multiple devices | `multiple devices converge after erasure: no silent loss, no automatic resurrection` | Device A acknowledges and saves post-erasure id; stale B is prompted and can discard; fresh C can explicitly keep; all converge without automatic resurrection |
| Concurrent erasure and synchronization | `a newer erasure during a confirmed keep PUT requires new confirmation and blocks resurrection`; `erasure racing an ordinary dirty PUT stops the write and asks before any resurrection`; `a local save during an explicit keep PUT survives and commits on the next sync`; `a local save during a discard GET is preserved and requires fresh confirmation`; `a local change after the prompt requires fresh confirmation before keep or discard`; `edit while GET is pending survives and is committed` | Newer watermark or changed local list invalidates consent; racing PUT stops at conflict; saves during discard GET or between prompt and click are never silently dropped; in-flight local edits survive GET/PUT |
| Failed requests and retries | `failed keep retry reuses the exact snapshot marker and re-prompts after a new local save`; `failed GET and failed discard write leave local state untouched and ask again`; `syncSavedScholarships pulls, merges, retries 409 conflicts, and isolates accounts` | Unchanged failed keep retries with the exact marker; a new local save invalidates the stale snapshot and re-prompts; failed GET/discard write keeps the prompt and changes nothing; 409 retry path works |
| Account switching | `switching account during GET aborts without writing data or metadata`; `account switching and per-account metadata isolate explicit decisions`; HTTP route isolation | Account switch during GET/PUT aborts; per-account saved lists and decisions stay isolated |
| Legacy local metadata | `legacy metadata is handled without trusting addedAt or unknown markers` | Future `addedAt`, unknown marker actions, keep markers without an id snapshot, and malformed metadata are ignored safely; plain legacy metadata still merges |
| Prevention of deleted-data resurrection | `unacknowledged erasure pauses automatic sync and never resurrects stale local edits`; `multiple devices converge after erasure: no silent loss, no automatic resurrection`; `a newer erasure during a confirmed keep PUT requires new confirmation and blocks resurrection`; `erasure racing an ordinary dirty PUT stops the write and asks before any resurrection`; browser M27-02 checks | No PUT occurs without explicit current-watermark keep; discard never writes; server stays empty before choice; erased ids only return after explicit keep |
| Normal merge and local subset | `mergeSavedIds unions on first sync and respects three-way additions and removals`; `a local list already contained in remote visible ids settles without asking`; `HTTP /api/saved-scholarships enforces pilot auth, CAS, idempotency, isolation, export, and erase` | Ordinary merge semantics and server CAS/watermark enforcement are preserved |

Additional executable pins in `tests/mission27-regressions.test.js` check EN/FA/PS reconcile copy parity, `{date}`, RTL/localization (no `پوهنتون` in FA), explicit keep/discard controls, `syncButton.hidden = !account || !!reconcile`, the confirmation option wiring including the exact `ids` snapshot, and that `src/saved-sync.js` has no `addedAt` or `Date.now()`/`new Date()` device-time logic.

Executable browser evidence in `verification/mission27-hosted-functional-browser.mjs` (real Vite app, real engine HTTP API with SQLite `DocumentStore`, synthetic account; report `docs/mission27/evidence/mission27-browser-report.json`) passed **61 checks with 16 screenshots**:

- `M27-02-setup-two-saved`: a signed-in stale device saves two scholarships and syncs them.
- `M27-02-erase-accepted`: the account is erased through the real engine API (`status=200`, `erasedAt` watermark returned).
- `M27-02-prompt-before-any-write`: after saving another scholarship and reloading Saved, the confirmation panel appears while the server still has `[]`; the Sync button is hidden; all three local rows remain visible for choice.
- `M27-02-local-list-preserved-for-choice`: the local Chevening, Gates Cambridge, and NYU Abu Dhabi rows are all shown while confirmation is pending.
- `M27-02-explicit-keep-syncs-local-list`: clicking the localized Keep button pushes exactly those three ids with the current watermark; the prompt clears.
- `M27-02-fresh-erase-setup` and `M27-02-fresh-post-erasure-save-syncs`: a fresh device auto-acknowledges a prior erasure, then saves and syncs only NYU Abu Dhabi with no old rows and no prompt.
- `M27-02-prompt-fa-rtl` and `M27-02-discard-not-written-before-choice`: a Persian RTL stale device shows the localized prompt/buttons (16px choice gap) with the server still empty and two local rows intact.
- `M27-02-explicit-discard-clears-local-only`: clicking Discard clears local storage and the list while the server stays erased/empty.
- `M27-02-no-errors` / `M27-02-discard-no-errors`: no console/page errors or external writes.

Screenshots: `docs/mission27/evidence/screenshots/02-erasure-confirmation.png`, `02b-explicit-keep-synced.png`, `02c-erasure-confirmation-fa.png`, `03-fresh-device-after-erasure.png`.

## Residual boundaries and operational notes

- The explicit confirmation prompt is the intended boundary for ambiguous offline records: the student sees the server erasure date, the preserved local list, and localized keep/discard explanations; their choice is bound to that exact list snapshot and erasure watermark. Keeping may restore pre-erasure records **only** after that explicit warning; discarding never changes the server. A newer erasure or a changed local list always re-prompts.
- No server-side erased-id ledger or protocol change is needed for these guarantees and none was made.
- Local metadata is additive (`erasedAt` acknowledgement and `reconcile` marker); unknown fields are ignored by older readers, though rolling back to a pre-redesign client would restore its older semantics (including the clock-skew caveat).
- Clearing/deleting data continues to call `clearSavedResearch({clearSyncMeta: true})` for synced saves, removing local metadata and invalidating in-flight work through the epoch counter.
- New EN/FA/PS confirmation copy is recorded for Mission 31 review in `INTEGRATION-HANDOFF.md`; Mission 31 review state was not modified. No production or hosted review data was touched; all tests used temporary SQLite files and synthetic fixtures.
