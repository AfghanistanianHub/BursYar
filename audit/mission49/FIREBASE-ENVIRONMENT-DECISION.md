# Mission 49: Firebase environment decision

**Recommendation: use a separate, free Firebase project for staging and previews. Keep `afghanistanian-scholarships` for production only.**

**This needs the owner's decision.** Nothing was changed or created.

## 1. The conflict

| Source | Says |
|---|---|
| Owner decision C1, 27 December 2026 (`docs/mission42/OWNER-DECISIONS-2026-12-27.md`) | Work with the account that already exists. Staging shares the production project |
| Mission 48 contract (`config/auth-environments.json`) | Staging and previews must use a different project. The validator refuses the shared one |

Both cannot be true. Today Vercel follows the first: production, staging and every preview use the same project.

## 2. Comparison

| Question | A. Shared project (today) | B. Separate project (recommended) |
|---|---|---|
| Identity isolation | None. One user list for all | Full. Separate user lists |
| Token isolation | A token from staging is valid on production's backend too. Only the pilot claim stops it | Each backend refuses the other's tokens |
| Production accounts | A test clean-up or wrong setting can hit real users | Tests cannot reach real users |
| Access to stored data | Separate databases, but the same user ID exists in both | Separate databases and IDs |
| Google and email delivery | Tests use production's daily email limit | Separate limits |
| Sign-in addresses | Staging must be an allowed address in production | Each project allows only its own |
| Cost | None | None expected on the free plan |
| Work needed | Small, but the contract must be rewritten | About ten settings, plus small code changes |
| Public launch | Not suitable | Suitable |

**What Firebase says:**
- Every app in a project [shares one user database](https://firebase.google.com/docs/auth/users).
- Staging should [not use real user data](https://firebase.google.com/docs/projects/dev-workflows/overview-environments), and environments exist to test without affecting users.
- The free plan allows [1,000 verification and 150 password-reset emails a day](https://firebase.google.com/docs/auth/limits). I could not see which plan the project uses. On the free plan, 150 test resets in option A would stop password recovery for real students that day.

**Why B is safest.** In option A, one server rule separates test accounts from production. In option B, the token itself is refused. BursYar holds identity and education documents, so the second layer is worth a small amount of setup.

## 3. Settings for option B

`STAGING_PROJECT` stands for the new project's ID.

**Firebase, new project**
1. Turn on Email/Password and Google sign-in only.
2. Keep "one account per email address". Turn on email enumeration protection.
3. Authorized domains: exactly `staging.borsiyeh.com`, plus the project's own `firebaseapp.com` address. No `*.vercel.app` address.
4. Google OAuth web client:
   - Origin: `https://staging.borsiyeh.com`
   - Redirect: `https://staging.borsiyeh.com/__/auth/handler`
5. Mark the old project as "production" in the Firebase console.

**Vercel, staging branch only**

| Name | Value |
|---|---|
| `VITE_AUTH_ENVIRONMENT` | `staging` |
| `VITE_AUTH_HANDLER_MODE` | `same-origin` |
| `VITE_AUTH_AUTHORIZED_HOSTS` | `staging.borsiyeh.com` |
| `VITE_PUBLIC_SITE_URL`, `BURSYAR_ORIGIN` | `https://staging.borsiyeh.com` |
| `VITE_FIREBASE_PROJECT_ID`, `FIREBASE_PROJECT_ID` | `STAGING_PROJECT` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `STAGING_PROJECT.firebaseapp.com` |
| `VITE_FIREBASE_API_KEY` | the new project's web key |

**Vercel, previews.** Limit the existing production Firebase variables to *Production*. Previews then have no sign-in, or use `STAGING_PROJECT` with Google off.

**Vercel, production.** Set `VITE_AUTH_ENVIRONMENT=production`, `VITE_AUTH_AUTHORIZED_HOSTS=bursyar.vercel.app`, and `VITE_PUBLIC_SITE_URL` and `BURSYAR_ORIGIN` to `https://bursyar.vercel.app`. Change the handler mode to `same-origin` only after A49-01 is fixed and `https://bursyar.vercel.app/__/auth/handler` is registered with Google.

**Render, `bursyar-release-review`**

| Name | Value |
|---|---|
| `FIREBASE_PROJECT_ID` | `STAGING_PROJECT` |
| `FIREBASE_WEB_API_KEY` | the new project's web key (missing from the Mission 48 list) |
| `BURSYAR_ORIGIN` | `https://staging.borsiyeh.com` |
| `BURSYAR_STORAGE_SCOPE` | `review` |
| `BURSYAR_REVIEW_PILOT_UIDS_JSON` | the new test accounts' user IDs |

**Code, in a normal reviewed change**
1. Fill in the staging and preview entries in `config/auth-environments.json`.
2. Add `/__/auth/:path*` and `/__/firebase/init.json` rewrites for `staging.borsiyeh.com` to the new project.
3. Apply the A49-01 fix for both projects' exact addresses.
4. Run the `--env` check in the Vercel build (A49-05).

**Moving over.** Staging accounts must be created again with new user IDs. Delete the old synthetic accounts from the production project one by one, by ID. Do not move any real account.

## 4. If the owner keeps option A

This is acceptable only for a short, closed test, with all of these conditions:
1. The owner accepts it in writing, with an end date before public beta.
2. Only synthetic accounts are used, and their IDs are listed.
3. No test account ever gets the production claim `bursyarDemo`.
4. The review server keeps its own ID list, and public enrolment stays off.
5. No bulk deletion or import is ever run in the project.
6. Tests stay under 50 emails a day.
7. Previews lose the Firebase variables.
8. The Mission 48 contract and validator are changed openly to record the exception.

Option A is **not** acceptable for public beta.
