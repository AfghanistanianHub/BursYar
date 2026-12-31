# PR #208: controlled merge record

The owner approved updating and merging #208 on 31 December 2026, including the staging deployment.

| | |
|---|---|
| Tested head | `c2287430fed873dd3904e6bde5db2fece774cbc5` (the reviewed branch, the approved test fix and #209) |
| Merge commit | `1400c61f87936c5fd0d64cdc8fbe0d5f86024f72`; its files are identical to the tested head |
| Staging deployment | `dpl_9qsBLaH5nTsDCSQ2J9PvC6P55uqr`, serving `staging.borsiyeh.com` |
| Rollback reference | `dpl_5BiYsKUZGjLPnFykyaJYvqWJgrit`, commit `a0fc4556`. It was serving staging and passed the smoke test just before the merge |
| Scope | CSS, tests, one CI step and documents. No JavaScript, server, sign-in, Firebase, OCR or translation file |

## Before the merge

- Every CI check passed on the tested head. Two automated reviews found nothing; CodeRabbit is switched off for this branch.
- Unit tests: 1,461 passed, 0 failed, 5 skipped. Both dependency audits: 0. Evaluation and release checks passed. Mission 54 check: 27 of 27.

## After the merge

- 82 of 82 comparable files on staging match a build of the tested head.
- 24 page loads in three languages: no errors, no sideways scrolling, and the same text as before.
- Same security headers and API responses. Signed-out requests for private data are still refused, and login protection is still on.
- The new text sizes were measured on the live pages.
- `main` and the production front end are unchanged. The staging backend was not redeployed.

Not tested on staging: signed-in pages, where some of the colour changes appear. CI covers them with synthetic data.

## Follow-ups

- **Test race, not from #208:** the "M28-D01 cooldown timer" test in `tests/mission33-remediation.test.js` failed once on a busy machine, then passed 30 of 30 alone and in a full run. It can finish polling just before the timer fires. It should wait for the notification itself.
- **Story counter at 8px on phones:** older than #208, which raised only the desktop size. Added to BY-14.
