# Owner decisions and staging checks, 27 December 2026

Recorded by the release-checklist Claude session from the owner's own messages in the BursYar project chat. Answers the staging conditions in `audit/mission42/FINAL-OCR-CLEARANCE-ff7f45a.md` (branch `claude/nice-johnson-hd0y8s`).

## C1. Firebase project for staging: keep the shared project

> **Replaced on 31 December 2026 (Mission 57).** The owner approved a separate non-production Firebase project for staging. See `docs/mission57/OWNER-CHECKLIST.md`. The text below is kept as the record of the earlier decision.

Asked on 27 December 2026 whether to create a separate free Firebase project for the staging site, the owner answered (Dari, translated): "No, there is no need. Try to work with the account that already exists."

Decision: staging keeps using the existing Firebase project `afghanistanian-scholarships`. What this means and how the risk is kept small:

- Staging sign-in stays limited to the review pilot allowlist on the review server, so only invited synthetic accounts can use it.
- Synthetic accounts must use invented names and addresses and are deleted before public beta (release checklist step "clean up test accounts and settings").
- Any account created on staging also exists in the production project; treat that as known and accepted by the owner.

## C2. Staging server settings, read on 27 December 2026

Review server `bursyar-release-review` (Render, Oregon), read with key names only, no values:

| Check | Result |
| --- | --- |
| Review storage | `BURSYAR_STORAGE_SCOPE` and a persistent `BURSYAR_DOCUMENT_DB` on the 1 GB disk at `/var/data` are set. The server refuses to start with review storage outside scope `review` or on ephemeral SQLite, and it is running, so both hold. |
| Synthetic accounts only | `BURSYAR_REVIEW_PILOT_UIDS_JSON` is set (allowlist). |
| Enrollment closed | `BURSYAR_ENROLLMENT_MODE` and `BURSYAR_PUBLIC_BETA_POLICY_VERSION` are not set, so public enrollment stays off by default. |
| Auto-deploy | Off. A new server version goes out only by a manual deploy. |
| Running code | Mission 34 head `4bfdd76`, deployed 24 December 2026; this is the rollback point named in the audit. |

## C3. Who can open the Amplify preview

Not checked: the Amplify Gen 3 app is not visible through the AWS account connected to this session (classic Amplify lists no apps in us-east-2). The PR comment on #206 also showed `BRANCH_LIMIT_EXCEEDED` for one preview build. This check stays with the owner.

## Still open before staging

- B2: the owner's word that merging PR #203 republishes `staging.borsiyeh.com`.
- C4: a separate server deployment from the same commit, server first, with rollback to `4bfdd76`.
