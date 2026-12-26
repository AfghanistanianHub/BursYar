// No answers are sent to the API or persisted. Availability never proves eligibility.
import jsonLogic from 'json-logic-js';
import {glossary} from './glossary.js';
const missingDocumentRule = {and:[
  {'===':[{var:'required'},true]},
  {in:[{var:'kind'},['transcripts','language_test','travel_document']]},
  {'===':[{var:'availability'},'unavailable']}
]};

export function findBarriers(criteria, answers = {}) {
  return criteria.map(c=>{
    const missing = jsonLogic.apply(missingDocumentRule,{required:c.required,kind:c.kind,availability:answers[c.kind]});
    return {criterionId:c.id,status:missing?'potential mismatch':'cannot determine',action:missing?'Ask the institution whether this requirement applies and which alternatives it explicitly accepts.':'Verify the exact requirement with the institution. Availability alone does not establish eligibility.'};
  });
}
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const barrierLabels={
 en:{mismatch:glossary.potentialMismatch.en,unknown:glossary.cannotDetermine.en,ask:'Ask the institution whether this requirement applies and which alternatives it explicitly accepts.',verify:'Verify the exact requirement with the institution. Availability alone does not establish eligibility.'},
 fa:{mismatch:glossary.potentialMismatch.fa,unknown:glossary.cannotDetermine.fa,ask:'از مؤسسه بپرسید آیا این شرط شامل شما می‌شود و کدام اسناد جایگزین را صریحاً می‌پذیرد.',verify:'شرط دقیق را از مؤسسه تأیید کنید. موجود بودن سند به‌تنهایی واجد شرایط بودن را ثابت نمی‌کند.'},
 ps:{mismatch:glossary.potentialMismatch.ps,unknown:glossary.cannotDetermine.ps,ask:'له ادارې وپوښتئ چې دا شرط پر تاسو پلي کېږي او کوم بدیل اسناد په څرګند ډول مني.',verify:'دقیق شرط له ادارې تایید کړئ. یوازې د سند شتون د شرایطو پوره کول نه ثابتوي.'}
};
export const assessmentActionText={
 en:{keep_evidence:'Keep the documented evidence; the institution still makes the admission decision.',ask_alternative:'Ask the institution whether an explicitly documented alternative applies to this requirement.',use_documented_alternative:'Use only the documented alternative cited with this requirement.',verify_requirement:'Verify the exact requirement with the institution. Availability alone does not establish eligibility.'},
 fa:{keep_evidence:'مدرک مستند را نگه دارید؛ تصمیم نهایی با مؤسسه است.',ask_alternative:'از مؤسسه بپرسید آیا جایگزین صریحاً مستند برای این شرط وجود دارد.',use_documented_alternative:'فقط از جایگزین مستند ذکرشده برای این شرط استفاده کنید.',verify_requirement:'شرط دقیق را از مؤسسه تأیید کنید. موجود بودن سند به‌تنهایی واجد شرایط بودن را ثابت نمی‌کند.'},
 ps:{keep_evidence:'مستند ثبوت وساتئ؛ وروستۍ پرېکړه د ادارې ده.',ask_alternative:'له ادارې وپوښتئ چې ایا د دې شرط لپاره په څرګند ډول مستند بدیل شته.',use_documented_alternative:'یوازې له هغه مستند بدیل څخه کار واخلئ چې له دې شرط سره یاد شوی.',verify_requirement:'دقیق شرط له ادارې تایید کړئ. یوازې د سند شتون د شرایطو پوره کول نه ثابتوي.'}
};
// Maps deterministic assessment results to barrier guidance. Statuses never
// promise admission; alternatives are cited only when explicitly curated.
export function assessBarriers(results,{alternatives={}}={}){
 if(!Array.isArray(results))throw new TypeError('Invalid assessment results');
 return results.map(r=>{
  const id=r?.requirementId??'invalid';
  const excerpt=r?.source?.excerpt??null,url=r?.source?.url??null;
  if(r?.status==='met')return {requirementId:id,status:'appears to meet',actionCode:'keep_evidence',detail:null,evidence:{excerpt,url},documentedAlternative:null};
  if(r?.status==='not_met'){
   // Caller-supplied alternatives are untrusted. Text + URL are not proof
   // that an official institution accepts an alternative. Until a separate,
   // server-owned curator/official-source verification pipeline supplies an
   // authenticated provenance decision, fail closed rather than recommend it.
   // Deliberately ignore alternatives[id], including forged verification flags.
   return {requirementId:id,status:'potential mismatch',actionCode:'ask_alternative',detail:excerpt,evidence:{excerpt,url},documentedAlternative:null};
  }
  return {requirementId:id,status:'cannot determine',actionCode:'verify_requirement',detail:excerpt,evidence:{excerpt,url},documentedAlternative:null};
 });
}
export function barrierText(result,language='en'){
 const t=barrierLabels[language]||barrierLabels.en,a=assessmentActionText[language]||assessmentActionText.en;
 if(result?.actionCode&&a[result.actionCode]){
  const status=result.status==='appears to meet'?(glossary.appearsToMeet[language]||glossary.appearsToMeet.en):result.status==='potential mismatch'?t.mismatch:t.unknown;
  return {status,action:a[result.actionCode]};
 }
 const mismatch=result.status==='potential mismatch';return {status:mismatch?t.mismatch:t.unknown,action:mismatch?t.ask:t.verify};
}

const SAFE_ID = /[^a-zA-Z0-9_-]+/g;
const safeId = (...parts) => parts.map(part => String(part ?? 'unknown').replace(SAFE_ID, '_').slice(0, 80)).join(':');
const httpsUrl = value => {
 try {
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
 } catch {
  return null;
 }
};
const text = (value, fallback) => typeof value === 'string' && value.trim() ? value.trim().slice(0, 600) : fallback;

// Turns language, qualification and reviewed-requirement gaps into one
// source-grounded action list. Every action keeps its uncertainty and the
// condition that would justify reassessment. A stable recordStepId lets the
// account plan store map the action without treating it as an application.
export function buildPathfinderPlan({language, languageGuidance, qualificationActions: qualificationSteps, results}={}) {
 const actions=[];
 if (language && language.status!=='met') {
  const guidance=languageGuidance??{};
  const id=safeId('language',language.policyId,language.reason);
  actions.push({
   id,
   domain:'language',
   barrier:text(language.reason,'language_requirement_unresolved'),
   status:language.status,
   source:{url:httpsUrl(language.source?.url),excerpt:text(language.source?.excerpt,null)},
   requiredEvidence:text(guidance.requiredEvidence,'The official test result or a written institution decision.'),
   nextAction:text(guidance.action,'Ask the institution which language evidence or route it accepts for this programme.'),
   alternatives:Array.isArray(guidance.alternatives)?guidance.alternatives.map(item=>({kind:text(item.kind,'alternative'),sourceUrl:httpsUrl(item.sourceUrl),dependency:text(item.dependency,'Institution confirmation is required.')})):[],
   dependencies:Array.isArray(guidance.dependencies)?guidance.dependencies.map(item=>text(item,null)).filter(Boolean):[],
   uncertainty:text(language.uncertainty,'unknown'),
   reassessWhen:text(guidance.reassessWhen,'A usable result or written institution decision is available.'),
   // The account plan identifies a language step by its barrier alone
   // (guidanceSteps in assessment-plan.js), so the same reviewed action keeps
   // one stable id even when the policy changes institution.
   recordStepId:safeId('language',language.reason)
  });
 }
 for (const step of Array.isArray(qualificationSteps)?qualificationSteps:[]) {
  if (!step || typeof step!=='object' || !step.code) continue;
  const id=safeId('qualification',step.code);
  actions.push({
   id,
   domain:'qualification',
   barrier:text(step.barrier??step.code,step.code),
   status:step.status==='met'?'met':'unknown',
   source:{url:httpsUrl(step.sourceUrl),excerpt:null},
   requiredEvidence:text(step.requiredEvidence,'Original academic records and a written institution decision.'),
   nextAction:text(step.action,'Ask the receiving institution or authority for a written decision before relying on this route.'),
   alternatives:(Array.isArray(step.alternatives)?step.alternatives:[]).map(item=>({kind:text(item.kind,'alternative'),sourceUrl:httpsUrl(item.sourceUrl),dependency:text(item.dependency,'Institution confirmation is required.')})),
   dependencies:Array.isArray(step.dependencies)?step.dependencies.map(item=>text(item,null)).filter(Boolean):[],
   uncertainty:text(step.uncertainty,'unknown'),
   reassessWhen:text(step.reassessWhen,'A written institution decision or additional evidence is available.'),
   recordStepId:safeId('qualification',step.code)
  });
 }
 for (const result of Array.isArray(results)?results:[]) {
  if (!result || result.status==='met') continue;
  const id=safeId('requirement',result.requirementId,result.reason);
  actions.push({
   id,
   domain:'scholarship_requirement',
   barrier:text(result.reason,'reviewed_requirement_unresolved'),
   status:result.status==='not_met'?'not_met':'unknown',
   source:{url:httpsUrl(result.source?.url),excerpt:text(result.source?.excerpt,null)},
   requiredEvidence:text(result.document?`Official evidence for ${result.document}.`:'The evidence named by the reviewed requirement.','The evidence named by the reviewed requirement.'),
   nextAction:'Ask the funding office to confirm the exact requirement and any documented alternative before relying on this assessment.',
   alternatives:[],
   dependencies:['Funding office confirmation'],
   uncertainty:'unknown',
   reassessWhen:'The funding office confirms the requirement or the missing evidence is available.',
   recordStepId:safeId('requirement',result.requirementId,result.reason)
  });
 }
 const deduplicated=new Map();
 for(const action of actions){
  const key=action.recordStepId;
  const previous=deduplicated.get(key);
  if(previous && JSON.stringify(previous)!==JSON.stringify(action)) throw new Error('Conflicting PathFinder actions share a durable step identifier');
  if(!previous)deduplicated.set(key,action);
 }
 return {version:1,actions:[...deduplicated.values()],ownership:{frontend:'Freebuff',accountPersistence:'Freebuff',intelligence:'BursYar intelligence workstream'},requiresHumanReview:true,awardGuaranteed:false};
}
