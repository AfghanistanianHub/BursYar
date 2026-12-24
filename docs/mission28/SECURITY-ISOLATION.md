# Mission 28 — Security & Environment Isolation Report

Date: 2026-12-24 (UTC)
Candidate SHA: `7269ecca44bbe1adf7513447f9b508fc5468906b` (implementation `d0fcdb631be8dd233d48211b73e617a9e8aadb73`)
Review Backend: `bursyar-release-review` (`72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`)
Production Baseline: `main` @ `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`, `bursyar.vercel.app` (`dpl_5mSC5FKCYFHeu7Wcs4AM3jNAmPXT`), `bursyar-api.onrender.com`

All security checks were strictly non-destructive and used synthetic accounts only. No intrusive production scanning was performed.

---

## 1. Live Negative Security & Isolation Verification

| Security Control | Test Performed | Expected | Actual Result | Status |
| --- | --- | --- | --- | --- |
| **Vercel SSO Protection** | Unauthenticated `GET /`, `GET /health`, `GET /api/me` on candidate preview; Vercel `get_project` check | `302` → `vercel.com/sso-api`; `ssoProtection.enabled = true` | All 3 paths returned `302` → `https://vercel.com/sso-api`; `ssoProtection: { enabled: true, deploymentType: "all" }` (`m28-preflight-full.json`) | **PASS** |
| **Exact Single-Origin Enforcement (`BURSYAR_ORIGIN`)** | `GET /api/me` on `bursyar-release-review` with candidate, old Mission 24, `bursyar.vercel.app`, immutable deployment URL, and `evil.example` origins | Only candidate origin passes origin check (`401`); all other origins `403` | Candidate origin → `401`; old Mission 24 → `403`; `bursyar.vercel.app` → `403`; `evil.example` → `403`; immutable deployment URL → `403` (`m28-live-config-verify.json`) | **PASS** |
| **Unauthenticated Private API Refusal** | No-token and invalid-Bearer calls across `GET /api/me`, `PUT /api/profile`, `GET /api/documents`, `GET /api/saved-scholarships`, `GET /api/plans`, `POST /api/evaluate`, `POST /api/analyze`, `DELETE /api/erase` | `401` on every route | **`401`** returned on all 9 unauthenticated / invalid-Bearer probes (`m28-preflight-full.json`) | **PASS** |
| **Unenrolled Verified Account Refusal (Account B)** | Account B (`kz9fuoHsmJUDiq6HJQbjeQCgrAq1`, `emailVerified: true`, excluded from review allowlist) calls `/api/me` and 7 private endpoints | `/api/me` `enrolled: false`; all private endpoints `403` | `/api/me` → `200`, `enrolled: false`; `GET/PUT /api/profile`, `GET /api/documents`, `GET /api/saved-scholarships`, `GET /api/plans`, `POST /api/evaluate`, `POST /api/analyze` all returned **`403 {"error":"Sign in with an approved account","code":"account_not_enrolled"}`** both before and after Render restart (`m28-live-config-verify.json`, `post-restart-verification.json`) | **PASS** |
| **No Firebase `bursyarDemo` Custom Claims** | Decoded live Firebase ID token claims in memory for Account A and Account B | `has_bursyarDemo_claim: false` on both | Confirmed `has_bursyarDemo_claim: false`, `bursyarDemo_value: null` on both Account A and Account B (`m28-live-config-verify.json`) | **PASS** |
| **Production Backend Isolation (`bursyar-api`)** | Read-only `GET https://bursyar-api.onrender.com/api/me` with Account A's live Firebase token (`Origin: https://bursyar.vercel.app`) | `enrolled: false`, all capabilities `false` | **`200 OK` (`626.7 ms`):** `{"authenticated":true,"enrolled":false,"enrollment":"closed_pilot","capabilities":{"documents":false,"profile":false,"plans":false,"verifications":false,"analysis":false}}` | **PASS** |
| **Production Frontend & Branch Isolation** | Checked `origin/main` and Vercel production deployment | `main` unchanged at `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` | Confirmed `origin/main` and `dpl_5mSC5FKCYFHeu7Wcs4AM3jNAmPXT` completely untouched (`m28-preflight.json`) | **PASS** |
| **Review Storage Isolation** | Verified `GET /health` on `bursyar-release-review` before and after restart | `scope: "review"`, `persistence: "sqlite"`, `deterministicOnly: true` | Confirmed `documentStorage: { available: true, persistence: "sqlite", scope: "review" }`, `meta.state: "disabled"`, `deterministicOnly: true` | **PASS** |
| **Zero Unauthorized External Network Calls** | Network request audit across all Playwright suites (including PDF/OCR `eng`/`fas`/`pus`) | `0` unapproved outbound hosts | **`0`** unapproved external requests; all PDF.js and Tesseract assets loaded first-party (`suite1-auth-journey.json`, `suite2-pdf-ocr.json`, `suite5-visual-a11y-perf.json`) | **PASS** |
| **Zero Secrets or Sensitive Content in Logs/Evidence** | Automated regex scan across all 14 raw JSON files and 12 markdown reports | `0` JWTs, passwords, Bearer tokens, OOB codes, or private keys | **`0`** secret hits; SSO redirect nonces redacted (`<REDACTED>`); ephemeral local credentials file deleted | **PASS** |

---

## 2. Independent Audit Item Recorded for Mission 30 — Dev-Tooling Advisories

Per Section 15, Mission 28 did **not** update `package.json` or `package-lock.json` and formally records the dependency audit state verified in Mission 32 (`docs/mission32/evidence/raw/npm-audit-all.json`):

- **Production dependency tree (`npm audit --omit=dev`):** **`0` vulnerabilities**.
- **Full dev-tooling dependency tree (`npm audit`):** **`17` advisories total** — **`14` moderate, `2` high, `1` critical** (in dev-only packages such as `firebase-tools`/`cross-spawn`, `tar`, `ws`).
- **Action for Mission 30 (Independent Audit):** Independently verify that none of the 17 dev-tooling advisories reach the production Vite bundle or runtime `engine/` server, and determine whether dev-tooling remediation is required prior to final release sign-off.
