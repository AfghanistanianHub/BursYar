# PR #183 — Independent security review (2026-12-20)

**Reviewed SHA:** `12cb3a1077f21c3104ad4a964aef4b55e6be33c8` (head `security/email-verification-gate-2026-12-19`)
**Base:** `07a3c591580e69cac169c70b00d7d9137c269fd8` (main, unchanged at review time)
**Type:** independent COMMENT review. Not a formal approval: the reviewing GitHub account is the PR author, so GitHub only permits a comment review.

## Decision: GO for a security-only, backend-first release, with the conditions in section 6

There are no open P0/P1 findings in the patch. It restores the email-verification gate that 07a3c59 removed and adds a denial for `phone` sign-in. I found no regression and no bypass compared with 89c9748, the last gated build.

## 1. State verified

- PR is open and not merged. Its parent is 07a3c59, and `origin/main` is still 07a3c59.
- The PR has 1 commit and touches 2 files (+16/−5): `engine/auth.js` and `engine/http.js`.
- CI on 12cb3a1:
  - Run 50555596538 passed all 7 jobs (verify, emulator, browser, macos-helper, docling, trafilatura, presidio).
  - Push runs 50539548395 and 50539687066 are also green.
  - The Vercel preview comment check passed.
  - Amplify preview is still in progress. It is not a release gate.
- Production, read-only through the Render and Vercel APIs:
  - Render `bursyar-api` is live at 07a3c59 (dep-dcief8mgekts73ep6n3g), with autoDeploy off.
  - Vercel production dpl_8xmL is at 07a3c59.
  - **The production backend is still ungated.**

## 2. Patch inspection

- `identify()`:
  - Rejects `anonymous` and `phone` with 401.
  - Sets `emailUnverified = sign_in_provider==='password' && email_verified!==true`. The strict `!== true` means a missing value or the string `"true"` counts as unverified.
  - `enrolled` now requires `bursyarDemo===true && !emailUnverified`.
- `authenticate()` throws 403 `email_not_verified` before it checks enrollment.
- `/api/me` reports `enrollment: 'email_unverified'` and gives no data.
- Compared with 89c9748:
  - `auth.js` is identical apart from the phone denial and the comment order.
  - `http.js` is byte-identical.

## 3. Independent verification (synthetic tokens only, in-memory store)

**Full suite:** 917 tests, 912 pass, 0 fail, 5 skipped. Matches the PR's claim. Auth suites: 43/43.

**Matrix:** 29 private routes × 15 synthetic sessions, plus `/api/me`.

| Session | Result |
|---|---|
| No token | 401 on 28 routes. Signed-out `GET /api/ai-consent` returns `{available,signedIn:false}` only, by design |
| password, unverified, holds `bursyarDemo` | **403 email_not_verified on all 29**. `/api/me` reports `email_unverified` with every capability false |
| password, `email_verified` missing or the string `"true"`, holds claim | 403 email_not_verified on all 29 |
| password verified, claim missing or the string `"true"` | 403 account_not_enrolled |
| password verified + claim; google.com verified + claim | Pass auth on all 29 |
| anonymous + claim; phone + claim; wrong audience | 401 on all routes |

**Item by item:**
- **Google auth:** works. It is the only sign-in method in the 07a3c59 frontend.
- **Pilot enrollment:** the claim is set by an admin, outside the app. No server code grants it.
- **Account deletion and export** (`/api/erase`, `/api/export`): an unverified account cannot reach them until it verifies. This is acceptable (P3), because data exists only for previously enrolled accounts.
- **Documents and family routes:** they use the same `authenticate()` path, and the per-owner checks are unchanged.

## 4. Residual findings (not regressions, same as 89c9748)

- **P2: the email check only applies to `password`.** A session with the claim also passes if it is google.com with `email_verified:false`, facebook.com or github.com unverified, a custom token, or has no provider field. Recommended fix: an allowlist of `google.com` and `password`, and `email_verified===true` for every provider that carries an email. Owner action: confirm in the Firebase console that only Google and Email/Password are enabled. Custom tokens need admin credentials.
- **P3:** `email_verified` is read from the token, not from the accounts:lookup result. A token issued before an email change can stay valid for up to 1 hour.
- **P3:** the 07a3c59 frontend does not map `email_not_verified`, so an unverified password user sees a generic "refused" message. The 89c9748 frontend maps it, and the 07a3c59 frontend has no password sign-in UI, so the impact is limited.

## 5. Deployment order and rollback

- **Render does not change on merge** (autoDeploy off). The backend stays vulnerable until someone runs the manual deploy, so do it immediately after merging.
- **Vercel auto-deploys main to production on merge.** The frontend is byte-identical (the patch is server-only), so this is harmless. But the PR plan's step "keep dpl_8xmL" is inaccurate: a new production deployment of the merge commit will replace it. P3, a plan correction.
- **Never promote the 89c9748 frontend (dpl_4oqs, email signup UI) before the Render hotfix is verified.** Doing so would expose email signup against an ungated backend. The PR correctly forbids this.
- **Rollback plan: sound.** Never roll the backend back to 07a3c59. The gated fallback is a fresh Render deploy of 89c9748 (it lacks the phone denial) paired with dpl_4oqs. A frontend-only rollback is safe.

## 6. Conditions for GO

1. Merge, then immediately run a manual Render deploy of the **exact merge SHA**.
2. Check that `/health` `capabilities.build.commit` equals the merge SHA.
3. Run the synthetic gate proof: an unverified password account holding the claim gets 403 `email_not_verified`; Google with the claim gets 200.
4. Keep the current frontend. Promote dpl_4oqs only after step 3 passes. Keep Vercel Authentication (BY-01) on.
5. Owner confirms which Firebase providers are enabled (Google and Email/Password only).
6. Follow-ups, not blocking: the P2 provider allowlist, branch protection with required checks and CODEOWNERS for the auth files, and fixing the Vercel step in the plan.

Not done by this review: no merge, deploy, production setting change, account revocation or V4 integration. Live Firebase email and Google OAuth were not exercised.
