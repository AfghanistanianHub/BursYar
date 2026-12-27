# Public-beta release blockers

**Verdict: ready for independent verification as a protected candidate. NOT ready for public launch.**

## Must be closed before launch

| ID | Blocker | Who |
| --- | --- | --- |
| M30-PUB-02 | Final Privacy Policy and Terms in three languages, approved. The pages are ready and show drafts | Owner |
| B34-01 | Production records have **no backup**: Supabase is on the Free plan | Owner (plan), then operator |
| B34-02 | `bursyar-api` runs on a free plan that sleeps | Owner (plan) |
| B34-03 | No uptime alert and no named person who reacts | Owner |
| B34-04 | Trustworthy client-address source for per-address limits not selected or measured on the hosted review service. Mission 37 retired the proxy count; see [docs/mission37/HOSTED-VALIDATION-PROCEDURE.md](../mission37/HOSTED-VALIDATION-PROCEDURE.md) | Operator, with owner approval |
| B34-05 | No load test on hosted hardware | Operator, with owner approval |
| B34-06 | Only three open reviewed scholarships, none after 16 January; no person assigned to read sources | Owner |
| M26-B01 | Protected preview not yet checked by a person through Vercel sign-in | Owner |
| M26-B02 | Real Google sign-in and account linking not tested | Owner |
| M28-D01 | Real verification and reset emails not tested; daily Firebase quotas | Owner |
| M26-B03 | 382 registered translation rows (317 earlier plus 54 Mission 38–41 rows plus 11 Mission 42 OCR-language rows) wait for a fluent reviewer; **0 approved** | Dari and Pashto reviewers |
| M26-B04 | No test with a real screen reader | Tester |
| Mission 28 cleanup | Review UID list back to `[]`; delete two synthetic Firebase accounts, the temporary authorized domain and the branch setting `VITE_AUTH_AUTHORIZED_HOSTS` | Owner |
| — | Independent verification, then written launch approval | Auditor, owner |

## Owner decisions

1. How do students export or delete data if the beta is closed again?
2. Should deleting data also delete the sign-in account?
3. How long are backups kept?
4. How many students in the first weeks?

## Closed in code by this mission

| ID | Result |
| --- | --- |
| M30-PUB-01 | Verified accounts can be admitted without a claim; closed by default |
| M30-PUB-03 | Closed rounds are marked and never shown as open; sources read again. Upkeep remains (B34-06) |
| M30-PUB-04, M30-SEC-01 | Per-account and signed-out limits, bounded memory and work. Hosting parts remain (B34-02 to 05) |
| M30-OBS-02 | Misspelled setting fixed |

## Known, not blocking

M30-OBS-01 and OBS-04, M30-SEC-02, and the development-only dependency findings. M30-OBS-03 becomes blocking **if a custom domain is used**.

## Settings to enable later

None is set now. All on `bursyar-api`, only after approval:

| Setting | Value |
| --- | --- |
| `engine/legal-status.js` (in code, by reviewed pull request) | `approved: true`, a version without the word "draft", `approvedBy`, `approvedAt`, together with the approved text |
| `BURSYAR_PUBLIC_BETA_POLICY_VERSION` | Exactly that version |
| `BURSYAR_ENROLLMENT_MODE` | `public_beta` |
| `BURSYAR_CLIENT_ADDRESS_MODE` (with its CIDR or ingress settings) | The source approved after the Mission 37 measurement; `off` until then |
| `BURSYAR_LIMIT_*`, `BURSYAR_ROUTE_CONCURRENCY` | Only if the hosted load test shows a need |

Firebase needs no new claim. Keep email/password and Google as the only providers.
