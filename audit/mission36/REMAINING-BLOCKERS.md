# Remaining blockers

Candidate `4bfdd761c0202d7e303b0feface4032357cce73b`, 2026-12-24. Resolved items are in [the main report](FINAL-INDEPENDENT-RELEASE-AUDIT.md) and are not repeated.

Classes: **Blocker** = confirmed release blocker. **Approval** = human approval required. **Unverified** = could not be proven either way. **Nonblocking** = confirmed defect that can wait.

Costs are USD a month before tax. "Agent" means a coding agent working under owner approval.

## Prevents public launch

| # | ID | Class | Issue | Remediation | Who | Depends on | Cost | Evidence that closes it |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | B34-01, M36-05 | Blocker | No backup of production records. No Postgres backup job. The deletion list has no second copy | Build the design in the backup report | Owner buys, agent builds, operator tests | M36-04, data-copy approval | 25, plus about 1 | Restore test with a deleted account that stays deleted |
| 2 | M36-04 | Blocker | Student records appear to share a database project with another product's rehearsal environment | New project only for BursYar production; move or recreate the single record owner | Owner, agent | Decision 3 | In item 1 | Render points to the new project; no other product's tables in it |
| 3 | M30-PUB-02 | Approval | Privacy Policy and Terms are drafts with open points and omissions | Final text in three languages, then the approval record in `engine/legal-status.js` | Owner, lawyer advised | Decisions 5 to 9 | Legal fee unknown | Named approval, date and version |
| 4 | M36-02 | Blocker | The Mission 34 server has never run hosted | Deploy the candidate to the review service, enrollment closed | Agent, owner approves | None | 0 | Staging `/health` shows the candidate commit; hosted checks pass |
| 5 | B34-04 | Blocker | Per-address limits may count all students as one address; the proxy count is not measured | Measure on staging, set `BURSYAR_TRUSTED_PROXY_HOPS` | Agent | 4 | 0 | Two networks are counted separately; a forged header has no effect |
| 6 | B34-05 | Blocker | No hosted load test | Synthetic load on staging, 25 active students, then 100 | Agent, owner approves | 4 | 0 | Error rate, response times and memory recorded |
| 7 | B34-02 | Blocker | Production API sleeps | Paid Render instance | Owner | None | 7 | No cold start after 30 idle minutes |
| 8 | M36-01 | Blocker | Vercel login covers the production site | Standard Protection at cutover | Owner | 3, 9 | 0 | Site opens in a private window; staging does not |
| 9 | M36-03, M30-OBS-03 | Blocker if launching on `borsiyeh.com` | No DNS, not attached; requests would reach the review server | [DOMAIN-LAUNCH-CHECKLIST.md](DOMAIN-LAUNCH-CHECKLIST.md) | Agent for code, owner for DNS and Firebase | Decision 1 | Renewal only | The evidence table in that checklist |
| 10 | B34-03 | Blocker | No outside alert and no named person | Uptime checks and one person with a deputy | Owner | 7 | 0 | A planned outage reaches that person's phone or inbox |
| 11 | M26-B02 | Unverified | Google sign-in and account linking, live. PR #196 reports a sign-in, without naming the provider | Test on staging, then on the public address | Owner or tester | 4 | 0 | Recorded pass on three browsers |
| 12 | M28-D01 | Unverified | Real verification and reset emails; Firebase plan and quotas | Send real test emails; read the plan in the console | Owner | None | 0 | Inbox screenshots and return link |
| 13 | M26-B03 | Approval | 397 rows, 0 approved by a fluent person | 349 rows now, 48 legal rows after item 3 | Dari and Pashto reviewers | 3 for legal rows | Reviewer fee unknown | Named reviewer and date on every row |
| 14 | M26-B04 | Approval | No screen-reader test; the procedure has gaps | Complete the procedure as the main report describes, then test | Tester who reads each language | 4 | Tester fee unknown | Signed record per step |
| 15 | B34-06 | Blocker | Three open reviewed scholarships now, none after 16 January 2027 without new work | Read the sources again and assign a person | Owner, content reader | Recurring | Time | Fresh dates, enough open entries, a named reader |
| 16 | M26-B01 | Approval | Owner acceptance of staging is not recorded. Logs show signed-in use | Walk through the acceptance checklist | Owner | 4 | 0 | Ticked, dated checklist |
| 17 | Mission 28 cleanup | Unverified | Review access list, two synthetic accounts and old authorized domains | Remove them. Keep `staging.borsiyeh.com` | Owner | 11, 12 | 0 | Console screenshots |
| 18 | Final gate | Approval | Independent check of the exact launch commit, then written approval | Repeat the audit on the final commit | Auditor, owner | All above | 0 | Commit and policy version named in writing |

**Dates that press:** sources should be read again by 2027-01-04. CI turns red after 2027-01-06, which would block any launch commit.

Item 10 costs nothing with a scheduled Cloudflare Worker on the free plan. It needs mail records on `borsiyeh.com`, or another verified sender.

## Fix before or soon after launch; does not block

| ID | Class | Issue | Remediation | Who |
| --- | --- | --- | --- | --- |
| M36-06 | Nonblocking | `main` has no branch protection, and a merge publishes the website | Require a pull request, green checks and one approval. Do this **before** launch | Owner |
| M36-07 | Approval | Production offers an AI option to pilot users, not described in the draft policy. Public beta forces it off | Switch it off or describe it; remove unused provider keys | Owner |
| M36-08 | Nonblocking | Vercel offers the unsafe version `07a3c59` as a rollback candidate | Delete that deployment, or warn in the runbook | Owner |
| M36-09 | Nonblocking | Old branch settings in Vercel, and an Amplify check that never finishes | Clean up; disconnect Amplify if unused | Owner |
| M36-10 | Nonblocking | Supabase advisor: 20 warnings about functions of the other product, and leaked-password protection off | Its team reviews them. Another reason for item 2 | Other product's owner |
| M36-12 | Nonblocking | Both domains lack DNSSEC and any rule against forged mail | [Domain checklist](DOMAIN-LAUNCH-CHECKLIST.md), section 2 | Owner approves, agent |
| M36-11 | Nonblocking | Dependabot alerts are off in a public repository | Turn on | Owner |
| M30-OBS-01 | Nonblocking | A date is not passed on in the language check | Small fix | Agent |
| M30-OBS-04 | Nonblocking | Very short race between browser tabs; the server stays correct | Browser lock | Agent |
| M30-SEC-02 | Nonblocking | Inline styles allowed; CI actions not pinned to exact versions | Harden later | Agent |
| M28-SEC-01 | Nonblocking | 12 advisories in development tools, 0 in the running product | Maintenance update | Agent |

## Not provable in this audit

AWS account, plan, credits and resources. The price paid for the domains. Firebase authorized domains, plan and providers. Values of Render settings, including which database production uses. How the live addresses look to a signed-out visitor. GitHub secret scanning.

AWS, the domain price and Firebase need the owner to sign in or look; the live check takes a minute in a private window.
