# Security and privacy audit

Tested on the combined tree `807e05f`. "Ran" means it was executed here. "Read" means code review only.

## Accounts

| Area | Result | Basis |
| --- | --- | --- |
| Reading, reviewing or deleting another student's document | 404 | Ran, real HTTP server and SQLite |
| Another student's list and download | Contain nothing of the first student | Ran |
| Email not verified | 403 for documents, download, profile and deletion | Ran |
| Anonymous, wrong project, invalid or missing token | 401 | Ran |
| Owner of a record | Always taken from the verified token | Read |
| Disabled account or revoked session | Refused | Read; emulator suites pass |
| Registration, verification email, password reset | Pass in English, Dari and Pashto | Ran, Firebase **emulator** |
| Google sign-in and linking | Pass with **simulated** outcomes; linking needs the password | Ran |
| Public beta | Closed: the legal text is unapproved, and the server refuses to open without it | Read; suite passes |

Not proven: real Google sign-in and real email delivery (M26-B02, M28-D01).

## Student data

| Area | Result | Basis |
| --- | --- | --- |
| Deletion | Text gone from the database file, and still gone after a restart | Ran, SQLite |
| Kept after deletion | Hashed owner, plan deletion times and quota counters; described in the privacy inventory | Read |
| Sign-in account | **Not deleted.** The screen says so; the policy question is open with the owner | Read |
| Download | Holds profile, documents and plans; personal details, consent, saved scholarships and verification requests are added when present | Ran for the first three, read for the rest |
| Download gap | Earlier profile versions are stored but missing (M42-06) | Ran |
| Original PDF or photo | Not uploaded; only the text the student reviews is sent | Suite passes |
| Family access | Cannot reach plans, consent or personal details | Read |

Deletion in the hosted database and in backups was not tested.

## Evidence provenance

- Values start as pending and are always `not_verified`.
- A full rewrite is stored as the student's own text.
- A single changed number is stored as document evidence (M42-04).
- An edited scanned PDF loses its check marks (M42-01).

Neither gap makes a value look verified by an issuer. Both should be fixed before real student documents are used.

## Network limits (#197)

`proxy-adversarial.mjs` found no unexpected failure. These limits remain:

| ID | Risk | Needed |
| --- | --- | --- |
| D-13 | No per-address limit while the mode is off | Measure the hosted chain, then choose a mode |
| D-14 | The server does not refuse callers that skip the proxy | Restrict at the network or require the secret |
| D-17 | In `ingress` mode a missing header lets a caller choose the address | Do not use `ingress` until fixed or proven safe on the host |
| D-18 | One IPv6 network can use many addresses | Count per /64 |

**Keep `BURSYAR_CLIENT_ADDRESS_MODE` off.** Per-account limits still apply.

The staging gate on `aca014f` refuses callers without its secret, which would cover D-14 for that setup only. Its 7 tests passed here.

## Other checks

- `npm audit --omit=dev`: 0 vulnerabilities.
- `main` has no branch protection or rulesets, so GitHub does not enforce green CI before a merge.
