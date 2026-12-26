# Mission 06 — Hosted acceptance-test results and access instructions

Status: **ALL HOSTED CHECKS ARE NOT RUN. HOSTED STAGING IS NOT PROVISIONED AND IS NO-GO.**

## 1. Why hosted checks could not run

| Prerequisite | Observed state (2026-12-26) |
| --- | --- |
| Approved manifest | `admin/staging.approval.json`: `approved:false`, `allowedEmails:[]`, `ownerApprovalRef:""`; `npm run studio:staging:check` → exit 1 `Staging configuration rejected: Staging not approved` |
| Staging Firebase project `bursyar-studio-staging-m04` | Not created. No authorized Firebase account (`firebase-tools login:list` → `No authorized accounts`); no Google Cloud configuration |
| Staging web API key / service account | Not created; no staging credentials file |
| Host/VPS and persistent SQLite | Not provisioned; this workspace is ephemeral and not a staging host |
| Cloudflare DNS/Tunnel/Access | Not provisioned; no Cloudflare credentials. Public DNS: `studio-staging.borsiyeh.com` is NXDOMAIN (no record); `borsiyeh.com` uses Cloudflare nameservers |
| Synthetic test identities | Not created; proposed `test-*@example.invalid` only |
| Billing / Identity Platform | Not enabled; USD 10/month ceiling recorded; exact quote unverified |
| Live staging URL | Does not resolve; `https://studio-staging.borsiyeh.com/` cannot be requested |

Provisioning stopped at the credentials gate as the mission requires (“Request additional owner approval if … credentials are needed”). No hosted resource was created or changed. Required inputs: [CREDENTIALS-AND-APPROVALS-REQUEST.md](CREDENTIALS-AND-APPROVALS-REQUEST.md).

## 2. Protected staging URL and access instructions

| Item | Status |
| --- | --- |
| Authorized staging URL | `https://studio-staging.borsiyeh.com` (approved origin; **not active**) |
| DNS state | NXDOMAIN for the exact host on 2026-12-26; no existing record; apex on Cloudflare nameservers |
| Public access | None. Staging is not published and has no public route |
| Planned access method | Cloudflare Tunnel → loopback `127.0.0.1:4190` behind Cloudflare Access with named invited identities (Option A), or tailnet-only HTTPS with ACLs (Option B). Invitation-only, no shared password, no public link. |
| Planned operator instructions | Execute the provisioning steps in [INFRASTRUCTURE-PLAN.md](INFRASTRUCTURE-PLAN.md) section 6 after credentials/decisions are supplied. Access is granted only to the exact `allowedEmails` identities after TOTP/verified email and research role. |
| Access instructions for reviewers | **Not available yet** because the environment does not exist. Do not send reviewers to this URL until provisioning, manifest approval, M06-B14 candidate resolution and all hosted checks 1–15 pass. |

## 3. Hosted acceptance checks — all NOT RUN

The ten Mission 05 checks are retained with their original numbers 1–10. Checks 11–15 add the Phase 3 requirements named explicitly in Mission 06 (Google sign-in and verified email, audit-log export/integrity, rate limiting/D-13, hosted load, hosted accessibility/private-document/TOTP/email checks). Each check requires the live staging origin, project, identities and host.

| # | Check | Hosted result | Local/emulator evidence (separate; not hosted) |
| ---: | --- | --- | --- |
| 1 | Preflight fail-closed + approved run (`studio:staging:check` exit 0 with approved env; rejects production/demo IDs) | **NOT RUN** — fail-closed half verified: exit 1 `Staging not approved`; approved half impossible without approved manifest/env | `admin/staging.test.js` passes (validation/rejections); `npm run studio:staging:check` exit 1 |
| 2 | Staging auth gate: invited verified email + TOTP; uninvited, unverified, missing-second-factor, non-research role denied; public sign-up disabled in Console | **NOT RUN** — no live project/identities | Auth emulator matrix passed (`studio:auth`, `test:auth-browser` 102 checks/24 axe); `admin/session-policy.test.js` and `admin/staging.test.js` pass; **live TOTP/email/Console NOT verified** |
| 3 | Staging authorization boundaries: researcher cannot call Admin Studio kinds/legacy scholarship/account endpoints; lead cannot approve/publish/archive/reverify | **NOT RUN** (hosted) | Emulator/unit/API policy tests: `studio:auth`, `admin/research.test.js`, `admin/studio.test.js`, Research browser role flows passed locally; local candidate only |
| 4 | Direct Firebase client rules: published-only reads, all writes/private collections/Storage denied | **NOT RUN** (live staging project) | Firestore emulator **252 checks**; Storage emulator **10 checks**; `liveFirebaseVerified:false`; live rules deployment NOT RUN |
| 5 | Network isolation: non-allowlisted network/identity denied at Access/Tailscale; loopback port not reachable externally; no anonymous route | **NOT RUN** — no tunnel/Access/host | Loopback bind + exact Host/Origin + invitation/strict CSP headers unit/HTTP-tested; external network enforcement NOT verified |
| 6 | Headers/TLS/CSP on live origin (HSTS, strict CSP without loopback/emulator/unsafe-eval, `X-Frame-Options: DENY`, `nosniff`, `no-store`) | **NOT RUN** — origin does not resolve | `admin/staging.test.js` verifies strict staging CSP/headers; live CDN/TLS headers NOT observed |
| 7 | Session lifecycle: logout, 30-minute expiry, 5-minute recent-auth rejection, in-flight logout/revocation | **NOT RUN** (hosted UI/API) | `admin/session-policy.test.js` + Auth emulator pass; `admin/research-browser.mjs` expired-session and in-flight logout passed locally; live revocation NOT verified |
| 8 | Backup/restore drill on staging host; audit/draft versions survive; active DB not overwritten | **NOT RUN** — no host/storage | Local SQLite 1,500-account backup/restore/restart/rollback and PostgreSQL 16.16 rehearsal passed (`REHEARSAL PASSED`); hosted drill NOT RUN |
| 9 | Supply chain/localization on exact staging commit (`npm test`, evaluation, builds, localization audit, `npm audit --omit=dev`, CI on staging SHA) | **NOT RUN for a deployed staging SHA** — validation ran on candidate heads `994d6d2`/`116d3a9` and docs commit | Full suite, evaluation 60/60, builds, localization audit, npm audit 0, OCR/Studio/auth suites passed locally; CI at `994d6d2` green for Actions; localization still 451 pending/0 approved |
| 10 | Data hygiene: only synthetic test data/identities; no secrets, production data or production identifiers in logs/SQLite/Firestore/Storage | **NOT RUN** — no staging data exists | No real data used; seed script synthetic `staging-synthetic-001` never published; tests synthetic only |
| 11 | Google sign-in and verified email | **NOT RUN** — no live Google provider; **identity gap:** `.invalid` synthetic emails cannot be Google accounts; owner must choose dedicated test Google accounts + allowlist change or mark NOT RUN | Existing emulator suites use Email/Password; Google sign-in live/linking remains NOT TESTED LIVE |
| 12 | Audit-log export and integrity on staging (append-only triggers, export/digest, backup preservation, independent review) | **NOT RUN** — no host/audit export destination | Local append-only SQLite triggers tested in full suite and architecture boundary test; audit history preserved in SQLite/PostgreSQL rehearsal; **external immutable export/hash-chain/signing NOT implemented** (M04-B08) |
| 13 | Rate limiting, trusted client-address topology and D-13 measurement | **NOT RUN** — no hosted Studio/review origin; `BURSYAR_CLIENT_ADDRESS_MODE=off` | Local capacity probe passed per-UID limit (300 requests → 240×200 + 60×429); `proxy:measure` NOT RUN; Studio-behind-tunnel socket-peer rate-limit behavior needs hosted observation |
| 14 | Hosted load and capacity verification | **NOT RUN** — no hosted host | Local capacity only: 25/100/200 student bursts p95 212/395/1,041 ms; not a hosted result |
| 15 | Hosted RTL/LTR, accessibility/axe, private synthetic document upload/review/delete, TOTP enrollment, live email delivery/quotas | **NOT RUN** (hosted) | Admin Studio and Research Studio local browser/axe suites passed; OCR/privacy local synthetic suites passed; physical devices and real screen readers NOT RUN |

## 4. Required steps before any hosted check can pass

1. Supply provider authority, host/VPS, Cloudflare/Tailscale access and billing confirmation.
2. Resolve the exact `allowedEmails`, verified-email method for synthetic identities, and the Google sign-in decision (section 2 of [CREDENTIALS-AND-APPROVALS-REQUEST.md](CREDENTIALS-AND-APPROVALS-REQUEST.md)).
3. Create the isolated staging project, credentials, storage/backups and tunnel/Access; approve the manifest only after those exist.
4. Run every check above on the exact candidate SHA; record date/time UTC, operator, commands, exit codes and sanitized evidence; never paste secrets or real data.
5. Any failure or missing evidence keeps hosted staging **NO-GO**.

Record template and detailed procedures remain in [Mission 05 HOSTED-ACCEPTANCE-PLAN.md](../mission05/HOSTED-ACCEPTANCE-PLAN.md) and [admin/research-studio/STAGING.md](../../admin/research-studio/STAGING.md).
