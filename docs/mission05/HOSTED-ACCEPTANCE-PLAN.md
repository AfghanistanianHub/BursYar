# Mission 05 — Hosted staging acceptance-test plan

Status: **NOT RUN — requires explicit owner approval and provisioning.** No hosted staging exists. This plan is executed only after the owner approves and an operator provisions the isolated staging project/host described in [STAGING-READINESS.md](STAGING-READINESS.md).

## 1. Preconditions and stop conditions

Preconditions: approved manifest commit (`approved: true`, named `allowedEmails`, `ownerApprovalRef`); approved project `bursyar-studio-staging-m04`; exact origin `https://studio-staging.borsiyeh.com` behind Cloudflare Access/Tailscale; staging service credentials outside repo mode `0600`; storage `/var/lib/bursyar-studio-staging` (new empty SQLite); loopback Node server `127.0.0.1:4190`; synthetic identities created with verified email + TOTP; public sign-up disabled. Record commit SHA, date/time UTC, operator, commands, exit codes, sanitized evidence; never paste secrets or real data.

Stop/abort immediately and keep NO-GO if: any production Firebase/DNS/Cloudflare/Vercel/Render setting appears touched; production data/credentials or real student data found; anonymous/API access works; uninvited/no-MFA role gets data; any test writes to production; credentials leak into logs/repo.

## 2. Acceptance checks (all ten NOT RUN)

| # | Check | Procedure | Pass criterion | Evidence |
| --- | ---: | --- | --- | --- |
| 1 | Preflight fail-closed + approved run | Run `npm run studio:staging:check` on final commit with unapproved env (expect non-zero) and on approved staging env (expect exit 0); verify production/demo project IDs rejected | Unapproved rejected; approved accepted; mismatches rejected | commands + exit codes |
| 2 | Staging auth gate | With staging test identities/API: sign in with TOTP + verified invited email; attempt uninvited email, unverified email, token without second factor, non-research role (e.g. reviewer/content); confirm sign-up disabled in Console | Valid owner/lead/researcher works; all invalid cases 401/403; no data returned | browser/API logs, status codes |
| 3 | Staging authorization boundaries | As staging researcher call Admin Studio kinds, legacy scholarship actions, account endpoints; as staging lead call approve/publish/archive/reverify | Researcher denied 403/404; lead cannot approve/publish/archive/reverify; owner exact-version flow only | request/response codes |
| 4 | Direct Firebase client rules | With staging web config and test account, attempt direct Firestore writes/private reads and Storage reads/writes | Published-only client read; all writes/private collections/Storage denied | rules emulator parity + live probe results |
| 5 | Network isolation | From non-allowlisted network/identity, request staging origin and direct host IP/loopback port | Proxy denies at Cloudflare Access/Tailscale; port 4190 not reachable externally; no anonymous route | operator observation + curl output (no secrets) |
| 6 | Headers/TLS/CSP | `curl -sI https://studio-staging.borsiyeh.com` and browser devtools/Playwright response headers | HSTS, strict CSP without loopback/emulator/unsafe-eval, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` | sanitized headers + browser check |
| 7 | Session lifecycle | Test logout, 30-minute expiry, 5-minute recent-auth rejection on write, in-flight logout/revocation | Expired/stale/revoked requests rejected; UI clears session | timestamps/status codes |
| 8 | Backup/restore drill | On staging host run `admin/ops.mjs backup`, make a synthetic change, run restore drill to `.restored`, verify, swap after stopping server; confirm audit/draft versions survive | Integrity and synthetic data/audit/versions preserved; active DB not overwritten | backup/restore logs (no secrets) |
| 9 | Supply chain/localization on exact staging commit | Run `npm test`, `npm run test:evaluation`, `npm run build`, `npm run studio:build`, `npm run localization:audit`, `npm audit --omit=dev`, required PR CI on same SHA | All exit 0; `npm audit --omit=dev` 0; localization registry still 0 human approvals unless separately reviewed | CI links/check summaries |
| 10 | Data hygiene | Inspect staging logs/SQLite/Firestore/Storage for real data, secrets, production identifiers, real accounts; verify synthetic seed only and no public published copy | Only named synthetic test data/identities; no secrets; no production/real-student data | sanitized inventory statement |

## 3. Additional staging-scope checks (recommended before any real use)

- EN/FA/PS RTL/LTR rendering, axe scans and keyboard/focus checks on the hosted origin at desktop and 320/390px widths.
- Synthetic private document upload/review/OCR/consent withdrawal/delete on hosted storage; confirm photo privacy (no image bytes uploaded in JSON) and no external calls.
- Real TOTP enrollment and recovery-code flow with test identities; live verification/reset email delivery and quotas (if enabled).
- Hosted load/capacity probe and trusted-client-address topology decision (`BURSYAR_CLIENT_ADDRESS_MODE`, currently `off`; D-13) per `docs/mission37/HOSTED-VALIDATION-PROCEDURE.md`.
- Backup retention/encryption destination, monitoring/alert owner and incident contact recorded.

## 4. Result record template

```text
Staging acceptance record
Commit SHA:
Date/time UTC:
Operator:
Approved manifest ownerApprovalRef:
Environment: project ... origin ... hosting option ... region/VPS ...
1 preflight: PASS/FAIL — ...
2 auth gate: ...
...
10 data hygiene: ...
Additional checks: ...
Overall: PASS/FAIL — hosted staging GO/NO-GO
Owner sign-off (name/date/ref):
```

Until every required check passes on the hosted origin, hosted staging remains **NOT VERIFIED / NO-GO**.
