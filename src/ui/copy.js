// Interface copy for the redesigned shell and pages.
// English is the reference. The fa (Dari) and ps (Pashto) tables are DRAFTS
// written for this redesign and are UNREVIEWED pending fluent human review,
// like the rest of the product's fa/ps copy (docs/TRANSLATION-REVIEW.json).
// Programme titles and providers stay in their original language everywhere.

const en = {
 lang: {en: 'English', fa: 'دری', ps: 'پښتو', label: 'Language'},
 nav: {label: 'Main navigation', scholarships: 'Scholarships', check: 'Check a source', how: 'How it works', workspace: 'Workspace', profile: 'Profile', demo: 'Guided example', privacy: 'Privacy', home: 'Home', menu: 'Menu', close: 'Close menu'},
 account: {signIn: 'Sign in', account: 'Account', dashboard: 'Dashboard'},
 common: {newTab: '(opens in a new tab)', official: 'Official source', viewDetails: 'View details', fictional: 'Fictional example', back: 'Back', verifyTip: 'Research lead. Confirm the deadline, funding and eligibility on the official page.', sampleOnly: 'Sample data only', learnMore: 'Learn more'},
 status: {met: 'Met', unknown: 'Unknown', notMet: 'Not met', recheck: 'Needs recheck'},
 deadline: {closes: 'Closes {date}', today: 'Closes today', passed: 'Deadline passed', unknown: 'Deadline unknown', recorded: 'Recorded deadline — not yet confirmed. Check the official source.', inDays: 'in {n} days'},
 funding: {full: 'Full funding', partial: 'Partial funding', unknown: 'Funding not recorded', reported: 'as reported by the source'},
 level: {bachelor: 'Bachelor’s', master: 'Master’s', phd: 'PhD', unknown: 'Level not recorded'},
 landing: {
  eyebrow: 'Scholarship guidance in English, Dari and Pashto',
  title: 'Know what a scholarship asks — and what you can show.', titleAccent: 'what you can show',
  lead: 'BursYar reads official scholarship pages, compares each requirement with your own documents, and tells you plainly what is met, not met or still unknown.',
  primary: 'Browse scholarships', secondary: 'Check a scholarship page',
  trust: ['Free to use', 'No account needed to explore', 'Never submits on your behalf'],
  mock: {label: 'Sample assessment', fictional: 'Fictional', programme: 'Master’s scholarship · sample', summary: '3 of 4 decided', notMetCount: '1 not met', rows: [
   ['Bachelor’s degree', 'met', 'Transcript: B.Sc., 2026'],
   ['GPA of 3.0 or higher', 'met', 'Transcript: 3.72 / 4.00'],
   ['English test (IELTS 6.5)', 'unknown', 'No test result added yet'],
   ['Two years of work experience', 'not_met', 'Profile: 1 year recorded']
  ], next: 'Next step: add an English test result, or ask the provider which alternatives they accept.'},
  howEyebrow: 'How it works', howTitle: 'From an official page to your next step', howLink: 'Read how BursYar works',
  steps: [
   ['Find', 'Browse research leads and open the provider’s official page.'],
   ['Check', 'BursYar lists each requirement with a quote from the source.'],
   ['Compare', 'Each requirement is compared with the evidence you added.'],
   ['Act', 'One clear next step for anything unknown or not met.']
  ],
  featuredEyebrow: 'Scholarships', featuredTitle: 'Research leads to start with', featuredAll: 'See all scholarships',
  verdictEyebrow: 'Honest answers', verdictTitle: 'Every requirement gets one of three answers',
  verdicts: [
   ['met', 'Met', 'Your reviewed evidence satisfies the stated requirement.'],
   ['unknown', 'Unknown', 'There is not enough reliable evidence to decide. It is not a rejection.'],
   ['not_met', 'Not met', 'Your reviewed evidence conflicts with the stated requirement.']
  ],
  trustTitle: 'Built to be trusted',
  trustItems: [
   ['file-search', 'Official sources first', 'Every requirement links back to the provider’s own words.'],
   ['lock', 'Private by default', 'Your profile and documents are never sent to an AI provider.'],
   ['help', 'Unknown stays unknown', 'BursYar never guesses eligibility from a name or a country.'],
   ['languages', 'Three languages', 'Read and work in English, Dari or Pashto.']
  ],
  ctaTitle: 'Have a scholarship page open already?', ctaLead: 'Paste its link and see each requirement in plain language.', ctaButton: 'Check a source'
 },
 list: {
  title: 'Scholarships', lead: 'Research leads gathered from official provider pages. Filter, compare deadlines and open the source.',
  banner: 'Research leads — always confirm at the official source.', bannerMore: 'Dates, funding and eligibility for Afghan applicants have not been confirmed by BursYar.',
  search: 'Search by title, provider, country or level', country: 'Country', allCountries: 'All countries', level: 'Study level', allLevels: 'All levels', funding: 'Funding', allFunding: 'Any funding', fullFunding: 'Full funding', partialFunding: 'Partial funding', unknownFunding: 'Not recorded',
  deadline: 'Deadline', anyDeadline: 'Any deadline', upcoming: 'Upcoming', passed: 'Passed', unknownDeadline: 'Unknown',
  sort: 'Sort by', sortDeadline: 'Deadline (soonest first)', sortChecked: 'Recently checked', sortTitle: 'Title (A–Z)',
  moreFilters: 'More filters', results: '{n} scholarships', resultsOne: '1 scholarship', clearFilters: 'Clear filters',
  empty: 'No scholarships match these filters.', emptyAction: 'Clear filters',
  save: 'Save', saved: 'Saved', savedOnly: 'Saved only', savedCount: '{n} saved',
  recent: 'Recently checked programme', recentWindow: 'Application window', recentClosed: 'Window closed', recentChecked: 'Checked {date}', recentQuote: 'Published on the official page'
 },
 detail: {
  back: 'All scholarships', facts: 'Key facts', deadline: 'Deadline', level: 'Study level', funding: 'Funding', provider: 'Provider', destination: 'Destination', checked: 'Last checked', checkedBy: 'Checked by', automated: 'Automated source read', human: 'Person at BursYar', openSource: 'Open official source', checkSource: 'Check requirements with BursYar',
  requirements: 'Requirements', requirementsEmpty: 'BursYar has not extracted this programme’s requirements yet.', requirementsHint: 'Use “Check requirements with BursYar” to read the official page and compare each requirement with your evidence.',
  before: 'Before you rely on this', notFound: 'We could not find that scholarship.', notFoundAction: 'Browse all scholarships'
 },
 check: {eyebrow: 'Check a source', title: 'Understand an official scholarship page', lead: 'Paste a public link or the page text. BursYar lists each requirement with its source quote, then compares it with your evidence.', steps: ['Add the official source', 'Review the source', 'See each requirement'], offlineTitle: 'No internet connection or AI service?', offlineLead: 'The rule-based assessment works on reviewed scholarships without any AI provider.'},
 workspace: {eyebrow: 'Workspace', title: 'Your application workspace', lead: 'Move through four steps at your own pace. Nothing is marked complete without evidence.', steps: [['Profile', 'Your details and documents'], ['Source', 'The official scholarship page'], ['Assessment', 'Met, unknown or not met'], ['Next steps', 'What to do for each requirement']], openProfile: 'Open profile', openCheck: 'Check a source', profileLead: 'Add your degree, scores and documents once. They are reused for every assessment.', sourceLead: 'Choose a scholarship and read its official requirements.', overview: 'Progress overview'},
 demo: {eyebrow: 'Guided example', title: 'See BursYar work with fictional data', lead: 'Everything on this page is invented for demonstration. It is not a real scholarship or a real applicant.', listingsTitle: 'Illustrative listings', listingsLead: 'These placeholder listings show how results look. They are not active scholarships.'},
 profile: {eyebrow: 'Profile', title: 'Profile, scores and documents', lead: 'Add what you already have. Each save asks for your consent, and you can export or delete everything at any time.', tabs: ['Profile', 'Scores', 'Documents'], tabsLabel: 'Profile sections'},
 how: {eyebrow: 'How it works', title: 'How BursYar reaches an answer', lead: 'BursYar keeps three things apart: what the source says, what a tool interprets, and what you have checked.', layers: [['Official source', 'A link or quotation from the programme provider. Check the live page for changes.'], ['AI interpretation', 'A suggested reading of the source text. It can be wrong and always needs your review.'], ['Reviewed by you', 'Information you confirmed for your own assessment. It does not authenticate a document.']], verdictsTitle: 'The three answers', offline: 'When AI is unavailable, the rule-based assessment still works on reviewed information.', limitsTitle: 'What BursYar does not do', limits: ['It does not submit applications or contact universities.', 'It does not decide eligibility from your name, nationality or a guess.', 'It does not verify that a document is authentic.', 'Dari and Pashto text has not yet had a fluent human review.']},
 privacy: {eyebrow: 'Privacy', title: 'Your information, your choice', lead: 'A short, plain summary of what BursYar keeps and where it goes.', items: [
  ['Exploring needs no account', 'You can browse scholarships, check public sources and try the guided example without signing in. Saved scholarships are kept only in this browser.'],
  ['Only public text goes to AI', 'When you check a source, only the public scholarship text is sent for analysis. Your profile, documents and account are never sent to an AI provider.'],
  ['You decide what is saved', 'Your profile and documents are stored only after you sign in and tick the consent box for that save. You can export or delete them from your account at any time.'],
  ['You choose how long you stay signed in', 'By default your sign-in lasts only for this browser tab, so closing it signs you out. Tick “Keep me signed in on this device” only on a device you control.'],
  ['Nothing is submitted for you', 'BursYar never sends an application, a document or a message to a university or scholarship provider.']
 ]},
 footer: {tagline: 'Evidence-first scholarship guidance for Afghan students, in English, Dari and Pashto.', explore: 'Explore', product: 'Your work', trust: 'Trust', rights: '© 2026 BursYar · Early preview', verify: 'Always confirm deadlines and requirements with the official source.'},
 notFound: {title: 'Page not found', lead: 'The page you opened does not exist or has moved.', action: 'Go to the home page'}
};

const fa = {
 lang: en.lang,
 nav: {label: 'ناوبری اصلی', scholarships: 'بورسیه‌ها', check: 'بررسی منبع', how: 'روش کار', workspace: 'فضای کاری', profile: 'پروفایل', demo: 'نمونهٔ راهنما', privacy: 'حریم خصوصی', home: 'خانه', menu: 'فهرست', close: 'بستن فهرست'},
 account: {signIn: 'ورود', account: 'حساب', dashboard: 'داشبورد'},
 common: {newTab: '(در زبانهٔ تازه باز می‌شود)', official: 'منبع رسمی', viewDetails: 'مشاهدهٔ جزئیات', fictional: 'نمونهٔ فرضی', back: 'بازگشت', verifyTip: 'سرنخ پژوهشی. مهلت، حمایت مالی و شرایط را در صفحهٔ رسمی تأیید کنید.', sampleOnly: 'فقط اطلاعات نمونه', learnMore: 'بیشتر بدانید'},
 status: {met: 'برآورده شده', unknown: 'نامشخص', notMet: 'برآورده نشده', recheck: 'نیاز به بررسی دوباره'},
 deadline: {closes: 'مهلت: {date}', today: 'امروز بسته می‌شود', passed: 'مهلت گذشته است', unknown: 'مهلت نامشخص', recorded: 'مهلت ثبت‌شده هنوز تأیید نشده است. منبع رسمی را بررسی کنید.', inDays: '{n} روز دیگر'},
 funding: {full: 'حمایت مالی کامل', partial: 'حمایت مالی جزئی', unknown: 'حمایت مالی ثبت نشده', reported: 'طبق گزارش منبع'},
 level: {bachelor: 'لیسانس', master: 'ماستری', phd: 'دوکتورا', unknown: 'مقطع ثبت نشده'},
 landing: {
  eyebrow: 'راهنمای بورسیه به انگلیسی، دری و پښتو',
  title: 'بدانید بورسیه چه می‌خواهد و شما چه چیزی را می‌توانید نشان دهید.', titleAccent: 'چه چیزی را می‌توانید نشان دهید',
  lead: 'بورس‌یار صفحه‌های رسمی بورسیه را می‌خواند، هر شرط را با مدارک خود شما مقایسه می‌کند و روشن می‌گوید کدام شرط برآورده شده، نشده یا هنوز نامشخص است.',
  primary: 'مشاهدهٔ بورسیه‌ها', secondary: 'بررسی صفحهٔ یک بورسیه',
  trust: ['رایگان', 'برای مرور به حساب نیاز نیست', 'هیچ درخواستی از طرف شما ارسال نمی‌شود'],
  mock: {label: 'ارزیابی نمونه', fictional: 'فرضی', programme: 'بورسیهٔ ماستری · نمونه', summary: '۳ از ۴ شرط مشخص شد', notMetCount: '۱ شرط برآورده نشده', rows: [
   ['مدرک لیسانس', 'met', 'کارنامه: لیسانس علوم، ۲۰۲۶'],
   ['معدل ۳٫۰ یا بالاتر', 'met', 'کارنامه: ۳٫۷۲ از ۴٫۰۰'],
   ['آزمون انگلیسی (IELTS 6.5)', 'unknown', 'هنوز نتیجهٔ آزمون اضافه نشده'],
   ['دو سال تجربهٔ کاری', 'not_met', 'پروفایل: یک سال ثبت شده']
  ], next: 'گام بعدی: نتیجهٔ آزمون انگلیسی را اضافه کنید یا از ارائه‌دهنده بپرسید چه جایگزینی را می‌پذیرد.'},
  howEyebrow: 'روش کار', howTitle: 'از صفحهٔ رسمی تا گام بعدی شما', howLink: 'دربارهٔ روش کار بورس‌یار بخوانید',
  steps: [
   ['یافتن', 'سرنخ‌های پژوهشی را ببینید و صفحهٔ رسمی ارائه‌دهنده را باز کنید.'],
   ['بررسی', 'بورس‌یار هر شرط را همراه با نقل‌قول از منبع فهرست می‌کند.'],
   ['مقایسه', 'هر شرط با شواهدی که اضافه کرده‌اید مقایسه می‌شود.'],
   ['اقدام', 'برای هر شرط نامشخص یا برآورده‌نشده یک گام روشن.']
  ],
  featuredEyebrow: 'بورسیه‌ها', featuredTitle: 'سرنخ‌هایی برای شروع', featuredAll: 'همهٔ بورسیه‌ها',
  verdictEyebrow: 'پاسخ صادقانه', verdictTitle: 'هر شرط یکی از سه پاسخ را می‌گیرد',
  verdicts: [
   ['met', 'برآورده شده', 'شواهد بازبینی‌شده با شرط اعلام‌شده سازگار است.'],
   ['unknown', 'نامشخص', 'هنوز شواهد قابل اتکای کافی وجود ندارد؛ این به معنی رد نیست.'],
   ['not_met', 'برآورده نشده', 'شواهد بازبینی‌شده با شرط اعلام‌شده ناسازگار است.']
  ],
  trustTitle: 'ساخته‌شده برای اعتماد',
  trustItems: [
   ['file-search', 'اول منبع رسمی', 'هر شرط به متن خود ارائه‌دهنده پیوند دارد.'],
   ['lock', 'خصوصی به طور پیش‌فرض', 'پروفایل و مدارک شما هرگز به ارائه‌دهندهٔ هوش مصنوعی فرستاده نمی‌شود.'],
   ['help', 'نامشخص، نامشخص می‌ماند', 'بورس‌یار از روی نام یا کشور دربارهٔ شرایط حدس نمی‌زند.'],
   ['languages', 'سه زبان', 'به انگلیسی، دری یا پښتو بخوانید و کار کنید.']
  ],
  ctaTitle: 'صفحهٔ یک بورسیه را باز کرده‌اید؟', ctaLead: 'پیوند آن را وارد کنید و هر شرط را به زبان ساده ببینید.', ctaButton: 'بررسی منبع'
 },
 list: {
  title: 'بورسیه‌ها', lead: 'سرنخ‌های پژوهشی از صفحه‌های رسمی ارائه‌دهندگان. فیلتر کنید، مهلت‌ها را مقایسه کنید و منبع را باز کنید.',
  banner: 'سرنخ پژوهشی — همیشه در منبع رسمی تأیید کنید.', bannerMore: 'تاریخ‌ها، حمایت مالی و شرایط متقاضیان افغان توسط بورس‌یار تأیید نشده است.',
  search: 'جست‌وجوی عنوان، ارائه‌دهنده، کشور یا مقطع', country: 'کشور', allCountries: 'همهٔ کشورها', level: 'مقطع تحصیلی', allLevels: 'همهٔ مقاطع', funding: 'حمایت مالی', allFunding: 'هر نوع حمایت', fullFunding: 'حمایت کامل', partialFunding: 'حمایت جزئی', unknownFunding: 'ثبت نشده',
  deadline: 'مهلت', anyDeadline: 'هر مهلتی', upcoming: 'پیش رو', passed: 'گذشته', unknownDeadline: 'نامشخص',
  sort: 'مرتب‌سازی', sortDeadline: 'مهلت (نزدیک‌ترین)', sortChecked: 'تازه‌ترین بررسی', sortTitle: 'عنوان (الفبایی)',
  moreFilters: 'فیلترهای بیشتر', results: '{n} بورسیه', resultsOne: '۱ بورسیه', clearFilters: 'پاک کردن فیلترها',
  empty: 'هیچ بورسیه‌ای با این فیلترها پیدا نشد.', emptyAction: 'پاک کردن فیلترها',
  save: 'ذخیره', saved: 'ذخیره شد', savedOnly: 'فقط ذخیره‌شده‌ها', savedCount: '{n} ذخیره‌شده',
  recent: 'برنامهٔ رسمی که اخیراً بررسی شده', recentWindow: 'بازهٔ درخواست', recentClosed: 'بازه بسته شده است', recentChecked: 'بررسی‌شده در {date}', recentQuote: 'متن اعلام‌شده در صفحهٔ رسمی'
 },
 detail: {
  back: 'همهٔ بورسیه‌ها', facts: 'اطلاعات کلیدی', deadline: 'مهلت', level: 'مقطع تحصیلی', funding: 'حمایت مالی', provider: 'ارائه‌دهنده', destination: 'مقصد', checked: 'آخرین بررسی', checkedBy: 'بررسی‌کننده', automated: 'خوانش خودکار منبع', human: 'یکی از اعضای بورس‌یار', openSource: 'باز کردن منبع رسمی', checkSource: 'بررسی شرایط با بورس‌یار',
  requirements: 'شرایط', requirementsEmpty: 'بورس‌یار هنوز شرایط این برنامه را استخراج نکرده است.', requirementsHint: 'با «بررسی شرایط با بورس‌یار» صفحهٔ رسمی را بخوانید و هر شرط را با شواهد خود مقایسه کنید.',
  before: 'پیش از اتکا به این اطلاعات', notFound: 'این بورسیه پیدا نشد.', notFoundAction: 'مشاهدهٔ همهٔ بورسیه‌ها'
 },
 check: {eyebrow: 'بررسی منبع', title: 'صفحهٔ رسمی یک بورسیه را بفهمید', lead: 'پیوند عمومی یا متن صفحه را وارد کنید. بورس‌یار هر شرط را با نقل‌قول منبع فهرست می‌کند و با شواهد شما مقایسه می‌کند.', steps: ['افزودن منبع رسمی', 'بازبینی منبع', 'دیدن هر شرط'], offlineTitle: 'اینترنت یا خدمت هوش مصنوعی در دسترس نیست؟', offlineLead: 'ارزیابی مبتنی بر قواعد بدون هوش مصنوعی روی بورسیه‌های بازبینی‌شده کار می‌کند.'},
 workspace: {eyebrow: 'فضای کاری', title: 'فضای کاری درخواست شما', lead: 'چهار گام را با سرعت خودتان طی کنید. هیچ گامی بدون شواهد تکمیل‌شده محسوب نمی‌شود.', steps: [['پروفایل', 'اطلاعات و مدارک شما'], ['منبع', 'صفحهٔ رسمی بورسیه'], ['ارزیابی', 'برآورده، نامشخص یا برآورده‌نشده'], ['گام‌های بعدی', 'اقدام برای هر شرط']], openProfile: 'باز کردن پروفایل', openCheck: 'بررسی منبع', profileLead: 'مدرک، نمرات و اسناد خود را یک بار اضافه کنید؛ در هر ارزیابی دوباره استفاده می‌شوند.', sourceLead: 'یک بورسیه را انتخاب کنید و شرایط رسمی آن را بخوانید.', overview: 'نمای کلی پیشرفت'},
 demo: {eyebrow: 'نمونهٔ راهنما', title: 'کار بورس‌یار را با اطلاعات فرضی ببینید', lead: 'همه‌چیز در این صفحه برای نمایش ساخته شده است و بورسیه یا متقاضی واقعی نیست.', listingsTitle: 'فهرست‌های نمونه', listingsLead: 'این فهرست‌ها فقط شکل نتایج را نشان می‌دهند و بورسیهٔ فعال نیستند.'},
 profile: {eyebrow: 'پروفایل', title: 'پروفایل، نمرات و مدارک', lead: 'آنچه دارید را اضافه کنید. هر ذخیره رضایت شما را می‌خواهد و هر زمان می‌توانید همه‌چیز را دریافت یا حذف کنید.', tabs: ['پروفایل', 'نمرات', 'مدارک'], tabsLabel: 'بخش‌های پروفایل'},
 how: {eyebrow: 'روش کار', title: 'بورس‌یار چگونه به پاسخ می‌رسد', lead: 'بورس‌یار سه چیز را جدا نگه می‌دارد: آنچه منبع می‌گوید، آنچه ابزار تفسیر می‌کند و آنچه شما بررسی کرده‌اید.', layers: [['منبع رسمی', 'پیوند یا نقل‌قول از ارائه‌دهندهٔ برنامه؛ تغییرات را در صفحهٔ رسمی بررسی کنید.'], ['تفسیر هوش مصنوعی', 'برداشت پیشنهادی از متن منبع که ممکن است اشتباه باشد و همیشه به بازبینی شما نیاز دارد.'], ['بازبینی‌شده توسط شما', 'اطلاعاتی که برای ارزیابی خود تأیید کرده‌اید؛ اصالت سند را تأیید نمی‌کند.']], verdictsTitle: 'سه پاسخ', offline: 'وقتی هوش مصنوعی در دسترس نیست، ارزیابی مبتنی بر قواعد همچنان با اطلاعات بازبینی‌شده کار می‌کند.', limitsTitle: 'آنچه بورس‌یار انجام نمی‌دهد', limits: ['درخواست ارسال نمی‌کند و با دانشگاه‌ها تماس نمی‌گیرد.', 'از روی نام، تابعیت یا حدس دربارهٔ شرایط تصمیم نمی‌گیرد.', 'اصالت اسناد را تأیید نمی‌کند.', 'متن دری و پښتو هنوز توسط انسان مسلط بازبینی نشده است.']},
 privacy: {eyebrow: 'حریم خصوصی', title: 'اطلاعات شما، انتخاب شما', lead: 'خلاصه‌ای ساده از آنچه بورس‌یار نگه می‌دارد و به کجا می‌فرستد.', items: [
  ['مرور بدون حساب', 'بدون ورود می‌توانید بورسیه‌ها را ببینید، منابع عمومی را بررسی کنید و نمونهٔ راهنما را امتحان کنید. بورسیه‌های ذخیره‌شده فقط در همین مرورگر می‌مانند.'],
  ['فقط متن عمومی به هوش مصنوعی می‌رود', 'هنگام بررسی منبع، فقط متن عمومی بورسیه برای تحلیل فرستاده می‌شود. پروفایل، مدارک و حساب شما هرگز به ارائه‌دهندهٔ هوش مصنوعی فرستاده نمی‌شود.'],
  ['ذخیره به انتخاب شما', 'پروفایل و مدارک فقط پس از ورود و زدن تیک رضایت برای همان ذخیره نگه داشته می‌شوند و هر زمان می‌توانید آن‌ها را دریافت یا حذف کنید.'],
  ['مدت ورود را خودتان انتخاب می‌کنید', 'به طور پیش‌فرض ورود شما فقط برای همین زبانهٔ مرورگر است و با بستن آن خارج می‌شوید. گزینهٔ «مرا در این دستگاه وارد نگه دار» را فقط در دستگاه خودتان انتخاب کنید.'],
  ['هیچ چیزی از طرف شما ارسال نمی‌شود', 'بورس‌یار هیچ درخواست، سند یا پیامی را به دانشگاه یا ارائه‌دهندهٔ بورسیه نمی‌فرستد.']
 ]},
 footer: {tagline: 'راهنمای بورسیه بر پایهٔ شواهد برای دانشجویان افغان، به انگلیسی، دری و پښتو.', explore: 'کاوش', product: 'کار شما', trust: 'اعتماد', rights: '© ۲۰۲۶ بورس‌یار · نسخهٔ آزمایشی', verify: 'مهلت‌ها و شرایط را همیشه با منبع رسمی تأیید کنید.'},
 notFound: {title: 'صفحه پیدا نشد', lead: 'صفحه‌ای که باز کردید وجود ندارد یا جابه‌جا شده است.', action: 'رفتن به صفحهٔ اصلی'}
};

const ps = {
 lang: en.lang,
 nav: {label: 'اصلي لارښود', scholarships: 'بورسونه', check: 'سرچینه وګورئ', how: 'څنګه کار کوي', workspace: 'کاري ځای', profile: 'پروفایل', demo: 'لارښود بېلګه', privacy: 'محرمیت', home: 'کور', menu: 'لړلیک', close: 'لړلیک وتړئ'},
 account: {signIn: 'ننوتل', account: 'حساب', dashboard: 'ډشبورډ'},
 common: {newTab: '(په نوې ټب کې پرانیستل کېږي)', official: 'رسمي سرچینه', viewDetails: 'جزییات وګورئ', fictional: 'فرضي بېلګه', back: 'شاته', verifyTip: 'څېړنیز سرنخ. وروستۍ نېټه، مالي ملاتړ او وړتیا په رسمي پاڼه کې تایید کړئ.', sampleOnly: 'یوازې بېلګه', learnMore: 'نور معلومات'},
 status: {met: 'پوره شوی', unknown: 'نامعلوم', notMet: 'ناپوره', recheck: 'بیا کتنې ته اړتیا'},
 deadline: {closes: 'وروستۍ نېټه: {date}', today: 'نن بندېږي', passed: 'نېټه تېره شوې', unknown: 'نېټه نامعلومه ده', recorded: 'ثبت شوې نېټه لا نه ده تایید شوې. رسمي سرچینه وګورئ.', inDays: 'په {n} ورځو کې'},
 funding: {full: 'بشپړ مالي ملاتړ', partial: 'نیمګړی مالي ملاتړ', unknown: 'مالي ملاتړ نه دی ثبت', reported: 'د سرچینې د راپور له مخې'},
 level: {bachelor: 'لېسانس', master: 'ماسټري', phd: 'دوکتورا', unknown: 'کچه نه ده ثبت'},
 landing: {
  eyebrow: 'په انګلیسي، دري او پښتو کې د بورس لارښوونه',
  title: 'پوه شئ چې بورس څه غواړي او تاسو څه ښودلای شئ.', titleAccent: 'څه ښودلای شئ',
  lead: 'بورس‌یار د بورس رسمي پاڼې لولي، هر شرط ستاسو له اسنادو سره پرتله کوي او په ساده ډول وايي چې کوم شرط پوره، ناپوره یا لا نامعلوم دی.',
  primary: 'بورسونه وګورئ', secondary: 'د یو بورس پاڼه وګورئ',
  trust: ['وړیا', 'د کتلو لپاره حساب ته اړتیا نشته', 'ستاسو پر ځای هېڅ نه لېږي'],
  mock: {label: 'د بېلګې ارزونه', fictional: 'فرضي', programme: 'د ماسټرۍ بورس · بېلګه', summary: 'له ۴ شرطونو ۳ معلوم شول', notMetCount: '۱ ناپوره', rows: [
   ['د لېسانس سند', 'met', 'کارنامه: د ساینس لېسانس، ۲۰۲۶'],
   ['۳٫۰ یا لوړه اوسط نمره', 'met', 'کارنامه: ۳٫۷۲ له ۴٫۰۰'],
   ['د انګلیسي ازموینه (IELTS 6.5)', 'unknown', 'لا د ازموینې پایله نه ده زیاته شوې'],
   ['دوه کاله کاري تجربه', 'not_met', 'پروفایل: یو کال ثبت دی']
  ], next: 'راتلونکی ګام: د انګلیسي ازموینې پایله زیاته کړئ، یا له چمتوکوونکي وپوښتئ کوم بدیلونه مني.'},
  howEyebrow: 'څنګه کار کوي', howTitle: 'له رسمي پاڼې تر راتلونکي ګام پورې', howLink: 'د بورس‌یار د کار په اړه ولولئ',
  steps: [
   ['موندل', 'څېړنیز سرنخونه وګورئ او د چمتوکوونکي رسمي پاڼه پرانیزئ.'],
   ['کتل', 'بورس‌یار هر شرط د سرچینې له نقل‌قول سره لیستوي.'],
   ['پرتله', 'هر شرط ستاسو له زیات شوو شواهدو سره پرتله کېږي.'],
   ['اقدام', 'د هر نامعلوم یا ناپوره شرط لپاره یو روښانه ګام.']
  ],
  featuredEyebrow: 'بورسونه', featuredTitle: 'د پیل لپاره سرنخونه', featuredAll: 'ټول بورسونه',
  verdictEyebrow: 'صادق ځوابونه', verdictTitle: 'هر شرط له دریو ځوابونو یو ترلاسه کوي',
  verdicts: [
   ['met', 'پوره شوی', 'کتل شوي شواهد له ټاکلي شرط سره سمون لري.'],
   ['unknown', 'نامعلوم', 'د پرېکړې لپاره کافي باوري شواهد نشته؛ دا رد نه دی.'],
   ['not_met', 'ناپوره', 'کتل شوي شواهد له ټاکلي شرط سره سمون نه لري.']
  ],
  trustTitle: 'د باور لپاره جوړ شوی',
  trustItems: [
   ['file-search', 'لومړی رسمي سرچینه', 'هر شرط د چمتوکوونکي خپل متن ته لینک لري.'],
   ['lock', 'په ډیفالټ ډول خصوصي', 'ستاسو پروفایل او اسناد هېڅکله د AI چمتوکوونکي ته نه لېږل کېږي.'],
   ['help', 'نامعلوم، نامعلوم پاتې کېږي', 'بورس‌یار د نوم یا هېواد له مخې د وړتیا اټکل نه کوي.'],
   ['languages', 'درې ژبې', 'په انګلیسي، دري یا پښتو ولولئ او کار وکړئ.']
  ],
  ctaTitle: 'د کوم بورس پاڼه مو پرانیستې ده؟', ctaLead: 'لینک یې ورکړئ او هر شرط په ساده ژبه وګورئ.', ctaButton: 'سرچینه وګورئ'
 },
 list: {
  title: 'بورسونه', lead: 'د چمتوکوونکو له رسمي پاڼو څېړنیز سرنخونه. فلټر کړئ، نېټې پرتله کړئ او سرچینه پرانیزئ.',
  banner: 'څېړنیز سرنخونه — تل په رسمي سرچینه کې یې تایید کړئ.', bannerMore: 'نېټې، مالي ملاتړ او د افغان غوښتونکو وړتیا د بورس‌یار له خوا نه دي تایید شوي.',
  search: 'سرلیک، چمتوکوونکی، هېواد یا کچه ولټوئ', country: 'هېواد', allCountries: 'ټول هېوادونه', level: 'د زده‌کړې کچه', allLevels: 'ټولې کچې', funding: 'مالي ملاتړ', allFunding: 'هر ډول ملاتړ', fullFunding: 'بشپړ ملاتړ', partialFunding: 'نیمګړی ملاتړ', unknownFunding: 'نه دی ثبت',
  deadline: 'وروستۍ نېټه', anyDeadline: 'هره نېټه', upcoming: 'راتلونکې', passed: 'تېرې', unknownDeadline: 'نامعلومې',
  sort: 'ترتیب', sortDeadline: 'نېټه (تر ټولو نږدې)', sortChecked: 'تازه کتل شوي', sortTitle: 'سرلیک (الفبا)',
  moreFilters: 'نور فلټرونه', results: '{n} بورسونه', resultsOne: '۱ بورس', clearFilters: 'فلټرونه پاک کړئ',
  empty: 'له دې فلټرونو سره هېڅ بورس سمون نه خوري.', emptyAction: 'فلټرونه پاک کړئ',
  save: 'خوندي کړئ', saved: 'خوندي شو', savedOnly: 'یوازې خوندي شوي', savedCount: '{n} خوندي شوي',
  recent: 'تازه کتل شوی رسمي پروګرام', recentWindow: 'د غوښتنلیک موده', recentClosed: 'موده پای ته رسېدلې', recentChecked: 'په {date} کتل شوی', recentQuote: 'په رسمي پاڼه کې خپور شوی متن'
 },
 detail: {
  back: 'ټول بورسونه', facts: 'مهم معلومات', deadline: 'وروستۍ نېټه', level: 'د زده‌کړې کچه', funding: 'مالي ملاتړ', provider: 'چمتوکوونکی', destination: 'منزل', checked: 'وروستی ځل کتل شوی', checkedBy: 'کتونکی', automated: 'د سرچینې اتومات لوستل', human: 'د بورس‌یار یو غړی', openSource: 'رسمي سرچینه پرانیزئ', checkSource: 'له بورس‌یار سره شرطونه وګورئ',
  requirements: 'شرطونه', requirementsEmpty: 'بورس‌یار لا د دې پروګرام شرطونه نه دي را ایستلي.', requirementsHint: 'د «له بورس‌یار سره شرطونه وګورئ» په کارولو رسمي پاڼه ولولئ او هر شرط له خپلو شواهدو سره پرتله کړئ.',
  before: 'پر دې معلوماتو تر تکیې مخکې', notFound: 'دا بورس ونه موندل شو.', notFoundAction: 'ټول بورسونه وګورئ'
 },
 check: {eyebrow: 'سرچینه وګورئ', title: 'د بورس رسمي پاڼه درک کړئ', lead: 'عامه لینک یا د پاڼې متن ورکړئ. بورس‌یار هر شرط د سرچینې له نقل‌قول سره لیستوي او له شواهدو سره یې پرتله کوي.', steps: ['رسمي سرچینه زیاته کړئ', 'سرچینه بیا وګورئ', 'هر شرط وګورئ'], offlineTitle: 'انټرنېټ یا د AI خدمت نشته؟', offlineLead: 'د قواعدو ارزونه له AI پرته په کتل شوو بورسونو کار کوي.'},
 workspace: {eyebrow: 'کاري ځای', title: 'ستاسو د غوښتنلیک کاري ځای', lead: 'څلور ګامونه په خپل سرعت واخلئ. هېڅ ګام له شواهدو پرته بشپړ نه ګڼل کېږي.', steps: [['پروفایل', 'ستاسو معلومات او اسناد'], ['سرچینه', 'د بورس رسمي پاڼه'], ['ارزونه', 'پوره، نامعلوم یا ناپوره'], ['راتلونکي ګامونه', 'د هر شرط لپاره اقدام']], openProfile: 'پروفایل پرانیزئ', openCheck: 'سرچینه وګورئ', profileLead: 'خپل سند، نمرې او اسناد یو ځل زیات کړئ؛ په هره ارزونه کې بیا کارول کېږي.', sourceLead: 'یو بورس وټاکئ او رسمي شرطونه یې ولولئ.', overview: 'د پرمختګ لنډیز'},
 demo: {eyebrow: 'لارښود بېلګه', title: 'بورس‌یار له فرضي معلوماتو سره وګورئ', lead: 'په دې پاڼه کې هر څه د ښودنې لپاره جوړ شوي؛ ریښتینی بورس یا غوښتونکی نه دی.', listingsTitle: 'بېلګه لیستونه', listingsLead: 'دا لیستونه یوازې د پایلو بڼه ښيي؛ فعال بورسونه نه دي.'},
 profile: {eyebrow: 'پروفایل', title: 'پروفایل، نمرې او اسناد', lead: 'څه چې لرئ زیات یې کړئ. هر ځل خوندي کول ستاسو رضایت غواړي او هر وخت کولای شئ ټول یې ترلاسه یا ړنګ کړئ.', tabs: ['پروفایل', 'نمرې', 'اسناد'], tabsLabel: 'د پروفایل برخې'},
 how: {eyebrow: 'څنګه کار کوي', title: 'بورس‌یار څنګه ځواب ته رسېږي', lead: 'بورس‌یار درې شیان جلا ساتي: سرچینه څه وايي، وسیله څه تفسیروي او تاسو څه کتلي دي.', layers: [['رسمي سرچینه', 'د پروګرام د چمتوکوونکي لینک یا نقل‌قول؛ بدلونونه په رسمي پاڼه کې وګورئ.'], ['د AI تفسیر', 'د سرچینې د متن وړاندیز شوی تعبیر؛ تېروتنه پکې کېدای شي او تل ستاسو کتنې ته اړتیا لري.'], ['ستاسو له خوا کتل شوی', 'هغه معلومات چې تاسو د خپلې ارزونې لپاره تایید کړي؛ د سند اصالت نه تاییدوي.']], verdictsTitle: 'درې ځوابونه', offline: 'کله چې AI نه وي، د قواعدو ارزونه لا هم په کتل شوو معلوماتو کار کوي.', limitsTitle: 'بورس‌یار څه نه کوي', limits: ['غوښتنلیک نه لېږي او له پوهنتونونو سره اړیکه نه نیسي.', 'د نوم، تابعیت یا اټکل له مخې د وړتیا پرېکړه نه کوي.', 'د اسنادو اصالت نه تاییدوي.', 'دري او پښتو متن لا د روان انسان له خوا نه دی کتل شوی.']},
 privacy: {eyebrow: 'محرمیت', title: 'ستاسو معلومات، ستاسو انتخاب', lead: 'یو ساده لنډیز چې بورس‌یار څه ساتي او چېرته یې لېږي.', items: [
  ['له حساب پرته کتل', 'له ننوتلو پرته بورسونه کتلای، عامه سرچینې څېړلای او لارښود بېلګه ازمویلای شئ. خوندي شوي بورسونه یوازې په همدې براوزر کې پاتې کېږي.'],
  ['یوازې عامه متن AI ته ځي', 'کله چې سرچینه ګورئ، یوازې د بورس عامه متن د تحلیل لپاره لېږل کېږي. ستاسو پروفایل، اسناد او حساب هېڅکله AI ته نه لېږل کېږي.'],
  ['خوندي کول ستاسو په خوښه', 'پروفایل او اسناد یوازې هغه وخت ساتل کېږي چې ننوځئ او د همغه ځل لپاره د رضایت نښه ووهئ؛ هر وخت یې ترلاسه یا ړنګولای شئ.'],
  ['دا چې څومره ننوتلي پاتې شئ، تاسو ټاکئ', 'په ډیفالټ ډول ستاسو ننوتل یوازې د براوزر همدې ټب لپاره دی او د هغه په تړلو وځئ. «په دې وسیله ننوتلی وساتئ» یوازې په خپله وسیله کې وټاکئ.'],
  ['ستاسو پر ځای هېڅ نه لېږل کېږي', 'بورس‌یار پوهنتون یا د بورس چمتوکوونکي ته هېڅ غوښتنلیک، سند یا پیغام نه لېږي.']
 ]},
 footer: {tagline: 'افغان زده‌کوونکو ته په شواهدو ولاړه د بورس لارښوونه، په انګلیسي، دري او پښتو کې.', explore: 'کتنه', product: 'ستاسو کار', trust: 'باور', rights: '© ۲۰۲۶ بورس‌یار · لومړنۍ بڼه', verify: 'وروستۍ نېټې او شرطونه تل له رسمي سرچینې سره تایید کړئ.'},
 notFound: {title: 'پاڼه ونه موندل شوه', lead: 'هغه پاڼه چې پرانیستل مو شتون نه لري یا بل ځای ته وړل شوې.', action: 'کور پاڼې ته ورشئ'}
};

export const uiCopy = {en, fa, ps};
export const ui = language => uiCopy[language] ?? en;
export const fill = (text, values) => String(text).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
