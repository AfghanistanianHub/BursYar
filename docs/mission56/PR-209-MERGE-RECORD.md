# PR #209: controlled merge record

The owner approved this merge on 31 December 2026, for #209 only, including its automatic staging deployment.

## Before the merge

| Check | Result |
|---|---|
| Reviewed head | `13fc63a9ce827e6bf9e646da286da37c39a26b01`, unchanged |
| Base | `work/mission34-public-beta-readiness` at `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b`, no conflicts |
| Production dependency audit | 0 vulnerabilities, rerun |
| Full dependency audit | 0 vulnerabilities, rerun |
| CI | Every check passed, in both the push and pull request runs |
| Site files | 82 of 83 built files are byte-identical to the baseline. Only the commit stamp in `index.html` differs |
| Files changed | `package.json`, `package-lock.json`, two tests, `docs/mission55/` |

### Staging and rollback reference

| | Front end (Vercel) | Backend (Render `bursyar-release-review`) |
|---|---|---|
| Deployment | `dpl_2swcGmrbrkxjwDdL18ZuCi1PaZ94` | `dep-dcomme68bjmc73999qe0` |
| Commit | `316c0d26` | `1efeef92` |
| Changed by this merge? | Yes, rebuilt automatically | No, automatic deploys are off |

**The rollback was checked, not performed.** The old deployment is ready and answers on its own address, and all 82 comparable files match a fresh build of `316c0d26`.

To roll back:
1. Point `staging.borsiyeh.com` back to `dpl_2swcGmrbrkxjwDdL18ZuCi1PaZ94` in Vercel. This is the quick route.
2. Revert the merge commit on the staging branch, or the next push brings the change back.

### What stays unchanged

| | Before the merge | Why the merge does not affect it |
|---|---|---|
| `main` | `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` | The merge targets another branch |
| Production front end | `dpl_5mSC5FKCYFHeu7Wcs4AM3jNAmPXT`, commit `c0b52e95` | Built from `main` only |
| Production backend | `dep-dcq0vd59el5s73fe0pc0`, commit `c0b52e95` | Follows `main`, automatic deploys are off |
| Production Firebase | Not touched | No Firebase configuration, rules or deploy step is in the change, and no workflow that runs on this branch deploys |

**Known and not changed here:** staging is built with the production Firebase project for sign-in. For that reason the smoke tests stay signed out and create no accounts. An isolated staging environment already exists in Vercel but no branch uses it.

## Accepted Firebase tooling risks

#209 forces newer versions of some packages than their authors declare.

| Package | Declared by | Asks for | Gets | Where it runs | Risk |
|---|---|---|---|---|---|
| `glob` | `firebase-tools` 15.40.0 | 14 | 15.0.20 | Emulators and tests | File matching could differ |
| `glob` | `archiver-utils`, `exegesis` | 10 | 15.0.20 | Emulators and tests | Same |
| `tar` | `firebase-tools`, `node-gyp` | 7 or 8 | 8.2.3 | Emulators and tests | Packing for App Hosting deploys was not tested |
| `rimraf`, `minimatch` | Inside `firebase-admin` | Older releases | 6.1.7, 11.0.31 | Backend | Low: declared by these packages, but their code never calls it |

**Why this is acceptable:** the Firebase emulator suites pass in CI, and Mission 55 compared the affected calls before and after. `firebase-tools` is not part of the site or the running backend.

**Limits:**
- Do not use this install for App Hosting deploys. Test any other `firebase deploy` in a non-production project first.
- The overrides are exact versions, so a new advisory needs a manual change.
- The staging backend does not run these packages until someone deploys it. Its first deploy needs its own check.
- Package signatures were not verified.

## Upstream migration plan

Checked against the npm registry on 31 December 2026, with trial installs outside this repository.

| Step | Change | What the trial showed | Result |
|---|---|---|---|
| 1 | `firebase-admin` 14.5.0 → 14.7.0 | 0 advisories; `rimraf`, `glob` and `minimatch` are no longer installed by it | Remove the two `@google-cloud/firestore-api` overrides |
| 2 | `firebase-tools` 15.40.0 → 16.0.1 | Uses `tar` 8.2.3 by itself. 3 moderate advisories remain, through `glob` | Remove the `tar` override, keep `glob` |
| 3 | Wait for `firebase-tools`, `archiver-utils` and `exegesis` to accept a fixed `glob` | None does today | Remove the `glob` override |

- Each step is a separate pull request, with both audits, the unit tests and every emulator suite.
- Step 1 comes first because it is the only one that affects the backend. It also needs a staging backend check.
- Step 2 is a major version, so read its release notes first.
- Recheck step 3 monthly, or when an advisory appears.

The trials checked installation and advisories only. They did not run BursYar on the new versions.

## After the merge

| | Result |
|---|---|
| Merge commit | `a0fc4556ca7ccf9135b06f648de4326dc8d83981`; its files are identical to the reviewed head |
| New staging deployment | `dpl_5BiYsKUZGjLPnFykyaJYvqWJgrit`, ready, serving `staging.borsiyeh.com` |
| Regressions found | None |

### Staging smoke tests

The same tests ran before and after the merge.

| Check | Result |
|---|---|
| Served files | 82 of 82 identical to the build of the reviewed head |
| Pages | 24 loads: eight pages, in English and Dari at 390px and Pashto at 1440px. No errors, no sideways scrolling, and the same text as before |
| Privacy | Same security headers. The browser contacted only the staging host, and stored only the language choice |
| Authentication | Documents, plans, profile and account data still refuse signed-out requests (401) |
| Protection | Still on: a visitor without access is redirected to the Vercel login |
| Backend health | OK, same response as before |

Not tested on staging: signing in, uploads and OCR on a real account. Staging uses the production Firebase project, so no account was created. CI covers these flows with emulators and synthetic data.

### Production, rechecked after the merge

`main`, the production front end and the production backend are all on the same commit and deployment as before. No Firebase setting was read or changed.

### CI on the merge commit

`verify`, `docling-integration`, `presidio-integration`, `trafilatura-integration` and `macos-helper` pass in both runs. `browser`, `visual-ux`, `scan-webkit` and `emulator` were still running when this was written; see the checks on the commit for their final state.
