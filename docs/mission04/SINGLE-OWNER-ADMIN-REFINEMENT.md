# Mission 04 — Single-owner administration refinement

Status: **proposal only. Existing dual-control code and emulator-only boundary stay in force. Real account administration remains disabled.** No code in `admin/accounts.js` was changed to enable single-owner operation.

## 1. Context and non-negotiable controls that stay

BursYar is a small volunteer organization with one accountable owner. Mission 03 evaluated a single-owner alternative to two-person control. Mission 04 keeps all existing protections:

- Account commands (suspend, restore, role change, delete) are available only in the disposable local Auth emulator project `demo-bursyar` with `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`; every other runtime returns HTTP 503.
- Every account mutation requires two distinct active verified owners: one creates a request, a different owner executes it; actor cannot be target; target snapshot is verified; refresh tokens are revoked. Emergency denial (`admin/ops.mjs deny <uid>`) remains a local operator control.
- Privileged Studio roles (`super`, `verification lead`) require a second factor; every Studio request requires verified email; writes require authentication within 300 s; sessions end after 30 minutes.
- Research approval, publication, archive and reverification are owner-only and bound to exact draft version/hash.
- Public staging remains isolated; real collaborators and production account lifecycle are not enabled.

The existing evaluation remains in `admin/research-studio/SINGLE-OWNER-ADMIN.md`. This document refines it for the Mission 04 release-candidate decision.

## 2. Refined single-owner operating model (disabled until separately approved)

The single-owner alternative replaces a second human approver with layered, auditable controls for a **small, explicitly enumerated** set of operations (initially only suspend, restore and role change; destructive delete and new-owner grants should stay dual-control or have a 24-hour cooling-off plus explicit second approval until proven).

| Control | Refined requirement | Current state / change needed |
| --- | --- | --- |
| Strong MFA | TOTP required today for `super`/`lead`; for single-owner account administration require **phishing-resistant WebAuthn/passkey** as primary and TOTP as recovery, or at minimum fresh TOTP with no remembered device. No SMS/phone factors. | Current global MFA check exists; WebAuthn policy would be a separate reviewed feature/config change (not implemented here). |
| Recent authentication | Sensitive account operations require sign-in within **120 seconds** (stricter than general 300 s) and a fresh second-factor assertion immediately before execution. | 300 s recent window exists; 120 s per-operation check is proposed, not enabled. |
| Explicit confirmation | Server requires exact target UID, operation, role (if applicable), short reason, and a single-use server nonce valid ≤ 5 minutes; UI requires re-typing target UID/confirmation phrase; replay/missing/mismatch rejected; attempts rate-limited and audited. | Version/state/role checks exist; nonce/typed confirmation is proposed. |
| Cooling-off | Role grant/new privileged capability takes effect after 24 hours with visible pending state and cancel action; suspension/revocation and restore are immediate. | Not implemented. |
| Invitation-only identities | Public sign-up disabled; explicit invitation record (email, role, owner approval reference, expiry); only invited verified identities; real account creation only by owner-run reviewed Auth Admin runbook. Staging test identities remain `test-*@*.invalid|*.test`. | Staging allowlist/test-email gate exists; real invitation/runbook not enabled. |
| Verified email + least privilege | Every Studio request requires `email_verified === true`; role claim explicit; server service account has no Auth Admin rights for normal Research Studio use; admin credential is short-lived/least-privilege on a private host, never in the web process. | Verified email enforced; credential separation is a provisioning/runbook requirement. |
| Immediate revocation | Account disable, `revokeRefreshTokens`, blocked-UID table checked every request, 30-minute session age, 5-minute write freshness, emergency local deny. | Implemented and tested in Auth emulator; live account lifecycle disabled. |
| Tamper-resistant local audit | Append-only triggers on `events`, `research_events`, `research_draft_events` reject UPDATE/DELETE; audit records actor, role, target, operation, result, time; backup/restore preserves history. | Implemented; file-level tamper by someone with filesystem control remains possible without external export. |
| External immutable audit export | Hash-chain each audit row; daily signed digest/export to owner-controlled WORM/object-lock or append-only external store outside the Studio host; external anchor of daily chain head; retention defined by owner; independent reviewer can verify without server access. | **Not implemented** — prerequisite for any single-owner enablement or real account administration. |
| Independent audit review | Periodic (at least monthly, and after every privileged account change) review by a person independent of routine account operation (for a small org: an external security reviewer/accountant with read-only access to exported logs). Findings logged and resolved. | **Not implemented** — requires owner-designated reviewer and external export. |
| Recovery and break-glass | Owner-controlled Google/Firebase account recovery; offline sealed TOTP recovery secret and single-use recovery codes in a secure location; documented break-glass runbook (emergency deny all sessions, rotate service account key/web API key, restore verified backup, review audit); no hidden backdoor account. Recovery drill required in staging before real accounts. | Runbook proposal only; must be rehearsed in staging; no recovery secret exists yet. |
| Monitoring and notification | Optional out-of-band notice to an owner-chosen security contact (operation/time only, no student data) for role changes, deletions and emergency denies; rate-limited typed-confirmation failures lock temporarily and alert. | Proposed; no external service selected/provisioned. |

## 3. Evaluation and residual risk

- Single-owner operation is strictly weaker than dual control against a compromised or malicious owner credential: one compromise can complete an action without a second human. Layered reauthentication, nonces, cooling-off, independent audit review and immutable export reduce accidental and remote abuse but do not make this risk zero. Dual control also does not protect against collusion of two owners.
- For a one-owner volunteer project the realistic choices are: (a) keep account administration disabled (current state), or (b) adopt single-owner only for explicitly named low-blast-radius operations after layered controls, external immutable audit export, independent audit review and staging rehearsal exist.
- Existing dual-control code must not be removed or relaxed in this mission. Research approval/publication stays owner-only exact-version regardless; that is a content governance control already requiring MFA + recent auth + explicit confirmations, separate from account lifecycle dual control.

## 4. Recommendation and owner decisions

**Recommendation:** keep the current dual-control code and emulator-only account boundary. Do not enable real account administration or single-owner mode until:

1. protected staging is approved, provisioned and its ten hosted checks pass;
2. the single-owner model is independently reviewed (security review of this document and a separate code change);
3. the owner explicitly approves the exact operations, recovery/break-glass runbook, security contact, retention and external immutable audit sink;
4. a separate reviewed code change implements and tests WebAuthn/TOTP requirements, 120-second reauth, server nonce/typed confirmation, cooling-off, audit hash-chain/export and independent review process.

**Decisions needed from the owner:**

- Keep dual control, or approve the single-owner alternative for named operations?
- Which security contact receives out-of-band operation notices (optional)?
- Where will the append-only audit export live (object-lock/WORM provider or offline independent store), what retention and retrieval format are required, and who is the independent reviewer?
- Who holds the offline recovery secret, and how will recovery be rehearsed without exposing it?
- Is WebAuthn/passkey mandatory before any real collaborator account is enabled?

No real accounts, collaborator invitations, secrets or external audit sinks were created or enabled by Mission 04.
