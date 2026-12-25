// The language record the student can read, correct and trace back to evidence.
//
// The verdict is computed by the reviewed language policy module; this module
// only assembles the facts the interface shows. It never converts a score to
// another test's scale and never claims an institutional exemption: those are
// the institution's decisions, and the copy says so.
import {
 evaluateLanguagePolicy, languageGuidanceFor, LANGUAGE_POLICIES,
 UBC_LANGUAGE_SOURCE, UBC_LANGUAGE_EXCERPT
} from './language-qualification.js';

export const DEFAULT_LANGUAGE_POLICY = 'ubc-undergraduate';

// UBC is the default record and the only policy whose review window and cycle
// are recorded here. The intelligence workstream owns the other reviewed
// policies; this module must not invent a cycle or a review date for them.
const POLICY_META = Object.freeze({
 'ubc-undergraduate': {cycle: '2027/2028 Winter Session', reviewedOn: '2026-11-29', reviewUntil: '2026-12-13'},
 'oxford-graduate': {},
 'eth-zurich-master': {}
});

export const LANGUAGE_POLICY = Object.freeze({
 policyId: DEFAULT_LANGUAGE_POLICY,
 institution: 'University of British Columbia',
 source: UBC_LANGUAGE_SOURCE,
 excerpt: UBC_LANGUAGE_EXCERPT,
 cycle: POLICY_META[DEFAULT_LANGUAGE_POLICY].cycle,
 reviewedOn: POLICY_META[DEFAULT_LANGUAGE_POLICY].reviewedOn,
 reviewUntil: POLICY_META[DEFAULT_LANGUAGE_POLICY].reviewUntil
});

export const LANGUAGE_POLICY_IDS = Object.freeze(Object.keys(LANGUAGE_POLICIES));

export function isLanguagePolicyId(value) {
 return typeof value === 'string' && Object.hasOwn(LANGUAGE_POLICIES, value);
}

export function languagePolicyList() {
 return LANGUAGE_POLICY_IDS.map(id => ({id, institution: LANGUAGE_POLICIES[id].institution}));
}

function policyView(policyId) {
 const policy = LANGUAGE_POLICIES[policyId];
 const meta = POLICY_META[policyId] ?? {};
 return {
  policyId,
  institution: policy.institution,
  source: policy.sourceUrl,
  excerpt: policy.excerpt,
  cycle: meta.cycle ?? null,
  reviewedOn: meta.reviewedOn ?? null,
  reviewUntil: meta.reviewUntil ?? null
 };
}

// The original scale of each test, shown beside the score. No conversion table
// exists here on purpose: a band, a TOEFL total and a Duolingo score are not
// interchangeable, and the receiving institution decides what it accepts.
export const LANGUAGE_TESTS = Object.freeze({
 ielts_academic: {label: 'IELTS Academic', min: 0, max: 9, step: 0.5, unit: 'band', sections: true},
 toefl_ibt_120: {label: 'TOEFL iBT', min: 0, max: 120, step: 1, unit: 'score', sections: true, sectionMax: 30},
 toefl_ibt_6: {label: 'TOEFL iBT (1–6 scale)', min: 1, max: 6, step: 0.5, unit: 'score', sections: true, sectionMax: 6},
 duolingo: {label: 'Duolingo English Test', min: 10, max: 160, step: 5, unit: 'score', sections: true},
 cambridge_b2_first: {label: 'Cambridge B2 First', min: 80, max: 230, step: 1, unit: 'score', sections: false},
 cambridge_c1_advanced: {label: 'Cambridge C1 Advanced', min: 80, max: 230, step: 1, unit: 'score', sections: false},
 cambridge_c2_proficiency: {label: 'Cambridge C2 Proficiency', min: 80, max: 230, step: 1, unit: 'score', sections: false}
});

export const LANGUAGE_SECTIONS = Object.freeze(['reading', 'listening', 'writing', 'speaking']);

const factView = fact => (fact && typeof fact === 'object'
 ? {
  origin: fact.origin ?? null,
  reviewStatus: fact.reviewStatus ?? null,
  verificationStatus: fact.verificationStatus ?? null,
  claimIds: Array.isArray(fact.claimIds) ? [...fact.claimIds] : [],
  sourceDocumentId: fact.sourceDocumentId ?? null,
  value: fact.value ?? null,
  ...(fact.uncertain === true ? {uncertain: true} : {})
 }
 : null);

const flagged = fact => !!fact && typeof fact === 'object' && (
 ['disputed', 'conflicting'].includes(fact.reviewStatus) ||
 ['disputed', 'conflicting'].includes(fact.verificationStatus) ||
 fact.contradicted === true ||
 fact.conflicting === true ||
 (Array.isArray(fact.conflicts) && fact.conflicts.length > 0)
);

// Two recordings that disagree are a conflict to review, never a better score.
export function languageConflicts(profile) {
 const conflicts = [];
 for (const field of ['languageCertificate', 'languageTest', 'languageExemption', 'testExpiry', 'courseStart']) {
  if (flagged(profile?.[field])) conflicts.push(field);
 }
 const recorded = profile?.languageCertificate?.value;
 const extracted = profile?.languageTest?.value;
 if (recorded && extracted && Number.isFinite(recorded.overall) && Number.isFinite(extracted.overall) && recorded.overall !== extracted.overall) {
  conflicts.push('languageCertificate');
 }
 return [...new Set(conflicts)];
}

// `policyId` selects one reviewed policy. The caller (the HTTP route) is
// responsible for validating it, so an unknown id is a programming error here
// rather than a silent fallback to a different institution's rule.
export function languageProfile(profile, {asOf, policyId = DEFAULT_LANGUAGE_POLICY, assessmentContext} = {}) {
 if (!isLanguagePolicyId(policyId)) throw Object.assign(new TypeError('Unknown language policy'), {code: 'unknown_language_policy'});
 const evaluationOptions={...(asOf?{asOf}:{}),...(assessmentContext?{assessmentContext}:{})};
 const evaluation = evaluateLanguagePolicy(policyId, profile, evaluationOptions);
 const certificate = profile?.languageCertificate ?? null;
 return {
  contractVersion: 1,
  // The raw fact lives beside its interpretation so the reader can show the
  // origin, review status and claim ids without re-reading the whole profile.
  certificate: certificate?.value ?? null,
  certificateFact: factView(certificate),
  tests: LANGUAGE_TESTS,
  evaluation,
  guidance: languageGuidanceFor(evaluation),
  conflicts: languageConflicts(profile),
  evidence: {
   languageTest: factView(profile?.languageTest),
   languageExemption: factView(profile?.languageExemption),
   languageWaiver: factView(profile?.languageWaiver),
   graduateOffer: factView(profile?.graduateOffer),
   languageOfInstruction: factView(profile?.languageOfInstruction),
   testExpiry: factView(profile?.testExpiry),
   courseStart: factView(profile?.courseStart)
  },
  policy: policyView(policyId),
  policies: languagePolicyList()
 };
}
