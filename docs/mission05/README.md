# Mission 05 — Independent final validation and protected staging readiness

Status date: 2026-12-26 (UTC). Starting point: draft PR #204 (`work/mission04-integration-candidate` at `dc97828`, base `main` `c0b52e9`). The integrated PR #203 snapshot is `4e03bf3` (merged at `fcf456a`).

This package is the evidence-based final validation for Mission 05. It is deliberately split by what was **executed and observed** versus what remains **NOT RUN** or requires an owner decision. No production deployment, merge to `main`, hosted staging provisioning, DNS/Cloudflare/Firebase production change, real account creation, dual-control relaxation or public release was performed or authorized.

## Deliverables by required task

| Task | Deliverable |
| --- | --- |
| 1. Verify candidate incl. post-audit changes | [CANDIDATE-VERIFICATION.md](CANDIDATE-VERIFICATION.md) |
| 2. Update PR #204 description | [PR-DESCRIPTION.md](PR-DESCRIPTION.md) (authoritative snapshot; PR body updated at hand-off) |
| 3. Independent multilingual OCR, especially English via Dari/Pashto UI | [MULTILINGUAL-OCR-VERIFICATION.md](MULTILINGUAL-OCR-VERIFICATION.md) |
| 4. Human localization review workflow for all 371 pending rows | [LOCALIZATION-REVIEW-WORKFLOW.md](LOCALIZATION-REVIEW-WORKFLOW.md) and `docs/mission05/localization/` |
| 5. PostgreSQL migration/backup/restore/rollback rehearsal | [POSTGRES-REHEARSAL.md](POSTGRES-REHEARSAL.md) |
| 6. Research Studio architecture/maintainability review and material fixes | [ARCHITECTURE-REVIEW.md](ARCHITECTURE-REVIEW.md) |
| 7. Protected staging config, controls, test identities, cost, hosted acceptance plan | [STAGING-READINESS.md](STAGING-READINESS.md) · [HOSTED-ACCEPTANCE-PLAN.md](HOSTED-ACCEPTANCE-PLAN.md) |
| 8. Single-owner administration review | [SINGLE-OWNER-ADMIN-REVIEW.md](SINGLE-OWNER-ADMIN-REVIEW.md) |
| 9. Physical-device and screen-reader test plans | [DEVICE-AND-SCREEN-READER-TEST-PLAN.md](DEVICE-AND-SCREEN-READER-TEST-PLAN.md) |
| 10. Complete verification matrix | [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md) |
| Decisions / blockers | [GO-NO-GO.md](GO-NO-GO.md) · [RELEASE-BLOCKERS.md](RELEASE-BLOCKERS.md) · [OWNER-DECISIONS.md](OWNER-DECISIONS.md) |

## Candidate commits in Mission 05

- `2f030c5` — bounded English OCR fallback for English documents processed under Dari/Pashto interfaces, unit tests and independent browser verification script.
- `118b9ed` — human localization review workflow, validator/tests and deterministic review packets (371 canonical + 80 supplementary = 451 pending rows; 0 approved).
- `cde2d76` — stronger Research Studio persistence/architecture boundary test, architecture/staging/worksheet documentation corrections, unused view binding removed.
- `8c3b3a8` — require owner approval reference for `research-status.js` policy copy (all 80 supplementary policy rows); regenerated packets/tests.
- Final docs commit on the same branch (this package); see PR #204 current head for the exact SHA.

## Non-negotiable restrictions (reaffirmed)

- Do not merge into `main`; do not deploy to production; public release is prohibited.
- Do not provision or activate hosted staging without explicit owner approval.
- Do not change DNS, Cloudflare or production Firebase settings.
- Do not enable real student or researcher accounts.
- Do not remove dual-control security requirements.
- Do not use real student documents or personal information.
- Do not modify the original source PRs (#197, #198, #199, #201, #203 remain untouched).
- Only actually executed checks are reported as passed. Hosted staging, live Firebase/Google/email/TOTP, physical devices and real screen readers remain NOT RUN/NO-GO.

## Mission 43 coordination

No Mission 43 branch or pull request existed on the remote when checked at the start of Mission 05; only historical references (`docs/OCR-PIPELINE.md`, `verification/document-ocr-integration.mjs`, tests) were found. Mission 05 therefore avoided editing Mission 43-owned OCR document assets, pipeline docs, parser/benchmark files and self-hosting integration scripts. The only OCR source change is the minimal fallback in `src/document-extraction.js`; related new files are named `mission05-*`. Remote refs and open PRs must be re-checked before pushing; if Mission 43 has since created a branch touching `src/document-extraction.js`, coordinate/rebase before merge.
