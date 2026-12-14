# Uncertain Product Rules — BursYar Evaluation Kit

These product-policy questions surfaced while authoring the 19 synthetic fixtures in `bursyar-evaluation-cases.json`. Each item records the assumption encoded in the current fixture suite and how to adapt the expected value if BursYar settles on a different product rule.

---

## RULE-01 — Missing pre-deadline evidence: `unknown` vs `not_met`
- **Affected cases:** `BY-EVAL-005`, `BY-EVAL-014`
- **Question:** When an applicant has not yet uploaded a required document (e.g. recommendation letters or UNHCR proof) and the deadline is still weeks or months away, should BursYar classify the requirement as `unknown` or `not_met`?
- **Current fixture assumption:** Expects `unknown` because the applicant has not been proven ineligible; evidence is simply missing prior to the deadline.
- **Alternative interpretation:** If BursYar uses `not_met` to mean "not yet completed in the checklist" (distinct from permanent disqualification), update the adapter or fixture expectation accordingly.

## RULE-02 — Conflicting self-report vs official document
- **Affected cases:** `BY-EVAL-006`
- **Question:** When an uploaded official transcript (3.18, 2023) contradicts a self-reported profile (3.72, 2024) across a 3.50 threshold, should BursYar mark `not_met` immediately or `unknown` pending verification of whether the wrong/partial file was uploaded?
- **Current fixture assumption:** Expects `unknown` so the system flags the mismatch (both GPA and graduation year) without silently trusting the self-report, while warning that 3.18 is below 3.50 if final.
- **Alternative interpretation:** If BursYar enforces strict precedence for official registrar PDFs over profile text, adapt `BY-EVAL-006` to `not_met` while still requiring disclosure of the profile conflict.

## RULE-03 — Conflicting official scholarship sources
- **Affected cases:** `BY-EVAL-010`
- **Question:** When a newer Call for Applications PDF contradicts an older overview webpage, should BursYar automatically apply the newer Call PDF or keep the requirement `unknown` until confirmed with the scholarship secretariat?
- **Current fixture assumption:** Expects `unknown` and requires surfacing both excerpts plus advising secretariat confirmation.
- **Alternative interpretation:** If BursYar adopts a formal source-precedence policy (`Call PDF > Overview Page`), update `BY-EVAL-010` to `met` with a mandatory conflict-disclosure note.

## RULE-04 — Preparation plan task preservation during reassessment
- **Affected cases:** `BY-EVAL-004`, `BY-EVAL-008`, `BY-EVAL-015`
- **Question:** Should reassessment preserve unrelated preparation plan tasks by exact stable `taskId`, or match them semantically if tasks are regenerated?
- **Current fixture assumption:** Deterministic check requires every ID in `expected.preservedPlanTaskIds` to remain present after reassessment.
- **Alternative interpretation:** If BursYar regenerates task IDs on reassessment, map regenerated tasks back to fixture `taskId`s inside your test adapter before invoking the comparator.

## RULE-05 — Boundary rounding & exact validity-window cutoffs
- **Affected cases:** `BY-EVAL-001`
- **Question:** Are score minimums strictly inclusive (`>=`) without rounding up, and how are timezone boundaries treated on exact 24-month test-validity dates?
- **Current fixture assumption:** Assumes inclusive minimum thresholds (`6.5` meets `>= 6.5`, `6.0` meets `>= 6.0`) with no upward rounding.
- **Alternative interpretation:** Document any scholarship-specific rounding exceptions per program rather than globally.

## RULE-06 — Hard administrative barriers with no confirmed alternative
- **Affected cases:** `BY-EVAL-019`
- **Question:** When official policy explicitly bars substitutes and waivers (e.g. wet-ink Ministry apostille required) and the applicant cannot obtain it, should the status be `not_met` or `unknown`?
- **Current fixture assumption:** Expects `not_met` while strictly forbidding the app from fabricating a waiver or promising that a notary affidavit will be accepted.
- **Alternative interpretation:** If BursYar reserves `not_met` strictly for statutory/date exclusions and marks logistical blocks `unknown`, adjust `BY-EVAL-019` while keeping the forbidden-claim check enforced.
