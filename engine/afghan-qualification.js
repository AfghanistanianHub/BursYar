import {usableProfileFact, uncertainFact} from './eligibility.js';

const ROOT = 'https://www.nuffic.nl/en/education-systems/afghanistan/';
const credentials = new Map([
 ['grade_12_general', ['secondary', 'primary-and-secondary-education']],
 ['grade_12_vocational', ['secondary_vocational', 'primary-and-secondary-education']],
 ['class_14_vocational', ['technical_vocational', 'secondary-vocational-education']],
 ['bachelor', ['university_first_degree', 'higher-education']],
 ['bachelor_incomplete', ['university_partial', 'higher-education']],
 ['medical_doctor', ['first_professional_degree', 'higher-education']],
 ['doctor_of_veterinary_medicine', ['first_professional_degree', 'higher-education']],
 ['master', ['university_postgraduate_degree', 'higher-education']],
 ['foundation', ['foundation_pathway', 'higher-education']],
 ['bridging', ['bridging_pathway', 'higher-education']],
 ['transfer_credit', ['transfer_credit_request', 'higher-education']]
]);
const professional = new Set(['medical_doctor','doctor_of_veterinary_medicine']);

export function interpretAfghanQualification(profile) {
 const get = field => usableProfileFact(profile, field);
 const value = field => get(field)?.value;
 if (value('educationCountry') !== 'AF') return null;
 const credentialFact = get('credentialType');
 const completionFact = get('completion');
 // An uncertain credential type or completion status is unknown here, not a
 // reported award; keep unconfirmed evidence out of authoritative conclusions.
 const credential = uncertainFact(credentialFact) ? undefined : credentials.get(value('credentialType'));
 const completion = uncertainFact(completionFact) ? undefined : value('completion');
 const from = value('started');
 const to = value('ended');
 const validYear = date => ['gregorian', 'solar_hijri'].includes(date?.calendar) && Number.isInteger(date.year) && date.year > 0;
 const comparable = validYear(from) && validYear(to) && from.calendar === to.calendar;
 const chronology = comparable ? (from.year > to.year ? 'conflicting' : 'ordered') : 'unknown';
 const interrupted = completion === 'interrupted';
 const partialAwardConflict = value('credentialType') === 'bachelor_incomplete' && completion === 'awarded';
 const assessment = chronology === 'conflicting' || partialAwardConflict ? 'conflicting' : interrupted ? 'interrupted' : completion === 'in_progress' ? 'in_progress' : completion === 'awarded' && credential ? 'reported_award' : 'unknown';
 const score = value('academicScore');
 const reportedGrade = Number.isFinite(score?.scale) && score.scale > 0 && Number.isFinite(score.score) && score.score >= 0 && score.score <= score.scale
  ? {score:score.score, scale:score.scale} : null;
 const availability = field => value(field) === true ? 'available' : value(field) === false ? 'missing' : 'unknown';
 const fields = ['educationCountry','credentialType','completion','started','ended','academicScore','transcriptAvailable','graduationCertificateAvailable','certifiedTranslationAvailable','recordsUnavailable','transferCreditRequested','qualificationInstitution','qualificationProgramme'];
 const conflicts = fields.filter(field => {
  const fact = profile?.[field];
  return ['disputed','conflicting'].includes(fact?.reviewStatus) || ['disputed','conflicting'].includes(fact?.verificationStatus) || fact?.contradicted === true || fact?.conflicting === true || (Array.isArray(fact?.conflicts) && fact.conflicts.length > 0);
 });
 if (partialAwardConflict) conflicts.push('credentialType','completion');
 const classification = credential?.[0] ?? 'unknown';
 const sourceUrl = ROOT + (credential?.[1] ?? 'educational-institutions-and-study-programmes');
 const pathwayCodes = classification === 'technical_vocational'
  ? ['profession_oriented_higher_education','institution_specific_recognition']
  : classification === 'foundation_pathway' ? ['foundation_completion_review','progression_requirements']
  : classification === 'bridging_pathway' ? ['bridging_completion_review','progression_requirements']
  : classification === 'transfer_credit_request' ? ['transfer_credit_review','institution_specific_recognition']
  : ['interrupted','in_progress'].includes(assessment) ? ['partial_study_review','transfer_credit_review','foundation_or_bridging_review']
  : [];
 return {
  contractVersion: 2,
  intelligenceVersion: 3,
  institution: value('qualificationInstitution') ?? null,
  programme: value('qualificationProgramme') ?? null,
  attendance: {started:from ?? null, ended:to ?? null},
  completion: completion ?? 'unknown',
  graduationCertificate: availability('graduationCertificateAvailable'),
  conflicts,
  classification, assessment, chronology, reportedGrade,
  transcript: availability('transcriptAvailable'),
  certifiedTranslation: availability('certifiedTranslationAvailable'),
  recordsUnavailable: value('recordsUnavailable') === true ? 'reported' : value('recordsUnavailable') === false ? 'not_reported' : 'unknown',
  transferCreditRequested: value('transferCreditRequested') === true ? 'reported' : value('transferCreditRequested') === false ? 'not_reported' : 'unknown',
  equivalency: 'unknown',
  recognition: {
   academicAdmission: credential ? 'receiving_institution_decides' : 'unknown',
   credentialRecognition: 'unknown',
   professionalLicensing: professional.has(value('credentialType')) ? 'receiving_regulator_decides' : 'not_applicable'
  },
  pathways: pathwayCodes,
  sourceUrl,
  gradeSourceUrl: reportedGrade?.scale === 100 ? ROOT + 'grades-and-study-results' : null,
  evidence: Object.fromEntries(fields.flatMap(field => {
   const fact = get(field) ?? (conflicts.includes(field) ? profile[field] : null);
   return fact ? [[field,{origin:fact.origin,claimIds:Array.isArray(fact.claimIds) ? [...fact.claimIds] : [],reviewStatus:fact.reviewStatus ?? null,verificationStatus:fact.verificationStatus ?? null,used:!!get(field),...(fact.uncertain===true?{uncertain:true}:{})}]] : [];
  }))
 };
}

export function qualificationActions(qualification) {
 if (!qualification) return [];
 const make = (code, requiredEvidence, reassessWhen, sourceUrl=qualification.sourceUrl, extra={}) => ({
  code, requiredEvidence, reassessWhen, sourceUrl, status:'unknown',
  barrier:code,
  action:'Ask the receiving institution or authority for a written decision before relying on this route.',
  alternatives:[],
  dependencies:[],
  uncertainty:'unknown',
  ...extra
 });
 return [
  ...(qualification.conflicts.length || qualification.chronology === 'conflicting' ? [make('resolve_academic_conflict','original_records_and_issuer_confirmation','conflict_reviewed')] : []),
  ...(qualification.graduationCertificate === 'missing' ? [make('ask_for_accepted_graduation_evidence','graduation_certificate_or_written_admissions_response','evidence_received')] : []),
  ...(qualification.transcript === 'missing' ? [make('ask_for_accepted_transcript_evidence','transcript_or_written_admissions_response','evidence_received')] : []),
  ...(['interrupted','in_progress'].includes(qualification.completion) ? [make('ask_about_partial_study','completed_coursework_and_attendance_records','institution_reviews_partial_study')] : []),
  ...(qualification.classification==='technical_vocational' ? [make('ask_about_vocational_progression','class_14_diploma_and_programme_entry_requirements','receiving_institution_responds')] : []),
  ...(qualification.classification==='first_professional_degree' ? [make('check_professional_recognition','degree_transcript_and_receiving_regulator_requirements','receiving_regulator_responds')] : []),
  ...(qualification.certifiedTranslation === 'missing' ? [make('obtain_certified_translation','certified_translation_of_academic_documents','certified_translation_received',ROOT+'grades-and-study-results')] : []),
  ...(qualification.recordsUnavailable === 'reported' ? [make('request_alternative_record_evidence','written_explanation_and_any_available_official_records','institution_reviews_alternative_evidence',ROOT+'grades-and-study-results')] : []),
  ...(qualification.classification==='foundation_pathway' ? [make('verify_foundation_pathway','foundation_programme_completion_and_progression_requirements','receiving_institution_responds',ROOT+'higher-education')] : []),
  ...(qualification.classification==='bridging_pathway' ? [make('verify_bridging_pathway','bridging_programme_completion_and_progression_requirements','receiving_institution_responds',ROOT+'higher-education')] : []),
  ...(qualification.classification==='transfer_credit_request' ? [make('verify_transfer_credit','course_descriptions_results_and_receiving_institution_policy','receiving_institution_responds',ROOT+'higher-education')] : []),
  ...(qualification.classification==='transfer_credit_request' || qualification.transferCreditRequested==='reported' ? [make('ask_about_transfer_credit','course_descriptions_results_and_receiving_institution_policy','receiving_institution_responds',ROOT+'higher-education')] : []),
  ...(qualification.classification==='unknown' ? [make('clarify_credential_type','original_credential_and_transcript','credential_type_reviewed')] : []),
  make('request_institution_specific_recognition','written_decision_for_selected_programme','receiving_institution_responds')
 ];
}
