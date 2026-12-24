# Mission 28 — Required Owner & Human Actions

Date: 2026-12-24 (UTC)
Candidate Branch: `work/mission32-final-release-candidate` (`7269ecca44bbe1adf7513447f9b508fc5468906b`)
Protected Preview: `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` (`dpl_CzgT13TNXSRLXr4ndCqe5v8WDxQv`)

---

## 1. Immediate Engineering Remediation Handoff (Freebuff)

Before proceeding to Mission 30 independent release auditing, hand off [`DEFECT-REGISTER.md`](DEFECT-REGISTER.md) to Freebuff to fix and regression-test:
1. **`M28-D02` (P1 — Data Loss, Highest Priority):** Fix stale in-memory saved-scholarship cache in `src/research-explorer.js` so cross-tab `localStorage` changes are always re-read before erasure Keep/Discard snapshot validation (plus `window.addEventListener('storage', ...)` and a two-tab Playwright regression test).
2. **`M28-D01` (P2 — Live Firebase Auth):** Fix `sendWithContinueFallback` in `src/auth-email.js` so live Firebase `UNAUTHORIZED_DOMAIN` does not burn the per-UID `sendOobCode` rate-limit quota and fail immediate fallback with `TOO_MANY_ATTEMPTS_TRY_LATER`.

---

## 2. Required Owner-Assisted Direct Protected-Preview Checks (`M26-B01`, `M26-B02`)

Because Vercel SSO stays enabled (zero bypasses) and this headless remote VM cannot perform interactive SSO or Google OAuth popups, run these checks in your own browser on `https://bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app`:

1. **Direct Vercel SSO Smoke (`M26-B01`):** Sign through Vercel SSO → verify homepage renders cleanly in EN (LTR), FA (RTL, `دانشگاه`), and PS (RTL, `پوهنتون`), and confirm `GET /health` via the preview origin returns `200` with `scope: "review"`.
2. **Live Google OAuth Popup (`M26-B02`):** Open Account dialog → click **Sign in with Google** → verify Google OAuth popup opens cleanly on the candidate preview host (no `unauthorized-domain` error) and completes sign-in.
3. **Google Account Linking / Collision Recovery (`M26-B02`):** From Account settings on a password account (or via email collision), verify **Link Google** completes cleanly and reflects both providers.

---

## 3. Required Human Acceptance Gates Before Any Public Release (`M26-B03`, `M26-B04`)

1. **Fluent Dari & Pashto Translation Approval (`M26-B03`):** Qualified native reviewers must review and sign off all **317 pending rows** (`0` approved) in `docs/mission31/DARI-HUMAN-REVIEW.tsv` and `docs/mission31/PASHTO-HUMAN-REVIEW.tsv` (preserving mandatory Persian/Dari **`دانشگاه`** and Pashto **`پوهنتون`**).
2. **Manual Screen-Reader Accessibility Pass (`M26-B04`):** Execute a real **VoiceOver (macOS)** or **NVDA (Windows)** pass covering the checklist in [`ACCESSIBILITY-REPORT.md`](ACCESSIBILITY-REPORT.md) Section 3 — paying special attention to the erasure confirmation prompt (`.dashboard-saved-reconcile`, `aria-live="polite"`) since production focus stays on `#dashboard-title` rather than auto-focusing `#dashboard-saved-reconcile-title`.
3. **Owner Visual Sign-Off & Release-Day Research Recheck:** Confirm final visual sign-off across EN/FA/PS and re-verify official scholarship deadlines before any future public release decision (current rows due `2026-12-30` and `2027-01-03`).

---

## 4. Temporary Authorization Revocation & Rollback Checklist

Once direct-preview testing is complete (or immediately if pausing testing while Freebuff fixes `M28-D02` and `M28-D01`):

1. **Render Dashboard → Service `bursyar-release-review` → Environment:**
   - Set `BURSYAR_REVIEW_PILOT_UIDS_JSON` to `[]` (revokes temporary review-only access for `5ba3ISR8SAOGxtC7Qix5Y1er1e33`).
   - *(Optional rollback)* Restore `BURSYAR_ORIGIN` or leave pinned strictly to the active candidate preview origin; never use wildcards or `BURSYAR_STORAGE_SCOPE=production`.
   - Click **Save Changes**.
2. **Firebase Console → Project `afghanistanian-scholarships` → Authentication:**
   - **Users:** Delete synthetic test accounts `landetava+bursyar-m28-a@gmail.com` (`5ba3ISR8SAOGxtC7Qix5Y1er1e33`) and `landetava+bursyar-m28-b@gmail.com` (`kz9fuoHsmJUDiq6HJQbjeQCgrAq1`).
   - **Settings → Authorized domains:** Remove temporary preview hostname `bursyar-git-work-mission32-final-r-840162-afghan-hub-s-projects.vercel.app` when retiring the preview.
3. **Vercel Dashboard → Project `bursyar` → Settings → Environment Variables:**
   - Remove branch-scoped Preview env `VITE_AUTH_AUTHORIZED_HOSTS` (`id: Ix6gKGXA2YmkCtaK`, branch `work/mission32-final-release-candidate`) when retiring the preview.
   - Keep `ssoProtection: enabled` untouched and `main` (`c0b52e954389ab2ba1b6a1fee7a994497a1d5254`) untouched.
