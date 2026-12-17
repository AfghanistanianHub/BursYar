import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=file=>readFileSync(new URL(`../src/${file}`,import.meta.url),'utf8');
const files=['dashboard-copy.js','home-copy.js','home-shell.js','local-workflow.js','main.js','profile-form.js','academic-evidence-form.js','approved-story-copy.js','documents.js','verifications.js','gap-actions.js','plan-action.js','personal-details.js','journey-copy.js','hero-document-demo.js','hero-cables-reference.js','research-copy.js','sign-in-action.js'];
const copy=files.map(read).join('\n');

test('Dari and Pashto copy uses one reviewed working terminology',()=>{
 for(const retired of ['پیشخوان','کادر رضایت','د رضایت چوکاټ وټاکئ','ریزنمرات','ترانسکریپت','ترانسکریپټ','دانش‌آموز','قدم بعدی','این قدم','قدم‌های','میز کاری','نشانکی','درستی ارزیابی','نشانهٔ تازه‌سازی','تا حذف جداگانه'])assert.ok(!copy.includes(retired),`retired UI wording remains: ${retired}`);
 const dashboard=read('dashboard-copy.js'),local=read('local-workflow.js'),main=read('main.js'),details=read('personal-details.js'),home=read('home-copy.js'),shell=read('home-shell.js'),research=read('research-copy.js'),signIn=read('sign-in-action.js'),profile=read('profile-form.js');
 assert.ok(dashboard.includes("title: 'صفحۀ کاری من', home: 'صفحۀ کاری'"));
 assert.ok(dashboard.includes("planStatusSubmitted: 'خودتان ارسال کرده‌اید', planStatusAdmission: 'خودتان پذیرش را تأیید کرده‌اید'"));
 assert.ok(dashboard.includes("planTaskMarkDone: 'کار را انجام‌شده ثبت کنید', planTaskMarkOpen: 'کار را انجام‌نشده ثبت کنید'"));
 assert.ok(dashboard.includes("planStatusMet: 'ټول لیست شوي شرطونه ستاسو د شواهدو له مخې پوره دي'"));
 assert.ok(dashboard.includes("planTaskStateOpen: 'بشپړ نه دی', planTaskStateProgress: 'روان دی', planTaskStateDone: 'کار بشپړ شو'"));
 assert.ok(dashboard.includes("planSupply: 'دا شواهد زیات یا سم کړئ'"));
 assert.ok(dashboard.includes("degree_document: 'سند فراغت یا کارنامه'"));
 assert.ok(local.includes("student:'شناسهٔ محصل"));
 assert.ok(local.includes("unknownResult:'شواهد ناقص، متناقض یا بدون پشتوانه'"));
 assert.ok(local.includes("sourceNote:'این منبع برای قواعد محلی بازبینی شده است؛ شرایط فعلی آن را مستقیماً از مؤسسه تأیید کنید.'"));
 assert.ok(local.includes("nextUnknown:'گام بعدی: سند ارائه‌نشده را تهیه کنید یا دربارهٔ شرط نقل‌شده از بخش پذیرش بپرسید"));
 assert.ok(local.includes("sourceNote:'دا سرچینه د محلي قواعدو لپاره بیاکتل شوې؛ اوسني شرطونه له ادارې سره تایید کړئ.'"));
 assert.ok(main.includes("unknown:'هنوز شواهد زبانی ثبت نشده'"));
 assert.ok(main.includes("دا پاڼه راوړل نه شوه."));
 assert.ok(details.includes("retry: 'بیا راوړئ'"));
 assert.ok(home.includes("title: 'فضای کاری که شواهد را روشن و منظم نگه می‌دارد.'"));
 assert.ok(shell.includes("missing:'ارائه نشده'"));
 assert.ok(shell.includes("evidenceUnavailable:'شواهد در دسترس نیست'"));
 assert.ok(main.includes("paperAward:'مدرک تحصیلی اعطاشده'"));
 assert.ok(main.includes('نشان یا برچسبی'));
 assert.ok(research.includes("funding:'حمایت مالی گزارش‌شده (تأییدنشده)'"));
 assert.ok(signIn.includes('توکن تازه‌سازی'));
 assert.ok(profile.includes('تا زمانی که جداگانه حذف شوند'));
});

test('approved credential-verification labels stay unchanged',async()=>{
 const {dashboardCopy}=await import('../src/dashboard-copy.js');
 const {verificationCopy}=await import('../src/verifications.js');
 assert.equal(dashboardCopy.fa.verifications,'تأیید مدارک');
 assert.equal(verificationCopy.fa.title,'تأیید اصالت مدارک');
 assert.equal(dashboardCopy.ps.verifications,'د سند تایید');
 assert.equal(verificationCopy.ps.title,'د سند اصالت تایید');
 // The same request, not an approval: the restricted scope stays explicit.
 assert.match(verificationCopy.fa.notice,/هرگز اصالت مدرک را ثابت نمی‌کند/);
 assert.match(verificationCopy.ps.notice,/هېڅکله د سند اصالت نه ثابتوي/);
});
