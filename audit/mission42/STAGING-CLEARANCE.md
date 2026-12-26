# Protected staging clearance

**NO-GO for `3b34a6ab72afc7568a93eb554722b86d8ec77605`. Independently cleared commit: none.**

The staging setup itself looks safe enough for made-up data. The candidate is held back by C42-01 and by the missing independent review of the six fixes. This file replaces the earlier "conditional go" in STAGING-GO-NO-GO.md.

## What is deployed now (read-only, 2026-12-26)

| Place | State | Changed by this work? |
| --- | --- | --- |
| Production website, Vercel | `main`, `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` | No |
| Production server, `bursyar-api` | `c0b52e9`, automatic deployment off | No |
| `staging.borsiyeh.com` | Follows `work/mission34-public-beta-readiness`, now `4bfdd761c0202d7e303b0feface4032357cce73b` | No |
| Staging server, `bursyar-release-review` | `4bfdd76`, automatic deployment off | No |
| PR #203 on Vercel | Preview only, behind Vercel login | New preview for each push |
| PR #203 on AWS Amplify | A preview was still in progress when last checked. **Target, access protection and settings not verified.** | Unknown |

**Merging PR #203 publishes the staging website.** Its base branch is the one `staging.borsiyeh.com` follows. The server would not follow. Treat that merge as a deployment.

## Can staging share the existing Firebase project?

**Short answer: yes for a short test with a few made-up accounts, but only if the owner accepts it in writing. It does not give separate sign-in.**

Vercel's settings give Preview and Production the same Firebase project, `afghanistanian-scholarships`. The staging server must use the same project to accept those sign-ins.

| Question | Finding |
| --- | --- |
| Can a staging account read production records? | No route found. Production accepts only accounts with its own signed pilot claim. |
| Can a production account use staging? | Not unless its ID is on the staging server's own list. The production claim gives no access there. |
| Are records stored separately? | Designed to be. The staging server has its own disk and refuses to start unless its storage scope is `review`. The actual storage setting was not read. |
| Can staging be opened to the public by a setting? | No. The code keeps review storage closed. Its last startup log says `closed_pilot (default)`. |
| Are sign-in accounts separate? | **No.** Test accounts are real production accounts. |
| Are email limits, password resets, authorized domains and sign-in settings separate? | **No.** A change or a used-up limit affects production too. |
| Does erasing data on staging delete the sign-in account? | **No.** It must be deleted by hand. |
| What if production later opens to the public? | Any leftover test account could then use production. |

### Owner authorization

No written owner authorization of staging isolation requirements was found in the repository. The earlier phone-testing plan (`ops/staging/README.md`, commit `aca014f`) uses a separate Firebase project and says it is "not approved".

If the owner has already required separate sign-in elsewhere, sharing the project **does not meet that requirement**.

| Option | When it fits | Authorization needed |
| --- | --- | --- |
| A. Share the project | Two owner-controlled made-up accounts, a short test, no outside testers | Written acceptance that the test accounts live in production sign-in and will be deleted afterwards |
| B. Separate project | Outside testers, scripted accounts, tests of email, password reset or sign-in settings, or an existing requirement for separate sign-in | Written approval to create a project, enable email and Google sign-in, authorize `staging.borsiyeh.com`, and change the staging settings in Vercel and Render |

**Recommendation: B before anyone other than the owner tests. A is enough for one supervised check.** Nothing was created or changed.

## Conditions before any staging deployment

1. Freebuff fixes C42-01 and adds table tests. This creates a new commit.
2. Someone other than the author reviews the six Mission 42 fixes.
3. CI passes on that exact new commit, and the table checks in `evidence/consolidated/scripts/` pass on it.
4. The owner chooses A or B above in writing.
5. The owner confirms who uses `staging.borsiyeh.com`: this candidate or the phone-testing plan.
6. The owner checks what the AWS Amplify app publishes and whether its previews need a login.
7. In Render, on the staging server only, the owner confirms:
   - `BURSYAR_ORIGIN` is exactly `https://staging.borsiyeh.com`
   - `BURSYAR_STORAGE_SCOPE` is `review`
   - storage is on `/var/data` or in the separate review database
   - `BURSYAR_REVIEW_PILOT_UIDS_JSON` lists only the test accounts
   - `FIREBASE_PROJECT_ID` matches the website
8. `BURSYAR_CLIENT_ADDRESS_MODE` stays off. In `ingress` mode `/health` answers 403 without the secret, so Render's health check would be expected to fail.
9. Enrollment stays closed, and Vercel login stays on.
10. Website and server use the same commit.
11. Only made-up documents are used.
12. The owner approves the deployment in writing, naming the commit.
13. The rollback target for both parts is `4bfdd761c0202d7e303b0feface4032357cce73b`.

## Not verified

- Values of the staging server's settings
- Firebase authorized domains, limits and accounts
- The Amplify app
- Any live request to staging
