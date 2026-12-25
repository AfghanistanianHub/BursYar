# Mission 33 — M28-D02 Data-Integrity Proof

Date: 2026-12-24 (UTC)
Defect: `M28-D02` (P1 — cross-tab saved-scholarship data loss during erasure confirmation)
Baseline: `7269ecca44bbe1adf7513447f9b508fc5468906b`
Final source commit: `4616510ad8a528826aea0991d2e5283b9dcb3aee`

---

## 1. Contract Implemented

1. **Cross-tab synchronization.** `src/research-explorer.js` listens for `storage` events on the active account's saved key (`bursyar:research-saved:v1:account:<uid>`) and saved-sync metadata key, refreshes from shared storage, and emits `bursyar:research-saved` plus a scoped `bursyar:research-saved-external` event. Other account keys are ignored.
2. **Authoritative reads.** `syncSavedScope()` always re-reads `loadResearchSaved(storage())` on every access; `getSavedResearchIds()` cannot return a stale in-memory list. The account epoch increments only when the active identity changes.
3. **Confirmation bound to the presented snapshot and server erasure watermark.** The existing Mission 27 `src/saved-sync.js` engine validates `{choice, erasedAt, ids}` against the authoritative local list and the server erasure watermark before any destructive or reconciliation write. `src/saved-sync.js` was not changed.
4. **Stale decisions invalidated and re-prompted.** When another tab adds or removes saved records while Tab 1 holds a prompt, clicking the old Discard or Keep is rejected without a server write; Tab 1 re-binds to the current list and re-prompts instead of silently discarding or syncing the old snapshot.
5. **No resurrection of erased data.** After a server erasure, a later server erasure during a pending confirmation still blocks a stale Keep; the prompt is rebound to the new watermark and explicit confirmation is required again.
6. **Failure safety.** Failed `GET` or `PUT` saved-sync requests preserve local rows and reconcile state; retry succeeds against the same watermark without data loss.
7. **Account isolation.** Each identity uses its own scoped saved key and sync key; switching accounts on the dashboard shows only that account's list, clears pending reconcile state for the previous account, and preserves the old account's records. Two tabs with different active identities do not read or sync each other's state to the server.
8. **No device wall-clock dependency and no silent conflict resolution.** Reconciliation uses the server watermark and snapshot equality only; ambiguous or changed state re-prompts.
9. **Lifecycle.** Saved state survives reload and full browser restart; a fresh browser without local records does not show a stale prompt.

### Accessibility fix coupled to the prompt

When the erasure prompt appears dynamically, or its account/watermark/snapshot key changes after an external update, `src/student-dashboard.js` moves focus to `#dashboard-saved-reconcile-title` (`tabindex="-1"`, `preventScroll: true`). Unchanged renders keep the existing focus-restoration behavior; leaving the saved view or switching accounts resets the key. Keyboard Tab order from the heading is Keep then Discard. This is an automated/keyboard fix; manual screen-reader verification (`M26-B04`) is still required.

---

## 2. Baseline Reproduction (before fix)

The final two-tab regression script was run against the untouched baseline tree extracted from `7269ecc` (`/tmp/m33-baseline`, new verification scripts copied in, same `node_modules`).

- Command: `MISSION33_TWO_TAB_REPORT=... node verification/mission33-two-tab-browser.mjs`
- Result: **exit 1; 53 checks, 34 pass, 19 fail**.
- Raw report: [`evidence/raw/m28-d02-baseline-two-tab.json`](evidence/raw/m28-d02-baseline-two-tab.json)
- Baseline screenshot: [`evidence/screenshots/baseline-en-after-stale-discard.png`](evidence/screenshots/baseline-en-after-stale-discard.png)

Representative failures (all three locales reproduce the data loss):

| Baseline failing check | Observed detail |
| --- | --- |
| `M28-D02-en-stale-discard-reprompts` | `local=[] prompt=false rows=0` — the third record saved in Tab 2 was silently deleted and no re-prompt appeared |
| `M28-D02-fa-stale-discard-reprompts` | `local=[] prompt=false rows=0` |
| `M28-D02-ps-stale-discard-reprompts` | `local=[] prompt=false rows=0` |
| `M28-D02-en-prompt-auto-focus` | `{"id":"","tag":"BODY"}` — focus never moved to the prompt heading |
| `M28-D02-keep-stale-reprompts` | `local=[chevening-2027,gates-cambridge-2027,kaust-2027] prompt=false rows=2` — stale Keep did not pick up the newer list |
| `M28-D02-keep-stale-no-server-write` | stale server echo `ids=[chevening-2027,gates-cambridge-2027]` instead of rejecting the stale snapshot |
| `M28-D02-mixed-scenario-error` | timeout waiting for the Keep button because no re-prompt/cross-tab sync occurred |

Mission 28's independent raw reproduction record is preserved at [`evidence/raw/mission28-d02-cross-tab-repro.json`](evidence/raw/mission28-d02-cross-tab-repro.json): `lsBeforeDiscard` contained `kaust-2027`, `lsAfterDiscard` was empty, `kaustSavedInTab2` was true, `kaustSilentlyLostAfterTab1Discard` was true, and `tab1Reprompted` was false.

---

## 3. Fixed Verification (after fix)

- Command: `npm run test:mission33-two-tab` (`node verification/mission33-two-tab-browser.mjs`)
- Result: **exit 0; 54/54 checks pass; 3 screenshots**.
- Raw report: [`evidence/raw/m28-d02-fixed-two-tab.json`](evidence/raw/m28-d02-fixed-two-tab.json)
- Reprompt screenshots: EN [`m33-en-reprompt-after-tab2-save.png`](evidence/screenshots/m33-en-reprompt-after-tab2-save.png), FA [`m33-fa-reprompt-after-tab2-save.png`](evidence/screenshots/m33-fa-reprompt-after-tab2-save.png), PS [`m33-ps-reprompt-after-tab2-save.png`](evidence/screenshots/m33-ps-reprompt-after-tab2-save.png).

The script uses a real Vite app, real engine HTTP API and SQLite `DocumentStore`, and only mocks identity/capability. A held `GET /api/saved-scholarships` route gate makes the stale-snapshot race deterministic.

### Scenario coverage in the fixed run

| Scenario | Coverage | Checks |
| --- | --- | --- |
| A — Stale Discard | EN/FA/PS at 320–1280 views; Tab 2 saves `kaust-2027` during Tab 1 prompt; stored GET holds to make Tab 1 stale; old Discard rejected, local list keeps all 3, no server write, prompt re-binds, heading auto-focuses, fresh Discard clears local rows without touching server `erasedAt`, reload shows empty synced state without prompt | 24 locale checks (`8 × EN/FA/PS`) |
| B — Stale Keep | Tab 2 adds `kaust-2027`; stale Keep rejected with no server write; fresh Keep syncs all 3 IDs with the server erasure watermark; reload preserves all 3 | 6 checks |
| C — Mixed concurrent add/remove | Tab 2 removes one and adds another while prompt is pending; stale Discard rejected, no server write; fresh Keep syncs exact current list | 5 checks |
| D — Server erasure during pending confirmation | Server watermark advances while local list is held; stale Keep cannot resurrect data; prompt re-binds to new watermark; explicit Keep after re-confirmation carries the new watermark | 5 checks |
| E — Failed requests and retry | Injected failed GET and failed PUT preserve local rows; retry succeeds | 4 checks |
| F — Persistent profile restart | Saved local state survives full browser-context close/reopen; stale action cannot lose rows; fresh Discard is safe | 2 checks |
| G — Different identities and account switching | Two tabs with different active identities keep separate storage, UI and server writes; switching account shows its own list, preserves the previous account, restores on switch-back, and clears pending reconcile state | 5 checks |
| Errors | Zero unexpected page errors in all scenarios | 3 checks |

Total: 54 checks, 0 failures.

---

## 4. Additional Regression Evidence

- `npm run test:mission27-browser`: exit 0, **67 checks, 17 screenshots** — Mission 27 hosted-functional semantics (snapshot binding, server erasure watermark, 503 retry) remain intact.
- `npm run test:mission31-browser`: exit 0, **42 checks** at 320 px in EN/FA/PS — prompt fits, no horizontal overflow, two accessible buttons, auto-focus heading, Keep→Discard Tab order, visible focus ring.
- `npm test`: exit 0, **1281 tests / 1276 pass / 0 fail / 5 skipped** (includes 15 Mission 33 unit tests covering fresh reads, storage events, account isolation, stale Discard/Keep re-prompt and cross-tab guard state).
- `npm run test:browser`: exit 0, **15 cases** across EN/FA/PS in 300 s.
- Full final-source-tree CI on `4616510ad8a528826aea0991d2e5283b9dcb3aee` passed all seven `BursYar web checks` jobs; identifiers are in [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md#5-github-actions-ci).

No unexpected data loss was observed in any fixed scenario: the only destructive operations are explicit fresh choices bound to the exact current snapshot and server watermark.
