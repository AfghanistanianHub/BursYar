// Homepage narrative copy. One table per language so the shell never falls back
// to English mid-sentence; every string here is product copy, not machine text.
const en = {
 kicker: 'Scholarship requirement checker',
 home: 'Home',
 toolsBack: '← Back to overview',
 heroNote: 'Explore without an account. Nothing is submitted on your behalf.',
 instrument: {
  head: 'Document → evidence',
  seam: 'Extracted',
  stage: 'Reading a sample transcript',
  sample: 'Sample',
  docCaption: 'Official transcript · sample only',
  paperAria: 'Sample academic transcript from Kabul University',
  read: 'Read the transcript',
  extracted: 'Extracted evidence',
  ledgerTitle: 'Requirement check',
  ledgerNote: 'Sample',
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
   ['GPA', '3.72/4.00', 'transcript'],
   ['Language test', 'Not found', 'unknown']
  ]
 },
 chain: {
  eyebrow: 'How it works',
  title: 'One document. Four honest states.',
  lead: 'Each stage is something you can open, review and correct. Nothing is inferred from a name, a country or a guess.',
  steps: [
   ['01', 'Document', 'A transcript, certificate or test result you already hold.'],
   ['02', 'Evidence', 'The fields that matter, lifted out for your review.'],
   ['03', 'Requirement', 'Met, not met or unknown — each with its source.'],
   ['04', 'Route', 'One next step, specific to that state.']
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
  title: 'Three places to begin.',
  note: 'Research leads, not verified openings. Recheck dates and eligibility at the official source.',
  browse: 'Browse scholarships',
  open: 'Open program source',
  compare: 'Requirements not yet compared',
  slot: 'Requirement',
  featured: 'Lead'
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
  title: 'A desk that keeps the evidence straight.',
  lead: 'Profile, documents and requirement checks sit together. You decide what is saved and what is shared.',
  setup: 'Profile and documents',
  example: 'Guided example (fictional data)',
  guidance: 'Step-by-step guidance',
  source: 'Analyse an official source',
  local: 'Check eligibility with offline rules',
  eligibility: 'Eligibility check (fictional requirements)',
  saved: 'Saved to your account when you sign in. Nothing is submitted on your behalf.',
  desk: [
   ['Profile', 'Declared once, reviewable any time.'],
   ['Documents', 'Transcripts and certificates you add.'],
   ['Evidence', 'Fields extracted for your approval.'],
   ['Decision', 'A route you can act on.']
  ],
  actionProfile: 'Open profile and documents',
  actionSource: 'Analyse a source',
  actionEligibility: 'See an eligibility check',
  tools: 'The tools behind the desk',
  toolsNote: 'Open only what you need. Every panel reads and writes the same reviewed information.',
  noDocsNote: 'No document ready yet? You can still enter your profile manually — missing evidence stays honestly marked as unknown.',
  noDocsAction: 'Continue to profile'
 },
 pathfinder: {
  eyebrow: 'PathFinder',
  title: 'Three verdicts. Three honest routes.',
  note: 'A missing document is not a rejection. Each state opens exactly one next step.',
  next: 'Your next actions',
  empty: 'Your next steps will appear here after you assess a scholarship source.',
  emptyCta: 'Read a scholarship source first',
  checkNote: 'Check unresolved conditions with the institution before applying.',
  legendTitle: 'How a route is chosen',
  outcomeCta: ['See how to apply', 'Add the missing evidence', 'Compare another programme'],
  outcomes: [
   ['met', 'Apply through the official route', 'Every stated requirement is covered by evidence you reviewed.'],
   ['unknown', 'Collect the missing evidence', 'Not enough to decide. Ask the institution, take the test, or add the document.'],
   ['not_met', 'Change the target, not the facts', 'A different programme, level or intake — with its own requirements.'],
  ]
 },
 cta: {
  eyebrow: 'Begin',
  title: 'Start with the document you already have.',
  lead: 'Reading it takes a minute. Deciding what to do next takes less.',
  primary: 'Review my documents',
  secondary: 'Browse scholarships',
  trust: 'No account needed to look. Nothing is submitted for you.'
 },
 resources: {
  title: 'Sources, examples and method.',
  note: 'Open the research list, the sample records and the product method. Nothing here is an application.',
  open: 'Scholarship catalogue and research method'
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
 kicker: 'بررسی شرایط بورسیه',
 home: 'خانه',
 toolsBack: '→ بازگشت به صفحهٔ اصلی',
 heroNote: 'بدون حساب کاربری ببینید. هیچ درخواستی از طرف شما ارسال نمی‌شود.',
 instrument: {
  head: 'از مدرک تا شواهد',
  seam: 'استخراج‌شده',
  stage: 'خواندن یک ریزنمرات نمونه',
  sample: 'نمونه',
  docCaption: 'ریزنمرات رسمی · فقط نمونه',
  paperAria: 'نمونهٔ ترانسکریپت تحصیلی از دانشگاه کابل',
  read: 'خواندن ریزنمرات',
  extracted: 'شواهد استخراج‌شده',
  ledgerTitle: 'بررسی شرایط',
  ledgerNote: 'نمونه',
  degreeLabel: 'مقطع تحصیلی',
  asks: 'برنامه مدرک لیسانس می‌خواهد',
  empty: 'انتخاب مقطع',
  associate: 'کاردانی',
  bachelor: 'لیسانس',
  master: 'ماستری',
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
   ['معدل', '۳٫۷۲/۴٫۰۰', 'ریزنمرات'],
   ['آزمون زبان', 'یافت نشد', 'نامشخص']
  ]
 },
 chain: {
  eyebrow: 'چگونه کار می‌کند',
  title: 'یک مدرک، چهار وضعیت صادقانه.',
  lead: 'هر مرحله را می‌توانید باز کنید، بازبینی و اصلاح کنید. هیچ چیز از روی نام، کشور یا حدس ساخته نمی‌شود.',
  steps: [
   ['۰۱', 'مدرک', 'ریزنمرات، تصدیق یا نتیجهٔ آزمونی که دارید.'],
   ['۰۲', 'شواهد', 'همان فیلدهایی که مهم‌اند، برای بازبینی شما جدا می‌شوند.'],
   ['۰۳', 'شرط', 'برآورده، برآورده‌نشده یا نامشخص — هر یک با منبع خود.'],
   ['۰۴', 'مسیر', 'یک گام بعدی، دقیقاً برای همان وضعیت.']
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
  title: 'سه نقطهٔ شروع.',
  note: 'فرصت‌های پژوهشی، نه پذیرش تأییدشده. تاریخ‌ها و شرایط را در منبع رسمی دوباره بررسی کنید.',
  browse: 'مشاهدهٔ بورسیه‌ها',
  open: 'بازکردن منبع برنامه',
  compare: 'شرایط هنوز مقایسه نشده',
  slot: 'شرط',
  featured: 'سرنخ'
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
  title: 'میز کاری که شواهد را سرِ جای خود نگه می‌دارد.',
  lead: 'پروفایل، مدارک و بررسی شرایط در یک جا. خودتان تعیین می‌کنید چه چیزی ذخیره یا به اشتراک گذاشته شود.',
  setup: 'پروفایل و مدارک',
  example: 'نمونهٔ راهنما (اطلاعات فرضی)',
  guidance: 'راهنمای گام‌به‌گام',
  source: 'تحلیل یک منبع رسمی',
  local: 'بررسی شرایط با قواعد آفلاین',
  eligibility: 'بررسی شرایط (شرایط فرضی)',
  saved: 'با ورود به حساب ذخیره می‌شود. هیچ درخواستی از طرف شما ارسال نمی‌شود.',
  desk: [
   ['پروفایل', 'یک‌بار اعلام می‌شود، هر زمان بازبینی می‌شود.'],
   ['مدارک', 'ریزنمرات و تصدیق‌هایی که اضافه می‌کنید.'],
   ['شواهد', 'فیلدهای استخراج‌شده برای تأیید شما.'],
   ['تصمیم', 'مسیری که می‌توانید روی آن اقدام کنید.']
  ],
  actionProfile: 'بازکردن پروفایل و مدارک',
  actionSource: 'تحلیل یک منبع',
  actionEligibility: 'دیدن یک بررسی شرایط',
  tools: 'ابزارهای پشت این میز',
  toolsNote: 'فقط آنچه لازم دارید باز کنید. همهٔ بخش‌ها همان اطلاعات بازبینی‌شده را می‌خوانند.',
  noDocsNote: 'هنوز مدرکی آماده ندارید؟ می‌توانید اطلاعات پروفایل خود را دستی وارد کنید. مواردی که برای آن‌ها مدرک ندارید، «نامشخص» باقی می‌مانند.',
  noDocsAction: 'ادامه به پروفایل'
 },
 pathfinder: {
  eyebrow: 'مسیر‌یاب',
  title: 'سه حکم، سه مسیر صادقانه.',
  note: 'نبودِ یک مدرک به معنای رد شدن نیست. هر وضعیت دقیقاً یک گام بعدی باز می‌کند.',
  next: 'گام‌های بعدی شما',
  empty: 'پس از ارزیابی منبع یک بورسیه، گام‌های بعدی شما اینجا نمایش داده می‌شود.',
  emptyCta: 'نخست منبع یک بورسیه را بخوانید',
  checkNote: 'پیش از درخواست، شرایط حل‌نشده را با دانشگاه بررسی کنید.',
  legendTitle: 'مسیر چگونه انتخاب می‌شود',
  outcomeCta: ['مسیر درخواست را ببینید', 'شاهد ناقص را اضافه کنید', 'برنامهٔ دیگری را مقایسه کنید'],
  outcomes: [
   ['met', 'از مسیر رسمی درخواست دهید', 'همهٔ شرایط اعلام‌شده با شواهد بازبینی‌شده پوشش داده شده است.'],
   ['unknown', 'شاهد ناقص را گردآوری کنید', 'برای تصمیم کافی نیست: از دانشگاه بپرسید، آزمون دهید یا مدرک را اضافه کنید.'],
   ['not_met', 'هدف را تغییر دهید، نه واقعیت را', 'برنامه، مقطع یا دورهٔ دیگری — با شرایط خودش.'],
  ]
 },
 cta: {
  eyebrow: 'آغاز',
  title: 'با همان مدرکی شروع کنید که دارید.',
  lead: 'خواندنش یک دقیقه وقت می‌گیرد؛ تصمیم بعدی کمتر.',
  primary: 'بررسی مدارک من',
  secondary: 'مشاهدهٔ بورسیه‌ها',
  trust: 'برای دیدن، حساب لازم نیست. هیچ درخواستی از طرف شما ارسال نمی‌شود.'
 },
 resources: {
  title: 'منابع، نمونه‌ها و روش کار.',
  note: 'فهرست پژوهش، رکوردهای نمونه و روش محصول را باز کنید. هیچ‌کدام درخواست نیست.',
  open: 'فهرست بورسیه‌ها و روش پژوهش'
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
  dashboard: 'پیشخوان',
  privacyNote: 'مدارک شما خصوصی می‌ماند. هیچ درخواستی از طرف شما ارسال نمی‌شود.',
  rights: '© ۲۰۲۶ بورس‌یار'
 }
};

const ps = {
 kicker: 'د بورس د شرطونو کتنه',
 home: 'کور',
 toolsBack: '→ اصلي پاڼې ته ستنېدل',
 heroNote: 'له حساب پرته وګورئ. ستاسو په استازیتوب هېڅ غوښتنلیک نه لېږل کېږي.',
 instrument: {
  head: 'له سند څخه شواهدو ته',
  seam: 'رایستل شوی',
  stage: 'د بېلګې کارنامې لوستل',
  sample: 'بېلګه',
  docCaption: 'رسمي کارنامه · یوازې بېلګه',
  paperAria: 'د کابل پوهنتون د تحصیلي کارنامې بېلګه',
  read: 'کارنامه ولولئ',
  extracted: 'رایستل شوي شواهد',
  ledgerTitle: 'د شرطونو کتنه',
  ledgerNote: 'بېلګه',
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
   ['اوسط', '۳٫۷۲/۴٫۰۰', 'کارنامه'],
   ['د ژبې ازموینه', 'ونه موندل شوه', 'نامعلوم']
  ]
 },
 chain: {
  eyebrow: 'دا څنګه کار کوي',
  title: 'یو سند، څلور رښتیني حالتونه.',
  lead: 'هر پړاو پرانیستلای، بیاکتلای او سمولای شئ. هېڅ شی له نوم، هېواد یا اټکل څخه نه جوړېږي.',
  steps: [
   ['۰۱', 'سند', 'کارنامه، تصدیق یا د ازموینې پایله چې تاسو لرئ.'],
   ['۰۲', 'شواهد', 'هغه برخې چې مهمې دي، ستاسو د بیاکتنې لپاره بېلې کېږي.'],
   ['۰۳', 'شرط', 'پوره، ناپوره یا نامعلوم — هر یو له خپلې سرچینې سره.'],
   ['۰۴', 'لاره', 'یو راتلونکی ګام، سم د هماغه حالت لپاره.']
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
  title: 'د پیل درې ځایونه.',
  note: 'څېړنیز فرصتونه، نه تایید شوې پرانیستې. نېټې او شرایط په رسمي سرچینه کې بیا وګورئ.',
  browse: 'بورسونه وګورئ',
  open: 'د پروګرام سرچینه پرانیزئ',
  compare: 'شرطونه لا پرتله شوي نه دي',
  slot: 'شرط',
  featured: 'نښه'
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
  title: 'هغه مېز چې شواهد په خپل ځای ساتي.',
  lead: 'پروفایل، اسناد او د شرطونو کتنې یو ځای دي. تاسو ټاکئ څه خوندي شي او څه شریک شي.',
  setup: 'پروفایل او اسناد',
  example: 'لارښوود بېلګه (فرضي معلومات)',
  guidance: 'ګام په ګام لارښوونې',
  source: 'رسمي سرچینه تحلیل کړئ',
  local: 'د وړتوب کتنه د آفلاین قواعدو سره',
  eligibility: 'د وړتوب کتنه (فرضي شرایط)',
  saved: 'کله چې ننوځئ په حساب کې ساتل کېږي. ستاسو په استازیتوب هېڅ غوښتنلیک نه لېږل کېږي.',
  desk: [
   ['پروفایل', 'یو ځل څرګند شي، هر وخت بیاکتل کېږي.'],
   ['اسناد', 'کارنامې او تصدیقونه چې تاسو زیاتوئ.'],
   ['شواهد', 'ستاسو د تایید لپاره رایستل شوې برخې.'],
   ['پرېکړه', 'هغه لاره چې پرې اقدام کولای شئ.'],
  ],
  actionProfile: 'پروفایل او اسناد پرانیزئ',
  actionSource: 'سرچینه تحلیل کړئ',
  actionEligibility: 'د وړتوب کتنه وګورئ',
  tools: 'د مېز شاته وسایل',
  toolsNote: 'یوازې هغه څه پرانیزئ چې اړتیا ورته لرئ. ټول پینلونه هغه معلومات لولي چې بیاکتل شوي.',
  noDocsNote: 'لا مو اسناد نه دي چمتو کړي؟ کولای شئ د خپل پروفایل معلومات په لاسي ډول ثبت کړئ. هغه موارد چې اسناد ورته نه لرئ، «نامعلوم» پاتې کېږي.',
  noDocsAction: 'پروفایل ته دوام ورکړئ'
 },
 pathfinder: {
  eyebrow: 'لارموندونکی',
  title: 'درې پرېکړې، درې رښتینې لارې.',
  note: 'د سند نه شتون ردېدل نه دي. هر حالت یوازې یو راتلونکی ګام پرانیزي.',
  next: 'ستاسو راتلونکي ګامونه',
  empty: 'تر هغه چې د بورس سرچینه وارزوئ، ستاسو راتلونکي ګامونه دلته ښکاري.',
  emptyCta: 'لومړی د بورس سرچینه ولولئ',
  checkNote: 'تر غوښتنلیک مخکې حل نه شوې شرایط له پوهنتون سره وګورئ.',
  legendTitle: 'لاره څنګه ټاکل کېږي',
  outcomeCta: ['د غوښتنلیک لاره وګورئ', 'نیمګړی شاهد زیات کړئ', 'بل پروګرام پرتله کړئ'],
  outcomes: [
   ['met', 'د رسمي لارې له مخې غوښتنلیک', 'ټول ټاکلي شرایط ستاسو د کتل شوو شواهدو پوښلي دي.'],
   ['unknown', 'نیمګړي شواهد راټول کړئ', 'د پرېکړې لپاره کافي نه دي: له پوهنتون وپوښتئ، ازموینه ورکړئ یا سند زیات کړئ.'],
   ['not_met', 'هدف بدل کړئ، نه واقعیت', 'بل پروګرام، کچه یا دوره — له خپلو شرایطو سره.'],
  ]
 },
 cta: {
  eyebrow: 'پیل',
  title: 'له هغه سند سره پیل وکړئ چې لرئ.',
  lead: 'لوستل یې یوه دقیقه نیسي؛ بیا پرېکړه لږ.',
  primary: 'زما اسناد وګورئ',
  secondary: 'بورسونه وګورئ',
  trust: 'د کتلو لپاره حساب نه غواړي. ستاسو په استازیتوب هېڅ نه لېږل کېږي.'
 },
 resources: {
  title: 'سرچینې، بېلګې او د کار طریقه.',
  note: 'د څېړنې لړلیک، بېلګې او د محصول طریقه پرانیزئ. هېڅ یو غوښتنلیک نه دی.',
  open: 'د بورسونو لړلیک او د څېړنې طریقه'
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
