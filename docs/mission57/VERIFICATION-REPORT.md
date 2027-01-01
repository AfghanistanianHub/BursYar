# Mission 57: final verification report

1 January 2027 (UTC). Code: [#207](https://github.com/AfghanistanianHub/BursYar/pull/207), commit `6c7a714eeb10e2e314ef0b653332951d71d4eab8`, merged into staging as `1994d732faf39bc48907a9d4317f6d28ddddbcec`.

**Result: merged into staging with the product owner's approval on 1 January 2027.** The owner deferred one check: a completed Google sign-in on staging, which is required before production. Nothing here authorizes `main`, production or a public release.

## State

| Item | Result |
|---|---|
| GitHub | All checks pass on this commit. CodeRabbit, which is optional, was skipped |
| Reviews | Codex's last review of this commit found no major issues. Every earlier finding was reproduced with a failing test, then fixed |
| Merge | The merged code is identical to the tested commit |
| Staging | Site (`dpl_SxWNZ23jsRcfkgQvaVJNf6hosBKG`) and server (`dep-dcrhq6942hec73afrb40`) both run the merge commit. Vercel protection is on |
| Production | `main` is still `c0b52e9`. No production change was made in this work |

## Firebase isolation on staging

- The sign-in security policy names only `bursyar-staging`.
- Documents are refused without sign-in (401).
- The server is limited to the closed pilot and uses its own review storage.
- Staging builds are accepted only with `VERCEL_ENV=preview` and `VERCEL_TARGET_ENV=staging`. Ordinary previews have sign-in off.

**Plan to check:** the approval was for the free Spark plan. The owner's side reported on #207 that the Firebase console now shows Blaze (pay as you go). This was not verified here, and no billing setting was changed here.

## Document lifecycle

Automated on this commit, in English, Dari and Pashto at 390px, with the real Auth emulator, server, database and OCR: **188 of 188 checks pass**. They cover upload, cancel, retry, OCR, preview, editing, deletion by keyboard, clean-up of derived data, refresh, sign-in, deleted documents staying deleted, separation between accounts, mobile layout and an automated accessibility scan.

Also on this commit: 1,594 unit tests pass, none fail and 5 are skipped (optional tools). Document recovery passes 69 of 69.

### Live on staging, as reported by the owner's side on #207

These were not repeated independently.

| Check | `6911f60` | `6c7a714` |
|---|---|---|
| Email sign-in, pilot account | Pass | Pass |
| Add, review and delete a document | Pass, real file | Pass, pasted text |
| Earlier typed value returns after deletion | Not reported | Pass |
| Cleared value stays empty after reload | Not reported | Pass |
| Account outside the pilot is refused | Pass | Not repeated |
| Real Google sign-in | Stopped at Google's passkey step | Not completed |

The changes between the two commits are in document deletion, document editing, the retry screen and the outdated-page notice. They do not touch sign-in, account access or file upload code on the server.

The owner's side could not confirm one interaction live: deleting only the profile.

## Fixed since the first version of this report

1. A value the student cleared could return after deleting a document.
2. Repairing one document's history could point it at itself.
3. "Try again" could lose a page typed by hand.
4. A failed save in the page editor lost the student's text.
5. Coming back online could show a notice when nothing had failed.
6. Blank lines at the end of a page moved the "edited by you" marks on later pages.

## Not verified

- A completed Google sign-in on staging. The redirect address `https://staging.borsiyeh.com/__/auth/handler` is proven only when one succeeds.
- Real phones and manual screen readers.
- Native review of the pending Dari and Pashto text.

## Known limits

- Restoring an old database backup could bring back single documents deleted after it.
- A decorative homepage ring sometimes shifts the layout at 360px with slow fonts. It is older than #207 and not fixed.
- Production needs its new sign-in variables before this code can reach `main`.

## Rollback

Vercel `dpl_6MCHmWd2cHZ7vZNc1Uy4ZtvNJM97` and Render `dep-dcrgo5vlot8c73f0oup0` hold the same code before the merge. For the version before #207, use Vercel `dpl_3xkfBzesS9W4F5SZoCnwHxRpdkfa` and Render `dep-dcomme68bjmc73999qe0`.
