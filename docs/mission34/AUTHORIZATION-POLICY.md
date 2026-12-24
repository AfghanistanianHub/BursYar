# Authorization policy (M30-PUB-01)

The server decides. The browser only shows what the server answered.

| Setting on the server | Result | `reason` in `/health` |
| --- | --- | --- |
| `BURSYAR_ENROLLMENT_MODE` absent | Closed pilot | `default` |
| `closed_pilot` | Closed pilot | `configured` |
| Any other value, including empty, different case or extra spaces | Closed pilot | `invalid_mode` |
| `public_beta` on the review service or with review storage | Closed pilot | `review_environment` |
| `public_beta` without approved policy text in the build | Closed pilot | `policy_text_not_approved` |
| `public_beta` with a missing or different policy version | Closed pilot | `policy_version_not_confirmed` |
| `public_beta` with every condition met | Public beta | `configured` |

A wrong value closes enrollment; it does not stop the server. Render keeps the previous release running when a new one fails to start, so a typing mistake made while closing the beta would otherwise leave the beta open.

## Who gets in

| Account | Closed pilot, production | Closed pilot, review | Public beta |
| --- | --- | --- | --- |
| No token, invalid token, disabled account, revoked session | 401 | 401 | 401 |
| Valid email/password token, email not verified | 403 `email_not_verified` | 403 | 403 `email_not_verified` |
| Verified, without pilot access | 403 `account_not_enrolled` | 403 | Allowed, own records only |
| Verified, signed `bursyarDemo` claim | Allowed | Not used | Allowed (claim is not read) |
| Verified, on the review UID list | Not possible | Allowed | Not possible |
| Anonymous or phone sign-in | 401 | 401 | 401 |
| Any other provider, if someone enables one in Firebase | Needs the claim, as before | Needs the list, as before | Refused |

## Kept as it was

- Token checks: audience, issuer, expiry, revocation, disabled accounts.
- Record ownership: the owner is the SHA-256 of the UID from the verified token. No request field can name another owner.
- Family routes need a server-side grant and cannot reach personal details, plans, saved scholarships or AI consent.
- Every private route, export and deletion included, authenticates and authorizes on the server.
- `BURSYAR_REVIEW_PILOT_UIDS_JSON` works only on the review service. Anywhere else it still stops startup.
- No Firebase custom claim is granted, needed or changed for public beta.

External AI stays off in public beta: the server does not offer AI consent in this mode.

Tests: `tests/mission34-enrollment.test.js` and `npm run test:mission34-public-beta` (Firebase emulator, synthetic accounts).
