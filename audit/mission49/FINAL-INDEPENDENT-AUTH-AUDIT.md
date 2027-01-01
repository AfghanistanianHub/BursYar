# Mission 49: Final independent authentication audit

**Result: NOT CLEARED.** The backend access rules are sound. Two new High defects in the candidate block release: Google sign-in stops working under the new CSP (A49-01), and the redirect-collision fix in `c353127` does not work with real Firebase (A49-02).

Full details are in `AUTH-SECURITY-DEFECT-REGISTER.md`.

## 1. Evidence check

**Commit history: confirmed.** `f092f78` and `ff7f45a` are both ancestors of `c353127`, which is an ancestor of `e399468`. The last two commits change only `docs/`.

**CI runs: confirmed from the run records and raw logs.** All four succeeded on the first attempt.

| Run | Commit | Contents |
|---|---|---|
| 52090281668 | `c353127` | Web checks |
| 52090281646 | `c353127` | Visual and UX |
| 52093697963 | `e399468` | Web checks |
| 52093697978 | `e399468` | Visual and UX |

| Count | CI log | My own run |
|---|---|---|
| Unit tests | 1,494: 1,489 passed, 0 failed, 5 skipped | same |
| Auth emulator | 40 checks | same |
| Auth browser | 102 checks, 24 accessibility scans | same |
| Linking / feedback / two tabs | 36 / 24 / 54 | same |
| Mission 33 email | 58 checks | same |
| Visual | 345 passed | not repeated |

The counts are correct. They prove less than the reports suggest: see A49-06.

**Changes during the audit.** These were made by others, not by this audit:
- PR #203 was merged into staging on 27 December at 19:46 UTC (`1efeef9`).
- One browser CI job failed on that merge. `316c0d2` changed one test file, and the browser jobs then passed.
- The candidate is **not** in staging. It still merges cleanly, but the merged result has not been through CI.

## 2. Authentication results

| Area | Result | Basis |
|---|---|---|
| Email registration and sign-in | Pass | Emulator, browser |
| Mandatory verification | Pass | Unverified password account gets 403 on private routes, even with the pilot claim |
| Google popup, app logic | Pass | Real SDK, simulated Google pages |
| Google popup under the candidate's CSP | **Fail** | A49-01 |
| Google redirect, success | Pass (app logic) | Real SDK, simulated Google pages |
| Google redirect, collision | **Fail** | A49-02 |
| Google redirect, other errors | **Fail** | A49-03 |
| Popup collision and linking | Pass | Same user ID kept; different letter case handled; another account clears the credential |
| Linking failure message | Weak | A49-12 |
| Duplicate registration | Pass | One account only |
| Lost answer after registration | Pass | A second try explains that the account exists |
| Verification email refused | Pass | Account kept; the email problem is shown |
| Reused reset link | Pass | Emulator |
| Expired or invalid link | Partial | Message mapping only; no real expired link tested |
| Password recovery | Pass | Same text for known and unknown addresses |
| Resend limits | Weak | A49-13, A49-14 |
| Network loss, slow answers | Pass | A 24-second answer: timeout shown, no second request, late success shown correctly |
| Hung popup | Weak | A49-15 |
| Session after reload | Pass | Kept in the tab; not shared unless "keep me signed in" is ticked |
| Sign-out and switching across tabs | **Fail** | A49-04 |
| Stale notices between accounts | Pass | Repository suites |
| Unsupported providers | Pass | 13 unsupported, malformed or missing provider values refused with 401 |
| Forged tokens | Pass | No signature, own key, invented key ID and garbage all refused |
| Wrong project or issuer | Pass | 401 |
| Document isolation | Pass | A second account cannot read, review, list, export or delete |
| Data erasure | Pass | Text gone from the database file and after a restart |
| Saved-scholarship integrity | Pass | Repository suites only |
| Return addresses | Pass | Look-alike, HTTP and unregistered addresses refused |
| Origin isolation, code rules | Pass | Named environments reject unknown addresses |
| Origin isolation, actual setup | **Fail** | A49-05, A49-08 |

**Controls that were not weakened.** Email verification, pilot enrolment and backend authorisation are all intact. Mission 48 made the provider rule stricter.

## 3. The `c353127` fix

The brief asked for a specific test of this fix. **It does not solve the problem.** The prompt works on `f092f78`, fails on `c353127`, and works again when one condition is changed. The repository test passes only because it uses a mock.

## 4. Deployment safety

| Statement to verify | Result |
|---|---|
| Amplify triggers remain disabled | **Contradicted.** Two preview jobs started after the change (A49-07) |
| Amplify preview access control is enabled | **Not verified.** AWS needs a new sign-in |
| Vercel protection is active | Confirmed: setting covers all deployments; production and staging both answer 302 to login |
| Production binding unchanged | Confirmed: `main`, `c0b52e9` |
| Staging binding unchanged | Confirmed: `work/mission34-public-beta-readiness` (now `316c0d2`) |
| Old Amplify address gets no candidate updates | Confirmed: still `7a3bb72` |
| All historical Amplify addresses are secured | **Not claimed.** The old address above is public |

The review backend on Render runs `1efeef9`. The production backend runs `c0b52e9`. Neither runs the candidate.

## 5. What was not tested

- Real Google sign-in, a real inbox, or a live expired link. The hosted acceptance rows remain 0 of 30.
- Physical phones, Safari with real Google, and in-app browsers.
- Live CSP on Vercel's proxied pages, because the login wall answers first.
- Firebase and AWS console settings.

## 6. What this audit changed

- No application code, branch, deployment or BursYar cloud setting was changed. Only these audit files were committed, to the audit branch `claude/nice-johnson-hd0y8s`, after the user authorised it.
- With the user's approval, a separate Claude session environment named `bursyar` was created. It only lets the audit session read five public addresses.
