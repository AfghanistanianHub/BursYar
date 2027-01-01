# Mission 49: Final GO / NO-GO

**Candidate:** `c353127664383896e704422373be9fc7ca82a42d`. **Date:** 27 December 2026.

| Decision | Result | Main reason |
|---|---|---|
| Technical integration | **NO-GO** | Two new High defects; merging into staging deploys at once |
| Protected staging | **NO-GO** | The same defects, plus missing settings and the open Firebase decision |
| Mission 43 | **NO-GO** | It should start from a corrected, integrated base |
| Hosted authentication testing | **NO-GO** | The conditions in the acceptance plan are not met |
| Public beta | **NO-GO** | No hosted test has been run. Public release remains unauthorised |
| OCR regression (separate) | **GO** | No regression found; C42-09 is fixed |

## What each one needs

**Technical integration**
1. Fix A49-01: Google sign-in is blocked by the new CSP.
2. Fix A49-02: the account-linking prompt is lost after a redirect.
3. Add tests that use the real Firebase SDK and real headers (A49-06).
4. Get CI green on the merged commit.
5. Have the fixes rechecked. This can be a short, focused audit.

**Protected staging**
1. Integration is GO.
2. The owner decides on Firebase, and the settings are in place.
3. The build stops when settings are wrong (A49-05).
4. Amplify triggers and preview access are checked in AWS (A49-07).

**Mission 43**
1. Integration is GO and staging runs the corrected version.
2. Mission 43 does not depend on hosted sign-in, or hosted testing has passed.

**Hosted authentication testing**
1. Protected staging is GO.
2. Synthetic accounts and test inboxes are approved.

**Public beta**
1. All 30 hosted tests pass.
2. A49-03, A49-04 and A49-09 are closed.
3. A separate production Firebase project is in use.
4. The open OCR limits are accepted or closed, including physical devices and translations.
5. The owner gives separate written approval.

## What is already good

- Email verification, pilot enrolment and backend access rules are intact.
- Forged tokens, wrong projects and unsupported sign-in methods are refused.
- Accounts cannot reach each other's documents, and erased data stays erased.
- The reported CI results are genuine.
