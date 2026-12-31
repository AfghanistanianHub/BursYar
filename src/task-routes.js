// BY-09: the three first-entry tasks get real routes instead of one long page.
// A route only names an existing section and the disclosure that must be open
// for it to be visible; no student data is ever placed in the URL.
export const taskRoutes=Object.freeze({
 find:{hash:'#/find',target:'research-explorer-mount',disclosure:'.resources'},
 check:{hash:'#/check',target:'assistant',disclosure:null},
 prepare:{hash:'#/prepare',target:'profile-mount',disclosure:'.workspace'}
});
export function resolveTaskRoute(hash){
 if(typeof hash!=='string'||!hash.startsWith('#/'))return null;
 // Exact route only: no sub-paths, queries or traversal-shaped hashes.
 const name=hash.slice(2).replace(/\/$/,'');
 if(name.includes('/')||name.includes('?')||name.includes('#'))return null;
 return Object.prototype.hasOwnProperty.call(taskRoutes,name)?{name,...taskRoutes[name]}:null;
}
export function taskRouteHref(name){
 return Object.prototype.hasOwnProperty.call(taskRoutes,name)?taskRoutes[name].hash:'#getting-started';
}
// Keep the current task first in reading and visual order, without duplicating
// tools or changing the default order for direct links into the workbench.
const promoted = new WeakMap();
export function applyTaskRoute(hash=(typeof location==='undefined'?'':location.hash),{focus=true,scroll=true}={}){
 const route=resolveTaskRoute(hash);
 if(typeof document==='undefined')return route;
 for(const link of document.querySelectorAll('[data-task-route]')){
  if(link.dataset.taskRoute===route?.name)link.setAttribute('aria-current','page');
  else link.removeAttribute('aria-current');
 }
 const tools=document.querySelector('#tools');
 const heading=tools?.querySelector('#bx-workbench-title');
 const workbench=tools?.querySelector('.bx-workbench');
 if(!heading||!workbench||tools.closest('.site')?.hidden)return route;
 const target=route&&document.getElementById(route.target);
 const panel=target&&(route.disclosure?target.closest(route.disclosure):target);
 const previous=promoted.get(workbench);
 if(previous&&previous.panel!==panel){
  // The dashboard may be borrowing this node. Do not move it out of that view.
  previous.panel.removeAttribute('data-route-promoted');
  if(previous.panel.parentElement===workbench)previous.anchor.after(previous.panel);
  previous.anchor.remove();
  promoted.delete(workbench);
 }
 heading.textContent=heading.dataset[route?.name??'defaultTitle'];
 const lead=tools.querySelector('#bx-workbench-lead');
 if(lead)lead.textContent=lead.dataset[route?.name??'defaultLead']??lead.dataset.defaultLead;
 const eyebrow=tools.querySelector('#bx-workbench-eyebrow');
 if(eyebrow)eyebrow.hidden=!!route&&!(eyebrow.dataset.routes??'').split(' ').includes(route.name);
 if(panel?.parentElement!==workbench)return route;
 if(previous?.panel!==panel){
  const anchor=document.createComment('Default task position');
  panel.before(anchor);
  workbench.prepend(panel);
  promoted.set(workbench,{panel,anchor});
 }
 panel.setAttribute('data-route-promoted','true');
 panel.open=true;
 // Scroll to the complete route introduction (back link, eyebrow and heading),
 // not the heading alone, so the sticky header never clips its preceding context.
 if(scroll)tools.scrollIntoView({behavior:'instant',block:'start'});
 if(focus){
  heading.classList.add('is-route-focus');
  const clearRouteFocus=()=>{heading.classList.remove('is-route-focus');};
  heading.addEventListener('blur',clearRouteFocus,{once:true});
  heading.addEventListener('keydown',clearRouteFocus,{once:true});
  heading.focus({preventScroll:true});
 }
 return route;
}
