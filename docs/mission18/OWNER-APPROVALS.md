# Mission 18 — Owner Approvals

- **Repository:** `AfghanistanianHub/BursYar`
- **Owner:** Ali Azad
- **Owner decision date:** 2026-12-20
- **Recorded:** 2026-12-20 (UTC)
- **Scope:** Mission 18 release-candidate integration and closure

This file records only the decisions the owner explicitly approved for Mission 18. It is not an approval of the release to `main` or production, and it does not approve any other open RULE decision.

## D-10a — APPROVED

**Decision:** The server is the authoritative evaluation clock. Pass an explicit UTC `evaluationNow` from the production evaluation API into the deterministic engine. Do not use a client clock or introduce implicit clock dependencies into the deterministic engine.

**Implementation (commit `f535dd7`):**

- `engine/http.js` adds `serverEvaluationNow(clock)`. It reads the server-injected clock, accepts only a valid `Date`, and formats it as second-precision UTC because the deterministic engine's `isoClock` rejects milliseconds (`2026-12-20T12:00:00.000Z` → `2026-12-20T12:00:00Z`). An invalid or missing clock becomes `null`, so the engine fails closed.
- `createInferenceServer` accepts an injectable server-side `evaluationClock = () => new Date()` option. The production default uses the real server time; tests inject a fixed clock. This option is never read from a request.
- `POST /api/evaluate` calls `evaluateReviewedScholarship(scholarship, profile, {evaluationNow: serverEvaluationNow(evaluationClock)})`.
- A clock sent in the request body or headers is ignored. The deterministic engine still has no implicit clock dependency: its only clock input is the explicit third argument.
- No work-experience routing, nationality routing or other policy-gated V4 transition was enabled. The production catalog guard test remains green.

**Regression coverage:** `tests/mission18-evaluate-clock.test.js` drives `createInferenceServer` → `/api/evaluate` for the nine required cases. Details and results are in [BLOCKER-CLOSURE.md](BLOCKER-CLOSURE.md) and [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md).

## D-14 — APPROVED

**Decision:** The Mission 16 visual composition is accepted as the new approved design baseline. This replaces the earlier frontend `b051a8f` reference for later visual audits.

Accepted scope:

- Shorter homepage.
- Improved mobile scholarship discovery (first scholarship card in the first viewport).
- Progressive filter drawer.
- Document-first workbench.
- Account dialog improvements.
- EN/LTR, Dari/RTL and Pashto/RTL visual refinements.
- The PR #186 consent-button contrast fix, independently reproduced as fixed by Mission 17 (0/6 violation cases).

**Effect:** B-2 is closed. The integrated candidate preserves this composition, brand identity, design tokens and localized layouts. No further homepage redesign was made in Mission 18. Browser evidence is in [VERIFICATION-RESULTS.md](VERIFICATION-RESULTS.md).

## D-15 — APPROVED WITH NATIVE-REVIEW REQUIREMENT

**Decision:** Correct the identified Dari and Pashto wording. AI-assisted language corrections are authorized. Genuine native-speaker approval remains outstanding where it has not actually been obtained.

**Implementation (commit `f535dd7`):** `src/home-copy.js` `workbench.noDocsNote` now carries the exact owner-provided strings:

- **Dari:** `هنوز مدرکی آماده ندارید؟ می‌توانید اطلاعات پروفایل خود را دستی وارد کنید. مواردی که برای آن‌ها مدرک ندارید، «نامشخص» باقی می‌مانند.`
- **Pashto:** `لا مو اسناد نه دي چمتو کړي؟ کولای شئ د خپل پروفایل معلومات په لاسي ډول ثبت کړئ. هغه موارد چې اسناد ورته نه لرئ، «نامعلوم» پاتې کېږي.`

**Copy status:** All three languages keep semantic parity with the English sentence: a missing document does not block manual profile entry, and evidence without a document stays “unknown” / «نامشخص» / «نامعلوم»; it is never described as ineligibility. The corrections are **AI-assisted and owner-approved as draft copy**. They are **not** native-speaker approval.

**Outstanding under D-15:**

- A named native Dari speaker and a named native Pashto speaker must review the Mission 16 strings before public launch.
- Reviewer notes carried from Mission 17 (not changed in Mission 18; terminology/polish, not blockers): N-6 mixed Latin/Eastern Arabic counters in RTL, and N-7 Iranian-Persian terms (`پیشخوان`, `ناوبری`) that the native reviewer should confirm or replace consistently.
- No other genuine translation defect was identified as requiring a Mission 18 change.

## Authorization boundaries

The owner authorizes integration, remediation, testing and preparation of a protected release-candidate preview.

The owner explicitly **does not** authorize:

- Merging the combined release into `main`.
- Production deployment (Render or Vercel).
- Publishing the full Eligibility Intelligence V4.
- Enabling unresolved Phase C policy transitions.
- Changing production Firebase or hosting settings.
- Purchasing services or introducing paid infrastructure.

All other unresolved RULE decisions remain **unapproved**. RULE-01 is the only confirmed rule; RULE-04 is implemented and awaits confirmation. D-16 (provider allowlist) is a separately tracked hardening item, not approved for this release. No production settings, deployments, branch protections, provider configuration or paid services were changed in Mission 18. No existing pull request was closed. No merge to `main` was performed.
