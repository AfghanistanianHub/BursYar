# Remediation roadmap

Each stage needs separate authorisation from the product owner. Effort is developer time and excludes review and translation.

| Stage | Work | Depends on | Effort | Main risk |
|---|---|---|---|---|
| 1. Critical usability and accessibility | Land #209, #207 and #208. Then BY-01 and BY-03 | Owner's approval of the merge order and field colour | Under 1 day after the merges | #207 is large: retest sign-in, documents and all three languages |
| 2. Design-system corrections | BY-11 heading order, BY-05 label size, BY-14 remaining 11px text | Stage 1 | Half a day | BY-11 needs an already approved string or a translation review |
| 3. Responsive and right-to-left | BY-07, BY-08, BY-09, BY-10, BY-12. Confirm BY-04 and BY-06 arrived with #207 | Stage 1 | 1 day | BY-08 and BY-09 touch JavaScript |
| 4. Polish | BY-13 remainder and BY-15, then BY-16 (layers, z-index, shadows, colour tokens) | Stages 1 to 3 | Half a day, plus 3 to 5 days for BY-16 | BY-16 can cause unintended visual changes: compare screenshots |
| 5. Final regression | Rerun the full matrix, the repository's own tests, real phones, a screen reader, and a native-speaker review | All | 1 to 2 days plus reviewers | Reviewer availability |

**Shortest safe path to beta: stage 1, then stage 5.** Stages 2 to 4 are P2 and can follow.

## Regression gate

Release only when:

- no page overflows horizontally at the 12 audited widths in any language;
- every visible field border measures at least 3:1;
- no empty warning is visible on `/find`;
- every focused field has an outline in forced colours;
- axe reports no WCAG A or AA violation;
- the repository's own test suites pass. They were **not** run in this audit.
