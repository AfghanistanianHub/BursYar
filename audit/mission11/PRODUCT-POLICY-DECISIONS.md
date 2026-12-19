# Mission 11: Product Policy Decision Register (RULE-01..RULE-13)

> **Superseded on 2026-12-19** by `FINAL-INDEPENDENT-AUDIT.md`, `OWNER-POLICY-APPROVAL.md` and `RELEASE-BLOCKERS.md`. Kept for the record. The rule titles in `PRODUCT-POLICY-DECISIONS.md` do not match the repository register.

**Every recommendation below is the auditor's. None is owner approval.** A rule counts as approved only when the owner records the decision, with a name and date, in `docs/mission07/POLICY-DECISIONS.md` (or its successor).

Source of rule definitions: `docs/mission07/POLICY-DECISIONS.md` and `docs/ELIGIBILITY-INTELLIGENCE-V4.md`.
Implementation status was checked against the RC production engine (`c60dee3`) and the V4 reference package (`d0172b4`). The previous agents' claims were not used as evidence.

"Conservative default" means the behaviour to ship while the rule is unapproved.

| Rule | Topic | Production (RC) | V4 reference (#179) | Owner approval required |
|---|---|---|---|---|
| RULE-01 | Official sources are immutable; no inference beyond the verbatim line | Implemented (verbatim + complete-line compiler gate) | Implemented | Recorded as confirmed |
| RULE-02 | Self-declared facts can never produce not_met | Implemented for production rules | Mostly; broken by IND-17 | **Yes** |
| RULE-03 | Self-declared facts may produce "met (not verified)" | Implemented and labelled "not verified" | Implemented | **Yes** |
| RULE-04 | Deadline / submission independence | Implemented; bound path can never match (AUD-L1) | Implemented; unbound path accepts a receipt for another scholarship (IND-16) | **Yes** (harness lag DEF-V4-04 remains) |
| RULE-05 | Recognition of Afghan credentials | **Not implemented**; degree compared at face value (AUD-D1) | Partial; recognition silently assumed (IND-11) | **Yes** |
| RULE-06 | Test validity and expiry | **Ignored** for IELTS/TOEFL (AUD-D2) | Implemented with anchors; unknown anchor fails open (IND-20) | **Yes** |
| RULE-07 | Document unavailability / authentication barriers | Not implemented (fails closed) | **Enabled** positive/negative outcomes without approval | **Yes** |
| RULE-08 | Nationality / track eligibility from self-declared nationality | Not implemented | Flag `allowUserDeclaredNationalityForTrack:false` (correct default) | **Yes** |
| RULE-09 | Declared unavailability as not_met | Not implemented | Flag `allowDeclaredUnavailabilityNotMet:false` (correct default) | **Yes** |
| RULE-10 | Unsubmitted application after an expired deadline → not_met | Not implemented (expired programmes are hidden) | Flag `allowUnsubmittedExpiredDeadlineNotMet:**true**`, enabled **without approval** | **Yes** |
| RULE-11 | Conditional admission / in-progress degree | Partial (`in_progress`/`interrupted` → unknown) | **Enabled** conditional met without approval; stale cutoff accepted (IND-10) | **Yes** |
| RULE-12 | Preparatory / alternative pathway vs funding | Not implemented | **Enabled** funded met without approval (IND-11, IND-12) | **Yes** |
| RULE-13 | Work experience, calendars and clock | Not implemented | **Enabled**; Solar Hijri misread (IND-13); no-clock gives met (INT-09-CLOCK) | **Yes** |

---

## RULE-01 — Official-source immutability
- **Risk to Afghan applicants:** low while enforced. If it lapsed, a model could invent or soften a threshold.
- **Recommended policy:** keep as is. Extend provenance to establish that the page is the funder's own (domain allowlist plus reviewer signature).
- **Conservative default:** any non-verbatim or partial-line excerpt → `requires_review`.
- **Required evidence:** URL, verbatim complete line, review date, reviewer.
- **Counterexample:** IND-19 (a model slices the permissive half out of a two-sentence line). It passes today.
- **Owner approval:** already recorded.

## RULE-02 — Self-declared facts never produce not_met
- **Risk:** **high.** A wrongly entered field would tell an eligible student they are ineligible, and they would not apply.
- **Recommended policy:** keep it absolute. Make it structural: no evaluator should be able to read `verificationStatus:'verified'` on a `user_declared` origin.
- **Conservative default:** any not_met derived from `origin:user_declared` → unknown.
- **Required evidence:** issuer-verified document or reviewed source to support any not_met.
- **Counterexample:** IND-17. A `user_declared` + `verified` apostille-unavailable fact gives not_met in V4. Fixture V4-REG-014 encodes the same impossible provenance.
- **Owner approval:** required (formal confirmation).

## RULE-03 — Self-declared facts may produce "met (not verified)"
- **Risk:** medium. A student may over-trust "met" and skip the document work.
- **Recommended policy:** allow it only with the "not verified" label in every language, plus a next action ("upload / verify X"). It must never allow a degree claim above what the credential type supports (AUD-D1).
- **Conservative default:** met is shown as "listed requirements met (not verified)". A saved plan downgrades it to unknown (already in place).
- **Required evidence:** declared value plus the document line chosen in guided mapping.
- **Counterexample:** IND-01 (an Afghan MD declared as "doctorate" satisfies a master's minimum).
- **Owner approval:** required.

## RULE-04 — Deadline and submission independence
- **Risk:** high. A wrong "submitted in time" or "missed" changes whether a student acts.
- **Recommended policy:** a receipt counts only when it is bound to the same programme **and** round ID. Facts must carry `programmeId` so the bound path can work.
- **Conservative default:** unbound or mismatched receipt → unknown. The application window is shown separately from submission state.
- **Required evidence:** submission receipt with programme and round identifiers, plus timestamp and timezone.
- **Counterexample:** IND-16 (V4 accepts a receipt for a different scholarship); IND-09 (production analogue).
- **Owner approval:** required.

## RULE-05 — Recognition of Afghan credentials
- **Risk:** **very high, and specific to Afghans.** Grade 12 (baccalaureate), Class 13/14 diplomas, the six-year MD, and degrees issued before and after 2021 map differently in each destination system. A face-value comparison produces false met (AUD-D1) and, in the other direction, could produce false not_met.
- **Recommended policy:** the declared degree must be consistent with `credentialType`. A credential-to-level mapping must be source-backed for each destination (for example the funder's own statement or the national ENIC-NARIC). When no recognition statement exists, the result is unknown with the next action "check recognition".
- **Conservative default:** if `credentialType` is absent, non-standard (Class 14, MD, Grade 12) or contradicts the declared degree → unknown.
- **Required evidence:** credential type, issuing institution, transcript line, destination recognition statement.
- **Counterexamples:** IND-01, IND-02, IND-03, IND-11.
- **Owner approval:** required, plus subject-matter input from someone who knows the Afghan education system.

## RULE-06 — Test validity and expiry
- **Risk:** high. Students may pay for applications using an expired score.
- **Recommended policy:** compare validity with the funder's anchor (application date, submission date or programme start). Use a stored `testExpiry` when present; otherwise test date + 2 years only when the source says so.
- **Conservative default:** expiry missing → met (not verified) with an action to check validity. Expiry passed against the anchor → unknown, never not_met unless the source and the issuer evidence both confirm it. Unknown anchor kind → unknown.
- **Required evidence:** test report form date and the funder's validity anchor.
- **Counterexamples:** IND-04 (production ignores expiry), IND-20 (V4 unknown anchor kind), AUD-D5 (ETH post-submission expiry).
- **Owner approval:** required.

## RULE-07 — Document unavailability and authentication barriers
- **Risk:** **very high for Afghans.** Since 2021 many cannot get apostille or MoFA attestation, original transcripts or passports. Treating that barrier as ineligibility punishes circumstance.
- **Recommended policy:** a barrier is **never** not_met by itself. It produces unknown with an alternative-route action (funder waiver, credential-evaluation service, UNHCR / refugee pathways).
- **Conservative default:** unknown, with the barrier shown as a blocker and not as a verdict.
- **Required evidence:** funder statement that the requirement is non-waivable **and** issuer-verified evidence that the document cannot be obtained. Both are needed before any not_met.
- **Counterexample:** IND-17; IND-05 (missing passport never not_met; passes).
- **Owner approval:** required. The V4 package already enables outcomes here.

## RULE-08 — Nationality / track from self-declared nationality
- **Risk:** high (dual nationals, refugees with Pakistani/Iranian PoR cards, stateless persons).
- **Recommended policy:** self-declared nationality may route a student to a track (met, not verified) but may never exclude them.
- **Conservative default:** flag off (current V4 default is correct).
- **Required evidence:** passport or national ID (tazkira), refugee status document.
- **Counterexample:** a student declaring Pakistani nationality on a PoR card, against an "Afghan nationals" track, must not get not_met.
- **Owner approval:** required.

## RULE-09 — Declared unavailability as not_met
- **Risk:** high (same as RULE-02).
- **Recommended policy:** never.
- **Conservative default:** flag off (current V4 default is correct).
- **Required evidence:** n/a. This should stay prohibited.
- **Counterexample:** a student ticks "I don't have an IELTS yet" → must be unknown with an action, not not_met.
- **Owner approval:** required (to confirm the prohibition).

## RULE-10 — Unsubmitted after an expired deadline → not_met
- **Risk:** medium. Rounds reopen, deadlines are extended, rolling intakes exist, and timezones differ (INT-09-TZ).
- **Recommended policy:** show "deadline passed for this round" as a **window state**, not an eligibility not_met. Point the student to the next round where one is known.
- **Conservative default:** **flag off.** The V4 reference ships it **on** (`allowUnsubmittedExpiredDeadlineNotMet:true`), contrary to Mission 09's own claim that owner-dependent transitions are off by default. The POLICY-GUARD case fails on #179.
- **Required evidence:** reviewed source showing a final, non-extended deadline in the funder's timezone, plus the round identifier.
- **Counterexample:** deadline 2026-12-15 23:59 Asia/Kabul; evaluation at 2026-12-15 20:00 UTC (00:30 local next day vs UTC-sliced same day). The two disagree.
- **Owner approval:** required.

## RULE-11 — Conditional admission / in-progress degree
- **Risk:** high. Final-year students are a core user group. A false "conditionally met" after the completion cutoff wastes an application.
- **Recommended policy:** conditional met only when the source explicitly allows in-progress degrees **and** expected completion is on or before the funder's cutoff **and** the date is not already in the past while the degree is still in progress. Always attach follow-up obligations.
- **Conservative default:** unknown (current production behaviour for `in_progress` and `interrupted`).
- **Required evidence:** enrolment letter with expected completion date, and the source clause permitting conditional applicants.
- **Counterexamples:** IND-10, IND-18.
- **Owner approval:** required. The V4 package already enables this.

## RULE-12 — Preparatory / alternative pathway vs funding
- **Risk:** high. Telling a student "funded" when only a pathway exists, or when recognition is unstated.
- **Recommended policy:** keep "pathway eligible" and "funding eligible" as two separate verdicts. Funding met requires an explicit funding clause and a recognition basis.
- **Conservative default:** pathway → unknown with the pathway shown as an option; funding → unknown.
- **Required evidence:** source clause on funding scope, and recognition statement.
- **Counterexamples:** IND-11, IND-12.
- **Owner approval:** required. The V4 package already enables this.

## RULE-13 — Work experience, calendars, clock
- **Risk:** medium-high. Afghan employment letters often use Solar Hijri dates (1400–1403). If they are read as Gregorian, the years 1400–1403 look like medieval dates, or "2098" style errors from bad conversions produce met.
- **Recommended policy:** dates must carry an explicit calendar. Solar Hijri → Gregorian conversion must be deterministic and tested. The evaluator must require an explicit `evaluationNow` (no implicit clock), and future end dates → unknown.
- **Conservative default:** unknown for unspecified calendar, a missing clock, or future dates.
- **Required evidence:** employment letter with dated span and its calendar.
- **Counterexamples:** IND-13; INT-09-CLOCK (2098–2099 dates give met without a clock).
- **Owner approval:** required. The V4 package already enables this.

---

## Decisions the owner needs to make (checklist)

1. Confirm RULE-02 and RULE-09 as absolute prohibitions.
2. Decide RULE-10. Until decided, flip the V4 default to `false`.
3. Decide RULE-07, RULE-11, RULE-12 and RULE-13 before any V4 behaviour is ported. Until then, their positive outcomes in fixtures must be marked "pending approval" rather than "expected".
4. Commission a recognition mapping for Afghan credentials (RULE-05) with a named subject-matter reviewer.
5. Approve the RULE-06 validity anchor semantics.
