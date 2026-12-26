# Mission 04 — Migration and rollback plan

Status: **plan only. No production migration, deployment, DNS or configuration change is authorized or performed by Mission 04.** Owner written approval is required before any step on hosted staging or production.

## 1. Candidate release boundary

Integrated candidate branch: `work/mission04-integration-candidate` (base `main c0b52e9`; verified code head `6c5c133...` plus documentation commits). Production remains unchanged. Existing open PRs remain open drafts. Hosted staging is not provisioned.

Release content if separately approved:

- Mission 34 public-beta readiness baseline (`4bfdd76`), PR #197 trusted-proxy hardening, PR #198/#200/#202 OCR/document intelligence, discovered PR #203 Mission 41 closure, PR #199 Admin Studio, PR #201 Research Studio (Mission 02/03), plus Mission 04 dependency/architecture/staging changes.

## 2. Preconditions before any migration

1. Owner approves the final PR merge and exact release SHA; reviews [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md) and [GO-NO-GO.md](GO-NO-GO.md).
2. Final PR CI is green on the exact commit (GitHub Actions `verify`, `browser`, `emulator`, `scan-webkit`, integration jobs; `npm run release:check` clean tree, build stamp, `/health` parity, rehearsal smoke).
3. Hosted staging (if approved) passes its ten checks; live auth/email/MFA, backup, headers and private data boundary are verified there before production promotion.
4. Fresh verified backups: Studio SQLite via `admin/ops.mjs backup` (verify/restore drill), existing production data export per `docs/mission34/STORAGE-BACKUP-RESTORE.md` and `docs/mission34/ROLLBACK-RUNBOOK.md`; backup stored outside repo with restricted access.
5. Owner confirms environment/secrets: no new secrets in repo; production Firebase project unchanged unless explicitly approved; `BURSYAR_ENROLLMENT_MODE` remains `closed_pilot` unless the separate public-beta approval is signed; `BURSYAR_CLIENT_ADDRESS_MODE` stays `off` until hosted topology is measured and approved (D-13).
6. Confirm no stale preview/review UID allowlists, temporary authorized domains or synthetic accounts reach production; clean up per Mission 28/34/41 blockers.

## 3. Migration steps (only after approval)

### Phase A — Studio (Admin + Research) on production editorial host (if approved)

1. Capture pre-upgrade SQLite backup and checksum; verify restore into a disposable copy.
2. Stop Studio process or place behind maintenance gate (no new writes).
3. Deploy the approved release SHA with existing SQLite volume; open store once to run additive schema initialization (`research_*` tables, audit triggers, existing `revisions`/`live` structure preserved). Compatibility tests cover pre-Research backups and reject partial research schemas.
4. Confirm startup fail-closed gate: `STUDIO_MODE=production` is not enabled by this mission — hosted Studio production exposure requires a separate reviewed configuration/owner decision; local/demo mode remains loopback-only. Do not reuse staging manifest/origin in production.
5. Run smoke checks: owner/lead/researcher role boundaries, MFA/recent-auth, research draft/approval/publication with a synthetic record, audit event created, no legacy `scholarship` mutation path.
6. Confirm backup of upgraded DB and recorded audit chain.

### Phase B — Public frontend + API (if separately approved)

1. Deploy backend release SHA first if API contract additions require it; verify `/health` build SHA and closed-pilot capability shape; no enrollment policy change.
2. Deploy frontend build stamped with the same approved SHA; verify Vercel security headers/CSP (same-origin connect-src + Firebase token hosts only), build stamp, public catalogue read-only rules, document privacy flows with synthetic accounts.
3. Keep existing production DNS/TLS unless the owner separately approves `api.borsiyeh.com`/apex changes; no DNS change is part of this plan’s default path.
4. Run post-deploy smoke tests, synthetic student journey, and private-document consent/delete checks; verify no off-origin writes.

### Phase C — Hosted staging (separate, before production if approved)

1. Provision separate non-production Firebase project `bursyar-studio-staging-m04`, VPS/Cloudflare Tunnel+Access, private SQLite path, `/run/secrets` key per [STAGING-ARCHITECTURE.md](STAGING-ARCHITECTURE.md) — only after owner approval.
2. Set manifest `approved: true` with `ownerApprovalRef` and test-only `allowedEmails` in a reviewed commit; run `npm run studio:staging:check`, synthetic seed, then the ten hosted checks.
3. Hosted staging has no production credentials/data and no production traffic; keep DNS/Cloudflare changes scoped to `studio-staging.borsiyeh.com`.

## 4. Rollback plan

Rollback is layered and preserves data; never restore over a live database without explicit owner approval.

| Failure | Immediate action | Data handling | Verification |
| --- | --- | --- | --- |
| Studio error after upgrade | Stop new Studio process; redeploy previous approved image/SHA pointed at a **copy** of pre-upgrade SQLite or restore via `admin/ops.mjs restore` to a new path; do not delete upgraded SQLite or audit records | Pre-upgrade backup verified; preserve upgraded DB (with any new audit rows) in private storage for investigation; erasure ledger rule enforced by restore tool | Owner/lead login role checks, research drafts/audit present, backup compatibility test pattern |
| Public frontend regression | Vercel rollback to previous deployment or promote previous SHA; verify CSP/headers and build stamp | No data migration in frontend | Smoke `/`, assets, `/health`, catalogue read, auth sign-in |
| Public API regression | Render rollback to previous deployment SHA (read `/health` build commit); keep frontend rewrite consistent | SQLite/Supabase data remains; no destructive migration | `/health` parity, synthetic journey, rate limits/enrollment unchanged |
| Enrollment/public-beta misconfiguration | Emergency return to closed pilot: remove `BURSYAR_ENROLLMENT_MODE`/set closed (per `docs/mission34/ROLLBACK-RUNBOOK.md`); redeploy | Synthetic/beta records remain; closed-pilot users excluded, pilot claim users keep working | `/api/me` enrollment closed; no beta access; data retained |
| Staging compromise/misconfiguration | Disable Cloudflare Access/Tunnel route; stop staging process; revoke staging service key; remove staging test users/claims | Preserve staging SQLite/backups for audit; delete staging Firebase project only after owner approval and evidence retention; never touch production Firebase/DNS/Cloudflare/Render/Vercel | `studio:staging:check` fails closed; no staging route reachable |
| Dependency/toolchain regression | Revert the specific dependency commit (`1718879`) only if a compatible audit-clean alternative is approved; never reintroduce critical/high advisories or use `npm audit fix --force` | Lockfile restored with code commit | `npm ci`, `npm audit`, full test suite |
| PR #203 inclusion disputed | Revert merges `fcf456a` and `e346971` (or drop from integration branch before merge) | No data impact; reverts D-14..D-21 closure and single-photo review fix, and must be replaced before production | Mission 37/38–41 suites re-evaluated |

### Rollback constraints

- No destructive SQL/schema downgrade; research tables are additive and old readers were rehearsed to read/write the same SQLite file (`rollback_to_pr194` in storage rehearsal).
- Append-only audit triggers mean audit rows cannot be edited/deleted; rollback must not drop audit tables. Restore tool demands erasure ledger and refuses overwrite.
- Deployment rollback must use previously verified SHAs; do not roll back to unreviewed branches or `main` without owner approval. Production rollback actions remain owner/operator-only.
- DNS/Cloudflare/Render/Vercel rollback actions are runbook steps for a future approved deployment, not performed in Mission 04.

## 5. Post-migration checks and evidence

- Record deployed frontend/backend/Studio SHAs, `/health` build commit parity, CSP/header capture, SQLite backup checksum and restore time.
- Run synthetic owner/lead/researcher authorization, owner-only publication/version-hash invalidation, student document privacy, OCR cancel/recovery, backup/restore and audit-trigger checks.
- Update `RELEASE.md` only after owner promotion approval; Mission 04 does not modify deployment records or production configuration.
