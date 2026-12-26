# Public release blockers

**Public beta: NO-GO.** Every item needs a result, and then the owner's written approval.

## Code (Freebuff)

| Item | Why |
| --- | --- |
| M42-01 reading language | Dari and Pashto users meet it with their first English certificate |
| M42-02 uncertain values in results | Needed before any GPA, degree or language rule goes live; best done now |
| M42-07 enlargement on phones | Students must be able to compare digits |
| M42-10 translation count | Reviewers need the full list |

M42-06, M42-08, M42-09, M42-11 and M42-12 are small and fit in the same change.

## Infrastructure and operations (owner, then operator)

| Item | State |
| --- | --- |
| Backups of production records (B34-01) | None. The database plan includes none. |
| Production server that does not sleep (B34-02) | Free plan |
| Alerts and a named person (B34-03) | None |
| Per-address limits (B34-04, D-13, M42-03) | Off. Needs a hosted measurement and a working health check. |
| Load test on hosted hardware (B34-05) | Not done |
| Vercel login | Covers production too, so the public cannot open the site today |
| Separate Firebase project for staging (M42-04) | Shared today |
| Firebase daily email and sign-up limits | Plan not confirmed |
| Protected staging run (Mission 43) | Not done |
| Pull request into `main` | Does not exist yet. A merge to `main` publishes the website. |

## Privacy and legal (owner)

- Final Privacy Policy and Terms in three languages. The code still marks them as drafts and keeps public beta locked.
- Where backups are stored, how long they are kept, and whether they leave Canada.
- How students export or delete data if the beta closes, and whether erasing also removes the sign-in account.

## Research (owner names a person)

- Three scholarships are open today. Two readings expire on 2027-01-07 and the last on 2027-01-16. The list is then empty.
- Sources must be read again by 2027-01-04. The CI check fails after 2027-01-06.
- All catalogue entries are partial, so no student can get a full "eligible" answer yet. The public text must say so.

## Human checks

| Check | State |
| --- | --- |
| Fluent Dari review | 451 rows pending, 0 approved |
| Fluent Pashto review | 451 rows pending, 0 approved |
| Real screen reader in English, Dari and Pashto | Not done |
| Real Android phone with little memory | Not done |
| Real iPhone with Safari | Not done |
| Live Google sign-in and account linking | Not done |
| Live verification and reset emails | Not done |
| Owner's original 19-page PDF, offline by the owner | Not done |
| Accuracy on real documents, with consent and local processing | Not measured |

## Shortest order

1. Decide the staging address and approve Mission 43.
2. Run Mission 43 with synthetic data, then phone and screen reader tests on it.
3. Freebuff fixes the code items. Language review starts now with the full 451 rows.
4. Owner settles legal text, plans, backups and alerts.
5. Read the scholarship sources again before 4 January.
6. Check the final commit, then ask for written launch approval.
