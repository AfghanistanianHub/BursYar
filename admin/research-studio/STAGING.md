# Protected Staging Environment and Rollback Plan

**Status: NOT DEPLOYED. Awaiting owner authorization.**
Research Studio is not connected to any live Firebase project, public host, domain or production service. `admin/runtime.js` keeps `stagingProject = null`, so the server fails closed for every project except the local disposable `demo-bursyar` edition.

This document defines the staging configuration to apply only after the Project Owner approves the exact project, host and access path. **This PR supplies only the plan and placeholder environment template, not an executable staging configuration:** the reviewed code changes for `stagingProject`, the exact API `origin`, and CSP/origin allowlists are intentionally left to the owner-approved staging change. No production data, production Firebase settings, DNS or public hosting are changed by this plan.

## 1. Isolation rules

- Use a **dedicated non-production Firebase project** (for example a project the owner names `bursyar-studio-staging-<id>`). Never reuse the production project.
- Do not connect Research Studio to production student data, student documents, student assessments, production Firestore or production Storage.
- Use only synthetic scholarship records and named test identities. Do not create real collaborator accounts without owner approval.
- Do not enable public registration in Firebase Authentication. Accounts are created by an approved owner procedure only.
- Do not enable Firebase Storage for Research Studio. The private SQLite media store is used; `storage.rules` denies all client access as defense in depth.
- Use a separate `STUDIO_HOME` directory on a private host with `0700` permissions. The process sets `umask 077`.
- Keep the API server on loopback (`127.0.0.1:4190`). Expose it only through an owner-approved TLS reverse proxy or private network (VPN / WireGuard / IP allowlist / identity-aware proxy). Do not bind it to a public interface.
- Do not deploy the public reader edition, Vercel previews, Amplify previews or any public URL for this workspace.
- Do not enable any AI provider. Research Studio has no AI network calls; the status endpoint must stay `provider_not_configured`.

## 2. Required configuration (fail-closed)

### Runtime constants that require owner approval and a code change

| Setting | Current value | Required before staging can start |
| --- | --- | --- |
| `stagingProject` in `admin/runtime.js` | `null` | Set to the owner-approved staging Firebase project ID |
| API `origin` in `admin/server.js` | `http://127.0.0.1:4190` | Set to the exact approved HTTPS staging origin; host and Origin checks depend on it |
| CSP `frame-ancestors` and edition origin | local loopback only | Update only for the approved staging origin, never wildcard |
| Real account lifecycle | `admin/accounts.js` only runs against `demo-bursyar` + Auth emulator `127.0.0.1:9099` | Real collaborator onboarding stays manual/owner-approved or needs a separately reviewed runbook |

These values are intentionally fixed. Do not enable staging by environment variable alone.

### Server environment variables

| Variable | Value | Secret? | Notes |
| --- | --- | --- | --- |
| `FIREBASE_PROJECT_ID` | Owner-approved staging project ID | No | Must equal `stagingProject` |
| `STUDIO_MODE` | `staging` | No | Required by `checkRuntime` |
| `STUDIO_HOME` | Private persistent directory, e.g. `/var/lib/bursyar-studio-staging` | No | SQLite database lives under `.bursyar-studio/<project>/editorial.sqlite` |
| `GOOGLE_APPLICATION_CREDENTIALS` or platform ADC | Path to a least-privilege staging service account key JSON outside the repo | **Yes** | Never commit. Use workload identity/managed ADC when possible |
| `NODE_ENV` | Leave unset or `staging` | No | `production` is rejected by `checkRuntime` |
| `FIREBASE_AUTH_EMULATOR_HOST` | **Unset** | No | Setting it is rejected and would bypass real token checks |
| `VERCEL`, `RENDER` | **Unset** | No | Server rejects these hosts |

Staging service account permissions: Firebase Authentication Admin (`firebaseauth.users.get`, `firebaseauth.users.update`, `firebaseauth.users.delete`, `firebaseauth.customclaims.update`) is only needed if an owner-approved account runbook runs. For read/review only, the server still verifies ID tokens and checks revocation; use Application Default Credentials with the smallest role set Firebase requires. Keep the key in the host secret store, not in `.env` files in the repository.

### Build-time environment variables for the admin web bundle

The admin bundle uses Vite build-time values in `admin/web/app.js`:

| Variable | Value | Secret? | Notes |
| --- | --- | --- | --- |
| `VITE_FIREBASE_PROJECT_ID` | Same staging project ID | No | Must not be a production project |
| `VITE_FIREBASE_API_KEY` | Staging Firebase web API key | No (public identifier) | Restrict the key to the staging auth domain and approved origins in Firebase Console |

Build with `npm run studio:build` (after the owner-approved origin change). Serve the built static assets only from the access-controlled staging origin. Do not use `admin/public-server.mjs` (local demo only; it rejects non-demo projects).

### Access-control requirements

- TLS 1.2+ only. HSTS enabled at the proxy.
- Deny public ingress. Allow only named owner/researcher IPs or the private VPN/identity-aware proxy group.
- Require the owner-approved sign-in flow; no anonymous access to `/api/studio`.
- Limit request bodies at the proxy to 1 MB or less. The app independently caps bodies at 750 KB.
- Keep logs free of tokens, passwords, TOTP codes and student data. Request logs at the proxy should omit bodies and query strings.
- Firewall blocks outbound access except Firebase/Google identity endpoints and the OS update channel.

### Firebase project settings

- Authentication: Email/Password provider only, public sign-up **disabled** (this is a Firebase Console project setting; the local emulator cannot prove it). Require verified email. Require an MFA second factor for `super` and `lead` accounts: the server rejects tokens without `firebase.sign_in_second_factor` for those roles. **TOTP is the required staging enrollment policy and browser login currently supports TOTP**; the server accepts any configured second factor, so a phone-only privileged account would fail Studio browser login. Do not use phone-only MFA for Studio accounts.
- Firestore: deploy `firestore.rules`. The rules allow only public reads of `scholarships` rows with `status == 'published'`; all writes and all other collections are denied. The server uses SQLite, not client Firestore, for Research Studio.
- Storage: deploy `storage.rules` (deny all client reads and writes). Do not use Firebase Storage buckets for student documents or research evidence.
- Do not enable production SMS/phone billing unless the owner approves a separate phone-MFA policy. TOTP is the recommended second factor.
- Do not add any custom claim beyond `studioRole` (`super`, `lead`, `researcher`, or another approved Admin Studio role). Never give `researcher` any Admin Studio role or legacy scholarship access.

### Environment template

Copy [staging.env.example](staging.env.example) to the host secret/config store and fill placeholders there. Never commit the filled file. It contains no real secrets.

## 3. Synthetic data

- Seed a small synthetic catalog (for example the fixture titles `chevening-2027` and `radboud-2027`) and synthetic drafts/versions.
- Use only fictitious applicants and test email addresses owned by the project (for example `test-*@example.invalid` style identities in the staging Firebase project).
- Do not import production backups, student records, real applicant documents, OCR output or live scholarship submissions.
- Before staging starts, verify `demo-bursyar` only in local tests and confirm the staging SQLite file is new and empty except for synthetic seed data.

## 4. Verification required after staging starts

1. `checkRuntime` accepts only the approved staging project and rejects `demo-bursyar` if policy requires; confirm production project IDs are rejected.
2. Sign-in with a staging test owner works only after TOTP enrollment/challenge. A token without the second factor returns 403. Confirm public sign-up is disabled in the staging Firebase project console.
3. A staging researcher session cannot call Admin Studio kinds, legacy scholarship actions or any account endpoint (expect 403/404).
4. Direct Firestore reads/writes and Storage reads/writes with staging test accounts fail per rules. Confirm published-only rule and no write access.
5. Network test from a non-allowlisted address fails at the proxy.
6. Logout, 30-minute session age and 5-minute write freshness are checked in the staging UI.
7. Backup and restore drill:
   - Stop the staging server.
   - `STUDIO_HOME=/var/lib/bursyar-studio-staging node admin/ops.mjs backup /secure/backup/staging-<date>.sqlite`
   - Restore to a new file with `node admin/ops.mjs restore /secure/backup/staging-<date>.sqlite`; the target is created with `0600` and an exclusive create; the running database is never overwritten.
   - Start the server against the restored copy and verify audit history and draft versions.
8. Open the staging page only from the allowlisted network. Confirm no public URL is reachable.
9. Record commands, exit codes, test identities (not secrets), date, commit SHA and any blocker in `TEST-RESULTS.md`.

## 5. Estimated operating costs (USD, non-binding)

These are planning estimates, not quotes. Actual prices depend on the owner's cloud account, region and traffic.

| Item | Staging estimate / month | Notes |
| --- | --- | --- |
| Dedicated Firebase project (Auth + Firestore rules) | $0–$5 | Small synthetic user set fits free tiers; TOTP MFA does not need SMS. Firestore client reads are minimal; server uses SQLite |
| Firebase Storage | $0 | Not used; rules deny all. Keep bucket absent or empty |
| Private compute / container for API + static admin bundle | $5–$20 | Small VM or private container; loopback behind TLS proxy |
| Access control (VPN / identity-aware proxy / IP allowlist) | $0–$15 | Depends on existing infrastructure; WireGuard on the VM can be $0 extra |
| TLS certificate / domain | $0 | Use existing owner-managed DNS only after approval; staging can use a private hostname |
| Backups (private object storage or encrypted disk) | $0–$5 | Small SQLite files |
| AI provider | $0 | Not configured; endpoint returns `provider_not_configured` |
| **Estimated staging total** | **$5–$45 / month** | Excludes owner time and any existing cloud commitments |

Production and real collaborator operation are **not costed or approved** here. Production would need separate sizing, monitoring, incident response, backup retention and Firebase/Google Cloud budget approval.

## 6. Rollback and shutdown

1. **Stop ingress:** remove/disable the proxy route or firewall rule; keep the API bound to loopback.
2. **Stop the server process.** Do not delete the SQLite file or audit records.
3. **Revoke access:** in the staging Firebase project, disable test accounts, revoke refresh tokens, remove `studioRole` claims. Use only owner-approved operator accounts.
4. **Preserve evidence:** copy the staging SQLite file and backup to private encrypted storage before any cleanup.
5. **Rotate secrets:** delete the staging service account key, issue a new one only if staging restarts, rotate the staging web API key if exposed, review proxy logs.
6. **Restore (if needed):** use the verified backup procedure in section 4. Never restore over an active database.
7. **Cleanup:** delete the staging Firebase project only after owner approval and evidence retention. Never touch the production project, DNS or hosting during rollback.

## 7. Owner approval gate

Staging stays **NO-GO** until the owner provides written approval for:

1. The exact staging Firebase project ID and proof it is separate from production.
2. The exact staging origin and access path (VPN/proxy/allowlist owner).
3. The change to `stagingProject` and the API `origin` allowlist in code.
4. The budget ceiling and cost owner.
5. Named test identities and who may access staging.
6. A separate runbook for real account provisioning if real collaborators will ever use it.
7. Confirmation that public hosting, production auth settings, DNS and production data remain untouched.

Until then, all verification is limited to **local fixture tests and local Firebase emulators**.
