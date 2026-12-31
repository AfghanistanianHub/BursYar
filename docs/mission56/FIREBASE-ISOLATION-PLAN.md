# Plan: a separate Firebase project for staging

**Status: approved by the owner on 31 December 2026 (Mission 57).** The code in section 8 is on #207, not merged. Nothing has been created or changed in Firebase, Google Cloud, Vercel or Render yet. What the owner still has to do is in one list: `docs/mission57/OWNER-CHECKLIST.md` on #207.

**Recommendation:** one new Firebase project on the free plan, used by staging only. Production keeps `afghanistanian-scholarships`. Previews get no sign-in at first.

This updates `audit/mission49/FIREBASE-ENVIRONMENT-DECISION.md`. It replaces owner decision C1 of 27 December 2026, which kept the shared project. `STAGING_PROJECT` below stands for the new project ID.

## 1. Why

Staging and production share one user list today. A staging token is a valid production identity; only the server's enrolment rule stops it. Firebase advises [a separate project for each release stage](https://firebase.google.com/docs/projects/dev-workflows/general-best-practices) and says staging [should never talk to the production project](https://firebase.google.com/docs/projects/api-keys).

With two projects, each server refuses the other's tokens, because `engine/auth.js` checks the token's issuer and audience against its own project.

## 2. Project and access

| Setting | Value |
|---|---|
| Plan | Spark (free), no billing account |
| Environment type in the console | Unspecified for staging, *Production* for the existing project |
| Owners | The owner, plus one backup person. Two-step verification on both |
| Everyone else | No role, or Viewer for a named tester |
| Service account keys | None. The server verifies tokens without one (`docs/KEYLESS-FIREBASE-AUTH.md`) |
| Analytics, Hosting, Storage, Functions | Off |
| Apps | One web app, "BursYar staging" |

## 3. Sign-in

| Setting | Value |
|---|---|
| Methods | Google and Email/Password only. Email link, phone and anonymous off |
| One account per email address | On |
| Email enumeration protection | On. It is [the default for new projects](https://docs.cloud.google.com/identity-platform/docs/admin/email-enumeration-protection), so confirm it |
| Password policy | The same as production |
| Google consent screen | Name "BursYar staging", in *Testing*, with named test users |
| Email templates | Subject starts with "[STAGING]" |
| Email limits | [150 password resets and 1,000 verifications a day](https://firebase.google.com/docs/auth/limits), separate from production |

## 4. Authorized domains

| Place | Exact entries |
|---|---|
| Firebase authorized domains | `staging.borsiyeh.com` and `STAGING_PROJECT.firebaseapp.com` |
| Remove | `localhost` and `STAGING_PROJECT.web.app`, if present. Local work uses the emulator |
| Google OAuth origin | `https://staging.borsiyeh.com` |
| Google OAuth redirect | `https://staging.borsiyeh.com/__/auth/handler` |
| Never add | Any `*.vercel.app` address, or a production address |

The sign-in handler is served from staging's own address through a rewrite. Firebase lists this as [a supported fix](https://firebase.google.com/docs/auth/web/redirect-best-practices) for browsers that block third-party storage.

After the switch and a stable week, remove `staging.borsiyeh.com` from the production project. That is a production change and needs its own approval.

**Web API key.** It is not a secret, but limit it to the Identity Toolkit and Token Service APIs. Do not add a website restriction to this key at first: the review server uses the same key and sends no website address, so it would be refused.

## 5. Database isolation

| Data | Production | Staging | Action |
|---|---|---|---|
| Accounts | `afghanistanian-scholarships` | `STAGING_PROJECT` | New |
| Documents and profiles | Supabase, scope `production` | SQLite on the review server's own disk, scope `review` | None. Already separate |
| AI use limits | Production storage | Review server | Confirm by name only |
| Firestore | Not used by the site or server code | **Do not create it** | None |

- Records are stored under a hash of the user ID. New accounts get new IDs, so old staging records become unreachable. Delete them after the switch.
- Never copy production accounts or documents to staging, and never use import or bulk delete in either project.

## 6. Security rules

Without a Firestore database there is nothing to expose. If one is ever created, choose locked mode and publish the repository's `firestore.rules` before any other use. Those rules allow reading published scholarships and refuse everything else, including every write.

Rules are tested in the emulator (`npm run test:emulator`), which runs in CI. The server stays the real gate for documents: a valid token from its own project, a verified email, an entry in the review list, and consent.

## 7. Settings by host

Names only. Keys are typed into the dashboards by the owner and never sent in chat or saved in the repository.

**Vercel, "staging" environment**

| Name | Value |
|---|---|
| `VITE_AUTH_ENVIRONMENT` | `staging` |
| `VITE_AUTH_HANDLER_MODE` | `same-origin` |
| `VITE_AUTH_AUTHORIZED_HOSTS` | `staging.borsiyeh.com` |
| `VITE_PUBLIC_SITE_URL`, `BURSYAR_ORIGIN` | `https://staging.borsiyeh.com` |
| `VITE_FIREBASE_PROJECT_ID`, `FIREBASE_PROJECT_ID` | `STAGING_PROJECT` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `STAGING_PROJECT.firebaseapp.com` |
| `VITE_FIREBASE_API_KEY`, `FIREBASE_WEB_API_KEY` | The new web key |
| `BURSYAR_STORAGE_SCOPE` | `review` |
| `RENDER_EXTERNAL_URL` | `https://bursyar-release-review.onrender.com` |
| `BURSYAR_REVIEW_PILOT_UIDS_JSON` | The new test accounts' IDs |

**Vercel, previews.** Limit the production Firebase variables to *Production* only.

**Render, `bursyar-release-review`.** Change `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY` and `BURSYAR_REVIEW_PILOT_UIDS_JSON`. Keep `BURSYAR_ORIGIN`, the storage settings and closed enrolment as they are.

**Production.** #207's build guard also requires new variables for production before it can ever reach `main`. They are listed in `docs/mission48/OWNER-ACTIONS.md`, OA-03.

## 8. Code changes needed

**Done on #207 (Mission 57), except that the staging project ID is still missing.** Items 2, 4 and 5 are applied by `scripts/configure-staging-firebase.mjs` once the ID is known. For item 3 the owner chose previews with sign-in off. The list below is the plan as approved.

1. **Staging builds are refused by #207's guard. This blocks the merge.** The guard compares `VITE_AUTH_ENVIRONMENT` with `VERCEL_ENV`, but Vercel [only ever reports](https://vercel.com/docs/environment-variables/system-environment-variables) production, preview or development there. I simulated a fully configured staging build: it failed with `VERCEL_ENV=preview`. Fix: read `VERCEL_TARGET_ENV`, which carries the name of a custom environment, and accept "staging" only when it says so. Production must stay impossible to relabel.
2. **Contract:** fill in staging in `config/auth-environments.json` and set it to active.
3. **Previews:** the guard also refuses every preview until previews have a project. Decide between a preview with sign-in off (recommended; needs a small rule) and using `STAGING_PROJECT` with Google off.
4. **Rewrites:** add `/__/auth/:path*` and `/__/firebase/init.json` in `vercel.json` for `staging.borsiyeh.com` only.
5. **Content security policy:** it names only the production Firebase address. Add the staging address for the staging host only.
6. **Tests:** production settings refused on staging, staging settings refused on production, and a relabelled build refused.

## 9. Order of work

| Step | Who | Needs approval |
|---|---|---|
| 1. Approve this plan and replace decision C1 | Owner | Yes |
| 2. Create the project with sections 2 to 4 | Owner | Yes |
| 3. Send the project ID only. It is not secret | Owner | – |
| 4. Prepare and test the code in section 8 | Claude | Yes |
| 5. Attach the staging branch and `staging.borsiyeh.com` to Vercel's "staging" environment, and enter its variables. Keep deployment protection on | Owner | Yes |
| 6. Create synthetic accounts and enter their IDs | Owner | Yes |
| 7. Change Render, then merge #207 straight after | Owner, Claude | Yes |
| 8. Run section 10 | Claude | – |
| 9. Clean up old test accounts in production, one by one by ID | Owner | Yes |

Between the two halves of step 7, staging sign-in fails with a clear message. Production is not touched.

**Test accounts.** Five are enough: Google, email verified, email not verified, verified but not on the list, and one to delete. Use invented names and mailboxes made for testing. Never give them the production claim `bursyarDemo`.

## 10. Verification

Staging is accepted only when every line passes.

| Check | Expected |
|---|---|
| `npm run validate:auth-env -- --env staging` with real settings | Pass |
| Project ID in the published files | `STAGING_PROJECT` only; the production ID absent |
| `/__/auth/handler` and `/__/firebase/init.json` on staging | Come from the staging project |
| Google sign-in by popup and redirect, in Chrome, Safari and Firefox | Returns to documents |
| Email sign-in, verification and password reset | Links open on staging |
| Staging token sent to the production server | 401 |
| Production token sent to the staging server | 401. Use a synthetic account |
| Unverified account, and account not on the list | Refused, with a clear message |
| One user opening another's document | 404 or 403 |
| Sign-in from an address that is not listed | Refused by Firebase |
| Upload without consent | Nothing sent |
| Signed out: list, guided example, sign-in prompt | Work in all three languages |
| Production before and after | Same version, headers and sign-in |

## 11. Rollback

1. Restore the previous staging deployment in Vercel.
2. Put the three old Render values back at the same time. One without the other breaks sign-in.
3. Leave the new project in place, with sign-in methods off, until the cause is known.

Production needs no rollback, because no step before 9 changes it.

## 12. Cost and open questions

No cost is expected on the free plan. The plan does not need a billing account.

- Is the existing production project on the free or paid plan? I have not looked.
- Who is the second owner?
- Is Vercel's "staging" environment included in the current plan for this use? It exists already, but no branch or domain is attached.
