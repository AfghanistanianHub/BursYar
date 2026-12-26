# Mission 05 — Protected staging readiness

Status: **NO-GO for provisioning and activation** until the project owner gives written approval. All configuration below is fail-closed; no hosted resource was created, no DNS/Cloudflare/Firebase/Render/Vercel setting changed, no test identity exists, no secrets provisioned or committed.

## 1. Prepared configuration (currently unapproved)

| Item | Prepared value | State |
| --- | --- | --- |
| Approval manifest | `admin/staging.approval.json`: `approved: false`, `projectId: bursyar-studio-staging-m04`, `origin: https://studio-staging.borsiyeh.com`, `allowedEmails: []`, `studioHome: /var/lib/bursyar-studio-staging`, `ownerApprovalRef: ""` | Checked in, fail-closed |
| Env template | `admin/research-studio/staging.env.example` | Non-secret template; filled copy must live outside repo |
| Runtime gate | `admin/runtime.js`, `admin/staging.js`, `admin/http.js`, `admin/ops.mjs`, `admin/staging-seed.mjs`, `admin/staging-check.mjs` | Reject staging until manifest approved |
| Current check | `npm run studio:staging:check` | Exits 1: `Staging configuration rejected: Staging not approved` |
| Design/runbook | `admin/research-studio/STAGING.md` | Updated domain (`borsiyeh.com`) and centralized session-policy wording |

Validator rejects: unapproved/missing owner ref; non-test or missing invited emails; non-HTTPS/path/query/port/local/IP origins; unapproved project name, `FIREBASE_PROJECT_ID` mismatch, `NODE_ENV=production`, `VERCEL`, `RENDER`, `FIREBASE_AUTH_EMULATOR_HOST`, storage/credentials inside repo, missing credentials. It accepts only owner domains `borsiyeh.com`/`borsiyeh.org` for the exact origin.

## 2. Security controls prepared

- **Network/access:** loopback bind `127.0.0.1:4190`; external Cloudflare Tunnel + Cloudflare Access (or Tailscale ACL) required in front; no public unauth route, no shared password, no public link. External network enforcement is a provisioning-time prerequisite and is NOT verified locally.
- **Identity/session:** staging requires a verified email on the invitation allowlist, a second factor (`firebase.sign_in_second_factor`) for every research role (including researcher), research role owner/lead/researcher only, non-blocked UID, session <30 min, recent auth ≤300 s for writes. Rules are centralized in `admin/session-policy.js`; `staging.js` only matches invitations.
- **Headers/CSP:** strict staging CSP (no loopback/emulator/unsafe-eval; Tesseract WASM allowed), HSTS, `X-Frame-Options: DENY`, `Cache-Control: no-store`, `Content-Type-Options: nosniff`, exact Host/Origin gate. Unit/HTTP staging tests cover these; live CDN/Vercel/Render observation NOT RUN.
- **Data isolation:** separate non-production Firebase project, separate Auth users, separate service credentials/web API key, separate `STUDIO_HOME` SQLite file, separate backup directory. Synthetic draft seeding only (`staging-synthetic-001`, never published); no production data, real student documents or real accounts.
- **Backup/restore/rollback:** `admin/ops.mjs` backup/restore creates a verified copy outside repo (`0600`), never overwrites active DB; rollback runbook disables tunnel/access, stops Node, disables test accounts/revokes tokens/removes claims, preserves DB/audit/backups, rotates credentials, deletes project only with owner approval. Local SQLite + PostgreSQL rehearsals passed; hosted drill NOT RUN.
- **Audit:** append-only local SQLite triggers for `events`, `research_events`, `research_draft_events`; external immutable export is NOT implemented and is a prerequisite for single-owner/real accounts, not for the limited synthetic staging test scope after owner approval.

## 3. Test identities (proposed only — not created)

| Role | Proposed identity | Requirements |
| --- | --- | --- |
| Owner | `test-owner@example.invalid` | `.invalid`/`.test` only; verified email; TOTP MFA; invited in manifest |
| Lead | `test-lead@example.invalid` | verified email; TOTP MFA; invited |
| Researcher | `test-researcher@example.invalid` | verified email; TOTP MFA; invited |

No real volunteer/researcher account, invitation, password, TOTP secret or credential exists. Firebase project must disable public sign-up/self-registration; only these named synthetic identities after approval.

## 4. Cost estimate (planning, not purchase authorization)

Firebase Auth Email/Password + TOTP for a few test identities: ~$0–$4/month (Spark vs Blaze/Identity Platform requirements to be confirmed in Console before enabling billing). Hosting option A recommended: owner machine or smallest VPS $0–$6 + Cloudflare Tunnel/Access free tier $0 + backups on local encrypted disk $0. Option B (Tailscale) $0–$4. Option C likely $5–$15+. **Planning ceiling: USD 10/month** (`admin/research-studio/STAGING.md`); exact quote and billing plan need owner confirmation. No billing enabled.

## 5. Hosted acceptance plan

See [HOSTED-ACCEPTANCE-PLAN.md](HOSTED-ACCEPTANCE-PLAN.md) for the executable ten-check plan. **All ten checks are NOT RUN**; hosted staging is NO-GO.

## 6. Owner gates to move to GO

1. Approve exact project `bursyar-studio-staging-m04` (or reviewed variant), separate from production.
2. Approve exact origin `https://studio-staging.borsiyeh.com` and who controls DNS/Cloudflare Tunnel/Access.
3. Approve hosting option and monthly budget within USD 10 ceiling.
4. Name the invited test identities (`allowedEmails`) and `ownerApprovalRef`; approve a reviewed commit setting `approved: true`.
5. Approve/prepare external staging credential file `/run/secrets/bursyar-studio-staging.json`, storage `/var/lib/bursyar-studio-staging`, backup path and build-time public Firebase config.
6. Authorize provisioning and hosted acceptance tests; record results with commands/exit codes/date/SHA and no secrets; any failure keeps NO-GO.
7. Separately decide real-account/single-owner policy and audit export before enabling real collaborators.
