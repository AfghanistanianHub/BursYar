// Seven student personas through the real HTTP routes and the real plan client.
//
// Each persona exercises the whole chain: upload → extraction → evidence review
// → profile correction → qualification interpretation → scholarship assessment
// → durable plan → a second device → reassessment → deletion. The browser
// rendering of the same personas is verified by persona-browser.mjs.
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {DocumentStore} from '../engine/documents.js';
import {createInferenceServer} from '../engine/http.js';
import {createScholarshipCatalog} from '../engine/deterministic.js';
import {defaultCatalog} from '../engine/default-catalog.js';
import {buildAssessmentPlan} from '../src/assessment-plan.js';
import {loadPlans, removePlan, savePlan, setPlanStep} from '../src/plan-store.js';
import {syncPlans} from '../src/plan-sync.js';

const SCHOLARSHIP = 'ubc-international-scholars-2027';
const dir = mkdtempSync(join(tmpdir(), 'bursyar-personas-'));
const documents = new DocumentStore(join(dir, 'documents.db'));
const api = createInferenceServer({
 projectId: 'demo-bursyar', origin: 'http://127.0.0.1',
 documents,
 catalog: createScholarshipCatalog(defaultCatalog),
 quota: {reserve() { throw Error('Inference forbidden in persona verification'); }},
 infer: async () => { throw Error('Inference forbidden in persona verification'); },
 verify: async token => ({uid: token, aud: 'demo-bursyar', iss: 'https://securetoken.google.com/demo-bursyar', bursyarDemo: true})
});

const memory = () => {
 const values = new Map();
 return {
  getItem: key => (values.has(key) ? values.get(key) : null),
  setItem: (key, value) => { values.set(key, String(value)); },
  removeItem: key => { values.delete(key); }
 };
};

const certificates = {
 missing: null,
 insufficient: {kind: 'ielts_academic', overall: 6, sections: {reading: 6, listening: 6, writing: 6, speaking: 6}, takenOn: '2026-06-01'},
 expired: {kind: 'ielts_academic', overall: 7, sections: {reading: 7, listening: 7, writing: 7, speaking: 7}, takenOn: '2024-12-01'},
 met: {kind: 'ielts_academic', overall: 7, sections: {reading: 7, listening: 7, writing: 7, speaking: 7}, takenOn: '2026-06-01'},
 cambridge: {kind: 'cambridge_c1_advanced', overall: 180, sections: null, takenOn: '2026-03-01'}
};

const personas = [
 {
  id: 'grade-12',
  label: 'Afghan Grade 12 graduate',
  profile: {
   educationCountry: 'AF', credentialType: 'grade_12_general', completion: 'awarded',
   started: {calendar: 'solar_hijri', year: 1400}, ended: {calendar: 'solar_hijri', year: 1402},
   transcriptAvailable: true, graduationCertificateAvailable: true,
   qualificationInstitution: 'Ghazi High School', academicScore: {score: 85, scale: 100}
  },
  document: 'SYNTHETIC PERSONA RECORD\nDegree: secondary\nGPA: 3.6/4',
  language: 'missing',
  expects: {
   classification: 'secondary', completion: 'awarded', transcript: 'available', certificate: 'available',
   actions: ['request_institution_specific_recognition'],
   absent: ['ask_for_accepted_transcript_evidence', 'ask_for_accepted_graduation_evidence', 'ask_about_partial_study'],
   language: {status: 'unknown', reason: 'language_certificate_missing'}
  }
 },
 {
  id: 'class-14',
  label: 'Afghan Class 14 vocational graduate',
  profile: {
   educationCountry: 'AF', credentialType: 'class_14_vocational', completion: 'awarded',
   started: {calendar: 'solar_hijri', year: 1398}, ended: {calendar: 'solar_hijri', year: 1401},
   transcriptAvailable: false, graduationCertificateAvailable: true,
   qualificationInstitution: 'Kabul Technical Institute', qualificationProgramme: 'Electrical technology',
   academicScore: {score: 78, scale: 100}
  },
  certificate: certificates.insufficient,
  document: 'SYNTHETIC PERSONA RECORD\nDegree: secondary',
  language: 'insufficient',
  expects: {
   classification: 'technical_vocational', completion: 'awarded', transcript: 'missing', certificate: 'available',
   actions: ['ask_for_accepted_transcript_evidence', 'ask_about_vocational_progression', 'request_institution_specific_recognition'],
   absent: ['ask_for_accepted_graduation_evidence'],
   language: {status: 'not_met', reason: 'language_test_thresholds_not_met'}
  }
 },
 {
  id: 'interrupted',
  label: 'University student with interrupted education',
  profile: {
   educationCountry: 'AF', credentialType: 'bachelor', completion: 'interrupted',
   started: {calendar: 'gregorian', year: 2021}, ended: {calendar: 'gregorian', year: 2023},
   transcriptAvailable: true, graduationCertificateAvailable: false,
   qualificationInstitution: 'Kabul University', qualificationProgramme: 'Computer science'
  },
  certificate: certificates.expired,
  document: 'SYNTHETIC PERSONA RECORD\nDegree: bachelor',
  language: 'expired',
  expects: {
   classification: 'university_first_degree', completion: 'interrupted', assessment: 'interrupted',
   actions: ['ask_about_partial_study', 'ask_for_accepted_graduation_evidence', 'request_institution_specific_recognition'],
   absent: ['ask_for_accepted_transcript_evidence'],
   language: {status: 'not_met', reason: 'language_certificate_outside_cycle'}
  }
 },
 {
  id: 'no-transcripts',
  label: 'Graduate with unavailable transcripts',
  profile: {
   educationCountry: 'AF', credentialType: 'bachelor', completion: 'awarded',
   started: {calendar: 'gregorian', year: 2017}, ended: {calendar: 'gregorian', year: 2021},
   transcriptAvailable: false, graduationCertificateAvailable: true,
   qualificationInstitution: 'Herat University', qualificationProgramme: 'Economics'
  },
  certificate: certificates.met,
  document: 'SYNTHETIC PERSONA RECORD\nDegree: bachelor\nGPA: 3.2/4',
  language: 'met',
  expects: {
   classification: 'university_first_degree', completion: 'awarded', transcript: 'missing',
   actions: ['ask_for_accepted_transcript_evidence', 'request_institution_specific_recognition'],
   absent: ['ask_for_accepted_graduation_evidence', 'ask_about_partial_study'],
   language: {status: 'met', reason: 'language_test_thresholds_met'}
  }
 },
 {
  id: 'contradictory',
  label: 'Student with contradictory academic records',
  profile: {
   educationCountry: 'AF', credentialType: 'bachelor', completion: 'awarded',
   // The end year is before the start year: the record contradicts itself.
   started: {calendar: 'solar_hijri', year: 1405}, ended: {calendar: 'solar_hijri', year: 1400},
   transcriptAvailable: true, graduationCertificateAvailable: true,
   qualificationInstitution: 'Balkh University'
  },
  document: 'SYNTHETIC PERSONA RECORD\nDegree: master',
  language: 'missing',
  expects: {
   classification: 'university_first_degree', chronology: 'conflicting', assessment: 'conflicting',
   actions: ['resolve_academic_conflict', 'request_institution_specific_recognition'],
   absent: [],
   language: {status: 'unknown', reason: 'language_certificate_missing'}
  }
 },
 {
  id: 'disputed',
  label: 'Student with disputed documentary evidence',
  profile: {
   educationCountry: 'AF', credentialType: 'bachelor', completion: 'awarded',
   started: {calendar: 'gregorian', year: 2018}, ended: {calendar: 'gregorian', year: 2022},
   transcriptAvailable: true, graduationCertificateAvailable: true,
   qualificationInstitution: 'Nangarhar University'
  },
  certificate: certificates.met,
  // A second recording of the same test disagrees with the recorded one.
  document: 'SYNTHETIC PERSONA RECORD\nIELTS Academic: overall=7.5; listening=7.5; reading=7.5; writing=7.5; speaking=7.5',
  extraDocuments: ['SYNTHETIC PERSONA RECORD\nDegree: master', 'SYNTHETIC PERSONA RECORD\nDegree: bachelor'],
  dispute: true,
  language: 'conflicting',
  expects: {
   classification: 'university_first_degree',
   actions: ['resolve_academic_conflict', 'request_institution_specific_recognition'],
   absent: [],
   language: {status: 'met', reason: 'language_test_thresholds_met', conflict: true}
  }
 },
 {
  id: 'unknown-equivalency',
  label: 'Student with unknown international equivalency',
  profile: {
   educationCountry: 'AF', credentialType: 'master', completion: 'awarded',
   started: {calendar: 'gregorian', year: 2019}, ended: {calendar: 'gregorian', year: 2021},
   transcriptAvailable: true, graduationCertificateAvailable: true,
   qualificationInstitution: 'American University of Afghanistan', qualificationProgramme: 'Public policy',
   academicScore: {score: 3.7, scale: 4}
  },
  certificate: certificates.cambridge,
  document: 'SYNTHETIC PERSONA RECORD\nDegree: master\nGPA: 3.7/4',
  language: 'met',
  expects: {
   classification: 'university_postgraduate_degree', completion: 'awarded',
   equivalency: 'unknown',
   actions: ['request_institution_specific_recognition'],
   absent: ['resolve_academic_conflict', 'ask_for_accepted_transcript_evidence'],
   language: {status: 'met', reason: 'language_test_thresholds_met'}
  }
 }
];

function check(condition, persona, message) {
 if (!condition) throw Error(`[${persona.id}] ${message}`);
}

let base;
const call = async (persona, path, {method = 'GET', body, token = persona.uid} = {}) => {
 const response = await fetch(base + path, {
  method,
  headers: {authorization: 'Bearer ' + token, origin: 'http://127.0.0.1', 'content-type': 'application/json'},
  body: body === undefined ? undefined : JSON.stringify(body)
 });
 const payload = await response.json().catch(() => null);
 if (!response.ok) throw Error(`[${persona.id}] ${method} ${path} → ${response.status} ${JSON.stringify(payload)}`);
 return payload;
};

const planFor = (persona, evaluation) => buildAssessmentPlan({
 scholarshipId: SCHOLARSHIP,
 title: 'UBC International Scholars Program (2027 undergraduate entry)',
 sourceUrl: evaluation.results?.[0]?.source?.url ?? null,
 sourceDigest: evaluation.results?.[0]?.source?.digest ?? null,
 results: evaluation.results,
 summary: evaluation.summary,
 coverage: evaluation.coverage,
 evaluatedAt: new Date().toISOString(),
 qualificationActions: evaluation.qualificationActions,
 languageGuidance: evaluation.languageGuidance
});

async function runPersona(persona) {
 const uid = 'persona-' + persona.id;
 // Every request for this persona is authenticated as its own owner; the
 // personas must never share a profile or a document library.
 persona.uid = uid;
 // 1. Declared qualification and, when the scenario needs one, a certificate.
 const values = {...persona.profile};
 if (persona.certificate) values.languageCertificate = persona.certificate;
 await call(persona, '/api/profile', {method: 'PUT', body: {consent: true, values}});

 // 2. Upload, extract and review a document. A correction is exercised for the
 //    contradictory persona so the reader's history is part of the journey.
 const text = persona.document;
 const uploaded = await call(persona, '/api/documents', {
  method: 'POST',
  body: {consent: true, mime: 'text/plain', text, extractionMethod: 'utf8_text', requestId: randomUUID()}
 });
 const opened = await call(persona, '/api/documents/' + uploaded.id);
 check(opened.sha256 === uploaded.sha256, persona, 'the stored document keeps its digest');
 let reviewed = opened;
 if (opened.pending.length) {
  const decisions = Object.fromEntries(opened.pending.map(claim => [claim.id, {action: 'accept'}]));
  await call(persona, `/api/documents/${opened.id}/review`, {method: 'POST', body: {decisions}});
  reviewed = await call(persona, '/api/documents/' + opened.id);
  check(reviewed.reviewedAt, persona, 'the review is recorded');
  check(Array.isArray(reviewed.reviewHistory) && reviewed.reviewHistory.length === opened.pending.length, persona, 'review history is preserved');
 }

 for (const extra of persona.extraDocuments ?? []) {
  await call(persona, '/api/documents', {
   method: 'POST',
   body: {consent: true, mime: 'text/plain', text: extra, extractionMethod: 'utf8_text', requestId: randomUUID()}
  });
 }
 if (persona.dispute) {
  // A disputed field is a state the reader reaches after a contradiction; seed
  // it directly because no route may label a fact disputed on its own.
  const owner = documents.owner(uid);
  const row = documents.db.prepare('SELECT data FROM profiles WHERE owner=?').get(owner);
  const profile = JSON.parse(row.data);
  // The qualification interpreter reads the institution as an academic field;
  // marking it disputed is what a review conflict looks like to the engine.
  if (profile.qualificationInstitution) profile.qualificationInstitution.reviewStatus = 'disputed';
  documents.db.prepare('UPDATE profiles SET data=? WHERE owner=?').run(JSON.stringify(profile), owner);
 }

 // 3. Qualification interpretation and the reviewed guidance it produces.
 const qualification = await call(persona, '/api/qualification');
 check(qualification.contractVersion === 2, persona, 'qualification contract v2');
 check(qualification.qualification?.classification === persona.expects.classification, persona, 'classification ' + JSON.stringify(qualification.qualification?.classification));
 if (persona.expects.completion) check(qualification.qualification.completion === persona.expects.completion, persona, 'completion');
 if (persona.expects.chronology) check(qualification.qualification.chronology === persona.expects.chronology, persona, 'chronology');
 if (persona.expects.transcript) check(qualification.qualification.transcript === persona.expects.transcript, persona, 'transcript availability');
 if (persona.expects.certificate) check(qualification.qualification.graduationCertificate === persona.expects.certificate, persona, 'certificate availability');
 if (persona.expects.assessment) check(qualification.qualification.assessment === persona.expects.assessment, persona, 'assessment state');
 if (persona.expects.equivalency) check(qualification.qualification.equivalency === persona.expects.equivalency, persona, 'equivalency is not invented');
 const codes = qualification.actions.map(action => action.code);
 for (const code of persona.expects.actions) check(codes.includes(code), persona, 'missing action ' + code + ' in ' + codes.join(','));
 for (const code of persona.expects.absent) check(!codes.includes(code), persona, 'unexpected action ' + code);

 // 4. Language evidence.
 const language = await call(persona, '/api/language');
 check(language.evaluation.status === persona.expects.language.status, persona, 'language status ' + language.evaluation.status);
 check(language.evaluation.reason === persona.expects.language.reason, persona, 'language reason ' + language.evaluation.reason);
 if (persona.expects.language.conflict) check(language.conflicts.includes('languageCertificate'), persona, 'language conflict is reported');

 // 5. Scholarship assessment, including the reviewed guidance.
 const evaluation = await call(persona, '/api/evaluate', {method: 'POST', body: {scholarshipId: SCHOLARSHIP}});
 check(evaluation.qualification?.classification === persona.expects.classification, persona, 'evaluate returns the qualification');
 check(Array.isArray(evaluation.qualificationActions) && evaluation.qualificationActions.length > 0, persona, 'evaluate returns guidance');
 if (persona.certificate) check(evaluation.language?.status === persona.expects.language.status, persona, 'evaluate returns the language verdict');

 // 6. Durable plan on device A, pushed to the account.
 const deviceA = memory();
 const plan = planFor(persona, evaluation);
 check(!!plan, persona, 'plan builds from the evaluation');
 const guidanceSteps = plan.steps.filter(step => step.kind);
 check(guidanceSteps.length > 0, persona, 'guidance becomes plan steps');
 const saved = savePlan(deviceA, uid, plan);
 check(saved.ok, persona, 'the plan is saved on the device');
 const push = await syncPlans({storage: deviceA, accountId: uid, request: apiRequest(uid)});
 check(push.status === 'synced' && push.pushed === 1, persona, 'the plan is pushed: ' + push.status + '/' + push.pushed);

 // 7. A second device pulls the same plan and its guidance steps.
 const deviceB = memory();
 const pull = await syncPlans({storage: deviceB, accountId: uid, request: apiRequest(uid)});
 check(pull.status === 'synced' && pull.pulled === 1, persona, 'the second device pulls the plan');
 const entryB = loadPlans(deviceB, uid).entries[0];
 check(entryB?.record.plan.steps.length === plan.steps.length, persona, 'the second device has every step');
 check(entryB.record.plan.guidance.qualification + entryB.record.plan.guidance.language === guidanceSteps.length, persona, 'guidance counts survive the round trip');

 // 8. A completed guidance step crosses devices.
 const stepId = guidanceSteps[0].id;
 setPlanStep(deviceB, uid, SCHOLARSHIP, stepId, true);
 await syncPlans({storage: deviceB, accountId: uid, request: apiRequest(uid)});
 await syncPlans({storage: deviceA, accountId: uid, request: apiRequest(uid)});
 check(loadPlans(deviceA, uid).entries[0]?.record.done.includes(stepId), persona, 'the completion reaches the first device');

 // 9. Correcting the record reassesses the plan and reopens a resolved step.
 const actionCode = guidanceSteps[0].actionCode;
 const oldConditions = new Map(plan.steps.map(step => [step.id, step.condition ?? null]));
 const correction = persona.id === 'class-14'
  ? {transcriptAvailable: true}
  : persona.id === 'interrupted'
   ? {completion: 'awarded'}
   : persona.id === 'contradictory'
    ? {started: {calendar: 'solar_hijri', year: 1399}}
    : persona.id === 'grade-12'
     ? {completion: 'in_progress'}
     : persona.id === 'no-transcripts'
      ? {transcriptAvailable: true}
      : persona.id === 'disputed'
       ? {transcriptAvailable: false}
       : {completion: 'interrupted'};
 await call(persona, '/api/profile', {method: 'PUT', body: {consent: true, values: correction}});
 const reassessedEvaluation = await call(persona, '/api/evaluate', {method: 'POST', body: {scholarshipId: SCHOLARSHIP}});
 const reassessedPlan = planFor(persona, reassessedEvaluation);
 const updated = savePlan(deviceA, uid, reassessedPlan);
 check(updated.ok, persona, 'the reassessed plan is saved');
 const entryA = loadPlans(deviceA, uid).entries[0];
 check(entryA.record.plan.evaluatedAt === reassessedPlan.evaluatedAt, persona, 'the newer evaluation replaced the plan');
 check(entryA.record.previous, persona, 'the previous evaluation is kept for the delta');
 // A completion survives only while the step still means the same thing; a
 // changed or removed action reopens it, and a new action starts open.
 for (const id of entryA.record.done) {
  const step = entryA.record.plan.steps.find(candidate => candidate.id === id);
  check(!!step, persona, 'a completed step still exists');
  check((step.condition ?? null) === (oldConditions.get(id) ?? null), persona, 'a completed step kept its meaning');
 }
 for (const step of entryA.record.plan.steps) {
  if (!oldConditions.has(step.id)) check(!entryA.record.done.includes(step.id), persona, 'a new action does not start completed');
 }
 const reassessedCodes = reassessedEvaluation.qualificationActions.map(action => action.code);
 if (!reassessedCodes.includes(actionCode)) {
  check(!entryA.record.plan.steps.some(step => step.actionCode === actionCode && step.kind), persona, 'a resolved action leaves the plan');
 }
 check(Array.isArray(entryA.record.history) && entryA.record.history.some(entry => entry.kind === 'reassessed'), persona, 'the reassessment is in the history');

 // 10. Deleting on the second device is a tombstone the first device observes.
 const removed = removePlan(deviceB, uid, SCHOLARSHIP);
 check(removed.removed, persona, 'the plan is removed on the second device');
 const removal = await syncPlans({storage: deviceB, accountId: uid, request: apiRequest(uid)});
 check(removal.status === 'synced', persona, 'the deletion syncs');
 const observed = await syncPlans({storage: deviceA, accountId: uid, request: apiRequest(uid)});
 // The first device still had an unsent reassessment for this plan, so the
 // deletion is observed as a conflict on its own copy rather than as a
 // deletion of the student's work. Either way nothing is silently recreated.
 const keptEntries = loadPlans(deviceA, uid).entries;
 check(keptEntries.length === 1, persona, 'the first device keeps exactly one copy for review');
 const kept = keptEntries[0];
 check(kept.record.conflict?.field === 'deleted' || observed.dropped === 1, persona, 'the deletion is observed');
 check(observed.pushed === 0 || observed.conflicts >= 1, persona, 'the deletion is not overwritten');

 return {persona: persona.id, actions: codes.length, steps: guidanceSteps.length};
}

function apiRequest(uid) {
 return async (path, {method = 'GET', body} = {}) => {
  const response = await fetch(base + path, {
   method,
   headers: {authorization: 'Bearer ' + uid, origin: 'http://127.0.0.1', 'content-type': 'application/json'},
   body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.ok) {
   const code = ({401: 'signInRequired', 403: 'signInRequired', 409: 'conflictError', 429: 'limitError', 503: 'unavailableError'})[response.status] ?? 'error';
   throw Object.assign(Error('plan request failed'), {code, status: response.status});
  }
  return response.json();
 };
}

const results = [];
try {
 await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
 base = `http://127.0.0.1:${api.address().port}`;
 for (const persona of personas) results.push(await runPersona(persona));
 console.log(JSON.stringify({ok: true, personas: results}, null, 2));
} finally {
 await new Promise(resolve => api.close(resolve));
 documents.close();
 rmSync(dir, {recursive: true, force: true});
}
