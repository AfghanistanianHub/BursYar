# Mission 57: owner checklist for the staging Firebase project

This is the only current list. It replaces OA-02 to OA-06 in `docs/mission48/OWNER-ACTIONS.md` for staging and previews.

No billing account, service account key, account import or deletion is needed. Never paste a key, password or code into chat.

## A. Only the owner can do these

1. **Create the project.** In the Firebase console, create a project named "BursYar staging" on the free Spark plan. Turn Analytics off. Do not create Firestore, Storage, Hosting or Functions.
2. **Register one web app**, "BursYar staging".
3. **Turn on two sign-in methods:** Google and Email/Password. Leave the others off.
4. **Set the authorized domains** (Authentication → Settings) to `staging.borsiyeh.com` and `PROJECT_ID.firebaseapp.com`. Remove `localhost` and `PROJECT_ID.web.app` if they are listed. Never add a `*.vercel.app` or production address.
5. **Add staging to the Google web client** (Google Cloud → Credentials → the web client that Firebase created). Keep its existing entries.
   - JavaScript origin: `https://staging.borsiyeh.com`
   - Redirect: `https://staging.borsiyeh.com/__/auth/handler`
6. **Create the test accounts** with invented names and mailboxes made for testing: two with a password, and one Google account added as a test user on the consent screen. Leave one password account off the list in step 7.
7. **Send two things in chat:** the project ID, and the user IDs of the accounts that may use staging. Neither is secret.
8. **Type the project's web API key into the dashboards**, at cutover:
   - Vercel, "staging" environment: `VITE_FIREBASE_API_KEY` and `FIREBASE_WEB_API_KEY`
   - Render, `bursyar-release-review`: `FIREBASE_WEB_API_KEY`

## B. Claude can do these after a separate approval

1. Run `node scripts/configure-staging-firebase.mjs PROJECT_ID --write` on #207 and run every suite again.
2. In Vercel's "staging" environment, set the three project values and add `BURSYAR_REVIEW_PILOT_UIDS_JSON`. The other names are already there.
3. Attach the branch `work/mission34-public-beta-readiness` and the domain `staging.borsiyeh.com` to that environment. Deployment protection stays on.
4. Limit the shared `VITE_FIREBASE_*` variables to Production. Until then every preview build is refused.
5. On `bursyar-release-review`, set `FIREBASE_PROJECT_ID` and `BURSYAR_REVIEW_PILOT_UIDS_JSON`, and deploy the matching server code.
6. Merge #207, then check live sign-in, the document lifecycle and that production did not change.

Do steps 2 to 6 together. Staging sign-in does not work between the first and the last of them.

## Not part of this work

Production settings, `main`, production accounts and documents, and turning on sign-in for previews.
