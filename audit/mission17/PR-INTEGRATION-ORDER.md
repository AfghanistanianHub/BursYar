# Mission 17 — PR Integration and Release Procedure (for Freebuff)

**Do not start until** RELEASE-BLOCKERS B-1, B-2 and B-3 are closed, and OWNER-DECISIONS D-10a, D-14 and D-15 are recorded by the owner with a name and date. Nothing in this procedure was executed by Mission 17. No merge, deploy or production setting change was made.

## 0. Pinned SHAs (verify before every step)

| Item | Branch | SHA |
|---|---|---|
| `main` (contains hotfix #183) | `main` | `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` |
| PR #183 head (merged) | `security/email-verification-gate-2026-12-19` | `12cb3a1077f21c3104ad4a964aef4b55e6be33c8` |
| PR #182 head (RC base) | `work/rc-final-2026-12-19` | `60dfb0482c898ecaeaeb8c11f05b07b8aeeac662` |
| PR #184 head | `security/mission15-audit-fixes-2026-12-20` | `355a803006bcdf025798d97a667ea011b69a7b36` |
| PR #185 head (superseded) | `work/visual-ux-remediation-2026-12-20` | `63508fce8396693671807306219f662e1edf6711` |
| PR #186 head | `work/mission16-final-ux-refinement` | `69a2bac4a90d1b98b72ff401080be7ac291b3a9a` |
| Mission 17 candidate after #184 | `claude/project-thread-w6hn2g` | `afe84cc`, tree `cc667accf0a77dbd8d18fb8a50d38692506878a2` |
| Mission 17 candidate after #186 | `claude/project-thread-w6hn2g` | `fc9d8cd2ad74ff0d2f098e6ee0587bfcb68ae85e`, tree `cb420a8b77dcb28119e2738bee6a9febc7b9d11e` |

```bash
git fetch origin main work/rc-final-2026-12-19 security/mission15-audit-fixes-2026-12-20 \
  work/visual-ux-remediation-2026-12-20 work/mission16-final-ux-refinement
test "$(git rev-parse origin/work/rc-final-2026-12-19)" = 60dfb0482c898ecaeaeb8c11f05b07b8aeeac662
test "$(git rev-parse origin/security/mission15-audit-fixes-2026-12-20)" = 355a803006bcdf025798d97a667ea011b69a7b36
test "$(git rev-parse origin/work/mission16-final-ux-refinement)" = 69a2bac4a90d1b98b72ff401080be7ac291b3a9a
test "$(git rev-parse origin/main)" = c0b52e954389ab2ba1b6a1fee7a994497a1d5254
```

If any head has moved, stop and re-audit the new commits.

## 1. Merge order

1. **PR #184 → `work/rc-final-2026-12-19`.** Use a merge commit, not a squash, so the fixture-correction history stays reviewable.
   - Gate: the merged tree equals `cc667accf0a77dbd8d18fb8a50d38692506878a2` (`git rev-parse HEAD^{tree}`), and CI is green.
2. **Retarget PR #186 to `work/rc-final-2026-12-19`,** then merge it with a merge commit. It already contains #185's only commit `63508fc`, so #185 is not merged on its own.
   - Retarget: `gh api -X PATCH repos/AfghanistanianHub/BursYar/pulls/186 -f base=work/rc-final-2026-12-19`
   - Gate: the merged tree equals `cb420a8b77dcb28119e2738bee6a9febc7b9d11e`, and CI is green. The browser job must pass with axe unchanged.
   - Then **close PR #185 unmerged** with the comment "superseded by #186, which contains 63508fc".
3. **Blocker fix PR → `work/rc-final-2026-12-19`**, only after D-10a and D-15 are recorded:
   - `engine/http.js` `/api/evaluate`: pass `{evaluationNow: new Date().toISOString()}` (B-1), plus a regression test through `createInferenceServer`;
   - `src/home-copy.js`: the corrected `fa` and `ps` `workbench.noDocsNote` strings (B-3).
   - Gate: full CI green; `npm test` 0 failures; Mission 11 scripts 21/21 and 7/7.
4. **Bring `main` into the RC:** `git merge origin/main` on `work/rc-final-2026-12-19`.
   - Expect exactly two textual conflicts, `engine/auth.js` and `engine/http.js`. Resolve both by **taking the RC side** (`git checkout --ours engine/auth.js engine/http.js`).
   - The RC side is a superset: it keeps the #183 email gate and phone/anonymous denial, and adds the `savedScholarships`/`qualification` capabilities.
   - Gate: `git diff HEAD^1 HEAD` is empty. Mission 17's trial `4b8a60a` proved the result is byte-identical to the pre-merge tree. Then `node audit/mission17/evidence/scripts/auth-probe.mjs $PWD` must match `evidence/raw/auth-probe.txt`.
5. **Release PR → `main`.** Retarget PR #182 to `main`: `gh api -X PATCH repos/AfghanistanianHub/BursYar/pulls/182 -f base=main`. Its old base `work/rc-integration-2026-12-16` is already an ancestor of the RC. Mark it ready for review.
   - The owner approves, then merges with a merge commit.
   - Gate: CI green on the merge-preview SHA, and the owner's written approval on the PR.

Do **not** merge PR #185 separately, and do not merge any earlier superseded PRs.

## 2. Verification gates on the final release SHA (before deploy)

Run them in this order, and record exit codes in the PR.

```bash
npm ci && npm test && npm run build
npm run test:evaluation && npm run test:evaluation:kit && npm run check:research
npm run test:emulator && npm run test:auth-emulator && npm run test:auth-browser
npm run test:ocr && npm run test:browser
node verification/public-route-matrix.mjs && node verification/account-dialog-focus.mjs
node verification/research-browser.mjs && node verification/dashboard-browser.mjs && node verification/document-review-browser.mjs
BURSYAR_ROOT=$PWD node --test audit/mission17/evidence/scripts/independent-regressions.audit.mjs   # 21/21
BURSYAR_ROOT=$PWD node --test audit/mission17/evidence/scripts/final-regressions.audit.mjs         # 7/7
node audit/mission17/evidence/scripts/pr184-probes.mjs $PWD   # row 2 must read "met" after B-1
```

`check:research` must report 0 overdue on the release day (G-4: five rows fall due 2026-12-25 to 12-28).

## 3. Deploy order (owner executes; production)

1. **Render backend first.** Render has `autoDeploy: false`, so the backend stays on the current version until someone deploys manually. Deploy the release SHA.
2. **Smoke-test the hosted backend (G-3):**
   - `/health` reports the release SHA;
   - an unverified email/password token gets `403 email_not_verified`;
   - a verified token without the pilot claim gets `403 account_not_enrolled`;
   - a Google pilot account can save a profile, upload and delete a document, sync a saved scholarship, and delete its account.
3. **Vercel frontend.** Vercel auto-deploys `main` to production on merge.
   - Mission 17 could not verify how the new frontend behaves against the old backend: hosted previews are blocked here.
   - So either deploy Render from the release head **before** merging to `main` (if the Render service permits that commit), or check the Vercel preview of the release head against the current backend first.
4. Keep Vercel Authentication and deployment protection settings unchanged. Change no Firebase providers. Add no paid services.

## 4. Rollback

- **Frontend:** Vercel instant rollback to the production deployment that was live before the release. Frontend-only rollback is safe because the backend contract only adds fields.
- **Backend:** Render rollback to the previous deploy of `main` `c0b52e9` (gated). **Never roll back to `07a3c59` or any backend without the email gate.** If `c0b52e9` is unavailable, deploy `12cb3a1`.
- **Data:** the RC adds no destructive migration that Mission 17 found. Profile fields are additive.
  - Saved-scholarship sync writes through the existing private storage.
  - Rollback does not delete student data.
- **Git:** revert the release merge commit on `main` (`git revert -m 1 <merge>`). Do not force-push `main`.

## 5. Explicitly out of scope

- Publishing V4, Phase C transitions, policy flags and production settings: none of these are changed.
- Merging into `main` and deploying: the owner does these, after the gates above.
