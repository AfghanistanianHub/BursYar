# Infrastructure and cost comparison

Prices read 2026-12-23 and 24 from official pages. **USD before tax** unless marked. CAD uses the Bank of Canada rate of 2026-12-22: **1 USD = 1.4347 CAD** ([source](https://www.bankofcanada.ca/valet/observations/FXUSDCAD/csv?recent=3)). Card rates and fees will differ.

## Recommendation

**Choose B: keep the existing services, make two paid upgrades, and use AWS only for a second encrypted backup and outside monitoring.** New cost about **$40.12 USD (57.56 CAD) a month** before tax.

A is acceptable for a small invited start, if the owner accepts that all backups sit with one provider. C is not justified.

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
| Cloudflare | Name servers for both domains | Unverified | Not connected |
| GitHub | Public repository, Actions | Public | Never store backups as Actions artifacts here |

"By schema evidence" means the BursYar tables exist only in that project. The address configured on Render cannot be read.

## Can AWS help without duplication?

| Need | AWS service | Verdict |
| --- | --- | --- |
| Second, encrypted, off-provider backup | S3 with a KMS key | **Yes.** Nothing else provides this today |
| Outside check that the site is up, with alerts | Route 53 health check, CloudWatch alarm, SNS email | **Yes.** Render only reports on its own services |
| AWS Backup | It protects AWS resources, not a Supabase database | No |
| Hosting, database, sign-in | Fargate, RDS, Cognito | No. Duplicates working services |

## Monthly comparison

| Item | A. Minimal upgrades | B. A + AWS backup and monitoring | C. Move API and database to AWS |
| --- | ---: | ---: | ---: |
| API, always on | 7.00 | 7.00 | Fargate 0.5 vCPU / 1 GB ARM: 15.85 |
| Load balancer | | | 18.07 plus usage |
| Public IPv4 addresses, 3 | | | 10.95 |
| Database with daily backup | Supabase Pro: 25.00 | 25.00 | RDS db.t4g.micro 13.14 + 20 GB 2.54 |
| Off-provider backup and monitoring | 0.00 | 8.12 | 8.12 (still needed) |
| **New cost, USD** | **32.00** | **40.12** | **68.67** |
| **New cost, CAD** | **45.91** | **57.56** | **98.52** |
| Per year, USD / CAD | 384.00 / 550.92 | 481.44 / 690.72 | 824.04 / 1,182.25 |
| With 13% tax as an example, monthly USD / CAD | 36.16 / 51.88 | 45.34 / 65.04 | 77.60 / 111.33 |
| Engineering work | Small | About one small job and a runbook | Migration, new deploy pipeline, new network and access rules |

C also keeps Vercel and Firebase, moves live student records, and runs one small database without standby. It costs more and removes no current risk that B leaves open. Reconsider only if credits are confirmed **and** a real limit is reached.

### AWS items in B

Canada (Central), from the [AWS price list](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json) published 2026-12-10 to 12-17, and [Route 53 pricing](https://aws.amazon.com/route53/pricing/).

| Item | Quantity assumed | USD a month |
| --- | --- | ---: |
| S3 storage at $0.025 per GB | Under 1 GB (database is 14 MB; about 35 daily copies) | 0.02 |
| KMS customer key | 1 | 1.00 |
| Route 53 health check, outside AWS, HTTPS | 2 at $0.75 + $2.00 | 5.50 |
| CloudWatch alarms | 2 at $0.10 | 0.20 |
| Secrets Manager | 1 | 0.40 |
| Job runner, Render cron | [Minimum $1](https://render.com/docs/cronjobs) | 1.00 |
| **Total** | | **8.12** |

One health check instead of two saves $2.75. Email alert volume is expected to cost close to nothing. With more students, storage grows by cents.

### Database choice changes the total

| Supabase arrangement | USD a month | Effect |
| --- | ---: | --- |
| **New Pro organization holding only a BursYar production project** (assumed above) | 25 | Separates students from the other product; the other projects stay Free |
| Upgrade the current organization, two projects | 35 | Backups, but the shared database stays. Mission 34's $25 omitted the second project |
| Upgrade the current organization and add a third project | 45 | Separate database and everything on Pro |

[Supabase pricing](https://supabase.com/pricing.md): Pro is $25 including $10 of compute; each further small project is from $10. Point-in-time recovery is $100 per 7 days a month and is not justified at this size.

A cheaper variant, Supabase Free plus the AWS copy, would cost about $15.12. I do not recommend it: Free projects can pause after a quiet week, and one self-made job would be the only backup.

## Unavoidable, usage-based and already paid

| Kind | Items |
| --- | --- |
| Unavoidable for launch | Always-on API ($7) and backed-up database ($25) |
| Usage-based | Render traffic over 5 GB on the Hobby workspace, $0.15 per GB; Firebase beyond the free limits; AWS storage and requests |
| Already paid, not new | Vercel Pro, review service ($7.25) |
| Domain renewal | About **$22.37 USD (32.09 CAD) a year** for both, if sold at registry cost: .com [$10.97](https://www.openprovider.com/blog/com-price-increase-domain-resellers) and .org [$11.00](https://domainnamewire.com/2026/03/12/org-prices-to-increase-on-june-1/), plus an assumed $0.20 fee each. The actual registrar, price and dates are **unverified** |
| One-time | Restore test in a temporary project: expected under $1 |

## Free credits

AWS gives new customers up to $200 in credits and a free plan for up to 6 months. Existing or earlier customers do not qualify ([FAQ](https://aws.amazon.com/free/free-tier-faqs/)). An AWS account is already in use here, so **assume no credits** until the billing page shows otherwise.

Important: on the AWS free plan, the account is suspended when the plan ends, and its contents are erased 90 days later. **Do not keep backups in a free-plan account.** Confirm it is on the paid plan first.

## Tax

Supabase and Vercel state that applicable GST or other tax is added by billing address. Canadian rates range from 5% to 15% by province; [CRA](https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/charge-collect-which-rate.html) gives 13% for Ontario and 14% for Nova Scotia. The owner's province and registration were not checked, so 13% above is only an example.

## Free limits that can stop students

[Firebase](https://firebase.google.com/docs/auth/limits) on the free Spark plan: 1,000 verification emails and 150 password resets a day, 3,000 active users a day, and 100 new accounts an hour per network address. The last one can hit a class that registers together. The project's plan is unverified.

## Cost controls

1. Set a spending alert at each provider before adding a card; keep Supabase's spend cap on.
2. AWS budget at $15 with email alerts, and storage expiry rules on the backup bucket.
3. One API instance and no automatic scaling. Paid AI stays off in public beta.
4. Review current Vercel usage charges. They exceed the whole cost of B; details are in the owner's private annex, not in this public repository.
