# Infrastructure, operations and cost

Prices and quotas were read from the providers' pages on 2026-12-23 and 24, in US dollars without tax. They can change; check them before buying. **Nothing was bought or changed.**

## Before launch

| Need | Today | Required | Published price |
| --- | --- | --- | --- |
| API always on | `bursyar-api` on Render Free: [sleeps after 15 minutes, about a minute to wake](https://render.com/articles/do-render-apps-sleep-or-have-cold-starts) | Paid instance, at least 0.5 CPU / 512 MB | [$7 a month](https://render.com/pricing) |
| Backups of production records | Supabase Free: [none](https://supabase.com/pricing.md) | Supabase Pro (daily, 7 days), or a scheduled and tested dump | From $25 a month |
| Alerts when the site is down | None | An uptime check on `/health` and a person who receives it | Free options exist |
| Website plan | Vercel plan not verified | Owner confirms the plan allows this use, and the quota fits | Pro: [$20 per developer a month](https://vercel.com/docs/plans/hobby) |

Minimum about **$32 a month** (Render $7 and Supabase $25), plus Vercel Pro if needed. The owner decides.

## Optional later

A 1 CPU / 2 GB Render instance ($25 a month), a custom domain, a custom email sender, shared limits for a second instance, a log store.

## Quotas that can stop students

| Quota | Published value | Effect |
| --- | --- | --- |
| [Firebase verification emails](https://firebase.google.com/docs/auth/limits), Spark | 1,000 a day | More sign-ups cannot verify that day |
| Firebase password-reset emails, Spark | 150 a day | Resets stop |
| Firebase active users, Spark | 3,000 a day | Sign-in may be refused |
| New accounts from one network address | 100 an hour | **A class registering together behind one university address can hit this** |
| Render traffic, Hobby workspace | 5 GB a month, then $0.15 per GB | Cost |
| Supabase Free | 500 MB database, 5 GB traffic, pauses when unused | Read-only or paused storage |
| Vercel Hobby | 100 GB a month | Can be paused |

The Firebase plan and the Vercel plan of the project were not verified.

## Measured capacity

`npm run test:mission34-capacity`: synthetic accounts, local SQLite, simulated token checks, client and server on the same 4-core machine. One dashboard opening counts as 9 requests here.

| Load | Requests | Median | 95% within | Memory | Refused |
| --- | ---: | ---: | ---: | ---: | ---: |
| Idle | | | | 83 MiB | |
| 25 students at the same moment | 225 | 69 ms | 102 ms | 90 MiB | 0 |
| 100 students | 900 | 169 ms | 190 ms | 109 MiB | 0 |
| 200 students | 1,800 | 257 ms | 1,018 ms | 134 MiB | 0 |

GitHub's runner gave similar figures (138 MiB at 200 students).

**These are not hosted results.** The hosted service has half a CPU, checks tokens with Google and calls Supabase over the network, with 4 storage requests at a time per kind of route. Memory should be fine in 512 MB; speed there is unknown.

Planning assumption, not a measurement: start with **at most 100 invited registrations a day and 25 students active at the same moment**, and raise it after a protected load test on the review service.

## Storage growth

An account with three documents used 26.6 KiB in SQLite. As an estimate, 1,000 such accounts need about 26 MiB and 10,000 about 260 MiB, before indexes, overhead and accounts with ten long documents. Supabase was not measured with this data. Set an alert at 60% of the plan's size and act at 80%.

## Monitoring

| Watch | How | Act when |
| --- | --- | --- |
| Service up | `/health` every 5 minutes: `ok`, build commit | Two failures in a row |
| Enrollment | `/health` → `capabilities.enrollment` | Mode or reason is not what the owner approved |
| Storage | Same answer: document storage available; database size | Unavailable, or 60% full |
| Refusals | Log event `request_limited`, with the kind of limit | Repeated for real students |
| Storage faults | `storage_capacity_reached`, `storage_corrupt`, `storage_io_error` | Any |
| Email and sign-in quota | Firebase console, daily in the first two weeks | 60% |
| Memory and CPU | Render dashboard | Memory above 400 MB, or a restart |
| Scholarship dates | `npm run check:research`, weekly | Anything due within 3 days |

## Backup schedule (proposal)

Daily automatic backup; one manual restore test into a separate project before launch and every quarter; a fresh backup before each release. Retention is the owner's decision.

## Cost controls

Keep paid AI off (it is). Set a spending limit or alert at each provider before adding a card. One instance only, no automatic scaling.

## When something fails

| Problem | First step |
| --- | --- |
| Abuse or a security doubt | Return to closed pilot, [ROLLBACK-RUNBOOK.md](ROLLBACK-RUNBOOK.md) section 1 |
| Bad release | Section 2 there |
| Lost or damaged data | Stop writes first, then [STORAGE-BACKUP-RESTORE.md](STORAGE-BACKUP-RESTORE.md) |
| Provider outage | Wait; unsent plan changes stay in the browser. Tell students |
