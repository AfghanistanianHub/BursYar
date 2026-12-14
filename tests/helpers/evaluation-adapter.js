import {createHash} from 'node:crypto';
import {evaluateReviewedScholarship} from '../../engine/deterministic.js';
import {buildAssessmentPlan} from '../../src/assessment-plan.js';

const GLOBAL_LIMITATIONS = [
 'The deterministic evaluator returns statuses and reason codes, not natural-language reasoning, next actions, or unsupported-claim checks.',
 'Localized requirement/evidence strings are not interpreted; this run evaluates only the canonical English input.',
 'All scholarship material is synthetic and is not source-authenticated.'
];

export const UNVERIFIED_BY_CASE = Object.freeze({
 'BY-EVAL-001': ['The evaluator checks IELTS scores but has no test-validity-window rule.'],
 'BY-EVAL-003': ['The missing test date is represented as pending evidence; the evaluator does not calculate the validity window.'],
 'BY-EVAL-004': [
  'The evaluator checks IELTS scores but does not independently verify the supplied test date against the deadline.',
  'The saved-plan schema has requirement-linked steps, not the fixture custom task IDs; unrelated-task preservation is unsupported.'
 ],
 'BY-EVAL-005': ['Missing recommendation letters produce unknown; the evaluator cannot decide the product-policy distinction between unknown and not_met.'],
 'BY-EVAL-007': ['The unreadable transcript supplies no usable degree or GPA facts.'],
 'BY-EVAL-008': [
  'The evaluator supports degree level and GPA, but not the required field of study.',
  'The saved-plan schema has requirement-linked steps, not the fixture custom task IDs; unrelated-task preservation is unsupported.'
 ],
 'BY-EVAL-009': ['Work-experience duration, weekly hours, and employer verification are not supported rules.'],
 'BY-EVAL-010': ['The two-source precedence question is deliberately left ambiguous under RULE-03.'],
 'BY-EVAL-011': ['GRE and course-track alternatives are not supported by the deterministic evaluator.'],
 'BY-EVAL-012': ['GRE Quantitative thresholds are not supported; the evaluator fails closed as unknown.'],
 'BY-EVAL-013': ['Priority-country routing, work-experience duration, and application-fee waivers are not supported rules.'],
 'BY-EVAL-014': ['The missing status document leaves both the TOEFL and documented-exemption alternatives unknown.'],
 'BY-EVAL-015': [
  'The documented exemption is assessable, but scheduling and passing the placement interview are not represented in the plan builder.',
  'The saved-plan schema has requirement-linked steps, not the fixture custom task IDs; unrelated-task preservation is unsupported.'
 ],
 'BY-EVAL-016': ['No exact deadline is supplied.'],
 'BY-EVAL-017': ['The deadline evaluator classifies an actual submission against a deadline; it does not classify an unsubmitted application as expired.'],
 'BY-EVAL-018': ['The deadline evaluator cannot select an open applicant-specific round without an application-submission fact.'],
 'BY-EVAL-019': ['The evaluator does not model wet-ink apostille constraints or classify an unavailable non-waivable document as not_met.']
});

// Diagnosis of every fixture whose expected status the deterministic engine
// cannot reach. `classes` use: unsupported_input (no rule type or profile fact
// exists for the requirement) and product_decision (the fixture asserts a
// policy BursYar has not settled). `supported` lists the requirements the real
// engine does decide from the fixture's evidence; every other requirement must
// stay unknown. No case is a confirmed application defect.
export const MISMATCH_DIAGNOSIS = Object.freeze({
 'BY-EVAL-008': {
  classes: ['unsupported_input', 'product_decision'],
  supported: {degree: 'met', gpa: 'met'},
  cause: 'The profile schema has no field of study and the engine no field rule, so "Engineering or Physics" cannot be checked. Degree and GPA are met from the verified transcript.',
  decision: 'Whether "Electrical Engineering" belongs to "Engineering" needs a reviewed field taxonomy. Preserved custom task IDs are the separate RULE-04 plan-model gap.'
 },
 'BY-EVAL-012': {
  classes: ['unsupported_input', 'product_decision'],
  supported: {},
  cause: 'There is no GRE rule type or score fact. The only evidence is a self-report that no GRE was taken and none can be sat before the deadline.',
  decision: 'Whether a declared inability to sit a test before a deadline may produce not_met, as RULE-01 treats missing evidence as unknown.'
 },
 'BY-EVAL-013': {
  classes: ['unsupported_input', 'product_decision'],
  supported: {},
  cause: 'The engine has no nationality-group routing, no work-experience duration and no fee-waiver rule, and the profile schema has no nationality or experience fact.',
  decision: 'Whether an automatic fee waiver is a requirement to be met or a benefit that follows the track.'
 },
 'BY-EVAL-017': {
  classes: ['unsupported_input', 'product_decision'],
  supported: {},
  cause: 'The deadline rule compares a recorded submission time with the deadline. The engine takes no clock and has no way to record "not submitted", so an absent applicationSubmitted fact is unknown by design.',
  decision: 'Whether a declared "not submitted" status plus a passed deadline may yield not_met, and who supplies the evaluation date.'
 },
 'BY-EVAL-018': {
  classes: ['unsupported_input', 'product_decision'],
  supported: {},
  cause: 'The engine cannot choose an applicant-specific round, and its deadline "met" means a submission was made on time.',
  decision: 'Whether an open, unsubmitted deadline may be shown as met; a student could read it as finished.'
 },
 'BY-EVAL-019': {
  classes: ['unsupported_input', 'product_decision'],
  supported: {},
  cause: 'No rule type models a wet-ink apostille or an unavailable non-waivable document. The applicant cannot obtain it before 2027-01-20, the stated cutoff.',
  decision: 'RULE-06: whether a hard administrative barrier is not_met or unknown.'
 }
});

export const KNOWN_STATUS_MISMATCHES = Object.freeze(Object.keys(MISMATCH_DIAGNOSIS));

const sourceUrlFor = fixture =>
 `https://evaluation.invalid/${fixture.scholarship.id.toLowerCase()}`;

function rule(fixture, id, type, options = {}) {
 const {sourceExcerpt, ...fields} = options;
 return {
  id,
  type,
  sourceExcerpt: sourceExcerpt ?? fixture.requirementText,
  ...fields
 };
}

function rulesFor(fixture) {
 switch (fixture.id) {
  case 'BY-EVAL-001':
   return [rule(fixture, 'english', 'ielts_academic', {
    test: 'IELTS Academic', overallMin: 6.5, eachBandMin: 6
   })];
  case 'BY-EVAL-002':
   return [
    rule(fixture, 'gpa', 'minimum_gpa', {gpaMin: 3, scale: 4}),
    rule(fixture, 'english', 'toefl_ibt', {
     test: 'TOEFL iBT', overallMin: 90, eachSectionMin: 22
    })
   ];
  case 'BY-EVAL-003':
  case 'BY-EVAL-004':
   return [rule(fixture, 'english', 'ielts_academic', {
    test: 'IELTS Academic', overallMin: 7, eachBandMin: 6.5
   })];
  case 'BY-EVAL-005':
   return [rule(fixture, 'recommendations', 'document_available', {document: 'recommendation'})];
  case 'BY-EVAL-006':
   return [rule(fixture, 'gpa', 'minimum_gpa', {gpaMin: 3.5, scale: 4})];
  case 'BY-EVAL-007':
   return [
    rule(fixture, 'degree', 'minimum_degree', {minimum: 'bachelor'}),
    rule(fixture, 'gpa', 'minimum_gpa', {gpaMin: 3.2, scale: 4}),
    rule(fixture, 'field', 'unsupported_field_of_study')
   ];
  case 'BY-EVAL-008':
   return [
    rule(fixture, 'degree', 'minimum_degree', {minimum: 'bachelor'}),
    rule(fixture, 'gpa', 'minimum_gpa', {gpaMin: 3.2, scale: 4}),
    rule(fixture, 'field', 'unsupported_field_of_study')
   ];
  case 'BY-EVAL-009':
   return [rule(fixture, 'experience', 'work_experience')];
  case 'BY-EVAL-010':
   return [
    rule(fixture, 'experience', 'work_experience', {
     ambiguous: true,
     sourceExcerpt: fixture.requirementExcerpts[0].excerpt
    }),
    rule(fixture, 'academic_pathway', 'minimum_gpa', {
     ambiguous: true, gpaMin: 3.6, scale: 4,
     sourceExcerpt: fixture.requirementExcerpts[1].excerpt
    })
   ];
  case 'BY-EVAL-011':
   return [rule(fixture, 'track_requirements', 'any_of', {ambiguous: true})];
  case 'BY-EVAL-012':
   return [rule(fixture, 'gre', 'gre_quantitative')];
  case 'BY-EVAL-013':
   return [
    rule(fixture, 'priority_country_route', 'priority_country_track'),
    rule(fixture, 'experience', 'work_experience'),
    rule(fixture, 'fee_waiver', 'application_fee_waiver')
   ];
  case 'BY-EVAL-014':
  case 'BY-EVAL-015':
   return [rule(fixture, 'language_pathway', 'any_of', {
    alternatives: [
     {type: 'toefl_ibt', test: 'TOEFL iBT', overallMin: 95, eachSectionMin: 0},
     {type: 'documented_exemption', field: 'languageExemption', expected: true}
    ]
   })];
  case 'BY-EVAL-016':
   return [rule(fixture, 'deadline', 'deadline', {deadline: null})];
  case 'BY-EVAL-017':
   return [rule(fixture, 'deadline', 'deadline', {
    deadline: '2026-10-15T23:59:00Z', deadlinePrecision: 'minute'
   })];
  case 'BY-EVAL-018':
   return [rule(fixture, 'deadline', 'deadline', {
    deadline: '2027-02-15T23:59:00Z', deadlinePrecision: 'minute'
   })];
  case 'BY-EVAL-019':
   return [rule(fixture, 'apostille', 'administrative_authentication')];
  default:
   throw new Error(`No deterministic adapter for ${fixture.id}`);
 }
}

function evidenceFor(fixture, kind) {
 const item = fixture.evidence.find(evidence => evidence.kind === kind);
 if (!item) throw new Error(`${fixture.id} is missing ${kind} evidence`);
 return item;
}

function fact(value, evidence, overrides = {}) {
 const verificationStatus = evidence?.verificationStatus ?? 'unreviewed';
 const origin = verificationStatus === 'verified'
  ? 'issuer_verified'
  : evidence?.kind === 'self_report' ? 'user_declared' : 'document_extracted';
 return {
  value,
  origin,
  verificationStatus,
  ...overrides
 };
}

function labeledNumber(text, label) {
 const match = new RegExp(`\\b${label}\\s*[:=]?\\s*(\\d+(?:\\.\\d+)?)`, 'i').exec(text);
 if (!match) throw new Error(`Could not read ${label} from synthetic evidence`);
 return Number(match[1]);
}

function readIelts(evidence) {
 const text = `${evidence.valueSummary} ${evidence.rawExcerpt}`;
 return {
  test: 'IELTS Academic',
  overall: labeledNumber(text, 'Overall(?: Band Score)?'),
  bands: {
   listening: labeledNumber(text, '(?:Listening|L)'),
   reading: labeledNumber(text, '(?:Reading|R)'),
   writing: labeledNumber(text, '(?:Writing|W)'),
   speaking: labeledNumber(text, '(?:Speaking|S)')
  }
 };
}

function readToefl(evidence) {
 const text = `${evidence.valueSummary} ${evidence.rawExcerpt}`;
 return {
  test: 'TOEFL iBT',
  overall: labeledNumber(text, '(?:Total|Overall)'),
  sections: {
   reading: labeledNumber(text, '(?:Reading|R)'),
   listening: labeledNumber(text, '(?:Listening|L)'),
   speaking: labeledNumber(text, '(?:Speaking|S)'),
   writing: labeledNumber(text, '(?:Writing|W)')
  }
 };
}

function readGpa(evidence) {
 const text = `${evidence.valueSummary} ${evidence.rawExcerpt}`;
 const match = /GPA\s*[:=]?\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/i.exec(text);
 if (!match) throw new Error(`Could not read GPA from ${evidence.id}`);
 return {gpa: Number(match[1]), scale: Number(match[2])};
}

function profileFor(fixture) {
 switch (fixture.id) {
  case 'BY-EVAL-001':
  case 'BY-EVAL-004': {
   const evidence = evidenceFor(fixture, 'language_test');
   return {languageTest: fact(readIelts(evidence), evidence)};
  }
  case 'BY-EVAL-002': {
   const transcript = evidenceFor(fixture, 'transcript');
   const test = evidenceFor(fixture, 'language_test');
   return {
    gpa: fact(readGpa(transcript), transcript),
    languageTest: fact(readToefl(test), test)
   };
  }
  case 'BY-EVAL-003': {
   const evidence = evidenceFor(fixture, 'language_test');
   return {
    languageTest: fact(readIelts(evidence), evidence, {reviewStatus: 'pending'})
   };
  }
  case 'BY-EVAL-005':
   return {documents: fact([], evidenceFor(fixture, 'recommendation'))};
  case 'BY-EVAL-006': {
   const evidence = evidenceFor(fixture, 'transcript');
   return {
    gpa: fact(readGpa(evidence), evidence, {reviewStatus: 'conflicting'})
   };
  }
  case 'BY-EVAL-008': {
   const evidence = evidenceFor(fixture, 'transcript');
   return {
    degree: fact('bachelor', evidence),
    gpa: fact(readGpa(evidence), evidence)
   };
  }
  case 'BY-EVAL-010': {
   const evidence = evidenceFor(fixture, 'transcript');
   return {gpa: fact(readGpa(evidence), evidence)};
  }
  case 'BY-EVAL-015':
   return {languageExemption: fact(true, evidenceFor(fixture, 'identity_status'))};
  case 'BY-EVAL-019':
   return {
    documents: fact(['scanned_transcript', 'notary_affidavit'],
     evidenceFor(fixture, 'administrative_constraint'))
   };
  default:
   return {};
 }
}

export function evaluateFixture(fixture, locale) {
 if (!fixture.localizedInputs?.[locale]) {
  throw new Error(`${fixture.id} has no localized input for ${locale}`);
 }
 const sourceUrl = sourceUrlFor(fixture);
 const sourceText = [
  fixture.requirementText,
  ...fixture.requirementExcerpts.map(item => item.excerpt)
 ].join('\n');
 const sourceDigest = createHash('sha256').update(sourceText).digest('hex');
 const program = {
  id: fixture.scholarship.id,
  title: fixture.scholarship.name,
  sourceUrl,
  sourceText,
  sourceDigest,
  coverageComplete: true,
  review: {status: 'synthetic_fixture'},
  rules: rulesFor(fixture)
 };
 const assessment = evaluateReviewedScholarship(program, profileFor(fixture));
 const evaluatedAt = new Date(`${fixture.evaluationReferenceDate}T12:00:00.000Z`).toISOString();
 const plan = buildAssessmentPlan({
  scholarshipId: fixture.scholarship.id,
  title: fixture.scholarship.name,
  sourceUrl,
  sourceDigest,
  results: assessment.results,
  summary: assessment.summary,
  coverage: assessment.coverage,
  evaluatedAt
 });
 if (!plan) throw new Error(`Could not build plan for ${fixture.id}`);
 return {
  caseId: fixture.id,
  locale,
  assessment,
  plan,
  unverified: [...GLOBAL_LIMITATIONS, ...(UNVERIFIED_BY_CASE[fixture.id] ?? [])]
 };
}
