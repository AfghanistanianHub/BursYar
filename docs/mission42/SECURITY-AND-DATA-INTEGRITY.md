# Security and data integrity

Result: no P0 or P1 security defect was found in the student app at `4e03bf3`.

| Control | Result | Evidence |
| --- | --- | --- |
| Email verification | Unverified password accounts get 403 on every private route tested | `account-isolation.txt`, Firebase emulator suites |
| Google sign-in and linking | Emulator and browser suites pass. **Not tested with live Google.** | `exit-codes.txt` |
| Closed pilot | The review server accepts only verified accounts on its own ID list. A production pilot claim gives no access there. | `account-isolation.txt` |
| Public beta | Off. The review server refuses it even with every switch set. Production also needs approved legal text, which is still a draft. | `account-isolation.txt`, `engine/legal-status.js` |
| Account separation | A second account cannot read, change, map or delete another's document, or reach it through family routes | `account-isolation.txt` |
| Other sites | A wrong origin gets 403. The page may contact only itself and three Google sign-in hosts. | `account-isolation.txt`, `vercel.json` |
| Erase | Documents, profile, plans and saved list are removed. A stale device cannot bring the saved list back (409). | `account-isolation.txt`, Mission 27, 31 and 33 suites |
| Evidence rules | Nothing enters the profile before the student decides. Accepted values stay `not_verified`. A student cannot submit a "verified" value (400). | `account-isolation.txt`, `ui-matrix.txt` |
| Eligibility | Rules only, no AI. Missing or conflicting facts give `unknown`. All six catalogue entries are marked incomplete, so none can report an overall "met". Gap: M42-02. | `uncertain-to-result.txt` |
| V4 Phase C policies | Not present in product code. The policy switches exist only in tests. | search of `engine/` and `src/` |
| Document privacy | Pictures never leave the browser: no upload contained picture data, and no request left the site | `ui-matrix.txt`, `scan-stress.txt` |
| Hostile files | Scripts, remote links, loops, 5,000 pages, oversized pages and disguised files: no script ran and nothing was contacted | `scan-stress.txt` |
| Dependencies | Production: 0 known vulnerabilities. Development only: 12 (11 moderate, 1 high) through `firebase-tools`. | `npm audit --omit=dev` exit 0, `npm audit` exit 1 |

## Address handling

The default stays `off`. A missing or wrong configuration also falls back to `off` and is reported as invalid. With it off, repeated bad sign-ins from one caller are limited only by the general limits on work, not per address. That is acceptable for a protected staging with a few named testers. It is a public-beta gate (B34-04).

With `ingress` on, a duplicated client address becomes "unknown", so that caller has no per-address limit. The chosen ingress must overwrite the header, not append to it.

## Separation of staging and production

- **Separate:** the server, its disk, its account list and its storage scope.
- **Shared:** the Firebase sign-in project (M42-04). Accounts, password resets, email quotas and authorized domains are common to both.
- **Reachable directly:** `bursyar-release-review.onrender.com` accepts traffic from any address. Private routes still need a verified, listed account.

## Rollback safety

Records written by the candidate were opened, reviewed and exported by the rollback version `4bfdd76`, then read again by the candidate. No step failed (`rollback-data.txt`). The new page also works with the old server (`new-page-with-rollback-server.txt`). The old page with the new server was not tested.
