import {usableProfileFact} from './eligibility.js';

const ROOT = 'https://www.nuffic.nl/en/education-systems/afghanistan/';
const credentials = new Map([
 ['grade_12_general', ['secondary', 'primary-and-secondary-education']],
 ['grade_12_vocational', ['secondary_vocational', 'primary-and-secondary-education']],
 ['class_14_vocational', ['technical_vocational', 'secondary-vocational-education']],
 ['bachelor', ['university_first_degree', 'higher-education']],
 ['medical_doctor', ['first_professional_degree', 'higher-education']],
 ['doctor_of_veterinary_medicine', ['first_professional_degree', 'higher-education']],
 ['master', ['university_postgraduate_degree', 'higher-education']]
]);

// Consume reviewed facts. A qualification type describes the original system;
// the receiving university still has to recognize the individual credential.
export function interpretAfghanQualification(profile) {
 const get = field => usableProfileFact(profile, field);
 const value = field => get(field)?.value;
 if (value('educationCountry') !== 'AF') return null;
 const credential = credentials.get(value('credentialType'));
 const completion = value('completion');
 const from = value('started');
 const to = value('ended');
 const validYear = date => ['gregorian', 'solar_hijri'].includes(date?.calendar) && Number.isInteger(date.year) && date.year > 0;
 const comparable = validYear(from) && validYear(to) && from.calendar === to.calendar;
 const chronology = comparable ? (from.year > to.year ? 'conflicting' : 'ordered') : 'unknown';
 const interrupted = completion === 'interrupted';
 const assessment = chronology === 'conflicting' ? 'conflicting' : interrupted ? 'interrupted' : completion === 'in_progress' ? 'in_progress' : completion === 'awarded' && credential ? 'reported_award' : 'unknown';
 const score = value('academicScore');
 const reportedGrade = Number.isFinite(score?.scale) && score.scale > 0 && Number.isFinite(score.score) && score.score >= 0 && score.score <= score.scale
  ? {score:score.score, scale:score.scale} : null;
 const availability = field => value(field) === true ? 'available' : value(field) === false ? 'missing' : 'unknown';
 const fields = ['educationCountry','credentialType','completion','started','ended','academicScore','transcriptAvailable','graduationCertificateAvailable','qualificationInstitution','qualificationProgramme'];
 const conflicts = fields.filter(field => {
  const fact = profile?.[field];
  return ['disputed','conflicting'].includes(fact?.reviewStatus) || ['disputed','conflicting'].includes(fact?.verificationStatus) || fact?.contradicted === true || fact?.conflicting === true || (Array.isArray(fact?.conflicts) && fact.conflicts.length > 0);
 });
 return {
  contractVersion: 2,
  institution: value('qualificationInstitution') ?? null,
  programme: value('qualificationProgramme') ?? null,
  attendance: {started:from ?? null, ended:to ?? null},
  completion: completion ?? 'unknown',
  graduationCertificate: availability('graduationCertificateAvailable'),
  conflicts,
  classification: credential?.[0] ?? 'unknown', assessment, chronology, reportedGrade,
  transcript: availability('transcriptAvailable'),
  equivalency: 'unknown',
  sourceUrl: ROOT + (credential?.[1] ?? 'educational-institutions-and-study-programmes'),
  gradeSourceUrl: reportedGrade?.scale === 100 ? ROOT + 'grades-and-study-results' : null,
  evidence: Object.fromEntries(fields.flatMap(field => {
   const fact = get(field) ?? (conflicts.includes(field) ? profile[field] : null);
   return fact ? [[field,{origin:fact.origin,claimIds:Array.isArray(fact.claimIds) ? [...fact.claimIds] : [],reviewStatus:fact.reviewStatus ?? null,verificationStatus:fact.verificationStatus ?? null,used:!!get(field)}]] : [];
  }))
 };
}

// These actions request evidence or confirmation. The linked source describes
// the qualification system; only the receiving institution confirms acceptance.
export function qualificationActions(qualification) {
 if (!qualification) return [];
 const make = (code, requiredEvidence, reassessWhen) => ({code, requiredEvidence, reassessWhen, sourceUrl:qualification.sourceUrl, status:'unknown'});
 return [
  ...(qualification.conflicts.length || qualification.chronology === 'conflicting' ? [make('resolve_academic_conflict','original_records_and_issuer_confirmation','conflict_reviewed')] : []),
  ...(qualification.graduationCertificate === 'missing' ? [make('ask_for_accepted_graduation_evidence','graduation_certificate_or_written_admissions_response','evidence_received')] : []),
  ...(qualification.transcript === 'missing' ? [make('ask_for_accepted_transcript_evidence','transcript_or_written_admissions_response','evidence_received')] : []),
  ...(['interrupted','in_progress'].includes(qualification.completion) ? [make('ask_about_partial_study','completed_coursework_and_attendance_records','institution_reviews_partial_study')] : []),
  ...(qualification.classification==='technical_vocational' ? [make('ask_about_vocational_progression','class_14_diploma_and_programme_entry_requirements','receiving_institution_responds')] : []),
  ...(qualification.classification==='first_professional_degree' ? [make('check_professional_recognition','degree_transcript_and_receiving_regulator_requirements','receiving_regulator_responds')] : []),
  make('request_institution_specific_recognition','written_decision_for_selected_programme','receiving_institution_responds')
 ];
}
