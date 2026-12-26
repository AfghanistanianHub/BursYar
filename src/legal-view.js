import './legal-view.css';
import {legalCopy} from './legal-copy.js';
import {legalRoutes,legalLinkCopy} from './legal-routes.js';
import {legalStatus,isLegalTextApproved} from '../engine/legal-status.js';
import {homeCopy} from './home-copy.js';
function node(tag,text,className){const element=document.createElement(tag);if(text!==undefined)element.textContent=text;if(className)element.className=className;return element;}
// Draws one policy page into #legal and returns its heading for focus.
export function renderLegal(root,page,language='en'){
 const t=legalCopy[language]??legalCopy.en,links=legalLinkCopy[language]??legalLinkCopy.en,doc=t[page];
 root.replaceChildren();
 const inner=node('div',undefined,'legal-inner');
 const back=node('a',(homeCopy[language]??homeCopy.en).toolsBack,'bx-tools-back');back.href='#top';
 const heading=node('h1',doc.title);heading.id='legal-title';heading.tabIndex=-1;
 inner.append(back,heading);
 if(!isLegalTextApproved()){
  const draft=node('aside',undefined,'legal-draft');draft.setAttribute('aria-labelledby','legal-draft-title');
  const title=node('h2',t.draftTitle);title.id='legal-draft-title';
  // The internal review id stays in the markup for reviewers, not in the text a student reads.
  draft.dataset.version=legalStatus.version;
  draft.append(title,node('p',t.draftBody));inner.append(draft);
 }
 inner.append(node('p',doc.intro,'legal-intro'));
 const section=(title,items)=>{
  const block=node('section');block.append(node('h2',title));
  if(items.length===1)block.append(node('p',items[0]));
  else{const list=node('ul');for(const item of items)list.append(node('li',item));block.append(list);}
  inner.append(block);
 };
 for(const [title,items] of doc.sections)section(title,items);
 if(!isLegalTextApproved())section(t.pendingTitle,doc.pending);
 const other=page==='privacy'?'terms':'privacy';
 const foot=node('p',undefined,'legal-other');const link=node('a',links[other]);link.href=legalRoutes[other];foot.append(link);inner.append(foot);
 root.append(inner);
 return heading;
}
