# Mission 06 — Updated owner acceptance checklist

Use this checklist with the Mission 06 evidence package. Mark each line with evidence reference, date and name. **Hosted staging is NOT provisioned and NO-GO; production/public release is prohibited.** Checked lines must be supported by [FINAL-CANDIDATE-VALIDATION.md](FINAL-CANDIDATE-VALIDATION.md) or the referenced local logs; unexecuted hosted items must stay unchecked.

## 0. Scope and authorization

- [ ] Confirm PR #204 remains a **draft** and was not merged into `main`; `main` remains `c0b52e9`.
- [ ] Confirm no production deployment, public release, original source PR modification (#197/#198/#199/#201/#203 untouched), real student/researcher account, real student document or dual-control relaxation occurred.
- [ ] Confirm no hosted staging resource, DNS/Cloudflare production change, hosting change or paid resource was created in Mission 06; only read-only public DNS checks were made.
- [ ] Confirm the owner authorization for `bursyar-studio-staging-m04`, origin `https://studio-staging.borsiyeh.com`, USD 10/month ceiling, invitation-only access and synthetic-only data is recorded accurately and provisioning stopped because credentials are needed.
- [ ] Review the live PR #203 / Mission 42 divergence (M06-B14): draft PR #203 head `3b34a6ab72afc7568a93eb554722b86d8ec77605` is 18 commits ahead of the snapshot integrated in PR #204 (`4e03bf3`), adds `src/ocr-language.js` and overlapping `src/document-extraction.js` changes, and raises its registry to 382 pending/0 approved. Decide before merge/staging whether PR #204 stays the verified snapshot or a Mission 42-integrated descendant is authorized and revalidated; no source PR was modified.
- [ ] Review [INFRASTRUCTURE-PLAN.md](INFRASTRUCTURE-PLAN.md), [CREDENTIALS-AND-APPROVALS-REQUEST.md](CREDENTIALS-AND-APPROVALS-REQUEST.md) and [WEBAUTHN-PREPARATION.md](WEBAUTHN-PREPARATION.md).

## 1. Phase 1 — final candidate validation reviewed

- [ ] `npm test` passes after Mission 06 code commit: **1,458 tests, 1,453 pass, 0 fail, 5 pre-existing skipped**; research freshness 13 shipped rows, 0 overdue.
- [ ] `npm run test:evaluation` passes **60/60** (offline/synthetic; no live Meta or semantic-accuracy claim).
- [ ] `npm run build` and `npm run studio:build` pass.
- [ ] `npm audit` and `npm audit --omit=dev` both exit 0 with **0 vulnerabilities** (852 dependencies).
- [ ] `npm run localization:audit` passes (371 rows, 0 placeholder drift, 0 Latin-digit Pashto).
- [ ] Localization workflow tests **5/5**, `export --check` passes with **451 pending / 0 approved** on the PR #204 snapshot; independent proposal-language check confirmed Dari/Pashto routing for canonical and supplement rows. (Live PR #203's 382-row registry is separate and unreviewed; M06-B14.)
- [ ] OCR unit **27/27**, Mission 38 **18/18**, multilingual OCR browser script **30 checks**, `test:ocr`, Mission 41 browser all pass; Pashto probabilistic misread documented.
- [ ] Admin Studio browser (30 language/view × 6 widths, axe, mobile draft/review) and Research Studio browser (30 view/language × 6 widths, 61 axe runs) pass locally; Auth browser **102 checks/24 axe scans/39 screenshots** and public-beta **88 checks/30 axe scans** pass locally.
- [ ] Emulator: Studio auth lifecycle, Firestore **252 checks**, Storage **10 checks**, generic emulator **58 checks** pass locally (`liveFirebaseVerified:false`).
- [ ] Local capacity probe passes (200-student burst p95 1,041 ms; per-account limit 240×200 + 60×429); local SQLite/PostgreSQL rehearsal `REHEARSAL PASSED` (dump 77 ms/restore 75 ms).
- [ ] Starting-head CI (`994d6d2`) reviewed: 16 GitHub Actions runs + Vercel Preview Comments success; Amplify preview in progress; final-head CI and clean-tree `release:check` confirmed after push (see live PR body).
- [ ] Mission 43 coordination rechecked: no Mission 43 branch/PR found at start or hand-off recheck; only PR #204 branch edited; PR #203 live head divergence recorded in M06-B14; recheck before any future merge.
- [ ] Accept documented residual limits: no hosted/live verification, no physical device/real screen reader, probabilistic Pashto OCR, no external immutable audit export, no single-owner approval.

## 2. Phase 2 — staging authorization and credentials

- [ ] Approve the planned architecture: loopback Node server `127.0.0.1:4190` + persistent SQLite + Cloudflare Tunnel/Access (Option A) or tailnet (Option B; requires reviewed origin/validator change).
- [ ] Supply or arrange provider authority: Firebase/Google Cloud project creation for `bursyar-studio-staging-m04`, staging service credentials, restricted staging web API key.
- [ ] Supply host/VPS access or operate provisioning on the chosen host with persistent encrypted disk and backup path.
- [ ] Supply Cloudflare authority (only `studio-staging` record/Tunnel/Access; do not touch apex/production) or the tailnet alternative.
- [ ] Confirm Firebase Identity Platform plan/billing and set USD 10 budget alert; stop and request approval if recurring cost exceeds USD 10/month.
- [ ] Confirm exact `allowedEmails` and `ownerApprovalRef`; decide how verified email is satisfied for synthetic `.invalid` identities.
- [ ] Decide Google sign-in hosted check: approve dedicated test Google accounts and a reviewed allowlist change, or record live Google sign-in as NOT RUN for this scope.
- [ ] Confirm backup destination/retention and operator; authorize hosted backup/restore/rollback drill.
- [ ] Confirm approval to execute the hosted checks only after project, host, tunnel and credentials exist; do not set `approved:true` before then.

## 3. Phase 3 — hosted checks and security (all NOT RUN until provisioned)

- [ ] Hosted check 1: `studio:staging:check` exit 0 with approved env; production/demo IDs rejected.
- [ ] Hosted check 2: invited verified email + TOTP works; uninvited/unverified/no second factor/non-research role denied; public sign-up disabled in Console.
- [ ] Hosted check 3: researcher cannot call Admin Studio kinds/legacy scholarship/accounts; lead cannot approve/publish/archive/reverify.
- [ ] Hosted check 4: live Firestore/Storage direct client rules deny writes/private reads; published-only reads; Storage deny-all.
- [ ] Hosted check 5: non-allowlisted network/identity denied at Access/Tailscale; loopback port not externally reachable; no anonymous route.
- [ ] Hosted check 6: live HSTS/strict CSP/X-Frame-Options DENY/nosniff/no-store headers.
- [ ] Hosted check 7: logout, 30-minute expiry, 5-minute recent-auth rejection, in-flight revocation.
- [ ] Hosted check 8: hosted backup/restore drill; audit/draft versions survive; active DB preserved.
- [ ] Hosted check 9: supply chain/localization checks pass on exact deployed staging SHA; CI on that SHA green.
- [ ] Hosted check 10: data hygiene — synthetic data only, no secrets/production data in logs/storage.
- [ ] Hosted check 11: Google sign-in and verified email result recorded (or explicitly NOT RUN); no claim is made with `.invalid` test identities.
- [ ] Hosted check 12: audit-log export/integrity procedure exercised; external immutable export remains required before real accounts.
- [ ] Hosted check 13: rate limiting, trusted client-address topology and D-13 measurement completed; `BURSYAR_CLIENT_ADDRESS_MODE` kept `off` unless separately verified/approved.
- [ ] Hosted check 14: hosted load/capacity verification completed with owner authorization.
- [ ] Hosted check 15: hosted RTL/LTR, axe/accessibility, private synthetic document flows, TOTP enrollment and live email delivery recorded.
- [ ] Dual control remains enabled; real accounts remain disabled; WebAuthn guard remains fail-closed for real privileged staging identities.
- [ ] Decide WebAuthn IdP/verifier design, budget, recovery custody and whether WebAuthn is mandatory before any real collaborator account.

## 4. Phase 4 — localization and accessibility

- [ ] Fluent Dari/Pashto human review completed for **451 pending rows** (371 canonical + 80 supplement) or risk formally accepted for local scope only; **0 approved today**.
- [ ] 80 policy rows (S-001…S-022, S-023…S-027, S-028…S-070, S-071…S-080) have policy-owner approval references when approved; public beta/legal policy remain closed.
- [ ] Physical-device and real screen-reader testing assigned/completed, or risk formally accepted for local scope; **NOT RUN** today.
- [ ] Hosted Studio RTL/LTR and axe verification completed after provisioning.
- [ ] Review [LOCALIZATION-AND-ACCESSIBILITY.md](LOCALIZATION-AND-ACCESSIBILITY.md).

## 5. Sign-off

| Item | Decision (Accept / Reject / Defer) | Evidence / conditions | Name | Date |
| --- | --- | --- | --- | --- |
| Local integration candidate (draft PR) | | Final-head CI + clean-tree `release:check` green; verified PR #204 snapshot only | | |
| PR #203 live head / Mission 42 coordination (M06-B14) | | Decide keep snapshot vs integrate + revalidate before merge/staging | | |
| Mission 06 WebAuthn guard scope | | Fail-closed; no real accounts | | |
| Staging project/origin/budget authorization recorded | | Credentials still needed | | |
| Hosted staging provisioning | | NO-GO until credentials/identity decisions | | |
| Hosted staging acceptance (all checks) | | NOT RUN | | |
| Localization workflow and 80 policy rows | | 451 pending / 0 approved | | |
| Device/screen-reader evidence | | NOT RUN | | |
| Production / public release | | **NO-GO — prohibited** | | |

**Mission 06 recommendation:** keep PR #204 as a draft; local integration candidate and emulator evidence remain GO for controlled review, subject to final-head CI and `release:check`. Keep hosted staging **NO-GO** until the credentials, host, identity decisions and all hosted checks are completed. Keep production/public release **NO-GO**.
