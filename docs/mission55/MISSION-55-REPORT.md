# Mission 55: dependency security and CI recovery

`verify` on the V4 candidate was failing for three separate reasons, each hidden behind the one before. All three are fixed.
`npm audit` now reports 0, for production and for the whole tree. No application code changed.

| | Commit |
|---|---|
| Baseline (`work/mission34-public-beta-readiness`) | `316c0d26e0db24c6a77eadb5c4dc17cc72eb650b` |
| Last commit that changes code, tests or packages | `3dce58c` |

Later commits only add this folder. The final commit hash and its CI results are in the pull request, because a file cannot contain the hash of its own commit.

## What was failing

| # | Failure in `verify` | Cause | Fix |
|---|---|---|---|
| 1 | `npm audit --omit=dev`: 7 moderate | `package.json` pinned versions that have since been reported | Raised the two pins and updated the lockfile |
| 2 | `plan-storage-limits.test.js` | Fixed dates in the fixture, real clock in the store | Controlled clock |
| 3 | `mission34-enrollment.test.js`, at random | The test called the server before its port was open | Waits for the port, within its existing 20 s deadline |

Number 3 was not in the brief. It appeared in the first CI run after 1 and 2 were fixed, and had also failed two earlier runs, on 28 December. It is included because `verify` stays unreliable without it.

## Advisories

Full reports: [production before](evidence/audit-before-production.txt), [production after](evidence/audit-after-production.txt), [everything before](evidence/audit-before-all.txt), [everything after](evidence/audit-after-all.txt).

**Production, 7 findings.** All come from one path:
`firebase-admin` → `@google-cloud/firestore` → `@google-cloud/firestore-api` 0.2.0 → `google-gax` 5.0.8 → `rimraf` → `glob` → `minimatch` → `@isaacs/nonrecursive-glob-match`

| Package | Before | After | Advisories |
|---|---|---|---|
| `rimraf` | 6.1.4 | 6.1.7 | through `glob` |
| `glob` | 14.0.6 | 15.0.20 | GHSA-c2rc-mfgr-7g6v, GHSA-hp5p-9wvv-f553, GHSA-ph72-6qx5-m2gq, GHSA-w4g8-mp59-hhc3 |
| `minimatch` | 11.0.10 | 11.0.31 | GHSA-p9q2-3w37-w9wr, GHSA-49wm-jrhm-7jr8, GHSA-2mvf-44v5-7m6v, GHSA-69rp-mmxg-f33g, GHSA-x3pc-7mcg-p4r2 |
| `@isaacs/nonrecursive-glob-match` | 1.1.10 | 1.1.14 | GHSA-69rp-mmxg-f33g |
| `google-gax`, `gaxios`, `gcp-metadata` | unchanged | unchanged | only through `rimraf` |

**Development tools only.** All through `firebase-tools`, which runs the emulators and is not deployed.

| Package | Before | After | Advisories |
|---|---|---|---|
| `tar` | 7.5.24 | 8.2.3 | 33, highest severity high; listed in the full report |
| `js-yaml` | 4.3.2 | 4.3.3 | GHSA-2xrw-5p2q-h55j (high) |
| `glob` | 10.5.0 and 14.0.9 | 15.0.20 | the `glob` advisories above, plus GHSA-3g3m-2fjr-6pw4 |
| `minimatch` | 9.0.9 and 11.0.22 | 11.0.31 | the `minimatch` advisories above, plus GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4 |

## Are the versions right?

- `rimraf` 6.1.7 and `minimatch` 11.0.31, as proposed, are the newest releases and have no known advisories as of 31 December 2026.
- `js-yaml` and one `minimatch` copy were in-range updates from plain `npm audit fix`. `--force` was not used.
- `glob` and `tar` under `firebase-tools` needed two new overrides. The newest `firebase-tools` (16.0.1) still asks for `glob` ^14, so upgrading it would not have cleared the report.
- The [lockfile changes](evidence/lockfile-changes.txt) are limited to these packages and their own dependencies. 30 entries disappear, mostly because one copy of `glob` replaces three.

Some packages now get a newer major version than they declare, so their real calls were compared on the old and new installs:

| Check | Result |
|---|---|
| Node versions accepted by the new packages | 22 and later; this project requires 24 |
| `npm ci`, then `npm ls --all` | No errors |
| Firestore client, Firestore admin client and Firebase auth load and construct | Same as before |
| `rimraf` in `google-gax` and `gaxios` | Declared but never called by their code |
| `firebase-tools` file listing, `archiver-utils` and `exegesis` matching, `rimraf` delete, `tar` create and extract | Same output as before |
| Firebase emulator suites | Run in CI; see the pull request |
| Built site | Identical to the baseline except the commit stamp in `index.html` |

## The date test

The plans in the test were assessed on a fixed date, 29 November 2026. The store removes deletion records older than 30 days and then refuses any plan older than the newest one it removed. The test ages its deletions to 31 days before *today*. From 30 December that date is later than the plans, so the store refused them. The store was right; the test had expired.

`node:test` now sets the clock to 30 November 2026, 12:00 UTC, for each test in the file. Only `Date` is controlled. The clock moves forward three hours after the deletions, so they really are "hours old", as the test's own comment says.

- No assertion was changed or removed.
- With the computer's date moved by −20, 0, +30, +400 and +4,000 days, the new test passes every time. The old one passes at −20 days and fails today and at +400; setting the clock directly, it passes on 29 December and fails from the 30th.
- With the store broken on purpose (records removed immediately, after 1 hour, after 40 days, or no size limit), the new test fails each time. The old one missed the 1-hour case.
- The whole unit suite also passes with the date moved forward 45 and 365 days, so no other unit test is waiting to expire.

## The startup race

The server prints its status before its port is open, and the test took the message as "ready". With the port opened 150 ms late on purpose, the old test fails with the same `ECONNREFUSED` as in CI and the new one passes. The assertions are unchanged, and the test still fails if the expected enrolment state is wrong.

## Results

On `3dce58c`, and on a trial merge with [PR 208](https://github.com/AfghanistanianHub/BursYar/pull/208) at `933f40a`:

| Check | Mission 55 | With PR 208 |
|---|---|---|
| `npm audit`, production and full | 0 | 0 |
| Unit tests | 1,459 pass, 0 fail, 5 skipped | 1,461 pass, 0 fail, 5 skipped |
| Evaluation, storage, capacity, `release:check`, build | Pass | Pass |

The same 5 tests are skipped on the baseline.

Mission 54 browser check on that trial merge: 27 of 27 in six of seven runs. The other run gave 26, because of a race in the check itself: it waits for the first error notice and then expects both at once. The check belongs to PR 208, so it is not changed here.

These ran on `32b069b`, before the `glob` and `tar` overrides, which do not affect the built site:

- `npm run test:browser`: pass.
- Visual checks: 345 of 345, and 108 dashboard and 108 public-page screenshots with no failures.
- Documents, OCR, accounts, erasure and two-tab browser suites: pass, apart from the two below.
- `mission42-transcript-tables` and `document-ocr-integration` each fail one case on the local machine. Both fail the same way on the untouched baseline there.

WebKit, the emulators, Docling, Presidio, Trafilatura and macOS ran only in CI. Those results are in the pull request.

Security, privacy, OCR, sign-in and application files are untouched: the change is `package.json`, `package-lock.json` and two test files.

## Remaining risks

1. **CI will fail again from 7 January 2027 unless research is re-checked.** 13 scholarship rows were last checked on 23 December and have a 14-day limit. That gate works as intended: someone must re-read the sources. It must not be worked around.
2. **New advisories can appear at any time.** The production count rose from 3 to 7 within about an hour on 31 December. The overrides are exact versions, so a future advisory needs another edit.
3. **`firebase-tools` runs with newer `glob` and `tar` than its authors tested.** Its App Hosting deploy, which this project does not use, was not run. The commit `3dce58c` can be reverted alone; the production audit stays at 0.
4. **PR 208's own browser check can fail at random**, as described above. In `verification/mission54-design-system-browser.mjs`, waiting for the second notice (`error.nth(1)`) instead of the first should fix it.
5. **Package signatures were not verified.** `npm audit signatures` needs a host this environment blocks. Lockfile integrity hashes were enforced by `npm ci`.

## Merge order

1. **Mission 55 first**, into `work/mission34-public-beta-readiness`.
2. **PR 208** next. No conflicts. Its `verify` job needs Mission 55 to pass.
3. **PR 207** next. No conflicts with either. Fix its Pashto overlap first, then rerun the Mission 54 check.
4. **PR 199 and PR 201** last. Both conflict in `package.json` with the candidate already, with or without this work. Keep the overrides from this branch when resolving, then run `npm install` and the audit again.

Observations on PR 207 and PR 199 are in [a separate document](OBSERVATIONS-PR-207-AND-PR-199.md).
