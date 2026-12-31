import {isLanguageCertificate,isLanguageWaiver,isGraduateOffer,isLanguageOfInstruction} from './language-qualification.js';

export const PROFILE_FIELDS=['degree','languageTest','academicHistory','languages','targetDegree','deferredOffer','continuingSameDegree','courseStart','testExpiry','academicScore','gpa','documents','applicationSubmitted','fullTimeEnrollment','languageExemption','educationCountry','credentialType','completion','started','ended','transcriptAvailable','graduationCertificateAvailable','qualificationInstitution','qualificationProgramme','languageCertificate','languageWaiver','graduateOffer','languageOfInstruction','certifiedTranslationAvailable','recordsUnavailable','transferCreditRequested'];
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const logicalKeys=(o,base)=>{const keys=Object.keys(o).sort().join(',');return keys===base||(keys===[...base.split(','),'testDate'].sort().join(',')&&date(o.testDate));};
const optionalDate=o=>!Object.prototype.hasOwnProperty.call(o,'testDate')||date(o.testDate);
export function validProfileValue(key,value){
 if(key==='languageCertificate')return isLanguageCertificate(value);
 if(key==='languageWaiver')return isLanguageWaiver(value);
 if(key==='graduateOffer')return isGraduateOffer(value);
 if(key==='languageOfInstruction')return isLanguageOfInstruction(value);
 if(key==='educationCountry')return value==='AF';
 if(key==='credentialType')return ['grade_12_general','grade_12_vocational','bachelor','bachelor_incomplete','medical_doctor','doctor_of_veterinary_medicine','master','class_14_vocational','foundation','bridging','transfer_credit'].includes(value);
 if(key==='completion')return ['awarded','in_progress','interrupted'].includes(value);
 if(['qualificationInstitution','qualificationProgramme'].includes(key))return typeof value==='string'&&value.trim().length>0&&value.length<=160;
 if(['transcriptAvailable','graduationCertificateAvailable','certifiedTranslationAvailable','recordsUnavailable','transferCreditRequested'].includes(key))return typeof value==='boolean';
 if(key==='started'||key==='ended')return !!value&&typeof value==='object'&&Object.keys(value).sort().join(',')==='calendar,year'&&['gregorian','solar_hijri'].includes(value.calendar)&&Number.isInteger(value.year)&&value.year>=1200&&value.year<=2200;
 if(key==='gpa')return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')==='gpa,scale'&&[4,5].includes(value.scale)&&typeof value.gpa==='number'&&Number.isFinite(value.gpa)&&value.gpa>=0&&value.gpa<=value.scale;
 if(key==='academicScore')return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')==='scale,score'&&Number.isFinite(value.score)&&Number.isFinite(value.scale)&&value.scale>0&&value.score>=0&&value.score<=value.scale;
 if(key==='documents')return Array.isArray(value)&&value.length<=4&&new Set(value).size===value.length&&value.every(v=>['transcripts','language_certificate','passport','recommendation'].includes(v));
 if(['fullTimeEnrollment','languageExemption'].includes(key))return typeof value==='boolean';
 if(key==='applicationSubmitted')return typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value.replace('Z','.000Z');
 if(key==='degree')return ['secondary','bachelor','master','doctorate'].includes(value);
 if(key==='targetDegree')return ['bachelor','master','doctorate'].includes(value);
 if(['deferredOffer','continuingSameDegree'].includes(key))return typeof value==='boolean';
 if(['courseStart','testExpiry'].includes(key))return date(value);
 if(['academicHistory','languages'].includes(key))return typeof value==='string'&&value.trim().length>0&&value.length<=(key==='languages'?300:1000);
 if(key==='languageTest'&&value?.test==='TOEFL iBT')return !!value&&typeof value==='object'&&!Array.isArray(value)&&logicalKeys(value,'overall,sections,test')&&Number.isInteger(value.overall)&&value.overall>=0&&value.overall<=120&&value.sections&&typeof value.sections==='object'&&!Array.isArray(value.sections)&&Object.keys(value.sections).sort().join(',')==='listening,reading,speaking,writing'&&Object.values(value.sections).every(n=>Number.isInteger(n)&&n>=0&&n<=30)&&optionalDate(value);
 if(key==='languageTest')return !!value&&typeof value==='object'&&!Array.isArray(value)&&logicalKeys(value,'bands,overall,test')&&!!value.bands&&typeof value.bands==='object'&&!Array.isArray(value.bands)&&Object.keys(value.bands).sort().join(',')==='listening,reading,speaking,writing'&&value.test==='IELTS Academic'&&['overall','listening','reading','writing','speaking'].every(k=>{const n=k==='overall'?value.overall:value.bands?.[k];return typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=9&&Number.isInteger(n*2);})&&optionalDate(value);
 return false;
}
export function manualProfileUpdates(values){
 if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).some(k=>!PROFILE_FIELDS.includes(k)))throw Error('Invalid profile fields');
 const updates={};
 for(const [key,value]of Object.entries(values)){
  if(value===null){updates[key]=null;continue;}
  if(!validProfileValue(key,value))throw Error('Invalid profile value');
  updates[key]={value:structuredClone(value),origin:'user_declared',verificationStatus:'not_verified',reviewStatus:'confirmed_by_user',claimIds:[]};
 }
 return updates;
}
