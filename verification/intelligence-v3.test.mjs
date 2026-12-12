import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {
 evaluateUbcLanguage,evaluateEthLanguage,evaluateOxfordLanguage,evaluateLanguagePolicy,
 languageCertificateState,isGraduateOffer,isLanguageWaiver,isLanguageOfInstruction,
 OXFORD_LANGUAGE_SOURCE,ETH_LANGUAGE_SOURCE
} from '../engine/language-qualification.js';
import {interpretAfghanQualification,qualificationActions} from '../engine/afghan-qualification.js';
import {defaultCatalog,intelligenceExpansion,ethEsop2027,reviewedExpansion} from '../engine/default-catalog.js';
import {createScholarshipCatalog,evaluateReviewedScholarship} from '../engine/deterministic.js';
import {buildPathfinderPlan,barrierText,assessBarriers} from '../src/pathfinder.js';

const asOf='2026-11-30';
const now=Date.parse('2026-11-30T12:00:00Z');
const parts=(reading,listening,writing,speaking)=>({reading,listening,writing,speaking});
const certificate=(kind,overall,sections,takenOn='2026-01-01')=>({kind,overall,sections,takenOn});
const ielts=certificate('ielts_academic',6.5,parts(7,7,6,6));
const fact=(value,extra={})=>({origin:'document_extracted',value,claimIds:['synthetic-claim'],...extra});
const trusted=(value,extra={})=>({origin:'issuer_verified',value,claimIds:['issuer-decision'],...extra});
const offer=(extra={})=>({institution:'University of Oxford',programme:'Synthetic MSc',intake:'2027/28',level:'postgraduate',englishCondition:true,englishLevel:'standard',status:'conditional',issuedOn:'2026-10-01',...extra});
const waiver=(extra={})=>({institution:'University of British Columbia',programme:'Synthetic programme',intake:'2027/28',scope:'english',approvedOn:'2026-10-01',...extra});
const instruction=(extra={})=>({institution:'Kabul University',country:'Afghanistan',language:'English',level:'bachelor',entireProgramme:true,officiallyConfirmed:true,...extra});
const oxfordContext={institution:'University of Oxford',programme:'Synthetic MSc',intake:'2027/28',courseStartDate:'2027-10-01'};
const ubcContext={institution:'University of British Columbia',programme:'Synthetic programme',intake:'2027/28',courseStartDate:'2027-09-01'};
const catalogue=createScholarshipCatalog(defaultCatalog,{now:()=>now});

test('incomplete Afghan records preserve original scores and request only evidenced next steps',()=>{
 const profile={educationCountry:fact('AF'),credentialType:fact('bachelor'),completion:fact('interrupted'),started:fact({calendar:'solar_hijri',year:1400}),ended:fact({calendar:'gregorian',year:2024}),academicScore:fact({score:18,scale:20}),transcriptAvailable:fact(false),graduationCertificateAvailable:fact(false),certifiedTranslationAvailable:fact(false),recordsUnavailable:fact(true),transferCreditRequested:fact(true)};
 const q=interpretAfghanQualification(profile);
 assert.equal(q.intelligenceVersion,3);
 assert.equal(q.equivalency,'unknown');
 assert.equal(q.reportedGrade.score,18);
 assert.equal(q.reportedGrade.scale,20);
 assert.equal(q.certifiedTranslation,'missing');
 assert.equal(q.recordsUnavailable,'reported');
 assert.ok(q.pathways.includes('transfer_credit_review'));
 const codes=qualificationActions(q).map(a=>a.code);
 assert.ok(codes.includes('obtain_certified_translation'));
 assert.ok(codes.includes('request_alternative_record_evidence'));
 assert.ok(codes.includes('ask_about_transfer_credit'));
 assert.ok(codes.includes('request_institution_specific_recognition'));
});

test('contradictory and disputed academic evidence stays conflicting, never a false exclusion',()=>{
 const profile={educationCountry:fact('AF'),credentialType:fact('bachelor'),completion:fact('awarded',{reviewStatus:'disputed'}),started:fact({calendar:'gregorian',year:2025}),ended:fact({calendar:'gregorian',year:2020})};
 const q=interpretAfghanQualification(profile);
 assert.equal(q.assessment,'conflicting');
 assert.equal(q.equivalency,'unknown');
 assert.ok(q.conflicts.includes('completion'));
 assert.equal(q.evidence.completion.used,false);
 assert.ok(qualificationActions(q).some(a=>a.code==='resolve_academic_conflict'));
});

test('foundation, bridging and transfer-credit credentials receive distinct pathway actions',()=>{
 for(const [type,code,classification] of [['foundation','verify_foundation_pathway','foundation_pathway'],['bridging','verify_bridging_pathway','bridging_pathway'],['transfer_credit','verify_transfer_credit','transfer_credit_request']]){
  const q=interpretAfghanQualification({educationCountry:fact('AF'),credentialType:fact(type),completion:fact('awarded')});
  assert.equal(q.classification,classification);
  assert.equal(q.equivalency,'unknown');
  assert.ok(qualificationActions(q).some(a=>a.code===code));
 }
});

test('professional degrees separate academic admission, recognition and licensing',()=>{
 for(const type of ['medical_doctor','doctor_of_veterinary_medicine']){
  const q=interpretAfghanQualification({educationCountry:fact('AF'),credentialType:fact(type),completion:fact('awarded')});
  assert.equal(q.recognition.academicAdmission,'receiving_institution_decides');
  assert.equal(q.recognition.credentialRecognition,'unknown');
  assert.equal(q.recognition.professionalLicensing,'receiving_regulator_decides');
  assert.ok(qualificationActions(q).some(a=>a.code==='check_professional_recognition'));
 }
});

test('unsupported credential type cannot acquire equivalency or a false rejection',()=>{
 const q=interpretAfghanQualification({educationCountry:fact('AF'),credentialType:fact('synthetic_unknown'),completion:fact('awarded')});
 assert.equal(q.classification,'unknown');
 assert.equal(q.equivalency,'unknown');
 assert.ok(qualificationActions(q).some(a=>a.code==='clarify_credential_type'));
});

test('language score shortfall is route-specific and preserves the scholarship verdict',()=>{
 const profile={languageCertificate:fact(certificate('ielts_academic',6.5,parts(7,7,6,5.5)))};
 const result=evaluateUbcLanguage(profile,{asOf});
 assert.equal(result.status,'not_met');
 assert.equal(result.reported.overall,6.5);
 assert.equal(result.reported.sections.speaking,5.5);
 assert.equal(result.scoringScale,'IELTS Academic 0-9, half-band');
});

test('expired, future and disputed certificates produce distinct uncertainty states',()=>{
 assert.equal(languageCertificateState({languageCertificate:fact(certificate('ielts_academic',6.5,parts(6.5,6.5,6.5,6.5),'2024-12-31'))},{asOf}).state,'usable');
 assert.equal(languageCertificateState({languageCertificate:fact(certificate('ielts_academic',6.5,parts(6.5,6.5,6.5,6.5),'2027-01-01'))},{asOf}).state,'future');
 assert.equal(languageCertificateState({languageCertificate:fact(ielts,{reviewStatus:'disputed'})},{asOf}).state,'unresolved');
 assert.equal(languageCertificateState({},{asOf}).state,'missing');
 assert.equal(evaluateUbcLanguage({languageCertificate:fact(certificate('ielts_academic',6.5,parts(6.5,6.5,6.5,6.5),'2024-12-31'))},{asOf}).status,'not_met');
});

test('an unsupported self-declared exemption never establishes language compliance',()=>{
 assert.equal(evaluateUbcLanguage({languageExemption:fact(true)},{asOf}).status,'unknown');
 assert.equal(evaluateEthLanguage({languageOfInstruction:fact(instruction())},{asOf}).status,'unknown');
 assert.equal(evaluateEthLanguage({languageOfInstruction:fact(instruction(),{reviewStatus:'disputed'})},{asOf}).status,'unknown');
});

test('institution-approved waivers require issuer evidence and remain scoped to the institution',()=>{
 assert.equal(evaluateUbcLanguage({languageWaiver:fact(waiver())},{asOf}).status,'unknown');
 const approved=evaluateUbcLanguage({languageWaiver:trusted(waiver())},{asOf,assessmentContext:ubcContext});
 assert.equal(approved.status,'met');
 assert.equal(approved.reason,'institution_language_waiver_approved');
 assert.equal(approved.uncertainty,'institution_decision_recorded');
 assert.equal(evaluateUbcLanguage({languageWaiver:trusted(waiver({institution:'Another University'}))},{asOf,assessmentContext:ubcContext}).status,'unknown');
 assert.equal(evaluateUbcLanguage({languageWaiver:trusted(waiver())},{asOf,assessmentContext:{...ubcContext,programme:'Different programme'}}).status,'unknown');
 assert.equal(evaluateUbcLanguage({languageWaiver:trusted(waiver())},{asOf,assessmentContext:{...ubcContext,intake:'2028/29'}}).status,'unknown');
 assert.equal(evaluateUbcLanguage({languageWaiver:trusted(waiver())},{asOf,assessmentContext:{...ubcContext,intake:null}}).status,'unknown');
 assert.equal(evaluateUbcLanguage({languageWaiver:trusted(waiver())},{asOf:'2026-12-14'}).status,'unknown');
});

test('trusted graduate offers drive Oxford pre-sessional guidance without inventing a waiver',()=>{
 const profile={graduateOffer:trusted(offer()),languageCertificate:fact(ielts)};
 const standard=evaluateOxfordLanguage(profile,{asOf,assessmentContext:oxfordContext});
 assert.equal(standard.status,'unknown');
 assert.equal(standard.reason,'oxford_presessional_route_conditional');
 assert.equal(standard.source.url,OXFORD_LANGUAGE_SOURCE);
 const higher=evaluateOxfordLanguage({...profile,graduateOffer:trusted(offer({englishLevel:'higher'}))},{asOf,assessmentContext:oxfordContext});
 assert.equal(higher.status,'unknown');
 assert.equal(higher.reason,'oxford_presessional_route_not_available');
 const tooLow=evaluateOxfordLanguage({...profile,graduateOffer:trusted(offer({englishLevel:'higher'})),languageCertificate:fact(certificate('ielts_academic',6.5,parts(5.5,5.5,7.5,7.5)))},{asOf,assessmentContext:oxfordContext});
 assert.equal(tooLow.status,'unknown');
 assert.equal(tooLow.reason,'oxford_presessional_route_not_available');
 const noCondition=evaluateOxfordLanguage({graduateOffer:trusted(offer({englishCondition:false,englishLevel:'not_applicable',status:'unconditional'}))},{asOf,assessmentContext:oxfordContext});
 assert.equal(noCondition.status,'met');
 assert.equal(noCondition.reason,'graduate_offer_has_no_english_condition');
 assert.equal(evaluateOxfordLanguage({graduateOffer:fact(offer())},{asOf,assessmentContext:oxfordContext}).status,'unknown');
 assert.equal(evaluateOxfordLanguage(profile,{asOf}).reason,'assessment_context_unresolved');
 assert.equal(evaluateOxfordLanguage(profile,{asOf,assessmentContext:{...oxfordContext,programme:'Other MSc'}}).reason,'graduate_offer_evidence_untrusted');
 assert.equal(evaluateOxfordLanguage(profile,{asOf,assessmentContext:{...oxfordContext,intake:'2028/29'}}).reason,'graduate_offer_evidence_untrusted');
 assert.equal(evaluateOxfordLanguage({...profile,qualificationProgramme:trusted('Different bachelor programme')},{asOf,assessmentContext:oxfordContext}).reason,'oxford_presessional_route_conditional');
});

test('Oxford direct IELTS overall thresholds are exact and use valid single-sitting reports',()=>{
 const cases=[
  ['standard',6.5,'oxford_presessional_route_conditional'],
  ['standard',7,'oxford_published_language_thresholds_met'],
  ['standard',7.5,'oxford_published_language_thresholds_met'],
  ['higher',7,'oxford_presessional_route_conditional'],
  ['higher',7.5,'oxford_published_language_thresholds_met'],
  ['higher',8,'oxford_published_language_thresholds_met']
 ];
 for(const [level,score,reason] of cases){
  const sections=parts(score,score,score,score);
  const result=evaluateOxfordLanguage({
   graduateOffer:trusted(offer({englishLevel:level})),
   languageCertificate:fact(certificate('ielts_academic',score,sections))
  },{asOf,assessmentContext:oxfordContext});
  assert.equal(result.reason,reason,`${level} ${score}`);
  assert.equal(result.status,reason==='oxford_published_language_thresholds_met'?'met':'unknown');
 }
});

test('Oxford direct component thresholds are exact at an overall score meeting the direct threshold',()=>{
 const cases=[
  ['standard',parts(6,6,8,8),'oxford_presessional_route_conditional'],
  ['standard',parts(6.5,6.5,7.5,7.5),'oxford_published_language_thresholds_met'],
  ['standard',parts(7,7,7,7),'oxford_published_language_thresholds_met'],
  ['higher',parts(6.5,6.5,8,8),'oxford_presessional_route_conditional'],
  ['higher',parts(7,7,8,8),'oxford_published_language_thresholds_met'],
  ['higher',parts(7.5,7.5,7.5,7.5),'oxford_published_language_thresholds_met']
 ];
 for(const [level,scores,reason] of cases){
  const sum=Object.values(scores).reduce((total,score)=>total+score,0);
  const overall=Math.round(sum/2)/2;
  assert.equal(Number.isInteger(overall*2),true);
  const result=evaluateOxfordLanguage({
   graduateOffer:trusted(offer({englishLevel:level})),
   languageCertificate:fact(certificate('ielts_academic',overall,scores))
  },{asOf,assessmentContext:oxfordContext});
  assert.equal(result.reason,reason,`${level} ${JSON.stringify(scores)}`);
  assert.equal(result.status,reason==='oxford_published_language_thresholds_met'?'met':'unknown');
 }
});

test('Oxford pre-sessional score thresholds never satisfy the graduate English condition',()=>{
 const cases=[
  ['standard',6,parts(6,6,6,6),'oxford_presessional_route_not_available'],
  ['standard',6.5,parts(6.5,6.5,6.5,6.5),'oxford_presessional_route_conditional'],
  ['standard',7,parts(7,7,7,7),'oxford_published_language_thresholds_met'],
  ['higher',6.5,parts(6.5,6.5,6.5,6.5),'oxford_presessional_route_not_available'],
  ['higher',7,parts(7,7,7,7),'oxford_presessional_route_conditional'],
  ['higher',7.5,parts(7.5,7.5,7.5,7.5),'oxford_published_language_thresholds_met'],
  ['standard',6.5,parts(5.5,5.5,7.5,7.5),'oxford_presessional_route_not_available'],
  ['standard',6.5,parts(6,6,7,7),'oxford_presessional_route_conditional'],
  ['standard',6.5,parts(6.5,6.5,6.5,6.5),'oxford_presessional_route_conditional'],
  ['higher',7,parts(6,6,8,8),'oxford_presessional_route_not_available'],
  ['higher',7,parts(6.5,6.5,7.5,7.5),'oxford_presessional_route_conditional'],
  ['higher',7,parts(7,7,7,7),'oxford_presessional_route_conditional']
 ];
 for(const [level,overall,scores,reason] of cases){
  const result=evaluateOxfordLanguage({
   graduateOffer:trusted(offer({englishLevel:level})),
   languageCertificate:fact(certificate('ielts_academic',overall,scores))
  },{asOf,assessmentContext:oxfordContext});
  assert.equal(result.reason,reason,`${level} ${overall} ${JSON.stringify(scores)}`);
  assert.equal(result.status,reason==='oxford_published_language_thresholds_met'?'met':'unknown');
  if(reason!=='oxford_published_language_thresholds_met')
   assert.equal(result.presessionalEligible,reason==='oxford_presessional_route_conditional');
 }
});

test('ETH English-instruction exemption needs official confirmation and the full programme scope',()=>{
 const profile={
  languageOfInstruction:trusted(instruction(),{claimIds:['instruction']}),
  credentialType:trusted('bachelor',{claimIds:['credential']}),
  completion:trusted('awarded',{claimIds:['completion']}),
  qualificationInstitution:trusted('Kabul University',{claimIds:['institution']})
 };
 const result=evaluateEthLanguage(profile,{asOf});
 assert.equal(result.status,'met');
 assert.equal(result.reason,'eth_english_instruction_exemption_confirmed');
 assert.equal(result.source.url,ETH_LANGUAGE_SOURCE);
 assert.equal(result.claimIds.length,4);
 assert.equal(evaluateEthLanguage({...profile,completion:trusted('interrupted')},{asOf}).status,'unknown');
 assert.equal(evaluateEthLanguage({...profile,languageOfInstruction:trusted(instruction({entireProgramme:false}))},{asOf}).status,'unknown');
 assert.equal(evaluateEthLanguage({...profile,languageOfInstruction:trusted(instruction({officiallyConfirmed:false}))},{asOf}).status,'unknown');
 assert.equal(evaluateEthLanguage({...profile,qualificationInstitution:trusted('Other University')},{asOf}).status,'unknown');
 assert.equal(evaluateEthLanguage({...profile,credentialType:fact('bachelor')},{asOf}).status,'unknown');
 assert.equal(evaluateEthLanguage({...profile,languageOfInstruction:fact(instruction())},{asOf}).status,'unknown');
 const exception={...profile,languageOfInstruction:trusted(instruction({country:'Australia',officiallyConfirmed:false}))};
 assert.equal(evaluateEthLanguage(exception,{asOf}).status,'met');
 assert.equal(evaluateEthLanguage({...profile,languageOfInstruction:trusted(instruction({country:'United States',officiallyConfirmed:false}))},{asOf}).status,'met');
 assert.equal(evaluateEthLanguage({...profile,languageOfInstruction:trusted(instruction({country:'Afghanistan',officiallyConfirmed:false}))},{asOf}).status,'unknown');
});

test('ETH certificate validity windows are applied without inventing score thresholds',()=>{
 const expired=evaluateEthLanguage({languageCertificate:fact(certificate('ielts_academic',7,parts(7,7,7,7),'2024-11-29'))},{asOf});
 assert.equal(expired.status,'not_met');
 assert.equal(expired.reason,'eth_certificate_outside_validity');
 const valid=evaluateEthLanguage({languageCertificate:fact(certificate('ielts_academic',7,parts(7,7,7,7),'2025-01-01'))},{asOf});
 assert.equal(valid.status,'unknown');
 assert.equal(valid.reason,'eth_score_threshold_requires_programme_review');
 const c2=evaluateEthLanguage({languageCertificate:fact(certificate('cambridge_c2_proficiency',200,null,'2021-11-30'))},{asOf});
 assert.equal(c2.status,'unknown');
 assert.equal(c2.expiresOn,'2026-11-30');
 const unsupported=evaluateEthLanguage({languageCertificate:fact(certificate('duolingo',130,parts(130,130,130,130)))},{asOf});
 assert.equal(unsupported.status,'unknown');
 assert.equal(unsupported.reason,'eth_certificate_not_recognised');
});

test('language policies attach to Oxford, ETH and UBC scholarship assessments',()=>{
 const oxford=catalogue.get('oxford-clarendon-exclusions');
 const oxfordResult=evaluateReviewedScholarship(oxford,{graduateOffer:trusted(offer()),languageCertificate:fact(ielts)},{asOf});
 assert.equal(oxfordResult.language.policyId,'oxford-graduate');
 assert.equal(oxfordResult.language.status,'unknown');
 assert.equal(oxfordResult.language.reason,'assessment_context_unresolved');
 const ubc=catalogue.get('ubc-international-scholars-2027');
 const ubcResult=evaluateReviewedScholarship(ubc,{languageCertificate:fact(certificate('ielts_academic',6.5,parts(7,7,6,5.5)))},{asOf});
 assert.equal(ubcResult.language.status,'not_met');
 assert.ok(ubcResult.languageGuidance.alternatives.every(item=>item.dependency&&item.sourceUrl.startsWith('https://')));
 const eth=evaluateReviewedScholarship(ethEsop2027,{
  languageOfInstruction:trusted(instruction()),
  credentialType:trusted('bachelor'),
  completion:trusted('awarded'),
  qualificationInstitution:trusted('Kabul University')
 },{asOf});
 assert.equal(eth.language.status,'met');
 assert.equal(eth.language.reason,'eth_english_instruction_exemption_confirmed');
});

test('reviewed catalogue entries keep official provenance, digest integrity and no invented deadlines',()=>{
 for(const entry of [...defaultCatalog,...intelligenceExpansion]){
  assert.equal(entry.review.status,'approved');
  assert.match(entry.sourceUrl,/^https:\/\//);
  assert.equal(entry.sourceDigest,createHash('sha256').update(entry.sourceText).digest('hex'));
  for(const rule of entry.rules){
   assert.ok(entry.sourceText.includes(rule.sourceExcerpt));
   assert.ok(rule.sourceExcerpt.trim().length>0);
  }
 }
 const uopeople=intelligenceExpansion.find(entry=>entry.id==='uopeople-afghan-women-fund');
 assert.equal(uopeople.rules.some(rule=>rule.type==='deadline'),false);
 const vantage=intelligenceExpansion.find(entry=>entry.id==='ubc-vantage-one-2027');
 assert.equal(vantage.languagePolicyId,'ubc-undergraduate');
 assert.equal(vantage.rules.some(rule=>rule.type==='deadline'),false);
});

test('scholarship deadline uncertainty never becomes a false eligibility decision',()=>{
 const ubc=catalogue.get('ubc-international-scholars-2027');
 const result=evaluateReviewedScholarship(ubc,{}, {asOf});
 assert.equal(result.summary,'unknown');
 assert.equal(result.awardGuaranteed,false);
 assert.equal(result.externalInference,false);
 assert.ok(result.results.some(rule=>rule.type==='deadline'&&rule.status==='unknown'));
 const eth=evaluateReviewedScholarship(ethEsop2027,{}, {asOf});
 assert.equal(eth.summary,'unknown');
});

test('PathFinder actions carry barrier, source, evidence, alternatives, dependencies and reassessment',()=>{
 const ubcLanguage=evaluateUbcLanguage({languageCertificate:fact(certificate('ielts_academic',6.5,parts(7,7,6,5.5)))},{asOf});
 const q=interpretAfghanQualification({educationCountry:fact('AF'),credentialType:fact('bachelor'),completion:fact('interrupted'),transcriptAvailable:fact(false),certifiedTranslationAvailable:fact(false),transferCreditRequested:fact(true)});
 const plan=buildPathfinderPlan({language:ubcLanguage,languageGuidance:{barrier:ubcLanguage.reason,source:ubcLanguage.source,action:'Ask UBC which route applies.',requiredEvidence:'Official result or written UBC decision.',alternatives:[{kind:'waiver_request',sourceUrl:'https://you.ubc.ca/applying-ubc/requirements/english-language-competency/',dependency:'UBC must approve it.'}],dependencies:['UBC confirmation'],uncertainty:'unknown',reassessWhen:'A written decision is available.'},qualificationActions:qualificationActions(q),results:[{requirementId:'deadline',status:'unknown',reason:'reviewed_rule_comparison',source:{url:'https://example.edu/rules',excerpt:'Deadline to be confirmed.'}}]});
 assert.ok(plan.actions.length>=4);
 for(const action of plan.actions){
  assert.ok(action.id&&action.domain&&action.barrier&&action.source.url);
  assert.ok(action.requiredEvidence&&action.nextAction&&action.uncertainty&&action.reassessWhen&&action.recordStepId);
  assert.ok(Array.isArray(action.alternatives)&&Array.isArray(action.dependencies));
 }
 assert.equal(plan.awardGuaranteed,false);
 assert.equal(plan.requiresHumanReview,true);
 // The account plan identifies a language step by its reviewed barrier, not by
 // the policy id (assessment-plan.js guidanceSteps). The builder must emit the
 // same id so a completed step survives a policy change and a reassessment.
 assert.equal(buildPathfinderPlan({language:ubcLanguage}).actions[0].recordStepId,'language:language_test_thresholds_not_met');
});

test('Dari and Pashto guidance keys stay complete while native-speaker review remains pending',()=>{
 const barriers=assessBarriers([{requirementId:'language',status:'not_met',source:{url:'https://example.edu',excerpt:'Test requirement'}}]);
 for(const language of ['fa','ps']){
  const rendered=barrierText(barriers[0],language);
  assert.ok(rendered.status&&rendered.action);
  assert.match(rendered.status,/[\u0600-\u06FF]/);
  assert.match(rendered.action,/[\u0600-\u06FF]/);
 }
 assert.notEqual(barrierText(barriers[0],'fa').action,barrierText(barriers[0],'ps').action);
});

test('language policy dispatcher never invents an unknown policy verdict',()=>{
 const result=evaluateLanguagePolicy('unsupported-policy',{languageCertificate:fact(ielts)},{asOf});
 assert.equal(result.status,'unknown');
 assert.equal(result.reason,'unsupported_language_policy');
});

test('trusted evidence validators reject malformed offers, waivers and instruction claims',()=>{
 assert.equal(isGraduateOffer(offer()),true);
 assert.equal(isGraduateOffer(offer({status:'maybe'})),false);
 assert.equal(isLanguageWaiver(waiver()),true);
 assert.equal(isLanguageWaiver(waiver({scope:'all'})) ,false);
 assert.equal(isLanguageOfInstruction(instruction()),true);
 assert.equal(isLanguageOfInstruction(instruction({level:'master'})),false);
});

test('Oxford Afghan women record and catalogue readiness preserve manual-review status',()=>{
 const result=catalogue.get('oxford-basij-rasikh-masters');
 assert.equal(result.catalogueStatus,'partially_reviewed');
 assert.equal(result.coverageComplete,false);
 assert.ok(result.sourceText.includes('first- or second-generation Afghan descent'));
 assert.ok(result.sourceText.includes('receive an offer of a place'));
 assert.ok(result.rules.every(rule=>rule.type==='manual_review'));
 assert.equal(evaluateReviewedScholarship(result,{}, {asOf}).catalogueReadiness,'partially_reviewed');
});

test('PathFinder deduplicates identical durable record steps without changing their ids',()=>{
 const ubcLanguage=evaluateUbcLanguage({languageCertificate:fact(certificate('ielts_academic',6.5,parts(7,7,6,5.5)))},{asOf});
 const guidance={barrier:ubcLanguage.reason,source:ubcLanguage.source,action:'Ask UBC.',requiredEvidence:'Official result.',alternatives:[],reassessWhen:'Evidence arrives.'};
 const plan=buildPathfinderPlan({language:ubcLanguage,languageGuidance:guidance,qualificationActions:[{code:'ask_about_partial_study',requiredEvidence:'Records.',reassessWhen:'Institution responds.'},{code:'ask_about_partial_study',requiredEvidence:'Records.',reassessWhen:'Institution responds.'}]});
 assert.equal(plan.actions.filter(action=>action.recordStepId==='language:language_test_thresholds_not_met').length,1);
 assert.equal(plan.actions.filter(action=>action.recordStepId==='qualification:ask_about_partial_study').length,1);
 assert.equal(plan.actions[0].recordStepId,'language:language_test_thresholds_not_met');
});

test('PathFinder rejects conflicting duplicate actions instead of dropping later guidance',()=>{
 const ubcLanguage=evaluateUbcLanguage({languageCertificate:fact(certificate('ielts_academic',6.5,parts(7,7,6,5.5)))},{asOf});
 const guidance={barrier:ubcLanguage.reason,source:ubcLanguage.source,action:'Ask UBC.',requiredEvidence:'Official result.',alternatives:[],reassessWhen:'Evidence arrives.'};
 assert.throws(()=>buildPathfinderPlan({
  language:ubcLanguage,
  languageGuidance:guidance,
  qualificationActions:[
   {code:'ask_about_partial_study',requiredEvidence:'Transcript.',reassessWhen:'Institution responds.'},
   {code:'ask_about_partial_study',requiredEvidence:'Course descriptions.',reassessWhen:'Institution responds.'}
  ]
 }),/Conflicting PathFinder actions/);
});
