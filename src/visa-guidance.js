// Informational only: never enters the scholarship eligibility evaluator.
// Source reviewed 2027-01-01: UKVI guidance; translations pending human review.
import {researchCopy} from './research-copy.js';
export const UK_VISA_GUIDANCE_URL='https://www.gov.uk/guidance/visa-brake-changes-to-the-uk-visa-system';
const ukStudyIds=new Set(['oxford-clarendon-exclusions','cambridge-jameel-phd','oxford-basij-rasikh-masters','chevening-2027','gates-cambridge-2027','mespom-2027']);
export function ukStudyVisaNotice(id,language='en'){
 if(!ukStudyIds.has(id))return null;
 const t=researchCopy[language]??researchCopy.en;
 return {text:t.ukStudentVisaWarning,label:t.ukStudentVisaSource,url:UK_VISA_GUIDANCE_URL};
}
export function appendUkStudyVisaNotice(parent,id,language='en'){
 const notice=ukStudyVisaNotice(id,language);if(!notice)return null;
 const block=parent.ownerDocument.createElement('p');block.className='uk-study-visa-notice';
 const link=parent.ownerDocument.createElement('a');link.href=notice.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=notice.label;
 block.append(notice.text,' ',link);parent.append(block);return block;
}
