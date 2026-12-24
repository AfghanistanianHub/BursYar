# Infrastructure and cost comparison

Prices read 2026-12-23 and 24 from official pages. **USD before tax** unless marked. CAD uses the Bank of Canada rate of 2026-12-22: **1 USD = 1.4347 CAD** ([source](https://www.bankofcanada.ca/valet/observations/FXUSDCAD/csv?recent=3)). Card rates and fees will differ.

## Recommendation

**Choose B: keep the existing services, make two paid upgrades, and use Cloudflare for a second encrypted backup and outside monitoring.** New cost about **$33.00 USD (47.35 CAD) a month** before tax. The owner asked for Cloudflare on 2026-12-24; the first version of this report used AWS, which is kept below for comparison.

A is acceptable for a small invited start, if the owner accepts that all backups sit with one provider. C is not justified.

One thing decides between B and its AWS version: **Cloudflare cannot guarantee storage in Canada.** AWS can, for about $7 more a month.

Nothing was bought or created.

## What exists today

| Service | Role | Plan seen | Note |
| --- | --- | --- | --- |
| Render `bursyar-api` | **Production** API | Free | Sleeps; frequent cold starts in the logs |
| Render `bursyar-release-review` | Review API | 0.5 CPU / 512 MB, 1 GB disk | Already paid: $7.00 + $0.25 |
| Render `bursyar-web-preview` | Static copy of the site | Static | Follows `main` automatically |
| Supabase `BursYar` | **Production** records, by schema evidence | Free, Canada (Central) | Also holds another product's rehearsal tables |
| Supabase, second project | Another product | Free | Not BursYar |
| Vercel `bursyar` | Website, production and previews | **Pro** | No further plan purchase needed |
| Firebase `afghanistanian-scholarships` | Sign-in for production **and** review | Unverified | Same user pool for both |
| AWS | Bedrock key in use; Amplify app in us-east-2 | Unverified | Sign-in expired |
| Cloudflare | Registrar and DNS for both domains | Free | Read on 2026-12-24. Storage (R2) is not switched on, and there are no Workers |
| GitHub | Public repository, Actions | Public | Never store backups as Actions artifacts here |

"By schema evidence" means the BursYar tables exist only in that project. The address configured on Render cannot be read.

## Can Cloudflare or AWS help without duplication?

| Need | Cloudflare | AWS | Verdict |
| --- | --- | --- | --- |
| Second, encrypted, off-provider backup | R2 | S3 with a KMS key | **Needed.** Nothing provides this today |
| Outside check that the site is up, with alerts | A scheduled Worker that sends email | Route 53 check, CloudWatch alarm, SNS | **Needed.** Render only reports on its own services |
| Hosting, database, sign-in | Workers, D1 | Fargate, RDS, Cognito | No. Duplicates working services |

## Monthly comparison

| Item | A. Minimal upgrades | **B. A + Cloudflare** | B with AWS instead | C. Move API and database to AWS |
| --- | ---: | ---: | ---: | ---: |
| API, always on | 7.00 | 7.00 | 7.00 | Fargate 0.5 vCPU / 1 GB ARM: 15.85 |
| Load balancer | | | | 18.07 plus usage |
| Public IPv4 addresses, 3 | | | | 10.95 |
| Database with daily backup | Supabase Pro: 25.00 | 25.00 | 25.00 | RDS db.t4g.micro 13.14 + 20 GB 2.54 |
| Off-provider backup and monitoring | 0.00 | 1.00 | 8.12 | 8.12 (still needed) |
| **New cost, USD** | **32.00** | **33.00** | **40.12** | **68.67** |
| **New cost, CAD** | **45.91** | **47.35** | **57.56** | **98.52** |
| Per year, USD / CAD | 384.00 / 550.92 | 396.00 / 568.14 | 481.44 / 690.72 | 824.04 / 1,182.25 |
| With 13% tax as an example, monthly USD / CAD | 36.16 / 51.88 | 37.29 / 53.50 | 45.34 / 65.04 | 77.60 / 111.33 |
| Backup location | Supabase only | EU or US can be guaranteed, **Canada cannot** | Canada | Canada |
| Engineering work | Small | One small job, one small Worker, a runbook | One small job and a runbook | Migration, new deploy pipeline, new network and access rules |

C also keeps Vercel and Firebase, moves live student records, and runs one small database without standby. It costs more and removes no current risk that B leaves open. Reconsider only if credits are confirmed **and** a real limit is reached.

### Cloudflare items in B

| Item | Quantity assumed | Free allowance | USD a month |
| --- | --- | --- | ---: |
| [R2 storage](https://developers.cloudflare.com/r2/pricing/) | Under 1 GB (database is 14 MB; about 35 daily copies) | 10 GB, 1 million writes, 10 million reads | 0.00 |
| [Scheduled Worker](https://developers.cloudflare.com/workers/platform/limits/) for uptime and backup checks | Every 5 minutes, 288 runs a day | 100,000 runs a day, 5 schedules, 10 ms of processor time a run | 0.00 |
| Alert email to verified addresses | A few a month | Free on every plan | 0.00 |
| Job runner for the dump, Render cron | 1 job | None, [minimum $1](https://render.com/docs/cronjobs) | 1.00 |
| **Total** | | | **1.00** |

- R2 must be switched on as a subscription and needs a payment method, even when the bill is zero. **That step is the owner's.** Beyond the free 10 GB, storage is $0.015 per GB, or $0.0185 for subscriptions started from 2027-01-01.
- A plain Worker cannot run `pg_dump`, so the dump runs on Render. Running it in a Cloudflare Container needs the Workers Paid plan at $5, which would make B $37.00 (53.08 CAD) including it in place of the Render job.
- Sending alert email needs a sender on a domain set up for it, which adds mail records to `borsiyeh.com`. That is a DNS change and needs approval.

**The trade-off.** Domains, DNS, backups and alerts would all sit in one Cloudflare account. Losing that account would lose all four. Supabase would still hold its own 7 daily copies. Before any backup is stored there, turn on two-step sign-in and keep the recovery codes offline.

### AWS items, for comparison

Canada (Central), from the [AWS price list](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json) published 2026-12-10 to 12-17, and [Route 53 pricing](https://aws.amazon.com/route53/pricing/): S3 0.02, KMS key 1.00, two outside health checks 5.50, two alarms 0.20, one stored secret 0.40, Render cron 1.00. Total **8.12**.

If Canadian storage is required but cost matters, use S3 for the backup (about $2.42 with the job) and Cloudflare for the alerts: about **$34.42 USD (49.38 CAD)** a month in total.

### Database choice changes the total

| Supabase arrangement | USD a month | Effect |
| --- | ---: | --- |
| **New Pro organization holding only a BursYar production project** (assumed above) | 25 | Separates students from the other product; the other projects stay Free |
| Upgrade the current organization, two projects | 35 | Backups, but the shared database stays. Mission 34's $25 omitted the second project |
| Upgrade the current organization and add a third project | 45 | Separate database and everything on Pro |

[Supabase pricing](https://supabase.com/pricing.md): Pro is $25 including $10 of compute; each further small project is from $10. Point-in-time recovery is $100 per 7 days a month and is not justified at this size.

A cheaper variant, Supabase Free plus the Cloudflare copy, would cost about $8.00. I do not recommend it: Free projects can pause after a quiet week, and one self-made job would be the only backup.

## Unavoidable, usage-based and already paid

| Kind | Items |
| --- | --- |
| Unavoidable for launch | Always-on API ($7) and backed-up database ($25) |
| Usage-based | Render traffic over 5 GB on the Hobby workspace, $0.15 per GB; Firebase beyond the free limits; R2 beyond 10 GB |
| Already paid, not new | Vercel Pro, review service ($7.25) |
| Domain renewal | About **$22.37 USD (32.09 CAD) a year** for both, if sold at registry cost: .com [$10.97](https://www.openprovider.com/blog/com-price-increase-domain-resellers) and .org [$11.00](https://domainnamewire.com/2026/03/12/org-prices-to-increase-on-june-1/), plus an assumed $0.20 fee each. The registrar is Cloudflare. Both were registered on 2026-12-24 (UTC), run to **2027-12-24** and renew automatically, so nothing is due before then. The price paid could not be read |
| One-time | Restore test in a temporary project: expected under $1 |

## Free credits, only if AWS is chosen

AWS gives new customers up to $200 in credits and a free plan for up to 6 months. Existing or earlier customers do not qualify ([FAQ](https://aws.amazon.com/free/free-tier-faqs/)). An AWS account is already in use here, so **assume no credits** until the billing page shows otherwise.

Important: on the AWS free plan, the account is suspended when the plan ends, and its contents are erased 90 days later. **Do not keep backups in a free-plan account.** Confirm it is on the paid plan first.

## Tax

Supabase and Vercel state that applicable GST or other tax is added by billing address. Canadian rates range from 5% to 15% by province; [CRA](https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/charge-collect-which-rate.html) gives 13% for Ontario and 14% for Nova Scotia. The owner's province and registration were not checked, so 13% above is only an example.

## Free limits that can stop students

[Firebase](https://firebase.google.com/docs/auth/limits) on the free Spark plan: 1,000 verification emails and 150 password resets a day, 3,000 active users a day, and 100 new accounts an hour per network address. The last one can hit a class that registers together. The project's plan is unverified.

## Cost controls

1. Set a spending alert at each provider before adding a card; keep Supabase's spend cap on.
2. Cloudflare: a usage alert for R2, and expiry rules on the backup bucket. Stay on the Workers Free plan, which stops instead of charging.
3. One API instance and no automatic scaling. Paid AI stays off in public beta.
4. Review current Vercel usage charges. They exceed the whole cost of B; details are in the owner's private annex, not in this public repository.
