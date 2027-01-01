# Mission 49: Protected staging acceptance plan

**Status: do not start yet.** 0 of the tests below have been run on the hosted site.

## 1. Before starting

| # | Condition | Who |
|---|---|---|
| P1 | A49-01 and A49-02 fixed, with real-SDK tests, and reviewed | Developer |
| P2 | CI green on the exact commit to be merged into staging, not only on its parent | Developer |
| P3 | Firebase decision made and set up | Owner |
| P4 | Vercel and Render variables set; the `--env` check passes in the build | Owner, developer |
| P5 | Amplify triggers and preview access checked in AWS | Owner |
| P6 | Vercel login wall confirmed on staging | Auditor |
| P7 | Synthetic accounts and test inboxes approved | Owner |
| P8 | Previous staging versions written down for rollback | Developer |

Pushing to the staging branch deploys the front end at once. The Render backend must be deployed by hand to the same commit.

## 2. Tests

Use `https://staging.borsiyeh.com` only, with synthetic accounts and documents.

**Setup**

| # | Test | Pass when |
|---|---|---|
| 1 | Read the site and backend versions | Both show the approved commit |
| 2 | Open staging without a Vercel login | Redirected to Vercel login |
| 3 | Read the headers of `/__/auth/iframe` and `/__/auth/handler` | Google's page loads and its script is not blocked |
| 4 | Watch the browser console during sign-in | No CSP error |

**Email**

| # | Test | Pass when |
|---|---|---|
| 5 | Register | One account; one email arrives in a real inbox |
| 6 | Use private pages before verifying | Refused with 403 |
| 7 | Open the verification link, then open it again | First works; second is explained clearly |
| 8 | Open a really expired link | Clear message and a way to ask for a new one |
| 9 | Reset the password | Old password fails, new one works, same user ID |
| 10 | Register the same address again | No second account |
| 11 | Press resend several times | A waiting time applies |

**Google**

| # | Test | Pass when |
|---|---|---|
| 12 | New Google account by popup | Signed in, not enrolled |
| 13 | Popup blocked, so redirect is used | Signed in after returning |
| 14 | Google with an existing password address, by popup | Link prompt; same user ID after linking |
| 15 | The same by redirect (A49-02) | The same prompt appears |
| 16 | Cancel the Google window | Email sign-in works soon after |
| 17 | Redirect with a disabled account (A49-03) | A clear message |

**Sessions and isolation**

| # | Test | Pass when |
|---|---|---|
| 18 | Sign out in one of two tabs (A49-04) | The other tab signs out too |
| 19 | Switch from account A to B | Nothing from A remains visible |
| 20 | B requests A's document by its ID | Refused |
| 21 | Register an address without verifying, then sign in with Google as its owner; try to refresh the first session (A49-09) | The first session is refused |
| 22 | Send a staging token to the production backend | Refused with 401 (option A: 403) |
| 23 | Keep a session open for more than one hour | Token renews without an error |
| 24 | Disable an account during a session | The next private request is refused |

**Devices**

| # | Test | Pass when |
|---|---|---|
| 25 | iPhone Safari, normal and private | Tests 12-15 pass |
| 26 | Android Chrome on a slow connection | Tests 5 and 12-15 pass |
| 27 | Desktop Safari and Firefox | Tests 12-15 pass |
| 28 | An in-app browser, for example WhatsApp or Telegram | Works, or gives clear guidance |

**Data**

| # | Test | Pass when |
|---|---|---|
| 29 | Save scholarships, link Google, sign in again | Saved items unchanged |
| 30 | Upload, export, erase, then restart the review server | Export is correct; nothing returns after erasure |

## 3. Stop at once if

- one account sees another account's data
- an unverified or unenrolled account opens a private page
- the login wall is missing
- a real student's account or document appears

Then return the front end and the review backend to the versions noted in P8.

## 4. After the tests

Delete the synthetic accounts by user ID. Record each test as pass, fail or not run, with the date, browser and commit. "Not run" never counts as a pass.
