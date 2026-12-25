# Mission 34: public-beta architecture

Status: protected candidate. Public beta is **built and tested, but switched off everywhere**. Date: 2026-12-24 (UTC).

| Reference | Commit |
| --- | --- |
| Production (`main`) | `c0b52e954389ab2ba1b6a1fee7a994497a1d5254` |
| Closed-pilot candidate and rollback reference (draft PR #194) | `2155bf5d822421fb51ae90271925c981f10d651c` |
| Mission 33 implementation | `4616510ad8a528826aea0991d2e5283b9dcb3aee` |
| Mission 34 branch | `work/mission34-public-beta-readiness` |

## What changes and what does not

The hosting shape stays the same: a static site on Vercel, one Node process on Render, Firebase Authentication, and Supabase (production) or SQLite (review) for private records. There is no new service, no Redis and no paid AI.

```
browser ── Vercel static site ── /api/* rewrite ── one Node process
                                                    1 origin check
                                                    2 bounded token verification (Firebase)
                                                    3 enrollment decision  ← new, closed by default
                                                    4 per-account limits   ← new
                                                    5 bounded body and work slots
                                                    6 family scope and record owner (hash of the UID)
                                                    7 storage: Supabase or SQLite
```

| Part | File |
| --- | --- |
| Enrollment decision | `engine/enrollment-policy.js` |
| Approval record for the policy text | `engine/legal-status.js` |
| Request limits | `engine/request-limits.js`, used in `engine/http.js` |
| Storage size cap and integrity check | `engine/sqlite-guard.js` |
| Backup, restore, deletion replay | `engine/storage-backup.js`, `scripts/storage-backup.mjs`, `database/replay-erasures-after-restore.sql` |
| Closed opportunities | `engine/deterministic.js`, `engine/default-catalog.js`, `src/research-status.js` |
| Privacy and Terms pages, beta and limit messages (EN, FA, PS) | `src/legal-copy.js`, `src/public-beta-copy.js` and their views |

## Three locks on public beta

Public beta starts only when all three are true. Any other combination is the closed pilot.

1. The server has `BURSYAR_ENROLLMENT_MODE=public_beta`.
2. The build contains the owner's approved policy text, recorded in `engine/legal-status.js`.
3. The server has `BURSYAR_PUBLIC_BETA_POLICY_VERSION` equal to that approved version.

The review service refuses public beta even when all three are set. Today lock 2 is shut in the code itself, so no hosted setting can open the beta from this commit.

## Limits of this design

- Request counters live in the one Node process. Adding a second instance needs a new decision (see [SECURITY-AND-RATE-LIMITS.md](SECURITY-AND-RATE-LIMITS.md)).
- `vercel.json` sends every host other than `bursyar.vercel.app` to the review service (M30-OBS-03). A custom domain needs its own rewrite rule first. Mission 34 did not change this file.
- After a return to the closed pilot, beta accounts keep their data but cannot open, export or delete it in the app. See [ROLLBACK-RUNBOOK.md](ROLLBACK-RUNBOOK.md).
