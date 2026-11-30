# Independent product assurance (Astra)

Independent cross-system findings, kept separate from the reports of the
implementation agents. Baseline: combined candidate `858f27a` (PR #130 head).
Branch: `work/astra-independent-product-assurance`. Nothing here is merged into
`work/restore-approved-ai-studio-hero` or `main`.

## Method

Expectations were written before the system was queried, as a synthetic
rubric (`tests/independent-qualification-journeys.test.js`, nine cases). The
rubric is a fixture, not an institutional policy, and no case claims an
equivalency, an admission or an award.

Each case is a *complete student situation* run through the reviewed
assessment (`evaluateReviewedScholarship`), so it also exercises the
qualification interpretation and the guidance codes the student sees.

## Findings

### ASTRA-001 — A corrected completion state did not reach the degree comparison (fixed)

Severity: high. Component: `engine/eligibility.js` (`minimum_degree`).

Reproduction: a Grade 12 graduate declares `credentialType: bachelor`,
`degree: bachelor`, `completion: awarded`. The assessment returned `met`.
Correcting the same record to `completion: interrupted` — which `GET
/api/profile` accepts and the academic record already renders as `interrupted`
— still returned `met`. A student whose degree was never awarded could be told
they met a "must hold a bachelor degree" requirement.

Root cause: `minimum_degree` compared only the highest-award label
(`profile.degree.value`) against the rank ladder. `credentialType` and
`completion` were interpreted by the qualification module but never consulted
by the assessment, so two fields that describe one qualification were
evaluated independently.

Correction: the comparison now returns `unknown` (`conflicting_or_ambiguous`)
when the recorded credential is the same level as the claimed award but is
`interrupted` or `in_progress`, or when the credential is
`bachelor_incomplete` with a bachelor claimed. A separate, completed award is
still honoured: a `master` credential marked `interrupted` with a completed
bachelor keeps `met`.

Deliberate limitation: this does not invent an award. It leaves the requirement
unknown pending clarification, which is the only defensible verdict when one
field says "awarded" and the programme record says "interrupted".

### ASTRA-002 — An explicitly partial credential was described as a reported award (fixed)

Severity: high. Component: `engine/afghan-qualification.js`.

Reproduction: `credentialType: bachelor_incomplete`, `completion: awarded`,
`graduationCertificateAvailable: false`. The record rendered
`assessment: reported_award` with no conflict, so the student-facing academic
record presented an incomplete bachelor as an award while the same profile
failed the award comparison.

Root cause: `assessment` was derived from `completion` alone; the
`bachelor_incomplete` classification and the completion field were never
cross-checked, so contradictory records were presented as settled.

Correction: this pair is now `assessment: conflicting`, both fields are listed
in `conflicts`, and the existing `resolve_academic_conflict` guidance is
emitted. No field is silently preferred and no equivalency is stated.

## Open finding (not changed here)

### ASTRA-003 — A student declaration can satisfy a "documented exemption" alternative

Severity: high, if a shipped reviewed rule uses this path. Component:
`engine/deterministic.js` (`documented_exemption` inside `any_of`).

Reproduction: with a reviewed rule whose alternatives are IELTS Academic and
`{type: 'documented_exemption', field: 'languageExemption', expected: true}`,
a profile carrying `languageExemption: {value: true, origin: 'user_declared'}`
satisfies the alternative. `usableProfileFact` accepts `user_declared`, so the
word "documented" is not enforced.

Why it is not changed on this branch: PR #132 is the policy owner for language
exemption and waiver evidence, and its corrections enforce `issuer_verified`
in the language-policy path. Changing the older `any_of` path here, in
parallel, risks two diverging trust models.

Three fixtures currently encode the weak assumption, all asserting that the
alternative is met without any issuer verification:

- `tests/synthetic-applicant-profiles.test.js`: `languageExemption` with
  `origin: user_declared`, asserting `summary === 'met'` for the control
  profile.
- `engine/deterministic.test.js`: the same `any_of` shape.
- `verification/independent-evidence.test.mjs`: `origin: document_extracted`
  with no `verificationStatus`, asserting the `exemption` rule is `met`. Its
  own unresolved-evidence loop covers disputed and conflicting states but
  never the state that matters here — extracted and simply unverified.

Coordinated acceptance criteria for the owner: a `documented_exemption`
alternative may be met only by `origin: issuer_verified` (or an explicit,
reviewed alternative that does not claim documentation); the two fixtures
should be updated to carry issuer-verified evidence, and a regression test
should assert that a `user_declared` exemption leaves the alternative
`unknown`. Until then this is recorded as a release blocker for any catalog
row that relies on the exemption path.

## Verification actually run

- `node --test tests/independent-qualification-journeys.test.js`: 9/9 pass
  (2 failed before the correction).
- `npm test`: 820 pass, 0 fail; research gate 12 rows, 0 overdue.
- `npm run test:acceptance`: focused suites and all seven persona API
  journeys pass.

Not run on this branch: browser and persona-browser matrices, visual review,
live Supabase or Google sign-in, and any deployment. No rendered page was
inspected, so no visual or student-journey claim is made here.
