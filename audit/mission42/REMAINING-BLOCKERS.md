# Remaining blockers

Candidate `3b34a6ab72afc7568a93eb554722b86d8ec77605`, 2026-12-26.

## Before staging

| Item | Owner | Needed |
| --- | --- | --- |
| C42-01 (P1): transcript tables discarded in automatic mode | Freebuff | Remove or redesign the 40% check |
| C42-06 (P2): invisible direction marks stop a correctly read GPA from being offered | Freebuff | Ignore U+200E and U+200F when reading lines, with a test |
| C42-03: no test for it | Freebuff | Table transcripts in EN, FA and PS, and inside a multi-page PDF |
| Independent review of the M42-01 to M42-06 fixes | A reviewer who did not write them | Written review of the exact new commit |
| Sign-in for staging: shared or separate Firebase project | Project owner | Written decision, see STAGING-CLEARANCE.md |
| Use of `staging.borsiyeh.com` | Project owner | This candidate or the phone-testing plan |
| C42-05: Amplify previews | Project owner | Check what is published and who can open it |
| Staging server settings | Project owner | Confirm the list in STAGING-CLEARANCE.md |
| Mission 43 approval | Project owner | Given on condition of independent OCR clearance. That condition is not met yet. |

## Before public beta

| Item | Owner | Basis |
| --- | --- | --- |
| C42-02: no clear message when a page inside a PDF is emptied | Freebuff | Reproduced |
| An uncertain value decides a rule, and the result does not say so | Freebuff | Reproduced |
| `/health` needs the secret in `ingress` mode | Freebuff, operator | Read in the code |
| One stray byte hides a JPEG's size from the early check (P3) | Freebuff | Reproduced |
| Weak Dari and Pashto digit reading | Freebuff, then human testers | Reproduced, no false claims |
| Enlarged page is only slightly larger on phones | Freebuff | Reported by the other audit |
| Repeated identical values are withheld as a conflict | Freebuff | Reported by the other audit |
| Translation count: 382 rows, plus 80 in a separate Mission 34 list | Freebuff | 382 reported by Freebuff, 80 by the other audit |
| **M42-07: Pashto home page jump** | Tester | **Pending physical-device verification** on Android and iPhone |
| Fluent Dari and Pashto review, 0 rows approved | Human reviewers | Open |
| Real screen reader checks in three languages | Human tester | Open |
| Live Google sign-in, verification and reset emails | Project owner | Open |
| Final privacy policy and terms | Project owner | Open |
| Backups, a server that does not sleep, alerts, load test | Project owner, operator | Open |
| Per-address limits, after a hosted measurement | Operator | Off on purpose |
| Accuracy on real documents, with consent | Project owner | Not measured |
| Research sources read again | Named person | The other audit reports that readings start to expire on 2027-01-07 |

## Two sets of M42 numbers

Two audits used the IDs M42-01 onward for different findings. In these four reports, M42-01 to M42-07 mean the findings in `DEFECT-CLOSURE-VALIDATION.md` and `FIXES.md`. The other audit is commit `61b2321`, `docs/mission42/DEFECT-REGISTER.md`. Freebuff should reconcile both lists. New findings here use C42.
