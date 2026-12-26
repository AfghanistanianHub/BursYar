# Mission 05 — Single-owner administration review

## 1. Current state (unchanged by Mission 05)

- Real account administration is **disabled**. `admin/accounts.js` account mutations (suspend, restore, role change, delete) work only in the disposable Auth emulator project `demo-bursyar` with `FIREBASE_AUTH_EMULATOR_HOST`; all other runtimes return HTTP 503.
- **Dual control stays in force:** every account mutation requires two distinct active verified owners (requester ≠ approver), actor cannot be target, target snapshot verified, refresh tokens revoked. No code was changed to enable single-owner operation.
- Privileged Studio roles (`super`, `verification lead`) require a second factor (`firebase.sign_in_second_factor`) on every request; verified email is required; writes require auth ≤300 s; sessions expire at 30 min; blocked-UID checks apply every request; emergency local deny exists in `admin/ops.mjs`.
- Research approval/publication/archive/reverification are owner-only, exact draft version/hash bound, with MFA + recent auth + explicit confirmations; separate from account-lifecycle dual control.
- Audit local integrity: SQLite triggers reject UPDATE/DELETE on `events`, `research_events`, `research_draft_events`; backups/restores preserve history. File-level tampering by someone with filesystem control remains possible without external export.

Reviewed references: `docs/mission04/SINGLE-OWNER-ADMIN-REFINEMENT.md`, `admin/research-studio/SINGLE-OWNER-ADMIN.md`, `admin/research-studio/PERMISSIONS.md`, `admin/accounts.js`, `admin/research-access.js`, `admin/session-policy.js`, `admin/research-schema.js`.

## 2. Assessment by required topic

| Topic | Assessment | Gap / status |
| --- | --- | --- |
| Emergency recovery | Proposed runbook: owner Google/Firebase account recovery, sealed offline TOTP recovery secret + single-use recovery codes, documented break-glass (emergency deny all sessions, rotate service-account key/web API key, restore verified backup, review audit), no hidden backdoor account. | **Proposal only, not implemented/rehearsed; no recovery secret exists.** Must be rehearsed in staging before real accounts. |
| Privilege escalation | Current dual control + owner-only exact-version content decisions + no Admin Studio kinds for researcher/lead + legacy `scholarship` closed = strong local separation. Single-owner proposal would allow one compromised owner credential to perform named account operations; mitigations proposed: WebAuthn/passkey primary + TOTP recovery (no SMS), 120 s reauth, fresh second-factor assertion, server single-use nonce ≤5 min, typed UID/confirmation, rate limit/lockout, 24 h cooling-off for new privileged grants/destructive delete, out-of-band notice. | **Not implemented.** Current global MFA is TOTP-enabled factor check, not phishing-resistant WebAuthn; 120 s/per-op nonce/cooling-off absent. |
| MFA | Global second factor required for `super`/`lead`; staging requires second factor for every research role including researcher; browser login supports TOTP; emulator verifies second-factor claims and denies missing factor. | Live TOTP enrollment/live Firebase MFA NOT RUN. WebAuthn/passkey not implemented. No SMS/phone factors. |
| Audit integrity | Local append-only triggers + single audit writer + actor/role/resource/action/time details; append-only trigger and backup/restore tests pass. | **No hash chain/signing, no external immutable export (WORM/object-lock), no independent periodic audit reviewer** — required before single-owner/real accounts. |
| Account revocation | Implemented in emulator dual-control flow: suspension/role removal/delete revoke refresh tokens, blocked-UID checked per request, session TTL 30 min, recent-auth, emergency local deny. | Live account lifecycle disabled; hosted staging revocation drill NOT RUN; no real collaborator accounts. |

## 3. Recommendation

**Keep dual control and keep real account administration disabled.** Do not approve or enable the single-owner alternative in Mission 05. The layered proposal is reasonable for a one-owner volunteer organization but strictly weaker than dual control against a compromised owner credential, and several named prerequisites do not exist yet.

Before any single-owner enablement (separate mission/approval required):

1. Protected staging approved, provisioned and all hosted checks passed.
2. Owner explicitly approves the exact narrow operations (initially only suspend/restore/role change; destructive delete/new-owner grants stay dual-control or 24 h cooling-off + explicit second approval), recovery/break-glass runbook, security contact, retention.
3. WebAuthn/passkey requirement, 120 s reauth/fresh assertion, single-use server nonce, typed confirmation, rate limiting, cooling-off and audit hash-chain/export are implemented and tested in a separate reviewed code change.
4. External immutable audit sink + independent review process and recovery drill are in place and reviewed.

## 4. Decisions required from the owner

- Keep dual control (recommended), or approve a separately reviewed single-owner implementation for named operations?
- Which security contact receives out-of-band operation notices (optional)?
- Where will append-only audit export live (object-lock/WORM provider or offline independent store), what retention/retrieval format, and who is the independent reviewer?
- Who holds the offline recovery secret, and how will recovery be rehearsed without exposing it?
- Is WebAuthn/passkey mandatory before any real collaborator account is enabled?

No real accounts, collaborator invitations, secrets or external audit sinks were created or enabled.
