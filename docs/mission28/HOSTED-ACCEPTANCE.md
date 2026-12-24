# Mission 28 — Final Hosted Acceptance Report (BursYar Release Candidate)

Date: 2026-12-24 (UTC)
Auditor: Independent Senior QA Engineer (Google Antigravity)
Repository: `AfghanistanianHub/BursYar`
Draft PR: [#194](https://github.com/AfghanistanianHub/BursYar/pull/194) (`work/mission32-final-release-candidate`)
Final Candidate HEAD: `7269ecca44bbe1adf7513447f9b508fc5468906b`
Implementation SHA: `d0fcdb631be8dd233d48211b73e617a9e8aadb73`
Protected Preview URL: `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app`
Verified Preview Deployment: `dpl_CzgT13TNXSRLXr4ndCqe5v8WDxQv` (`READY`, SHA `7269ecca44bbe1adf7513447f9b508fc5468906b`, branch-scoped `VITE_AUTH_AUTHORIZED_HOSTS` env `Ix6gKGXA2YmkCtaK`)
Review Backend: `bursyar-release-review` (`https://bursyar-release-review.onrender.com`, commit `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`, `BURSYAR_STORAGE_SCOPE=review`, SQLite persistent disk `/var/data`)
Production Baseline (untouched): `main` @ `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`, Vercel `dpl_5mSC5FKCYFHeu7Wcs4AM3jNAmPXT` (`bursyar.vercel.app`), backend `bursyar-api`

**Verdict for proceeding to Mission 30 Independent Release Auditing:** **NO-GO** (see [`FINAL-VERDICT.md`](FINAL-VERDICT.md) — Freebuff must remediate P1 data-loss defect **`M28-D02`** and P2 live Firebase defect **`M28-D01`**, and owner-assisted direct-preview/human gates must close).
**Public Release Status:** **NOT AUTHORIZED.**

---

## 1. Execution Mode Honesty & Boundary Separation

To preserve Vercel SSO security without bypassing deployment protection (zero `_vercel_share` links, zero bypass tokens, zero weakened controls), Mission 28 results are strictly partitioned into four execution modes:

| Execution Mode | What Ran | Where Results Apply |
| --- | --- | --- |
| **Direct Protected Vercel Preview Edge** | Live HTTP probes & Vercel API verification on `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` (`dpl_CzgT13TNXSRLXr4ndCqe5v8WDxQv`). | Verified deployment SHA `7269ecc`, branch-scoped `VITE_AUTH_AUTHORIZED_HOSTS`, `ssoProtection: enabled`, `302` → `vercel.com/sso-api` on `/`, `/health`, `/api/me`. Interactive SSO browser session, live Google OAuth popup, and Google account linking remain **BLOCKED (Owner-Assisted Required)**. |
| **Live-Service Local Browser Acceptance** | Exact production `dist/` bundle built from `work/mission32-final-release-candidate` (`7269ecc` / `d0fcdb6`) with identical `VITE_FIREBASE_*` + `VITE_AUTH_AUTHORIZED_HOSTS` env vars, served over same-origin proxy forwarding `/api/*` and `/health` directly to **live Render `bursyar-release-review.onrender.com`** (with exact candidate `Origin`) and authenticating directly against **live Firebase Authentication (`afghanistanian-scholarships`)**. | Exercised end-to-end UI, live Firebase Auth, live Render SQLite `/var/data` persistence (including controlled Render restart), real PDF.js + self-hosted Tesseract OCR (EN/FA/PS), Eligibility Intelligence V4, Mission 27 erasure reconciliation, 3×9 responsive/terminology matrix, keyboard/zoom accessibility, transient `503` recovery, and slow-3G throttling. |
| **Live Direct Backend & Firebase API Probes** | Direct HTTPS requests against live `identitytoolkit.googleapis.com`, live `bursyar-release-review.onrender.com`, and read-only capability check against `bursyar-api.onrender.com`. | Verified origin allowlisting, unauthenticated `401` refusal, Account B `403` refusal, Account A production non-enrollment (`enrolled: false`), Firebase Authorized Domain (`PASSWORD_RESET` `continueUrl` `200 OK`), `M28-D01` reproduction, post-restart byte-for-byte SHA-256 survival, and post-cleanup erasure. |
| **NOT TESTED / PENDING HUMAN REVIEW** | VoiceOver / NVDA manual screen-reader pass (`M26-B04`); native Dari/Pashto reviewer sign-off for 317 pending strings (`M26-B03`). | Explicitly reported as **NOT TESTED** / **PENDING_HUMAN_REVIEW**. No automated check substitutes for human acceptance. |

---

## 2. Release Candidate & Handoff Reconciliation

- Verified all **10 documents** in `docs/mission32/`, all **4 remediation reports** in `docs/mission27/`, and Mission 26 audit evidence (`audit/mission26-hosted-acceptance` @ `9e831f03c937c578bb612c9c826aa3dd368a393d`).
- Verified `git diff d0fcdb631be8dd233d48211b73e617a9e8aadb73..7269ecca44bbe1adf7513447f9b508fc5468906b` touches strictly `docs/mission32/` (0 application code changes after `d0fcdb6`).
- Verified `git diff 72d32c62caaceaf8d2a4ab7d202a22bf1d349f42..HEAD -- engine/` is **empty** (review backend code already matches candidate).
- Verified both final GitHub Actions CI runs (`push` `51259278496` and `pull_request` `51259287057`) passed all 7 jobs.
- Verified `docs/TRANSLATION-REVIEW.json`: **317** pending rows, **0** approved, `reviewers: []`, **0** unregistered findings.
- Verified `npm audit --omit=dev`: **0** production advisories; full dev-tooling audit baseline: **17** advisories (`14` moderate, `2` high, `1` critical) recorded for Mission 30 (`SECURITY-ISOLATION.md`).

---

## 3. Acceptance Results Summary by Mission Area

| Mission Area | Execution Mode | Passed | Failed | Blocked / Not Tested | Detailed Deliverable |
| --- | --- | ---: | ---: | ---: | --- |
| Preflight & Infrastructure Isolation | Direct Live Edge + API | 11 | 0 | 0 | [`SECURITY-ISOLATION.md`](SECURITY-ISOLATION.md) |
| Authentication & Account Boundaries | Live Firebase + Local Browser + API | 14 | 1 (`M28-D01`) | 3 (Direct SSO, Google OAuth, Linking) | [`AUTH-VERIFICATION.md`](AUTH-VERIFICATION.md) |
| Complete 20-Step Afghan Student Journey | Live-Service Local Browser | 23 | 0 | 0 | [`HOSTED-ACCEPTANCE.md`](HOSTED-ACCEPTANCE.md) (Sec. 4) |
| Real PDF & OCR Matrix (1–50p, >50p, Mixed, Encrypted, EN/FA/PS) | Live-Service Local Browser | 21 | 0 | 0 | [`PDF-OCR-VERIFICATION.md`](PDF-OCR-VERIFICATION.md) |
| Persistence, Erasure Reconciliation & Render Restart | Live-Service Local Browser + Live Render Restart | 19 | 1 (`M28-D02`) | 0 | [`PERSISTENCE-PROOF.md`](PERSISTENCE-PROOF.md) |
| Eligibility Intelligence V4 & AI Consent | Live Render API + Live-Service Local Browser | 10 | 0 | 0 | [`HOSTED-ACCEPTANCE.md`](HOSTED-ACCEPTANCE.md) (Sec. 5) |
| Visual/Responsive (3 Locales × 9 Widths = 114 cells) & Terminology | Live-Service Local Browser | 114 cells | 0 | 317 translation rows (`PENDING_HUMAN_REVIEW`) | [`DEVICE-LOCALE-MATRIX.md`](DEVICE-LOCALE-MATRIX.md) |
| Accessibility (Keyboard, Focus, Zoom, Landmarks, Reduced Motion) | Live-Service Local Browser | 8 | 0 | Manual Screen Reader (`NOT TESTED`) | [`ACCESSIBILITY-REPORT.md`](ACCESSIBILITY-REPORT.md) |
| Performance, Slow-3G & Transient 503 Recovery | Live-Service Local Browser + Live Render | 13 metrics | 0 | 0 | [`PERFORMANCE-REPORT.md`](PERFORMANCE-REPORT.md) |
| Cleanup & Empty-State Verification | Live Render API + Local VM | 6 | 0 | 3 Owner Dashboard Revocations | [`CLEANUP-REPORT.md`](CLEANUP-REPORT.md) |

---

## 4. Complete 20-Step Synthetic Student Journey Verification

Executed with owner-authorized synthetic Account A (`landetava+bursyar-m28-a@gmail.com`, UID `5ba3ISR8SAOGxtC7Qix5Y1er1e33`) and negative-control Account B (`landetava+bursyar-m28-b@gmail.com`, UID `kz9fuoHsmJUDiq6HJQbjeQCgrAq1`) against live Firebase Auth and live Render `bursyar-release-review` (`evidence/raw/suite1-auth-journey.json`):

1. **Homepage load (`842.0 ms`):** Rendered cleanly with `0` console/page errors (`evidence/screenshots/m28-01-homepage-en.png`).
2. **Wrong-password feedback (EN/FA/PS):** Localized errors displayed cleanly without naming Firebase (`158.2 ms` EN, `120.7 ms` FA, `146.7 ms` PS; `evidence/screenshots/m28-02-wrong-password-fa.png`).
3. **Account B unenrolled refusal (`M27-06` regression check):** Signed in → `.dashboard-access[data-access-state="not_enrolled"]` shown, `0` private nav links, `0` private API writes, Account route restricted to security + access note only (`evidence/screenshots/m28-03-accountB-not-enrolled.png`, `m28-04-accountB-account-route.png`).
4. **Account switch B → A:** Signed out B, signed in A → full enrolled dashboard unlocked with zero stale state (`evidence/screenshots/m28-05-accountA-dashboard-home.png`).
5. **Scholarship discovery & filtering:** Research explorer rendered `13` catalog records, filtered to `9` master's scholarships in `156.4 ms`, saved `chevening-2027` and `gates-cambridge-2027` (`evidence/screenshots/m28-06-research-saved.png`).
6. **Saved-first sync (`M27-01`) & erasure prompt (`M27-02`):** Visiting `#dashboard/saved` first immediately resolved account state, surfaced the localized erasure confirmation prompt with zero writes before choice, and synced both IDs after explicit Keep (`evidence/screenshots/m28-07a-erasure-reconcile-prompt-en.png`, `m28-07-saved-first-synced.png`).
7. **6-page academic transcript PDF upload, edit, review & claim correction:** Extracted `6 of 6 pages` in `308.0 ms`, edited preview text, saved to live Render (`270.0 ms`, `authenticity: "not_verified"`, intentional provenance clearance after edit), corrected GPA `3.1 → 3.82` (`origin: "user_declared"`, `verificationStatus: "not_verified"`), accepted `degree: "bachelor"` (`evidence/screenshots/m28-08-pdf-6page-preview.png`, `m28-09-document-claims-review.png`).
8. **Academic profile save:** Saved `targetDegree: "master"` to live Render (`871.3 ms`).
9. **Eligibility assessment & application plan:** Loaded reviewed catalog (`oxford-clarendon-exclusions`, `sfu-communication-phd-2027`), ran deterministic V4 assessment (`281.3 ms`), generated application plan card (`evidence/screenshots/m28-10-eligibility-and-plan.png`).
10. **Student-owned task & reassessment preservation:** Added `"Verify Kabul University transcript attestation"`, marked `done`, synced to live Render, re-ran eligibility assessment, and confirmed the completed student task remained preserved (`evidence/screenshots/m28-11-task-completed.png`).
11. **Browser reload & complete browser-process termination/relaunch:** Reloaded session (`1537.5 ms`), signed out, closed Chromium process 1 completely, launched Chromium process 2, signed in as Account A, and verified saved scholarships (`2`), reopened edited 6-page document (`287.1 ms`), completed task (`done`), and profile (`master`) all recovered with `0` console/page errors (`evidence/screenshots/m28-12-browser2-recovery-verified.png`).

---

## 5. Eligibility Intelligence V4 & AI Consent Verification

Verified directly against live Render `bursyar-release-review` (`evidence/raw/suite3-eligibility-v4.json`, **10/10 PASS**):

- **Reviewed catalog (`GET /api/scholarships`):** Returned `2` reviewed scholarships (`oxford-clarendon-exclusions`, `sfu-communication-phd-2027`), `externalInference: false`. Unknown IDs rejected with `422`.
- **Missing evidence remains `unknown`:** Evaluating an empty profile returned `['unknown', 'unknown', 'unknown']` — never flipped to `not_met` or `eligible`.
- **Server-authoritative evaluation clock:** Submitting spoofed `evaluationNow: "2010-01-01T00:00:00Z"` was ignored (`2010-01-01` absent from response).
- **Degree, Afghan qualification, IELTS & TOEFL validity:** Verified live `PUT /api/profile` (`values` schema), `GET /api/qualification`, `GET /api/language`, and `POST /api/evaluate` across valid IELTS `7.5` (`2026-06-15`), expired IELTS (`2021-01-10`), valid TOEFL iBT `105` (`2026-08-01`), and expired TOEFL iBT (`2020-05-01`).
- **Non-admission framing & no Phase C gates:** Confirmed zero admission-decision claims and zero Phase C gates across all catalog evaluations.
- **AI Consent (Section 13):** Confirmed `GET /health` reports `meta.state: "disabled"` (`provider_config_missing`) and `groqConsent.offered: false`; `GET /api/ai-consent` returned `200 {"available": false}`; `POST /api/analyze` rejected (`400`); **0** `/api/analyze` or unauthorized external AI requests fired during browser sessions.
- **Account Data Export:** `GET /api/export` returned `200` (`228.5 ms`) with `issuerAuthenticated: false`.

---

## 6. Prioritized Defects & Open Gates

| ID | Category | Severity | Summary |
| --- | --- | --- | --- |
| **`M28-D02`** | Application Bug (Data Loss) | **P1** | Cross-tab stale in-memory `saved` cache in `src/research-explorer.js` silently wipes a scholarship saved in Tab 2 when Discard is clicked in Tab 1 during pending Mission 27 erasure confirmation. |
| **`M28-D01`** | Application Bug (Live Auth) | **P2** | `sendWithContinueFallback` in `src/auth-email.js` fails 2/2 on live Firebase because `UNAUTHORIZED_DOMAIN` consumes `sendOobCode` rate-limit quota, causing immediate fallback retry to fail with `TOO_MANY_ATTEMPTS_TRY_LATER`. |
| `M26-B01` | Access / Owner Gate | Blocker | Direct protected Vercel preview interactive SSO smoke not runnable in non-interactive remote VM without bypassing SSO. |
| `M26-B02` | Access / Owner Gate | Blocker | Live Google OAuth popup & account-linking flow requires interactive owner browser session on protected preview. |
| `M26-B03` | Human Translation Gate | Blocker | 317 pending Dari/Pashto translation rows (`0` approved) remain `PENDING_HUMAN_REVIEW`. |
| `M26-B04` | Manual Accessibility Gate | Blocker | Manual VoiceOver/NVDA screen-reader testing `NOT TESTED` (erasure confirmation heading has `tabindex="-1"`, not auto-focused on appearance). |

See [`DEFECT-REGISTER.md`](DEFECT-REGISTER.md), [`OWNER-ACTIONS.md`](OWNER-ACTIONS.md), and [`FINAL-VERDICT.md`](FINAL-VERDICT.md) for complete remediation and handoff guidance.
