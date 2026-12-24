# Mission 28 — Final Hosted Acceptance Verdict

Date: 2026-12-24 (UTC)
Repository: `AfghanistanianHub/BursYar`
Release Candidate: Draft PR [#194](https://github.com/AfghanistanianHub/BursYar/pull/194), branch `work/mission32-final-release-candidate`, HEAD `7269ecca44bbe1adf7513447f9b508fc5468906b` (implementation SHA `d0fcdb631be8dd233d48211b73e617a9e8aadb73`)
Protected Preview Deployment: `dpl_CzgT13TNXSRLXr4ndCqe5v8WDxQv` (`https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app`)
Review Backend: `bursyar-release-review` (`72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`, `BURSYAR_STORAGE_SCOPE=review`, persistent `/var/data` SQLite)
Evidence Branch: `audit/mission28-final-hosted-acceptance` (documentation-only; zero application source files changed)

---

## FINAL VERDICT (Proceeding to Mission 30 Independent Release Auditing): **NO-GO**

**PUBLIC RELEASE STATUS: NOT AUTHORIZED.**

### Rationale
While the core BursYar release candidate demonstrated strong end-to-end stability across live Firebase Auth, live Render persistent storage (including exact byte-for-byte survival across a controlled Render restart), 1–50-page real PDF/OCR processing in English/Dari/Pashto, Eligibility Intelligence V4, 114 responsive locale/viewport cells (`0` overflows, `0` terminology violations), and strict production isolation, Mission 28 confirmed **two reproducible application defects** — including a **P1 cross-tab data-loss defect (`M28-D02`)** — alongside four open owner/human gates (`M26-B01`–`M26-B04`):

1. **`M28-D02` (P1 — Data Loss, Priority #1):** Stale in-memory saved-scholarship cache in `src/research-explorer.js` silently wipes a scholarship saved in Tab 2 when Discard is clicked in Tab 1 during a pending Mission 27 erasure confirmation.
2. **`M28-D01` (P2 — Live Firebase Auth):** Live Firebase `UNAUTHORIZED_DOMAIN` consumes per-UID `sendOobCode` rate-limit quota, causing `sendWithContinueFallback` (`src/auth-email.js`) to fail 2/2 with `TOO_MANY_ATTEMPTS_TRY_LATER`.

Freebuff must remediate `M28-D02` and `M28-D01` with regression tests before handing the release candidate to Mission 30 independent release auditing.

---

## Mandatory Section 19 Summary Breakdown

| Category | Status / Count | Details |
| --- | --- | --- |
| **Actual Hosted / Live-Service Checks Passed** | **93 passed** (plus **114/114** responsive viewport cells) | Live preflight & negative security/origin/production-isolation checks (`11`); live Firebase registration, verification delivery, `continueUrl` password reset, and review enrollment checks (`14`); Suite 1 20-step student journey & browser-process close/reopen (`23/23`); Suite 2 real PDF & EN/FA/PS OCR matrix (`21/21`); Suite 3 Eligibility V4 & AI consent (`10/10`); Suite 4 erasure reconciliation, 503 retry & pre-restart seed (`12/13`); Suite 5 visual/terminology/a11y/slow-3G (`13/13`, `114` cells); post-restart byte-for-byte survival (`5/5`) + cleanup (`6/6`). *(Note: UI browser suites ran via the exact `7269ecc` production `dist/` bundle proxied to live Render `bursyar-release-review` + live Firebase Auth, strictly separated from direct `vercel.app` SSO edge checks.)* |
| **Actual Hosted Checks Failed** | **2 failed** | **`M28-D02`** (P1 — cross-tab concurrent save silently lost on Tab 1 Discard) and **`M28-D01`** (P2 — live Firebase `sendWithContinueFallback` rate-limit failure). |
| **Checks Blocked by Configuration** | **0 remaining** (2 resolved during preflight) | Render `BURSYAR_ORIGIN`, Firebase Authorized Domain, and branch-scoped Vercel `VITE_AUTH_AUTHORIZED_HOSTS` were all applied and verified live before test execution. |
| **Checks Requiring Owner Assistance** | **3 open (`M26-B01`, `M26-B02`)** | Direct Vercel-SSO-authenticated browser smoke (`M26-B01`), live Google OAuth popup (`M26-B02`), and live Google account linking (`M26-B02`) on `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app`. |
| **Tests Not Performed** | **1 gate (`M26-B04`)** | Real manual screen-reader testing with **VoiceOver** or **NVDA** (`NOT TESTED` — unavailable in headless Linux VM). |
| **Confirmed Defect Totals** | **P0: `0` · P1: `1` · P2: `1` · P3: `0`** | P1: `M28-D02` (data loss); P2: `M28-D01` (live Firebase fallback). |
| **Native-Speaker Translation Review (`M26-B03`)** | **`PENDING_HUMAN_REVIEW`** | `317` pending rows, `0` approved (`docs/TRANSLATION-REVIEW.json`). Mandatory owner terms (`دانشگاه` in FA, `پوهنتون` in PS) verified mechanically (`0` violations), but human fluent sign-off is NOT claimed. |
| **Manual Accessibility Status (`M26-B04`)** | **`NOT TESTED`** | Automated/keyboard checks (landmarks, `paperAria`, Escape focus return, 200% zoom, reduced motion, erasure heading `tabindex="-1"` + Tab→Keep→Discard) passed; initial focus stays on `#dashboard-title` on prompt appearance; real VoiceOver/NVDA pass remains open. |
| **Persistence Verification** | **PASS (Restart Survival) / FAIL (`M28-D02` Cross-Tab)** | All 4 pre-restart records survived the owner-approved Render restart byte-for-byte (Document SHA-256 `84ace37da56d375d5d27163ff0df861d443afc90499f6d1a1fd49c80e7cd7217`, profile `master`, saved `["chevening-2027","gates-cambridge-2027"]`, completed task `task-b8eca46e-d303-4ebc-9f04-831afbdf1e29`). Cross-tab concurrent save during Discard failed (`M28-D02`). |
| **Production-Isolation Verification** | **PASS** | `main` (`c0b52e954389ab2ba1b6a1fee7a994497a1d5254`), `bursyar.vercel.app` (`dpl_5mSC5FKCYFHeu7Wcs4AM3jNAmPXT`), and production DB untouched; Account A confirmed `enrolled: false` on `bursyar-api.onrender.com` (`200`, `626.7 ms`); zero `bursyarDemo` custom claims; Vercel SSO active (`302`). 17 dev-tooling advisories (`14` moderate, `2` high, `1` critical; `0` production) logged for Mission 30. |
| **Cleanup & Owner Revocations** | **Data Cleared / 3 Dashboard Revocations Pending Owner** | All Account A review records erased (`200 OK`, `0` docs, `404` former doc, `{}` profile, `[]` saved, `0` plans) and local `.m28-creds.json` deleted. Owner dashboard revocations documented in [`OWNER-ACTIONS.md`](OWNER-ACTIONS.md). |

---

## Deliverables Index (`docs/mission28/`)

1. [`HOSTED-ACCEPTANCE.md`](HOSTED-ACCEPTANCE.md)
2. [`DEFECT-REGISTER.md`](DEFECT-REGISTER.md)
3. [`DEVICE-LOCALE-MATRIX.md`](DEVICE-LOCALE-MATRIX.md)
4. [`AUTH-VERIFICATION.md`](AUTH-VERIFICATION.md)
5. [`PERSISTENCE-PROOF.md`](PERSISTENCE-PROOF.md)
6. [`PDF-OCR-VERIFICATION.md`](PDF-OCR-VERIFICATION.md)
7. [`ACCESSIBILITY-REPORT.md`](ACCESSIBILITY-REPORT.md)
8. [`PERFORMANCE-REPORT.md`](PERFORMANCE-REPORT.md)
9. [`SECURITY-ISOLATION.md`](SECURITY-ISOLATION.md)
10. [`CLEANUP-REPORT.md`](CLEANUP-REPORT.md)
11. [`OWNER-ACTIONS.md`](OWNER-ACTIONS.md)
12. [`FINAL-VERDICT.md`](FINAL-VERDICT.md)
- Raw Sanitized Evidence: `docs/mission28/evidence/raw/` (14 JSON files)
- Sanitized Screenshots: `docs/mission28/evidence/screenshots/` (34 PNG screenshots)
