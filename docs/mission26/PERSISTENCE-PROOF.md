# Mission 26 — Persistent Storage & Account Isolation Proof

Date: 2026-12-22 (UTC)  
Review backend service: `bursyar-release-review` (`https://bursyar-release-review.onrender.com`)  
Backend commit: `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` (PR #191)  
Controlled restart Render deployment: `dep-dcldfel9fdbs73f0csig` (LIVE, completed `2026-12-22T20:05:43.952996Z`)  
Persistent disk & SQLite scope: `/var/data/bursyar-review/documents.sqlite`, `BURSYAR_STORAGE_SCOPE=review` (`/health` reports `documentStorage: { available: true, persistence: "sqlite", scope: "review" }`)  
Synthetic accounts tested (review-only server allowlist `BURSYAR_REVIEW_PILOT_UIDS_JSON`; zero Firebase custom claims):
- **Account A:** `landetava+bursyar-m26-a@gmail.com` — UID `X6gYmcFGbRNl3nBK39QrprAsE2w1`
- **Account B:** `landetava+bursyar-m26-b@gmail.com` — UID `tgNpXKlbkgMdUGtxeN7zrBE83Zr1`

---

## Executive Persistence Verdict

- **Server-side persistent SQLite storage on `/var/data`:** **PASS.** All four synthetic record types survived complete browser closure, fresh browser sign-in, and a controlled Render service restart (`dep-dcldfel9fdbs73f0csig`) with exact SHA-256 text parity.
- **Bidirectional two-account isolation & erasure isolation:** **PASS.** Zero cross-account visibility or mutation across documents, profiles, assessments, plans, saved scholarships, exports, and erasures.
- **Client-side Saved Scholarships sync (`src/student-dashboard.js`, `src/saved-sync.js`):** **FAIL (`M26-D01`, `M26-D02` — P1).** Two real client-side bugs can prevent newly saved scholarships from syncing to the server unless the user first visits Assessments and settles a prior `erasedAt` watermark.

---

## 1. Pre-Restart vs. Post-Restart Byte-for-Byte Survival Proof (Account A)

Before the owner-authorized restart of `bursyar-release-review`, Account A saved four synthetic record types through the real browser UI to `/var/data/bursyar-review/documents.sqlite`, verified them across full Chromium process close/reopen (`keep-signed-in`) and sign-out → fresh browser sign-in, and recorded the exact pre-restart manifest ([m26_expected_pre_restart.json](evidence/raw/m26_expected_pre_restart.json)).

After Render deployment `dep-dcldfel9fdbs73f0csig` completed (`2026-12-22T20:05:43.952996Z`), fresh tokens and a fresh Chromium session verified every record:

| Record Type | Pre-Restart Recorded Value (`2026-12-22T19:04Z`) | Post-Restart Verified Value (`2026-12-22T20:13Z`, `dep-dcldfel9fdbs73f0csig`) | Status |
| --- | --- | --- | --- |
| **Saved 6-page PDF document** | ID `c1a5b09b-0fe5-4bed-86a5-c5b156d9bdb6`, `pageCount: 6`, text SHA-256 `90a10fc35ee5dbc55ebb3e155bfc0e25b5ff85c939962d3e9688f06aa72aa354` | ID `c1a5b09b-0fe5-4bed-86a5-c5b156d9bdb6`, `pageCount: 6`, **exact SHA-256 match** `90a10fc35ee5dbc55ebb3e155bfc0e25b5ff85c939962d3e9688f06aa72aa354`; reopened in fresh Chromium UI (`PDF: 6 pages · extracted 6 (text layer)`) | **PASS** |
| **Academic profile** | `degree: "bachelor"`, `gpa: { gpa: 3.6, scale: 4 }` (`user_declared` / `not_verified`), `targetDegree: "master"` | `degree: "bachelor"`, `gpa: { gpa: 3.6, scale: 4 }`, `targetDegree: "master"` (API & fresh UI verified) | **PASS** |
| **Saved scholarship** | `["chevening-2027"]` (`version: 1`) | `["chevening-2027"]` (`version: 1`, API & fresh UI verified) | **PASS** |
| **Action plan & completed task** | Plan `oxford-clarendon-exclusions`, task `task-b57ecd1b-6d66-4cd5-99c8-12b97182d359` (`"M26 Synthetic Transcript Verification Task"`, `state: "done"`) | Plan `oxford-clarendon-exclusions`, task `task-b57ecd1b-6d66-4cd5-99c8-12b97182d359` (`state: "done"`, API & fresh UI verified) | **PASS** |
| **Data export (`GET /api/export`)** | Keys: `['profile', 'documents', 'plans', 'savedScholarships', 'issuerAuthenticated']`, `issuerAuthenticated: false` | Exact same keys & values, `issuerAuthenticated: false` | **PASS** |

Browser closure & recovery sequence:
1. **Browser close → reopen persistent Chromium profile (`keep-signed-in`):** Restored signed-in session automatically at both `/#dashboard` and `/#top` (`firebaseLocalStorageDb` + `bursyar:keep-signed-in=true`) and rendered saved scholarship + completed task ([m26-persist-01-browser-reopen-keep-signed-in.png](evidence/screenshots/m26-persist-01-browser-reopen-keep-signed-in.png)). — **PASS**
2. **Sign-out → close browser → fresh clean browser context → sign-in again (pre-restart):** Recovered all 4 records cleanly with 0 console/page errors ([m26-persist-02-fresh-browser-signin-recovery.png](evidence/screenshots/m26-persist-02-fresh-browser-signin-recovery.png)). — **PASS**
3. **Controlled Render restart (`dep-dcldfel9fdbs73f0csig`) → fresh browser sign-in:** Recovered all 4 records cleanly with 0 console/page errors ([m26-persist-03-post-restart-recovery.png](evidence/screenshots/m26-persist-03-post-restart-recovery.png)). — **PASS**

---

## 2. Strict Two-Account Isolation Proof (Account A vs. Account B)

After Account B (`tgNpXKlbkgMdUGtxeN7zrBE83Zr1`) was added to `BURSYAR_REVIEW_PILOT_UIDS_JSON`:

| Isolation Check | Expected | Observed Live Result | Status |
| --- | --- | --- | --- |
| Account B lists/reads/reviews/deletes Account A's persisted records | Empty lists; `404` on A's document ID | `GET /api/documents` → `[]`; `GET /api/documents/{A_doc}` → `404`; `POST .../review` → `404`; `DELETE .../documents/{A_doc}` → `404`; `GET /api/profile` → `{}`; `GET /api/saved-scholarships` → `ids: []`; `GET /api/plans` → `plans: []`; `GET /api/export` → empty | **PASS** |
| Both accounts concurrently store distinct documents, profiles, saved scholarships, and plans | Independent writes succeed (`200`/`201`) | Account A: `bachelor` → `master`, `chevening-2027`, `oxford-clarendon-exclusions`, doc A (`200`/`201`). Account B: `secondary` → `bachelor`, `daad-development-related-2027`, `sfu-communication-phd-2027`, doc B (`200`/`201`). | **PASS** |
| Cross-account read & delete attempts (A→B and B→A) | `404` for documents; distinct exports & assessments | `GET` and `DELETE` on other account's document ID returned `404` in both directions; `GET /api/export` returned strictly each owner's own 4 record types; `POST /api/evaluate` evaluated per-owner profile with `summary: "unknown"`. | **PASS** |
| Erasure boundary (`DELETE /api/erase` on Account B only) | Account B emptied; Account A untouched | Account B export/docs/profile/plans/saved all empty; Account A retained its document, profile (`targetDegree: "master"`), saved scholarship (`chevening-2027`), and plan intact. | **PASS** |
| Production isolation (read-only `GET /api/me` on `bursyar-api.onrender.com`) | Both synthetic accounts `enrolled: false` | Account A → `enrolled: false` (`closed_pilot`); Account B → `enrolled: false` (`closed_pilot`); preview origin rejected `403` on production. | **PASS** |

---

## 3. Synthetic Data Cleanup Verification

1. Executed `DELETE /api/erase` on both Account A and Account B (`200 {"deleted": true}`).
2. Verified both accounts return empty state across all endpoints (`GET /api/documents` → `[]`, `GET /api/profile` → `{}`, `GET /api/saved-scholarships` → `ids: []`, `GET /api/plans` → 0 active plans, `GET /api/export` → `documents: [], plans: [], profile: {}`, no `savedScholarships`).
3. Deleted the temporary local synthetic credential file from the sandbox.
4. **Owner action requested:** Remove UIDs `X6gYmcFGbRNl3nBK39QrprAsE2w1` and `tgNpXKlbkgMdUGtxeN7zrBE83Zr1` from `BURSYAR_REVIEW_PILOT_UIDS_JSON` on `bursyar-release-review`.

---

## 4. Client-Side Saved-Scholarship Sync Defects Discovered During Persistence Testing

- **`M26-D01` (P1):** Visiting `#dashboard/saved` without first visiting `#dashboard/assessments` leaves `accountId()` as `null`, hides `[data-saved-sync]`, and skips `autoSavedSync` — saved scholarships stay local-only and do not persist across browsers/devices.
- **`M26-D02` (P1):** After a prior `DELETE /api/erase`, saving a scholarship on a fresh browser/device before syncing triggers `src/saved-sync.js:159` (`remote.erasedAt !== meta.erasedAt`), which silently overwrites `localStorage` with `[]` without sending `PUT /api/saved-scholarships`.

See [DEFECT-REGISTER.md](DEFECT-REGISTER.md) for full reproduction steps, root causes, and fixes.

---

## Sanitized Raw Evidence

- Pre-restart manifest: [evidence/raw/m26_expected_pre_restart.json](evidence/raw/m26_expected_pre_restart.json)
- Pre-restart browser close/reopen & defect repro: [evidence/raw/m26_persistence_pre_restart_results.json](evidence/raw/m26_persistence_pre_restart_results.json)
- Post-restart survival & direct SSO check: [evidence/raw/m26_post_restart_and_isolation.json](evidence/raw/m26_post_restart_and_isolation.json)
- Full 4-type bidirectional isolation & final cleanup: [evidence/raw/m26_full_isolation_and_cleanup.json](evidence/raw/m26_full_isolation_and_cleanup.json)
