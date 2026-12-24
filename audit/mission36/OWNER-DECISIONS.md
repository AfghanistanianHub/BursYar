# Owner decisions

Each line needs the owner. A recommendation is not an approval, and silence is not consent. Decisions made so far are in the approval record at the end.

## Decide first

| # | Decision | Recommendation | Why |
| ---: | --- | --- | --- |
| 1 | First public address | `borsiyeh.com`, everything else redirects | The server accepts one exact address; changing it after launch disrupts students |
| 2 | Infrastructure option | B on Cloudflare, about $33.00 USD (47.35 CAD) a month before tax | Two needed upgrades plus an independent backup and alerts. The owner chose Cloudflare over AWS on 2026-12-24; the spending itself is not yet approved |
| 3 | Separate database for BursYar production | Yes, in its own Supabase Pro organization | One record owner today; harder and riskier with many students |
| 4 | Copy encrypted student backups to Cloudflare R2, stored in the EU | Yes, after a test with synthetic data | Protects against losing the Supabase account. Cloudflare cannot guarantee Canada; if that matters, choose AWS in Canada for about $1.40 more. **Requires explicit approval** |

## Privacy and Terms

| # | Decision | Recommendation |
| ---: | --- | --- |
| 5 | Who operates BursYar, with a contact address | Owner states it |
| 6 | Backup retention, and saying that deleted data stays in backups until then | 35 days off-provider, 7 days at Supabase |
| 7 | Does deleting data also delete the sign-in account? | Yes, or clearly explain the second step |
| 8 | Minimum age, consent for minors, legal basis, countries, governing law, liability | Ask a lawyer; do not copy a template |
| 9 | How students export or delete data if the beta closes | Email route with an answer within 30 days, before launch |
| 10 | AI option for current pilot users | Switch off until the policy describes it |

## People

| # | Decision | Needed |
| ---: | --- | --- |
| 11 | Who receives alerts and can close enrollment | One person and a deputy |
| 12 | Who runs a restore | Someone other than the author of the procedure |
| 13 | Dari reviewer and Pashto reviewer | Two fluent people, named on each row |
| 14 | Screen-reader testers | People who understand each language |
| 15 | Who reads scholarship sources every two weeks | One named person; first due 2027-01-04 |

## Launch size and permissions

| # | Decision | Recommendation |
| ---: | --- | --- |
| 16 | Students in the first weeks | At most 100 invited registrations a day, 25 active at once, until the load test says more |
| 17 | Deploy the candidate server to **staging** and run a synthetic load test | Yes. This unlocks the most open items and does not touch production |
| 18 | Protect `main` on GitHub | Yes, now |
| 19 | Launch approval | Only after every blocker closes, naming the commit and the policy version |

## Access that would complete the audit

- Only if AWS will be used: sign in to its connector again, and confirm in Billing whether the account is on the paid plan and has credits.
- Send screenshots from Firebase: authorized domains, sign-in providers, plan.

## Approval record

| Decision | Choice | Name | Date |
| --- | --- | --- | --- |
| 4, in part | Cloudflare, stored in the EU. Build and test with made-up data only. **Copying real student data is not approved** | Owner, on a decision card | 2026-12-24 |
| | | | |
