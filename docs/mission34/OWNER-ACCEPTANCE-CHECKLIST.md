# Owner acceptance checklist

Boxes are for the owner. None was ticked by an automated process.

## Accept the protected candidate

- [ ] I read [PUBLIC-BETA-RELEASE-BLOCKERS.md](PUBLIC-BETA-RELEASE-BLOCKERS.md).
- [ ] CI is green on the final commit named in the pull request.
- [ ] I opened the protected preview through Vercel sign-in, in all three languages and on a phone.
- [ ] The approved design looks the same. New: Privacy and Terms pages, footer and registration links, limit messages, "closed" labels.
- [ ] `/health` on the preview shows no `public_beta`.
- [ ] An independent reviewer checked the candidate.

## Before public launch

- [ ] Final Privacy Policy and Terms approved in English, Dari and Pashto. Name and date: ____
- [ ] Backup and always-on plans chosen; one restore test done. Date: ____
- [ ] Backup retention decided: ____ days
- [ ] Alerts go to: ____
- [ ] Translations approved by named fluent reviewers. Dari: ____ Pashto: ____
- [ ] Screen-reader test done by: ____
- [ ] Real Google sign-in, verification email and password reset tested
- [ ] Proxy count measured and hosted load test done
- [ ] Person who reads scholarship sources every two weeks: ____
- [ ] Decided: how students export or delete data if the beta closes
- [ ] Mission 28 test accounts and temporary settings removed
- [ ] I know how to return to the closed pilot ([ROLLBACK-RUNBOOK.md](ROLLBACK-RUNBOOK.md), section 1)

## Launch approval

- [ ] I approve public beta for commit ____ and policy version ____. Name, date: ____

Without this last box, the enrollment settings must not be set.
