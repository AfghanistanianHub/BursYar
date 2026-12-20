import {inventorySource,oxfordExclusion} from './source-inventory.js';
import {createHash} from 'node:crypto';
// Meta selects and interprets evidence; this compiler independently accepts only
// a small, explicit grammar. It never treats a matching quote as source authenticity.
const digest=text=>createHash('sha256').update(text).digest('hex');
const score=s=>Number(s);
function parse(excerpt){
 let m=/^Applicants must hold (?:a|an) (bachelor|master|doctorate)(?:'s)? degree\.$/i.exec(excerpt);
 if(m)return {type:'minimum_degree',minimum:m[1].toLowerCase()};
 m=/^Applicants must have IELTS Academic (\d(?:\.\d)?) overall, with no band below (\d(?:\.\d)?)\.$/i.exec(excerpt);
 if(m && m.slice(1).every(v=>score(v)<=9 && Number.isInteger(score(v)*2)))return {type:'ielts_academic',test:'IELTS Academic',overallMin:score(m[1]),eachBandMin:score(m[2])};
 m=/^Applicants must hold a minimum GPA of (\d(?:\.\d{1,2})?) on a (4\.0|5\.0) scale\.$/i.exec(excerpt);
 if(m){const gpaMin=score(m[1]),scale=score(m[2]);if(gpaMin>0&&gpaMin<=scale)return {type:'minimum_gpa',gpaMin,scale};}
 m=/^Applicants must have TOEFL iBT (\d{1,3}) overall, with no section below (\d{1,2})\.$/i.exec(excerpt);
 if(m){const overall=score(m[1]),section=score(m[2]);if(Number.isInteger(overall)&&overall<=120&&Number.isInteger(section)&&section<=30)return {type:'toefl_ibt',test:'TOEFL iBT',overallMin:overall,eachSectionMin:section};}
 return null;
}
const thresholdTypes=['minimum_degree','ielts_academic','minimum_gpa','toefl_ibt'];
const degreeRank={secondary:0,bachelor:1,master:2,doctorate:3};
function stricterThreshold(candidate,selected){
 if(!candidate||!selected||candidate.type!==selected.type)return false;
 if(candidate.type==='minimum_degree')return degreeRank[candidate.minimum]>degreeRank[selected.minimum];
 if(candidate.type==='minimum_gpa')return candidate.scale===selected.scale&&candidate.gpaMin>selected.gpaMin;
 if(candidate.type==='ielts_academic')return candidate.overallMin>=selected.overallMin&&candidate.eachBandMin>=selected.eachBandMin&&(candidate.overallMin>selected.overallMin||candidate.eachBandMin>selected.eachBandMin);
 if(candidate.type==='toefl_ibt')return candidate.overallMin>=selected.overallMin&&candidate.eachSectionMin>=selected.eachSectionMin&&(candidate.overallMin>selected.overallMin||candidate.eachSectionMin>selected.eachSectionMin);
 return false;
}
// A line that only introduces the list below it ends with a colon.
export const listHeading=excerpt=>/:\s*$/u.test(excerpt);
export function compileRequirements(evidence,input){
 if(!evidence || !Array.isArray(evidence.criteria) || evidence.sourceDigest!==digest(input.text))throw Error('Source digest mismatch');
 const url=new URL(input.sourceUrl);
 if(url.protocol!=='https:'||url.username||url.password||evidence.sourceUrl!==url.href)throw Error('Invalid source');
 const inventory=inventorySource(input.text,evidence.criteria);
 const seen=new Set();
 const rules=evidence.criteria.map(c=>{
  if(typeof c.id!=='string'||seen.has(c.id)||typeof c.excerpt!=='string'||!input.text.includes(c.excerpt))throw Error('Invalid compiler evidence');
  seen.add(c.id);
  const policy=oxfordExclusion(c.excerpt,url.href);
  const typed=policy??(c.required===true?parse(c.excerpt):null);
  // Require a complete source line as well as the exact quote. This blocks a
  // model slicing the positive half out of a conditional/negated sentence.
  const complete=(!!policy&&inventory.items.some(item=>item.excerpt===c.excerpt))||input.text.split(/\n+/).some(line=>line.trim()===c.excerpt);
  return {...(typed??{type:'unsupported'}),id:c.id,ambiguous:!typed||!complete,sourceUrl:url.href,sourceExcerpt:c.excerpt,
   provenance:{sourceDigest:evidence.sourceDigest,criterionId:c.id,sourceStatus:'user_supplied_unverified',interpretationStatus:'unreviewed'},
   compilerStatus:typed&&complete?'supported':'requires_review'};
 });
 // Compact model display must not erase unselected critical source conditions.
 // Lines under a list heading ("…you must:", "…not eligible if you:") are
 // conditions even when they do not repeat "must" ("Be a citizen of …").
 // The first sentence of each such line is kept, with the heading's sense;
 const listOf=new Map();
 let heading=null,previousEnd=0;
 for(const item of inventory.items){
  // Excerpts are trimmed, so an indented item starts after spaces, not "\n".
  const lineStart=/^[ \t]*$/.test(input.text.slice(input.text.lastIndexOf('\n',item.start-1)+1,item.start));
  // "…one of the following:" lists alternatives, not separate conditions:
  // the heading itself is the condition, so its items are not promoted.
  // Only a heading that states an obligation or exclusion has conditions as
  // items: "The scholarship covers:" lists benefits, not requirements.
  if(listHeading(item.excerpt)){heading=item.tags.some(t=>t==='mandatory'||t==='exclusion')&&!/\b(?:one|any|either)\b[^:]*\b(?:of|following)\b|\bat least one\b/i.test(item.excerpt)?item:null;previousEnd=item.end;continue;}
  // The list ends at a blank line or at closing commentary ("Please note …");
  // prose after it is not an item.
  if(heading&&lineStart&&(/^(?:please )?note\b/i.test(item.excerpt)||/\n[ \t]*\n/.test(input.text.slice(previousEnd,item.start))))heading=null;
  if(heading&&lineStart)listOf.set(item.id,heading.tags.includes('exclusion')?'exclusion':'mandatory');
  previousEnd=item.end;
 }
 const retained=item=>listOf.has(item.id)||item.tags.some(t=>['mandatory','exclusion','deadline','preference'].includes(t));
 const shown=item=>!!item&&(retained(item)||rules.some(r=>r.sourceExcerpt.includes(item.excerpt))||!!oxfordExclusion(item.excerpt,url.href));
 for(const [index,item] of inventory.items.entries()){
  // A sentence already inside a selected excerpt is shown with that excerpt:
  // the inventory splits a multi-sentence line, so an exact match alone kept
  // the same condition twice (Chevening, 17 Dec: three extra boxes).
  // A curated exclusion inside a larger selected excerpt keeps its own rule:
  // the larger excerpt is unsupported, so dropping it would lose a not_met.
  const policy=oxfordExclusion(item.excerpt,url.href);
  if(rules.some(r=>r.sourceExcerpt===item.excerpt||(!policy&&r.sourceExcerpt.includes(item.excerpt))))continue;
  // A list heading ("…you must:") states no condition of its own when the
  // line after it is shown; as a box it could only say "cannot determine".
  // If that next line would not be shown, keep the heading so the unstated
  // condition still leaves the summary unknown.
  if(!policy&&listHeading(item.excerpt)&&shown(inventory.items[index+1]))continue;
  if(!policy&&!retained(item))continue;
  rules.push({...(policy??{type:'unsupported'}),id:item.id,ambiguous:!policy,sourceUrl:url.href,sourceExcerpt:item.excerpt,compilerStatus:policy?'supported':'requires_review',category:policy?'exclusion':(listOf.get(item.id)??item.tags[0]),provenance:{sourceDigest:evidence.sourceDigest,sourceItemId:item.id,sourceStatus:'user_supplied_unverified',interpretationStatus:policy?'curated_policy_mapping':'unreviewed'},retainedBeyondModelSelection:true});
 }
 // Different policies for the same dimension are not silently merged or resolved
 // by choosing the stricter one: course, year and exceptions may differ.
 const contradictions=[];
 // A curated exclusion is only usable in its complete sentence, and an
 // exception/conflicting claim concerning that subject must remain unresolved.
 for(const rule of rules.filter(r=>r.type==='boolean_exclusion')){
  const subject=rule.field==='deferredOffer'?/deferred (?:graduate )?offer/i:/same degree/i;
  const conflicts=inventory.items.filter(item=>item.excerpt!==rule.sourceExcerpt&&subject.test(item.excerpt)&&/eligible|except|unless|exempt|waiv|however/i.test(item.excerpt));
  if(conflicts.length){rule.ambiguous=true;rule.compilerStatus='conflicting';contradictions.push({requirementIds:[rule.id],sourceItemIds:conflicts.map(item=>item.id),reason:'unresolved_exclusion_scope'});}
 }

 for(let i=0;i<rules.length;i++)for(let j=i+1;j<rules.length;j++){
  const a=rules[i],b=rules[j];
  if(thresholdTypes.includes(a.type)&&a.type===b.type&&JSON.stringify(parse(a.sourceExcerpt))!==JSON.stringify(parse(b.sourceExcerpt))){
   a.ambiguous=b.ambiguous=true;a.compilerStatus=b.compilerStatus='conflicting';
   contradictions.push({requirementIds:[a.id,b.id],reason:'different_rules_for_same_dimension'});
  }
 }
 // A model can select the weaker of two verbatim thresholds on one page.
 // Scan every complete source line, not only selected rules, so a stricter
 // unselected line on the same dimension cannot leave the weaker rule "met".
 const selectedThresholds=new Set(rules.filter(r=>!r.retainedBeyondModelSelection&&thresholdTypes.includes(r.type)).map(r=>r.sourceExcerpt));
 const completeLines=[...new Set(input.text.split(/\n+/).map(line=>line.trim()).filter(Boolean))];
 for(const rule of rules.filter(r=>!r.retainedBeyondModelSelection&&thresholdTypes.includes(r.type))){
  const selected=parse(rule.sourceExcerpt);
  if(!selected)continue;
  for(const line of completeLines){
   if(selectedThresholds.has(line))continue;
   const candidate=parse(line);
   if(!stricterThreshold(candidate,selected))continue;
   rule.ambiguous=true;
   if(rule.compilerStatus!=='conflicting')rule.compilerStatus='requires_review';
   contradictions.push({requirementIds:[rule.id],sourceItemIds:inventory.items.filter(item=>item.excerpt===line).map(item=>item.id),reason:'different_rules_for_same_dimension'});
  }
 }
 return {version:1,inventory,rules,contradictions,coverage:'selected_requirements_only',sourceStatus:'user_supplied_unverified',requiresHumanReview:true};
}
