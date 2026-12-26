// Public hash routes for the policy pages. Kept apart from the page itself so
// the first download carries only the links, not the text.
export const legalRoutes=Object.freeze({privacy:'#/privacy',terms:'#/terms'});
export function resolveLegalRoute(hash){
 for(const [name,value] of Object.entries(legalRoutes))if(hash===value||hash===value+'/')return name;
 return null;
}
// Link wording is needed in the footer, the registration form and settings.
// fa/ps strings are UNREVIEWED pending fluent human review
// (see docs/mission34/TRANSLATION-REVIEW-MISSION34.json).
export const legalLinkCopy={
 en:{privacy:'Privacy Policy',terms:'Terms of Service',draft:'draft',before:'Before you create an account, read:',settings:'Privacy and terms'},
 fa:{privacy:'سیاست حریم خصوصی',terms:'شرایط استفاده',draft:'پیش‌نویس',before:'پیش از ساختن حساب، این‌ها را بخوانید:',settings:'حریم خصوصی و شرایط'},
 ps:{privacy:'د محرمیت تګلاره',terms:'د کارولو شرطونه',draft:'مسوده',before:'د حساب له جوړولو مخکې دا ولولئ:',settings:'محرمیت او شرطونه'}
};
