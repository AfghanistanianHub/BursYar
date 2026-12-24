# Mission 28 — Performance & Reliability Report

Date: 2026-12-24 (UTC)
Candidate SHA: `7269ecca44bbe1adf7513447f9b508fc5468906b` (implementation `d0fcdb631be8dd233d48211b73e617a9e8aadb73`)
Backend Target: Live Render `bursyar-release-review.onrender.com` (paid review instance with persistent `/var/data` disk)
Firebase Target: Live `afghanistanian-scholarships` Identity Toolkit

All timings below are **actual measured wall-clock latencies** recorded during Mission 28 runs — zero estimated figures.

---

## 1. Measured Hosted & Live-Service Latencies

| Operation | Execution Mode | Actual Measured Time | Source Evidence |
| --- | --- | ---: | --- |
| Review backend `GET /health` (warm) | Direct HTTPS to Render | `223.4 ms` (preflight: `310.8 ms`) | `m28-live-config-verify.json` |
| Protected preview edge `GET /` (SSO `302`) | Direct HTTPS to Vercel Edge | `261.5 ms` (`/health`: `137.7 ms`, `/api/me`: `77.3 ms`) | `m28-preflight-full.json` |
| Initial homepage load (`dist/` + live `/health`) | Live-Service Local Browser | `842.0 ms` | `suite1-auth-journey.json` |
| Firebase `accounts:signUp` (live) | Direct Live Firebase API | `542.5 ms` (Account A) / `419.6 ms` (Account B) | `m28-auth-registration.json` |
| Wrong-password auth feedback (live Firebase) | Live-Service Local Browser | `158.2 ms` (EN) / `120.7 ms` (FA) / `146.7 ms` (PS) | `suite1-auth-journey.json` |
| Verified sign-in + dashboard hydration (Account B / A) | Live-Service Local Browser | `1013.6 ms` (B) / `1003.9 ms` (A) | `suite1-auth-journey.json` |
| Scholarship research degree filter (`13 → 9` cards) | Live-Service Local Browser | `156.4 ms` | `suite1-auth-journey.json` |
| PDF local extraction — 1 page (text layer) | Live-Service Local Browser | `305.8 ms` | `suite2-pdf-ocr.json` |
| PDF local extraction — 5 / 6 / 10 / 25 (sparse) pages | Live-Service Local Browser | `525.5` / `270.3` / `287.9` / `271.0 ms` | `suite2-pdf-ocr.json` |
| PDF local extraction — 50 pages (text layer) | Live-Service Local Browser | `295.8 ms` | `suite2-pdf-ocr.json` |
| 50-page PDF save to live Render SQLite | Live-Service Local Browser → Render | `1758.5 ms` | `suite2-pdf-ocr.json` |
| 6-page PDF save to live Render SQLite | Live-Service Local Browser → Render | `270.0 ms` | `suite1-auth-journey.json` |
| Document reopen from live Render SQLite | Live-Service Local Browser → Render | `287.1 ms` | `suite1-auth-journey.json` |
| Mixed 3-page PDF (2 text + 1 OCR, local Tesseract) | Live-Service Local Browser | `1138.9 ms` | `suite2-pdf-ocr.json` |
| Low-quality scan OCR (1 page, `eng`) | Live-Service Local Browser | `950.7 ms` | `suite2-pdf-ocr.json` |
| Dari scan OCR (1 page, `fas`) / Pashto scan OCR (`pus`) | Live-Service Local Browser | `927.2 ms` / `945.0 ms` | `suite2-pdf-ocr.json` |
| Academic profile save (`PUT /api/profile` live Render) | Live-Service Local Browser → Render | `871.3 ms` | `suite1-auth-journey.json` |
| Eligibility V4 assessment + plan generation (`POST /api/evaluate`) | Live-Service Local Browser → Render | `281.3 ms` | `suite1-auth-journey.json` |
| Account data export (`GET /api/export` live Render) | Direct Live Render API | `228.5 ms` | `suite3-eligibility-v4.json` |
| Full dashboard reload (`page.reload()`) | Live-Service Local Browser → Render | `1537.5 ms` | `suite1-auth-journey.json` |
| Account erasure (`DELETE /api/erase` live Render) | Direct Live Render API | `272.0 ms` | `cleanup-verification.json` |

---

## 2. Reliability, Slow-Network, Cold-Start & Transient 503 Recovery

| Reliability Scenario | Outcome | Measured / Observed Evidence |
| --- | --- | --- |
| **Slow-3G network throttling** (`400 ms` RTT, `500 kbps` down, `250 kbps` up, mobile `390×844`) | **PASS** | Homepage rendered interactively in **`12,411.2 ms`** with **`0` page errors** and no frozen controls (`suite5-visual-a11y-perf.json`, `perf-01`). |
| **Transient `503` recovery during saved-scholarship sync** | **PASS** | Injected `503 Service temporarily unavailable` on `PUT /api/saved-scholarships` during explicit Keep: both local rows remained preserved (`localRowsPreserved: 2`, `serverIdsAfter503: []`, zero silent data loss), and retrying cleanly pushed both IDs (`200 OK`, `suite4-persistence-reconcile.json`, `rec-08`, `rec-09`). |
| **Production backend cold-start observation** | **OBSERVATION** | Free-tier `bursyar-api.onrender.com` initially timed out at `25 s` during cold start (and returned Cloudflare `429` on an earlier unauthenticated probe), then responded `200` in `626.7 ms` once warm. Paid `bursyar-release-review` responded consistently in `118–430 ms` with zero cold-start timeouts. |
| **Console errors, page errors & duplicate submissions** | **PASS** | **`0`** unexpected console errors, **`0`** uncaught page errors, **`0`** frozen controls, and **`0`** duplicate document/plan submissions across all five suites. |
