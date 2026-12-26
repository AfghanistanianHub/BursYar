import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {shellSource} from '../tests/helpers/shell-source.js';
const main=shellSource();
const css=readFileSync(new URL('../src/v0-integration.css',import.meta.url),'utf8');
const homepageCss=readFileSync(new URL('../src/homepage-flow.css',import.meta.url),'utf8');
const design=readFileSync(new URL('../src/design-system.css',import.meta.url),'utf8');
const {homeCopy}=await import('../src/home-copy.js');

test('editorial scenes appear once and keep the evidence-first hero',()=>{
 assert.equal(main.split('id="guided-entry-heading"').length-1,1,'one walkthrough heading');
 // The repeated route, evidence-story, discovery and closing scenes are gone.
 for(const removed of ['by-discovery-heading','by-story-heading','bx-cta-title','bx-desk-stack','resources-heading']){
  assert.ok(!main.includes(removed),removed);
 }
 // The working sample sits in the walkthrough; the hero carries the picture.
 assert.match(main,/mountHeroInstrument\(document\.querySelector\('#getting-started'\),state\.language\)/);
 assert.match(main,/\$\{evidenceVisual\(\{storyCopy, footnote/);
 assert.equal(main.split('class="v0-story-visual"').length-1,1,'the v0 readiness picture appears once');
 const page=main.slice(main.indexOf('<main id="top"'));
 // One walkthrough, then the scholarships, then the tools view.
 assert.ok(page.indexOf('walkthroughSection({')<page.indexOf('opportunitySection({'));
 assert.ok(page.indexOf('opportunitySection({')<page.indexOf('workbenchSection({'));
 assert.ok(!page.includes('discoverySection(')&&!page.includes('ctaSection(')&&!page.includes('resourcesSection('));
});

test('the walkthrough provides three languages and opens the detailed example',()=>{
 // The Persian and Pashto walkthrough copy is data, not literals in the template.
 for(const lang of ['fa','ps']){
  for(const text of [homeCopy[lang].chain.eyebrow,homeCopy[lang].chain.title,homeCopy[lang].story.lead,homeCopy[lang].story.cta])assert.match(text,/[\u0600-\u06ff]/);
 }
 assert.equal(homeCopy.en.chain.eyebrow,'How it works');
 // The detailed fictional example opens in place as the working sample.
 assert.match(main,/<details class="bx-sample-demo"><summary>\$\{esc\(copy\.story\.cta\)\}<\/summary>\$\{heroInstrument\(state\.language\)\}/);
 // The full explorer is reached through its task route from the discovery section.
 assert.match(main,/class="editorial-browse-all" href="\$\{taskRouteHref\('find'\)\}"/);
 // The picture is labelled as a fictional concept in every language.
 assert.match(main,/class="bx-hero-visual" aria-label=/);
 assert.match(main,/class="by-story-footnote">\$\{esc\(footnote\)\}<\/figcaption>/);
 assert.match(main,/footnote: copy\.story\.footnote/);
 assert.match(homeCopy.en.story.footnote,/^Concept illustration/);
});

test('story motion has static fallback and responsive layouts',()=>{
 // Arrival motion for the hero picture, a scroll-tied stage rule, and a
 // static version for readers who ask for less motion.
 assert.match(css,/\.v0-float \{[^}]*animation:v0-float/s);
 assert.match(css,/prefers-reduced-motion:\s*reduce/);
 assert.match(design,/@supports\(animation-timeline:view\(\)\)\{\n  \.site \.bx-walk-steps::before/);
 assert.match(css, /prefers-reduced-motion:\s*reduce/);
 assert.match(design, /max-width:\s*430px/);
 assert.doesNotMatch(css, /by-discovery|by-story-scene/);
});


test('workspace shortcuts point to mounted destinations and hash routing waits for lazy content',()=>{
 const overview=readFileSync(new URL('../src/workspace-overview.js',import.meta.url),'utf8');
 for(const target of ["'assistant'","'research-explorer-mount'","'local-workflow-mount'","'profile-mount'"]){
  assert.ok(overview.includes(target),target);
 }
 assert.ok(!overview.includes("'source-url'"));
 assert.ok(!overview.includes("'local-assessment'"));
 assert.match(main,/const lazyShortcut=\{/);
 assert.match(main,/ensureMount\(lazyShortcut\)\.then/);
 assert.match(main,/destination\.scrollIntoView\(\{behavior:'instant',block:'start'\}\)/);
 // Keyboard focus follows the view to the mounted destination.
 assert.match(main,/target\.focus\(\{preventScroll:true\}\)/);
 assert.match(main,/location\.hash!=='#'\+id/);
});

test('all discovery CTAs resolve to the actual research explorer mount',()=>{
 const anchors=[...main.matchAll(/href="#research-explorer[^"]*" data-open="\.resources"/g)];
 assert.ok(anchors.length>0,'at least one research CTA is present');
 assert.ok(anchors.every(([anchor])=>anchor.includes('#research-explorer-mount')),'no CTA uses the missing research-explorer id');
 assert.match(main,/id="research-explorer-mount"/);
});


test('empty lazy mount shells remain observable for progressive loading',()=>{
 assert.match(main,/\['#workspace-overview','overview'\]/);
 assert.match(main,/\['#local-workflow-mount','offline'\]/);
 assert.match(main,/\['#eligibility-mount','eligibility'\]/);
 const emptyRules=homepageCss.slice(homepageCss.indexOf('Keep observed lazy mounts in layout:'));
 assert.ok(emptyRules.includes('display:block!important'),'observer targets must stay in layout');
 assert.ok(!emptyRules.includes('display:none!important'),'do not hide observer targets');
 assert.match(emptyRules,/min-height:1px!important/);
});

test('landing narrative does not repeat the navigation or explanatory card grids',()=>{
 assert.ok(!main.includes('<nav class="story-index"'));
 assert.ok(!main.includes('<section class="how-it-works"'));
 assert.ok(!main.includes('<section class="editorial-pillars"'));
 assert.ok(!main.includes('<section class="editorial-study-band"'));
 assert.match(main,/class="guided-entry bx-section bx-walkthrough"/);
 // No second set of start choices below the hero.
 assert.ok(!main.includes('bx-startbar'));
 // PathFinder is a workspace panel, not a full page band.
 assert.match(main,/<details class="pathfinder-dashboard pathfinder-panel" id="pathfinder">/);
 assert.match(main,/class="journey-more"/);
});


test('PathFinder links to real research destinations and uses a connected editorial layout',()=>{
 assert.match(main,/\['#research-explorer-mount',\s*'#documents-mount',\s*'#eligibility-mount',\s*'#research-explorer-mount',\s*'#next-steps'\]/);
 assert.ok(!main.includes("['#research-explorer','#documents-mount'"));
 assert.match(design,/\.site \.pathfinder-panel-body\{/);
 assert.match(design,/grid-template-columns:minmax\(0,\.7fr\) minmax\(0,1\.3fr\)/);
 assert.match(main,/pathfinder-live/);
});


test('profile and documents deep links mount the workspace inside its disclosure',()=>{
 for(const target of ["'profile-mount':'workspace'","'documents-mount':'workspace'","'academic-evidence-mount':'workspace'"]){
  assert.ok(main.includes(target),target);
 }
 assert.match(main,/const disclosure=target\.closest\('details'\)/);
 assert.match(main,/if\(disclosure\)disclosure\.open=true/);
});

test('PathFinder uses logical indentation in both text directions',()=>{
 const pathfinderCss=design.slice(design.indexOf('.site .pathfinder-panel-body'));
 // The route is a grid, so it mirrors by layout rather than by physical offsets.
 assert.match(pathfinderCss,/@media\(min-width:920px\)\{\.site \.pf-board\{grid-template-columns:minmax\(0,\.7fr\) minmax\(0,1\.3fr\)/);
 assert.match(pathfinderCss,/\.site \.pf-outcome::before\{[^}]*inset-inline-start:14px/);
 assert.doesNotMatch(pathfinderCss,/left:18px/);
 assert.doesNotMatch(pathfinderCss,/margin-left:/);
});


test('language rerenders restore active lazy deep links',()=>{
 assert.match(main,/Language changes replace the entire DOM without changing location\.hash/);
 assert.match(main,/queueMicrotask\(\(\)=>\{/);
 assert.match(main,/location\.hash&&!location\.hash\.startsWith\('#\/'\)\)revealHashTarget\(\)/);
});


test('final PathFinder rules reset earlier physical offsets and transforms',()=>{
 const pathfinderCss=design.slice(design.indexOf('.site .pathfinder-panel-body'));
 assert.match(pathfinderCss,/display:grid/);
 assert.doesNotMatch(pathfinderCss,/inset-inline-start:-31px/);
 assert.doesNotMatch(pathfinderCss,/transform:translateX/);
 assert.match(pathfinderCss,/grid-template-columns:minmax\(0,\.7fr\) minmax\(0,1\.3fr\)/);
});


test('obsolete PathFinder timeline offsets are removed rather than overwritten',()=>{
 assert.ok(!css.includes('margin-inline-start:22px;padding-inline-start:25px'));
 assert.ok(!css.includes('margin-inline-start:14px;padding-inline-start:18px'));
 assert.ok(!css.includes('inset-inline-start:-31px;top:50%'));
 assert.ok(!design.includes('inset-inline-start:-31px;top:50%'));
 assert.match(design,/\.site \.pathfinder-timeline\{/);
});


test('removed landing sections do not retain dead homepage CSS',()=>{
 for(const dead of ['#top>.how-it-works','#top>.editorial-pillars','.editorial-study-band']){
  assert.ok(!css.includes(dead),'obsolete CSS target: '+dead);
 }
 assert.doesNotMatch(css,/by-discovery|by-story-scene/);
 assert.doesNotMatch(design,/bx-desk|bx-cta|bx-chain|bx-resources-strip|bx-landing-art|bx-hero-demo|bx-startbar/);
 assert.match(design,/\.site \.pathfinder-panel-body\{/);
});


test('responsive Hero contains localized copy and keeps CTAs reachable',()=>{
 const heroCss=readFileSync(new URL('../src/design-system.css',import.meta.url),'utf8');
 assert.ok(heroCss.length>100,'responsive Hero styles exist');
 assert.match(heroCss,/\.bx-hero-inner\{/);
 assert.match(heroCss,/grid-template-columns:minmax\(0,1fr\)/);
 assert.match(heroCss,/html\[lang=fa\] \.site \.bx-hero h1/);
 assert.match(heroCss,/html\[lang=ps\] \.site \.bx-hero h1/);
 assert.match(heroCss,/flex-wrap:wrap/);
 assert.match(heroCss,/min-height:50px/);
 assert.match(main,/class="hero bx-hero"/);
});


test('the tools view replaces the homepage only while a tool is open',()=>{
 assert.match(main,/<section class="bx-section bx-workspace" id="tools"/);
 assert.match(main,/function syncView\(\)\{/);
 assert.match(main,/if\(target\?\.closest\('#tools'\)\)view='tools'/);
 assert.match(main,/window\.addEventListener\('hashchange',\(\)=>\{[^}]*dashboard\?\.sync\(signedIn,true\);\s*syncPublicRoute\(\);revealHashTarget\(\)/);
 assert.match(design,/html:not\(\[data-view=tools\]\) \.site #tools\{display:none\}/);
 assert.match(design,/html\[data-view=tools\] \.site #top>:not\(#tools\)\{display:none\}/);
 assert.match(main,/class="bx-tools-back" href="#top"/);
});

test('ordinary deep links scroll after opening their disclosure',()=>{
 assert.match(main,/const opened=holders\.some\(details=>details&&!details\.open\)/);
 assert.match(main,/if\(opened\|\|inResources\|\|id==='eligibility-mount'\)/);
 assert.match(main,/if\(location\.hash!=='#'\+id\|\|!target\.isConnected\)return/);
 assert.match(main,/destination\.scrollIntoView\(\{behavior:'instant',block:'start'\}\)/);
});


test('language rerenders preserve live document and assessment progress',()=>{
 assert.match(main,/let dashboard, signedIn=false, signedInUid, signedInName='', documentStatus, hasLocalAssessment=false/);
 assert.ok(!main.includes('mountJourney(document.querySelector(\'#journey-nav-mount\'),state.language);\nhasLocalAssessment=false;'));
 assert.ok(!main.includes('mountJourney(document.querySelector(\'#journey-nav-mount\'),state.language);\nhasLocalAssessment=false;\ndocumentStatus=undefined;'));
 assert.match(main,/document\.addEventListener\('bursyar:document-status'/);
 assert.match(main,/document\.addEventListener\('bursyar:local-next'/);
});


test('local next-step guidance survives a language shell rebuild without false translation',()=>{
 assert.match(main,/let lastLocalNextAction=null/);
 assert.match(main,/lastLocalNextAction=hasLocalAssessment\?\{text:event\.detail,language:state\.language,planId:lastPlanId\}:null/);
 assert.match(main,/p\.textContent=lastLocalNextAction\.text;p\.lang=lastLocalNextAction\.language/);
 assert.match(main,/lastLocalNextAction=null;\n document\.querySelector\('#next-actions'\)\?\.replaceChildren\(\)/);
 assert.match(main,/if\(!active\)\{paintNextEmpty\(\);return;\}/);
});


test('new eligibility compilations invalidate stale next-step guidance and async callbacks',()=>{
 assert.match(main,/let nextActionsRevision=0/);
 assert.match(main,/nextActionsRevision\+\+/);
 assert.match(main,/const revision=\+\+nextActionsRevision/);
 assert.match(main,/const generation=mountGeneration/);
 assert.match(main,/lastLocalNextAction=null;\n document\.querySelector\('#next-actions'\)\?\.replaceChildren\(\)/);
 assert.match(main,/revision!==nextActionsRevision\|\|generation!==mountGeneration/);
 assert.match(main,/if\(!active\)hasLocalAssessment=false/);
});


test('cleared eligibility results cannot be restored from stale analyzer DOM',()=>{
 assert.match(main,/mountEligibility\(document\.querySelector\('#eligibility-mount'\),state\.language,latestCompilation\)/);
 assert.ok(!main.includes("latestCompilation??document.querySelector('#analyze-form')?.analysis?.data?.compilation"));
 assert.match(main,/analyzerInput\.analysis=null/);
 assert.match(main,/if\(form\)form\.analysis=null/);
});


test('eligibility never substitutes fictional rules for malformed live compilations',()=>{
 const eligibility=readFileSync(new URL('../src/eligibility-demo.js',import.meta.url),'utf8');
 assert.match(eligibility,/compilation==null\?fixture:\(Array\.isArray\(compilation\.rules\)\?compilation\.rules:\[\]\)/);
 assert.match(eligibility,/document\.addEventListener\('bursyar:compilation',event=>\{const next=event\.detail\?\?null;if\(next===lastCompilation\)return;lastCompilation=next;lastScenario=false;lastExclusion=null;\}\)/);
});


test('a language remount keeps the hypothetical scenario the reader compared',()=>{
 const eligibility=readFileSync(new URL('../src/eligibility-demo.js',import.meta.url),'utf8');
 // The analyser re-dispatches the same compilation object on every language
 // switch; resetting here would wipe the scenario output after remount.
 assert.match(eligibility,/if\(next===lastCompilation\)return/);
 assert.match(eligibility,/if\(lastExclusion&&form\.querySelector\('#exclusion-simulate'\)\)/);
 assert.match(eligibility,/if\(lastScenario\)form\.querySelector\('#eligibility-simulate'\)\.click\(\)/);
});


test('disputed or contradictory profile evidence is not accepted for eligibility',()=>{
 const engine=readFileSync(new URL('../engine/eligibility.js',import.meta.url),'utf8');
 assert.match(engine,/own\(f,'reviewStatus'\) && !\['confirmed_by_user'.*\]\.includes\(f\.reviewStatus\)/);
 assert.match(engine,/own\(f,'verificationStatus'\) && !\['verified','not_verified'\]\.includes\(f\.verificationStatus\)/);
 assert.match(engine,/own\(f,'readability'\) && !\['clear','readable','legible'\]\.includes\(f\.readability\)/);
 assert.match(engine,/f\.contradicted \|\| f\.conflicting \|\| f\.disputed \|\| f\.unresolved/);
 assert.match(engine,/own\(f,'conflicts'\) && \(!Array\.isArray\(f\.conflicts\) \|\| f\.conflicts\.length\)/);
});


test('conflicted IELTS evidence produces UNKNOWN, never MET or NOT_MET',async()=>{
 const {assessScholarship}=await import('../engine/eligibility.js');
 const rule={id:'english',type:'ielts_academic',test:'IELTS Academic',overallMin:6.5,eachBandMin:6,ambiguous:false,sourceUrl:'https://example.org/requirements',sourceExcerpt:'IELTS Academic 6.5 overall, 6 in each band'};
 const score={test:'IELTS Academic',overall:7,bands:{listening:7,reading:7,writing:7,speaking:7}};
 for(const evidence of [{reviewStatus:'disputed'},{verificationStatus:'conflicting'},{conflicted:true,conflicts:['document-a','document-b']},{contradicted:true}]){
  const profile={languageTest:{value:score,origin:'document_extracted',...evidence}};
  const outcome=assessScholarship([rule],profile);
  assert.equal(outcome.summary,'unknown',JSON.stringify(evidence));
  assert.equal(outcome.results[0].status,'unknown');
 }
 const clean=assessScholarship([rule],{languageTest:{value:score,origin:'user_declared'}});
 assert.equal(clean.summary,'met');
});


test('TOEFL iBT totals must equal the sum of four sections',async()=>{
 const {assessScholarship}=await import('../engine/eligibility.js');
 const rule={id:'toefl',type:'toefl_ibt',test:'TOEFL iBT',overallMin:90,eachSectionMin:20,ambiguous:false,sourceUrl:'https://example.org/requirements',sourceExcerpt:'TOEFL iBT 90 overall and 20 per section'};
 const assess=(overall,sections)=>assessScholarship([rule],{languageTest:{origin:'user_declared',value:{test:'TOEFL iBT',overall,sections}}});
 const sections={reading:25,listening:25,speaking:25,writing:25};
 assert.equal(assess(100,sections).summary,'met');
 assert.equal(assess(99,sections).summary,'unknown');
 assert.equal(assess(101,sections).results[0].reason,'inconsistent_test_scores');
 assert.equal(assess(80,{reading:20,listening:20,speaking:20,writing:20}).summary,'not_met');
});


test('IELTS overall respects quarter-band rounding and rejects inconsistent reports',async()=>{
 const {assessScholarship}=await import('../engine/eligibility.js');
 const rule={id:'ielts',type:'ielts_academic',test:'IELTS Academic',overallMin:6.5,eachBandMin:6,ambiguous:false,sourceUrl:'https://example.org/requirements',sourceExcerpt:'IELTS Academic 6.5 overall and 6 in each band'};
 const assess=(overall,bands)=>assessScholarship([rule],{languageTest:{origin:'user_declared',value:{test:'IELTS Academic',overall,bands:{listening:bands[0],reading:bands[1],writing:bands[2],speaking:bands[3]}}}});
 assert.equal(assess(6.5,[6,6.5,6.5,6]).summary,'met'); // 6.25 rounds up
 assert.equal(assess(7,[6.5,7,7,6.5]).summary,'met'); // 6.75 rounds up
 assert.equal(assess(6,[6,6,6,6.5]).summary,'not_met'); // 6.125 rounds down
 assert.equal(assess(6,[6,6.5,6.5,6]).summary,'unknown'); // inconsistent overall
 assert.equal(assess(6.5,[6,6.5,6.5,6]).results[0].reason,'test_thresholds_met');
 assert.equal(assess(6,[6,6.5,6.5,6.5]).summary,'unknown'); // 6.375 rounds to 6.5
});
