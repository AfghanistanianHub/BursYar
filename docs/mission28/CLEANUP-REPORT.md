# Mission 28 — Cleanup & Revocation Report

Date: 2026-12-24 (UTC)
Synthetic Accounts Used:
- Account A: `landetava+bursyar-m28-a@gmail.com` (UID `5ba3ISR8SAOGxtC7Qix5Y1er1e33`)
- Account B: `landetava+bursyar-m28-b@gmail.com` (UID `kz9fuoHsmJUDiq6HJQbjeQCgrAq1`)

Raw Cleanup Evidence: [`evidence/raw/cleanup-verification.json`](evidence/raw/cleanup-verification.json)

---

## 1. Synthetic Review Data Cleanup — COMPLETED & VERIFIED LIVE

Immediately after verifying byte-for-byte survival of all four seeded records across the approved Render restart (`2026-12-24T02:58:14Z`), Account A's synthetic review data was erased via `DELETE https://bursyar-release-review.onrender.com/api/erase`:

| Cleanup Check | Endpoint / Target | Verified Result | Status |
| --- | --- | --- | --- |
| Account A synthetic data erasure | `DELETE /api/erase` | `200 OK` (`272.0 ms`, `erasedAt: 2026-12-24T02:58:13.218Z`) | **PASS** |
| Documents list empty | `GET /api/documents` | `0` documents | **PASS** |
| Former seeded 6-page document gone | `GET /api/documents/1284d7d7-a799-485f-8421-2bf117868612` | **`404 Not Found`** | **PASS** |
| Academic profile empty | `GET /api/profile` | `{}` (`profileEmpty: true`) | **PASS** |
| Saved scholarships empty | `GET /api/saved-scholarships` | `ids: []` | **PASS** |
| Application plans & student tasks empty | `GET /api/plans` | `0` plans | **PASS** |
| Ephemeral local test credential file | Scratch `.m28-creds.json` | Permanently deleted from VM (`unlink`) | **PASS** |
| Account B review data | Negative control (never enrolled) | Zero writes ever permitted (`403 account_not_enrolled` throughout) | **PASS** |
| Production accounts & production databases | `bursyar-api` / production DB / `bursyarDemo` claims | Completely untouched; zero production modifications made | **PASS** |

---

## 2. Temporary Authorizations Requiring Manual Owner Dashboard Revocation

Because this VM has no `RENDER_API_KEY`, no `FIREBASE_TOKEN` / `GOOGLE_APPLICATION_CREDENTIALS`, and no Vercel MCP delete-env tool, the following temporary review authorizations are **NOT yet revoked** and are handed off to the owner in [`OWNER-ACTIONS.md`](OWNER-ACTIONS.md) (never claimed revoked until verified live):

1. **Render `bursyar-release-review` (`BURSYAR_REVIEW_PILOT_UIDS_JSON`):** Remove temporary Account A UID `5ba3ISR8SAOGxtC7Qix5Y1er1e33` (reset to `[]`) once any optional owner-assisted direct-preview check is finished.
2. **Firebase Console (`afghanistanian-scholarships`):**
   - Delete temporary synthetic accounts `5ba3ISR8SAOGxtC7Qix5Y1er1e33` (`landetava+bursyar-m28-a@gmail.com`) and `kz9fuoHsmJUDiq6HJQbjeQCgrAq1` (`landetava+bursyar-m28-b@gmail.com`) from Firebase Authentication → Users after testing concludes.
   - Remove temporary candidate hostname `bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` from Authentication → Settings → Authorized domains once direct-preview checks conclude.
3. **Vercel (`bursyar` project `prj_doNm7kwcWaHXg66t1bJOfEo3XRTQ`):** Delete temporary branch-scoped Preview env `VITE_AUTH_AUTHORIZED_HOSTS` (`id: Ix6gKGXA2YmkCtaK`, branch `work/mission32-final-release-candidate`) when the candidate preview is retired.
