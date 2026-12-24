# Mission 28 — Persistence & Data Integrity Proof

Date: 2026-12-24 (UTC)
Candidate SHA: `7269ecca44bbe1adf7513447f9b508fc5468906b` (implementation `d0fcdb631be8dd233d48211b73e617a9e8aadb73`)
Review Backend: `bursyar-release-review` (`https://bursyar-release-review.onrender.com`, commit `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`)
Storage Configuration: `BURSYAR_STORAGE_SCOPE=review`, persistent Render disk `/var/data` (`/var/data/bursyar-review/documents.sqlite`)
Synthetic Account Verified: Account A (`5ba3ISR8SAOGxtC7Qix5Y1er1e33`)

---

## 1. Byte-for-Byte Survival Across Owner-Approved Controlled Render Restart

All four synthetic data types were written to live `bursyar-release-review` at `2026-12-24T01:24:25Z` (`evidence/raw/pre-restart-snapshot.json`). The owner executed the approved controlled restart of `bursyar-release-review` via Render Dashboard and confirmed the service returned `LIVE`. Post-restart reads were executed at `2026-12-24T02:58:14Z` (`evidence/raw/post-restart-verification.json`) via both direct live API and a fresh headless Chromium session (`evidence/screenshots/m28-13-post-restart-verified.png`):

| Record Type | Pre-Restart Recorded Value | Post-Restart Verified Value | Result |
| --- | --- | --- | --- |
| **1. Saved 6-Page PDF Document** | ID `1284d7d7-a799-485f-8421-2bf117868612`<br>SHA-256: `84ace37da56d375d5d27163ff0df861d443afc90499f6d1a1fd49c80e7cd7217` | ID `1284d7d7-a799-485f-8421-2bf117868612`<br>SHA-256: `84ace37da56d375d5d27163ff0df861d443afc90499f6d1a1fd49c80e7cd7217` | **PASS (Exact Byte-for-Byte Match)** |
| **2. Academic Profile** | `targetDegree: "master"` (`origin: "user_declared"`, `verificationStatus: "not_verified"`, `reviewStatus: "confirmed_by_user"`) | `targetDegree: "master"` (exact match in API & `#profile-targetDegree` UI) | **PASS** |
| **3. Saved Scholarships** | `["chevening-2027", "gates-cambridge-2027"]` (`version: 1`, `updatedAt: 2026-12-24T01:24:20.688Z`) | `["chevening-2027", "gates-cambridge-2027"]` (`version: 1`, `savedCount: 2` in UI) | **PASS** |
| **4. Application Plan & Student Task** | Task `task-b8eca46e-d303-4ebc-9f04-831afbdf1e29` (`"Mission 28 Pre-Restart Persistence Task"`, `state: "done"`) | Task `task-b8eca46e-d303-4ebc-9f04-831afbdf1e29` (`state: "done"` in API & UI) | **PASS** |
| **Post-Restart Authorization Boundary** | Account B (`kz9fuoHsmJUDiq6HJQbjeQCgrAq1`) unenrolled | `/api/me` → `enrolled: false`; `GET /api/documents` → `403 account_not_enrolled` | **PASS** |

![Post-Restart Verified Recovery](evidence/screenshots/m28-13-post-restart-verified.png)

---

## 2. Browser-Process Close / Reopen & Cross-Device Synchronization

| Check | Outcome | Verified Evidence |
| --- | --- | --- |
| Full browser reload (`page.reload()`) | **PASS** | Restored session, plan, and completed student task in `1537.5 ms` (`evidence/raw/suite1-auth-journey.json`). |
| Complete Chromium process termination & fresh process sign-in | **PASS** | Closed Chromium Process 1 completely, launched Chromium Process 2, signed into Account A, verified saved scholarships (`2`), edited 6-page document reopen (`287.1 ms`), completed task (`done`), and profile (`master`) (`evidence/screenshots/m28-12-browser2-recovery-verified.png`). |
| Cross-device synchronization (Browser Context 1 → Browser Context 2) | **PASS** | Context 1 saved and synced `["chevening-2027", "gates-cambridge-2027"]`; independent Context 2 signed in and immediately converged to both saved scholarships (`evidence/raw/suite4-persistence-reconcile.json`, `rec-02`). |

---

## 3. Mission 27 Erasure Reconciliation Verification (Live Render Watermark)

All Mission 27 saved-scholarship reconciliation behaviors were exercised live against `bursyar-release-review` (`evidence/raw/suite4-persistence-reconcile.json`, `evidence/raw/m28-d02-cross-tab-repro.json`):

| Scenario | Outcome | Observed Behavior |
| --- | --- | --- |
| Fresh empty device auto-acknowledges prior erasure | **PASS** | Empty browser automatically acknowledged initial `erasedAt` without showing a spurious prompt (`rec-01`). |
| Server watermark detection + zero writes before confirmation | **PASS** | After `DELETE /api/erase` (`erasedAt: 2026-12-24T01:19:55.480Z`), stale browser displayed `.dashboard-saved-reconcile`, hid Sync/Clear buttons, preserved all 3 local rows visibly, and issued **0 PUTs** (`serverIds: []`, `rec-04`). |
| No device-clock dependency | **PASS** | Skewing client `Date.now()` by `+30 days` did not suppress or alter server-watermark confirmation (`rec-04`). |
| Localized confirmation UI in EN, FA (RTL), and PS (RTL) | **PASS** | EN, FA (`۳ جدی ۱۴۰۵`), and PS (`۳ مرغومی ۱۴۰۵`) rendered localized server erasure dates, warnings, and Keep/Discard buttons with zero English text leakage (`rec-05`, `evidence/screenshots/m28-07a-erasure-reconcile-prompt-en.png`, `m28-rec-prompt-fa-rtl.png`, `m28-rec-prompt-ps-rtl.png`). |
| Explicit Discard (local-only, no resurrection) | **PASS** | Clicking Discard issued **0 PUTs**, cleared local storage, and left server empty (`[]`) with no resurrection (`rec-07`). |
| Transient `503` failure during Explicit Keep + clean retry | **PASS** | Injected `503` on `PUT /api/saved-scholarships` left both local rows intact (`serverIds: []`, zero silent loss, `rec-08`); retrying succeeded and synced both IDs (`rec-09`). |
| Newer server erasure during pending confirmation | **PASS** | Triggering a newer `DELETE /api/erase` while an older prompt was open caused Keep on the stale prompt to fail conflict check and **re-prompt** with `serverIds: []` (resurrection blocked, `rec-10`). |
| **Concurrent cross-tab save during pending confirmation (`M28-D02`)** | **FAIL (`M28-D02`, P1)** | With "Keep me signed in" enabled, saving `kaust-2027` in Tab 2 while Tab 1 held a pending 2-item prompt updated `localStorage` to 3 items, but clicking **Discard** in Tab 1 read its stale in-memory `saved` cache, did **not** re-prompt, and overwrote `localStorage` with `[]` — **silently deleting `kaust-2027`** (`evidence/raw/m28-d02-cross-tab-repro.json`). |

---

## 4. Evidence References

- [`evidence/raw/pre-restart-snapshot.json`](evidence/raw/pre-restart-snapshot.json)
- [`evidence/raw/post-restart-verification.json`](evidence/raw/post-restart-verification.json)
- [`evidence/raw/suite4-persistence-reconcile.json`](evidence/raw/suite4-persistence-reconcile.json)
- [`evidence/raw/m28-d02-cross-tab-repro.json`](evidence/raw/m28-d02-cross-tab-repro.json)
- Screenshots: `m28-07a-erasure-reconcile-prompt-en.png`, `m28-rec-prompt-fa-rtl.png`, `m28-rec-prompt-ps-rtl.png`, `m28-12-browser2-recovery-verified.png`, `m28-13-post-restart-verified.png`.
