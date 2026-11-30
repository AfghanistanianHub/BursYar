import {usableProfileFact} from './eligibility.js';

const ROOT = 'https://www.nuffic.nl/en/education-systems/afghanistan/';
const credentials = new Map([
 ['grade_12_general', ['secondary', 'primary-and-secondary-education']],
 ['grade_12_vocational', ['secondary_vocational', 'primary-and-secondary-education']],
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
 const assessment = interrupted ? 'interrupted' : chronology === 'conflicting' ? 'conflicting' : completion === 'awarded' && credential ? 'reported_award' : 'unknown';
 const score = value('academicScore');
 const reportedGrade = score?.scale === 100 && Number.isFinite(score.score) && score.score >= 0 && score.score <= 100
  ? {score:score.score, scale:100} : null;
 return {
  classification: credential?.[0] ?? 'unknown', assessment, chronology, reportedGrade,
  transcript: value('transcriptAvailable') === true ? 'available' : value('transcriptAvailable') === false ? 'missing' : 'unknown',
  equivalency: 'unknown',
  sourceUrl: ROOT + (credential?.[1] ?? 'educational-institutions-and-study-programmes'),
  gradeSourceUrl: reportedGrade ? ROOT + 'grades-and-study-results' : null,
  evidence: Object.fromEntries(['educationCountry','credentialType','completion','started','ended','academicScore','transcriptAvailable'].flatMap(field => {
   const fact = get(field);
   return fact ? [[field,{origin:fact.origin,claimIds:Array.isArray(fact.claimIds) ? [...fact.claimIds] : []}]] : [];
  }))
 };
}
