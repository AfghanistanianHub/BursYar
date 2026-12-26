# Single-owner account administration — design evaluation

Status: **design only. Not implemented. Real account administration remains disabled.**

BursYar has one project owner and a small volunteer research team. Adding a second owner only to satisfy a two-person rule would create a second high-value account and expand the attack surface. This document evaluates a secure single-owner alternative. Existing dual-control code stays in place until this alternative is independently reviewed and explicitly approved by the owner.

## 1. Current controls that stay in place

- `admin/accounts.js` exposes account commands (suspend, restore, role change, delete) only in the disposable local Auth emulator (`demo-bursyar` and `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`). Every other runtime returns HTTP 503.
- Every account mutation requires two distinct active verified owners: one creates a `request` and a different owner `execute`s it. The actor cannot be the target. The target snapshot is checked before execution and refresh tokens are revoked. Emergency denial (`admin/ops.mjs deny <uid>`) remains a local operator control.
- Privileged Studio sessions (`super`, `verification lead`) require MFA globally. Writes require authentication within the last 300 seconds. Sessions end after 30 minutes.
- Research approval, publication, archive and reverification are owner-only and bound to the exact version hash. The same dual-control requirement must not be relaxed for the Admin Studio before a separate decision.

No code changes to `admin/accounts.js` are part of Mission 03. Real collaborator onboarding stays **NO-GO**.

## 2. Proposed secure single-owner model (disabled until approval)

The alternative replaces "a second owner approves" with layered controls that make a single-owner action deliberate, fresh, verifiable and reversible.

| Requirement | Proposed control | Current or Mission 03 state |
| --- | --- | --- |
| Mandatory MFA | Every `super` and `lead` session must carry `firebase.sign_in_second_factor`. Staging enrollment policy is TOTP; phone-only factors are rejected by browser login. | Enforced globally at the HTTP gate (Mission 02). Staging also requires MFA for every session (Mission 03). |
| Recent reauthentication | Sensitive account operations require a fresh sign-in within 120 seconds (stricter than the 300-second write window) and a fresh TOTP assertion. No long-lived "remember this device". | General 300-second check exists. 120-second sensitive-operation check is proposed, not enabled for accounts. |
| Explicit confirmation | Server requires the exact target UID, operation, role (if applicable), a short reason, and a single-use server nonce valid for 5 minutes. The UI asks the owner to re-enter the target UID; the server rejects a missing or mismatched confirmation. | Version/state and role checks exist. Nonce + confirmation phrase is proposed. |
| Invitation-only access | Public sign-up stays disabled in the staging Firebase project. A named invitation record (email, role, owner approval reference, expiry) is required. Only invited, verified test identities can enter staging; real accounts are created only by an owner-run, reviewed Auth Admin runbook. | Staging allowlist and test-email pattern are enforced in Mission 03; console sign-up setting is a provisioning gate. Real account creation stays disabled. |
| Verified email | Every Studio request requires `email_verified === true`; the token email must match the invitation allowlist. | Enforced in `admin/http.js` (Mission 02) and staging token gate (Mission 03). |
| Immediate suspension and token revocation | Account disable, `revokeRefreshTokens`, blocked-UID table checked on every request, 30-minute session age, 5-minute write freshness. Emergency deny can be applied offline. | Implemented and covered by the Auth emulator test; blocked UID check is in the HTTP gate. |
| Tamper-resistant audit records | Append-only SQLite triggers reject UPDATE and DELETE on `events`, `research_events` and `research_draft_events`. Every account action records actor, role, target, operation, result and time. Proposed follow-up: hash-chain each audit row and export signed copies to owner-controlled immutable storage. | Append-only triggers added in Mission 03 and tested. File-level tampering is still possible for someone with filesystem control; external immutable export is a staging/production prerequisite. |
| Account recovery and emergency access | Recovery uses the owner's Google account recovery and Firebase Console access; MFA factors are re-enrolled by the owner. Keep an offline sealed TOTP recovery secret in a secure location. If compromise is suspected: emergency deny all sessions, rotate the service account key and web API key, restore from verified backup, review audit. No hidden backdoor account. | Runbook proposal only. Must be rehearsed in staging before real accounts. |

## 3. Additional safeguards proposed for sensitive operations

- **Cooling-off period:** role grant/change takes effect immediately for revocation, but a new `super` or destructive delete waits 24 hours with a visible pending state and a cancel button. This does not restore dual control; it gives the owner time to notice an error or compromise.
- **Least-privilege service account:** the server does not need Auth Admin rights for normal Research Studio use. If the owner runs account administration separately, use a short-lived, least-privilege credential on a private host; never put it in the web process.
- **Out-of-band notice:** optional notification to an owner-chosen security contact (no student data, just operation and time) for role changes, deletions and emergency denies.
- **Rate limit and lockout:** typed-confirmation attempts are rate-limited; repeated failures produce an audit event and a temporary lock.
- **No production data in staging:** only synthetic records and `test-*@*.invalid` / `test-*@*.test` identities.

## 4. Evaluation and residual risk

Single-owner administration is weaker than dual control against a compromised or malicious owner: one credential compromise can perform an action without a second human. The proposed controls reduce accidental and remote abuse but do not make that risk zero. Dual control also does not protect against collusion of two owners. For a one-owner volunteer project, the realistic choice is:

1. keep account administration disabled (current state), or
2. adopt the single-owner model only for a small, explicitly enumerated set of operations (for example, suspend/restore and role change) with fresh reauth, server nonce, cooling-off for grants/deletes, append-only audit and an external audit export.

**Recommendation:** keep the current dual-control code and emulator-only boundary. Do not enable real account administration until:

1. protected staging is provisioned and verified;
2. the single-owner design is independently reviewed (security review of this document and code change);
3. the owner explicitly approves the exact operations, recovery/break-glass runbook and external audit sink;
4. a separate reviewed code change implements and tests it.

## 5. Decisions needed from the owner

- Keep dual control, or approve the single-owner alternative for named operations?
- Which security contact receives out-of-band notices (optional)?
- Where will the append-only audit export live, and what retention period is required?
- Who holds the offline recovery secret, and how will it be tested without exposing it?
