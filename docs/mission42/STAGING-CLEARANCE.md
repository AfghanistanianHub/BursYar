# Protected staging clearance

**CONDITIONAL GO for a protected staging deployment with synthetic data only.** This is not permission to deploy. Mission 43 needs the owner's separate approval.

| Part | Exact version cleared |
| --- | --- |
| Web page | `4e03bf39876e2b00b8dbac585ce033dedb3f953a` |
| Server | `4e03bf39876e2b00b8dbac585ce033dedb3f953a` |

Any other commit, including PR #204 or a new merge commit, is not cleared by this audit.

## Conditions

1. The owner chooses what uses `staging.borsiyeh.com` first. The paused phone-testing design wants the same address on Cloudflare and a new server. The two cannot run there together.
2. Vercel login protection stays on for all deployments.
3. `BURSYAR_ORIGIN` on the review server is exactly `https://staging.borsiyeh.com`. The name exists; its value could not be read in this audit.
4. `BURSYAR_STORAGE_SCOPE=review`, and the database is on the persistent disk at `/var/data`.
5. The review account list holds only the approved synthetic accounts.
6. Per-address limits stay off. No ingress setting is added (M42-03).
7. Only invented documents are used.
8. The owner accepts that synthetic accounts live in the production Firebase project until they are deleted (M42-04).

## Why it is safe enough

- No P0 or P1 defect was found, and all local suites and both CI runs pass.
- Staging has its own server, disk and account list. It cannot be switched to public beta.
- The rollback version reads data written by the candidate.
- M42-01 will show up in testing. Testers must choose "English" as the reading language for English documents.

## What it does not prove

Success on staging does not prove production behaviour. The address measurement holds only for this server and route. If the phone-testing design later replaces it, the measurement must be repeated.
