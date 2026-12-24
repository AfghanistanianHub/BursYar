# Mission 36: Final independent release audit

Audit date: 2026-12-24 (UTC). Read-only. Candidate: draft PR [#195](https://github.com/AfghanistanianHub/BursYar/pull/195), commit `4bfdd761c0202d7e303b0feface4032357cce73b`.

## Verdict

| Question | Decision |
| --- | --- |
| Public launch | **NO-GO** |
| Candidate code, for continued protected staging | **Conditional GO.** The condition is that staging runs the Mission 34 server, which it does not today (M36-02) |
| Merge into `main` | **NO-GO** until the launch gates close. The merge itself publishes the website |

CI is green and I reproduced the unit suite. That does not change the verdict. What is missing is hosted proof, backups, public access, approved legal text and human reviews.

This report does not approve anything on the owner's behalf.

## What this audit found that earlier missions did not list as blockers

1. **The production website is set to require a Vercel login.** Project `bursyar` has Vercel Authentication on, scope `all`. Vercel documents that scope as covering the production domain too ([docs](https://vercel.com/docs/deployment-protection)). Students could not open the site. (M36-01)
2. **The Mission 34 server code has never run on a hosted service.** Staging serves the Mission 34 pages, but its API runs `72d32c62caaceaf8d2a4ab7d202a22bf1d349f42`. That commit's `engine/` folder is identical to `2155bf5` and differs from the candidate in 15 files. The new limits, enrollment lock and storage guard are therefore untested in hosting. (M36-02)
3. **`borsiyeh.com` cannot serve BursYar yet.** It has no web DNS record, is not attached to the project, and `vercel.json` would send its requests to the *review* server. (M36-03)
4. **BursYar production records appear to share a database project with another product's rehearsal environment.** Rehearsal migrations run beside student records, and one restore would roll back both. (M36-04)
5. **The list of deleted accounts exists only inside the database it is meant to protect.** If that database is lost, a restore can bring deleted students back. The backup command in the repository works for SQLite only, and production uses Supabase. (M36-05)

Full list and classification: [REMAINING-BLOCKERS.md](REMAINING-BLOCKERS.md).

## Scope and limits of this audit

| Source | Access | Result |
| --- | --- | --- |
| GitHub | Read | Verified directly |
| Render | Read | Services, plans, setting *names*, deploys, logs. Setting values are not readable |
| Supabase | Read | Plan, projects, schema, aggregate counts, advisor. No student record was opened |
| Vercel | Read | Project, protection, domains, setting names, deployments, billing |
| AWS | **Not available** | The connector's sign-in has expired; retried 2026-12-24 about 11:00 UTC. Account, plan, credits and resources are **unverified** |
| Cloudflare | Read | Connected and read 2026-12-24 about 19:30 UTC. Both domains are registered there until 2027-12-24. One DNS record exists, for `staging`. R2 is off, no Workers. The price paid is **unverified** |
| Firebase | **Not available** | No connector. Authorized domains, plan, providers and email templates **unverified** |
| Live web pages | **Not reachable** | The audit environment blocks these hosts, and a second fetch route also failed. Live behaviour below is inferred from settings and server logs |

No repository code, hosting setting, DNS record, database row or enrollment setting was changed. Nothing was bought. The only write is this folder on an audit branch.

## CI and tests, checked directly

| Commit | What | Result |
| --- | --- | --- |
| `4bfdd76` | Push run [51568563570](https://github.com/AfghanistanianHub/BursYar/actions/runs/51568563570) | 7 of 7 jobs passed, 10:58:11 UTC |
| `4bfdd76` | Pull-request run [51568573508](https://github.com/AfghanistanianHub/BursYar/actions/runs/51568573508) | 7 of 7 jobs passed, 11:00:02 UTC |
| `4bfdd76` | Local, clean install, Node 24.24.0 | `npm test`: 1,319 passed, 0 failed, 5 skipped. Research check: 13 rows, 0 overdue |
| `4bfdd76` | `npm audit --omit=dev` | 0 vulnerabilities. With development tools: 12 (1 high, 11 moderate) |
| `eae8201` | PR #196 head | All jobs passed |
| `c0b52e9` | `main` and production | Passed |

GitHub reports PR #195 as `unstable`. An AWS Amplify preview check stays "in progress" on every commit. It is not a code test.

I did not re-run the browser and emulator suites locally; for those I rely on the CI runs above.

## PR #196

[PR #196](https://github.com/AfghanistanianHub/BursYar/pull/196) merged at 10:45:47 UTC as `4bfdd76` (head `eae8201841b6c482b7ca518887551378faf6e791`). It changes one rule in `src/api-credentials.js` and its test: the browser now sends same-origin cookies on `staging.borsiyeh.com`, so requests pass Vercel's login layer.

**Works, by server log.** On `bursyar-release-review` between 10:38 and 10:47 UTC, signed-in `/api/me`, `/api/profile` and `/api/documents` returned 200 or 201 with the expected origin. A document was saved at 10:38:39. Signed-out calls got 401, and a wrong origin got 403 at 10:53:31.

The logs do not show which web address the browser used, or whether Google sign-in, account linking or email were tested. Those stay open.

## Reconciliation of Missions 30, 33 and 34

The Mission 30 archive was available. SHA-256 `457eb0187e21fa78fcc46e4dc413144e239b7e0f24c1c3cb4aa653488dd59b19`; all 15 internal checksums match. Its audit commit `c5d06c2` is reported as not on GitHub, and I did not verify the bundle inside the archive.

**Already resolved, not counted again:**

| ID | Evidence |
| --- | --- |
| M28-D02, saved scholarships lost across tabs | Fixed in `4616510`; Mission 30 verified it; its two-tab browser test runs in the green CI `browser` job |
| M28-D01, code part | Same commit; its test runs in the CI `emulator` job. Live email stays open |
| Erasure prompt focus | Same commit, automated test |
| M30-PUB-01, enrollment policy | `engine/enrollment-policy.js`, closed by default. Hosted proof open under M36-02 |
| M30-PUB-03, expired scholarships shown as open | Closed rounds are marked. Upkeep stays open as B34-06 |
| M30-PUB-04 and M30-SEC-01, code part | `engine/request-limits.js`. Hosted proof open under M36-02 |
| M30-OBS-02, misspelled setting | Fixed in the candidate |
| Staging API calls blocked by Vercel login | PR #196, see above |

Everything else is in [REMAINING-BLOCKERS.md](REMAINING-BLOCKERS.md).

## Production authorization is unchanged

- `bursyar-api` runs `c0b52e954389ab2ba1b6a1fee7a994497a1d5254`, deployed 2026-12-20 03:15 UTC. Automatic deploys are off.
- The website's production deployment is `dpl_5mSC5FKCYFHeu7Wcs4AM3jNAmPXT`, the same commit.
- `bursyar-api` has neither `BURSYAR_ENROLLMENT_MODE` nor `BURSYAR_PUBLIC_BETA_POLICY_VERSION`. That commit predates public-beta code, so only the closed pilot is possible.
- In the candidate, `engine/legal-status.js` has `approved: false`. Setting the mode alone would not open enrollment.
- Not verified: Firebase claims and providers.

## Privacy Policy and Terms drafts against real behaviour

The drafts (`src/legal-copy.js`) are honestly labelled as drafts and largely match the product. These points are missing or need a decision:

| Actual behaviour | Draft says | Needed |
| --- | --- | --- |
| Deletion keeps a pseudonymous mark and usage counters | Not stated | State it; the mark stops deleted data from returning |
| Up to 20 earlier profile versions are kept | Not stated | State it |
| The browser stores the session, unsent changes and a recovery record | Not fully stated | List it |
| Traffic passes through Vercel; the API is in Oregon, US; the database is in Canada | Countries listed as pending | Owner states countries and providers |
| Deleting data does not delete the sign-in account | Listed as pending | Owner decision |
| Providers keep request logs | Not stated | State it |
| Production offers an AI reading option to enrolled pilot users in Afghanistan and Canada | Not mentioned | Describe it or switch it off. Public beta forces it off |
| Verification requests are mentioned | Feature is not configured in production | Remove or configure |
| Backups do not exist | Retention listed as pending | Decide with [BACKUP-AND-DISASTER-RECOVERY.md](BACKUP-AND-DISASTER-RECOVERY.md) |

This is a comparison with the code, not legal advice. Operator identity, legal basis, minors, governing law and liability need the owner and, preferably, a lawyer.

## Localization

| | Rows | Approved by a person |
| --- | ---: | ---: |
| `docs/TRANSLATION-REVIEW.json` | 317 | 0 |
| `docs/mission34/TRANSLATION-REVIEW-MISSION34.json` | 80 | 0 |
| **Total, no overlap between the files** | **397** | **0** |

That is 794 texts to read: 397 Dari and 397 Pashto. No reviewer is named in either file.

48 of the 397 rows belong to the legal pages. Review those only after the owner's final text exists, or the work is done twice. **349 rows can go to reviewers now.**

Terminology: an automated check of all 397 rows found no `پوهنتون` in Dari and no `دانشگاه` in Pashto. Three Dari rows use `دانشگاه` and three Pashto rows use `پوهنتون`. This shows the words are consistent. It does not show that the sentences are natural or correct.

## Screen-reader procedure

No human test has been done. The Mission 32 checklist (section 2) is a good list of screens, but it is not yet a procedure that can pass or fail. Mission 34 reduced it to one line. Gaps:

1. No tester is named, and no minimum combination of device, browser and screen reader is set.
2. No expected announcement is written per step, so two testers could disagree.
3. No rule says which finding blocks launch.
4. New Mission 34 screens are missing: Privacy and Terms, the registration notice, limit messages, and "closed" labels.
5. It names an old preview address instead of `staging.borsiyeh.com`.
6. It does not ask whether the device has a Dari/Persian and a Pashto voice. Without one the reader may skip or misread text, and that must be recorded as a device limit, not a pass.

Recommended minimum: VoiceOver with Safari on iPhone, TalkBack with Chrome on Android, NVDA with Chrome or Firefox on Windows. Each covers registration, sign-in, search, document upload, plan, deletion and the legal pages, in all three languages, with a tester who understands that language. Launch is blocked by any task that cannot be completed, any unnamed control on those paths, or any lost focus in a dialog. Record tester, date, versions and result per step.

## Recommended launch sequence

Each step starts only when the one before has its evidence.

1. **Owner decisions** in [OWNER-DECISIONS.md](OWNER-DECISIONS.md), including the first public address.
2. **Staging proof.** Deploy the candidate server to `bursyar-release-review`. Measure the proxy count, run the load test, and test Google sign-in, linking, verification email and password reset.
3. **Data safety.** Separate production database, backups, off-provider deletion list, one timed restore test with synthetic data.
4. **Human reviews.** Legal text, then translations, then screen readers. Re-read scholarship sources.
5. **Launch pull request**: approved legal text and the domain changes in [DOMAIN-LAUNCH-CHECKLIST.md](DOMAIN-LAUNCH-CHECKLIST.md). PR #195 does not target `main`: it targets the PR #194 branch, which targets `mission24/functional-remediation`. So a new pull request into `main` is needed. Run full CI and a new independent check of that exact commit.
6. **Written owner approval** naming the commit and the policy version.
7. **Server first, enrollment closed.** Paid instance, deploy, check `/health` shows `closed_pilot`.
8. **Merge.** This publishes the website. Switch DNS, exact origin and Vercel protection as the domain checklist describes. Check with a pilot account.
9. **Open enrollment.** Set the two settings, deploy the same commit, and check `/health` shows `public_beta`. Test one new verified account, one unverified account, and two accounts that must not see each other's data.
10. **Watch for 24 hours** with a named person. Start with at most 100 invited registrations a day.

## Rollback

| Situation | Action |
| --- | --- |
| Abuse, privacy doubt, overload | Remove `BURSYAR_ENROLLMENT_MODE`, deploy the same commit, confirm `closed_pilot`. If minutes matter, suspend the service first |
| Bad release | Close enrollment first. Then deploy the server and promote the website from the **same** earlier commit |
| Domain fault | Return the exact origin and address to `bursyar.vercel.app`, see the domain checklist |
| Lost or damaged data | Stop writes, then the restore procedure in the backup report, into a **new** project |

**Never go back beyond `c0b52e9`.** Vercel still offers `dpl_8xmLxsWzJxu98Q3AFprKTRp3E9tM` (`07a3c59`) as a rollback candidate, one click away. That version removed the email-verification check. Draft PR #194 (`2155bf5`) stays the closed-pilot reference.

Open gap: after a return to closed pilot, beta students cannot export or delete their data in the app. The owner must decide the manual route before launch.
