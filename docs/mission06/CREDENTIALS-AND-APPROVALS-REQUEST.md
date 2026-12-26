# Mission 06 — Owner credentials and approvals needed to provision staging

Status: **provisioning is stopped at the credentials gate.** The owner authorized the isolated staging environment with project `bursyar-studio-staging-m04`, origin `https://studio-staging.borsiyeh.com`, USD 10/month ceiling, invitation-only access and synthetic data only. The items below are still missing and are required before any resource can be created or hosted checks 1–15 can run.

**Do not paste secrets, service-account keys, passwords or API tokens into chat.** Save secrets only in an approved secret store (for example Freebuff project secrets where supported) or have the owner's operator perform the provider actions directly. Never commit a credential to the repository.

## 1. Provider authority (required)

| Need | Exact scope | Why needed |
| --- | --- | --- |
| Google Cloud / Firebase authorization for the owner's account | Create/configure separate project `bursyar-studio-staging-m04`; Firebase Auth (Identity Platform if required), Firestore rules, Storage rules; create staging web API key; create test users/claims; billing/budget alert | No Firebase account is authorized in this workspace (`login:list` → no authorized accounts). Without it the staging project, Auth, rules and identities cannot be created. |
| Firebase staging service-account credential | Least-privilege service account for the staging project only, stored at `/run/secrets/bursyar-studio-staging.json` mode 0600 outside the repo | Server needs ID-token verification; credentials must never be committed. |
| Staging web API key | Public Firebase web API key restricted to exact origin `https://studio-staging.borsiyeh.com` and Identity Toolkit | Required at `npm run studio:build` time (`VITE_FIREBASE_API_KEY`); public identifier, not a secret. |
| Staging host access or owner-operated host | Always-on machine/VPS with persistent encrypted disk; Node 24; outbound tunnel; SSH/operator access or owner runs the steps | The cloud workspace is ephemeral and cannot host persistent SQLite. Choose Option A (owner machine or smallest VPS + Cloudflare Tunnel/Access, recommended) or Option B (Tailscale; requires exact `*.ts.net` origin and a reviewed validator change). Expected host cost $0–$6/month. |
| Cloudflare account access (Option A) | Zone `borsiyeh.com`: add only a proxied record for `studio-staging`; create a Cloudflare Tunnel for that hostname to `127.0.0.1:4190`; create Cloudflare Access application allowing only named invited identities | DNS is on Cloudflare nameservers; no Cloudflare credentials/tunnel exist here. Public DNS currently confirms no existing `studio-staging` record. Do not touch apex, production records or production Access. |
| Billing confirmation | Confirm Identity Platform plan/tier and Cloudflare/VPS plan; set a USD 10/month budget alert; stop if real recurring cost would exceed USD 10/month | TOTP MFA requires Firebase Authentication with Identity Platform (paid service, daily no-billing limits). Exact quote is not verifiable without Console access. |

## 2. Identity decisions (required)

1. **Exact allowlist:** confirm or replace the proposed synthetic identities `test-owner@example.invalid`, `test-lead@example.invalid`, `test-researcher@example.invalid`. Provide an `ownerApprovalRef` (decision ID/date).
2. **Verified email for `.invalid` test identities:** the staging validator accepts only `test-*@*.invalid|*.test`; these addresses cannot receive verification emails. Choose:
   - (a) approve an operator runbook that creates the synthetic accounts with the Admin SDK and sets `emailVerified: true` as an explicit synthetic-identity setup step; or
   - (b) approve a reviewed code change to accept deliverable owner-domain test aliases such as `test-*@borsiyeh.com`.
3. **Google sign-in hosted check:** a `.invalid` address cannot be a Google account. Choose:
   - (a) designate synthetic Google test accounts (not real students/researchers), approve a reviewed allowlist change, and use them only for the Google sign-in/verified-email check; or
   - (b) explicitly record the Google sign-in hosted check as **NOT RUN** for this staging scope. It cannot be marked passed with `.invalid` identities.
4. **TOTP enrollment:** approve creating TOTP factors for the synthetic test identities in the staging Firebase project (no real accounts).

## 3. Governance decisions (required before real accounts)

1. **WebAuthn identity design:** choose a passkey-capable OIDC provider or an application WebAuthn step-up verifier, and approve the budget. The new guard blocks real privileged admins until that is implemented and reviewed.
2. **Audit export:** choose external immutable audit destination (WORM/object-lock or offline store), retention, independent reviewer and recovery-secret custody. Local append-only triggers exist; external export is not implemented.
3. **Backup destination/owner:** confirm host backup path `/var/backups/bursyar-studio-staging/`, off-host encrypted copy/retention and operator; authorize the hosted backup/restore/rollback drill.
4. **Trusted client-address topology / D-13:** approve whether to measure/configure proxy address handling and hosted load testing (`BURSYAR_CLIENT_ADDRESS_MODE` stays `off` until verified).
5. **Candidate reconciliation (M06-B14):** live PR #203 head `3b34a6ab` has 18 Mission 42 commits not in PR #204 (`4e03bf3` snapshot), including `src/ocr-language.js`, `src/document-extraction.js` overlap and a 382-row canonical registry. Decide whether staging deploys the verified PR #204 snapshot or a Mission 42-integrated descendant that reruns affected validation; do not deploy either until the decision is recorded.
6. **Hosted acceptance run:** after items 1–2 exist and item 5 is decided, authorize the operator to execute all hosted checks 1–15 in [HOSTED-ACCEPTANCE-RESULTS.md](HOSTED-ACCEPTANCE-RESULTS.md) and record evidence.
7. **Reviewers and devices:** assign fluent Dari/Pashto human reviewers for 451 pending rows and 80 policy owner references; assign physical-device/screen-reader testers or formally accept the risk for the limited scope.

## 4. What is already ready

- Fail-closed staging configuration, validators, session policy, strict headers/CSP, synthetic seed and backup/restore runbook.
- Internal localization packets/validator, OCR regression verification, Studio RTL/axe suites and local SQLite/PostgreSQL rehearsal.
- Owner authorization for the exact project, origin and ceiling; DNS conflict check completed (target NXDOMAIN, apex on Cloudflare).
- No production resource or secret was touched.

Until the provider authority, identity decisions and candidate reconciliation above are supplied, hosted staging remains **NOT PROVISIONED / NO-GO**, and all hosted checks 1–15 remain **NOT RUN**.
