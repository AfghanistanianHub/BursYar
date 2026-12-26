# Mission 43 handoff: protected staging deployment

Do not start without the owner's written approval of Mission 43. Version for both parts: `4e03bf39876e2b00b8dbac585ce033dedb3f953a`.

## Current state (read-only check, 2026-12-26)

| Item | State |
| --- | --- |
| `staging.borsiyeh.com` | Verified in the Vercel project `bursyar`, tied to branch `work/mission34-public-beta-readiness` |
| Page shown there | `4bfdd761c0202d7e303b0feface4032357cce73b`, deployment `bursyar-5mp5c500l-afghan-hub-s-projects.vercel.app` |
| Vercel protection | Login required for all deployments |
| Page-to-server route | Every address except `bursyar.vercel.app` goes to `bursyar-release-review` |
| Server `bursyar-release-review` | `4bfdd76`, automatic deployment off, health check `/health`, 512 MB, 1 GB disk at `/var/data` |
| Direct server address | Reachable from the internet |
| Existing preview of `4e03bf3` | Built without the staging sign-in host setting, so do not attach the domain to it |

## Before deployment

1. The owner approves Mission 43 and the owner of the staging address (this or the phone-testing design).
2. In Render, confirm: `BURSYAR_ORIGIN` is `https://staging.borsiyeh.com` with no trailing slash; `BURSYAR_STORAGE_SCOPE` is `review`; `BURSYAR_DOCUMENT_DB` is under `/var/data/bursyar-review`; `FIREBASE_PROJECT_ID` matches the page. Confirm that no address mode, ingress secret or enrollment mode is set.
3. In Vercel, confirm that `VITE_AUTH_AUTHORIZED_HOSTS` for the staging branch is `staging.borsiyeh.com`, and in Firebase that this domain is authorized.
4. Prepare two synthetic accounts with addresses the owner controls. Verify their email. Put only their IDs in `BURSYAR_REVIEW_PILOT_UIDS_JSON`. Never write addresses, passwords or IDs in this public repository.
5. Back up the review database file.

## Deployment

1. **Page.** Move the staging branch forward to the exact commit, without a merge commit:
   `git push origin 4e03bf39876e2b00b8dbac585ce033dedb3f953a:refs/heads/work/mission34-public-beta-readiness`
   This is possible because `4bfdd76` is an ancestor. GitHub will then show PR #203 as merged into that branch. `main` does not change. Vercel builds the page with the right branch setting. If the push is refused, stop. Never force it.
2. **Server.** In Render, deploy the same commit by hand on `bursyar-release-review` only.

This order matters: the new page was tested with the old server, but the old page was not tested with the new server. Keep testers out until both are done.

## Checks after deployment

| Check | Expected |
| --- | --- |
| `/health` on the server | 200, build commit `4e03bf3…`, enrollment `closed_pilot`, storage persistent |
| Build stamp in the page | The same commit |
| `node scripts/release-smoke.mjs https://staging.borsiyeh.com` with the owner's bypass value in the environment | Page and server agree. A login redirect without the bypass is correct. |
| Private window without Vercel login | No access |
| Server address without sign-in, `/api/documents` | 401 |
| Startup log | `Enrollment mode: closed_pilot`, `Client address mode: off` |
| Synthetic account A | Sign in, save the 19-page synthetic PDF, review, correct, export |
| Synthetic account B | Sees nothing of A |
| Verified account not on the list | 403 on private tools |
| Unverified account | Asked to verify, no private tools |
| Google sign-in | Works once with an owner-controlled account |
| Restart the server | A's record is still there |
| Erase A | Record, plan and saved list are gone on two devices |
| Three languages at 320 and 1440 px | Same steps work |

## Address measurement (optional, separate approval)

Follow [docs/mission37/HOSTED-VALIDATION-PROCEDURE.md](../mission37/HOSTED-VALIDATION-PROCEDURE.md): a temporary diagnostic token on the review server only, a few read-only requests, then remove the token. Keep the mode `off` in Mission 43. Do not switch on `ingress` until M42-03 is solved.

## Stop and roll back if

- one account sees another's data, or private tools open for an unlisted account
- `/health` shows another commit, public beta, or temporary storage
- records disappear after a restart
- the page or server cannot be reached for 15 minutes

**Rollback target: `4bfdd761c0202d7e303b0feface4032357cce73b` for both.**

1. Render: deploy `4bfdd76` on `bursyar-release-review`.
2. Vercel: point `staging.borsiyeh.com` back to deployment `bursyar-5mp5c500l`, or add a revert commit to the staging branch.
3. Check `/health`, the page stamp and one saved record.

Records made by the candidate stay readable after this, as tested locally. Never deploy `07a3c59`, which is unsafe.

## Clean-up

Delete the synthetic records first, then both Firebase accounts. Set the review list back to `[]` and remove any diagnostic token. Record the final commit, times and results without personal details.
