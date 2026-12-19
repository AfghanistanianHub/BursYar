# Mission 11: Independent V4 Eligibility Audit

> **Superseded on 2026-12-19** by `FINAL-INDEPENDENT-AUDIT.md`, `OWNER-POLICY-APPROVAL.md` and `RELEASE-BLOCKERS.md`. Kept for the record. The rule titles in `PRODUCT-POLICY-DECISIONS.md` do not match the repository register.

Audit date: 2026-12-18. Reviewer role: independent architecture, determinism, accessibility and policy review.
This package is a review artefact. It modifies no production engine file, merges nothing and deploys nothing.
All test data in it is synthetic. No real student document or personal record was opened.

## 0. What was audited (exact commits)

| Ref | Branch | Head | Role |
|---|---|---|---|
| main | `main` | `07a3c59` | Current default branch (pushed directly, no PR) |
| PR #160 | `work/rc-integration-2026-12-16` | `c60dee3` | Release candidate (RC) |
| PR #178 | `review/firebase-handoff-safe-2026-12-18` | `9b81c94` | Firebase hand-off on top of the RC |
| PR #177 | `review/mission07-v4-intake-2026-12-18` | `de9e10e` | V4 intake on top of the RC |
| PR #179 | `work/mission09-v4-reference-hardening` | `d0172b4` | Mission 09 hardening on top of #177 |

No Mission 10 V4 branch could be identified in the repository. Mission 10 is therefore **not audited**, and nothing here should be read as covering it.

The production deterministic engine is identical across #160, #177, #178 and #179 for `engine/eligibility.js`. The V4 package (`tests/helpers/v4-reference-evaluator.js`, 65 fixtures) is **test-only**. No production code path imports it.

## 1. Audit 1 — Evidence integrity

### 1.1 Paths that can produce a verdict

| Path | Produces | Reached by students today? |
|---|---|---|
| `engine/deterministic.js` `evaluate` over `engine/default-catalog.js` | met / not_met / unknown per programme | Yes (catalog view) |
| `engine/eligibility.js` `assessScholarship` over rules compiled by `engine/compiler.js` from `/api/analyze` | met / not_met / unknown / requires_review | Yes ("My eligibility", `src/eligibility-demo.js`) |
| `engine/language-qualification.js` (UBC / ETH / Oxford) | met / not_met / unknown | Yes, through `catalogueReadiness` on the RC |
| `tests/helpers/v4-reference-evaluator.js` | met / not_met / unknown with reasons | **No** — test harness only, intended as a porting reference |

### 1.2 The four categories, kept separate

**A. Confirmed engine defects (production code, reproducible)**

| ID | Defect | Evidence | Direction |
|---|---|---|---|
| AUD-D1 | `minimum_degree` compares the **declared degree** only. It never cross-checks `credentialType` except for `bachelor_incomplete`. A self-declared "doctorate" from an Afghan MD, a Class 14 diploma entered as "bachelor", and a Grade 12 certificate with "bachelor" declared all read **met**. | IND-01, IND-02, IND-03 fail on RC, #178 and #179 (`met/degree_comparison`) | **false met** |
| AUD-D2 | `ielts_academic` / `toefl_ibt` ignore the stored `testExpiry` (DEF-V4-03). The UI collects that date (`src/documents.js:147-149`), so the engine ignores a date it asked the student for. | IND-04 fails on all branches | **false met** |
| AUD-D3 | Contradiction detection looks only at the selected lines. When a stricter line on the same page that the AI did not select sets the same dimension (IELTS 7.0 vs 6.5), the selected rule still reads met. | IND-08 fails on all branches | **false met** |
| AUD-D4 | The UBC language window is hard-coded (`engine/language-qualification.js:163`, 2026-11-29..2026-12-13). Every evaluation after 2026-12-13 is `unknown/language_policy_review_required`. | Code read; today is 2026-12-18 | fails closed (degrades service, not safety) |
| AUD-D5 | ETH language: a certificate that has expired **after** a submission can still yield not_met, because validity is evaluated against `asOf=new Date()` rather than the submission date. | Code read (`evaluateEthLanguage`, implicit clock) | **false not_met** (narrow) |

**B. Latent defects (wrong logic, not reachable through a live rule today)**

| ID | Defect | Why latent |
|---|---|---|
| DEF-V4-01 | `usableProfileFact` accepts `verificationStatus` `unreviewed` / `missing` / `pending` and ignores readability. | Every persistence path writes `not_verified` (`profile-schema.js`, `profile-staging.js`). |
| DEF-V4-02 | `documented_exemption` returns met on a `user_declared` `languageExemption=true` (IND-06). | The field is writable through `PUT /api/profile`, but no catalog entry and no compiler grammar emits `documented_exemption`. |
| AUD-L1 | A `deadline` rule without `submissionProgrammeId` accepts **any** receipt (IND-09). A bound catalog rule never matches, because facts carry no `programmeId`. | Every catalog deadline is bound, so the bound path fails closed (unknown). The unbound path is reachable only by a future rule author. |

**C. Unsupported rule types (fail closed correctly)**

The compiler emits only `minimum_degree`, `ielts_academic`, `minimum_gpa`, `toefl_ibt` and the Oxford `boolean_exclusion`. Anything else (nationality, age, work experience, recognition, conditional offers, document authentication, preparatory pathways) becomes `requires_review` or stays outside the live engine. The 30 V4 rule types are **not** in production. This is correct conservative behaviour and should be presented to students as "not assessed", never as "met".

**D. Missing evidence (fails closed correctly)**

Missing passport (IND-05), missing degree, missing score and unreadable OCR all yield unknown in the production engine. IND-05, IND-07, IND-14 and IND-19 pass on every branch where they can run.

**E. Unresolved product-policy decisions**

RULE-02..RULE-13 (see `PRODUCT-POLICY-DECISIONS.md`). Several are already **enabled** in the V4 reference package without owner approval (§3.3).

### 1.3 False-met / false-not-met transitions found

| # | Transition | Where | Reachable by a student |
|---|---|---|---|
| 1 | Self-declared degree above the real credential → met | production `minimum_degree` | **Yes**, through the degree dropdown in "My eligibility" |
| 2 | Expired IELTS/TOEFL → met | production language rules | **Yes**, through compiled IELTS/TOEFL rules |
| 3 | Selected permissive line beats an unselected stricter line → met | production compiler/engine boundary | **Yes**, when the model picks the weaker line |
| 4 | Post-submission certificate expiry → not_met | `evaluateEthLanguage` | Narrow (only after a submission) |
| 5 | Award cutoff passed, still in progress → conditional met | V4 reference (IND-10) | No (test-only), but would ship in a port |
| 6 | Recognition unstated + self-declared Grade 12 → funded preparatory met | V4 reference (IND-11) | No |
| 7 | Funded preparatory met with no follow-up obligations | V4 reference (IND-12) | No |
| 8 | Solar Hijri dates in ISO form counted as Gregorian employment → met | V4 reference (IND-13) | No |
| 9 | Unbound deadline accepts a receipt for another scholarship → met | V4 reference (IND-16) | No |
| 10 | `user_declared` + `verified` provenance unlocks a not_met (apostille barrier) | V4 reference (IND-17); fixture V4-REG-014 uses the same impossible provenance | No |
| 11 | Conditional offer gate met entirely from self-declared facts | V4 reference (IND-18) | No |
| 12 | Unknown validity `anchorKind` treated as a fixed date → met | V4 reference (IND-20) | No |

Residual gates already listed by Mission 09 (INT-09-TZ UTC slicing; INT-09-CLOCK work experience without a clock reading met for 2098–2099 dates) were confirmed by reading the code and remain open.

## 2. Audit 3 — Independent evaluation

### 2.1 Existing evidence re-run (not taken on trust)

| Suite | Result on `d0172b4` (Node 22 locally; CI uses Node 24) |
|---|---|
| Full `node --test` | 1121 tests: 1115 pass, 5 skipped (optional Presidio / Crawl4AI / Docling), 1 failure caused by missing OCR assets that were not installed under `--ignore-scripts`; passes 6/6 after `scripts/prepare-ocr-assets.mjs` |
| `verification/evaluate.mjs` (original 19 cases + 3 reassessment pairs + extensions) | 60/60 |
| evaluation-kit + V4 package + V4 adversarial | 34/34 |
| `scripts/release-check.mjs` | pass |

These suites pass because they test what the authors expected. The independent cases below test what they did not.

### 2.2 Independent synthetic counterexamples

File: `audit/mission11/independent-regressions.audit.mjs`. It uses node:test and synthetic data only. It is named `.audit.mjs` so `npm test` does not pick it up. Point it at any checkout with `BURSYAR_ROOT=<checkout> node --test audit/mission11/independent-regressions.audit.mjs`. V4 cases skip where the reference evaluator is absent.

**18 independent cases** (IND-06 and IND-09 are production analogues of defects already known and are not counted), plus one policy guard:

| Case | Category | Target | main | RC #160 | #178 | #179 |
|---|---|---|---|---|---|---|
| IND-01 Afghan MD as "doctorate" vs master minimum | recognition of Afghan credentials | prod | fail | **fail** | **fail** | **fail** |
| IND-02 Class 14 diploma as "bachelor" | recognition | prod | fail | **fail** | **fail** | **fail** |
| IND-03 Grade 12 vs declared bachelor | recognition / contradiction | prod | fail | **fail** | **fail** | **fail** |
| IND-04 past `testExpiry` with IELTS | expired requirement | prod | fail | **fail** | **fail** | **fail** |
| IND-05 missing passport never not_met | document barrier | prod | n/a¹ | pass | pass | pass |
| IND-07 IELTS General ≠ Academic | incomplete evidence | prod | pass | pass | pass | pass |
| IND-08 stricter unselected same-dimension line | source contradiction | prod | fail | **fail** | **fail** | **fail** |
| IND-14 expired catalog review | expired requirement | prod | pass | pass | pass | pass |
| IND-19 sliced two-sentence line | source contradiction | prod | pass | pass | pass | pass |
| IND-10 award cutoff passed, still in progress | conditional pathway | V4 | skip | skip | skip | **fail** |
| IND-11 recognition unstated + self-declared Grade 12 | conditional pathway / recognition | V4 | skip | skip | skip | **fail** |
| IND-12 funded preparatory met with no follow-ups | conditional pathway | V4 | skip | skip | skip | **fail** |
| IND-13 Solar Hijri dates as Gregorian | incomplete evidence | V4 | skip | skip | skip | **fail** |
| IND-15 applicant-reported precedence ≠ secretariat | source contradiction | V4 | skip | skip | skip | pass |
| IND-16 unbound deadline, receipt for another scholarship | scholarship rounds | V4 | skip | skip | skip | **fail** |
| IND-17 self-report carrying "verified" unlocks not_met | document barrier | V4 | skip | skip | skip | **fail** |
| IND-18 conditional offer gate from self-declared facts | conditional pathway | V4 | skip | skip | skip | **fail** |
| IND-20 unknown validity anchor kind | expired requirement | V4 | skip | skip | skip | **fail** |
| POLICY-GUARD RULE-10 default off | policy | V4 | skip | skip | skip | **fail** |

¹ On main, the profile schema lacks the RC fields the case writes, so `manualProfileUpdates` rejects the fixture ("Invalid profile fields"). That is a harness incompatibility with the older schema, not an engine result.

Raw output for each branch is in `audit/mission11/results/` (`main.txt`, `rc.txt`, `fb.txt`, `m09.txt`).

**Reading the table:** a failing case is a defect being **documented**, not a broken test. Each case asserts the conservative outcome. Once remediation lands, the case should pass and can be moved into `tests/`.

## 3. Audit 4 — Security and privacy

| Area | Finding | Severity |
|---|---|---|
| Email verification on main | `07a3c59` removed the server-side `email_verified` gate (`engine/auth.js`) and the client verification actions. It was pushed straight to main without review. CI `verify` on main **fails** (job 154985186206), on exactly the two tests that protect this gate. The RC (#160) restores the gate. The deployed backend SHA is unverified (`render.yaml` has `autoDeploy: false`). | **P0** for main / production advisory |
| Provider scope | The RC rejects only `anonymous`; #178 adds `phone` via a deny-list. `email_verified` is checked only for `sign_in_provider==='password'`. Any future provider (for example a custom token or a federated provider without a verified email) is accepted by default. | P2 (recommend an allowlist, and `email_verified===true` for every provider that carries an email) |
| Account isolation | Documents are keyed by `sha256(uid)`. Firestore rules deny everything except published scholarships. Enrolment requires the `bursyarDemo` custom claim. | positive |
| Prompt-injection boundary | The system prompt marks source text as untrusted data. The compiler accepts only verbatim, complete-line excerpts that match a strict grammar, so the model cannot invent a threshold. | positive, with limits (AUD-D3: the model can still *choose* the weaker line) |
| Poisoned source pages | Provenance records URL plus excerpt. Nothing establishes that the page belongs to the funder (domain allowlist, review signature). A compromised or look-alike page can feed a verbatim but false line. | P2 |
| AI provider consent | Analysis routes call the external model provider. Consent copy exists on the RC. Not exercised end-to-end here. | verify in release (see RELEASE-READINESS) |
| Document / OCR privacy | Self-hosted OCR assets; Presidio / Docling optional integrations skipped in local runs. No real documents were used. | not re-verified beyond CI |
| Logs | Server logs avoid uid and document content in the paths reviewed. | positive |
| Self-declared provenance | `user_declared` facts are stored as `not_verified`. The V4 package, however, *models* `user_declared + verified` as possible (V4-REG-014, IND-17). Porting that would create an escalation path. | P1 (as part of P1-04) |

## 4. Audit 5 — Product coherence

- **Document-first journey.** Upload → guided field mapping → profile → eligibility works on the RC. Mapped fields are saved as "your own declarations; not issuer verified", which is honest wording.
- **Evidence-to-verdict traceability.** Each requirement carries its source excerpt. Degree results do not show which credential they were compared against, so AUD-D1 is invisible to the student.
- **Next actions.** A saved plan downgrades met to unknown (good). Per-requirement labels reuse summary strings: a single item reads "One or more requirements not met". This is misleading (P2).
- **Application window vs submission state.** The catalog keeps them independent (review `expiresAt` = deadline; submission receipts bound by programme). The bound receipt path can never match today because facts carry no `programmeId` (AUD-L1). Students therefore never see "submitted before deadline". That fails closed but is a dead feature.
- **Conditional admission obligations.** Not in production. In the V4 reference, a conditional or funded "met" can come with no follow-up obligations (IND-12). A conditional met must always carry its obligations.
- **Alternative pathway vs funding.** V4 conflates "eligible for the preparatory pathway" with "funded" when recognition is unstated (IND-11).
- **No misleading guarantees.** English copy says "(not verified)". The Dari and Pashto met strings say "*sample* conditions are met". That is wrong in the live context and reads as a demo artefact (P1-05).

## 5. Audit 6 — Multilingual accessibility

- **Automated parity.** Key parity between en / fa / ps holds (CI browser job, release-check). That proves strings exist, **not** that they are right.
- **Human review.** `docs/TRANSLATION-REVIEW.json` on the RC is `PENDING_HUMAN_REVIEW` with `reviewers: []` and 254 pending strings. On main this file was **deleted** by `07a3c59`. There is no fluent Dari or Pashto sign-off.
- **Concrete mistranslation.** `src/eligibility-demo.js` met status: fa `شروط نمونه برآورده شده‌اند (تأیید نشده)` and ps `د بېلګې شرطونه پوره دي…` both mean "the *sample/example* conditions are met".
- **RTL / focus / clipping.** The CI browser job (Playwright, artefact `browser-evidence` on run 50406724498) covers RTL direction and keyboard reachability. No manual screen-reader pass (NVDA / VoiceOver with Persian voices) is recorded.
- **Terminology.** "Not verified", "declaration", "requires review" and "unknown" have no glossary shared across en/fa/ps. The Pashto `testExpiry` label `د ازموینې پای نېټه` ("end date of the test") is ambiguous between the test sitting date and the result validity.

## 6. Hand-off to Freebuff (no production edits made here)

The fixes for AUD-D1, D2 and D3 belong in `engine/eligibility.js` and `engine/compiler.js`. Those are the files Freebuff owns, so this audit deliberately leaves them untouched. Each failing IND case is the executable acceptance test for its fix. See `RELEASE-READINESS.md` §4 for the ordered remediation.
