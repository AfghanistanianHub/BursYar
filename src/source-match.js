// Does pasted text look like it came from the address in the source field?
// The reading cites that address, so text pasted from another page (or another
// scholarship) would be shown under the wrong source. This is a heuristic
// warning only: it never blocks a reading and never claims the page is right.
const GENERIC=new Set(['www','com','org','net','edu','gov','int','info','co','ac','uk','us','ca','de','nl','fr','au','in','af','html','htm','php','aspx','index','page','pages','en','eng','fa','ps',
 'scholarship','scholarships','apply','applying','application','applications','who','can','how','eligibility','eligible','criteria','requirements','guidance','resource','hub','resources','study','studies','students','student','international','funding','fees','about','news','faqs','faq','admissions','graduate','undergraduate','programme','programmes','program','programs','home','main','content','wp','node','the','and','for','with']);
const safeDecode=s=>{try{return decodeURIComponent(s);}catch{return s;}};
export function sourceTokens(href){
 let url;try{url=new URL(href);}catch{return [];}
 const raw=[...url.hostname.split('.'),...safeDecode(url.pathname).split(/[\/_.\-]+/u)];
 return [...new Set(raw.map(s=>s.toLowerCase()).filter(s=>s.length>=4&&!/^\d+$/.test(s)&&!GENERIC.has(s)))];
}
// 'match': a distinctive word of the address appears in the text.
// 'mismatch': the address has distinctive words and none appear.
// 'unknown': nothing to compare (no URL, short text, or only generic words).
export function sourceTextMatch(href,text){
 const body=String(text??'').toLowerCase();
 if(body.trim().length<30)return 'unknown';
 const tokens=sourceTokens(href);
 if(!tokens.length)return 'unknown';
 return tokens.some(token=>body.includes(token))?'match':'mismatch';
}
export const sourceMatchCopy={
 en:'The pasted text does not mention this address’s site or page. Check that the address is the page you copied the text from; the reading will cite this address.',
 fa:'متن واردشده نام سایت یا صفحهٔ این نشانی را ندارد. بررسی کنید که نشانی همان صفحه‌ای باشد که متن را از آن کپی کرده‌اید؛ نتیجه به همین نشانی ارجاع می‌دهد.',
 ps:'ورکړل شوی متن د دې پتې د سایټ یا پاڼې نوم نه لري. وګورئ چې پته هماغه پاڼه ده چې متن مو ترې کاپي کړی؛ پایله همدې پتې ته اشاره کوي.'
};
