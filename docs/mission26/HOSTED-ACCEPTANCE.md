# Mission 26 — Hosted Acceptance Audit

Date: 2026-12-22 (UTC)  
Assigned agent: Google Antigravity  
Repository: `AfghanistanianHub/BursYar`  
Draft PR: [#190](https://github.com/AfghanistanianHub/BursYar/pull/190) (branch `mission24/functional-remediation`, unmerged)  
Security isolation PR: [#191](https://github.com/AfghanistanianHub/BursYar/pull/191) (review-only server UID allowlist)  
Verified frontend implementation SHA: `1936b2137c5d125937fcd362ad24570fbb6879aa`  
Deployed frontend preview head: `691bc002e412ad19a5eba8ce337f627cccdd4911` (Vercel deployment `dpl_CGe18ApPxTkZjs4j4PAU4D7Ljmei`, application tree byte-identical to `1936b21…`)  
Deployed review backend head: `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42` (Render deployment `dep-dcldfel9fdbs73f0csig`, completed `2026-12-22T20:05:43.952996Z`)  
Protected preview URL: `https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app/`  
Review backend URL: `https://bursyar-release-review.onrender.com`  
Production backend URL (read-only isolation check only): `https://bursyar-api.onrender.com`

---

## Executive Verdict: **NO-GO — NOT READY FOR PUBLIC LAUNCH**

BursYar's **hosted infrastructure, review/production isolation, persistent SQLite review storage, authentication gates, 50-page PDF/OCR pipeline, deterministic eligibility engine, and two-account isolation** all passed real hosted verification against live Firebase Auth (`afghanistanian-scholarships`) and the live Render review backend (`bursyar-release-review`). Zero `P0` security or production-isolation defects were found.

However, **public release is blocked** by:
1. **Two reproducible `P1` Saved Scholarships data-loss / sync defects** discovered during real hosted testing (`M26-D01`, `M26-D02`) that cause saved scholarships to stay device-only (never synced to the server unless the user visits Assessments first) or be silently wiped after a prior `DELETE /api/erase`.
2. **Four reproducible `P2` authentication/PDF usability defects** (`M26-D03` through `M26-D06`), including ignored Firebase resend cooldown (`TOO_MANY_ATTEMPTS_TRY_LATER`), frozen OCR progress during scanned PDF page processing, generic `"Invalid or unsupported PDF file."` error for password-protected PDFs, and a misleading primary CTA for unenrolled signed-in accounts.
3. **Unclosed human/owner gates:** Direct interactive Vercel SSO browser verification on the live `vercel.app` edge and interactive Google OAuth sign-in (`BLOCKED` in this non-interactive remote sandbox; no protection bypass or share link was generated per owner instruction), fluent Dari/Pashto human translation sign-off (`287` pending strings in `docs/TRANSLATION-REVIEW.json`), and manual screen-reader testing.

---

## Test Topology & Honesty Boundary

Per owner security policy, **Vercel SSO protection remained enabled (`ssoProtection: { enabled: true, deploymentType: "all" }`) and zero temporary share links or bypass tokens were generated.** Because this remote sandbox browser cannot support interactive Vercel SSO or Google OAuth takeover, Mission 26 reports two distinct verification planes separately:

| Verification Plane | What It Hit Directly | Status |
| --- | --- | --- |
| **Direct Protected Preview Edge (`vercel.app`)** | Direct HTTP & headless Chromium navigation to `https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app/` and Vercel project/deployment/env metadata | Protection & config **PASS** (`302` to `vercel.com/sso-api`, `dpl_CGe18ApPxTkZjs4j4PAU4D7Ljmei` READY, `VITE_AUTH_AUTHORIZED_HOSTS` configured). Authenticated `vercel.app` edge browser session & live Google OAuth popup **BLOCKED** (requires owner interactive local browser). |
| **Live Hosted Firebase + Live Render Review Backend + Exact Deployed Frontend Build** | Live Firebase Auth (`afghanistanian-scholarships`), live Render `bursyar-release-review` (`72d32c6`, persistent disk `/var/data/bursyar-review/documents.sqlite`), real Chromium (`google-chrome`) serving the exact `691bc00`/`1936b21` production Vite build with `vercel.json` CSP headers and live same-origin proxy forwarding `Origin: https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app` | **EXECUTED END-TO-END** across Auth, PDF/OCR, Persistence (including controlled Render restart `dep-dcldfel9fdbs73f0csig`), Two-Account Isolation, Trilingual/Mobile Student Journey, Export, and Erasure. Zero mocked API responses; zero Firebase emulators. |

---

## Section 1: Live Infrastructure Verification

| Check | Status | Verified Live Evidence |
| --- | --- | --- |
| Vercel preview deployment SHA & build parity | **PASS** | `dpl_CGe18ApPxTkZjs4j4PAU4D7Ljmei` (`state: READY`, `target: null`, redeployed `2026-12-22T05:00:22.542Z`) on `mission24/functional-remediation`, SHA `691bc002e412ad19a5eba8ce337f627cccdd4911`. `git diff 1936b21..691bc00 --stat` confirmed strictly 20 documentation/evidence files under `docs/mission25/` — application and backend trees are identical to `1936b2137c5d125937fcd362ad24570fbb6879aa`. |
| Stable preview branch alias | **PASS** | `bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app` resolves to `dpl_CGe18ApPxTkZjs4j4PAU4D7Ljmei`. |
| Vercel SSO deployment protection intact | **PASS** | `ssoProtection: { enabled: true, deploymentType: "all" }`. Unauthenticated `GET /` and `GET /health` return `302` to `https://vercel.com/sso-api`. Direct Chromium visit lands on `https://vercel.com/login?next=%2Fsso-api...` ([screenshot](evidence/screenshots/m26-direct-preview-sso-wall.png)). |
| Branch-specific Vercel & Firebase auth config | **PASS** | Preview env `VITE_AUTH_AUTHORIZED_HOSTS=bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app` (branch `mission24/functional-remediation`, created `2026-12-22T03:15:10Z` prior to the `05:00:22Z` redeploy), plus `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID=afghanistanian-scholarships`, `VITE_FIREBASE_AUTH_DOMAIN=afghanistanian-scholarships.firebaseapp.com`. Live `sendOobCode` with preview `continueUrl` returned HTTP `200` (proving Firebase Authorized Domains accepts the exact preview host). |
| Preview routing (`vercel.json`) | **PASS** | `vercel.json` routes `/api/*` and `/health` to `https://bursyar-api.onrender.com` exclusively for host `bursyar.vercel.app`, and to `https://bursyar-release-review.onrender.com` for all preview hosts. |
| Review backend `/health` & persistent storage | **PASS** | `GET https://bursyar-release-review.onrender.com/health` → `200`, `ok: true`, `build.commit: "72d32c62caaceaf8d2a4ab7d202a22bf1d349f42"`, `documentStorage: { available: true, persistence: "sqlite", scope: "review" }` (non-ephemeral `/var/data` disk, isolated `review` scope), `planStorage.available: true`, `localAssessment.available: true`, `deterministicOnly: true`, `meta.state: "disabled"`. Confirmed before and after Render deployment `dep-dcldfel9fdbs73f0csig`. |
| Review backend origin restrictions | **PASS** | Exact preview origin `https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app` accepted (`401` without token; `200` with enrolled token). `https://evil.example`, Mission 22 origin, `https://bursyar.vercel.app`, and deployment-specific URL `https://bursyar-cr96mi8n7-afghan-hub-s-projects.vercel.app` all return `403 {"error":"Origin denied"}` even with a valid enrolled bearer token. |
| Production isolation | **PASS** | Production Vercel deployment `dpl_5mSC5FKCYFHeu7Wcs4AM3jNAmPXT` (`main`, `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`) and production backend `https://bursyar-api.onrender.com/health` (`200`, `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`) are untouched. Read-only `GET /api/me` on production for both review-authorized synthetic accounts returned `enrolled: false` (`closed_pilot`). Production backend rejects the Mission 24 preview origin with `403 {"error":"Origin denied"}`. |

---

## Overall Audit Matrix (Sections 1–6)

| Mission 26 Section | Overall Status | Summary | Detailed Report |
| --- | --- | --- | --- |
| 1. Infrastructure verification | **PASS** | All deployment SHAs, `/health`, persistent SQLite review storage, origin restrictions, and production isolation verified live. | This document |
| 2. Real authentication testing | **PARTIAL PASS** (1 `P2`, 1 `P2` UX, 1 `P3`; live Google OAuth & `vercel.app` SSO edge **BLOCKED**) | Registration, real verification & reset email delivery, verification apply, wrong/unknown credential parity, unverified `403`, unenrolled `403`, PR #191 review-only allowlist enrollment, production `closed_pilot` isolation, reload, browser close/reopen (`keep-signed-in`), and sign-out all **PASS**. Resend rate-limit (`TOO_MANY_ATTEMPTS_TRY_LATER`) surfaces misleading retry copy (`M26-D03`). Interactive Google OAuth & direct `vercel.app` edge session **BLOCKED** (remote non-interactive browser). | [AUTHENTICATION-RESULTS.md](AUTHENTICATION-RESULTS.md) |
| 3. Document upload & PDF pipeline | **PASS WITH DEFECTS** (2 `P2`, 2 `P3`) | 1/5/6/10/25/50-page PDFs, drag-and-drop, explicit consent, page selection (EN & Persian digits), partial extraction, provenance, editing, real Tesseract OCR (EN, mixed, Dari, Pashto), illegible manual fallback, cancel & retry, 51p / >20 MiB / >48 KB / password / corrupted rejections, 10-doc `429`, and two-step delete all **PASS**. Old 5-page limit is gone. Scanned OCR progress lag (`M26-D04`), generic password-PDF message (`M26-D05`), RTL button gap (`M26-D07`), and copy/plural polish (`M26-D08`) logged. | [PDF-VERIFICATION.md](PDF-VERIFICATION.md) |
| 4. Persistent storage & restart proof | **PASS WITH DEFECTS** (2 `P1` client sync bugs; server SQLite & restart **PASS**) | All 4 record types (6-page PDF with exact SHA-256, profile, saved scholarship, action plan + completed task) survived browser closure, fresh browser sign-in, and controlled Render restart `dep-dcldfel9fdbs73f0csig`. Strict bidirectional two-account isolation, export, and full synthetic cleanup **PASS**. Two `P1` client-side saved-scholarship sync bugs (`M26-D01`, `M26-D02`) discovered and reproduced. | [PERSISTENCE-PROOF.md](PERSISTENCE-PROOF.md) |
| 5. Complete student journey (EN/FA/PS) | **PASS WITH DEFECTS** | Full workflow executed across EN, Dari (`fa`), and Pashto (`ps`) at desktop (`1366×900`) and mobile (`390×844`) with 0px horizontal overflow and 0 console/page errors. Missing evidence stayed `unknown` across both reviewed scholarships. Blocked only by `M26-D01`/`M26-D02` when saving scholarships without visiting Assessments first or after erase, plus unreviewed Dari/Pashto human translations (`287` pending). | [STUDENT-JOURNEY.md](STUDENT-JOURNEY.md) |
| 6. Usability & Defect Register | **COMPLETE** | **9 reproducible defects logged** (`0 P0`, `2 P1`, `4 P2`, `3 P3`) plus explicit **BLOCKED** items and prioritized Mission 27 remediation plan for Freebuff. | [DEFECT-REGISTER.md](DEFECT-REGISTER.md) |

---

## Cleanup & Post-Audit Owner Action Required

1. **Synthetic records erased (verified):** `DELETE /api/erase` executed and verified empty across documents, profile, saved scholarships, active plans, and export for both Account A (`X6gYmcFGbRNl3nBK39QrprAsE2w1`) and Account B (`tgNpXKlbkgMdUGtxeN7zrBE83Zr1`) on `bursyar-release-review`. Local ephemeral synthetic password file was removed from the test sandbox.
2. **Owner action requested:** Remove both temporary review-only synthetic UIDs (`X6gYmcFGbRNl3nBK39QrprAsE2w1` and `tgNpXKlbkgMdUGtxeN7zrBE83Zr1`) from `BURSYAR_REVIEW_PILOT_UIDS_JSON` on `bursyar-release-review` (no Firebase custom claims were ever granted, so no Firebase claim cleanup is needed).
3. **Owner-assisted check remaining before launch:** Complete one manual interactive session in a local Vercel-SSO-authenticated browser at `https://bursyar-git-mission24-functional-r-1df0fc-afghan-hub-s-projects.vercel.app/` covering live Vercel edge loading and interactive Google OAuth sign-in/sign-out.
4. **Restrictions preserved:** No code was modified, no merge into `main`, no production deployment or production DB writes, no security protection weakened, no V4 unapproved gates enabled, no paid services added, and no real student records used.

---

## Sanitized Evidence Index

- Raw JSON logs: [evidence/raw/](evidence/raw/) (`phase1_results.json`, `phase2_auth_boundaries.json`, `m26_pdf_results.json`, `m26_pdf_followup.json`, `m26_expected_pre_restart.json`, `m26_persistence_pre_restart_results.json`, `m26_post_restart_and_isolation.json`, `m26_full_isolation_and_cleanup.json`)
- Screenshots (`25` PNGs): [evidence/screenshots/](evidence/screenshots/)
