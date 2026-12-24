// REVIEW-ONLY DRAFT text for the Privacy Policy and Terms of Service pages.
//
// This is not approved legal text. It states only what the software does today
// (checked against docs/mission34/PRIVACY-DATA-INVENTORY.md) and lists what the
// owner still has to decide. It names no company, promises no retention period
// and claims no legal compliance. Replacing it with the owner's approved text
// also means recording that approval in engine/legal-status.js; until then the
// server refuses public-beta enrollment.
// fa/ps strings are UNREVIEWED pending fluent human review
// (see docs/mission34/TRANSLATION-REVIEW-MISSION34.json).
export const legalCopy={
 en:{
  draftTitle:'Draft for review only',
  draftBody:'This text has not been approved and is not a legal agreement. The project owner will publish the final version before BursYar opens to the public.',
  version:'Draft version',
  pendingTitle:'Still to be decided by the project owner',
  privacy:{
   title:'Privacy Policy',
   intro:'This page describes how the current BursYar software handles your information.',
   sections:[
    ['Your account',['Google Firebase handles sign-in. It holds your email address, your name if you give one, and whether your address is verified. BursYar never sees your password.']],
    ['What is stored when you use private tools',['Your education profile and any personal details you add.','The text of documents you choose to save, up to 10. PDF files and images are read in your browser, and the original file is not uploaded.','Your application plans, notes, tasks and saved scholarships.','Requests you make to have a document verified.']],
    ['What stays in this browser',['Your language choice, saved scholarships, and a copy of your plans so they work without a connection. Clearing your browser data removes them from this device.']],
    ['Scholarship pages you ask BursYar to read',['The BursYar server opens the public web address you enter and returns its text to you. Your documents are not sent to that website.']],
    ['Services that run BursYar',['Google Firebase provides sign-in. Vercel serves the website, Render runs the server, and private records are kept in a database on Supabase or on the server’s own disk. These services can process technical data such as your network address.']],
    ['Your choices',['In Account settings you can download a copy of your data or delete it. Deletion removes your profile, documents, plans, saved scholarships and verification requests from the BursYar database. It does not delete your sign-in account.']]
   ],
   pending:['Who is responsible for BursYar, and how to contact them','How long information and backups are kept','The legal basis for using your information, and the rules for students under 18','Which countries your information is processed in','How to delete the sign-in account itself']
  },
  terms:{
   title:'Terms of Service',
   intro:'This page describes what BursYar does and does not do.',
   sections:[
    ['What BursYar is',['BursYar helps you read scholarship requirements and compare them with information you provide. It does not award scholarships, submit applications or decide admission.']],
    ['Check the official source',['Deadlines and requirements can change. Always confirm them on the official website before you apply. A result marked unknown means that BursYar does not have enough evidence.']],
    ['Your information',['Add only information about yourself, or that you are allowed to use. You are responsible for checking text that was read from a document.']],
    ['Fair use',['BursYar limits how many requests an account can make in a short time, so the service stays available to everyone. Do not try to open another person’s records or disrupt the service.']],
    ['Beta service',['The service can be changed, paused or returned to invitation-only access. Download a copy of anything you need to keep.']]
   ],
   pending:['The name and address of the operator','The law that applies, and how disputes are handled','Limits of responsibility','Minimum age and guardian consent','How accounts can be suspended or closed']
  }
 },
 fa:{
  draftTitle:'پیش‌نویس، فقط برای بازبینی',
  draftBody:'این متن تأیید نشده است و توافق‌نامهٔ حقوقی نیست. مسئول پروژه نسخهٔ نهایی را پیش از باز شدن بورس‌یار برای همگان منتشر می‌کند.',
  version:'نسخهٔ پیش‌نویس',
  pendingTitle:'مواردی که مسئول پروژه هنوز باید تعیین کند',
  privacy:{
   title:'سیاست حریم خصوصی',
   intro:'این صفحه توضیح می‌دهد که نرم‌افزار کنونی بورس‌یار با معلومات شما چه می‌کند.',
   sections:[
    ['حساب شما',['ورود به حساب را Google Firebase انجام می‌دهد. این سرویس نشانی ایمیل، نام شما در صورت وارد کردن، و وضعیت تأیید نشانی را نگه می‌دارد. بورس‌یار هرگز گذرواژهٔ شما را نمی‌بیند.']],
    ['آنچه هنگام استفاده از ابزارهای خصوصی ذخیره می‌شود',['پروفایل تحصیلی و هر مشخصات شخصی که اضافه کنید.','متن سندهایی که خودتان ذخیره می‌کنید، حداکثر ۱۰ سند. فایل‌های PDF و تصویر در مرورگر شما خوانده می‌شوند و فایل اصلی فرستاده نمی‌شود.','پلان‌های درخواست، یادداشت‌ها، کارها و بورسیه‌های ذخیره‌شدهٔ شما.','درخواست‌هایی که برای تأیید یک سند ثبت می‌کنید.']],
    ['آنچه در این مرورگر می‌ماند',['انتخاب زبان، بورسیه‌های ذخیره‌شده و نسخه‌ای از پلان‌های شما تا بدون اتصال هم کار کنند. پاک کردن داده‌های مرورگر آن‌ها را از این دستگاه حذف می‌کند.']],
    ['صفحه‌های بورسیه که از بورس‌یار می‌خواهید بخواند',['سرور بورس‌یار نشانی عمومی را که وارد می‌کنید باز می‌کند و متن آن را به شما نشان می‌دهد. سندهای شما به آن وب‌سایت فرستاده نمی‌شود.']],
    ['سرویس‌هایی که بورس‌یار را اجرا می‌کنند',['Google Firebase ورود را فراهم می‌کند. Vercel وب‌سایت را ارائه می‌کند، Render سرور را اجرا می‌کند و سوابق خصوصی در پایگاه دادهٔ Supabase یا روی دیسک خود سرور نگه‌داری می‌شود. این سرویس‌ها ممکن است داده‌های فنی مانند نشانی شبکهٔ شما را پردازش کنند.']],
    ['انتخاب‌های شما',['در تنظیمات حساب می‌توانید نسخه‌ای از داده‌های خود را دانلود یا آن‌ها را حذف کنید. حذف، پروفایل، سندها، پلان‌ها، بورسیه‌های ذخیره‌شده و درخواست‌های تأیید را از پایگاه دادهٔ بورس‌یار پاک می‌کند، اما حساب ورود شما را حذف نمی‌کند.']]
   ],
   pending:['چه کسی مسئول بورس‌یار است و چگونه می‌توان با او تماس گرفت','معلومات و نسخه‌های پشتیبان چه مدت نگه‌داری می‌شوند','مبنای حقوقی استفاده از معلومات شما و قواعد مربوط به دانشجویان زیر ۱۸ سال','معلومات شما در کدام کشورها پردازش می‌شود','چگونه می‌توان خود حساب ورود را حذف کرد']
  },
  terms:{
   title:'شرایط استفاده',
   intro:'این صفحه توضیح می‌دهد که بورس‌یار چه کاری می‌کند و چه کاری نمی‌کند.',
   sections:[
    ['بورس‌یار چیست',['بورس‌یار کمک می‌کند شرایط بورسیه را بخوانید و با معلوماتی که خودتان می‌دهید مقایسه کنید. بورس‌یار بورسیه نمی‌دهد، درخواست ارسال نمی‌کند و دربارهٔ پذیرش تصمیم نمی‌گیرد.']],
    ['منبع رسمی را بررسی کنید',['مهلت‌ها و شرایط ممکن است تغییر کنند. پیش از درخواست، همیشه آن‌ها را در وب‌سایت رسمی تأیید کنید. نتیجهٔ «نامشخص» یعنی بورس‌یار شواهد کافی ندارد.']],
    ['معلومات شما',['فقط معلومات خودتان یا معلوماتی را که اجازهٔ استفاده از آن را دارید وارد کنید. بررسی متنی که از سند خوانده شده بر عهدهٔ شماست.']],
    ['استفادهٔ منصفانه',['بورس‌یار شمار درخواست‌های هر حساب در زمان کوتاه را محدود می‌کند تا سرویس برای همه در دسترس بماند. برای باز کردن سوابق دیگران یا مختل کردن سرویس تلاش نکنید.']],
    ['سرویس آزمایشی',['این سرویس ممکن است تغییر کند، متوقف شود یا دوباره فقط با دعوت در دسترس باشد. از هر چیزی که لازم دارید نسخه‌ای دانلود کنید.']]
   ],
   pending:['نام و نشانی گردانندهٔ سرویس','قانون حاکم و شیوهٔ رسیدگی به اختلاف','حدود مسئولیت','حداقل سن و رضایت سرپرست','شیوهٔ تعلیق یا بستن حساب‌ها']
  }
 },
 ps:{
  draftTitle:'مسوده، یوازې د بیاکتنې لپاره',
  draftBody:'دا متن نه دی تایید شوی او حقوقي تړون نه دی. د پروژې مسوول به وروستۍ بڼه خلکو ته د بورس‌یار له پرانیستلو مخکې خپره کړي.',
  version:'د مسودې نسخه',
  pendingTitle:'هغه څه چې د پروژې مسوول یې باید لا وټاکي',
  privacy:{
   title:'د محرمیت تګلاره',
   intro:'دا پاڼه تشریح کوي چې د بورس‌یار اوسنی سافټویر ستاسو له معلوماتو سره څه کوي.',
   sections:[
    ['ستاسو حساب',['ننوتل د Google Firebase له لارې ترسره کېږي. دا خدمت ستاسو د برېښنالیک پته، ستاسو نوم که یې ورکړئ، او دا ساتي چې پته تایید شوې که نه. بورس‌یار هېڅکله ستاسو پټنوم نه ویني.']],
    ['د شخصي وسیلو د کارولو پر مهال څه ساتل کېږي',['ستاسو تعلیمي پروفایل او هر شخصي جزئیات چې ور زیات یې کړئ.','د هغو اسنادو متن چې تاسو یې پخپله ساتئ، تر ۱۰ پورې. د PDF فایلونه او انځورونه ستاسو په براوزر کې لوستل کېږي او اصلي فایل نه لېږل کېږي.','ستاسو د غوښتنلیک پلانونه، یادښتونه، کارونه او ساتل شوي بورسونه.','هغه غوښتنې چې د سند د تایید لپاره یې کوئ.']],
    ['څه په دې براوزر کې پاتې کېږي',['ستاسو د ژبې انتخاب، ساتل شوي بورسونه او ستاسو د پلانونو کاپي، څو له اړیکې پرته هم کار وکړي. د براوزر د معلوماتو پاکول یې له دې وسیلې لرې کوي.']],
    ['د بورسونو هغه پاڼې چې له بورس‌یار یې لوستل غواړئ',['د بورس‌یار سرور هغه عامه پته پرانیزي چې تاسو یې لیکئ او متن یې تاسو ته ښيي. ستاسو اسناد هغه وېب‌پاڼې ته نه لېږل کېږي.']],
    ['هغه خدمتونه چې بورس‌یار چلوي',['Google Firebase ننوتل برابروي. Vercel وېب‌پاڼه وړاندې کوي، Render سرور چلوي او شخصي ریکارډونه د Supabase په ډېټابېس یا د سرور پر خپل ډیسک ساتل کېږي. دا خدمتونه ښايي تخنیکي معلومات لکه ستاسو د شبکې پته پروسس کړي.']],
    ['ستاسو انتخابونه',['د حساب په تنظیماتو کې د خپلو معلوماتو کاپي ډاونلوډ کولی یا یې ړنګولی شئ. ړنګول ستاسو پروفایل، اسناد، پلانونه، ساتل شوي بورسونه او د تایید غوښتنې د بورس‌یار له ډېټابېس لرې کوي، خو ستاسو د ننوتلو حساب نه ړنګوي.']]
   ],
   pending:['د بورس‌یار مسوول څوک دی او اړیکه ورسره څنګه نیول کېږي','معلومات او ملاتړي کاپي تر څه مودې ساتل کېږي','ستاسو د معلوماتو د کارولو حقوقي بنسټ او له ۱۸ کلونو کم عمره زده‌کوونکو لپاره قواعد','ستاسو معلومات په کومو هېوادونو کې پروسس کېږي','پخپله د ننوتلو حساب څنګه ړنګېدلی شي']
  },
  terms:{
   title:'د کارولو شرطونه',
   intro:'دا پاڼه تشریح کوي چې بورس‌یار څه کوي او څه نه کوي.',
   sections:[
    ['بورس‌یار څه دی',['بورس‌یار مرسته کوي چې د بورس شرطونه ولولئ او له هغو معلوماتو سره یې پرتله کړئ چې تاسو یې ورکوئ. بورس‌یار بورس نه ورکوي، غوښتنلیک نه لېږي او د منلو پرېکړه نه کوي.']],
    ['رسمي سرچینه وګورئ',['نېټې او شرطونه بدلېدلی شي. له غوښتنې مخکې یې تل په رسمي وېب‌پاڼه کې تایید کړئ. د «نامعلوم» پایله دا مانا لري چې بورس‌یار کافي شواهد نه لري.']],
    ['ستاسو معلومات',['یوازې خپل معلومات یا هغه معلومات ور زیات کړئ چې د کارولو اجازه یې لرئ. له سند څخه د لوستل شوي متن کتل ستاسو مسوولیت دی.']],
    ['منصفانه کارونه',['بورس‌یار په لنډ وخت کې د هر حساب د غوښتنو شمېر محدودوي، څو خدمت ټولو ته پاتې شي. د بل چا د ریکارډونو د پرانیستلو یا د خدمت د ګډوډولو هڅه مه کوئ.']],
    ['ازمېښتي خدمت',['دا خدمت بدلېدلی، درېدلی یا بېرته یوازې د بلنې له مخې کېدلی شي. د هر هغه څه کاپي ډاونلوډ کړئ چې ورته اړتیا لرئ.']]
   ],
   pending:['د چلوونکي نوم او پته','پلي کېدونکی قانون او د شخړو د حل لاره','د مسوولیت حدونه','لږ تر لږه عمر او د سرپرست رضایت','حسابونه څنګه ځنډول یا تړل کېږي']
  }
 }
};
