// Homepage narrative copy. One table per language so the shell never falls back
// to English mid-sentence; every string here is product copy, not machine text.
const en = {
 kicker: 'Educational intelligence',
 heroNote: 'Explore without an account. Nothing is submitted on your behalf.',
 instrument: {
  head: 'Document → evidence',
  sample: 'Sample',
  docCaption: 'Official transcript · sample only',
  read: 'Read the transcript',
  extracted: 'Extracted evidence',
  ledgerTitle: 'Requirement check',
  ledgerNote: 'Sample requirement',
  degreeLabel: 'Degree level',
  asks: 'The programme asks for a bachelor’s degree',
  empty: 'Select a degree',
  associate: 'Associate degree',
  bachelor: 'Bachelor’s degree',
  master: 'Master’s degree',
  waiting: 'Read the transcript to fill this field.',
  ready: 'Suggested from the transcript — review or change it.',
  edited: 'Edited by you. The transcript itself is unchanged.',
  langLabel: 'Language test',
  langNote: 'No language evidence in this sample',
  transcriptLabel: 'Transcript',
  transcriptNote: 'Official document attached',
  nextLabel: 'Next step',
  nextChoose: 'Read the transcript to fill the degree field.',
  nextMet: 'Check which language tests this programme accepts.',
  nextMinimum: 'Check the minimum degree requirement in the official source.',
  pause: 'Pause animation',
  play: 'Play animation',
  evidence: [
   ['Degree awarded', 'B.Sc.', 'transcript'],
   ['Cumulative GPA', '3.72 / 4.00', 'transcript'],
   ['Language test', 'Not found', 'unknown']
  ]
 },
 chain: {
  eyebrow: 'How BursYar works',
  title: 'Evidence in. Clear decisions out.',
  lead: 'Every status traces back to a document you supplied or a source you can open yourself.',
  steps: [
   ['01', 'Documents', 'A transcript, certificate or test result you already hold.'],
   ['02', 'Evidence', 'The reader extracts fields you can review, correct or reject.'],
   ['03', 'Requirements', 'Each one is marked met, not met or unknown — never guessed.'],
   ['04', 'Opportunities', 'You see what is realistic, and exactly what would change it.']
  ],
  start: 'Start here',
  options: [
   ['Find scholarships', 'Research leads with official sources', 'find'],
   ['Understand a scholarship', 'Compare one programme with your evidence', 'check'],
   ['Prepare my profile', 'Documents, qualifications and language evidence', 'prepare']
  ],
  reassurance: 'BursYar never submits an application for you.'
 },
 story: {
  eyebrow: 'FROM EVIDENCE TO OPPORTUNITY',
  title: 'Your evidence tells a clearer story.',
  lead: 'BursYar connects what your documents actually say to requirements you can read for yourself. Unknowns stay unknown until evidence exists.',
  cta: 'See a guided example (fictional data)',
  footnote: 'Concept illustration — actual results require evidence and source review.'
 },
 opportunities: {
  label: 'Opportunities to explore',
  title: 'A place to begin.',
  note: 'Research leads, not verified openings. Recheck dates and eligibility at the official source.',
  browse: 'Browse scholarships',
  open: 'Open program source'
 },
 discovery: {
  eyebrow: 'Discover possibilities',
  title: 'A world of possibilities. A clearer way forward.',
  lead: 'Explore research leads, open the official source, then compare the program requirements with your own evidence.',
  cta: 'Browse scholarships',
  footnote: 'Concept illustration — no opening or eligibility status is verified by this artwork.'
 },
 workbench: {
  eyebrow: 'Your workspace',
  title: 'Everything you have, in one place.',
  lead: 'Read a source, review your documents and check your profile. When you sign in, your work is saved to your account — never shared without you.',
  setup: 'Profile and documents',
  example: 'Guided example (fictional data)',
  guidance: 'Step-by-step guidance',
  local: 'Assessment without an AI provider'
 },
 pathfinder: {
  eyebrow: 'PathFinder',
  title: 'Your path, mapped.',
  note: 'Guidance appears here once an assessment exists. Nothing is marked complete without evidence.',
  next: 'Your next actions',
  empty: 'Your next steps will appear here after you assess a scholarship source.',
  emptyCta: 'Read a scholarship source first',
  checkNote: 'Check unresolved conditions with the institution before applying.'
 },
 footer: {
  tagline: 'Evidence-grounded educational intelligence for Afghan students. Scholarships, requirements and next steps in English, Dari and Pashto.',
  explore: 'Explore',
  trust: 'Trust',
  account: 'Account',
  privacy: 'Privacy',
  sources: 'Sources and verification',
  howItWorks: 'How results work',
  signIn: 'Sign in',
  dashboard: 'Dashboard',
  privacyNote: 'Your documents stay private. Nothing is submitted on your behalf.',
  rights: '© 2026 BursYar'
 }
};

const fa = {
 kicker: 'هوش آموزشی',
 heroNote: 'بدون حساب کاربری ببینید. هیچ درخواستی از طرف شما ارسال نمی‌شود.',
 instrument: {
  head: 'از مدرک تا شواهد',
  sample: 'نمونه',
  docCaption: 'ریزنمرات رسمی · فقط نمونه',
  read: 'خواندن ریزنمرات',
  extracted: 'شواهد استخراج‌شده',
  ledgerTitle: 'بررسی شرایط',
  ledgerNote: 'شرط نمونه',
  degreeLabel: 'مقطع تحصیلی',
  asks: 'برنامه مدرک کارشناسی می‌خواهد',
  empty: 'انتخاب مقطع',
  associate: 'کاردانی',
  bachelor: 'کارشناسی',
  master: 'کارشناسی ارشد',
  waiting: 'ریزنمرات را بخوانید تا این فیلد پر شود.',
  ready: 'از روی ریزنمرات پیشنهاد شده است — بازبینی یا تغییر دهید.',
  edited: 'شما این مقدار را تغییر دادید. خودِ مدرک تغییری نکرده است.',
  langLabel: 'آزمون زبان',
  langNote: 'در این نمونه شاهد زبانی وجود ندارد',
  transcriptLabel: 'ریزنمرات',
  transcriptNote: 'مدرک رسمی پیوست شده است',
  nextLabel: 'قدم بعدی',
  nextChoose: 'برای پر شدن فیلد مدرک، ریزنمرات را بخوانید.',
  nextMet: 'بررسی کنید این برنامه کدام آزمون‌های زبان را می‌پذیرد.',
  nextMinimum: 'حداقل مدرک مورد نیاز را در منبع رسمی بررسی کنید.',
  pause: 'توقف حرکت',
  play: 'پخش حرکت',
  evidence: [
   ['مدرک اعطاشده', 'B.Sc.', 'ریزنمرات'],
   ['معدل کل', '۳٫۷۲ از ۴٫۰۰', 'ریزنمرات'],
   ['آزمون زبان', 'یافت نشد', 'نامشخص']
  ]
 },
 chain: {
  eyebrow: 'بورس‌یار چگونه کار می‌کند',
  title: 'شواهد وارد می‌شود، تصمیم روشن بیرون می‌آید.',
  lead: 'هر وضعیت به مدرکی که شما داده‌اید یا منبعی که خودتان می‌توانید باز کنید برمی‌گردد.',
  steps: [
   ['۰۱', 'مدارک', 'ریزنمرات، تصدیق یا نتیجهٔ آزمونی که دارید.'],
   ['۰۲', 'شواهد', 'خوانشگر فیلدهایی را استخراج می‌کند که بازبینی و اصلاح کنید.'],
   ['۰۳', 'شرایط', 'هر شرط برآورده، برآورده‌نشده یا نامشخص علامت می‌خورد — بدون حدس.'],
   ['۰۴', 'فرصت‌ها', 'می‌بینید چه چیزی واقع‌بینانه است و چه چیزی آن را تغییر می‌دهد.']
  ],
  start: 'از اینجا شروع کنید',
  options: [
   ['یافتن بورسیه‌ها', 'فرصت‌های پژوهشی با منابع رسمی', 'find'],
   ['بررسی یک بورسیه', 'مقایسهٔ یک برنامه با شواهد شما', 'check'],
   ['آماده‌کردن پروفایل', 'مدارک، مدارک تحصیلی و شواهد زبانی', 'prepare']
  ],
  reassurance: 'بورس‌یار هرگز به‌جای شما درخواست ارسال نمی‌کند.'
 },
 story: {
  eyebrow: 'از مدرک تا فرصت',
  title: 'شواهد شما داستان روشن‌تری می‌گوید.',
  lead: 'بورس‌یار آنچه مدارک شما واقعاً می‌گوید را به شرایطی که خودتان می‌خوانید پیوند می‌دهد. آنچه معلوم نیست، تا رسیدن شاهد نامشخص می‌ماند.',
  cta: 'مشاهدهٔ نمونهٔ راهنما (اطلاعات فرضی)',
  footnote: 'تصویر مفهومی است؛ نتیجهٔ واقعی به بررسی مدرک و منبع نیاز دارد.'
 },
 opportunities: {
  label: 'فرصت‌هایی برای بررسی',
  title: 'جایی برای شروع.',
  note: 'فرصت‌های پژوهشی، نه پذیرش تأییدشده. تاریخ‌ها و شرایط را در منبع رسمی دوباره بررسی کنید.',
  browse: 'مشاهدهٔ بورسیه‌ها',
  open: 'بازکردن منبع برنامه'
 },
 discovery: {
  eyebrow: 'کشف فرصت‌ها',
  title: 'دنیایی از فرصت‌ها، با مسیری روشن‌تر.',
  lead: 'فرصت‌ها را بررسی کنید، منبع رسمی را باز کنید و سپس شرایط برنامه را با شواهد خود بسنجید.',
  cta: 'مشاهدهٔ بورسیه‌ها',
  footnote: 'تصویر مفهومی است؛ هیچ فرصت یا واجدشرایط‌بودنی در این بخش تأیید نشده است.'
 },
 workbench: {
  eyebrow: 'فضای کاری شما',
  title: 'همهٔ داشته‌های شما، در یک جا.',
  lead: 'یک منبع را بخوانید، مدارک خود را بازبینی کنید و پروفایل خود را بسنجید. با ورود به حساب، کار شما ذخیره می‌شود و بدون اجازهٔ شما به اشتراک گذاشته نمی‌شود.',
  setup: 'پروفایل و مدارک',
  example: 'نمونهٔ راهنما (اطلاعات فرضی)',
  guidance: 'راهنمای گام‌به‌گام',
  local: 'ارزیابی بدون ارائه‌دهندهٔ هوش مصنوعی'
 },
 pathfinder: {
  eyebrow: 'مسیر‌یاب',
  title: 'مسیر شما، روشن و مشخص.',
  note: 'پس از ارزیابی، راهنمایی در این بخش نمایش داده می‌شود. هیچ مرحله‌ای بدون مدرک تکمیل‌شده محسوب نمی‌شود.',
  next: 'گام‌های بعدی شما',
  empty: 'پس از ارزیابی منبع یک بورسیه، گام‌های بعدی شما اینجا نمایش داده می‌شود.',
  emptyCta: 'نخست منبع یک بورسیه را بخوانید',
  checkNote: 'پیش از درخواست، شرایط حل‌نشده را با مؤسسه بررسی کنید.'
 },
 footer: {
  tagline: 'هوش آموزشی مبتنی بر شواهد برای دانشجویان افغان؛ بورسیه‌ها، شرایط و گام‌های بعدی به انگلیسی، دری و پشتو.',
  explore: 'کاوش',
  trust: 'اعتماد',
  account: 'حساب',
  privacy: 'حریم خصوصی',
  sources: 'منابع و صحت‌سنجی',
  howItWorks: 'نتیجه‌ها چگونه کار می‌کنند',
  signIn: 'ورود',
  dashboard: 'داشبورد',
  privacyNote: 'مدارک شما خصوصی می‌ماند. هیچ درخواستی از طرف شما ارسال نمی‌شود.',
  rights: '© ۲۰۲۶ بورس‌یار'
 }
};

const ps = {
 kicker: 'تعلیمي ځیرکتیا',
 heroNote: 'له حساب پرته وګورئ. ستاسو په استازیتوب هېڅ غوښتنلیک نه لېږل کېږي.',
 instrument: {
  head: 'له سند څخه شواهدو ته',
  sample: 'بېلګه',
  docCaption: 'رسمي کارنامه · یوازې بېلګه',
  read: 'کارنامه ولولئ',
  extracted: 'رایستل شوي شواهد',
  ledgerTitle: 'د شرطونو کتنه',
  ledgerNote: 'بېلګه شرط',
  degreeLabel: 'د زده‌کړو کچه',
  asks: 'پروګرام لیسانس غواړي',
  empty: 'کچه وټاکئ',
  associate: 'دوه کلن سند',
  bachelor: 'لیسانس',
  master: 'ماسټري',
  waiting: 'دې برخې ته د ډکولو لپاره کارنامه ولولئ.',
  ready: 'له کارنامې وړاندیز شوی — بیاکتنه یا بدلون یې وکړئ.',
  edited: 'تاسو دا ارزښت بدل کړ. پخپله سند نه دی بدل شوی.',
  langLabel: 'د ژبې ازموینه',
  langNote: 'په دې بېلګه کې د ژبې شواهد نشته',
  transcriptLabel: 'کارنامه',
  transcriptNote: 'رسمي سند ضمیمه شوی',
  nextLabel: 'بل ګام',
  nextChoose: 'د کچې برخې د ډکولو لپاره کارنامه ولولئ.',
  nextMet: 'وګورئ چې دا پروګرام کومې ژبې ازموینې مني.',
  nextMinimum: 'په رسمي سرچینه کې لږ تر لږه تحصیلي شرط وګورئ.',
  pause: 'حرکت ودروئ',
  play: 'حرکت پیل کړئ',
  evidence: [
   ['ورکړل شوی سند', 'B.Sc.', 'کارنامه'],
   ['ټولیز اوسط', '۳٫۷۲ له ۴٫۰۰', 'کارنامه'],
   ['د ژبې ازموینه', 'ونه موندل شوه', 'نامعلوم']
  ]
 },
 chain: {
  eyebrow: 'بورس‌یار څنګه کار کوي',
  title: 'شواهد داخلېږي. روښانه پرېکړه راوځي.',
  lead: 'هر حالت هغه سند ته ورګرځي چې تاسو ورکړی یا هغې سرچینې ته چې پخپله یې پرانیستلای شئ.',
  steps: [
   ['۰۱', 'اسناد', 'کارنامه، تصدیق یا د ازموینې پایله چې تاسو لرئ.'],
   ['۰۲', 'شواهد', 'لوستونکی هغه برخې راباسي چې بیاکتنه، سمون یا رد یې کړئ.'],
   ['۰۳', 'شرطونه', 'هر شرط پوره، ناپوره یا نامعلوم ښودل کېږي — پرته له اټکل.'],
   ['۰۴', 'فرصتونه', 'ګورئ څه واقعي دي او څه یې بدلولای شي.']
  ],
  start: 'له دې ځایه پیل کړئ',
  options: [
   ['بورسونه ومومئ', 'څېړنیز فرصتونه له رسمي سرچینو سره', 'find'],
   ['د بورس پوهېدل', 'یو پروګرام له خپلو شواهدو سره پرتله کړئ', 'check'],
   ['خپل پروفایل چمتو کول', 'اسناد، تحصیلي اسناد او د ژبې شواهد', 'prepare']
  ],
  reassurance: 'بورس‌یار هېڅکله ستاسو پر ځای غوښتنلیک نه لېږي.'
 },
 story: {
  eyebrow: 'له سند څخه تر فرصت',
  title: 'ستاسو شواهد روښانه کیسه کوي.',
  lead: 'بورس‌یار هغه څه چې ستاسو اسناد واقعاً وایي له هغو شرطونو سره تړي چې پخپله یې لولئ. نامعلوم تر شواهدو پورې نامعلوم پاتې کېږي.',
  cta: 'لارښوود بېلګه وګورئ (فرضي معلومات)',
  footnote: 'انځوریزه بېلګه؛ اصلي پایله د سند او سرچینې کتنې ته اړتیا لري.'
 },
 opportunities: {
  label: 'د څېړلو فرصتونه',
  title: 'د پیل ځای.',
  note: 'څېړنیز فرصتونه، نه تایید شوې پرانیستې. نېټې او شرایط په رسمي سرچینه کې بیا وګورئ.',
  browse: 'بورسونه وګورئ',
  open: 'د پروګرام سرچینه پرانیزئ'
 },
 discovery: {
  eyebrow: 'فرصتونه ومومئ',
  title: 'د فرصتونو نړۍ، روښانه لاره.',
  lead: 'فرصتونه وګورئ، رسمي سرچینه پرانیزئ، بیا د پروګرام شرطونه له خپلو شواهدو سره پرتله کړئ.',
  cta: 'بورسونه وګورئ',
  footnote: 'انځوریزه بېلګه؛ دلته هېڅ فرصت یا وړتوب نه دی تایید شوی.'
 },
 workbench: {
  eyebrow: 'ستاسو کاري ځای',
  title: 'هر څه چې لرئ، په یو ځای کې.',
  lead: 'یوه سرچینه ولولئ، خپل اسناد بیاکتنه کړئ او پروفایل وګورئ. کله چې ننوځئ، کار مو ستاسو په حساب کې ساتل کېږي او پرته له اجازې نه شریکېږي.',
  setup: 'پروفایل او اسناد',
  example: 'لارښوود بېلګه (فرضي معلومات)',
  guidance: 'ګام په ګام لارښوونې',
  local: 'له AI پرته ارزونه'
 },
 pathfinder: {
  eyebrow: 'لارموندونکی',
  title: 'ستاسې لاره، روښانه.',
  note: 'تر ارزونې وروسته دلته لارښوونې ښودل کېږي. هېڅ پړاو له شواهدو پرته بشپړ نه ګڼل کېږي.',
  next: 'ستاسې راتلونکي ګامونه',
  empty: 'تر هغه چې د بورس سرچینه وارزوئ، ستاسو راتلونکي ګامونه دلته ښکاري.',
  emptyCta: 'لومړی د بورس سرچینه ولولئ',
  checkNote: 'تر غوښتنلیک مخکې حل نه شوې شرایط له ادارې سره وګورئ.'
 },
 footer: {
  tagline: 'د افغان زده‌کوونکو لپاره پر شواهدو ولاړه تعلیمي ځیرکتیا؛ بورسونه، شرطونه او راتلونکي ګامونه په انګلیسي، دري او پښتو.',
  explore: 'کتنه',
  trust: 'باور',
  account: 'حساب',
  privacy: 'محرمیت',
  sources: 'سرچینې او تایید',
  howItWorks: 'پایلې څنګه کار کوي',
  signIn: 'ننوتل',
  dashboard: 'ډشبورډ',
  privacyNote: 'ستاسو اسناد محرم پاتې کېږي. ستاسو په استازیتوب هېڅ غوښتنلیک نه لېږل کېږي.',
  rights: '© ۲۰۲۶ بورس‌یار'
 }
};

export const homeCopy = {en, fa, ps};
