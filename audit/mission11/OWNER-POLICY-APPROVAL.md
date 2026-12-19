# Owner Policy Approval Worksheet — RULE-01 … RULE-13

Source: `docs/mission07/POLICY-DECISIONS.md` (as on #181 `4eaa277`).
**Nothing in this worksheet is an approval.** Recommendations are the auditor's. A rule is decided only when the owner fills in the Decision column with a name and date.

> **Correction.** The earlier `PRODUCT-POLICY-DECISIONS.md` (2026-12-18) gave RULE-02..13 titles that do **not** match the repository register. For example, it called RULE-10 "unsubmitted after deadline", which is correct, but it called RULE-05 "Afghan credential recognition", whereas in the register RULE-05 is thresholds and validity. This worksheet uses the register's own definitions and replaces that file.

## Worksheet

| Rule | Exact policy question | Current implementation (#181) | Recommended decision | Safe default until decided | Owner approval needed | Decision (name, date) |
|---|---|---|---|---|---|---|
| RULE-01 | Is missing pre-deadline evidence always `unknown`? | Implemented (confirmed baseline) | Keep | `unknown` | No (already confirmed) | — |
| RULE-02 | When a self-report conflicts with an official transcript, never auto-prefer either; warn when one value is below the threshold? | Production: no cross-fact conflict detection; a single declared value is used. V4 reference only. | Approve "never auto-prefer". Show both values with a non-binding warning. | `unknown` + both values | **Yes** | |
| RULE-03 | Does publication date never establish precedence between official sources? Is written secretariat confirmation the only override? | Production: conflicting rules → `unknown`. Reference has `precedenceConfirmation`. | Approve both. Require the confirmation to be a reviewed document, never applicant-reported. | `unknown` + all excerpts | **Yes** | |
| RULE-04 | Keep student plan tasks across reassessment? | Implemented in `src/plan-record.js`. Harness lag DEF-V4-04 is now aligned on #180/#181. | Mark implemented; confirm | n/a | Confirm only | |
| RULE-05 | Inclusive `>=` thresholds; calendar-month subtraction with leap-day clamp; boundary day with unspecified timezone → `unknown`? | Inclusive `>=` and month clamp implemented. **Unspecified timezone uses UTC, not `unknown`** (FIN-01). `testExpiry` is ignored (IND-04). | Approve 1 and 2. Approve 3 as written (unknown) and require the engine to follow it. Decide whether an expiry date the student entered may produce `not_met`. | boundary/no-timezone → `unknown`; self-declared expiry → `unknown` | **Yes** | |
| RULE-06 | Does a verified, non-waivable authentication barrier mean `not_met`, or `unknown` with a critical warning? | Production: not implemented → `unknown`. Reference flag defaults to `false`. | `unknown` with a critical blocker and the route to alternatives (Afghan applicants often cannot get an apostille). Never suggest excluded substitutes. | `unknown` | **Yes** | |
| RULE-07 | Adopt ISCED-F 2013; allow parent→child subsumption only for reviewed mappings? | Not in production | Approve ISCED-F 2013 with a versioned, human-reviewed alias table. Free text stays `unknown`. | `unknown` | **Yes** | |
| RULE-08 | Does a declared inability to sit a mandatory non-substitutable exam mean `not_met`? | Not in production; flag `false` | Keep `unknown` with a blocker. Declarations change; test centres open. | `unknown` | **Yes** | |
| **RULE-09** | (1) Fee waivers only as `derivedBenefits`. (2) Does a nationality track need documented nationality? (3) Interval merging with no double counting; part-time without an FTE clause → `unknown`. (4) Never infer nationality from education country. | **`work_experience` already in the production engine** (see below). Nationality track and derivedBenefits not in production. | Approve (1), (3) and (4). For (2), documented nationality (passport or tazkira) is required; a self-declaration is shown as "unverified track". Add the sub-decisions below before work_experience is ever wired to a rule. | `unknown` | **Yes** | |
| RULE-10 | Is the clock authority an explicit server `evaluationNow`? Does an explicit `not_submitted` + passed deadline + no late submissions → `not_met`? | Clock: implemented for work_experience and validity. `not_submitted`: not in production; **the reference flag defaults to `true`** (register says so too). | Approve the clock authority. For an unsubmitted, passed deadline, show "deadline passed for this round" as a window state, not ineligibility; keep the other criteria assessable for the next cycle. | `unknown`; set the flag default to `false` | **Yes** | |
| RULE-11 | Split window eligibility (`met`, `submissionComplete:false`) from submission receipt (`unknown` until recorded)? | Not in production (catalog deadlines bound to a programme; receipts never match → `unknown`) | Approve the split. Bind receipts to programme **and** round ID. | `unknown` | **Yes** | |
| RULE-12 | Keep 3-value status plus orthogonal `conditionality` / `followUpConditions`; `expectedCompletion > mustAwardBefore` → `not_met`; `interrupted` → `unknown`? | Partly: exemption obligations attached in the catalog; in-progress/interrupted → `unknown`. | Approve. A conditional met must always carry its follow-ups. A completion date already in the past while still in progress → `unknown`. | `unknown` | **Yes** | |
| RULE-13 | Keep direct, preparatory and funding statuses separate; country descriptions are not institutional recognition; funding met only with `fundingCoversPreparatory===true` and verified recognition? | Not in production | Approve as written | `unknown` | **Yes** | |

## RULE-09: the already-implemented standalone `work_experience` rule

**State.** `engine/eligibility.js` (#180, carried into #181) evaluates `work_experience` with:
- an explicit clock;
- interval merging;
- `full_time` only (part-time → `unknown`);
- optional post-graduation and verified-employer-letter requirements;
- refusal of a self-claimed `employerLetterVerified`;
- `not_met` only when the history is flagged complete.

It is **unreachable** today: no compiler grammar, no catalog rule, and `workExperience` is not a writable profile field.

**It still embeds policy choices nobody has approved:**

| Sub-decision | Engine today | Recommended | User-facing consequence |
|---|---|---|---|
| 9a. May a self-declared work history produce `met (not verified)`? | Yes, unless the rule requires a verified letter | Yes, labelled "not verified", with an action to upload the employer letter | A student sees a provisional pass, not a guarantee |
| 9b. May a work history produce `not_met`? Who may assert it is complete? | Yes, when `historyComplete`/`complete`/`completeness` is set, whatever the provenance (FIN-04) | Only for issuer- or document-verified histories, plus an explicit student confirmation in the UI; never from a flag alone | Prevents "you are ineligible" from a mistyped or partial self-report |
| 9c. Calendars | ISO dates assumed Gregorian; Solar Hijri passes (FIN-02, FIN-03) | Dates must carry a calendar; deterministic SH→Gregorian conversion; years before 1900 → `unknown` | Afghan letters dated 1401–1403 are neither miscounted nor double-counted |
| 9d. Month counting | Each interval floored separately (FIN-05) | Count calendar days across merged intervals, then convert with one documented rule (for example 30.4375 days a month); state the rule in the source excerpt | Back-to-back short contracts are not counted as zero |
| 9e. Part-time proration | Always `unknown` | Keep `unknown` unless the source states an FTE clause | No guessing on part-time work |

**Counterexamples** (executable): FIN-02, FIN-03, FIN-04, FIN-05 in `final-regressions.audit.mjs`.
**Safe default:** keep `work_experience` unreachable until 9a–9d are decided and FIN-02..05 pass.

## Risks to Afghan applicants, by rule (for the owner's judgement)
- **RULE-05 / 09 / 13:** date and credential handling written for Western records (Gregorian calendar, Western degree levels) produces silent errors on Afghan documents. The conservative defaults protect students only if the engine actually follows them.
- **RULE-06 / 08 / 10:** turning a *situation* (no apostille, no test centre, a missed round) into *ineligibility* stops people applying elsewhere or next cycle.
- **RULE-02 / 03:** auto-resolving conflicts hides the evidence a student needs to fix the record.

## Signature
Owner: ____________________  Date: __________  Rules decided: ____________________
