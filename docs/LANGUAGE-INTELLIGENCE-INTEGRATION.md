# Institutional language evidence and application plans

## Policies implemented

- UBC undergraduate English Language Admission Standard, 2027/2028 Winter Session, reviewed 2026-11-29. IELTS Academic 6.5 overall and 6.0 in every component. TOEFL iBT legacy 90 overall with Reading/Listening 22 and Writing/Speaking 21. Revised TOEFL iBT 4.5 overall with Reading/Writing 4.5, Listening 5, and Speaking 4. Duolingo 125 overall with Reading/Listening 115 and Writing/Speaking 120. Cambridge B2 First, C1 Advanced, and C2 Proficiency require 180. Use one test sitting and the institution's January 1, 2025 earliest date. https://you.ubc.ca/applying-ubc/requirements/english-language-competency/
- Oxford graduate direct IELTS Academic thresholds are 6.5 overall / 6.0 per component for Standard and 7.0 / 6.5 for Higher. The online pre-sessional route can be conditional if the test is within two years and no more than 0.5 IELTS points below the direct overall requirement and no more than 1 component point below. Department confirmation and course completion remain separate. https://www.ox.ac.uk/admissions/graduate/international-applicants/english-language-requirements
- ETH Zurich can exempt an applicant whose completed bachelor's degree was taught entirely in English, but only when the university's central administration officially confirms that scope. The fact is issuer-verified and must identify the awarded degree, the issuing institution and its English-only full-programme scope. ETH still requires programme-specific certificate rules and validity. https://ethz.ch/en/studies/master/application/language-requirements.html
- Nuffic documents Class 14 routes that can sometimes lead to professionally oriented higher education. It also describes Afghan medical and veterinary qualifications. The next step asks the selected institution or regulator for a scoped decision and never assumes transfer credits or professional recognition. https://www.nuffic.nl/en/education-systems/afghanistan/secondary-vocational-education and https://www.nuffic.nl/en/education-systems/afghanistan/higher-education

## Freebuff contract

The existing profile endpoint accepts an optional languageCertificate with kind, overall, sections and takenOn (ISO calendar date). For Cambridge, sections is null because this UBC rule has no component cutoff. For the other tests the four keys are reading, listening, writing and speaking. Capture one sitting per fact and preserve the original test scale. Manual input remains user-declared. An issuer or offer decision remains subject to the existing evidence review flow.

The UBC assessment adds language (certificate-route verdict, reason, official source and claim IDs) and languageGuidance (barrier, action, evidence, alternative dependencies and reassessment trigger). A failed test route does not determine scholarship eligibility. The review window ends after 2026-12-13 pending source recheck. Oxford guidance is exported for a trusted offer context with the actual course level and applicable two-year test window. It is not yet wired into the scholarship API. Never pass an unverified offer or date window into that adapter.

Keep Freebuff's account plan format and concurrency token. The guidance can be displayed from the fresh assessment or mapped to durable steps with stable IDs after the student chooses to prepare. Keep raw scores and evidence claim IDs in the private profile/reader and store only the relevant derived action and source in a plan snapshot.

## Semantic checks for independent review

| Meaning to preserve | English | Dari | Pashto |
| --- | --- | --- | --- |
| One sitting | All required scores must come from one test sitting. | همهٔ نمره‌های لازم باید از یک نوبت آزمون باشند. | ټولې اړینې نمرې باید د ازموینې له یوې ناستې وي. |
| Route only | This test result falls short. Ask admissions whether another route applies. | نتیجهٔ این آزمون به حد نصاب نمی‌رسد. از بخش پذیرش بپرسید آیا مسیر دیگری برای شما وجود دارد. | د دې ازموینې پایله ټاکلې کچې ته نه رسېږي. د داخلې له څانګې وپوښتئ چې بله لاره درته شته که نه. |
| Conditional alternative | Ask your department whether this course can satisfy the language condition in your offer. | از دیپارتمنت خود بپرسید آیا این دوره می‌تواند شرط زبان در نامهٔ پذیرش شما را برآورده کند. | له خپلې څانګې وپوښتئ چې ایا دا کورس ستاسو د منلو په لیک کې د ژبې شرط پوره کولی شي. |

These reference translations await independent qualified review. The automated benchmark checks the underlying status and evidence, not translation proficiency.

## Student-facing integration (2026-11-30)

`GET /api/language` returns the assembled record: the accepted test (IELTS
Academic, TOEFL iBT, Duolingo, Cambridge), its original scale, overall and
section scores, sitting date and cycle position, certificate claim and review
status, waiver and conditional-offer evidence, conflicting language claims, the
reviewed policy and the guidance (barrier, action, required evidence,
alternatives, reassessment trigger). `engine/language-profile.js` owns the
assembly; the browser never converts a score or applies an exemption.

`src/language-profile.js` renders the panel on the documents route with an editor
for a manual result (with consent), a localized status badge, conflicts, the
policy source and the guidance. The action, evidence, reassessment and
alternative-route text is localized in English, Dari and Pashto; only an unknown
barrier code falls back to the engine's English sentence. The panel fixes a
real defect found in the first rendered pass: section score fields were created
as `<select>` elements and then given `type = 'number'`, which throws in the
browser and left the panel in its error state. They are number fields now.

`tests/language-profile.test.js` (9 tests) covers policy assembly, conflicts,
cycle position, missing evidence and trilingual key parity.
`npm run test:personas` and `npm run test:personas:browser` exercise the record
for all seven personas; `verification/artifacts/personas/` holds the rendered
matrix (git-ignored).

Limits: a test result is still a user-declared fact until the review flow
accepts it; no score conversion or institutional exemption is computed; live
issuer or admissions verification does not exist.

## Merged release candidate (2026-11-30)

The intelligence workstream's Oxford and ETH policies are now reachable through
the same reviewed server path. `GET /api/language?policy=<id>` accepts only the
allowlisted ids `ubc-undergraduate`, `oxford-graduate` and `eth-zurich-master`;
an unknown id is a 400, not a silent fallback. `languageProfile` dispatches to
`evaluateLanguagePolicy` and `languageGuidanceFor`, and returns the policy view
plus the list of reviewed policies. UBC remains the default. No cycle or review
date is invented for Oxford or ETH: those policies return `cycle: null`, and the
panel renders a short reviewed-source sentence instead of a dated note.

The panel adds a policy selector and shows the reviewed source even when no
certificate is recorded. It also displays issuer-recorded `languageWaiver`,
`graduateOffer` and `languageOfInstruction` facts when present; only an
`issuer_verified` fact can change a verdict, so a self-declared waiver or offer
still fails closed. `tests/integration-contracts.test.js` proves both the
dispatch and the fail-closed behaviour.

The merged guidance vocabulary is localized in en/fa/ps: the new qualification
action codes, evidence keys and reassessment triggers, and the Oxford/ETH
barriers. Unknown barriers use a localized generic sentence rather than the
engine's English prose. `schools`-style raw codes are no longer printed.

One shared id changed deliberately: PathFinder emits
`language:<barrier>` as `recordStepId`, matching `guidanceSteps` in
`src/assessment-plan.js`. The earlier `language:<policy>:<barrier>` id could
never reconcile with a saved plan step. `verification/intelligence-v3.test.mjs`
asserts the shared id.
