# Mission 05 — Exact decisions required from the project owner

No item below is assumed approved. Until decided, affected environments remain NO-GO.

## A. Candidate acceptance and release scope

1. **Accept Mission 05 candidate for local/emulator controlled review?** PR #204 is draft; no merge into `main` is authorized. Decide whether to keep PR #204 as draft, request changes, or later approve a separate merge.
2. **PR #203 inclusion:** Mission 04 conditional acceptance approved inclusion subject to independent OCR regression verification; Mission 05 verified the regression (see [MULTILINGUAL-OCR-VERIFICATION.md](MULTILINGUAL-OCR-VERIFICATION.md)). Confirm inclusion stays (reversible merges `e346971`/`fcf456a`).
3. **Public release / production:** explicitly prohibited; confirm remains NO-GO until all blockers and a separate release approval are completed.

## B. Hosted staging approval (required to move hosted staging from NO-GO)

4. Approve exact staging Firebase project `bursyar-studio-staging-m04` (or reviewed variant), separate from production; confirm availability.
5. Approve exact HTTPS origin/hostname `https://studio-staging.borsiyeh.com` (or owner-supplied exact owner-domain hostname) and name who controls DNS/Cloudflare Tunnel/Access.
6. Approve hosting option A (private host/VPS + Cloudflare Tunnel/Access, recommended), B (existing machine + Tailscale) or C, and monthly budget within the USD 10 planning ceiling; authorize (or decline) billing.
7. Approve named synthetic test identities for `allowedEmails` (`test-owner@example.invalid`, `test-lead@example.invalid`, `test-researcher@example.invalid` or replacements using `test-*@*.invalid|*.test`) and an `ownerApprovalRef`; authorize creating those identities plus TOTP enrollment and disabling public sign-up.
8. Approve staging storage `/var/lib/bursyar-studio-staging`, credential path `/run/secrets/bursyar-studio-staging.json`, backup path `/var/backups/bursyar-studio-staging/` and their owner/operator.
9. Authorize provisioning and execution of the ten hosted acceptance checks in [HOSTED-ACCEPTANCE-PLAN.md](HOSTED-ACCEPTANCE-PLAN.md); commit `approved: true` only after items 4–8 are confirmed. All ten are NOT RUN.

## C. Localization and accessibility

10. Assign fluent human Dari and Pashto reviewers for 451 pending rows (371 canonical + 80 supplementary, 0 approved) or formally accept unreviewed status as a documented risk for local-only review (not for production/public release). Policy rows (80: legal, public-beta, rate-limit and research-status copy) also need owner approval references.
11. Approve/assign physical-device and real screen-reader testing, or formally accept the risk; automated Chromium/axe results do not substitute.

## D. Administration and audit

12. **Keep dual control** (recommended) or approve a separately reviewed single-owner administration implementation for named operations. Confirm real collaborator accounts stay disabled for now.
13. Choose external immutable audit export destination/retention/independent reviewer and recovery-secret custody; these are required before single-owner/real account enablement.
14. Confirm whether WebAuthn/passkey is mandatory before any real collaborator account is enabled.

## E. Operational / inherited decisions

15. Decide trusted client-address topology and whether to enable per-address limits (`BURSYAR_CLIENT_ADDRESS_MODE`, D-13 currently `off`) after measurement; provide trusted CIDRs/ingress secret if required.
16. Name hosted backup destination/retention/encryption owner; hosted PostgreSQL rehearsal/restore drill and rollback owner.
17. Name monitoring/alert/incident owner; decide first-week expected load and hosted load-test authorization.
18. Resolve Mission 34/41 owner questions: data export/deletion when beta closes, account deletion semantics, review UID/synthetic account/temporary domain cleanup, monitored email quotas, and review of the three open scholarship coverage rows.
19. Decide legal/public-beta policy approval (`engine/legal-status.js` approved true/version) only through a separate approved change; public beta stays closed.

## F. Mission 43 coordination

20. Confirm whether Mission 43 has any branch/PR implicated by the OCR fallback change in `src/document-extraction.js`; coordinate/rebase before any merge. No Mission 43 branch/PR was present remotely at the start of Mission 05; original source PRs remain untouched.
