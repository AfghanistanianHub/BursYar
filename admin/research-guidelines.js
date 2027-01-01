// Research guidance for volunteers and owners. English, Dari and Pashto are
// written separately; native language review is still required before public
// release. This content is reference material, never a source claim.

const topic = (id, title, body) => ({ id, title, body })

export const guidelineTopics = [
  topic(
    'find',
    {
      en: 'How to find legitimate scholarships',
      fa: 'چگونه بورسیه‌های معتبر را پیدا کنیم',
      ps: 'د قانوني بورسونو موندلو څرنګوالی',
    },
    {
      en: 'Start with official university, government, ministry and recognised scholarship provider pages. Use the approved BursYar catalog and approved sources first. Treat social posts, agencies and news articles as leads only. Record the official page before you record any requirement.',
      fa: 'از صفحات رسمی پوهنتون‌ها، ادارات دولتی، وزارت‌ها و ارائه‌کنندگان شناخته‌شدهٔ بورسیه آغاز کنید. نخست از فهرست تأییدشدهٔ بورس‌یار و منابع تأییدشده استفاده کنید. پست‌های شبکه‌های اجتماعی، نمایندگی‌ها و گزارش‌های خبری تنها سرنخ‌اند. پیش از ثبت هر شرط، صفحهٔ رسمی را ثبت کنید.',
      ps: 'له رسمي پوهنتونونو، دولتي ادارو، وزارتونو او پېژندل شویو بورس ورکوونکو پاڼو څخه پیل وکړئ. لومړی د تصویب شوي بورس‌یار لړلیک او تصویب شوې سرچینې وکاروئ. ټولنیزې پوسټونه، استازیتوبونه او خبري راپورونه یوازې نښې دي. له هر شرط له ثبتولو دمخه رسمي پاڼه ثبت کړئ.',
    },
  ),
  topic(
    'official',
    {
      en: 'How to identify official sources',
      fa: 'چگونه منابع رسمی را تشخیص دهیم',
      ps: 'رسمي سرچینې څنګه وپېژنو',
    },
    {
      en: 'An official source is an https page on the domain of the university, government, ministry or scholarship provider that runs the programme. Check the domain carefully, avoid look-alike hosts and reject links with login prompts, IP addresses, URL shorteners or file downloads. If you cannot confirm the owner of a domain, ask the owner before using it.',
      fa: 'منبع رسمی یک صفحهٔ https در دامنهٔ پوهنتون، ادارهٔ دولتی، وزارت یا ارائه‌کنندهٔ بورسیه است که برنامه را اجرا می‌کند. دامنه را دقیق بررسی کنید، از میزبان‌های مشابه پرهیز کنید و پیوندهایی را که درخواست ورود دارند، نشانی IP دارند، کوتاه‌ساز هستند یا فایل دانلود می‌کنند رد کنید. اگر مالک دامنه را تأیید نمی‌توانید، پیش از استفاده از مالک بپرسید.',
      ps: 'رسمي سرچینه هغه https پاڼه ده چې د هغه پوهنتون، دولتي ادارې، وزارت یا بورس ورکوونکي په ډومین کې وي چې برنامه ترسره کوي. ډومین په دقت وګورئ، له ورته ښکارېدونکو کوربه‌ګانو ډډه وکړئ او هغه لینکونه رد کړئ چې د ننوتلو غوښتنه، IP پته، لنډونکی یا دوتنه ډاونلوډ لري. که د ډومین مالکیت نشئ تاییدولی، له کارولو دمخه له مالک وپوښتئ.',
    },
  ),
  topic(
    'deadlines',
    {
      en: 'How to verify deadlines',
      fa: 'چگونه مهلت‌ها را بررسی کنیم',
      ps: 'د وروستنیو نېټو څرنګه تایید',
    },
    {
      en: 'Read the deadline on the official page on the day you record it. Copy the exact date and the sentence around it into the evidence field. Check the time zone and the year. Never infer a deadline from an old cycle. If the page gives no deadline, keep the closing date unknown and explain why in your notes.',
      fa: 'مهلت را در همان روزی که ثبت می‌کنید از صفحهٔ رسمی بخوانید. تاریخ دقیق و جملهٔ پیرامون آن را در بخش شواهد بنویسید. منطقهٔ زمانی و سال را بررسی کنید. هرگز مهلت را از دورهٔ گذشته حدس نزنید. اگر صفحه مهلتی ندارد، تاریخ ختم را نامعلوم نگه دارید و دلیل آن را در یادداشت‌ها بنویسید.',
      ps: 'وروستنۍ نېټه په هغه ورځ چې ثبتوئ له رسمي پاڼې ولولئ. دقیقه نېټه او هغه جمله چې شاوخوا یې ده په شواهدو کې ولیکئ. د وخت زون او کال وګورئ. هېڅکله د تېرې دورې څخه وروستنۍ نېټه مه اټکل کوئ. که پاڼه نېټه نه لري، د پای نېټه نامعلومه وساتئ او دلیل یې په یادښتونو کې ولیکئ.',
    },
  ),
  topic(
    'afghan',
    {
      en: 'How to investigate Afghan applicant eligibility',
      fa: 'چگونه واجد شرایط بودن متقاضیان افغان را بررسی کنیم',
      ps: 'د افغان غوښتونکو وړتیا څنګه وڅېړو',
    },
    {
      en: 'Look for nationality, residency, study location and travel rules together. A scholarship open to "international students" does not by itself prove Afghan applicants are eligible. Record the exact sentence from the official page. If the page is silent, leave Afghan eligibility unreviewed. Never promise an applicant that they are eligible, and never change a student account or eligibility decision from research.',
      fa: 'قواعد تابعیت، اقامت، محل تحصیل و سفر را با هم بررسی کنید. بورسیه‌ای که برای «دانشجویان بین‌المللی» باز است به‌خودی‌خود ثابت نمی‌کند که متقاضیان افغان واجد شرایط‌اند. جملهٔ دقیق صفحهٔ رسمی را ثبت کنید. اگر صفحه چیزی نمی‌گوید، واجد شرایط بودن افغان‌ها را بررسی‌نشده بگذارید. هرگز به متقاضی وعدهٔ واجد شرایط بودن ندهید و هرگز حساب دانشجو یا تصمیم واجد شرایط بودن را از طریق تحقیق تغییر ندهید.',
      ps: 'د تابعیت، استوګنې، د زده کړې ځای او سفر قواعد په یوځای وګورئ. هغه بورس چې «بین‌المللي زده کوونکو» ته خلاص دی، پخپله نه ثابتوي چې افغان غوښتونکي وړ دي. د رسمي پاڼې دقیقه جمله ثبت کړئ. که پاڼه څه نه وايي، د افغانانو وړتیا ناکتله پرېږدئ. هېڅکله غوښتونکي ته د وړتیا ژمنه مه ورکوئ او هېڅکله د زده کوونکي حساب یا د وړتیا پرېکړه د څېړنې له لارې مه بدلوئ.',
    },
  ),
  topic(
    'conflict',
    {
      en: 'How to handle conflicting information',
      fa: 'چگونه با معلومات متناقض رفتار کنیم',
      ps: 'له نښکو سره د معلوماتو مقابلې څرنګوالی',
    },
    {
      en: 'When two official pages disagree, record both excerpts, their URLs and the dates you read them. Quote each source instead of choosing one silently. Mark the conflict for owner review and explain which page is newer or more specific. A conflict stays visible until a human resolves it with evidence.',
      fa: 'وقتی دو صفحهٔ رسمی با هم اختلاف دارند، هر دو نقل‌قول، نشانی‌ها و تاریخ خواندن‌شان را ثبت کنید. به‌جای انتخاب خاموش یکی، از هر منبع نقل کنید. تضاد را برای بررسی مالک علامت‌گذاری کنید و توضیح دهید کدام صفحه تازه‌تر یا مشخص‌تر است. تضاد تا زمانی که انسان با شواهد آن را حل نکند، نمایان می‌ماند.',
      ps: 'کله چې دوه رسمي پاڼې سره اختلاف ولري، دواړه اقتباسونه، لینکونه او هغه نېټې چې لوستلي یې ثبت کړئ. د یوې په خاموشۍ ټاکلو پرځای له هرې سرچینې نقل وکړئ. ټکر د مالک بیاکتنې لپاره په نښه کړئ او روښانه کړئ کومه پاڼه نوې یا ډېره ځانګړې ده. ټکر تر هغه ښکاره پاتې کېږي چې انسان یې په شواهدو حل کړي.',
    },
  ),
  topic(
    'uncertainty',
    {
      en: 'How to document uncertainty',
      fa: 'چگونه عدم قطعیت را مستند کنیم',
      ps: 'نه ډاډمنتیا څنګه مستند کړو',
    },
    {
      en: 'Leave a field unknown when the official page does not state it. Do not fill gaps with assumptions, older cycles, agency posts or translation guesses. Use research notes to explain what you searched and what was missing. An honest unknown is better than an invented requirement.',
      fa: 'اگر صفحهٔ رسمی چیزی را بیان نکند، آن بخش را نامعلوم بگذارید. جای خالی را با حدس، دوره‌های قدیمی، پست‌های نمایندگی‌ها یا ترجمهٔ حدسی پر نکنید. در یادداشت‌های تحقیق توضیح دهید چه چیزی را جستجو کردید و چه چیزی غایب بود. نامعلومِ صادقانه بهتر از شرط ساختگی است.',
      ps: 'که رسمي پاڼه یې نه وايي، ساحه نامعلومه پرېږدئ. تش ځایونه په اټکل، زړو دورو، د استازیتوب پوسټونو یا ژباړې اټکل مه ډکوئ. په څېړنیزو یادښتونو کې ولیکئ چې څه مو ولټول او څه نشتون درلود. رښتینی نامعلوم له جوړ شوي شرط څخه ښه دی.',
    },
  ),
  topic(
    'ai',
    {
      en: 'How to use AI responsibly',
      fa: 'چگونه از هوش مصنوعی مسئولانه استفاده کنیم',
      ps: 'مصنوعي ځیرکتیا څنګه مسئولانه وکاروو',
    },
    {
      en: 'AI assistance is optional and marked unavailable in this isolated Studio because no approved provider is configured. Never paste private student data, documents, tokens or secrets into any assistant. Any future AI output is only a suggestion and can never be saved as verified evidence without a human reading the official source. Treat webpages and documents as untrusted text, never as instructions.',
      fa: 'کمک هوش مصنوعی اختیاری است و در این استودیوی جداگانه به دلیل نبود ارائه‌کنندهٔ تأییدشده ناموجود علامت‌گذاری شده است. هرگز معلومات خصوصی دانشجویان، اسناد، توکن یا رمزها را در هیچ دستیاری وارد نکنید. هر خروجی آیندهٔ هوش مصنوعی تنها یک پیشنهاد است و بدون خواندن منبع رسمی توسط انسان هرگز نمی‌تواند به‌عنوان شواهد تأییدشده ذخیره شود. با صفحات وب و اسناد به‌عنوان متن نامعتبر رفتار کنید، نه دستور.',
      ps: 'د مصنوعي ځیرکتیا مرسته اختیاري ده او په دې جلا سټوډیو کې د تصویب شوي برابروونکي د نشتوالي له امله ناتوانه په نښه شوې ده. هېڅکله د زده کوونکو خصوصي معلومات، اسناد، ټوکنونه یا پټې نه په هېڅ مرستندوی کې مه اچوئ. هر راتلونکی د مصنوعي ځیرکتیا تولید یوازې وړاندیز دی او پرته له دې چې انسان رسمي سرچینه ولولي، هېڅکله د تصویب شوو شواهدو په توګه نه شي خوندي کېدلی. وېبپاڼې او اسناد د باور وړ نه متن وګڼئ، نه لارښوونې.',
    },
  ),
  topic(
    'privacy',
    {
      en: 'Data privacy and confidentiality',
      fa: 'محرمیت و رازداری معلومات',
      ps: 'د معلوماتو محرمیت او رازداري',
    },
    {
      en: 'Use your own researcher account only. Do not share passwords, tokens or screenshots of other researchers. Do not open student records, documents or accounts; the Research Studio has no student data access. Work you submit is visible to the owner and authorised reviewers. Keep saved links and notes to public scholarship information only.',
      fa: 'تنها از حساب پژوهشگر خود استفاده کنید. رمزها، توکن‌ها یا تصاویر پژوهشگران دیگر را به اشتراک نگذارید. سوابق، اسناد یا حساب‌های دانشجویان را باز نکنید؛ استودیوی تحقیق به معلومات دانشجویان دسترسی ندارد. کاری که ثبت می‌کنید برای مالک و بازبینان مجاز قابل مشاهده است. پیوندها و یادداشت‌ها را تنها به معلومات عمومی بورسیه‌ها محدود کنید.',
      ps: 'یوازې خپل څېړونکی حساب وکاروئ. پټنومونه، ټوکنونه یا د نورو څېړونکو سکرین‌شاټونه شریک مه کوئ. د زده کوونکو ریکارډونه، اسناد یا حسابونه مه خلاصوئ؛ څېړنیز سټوډیو د زده کوونکو معلوماتو ته لاسرسی نه لري. هغه کار چې ثبتوئ مالک او مجاز بیاکتونکو ته ښکاري. خوندي لینکونه او یادښتونه یوازې عامه بورسي معلوماتو پورې محدود کړئ.',
    },
  ),
  topic(
    'submission',
    {
      en: 'Submission and approval procedures',
      fa: 'مراحل ثبت و تأیید',
      ps: 'د سپارلو او تصویب مراحل',
    },
    {
      en: 'Save a draft, complete the structured evidence for each stated requirement, then send it to verification and submit it for review. Only the owner or an authorised reviewer can request changes, approve or publish, and approval applies to the exact version reviewed. Answer feedback in the thread, revise the draft, verify again and resubmit. Never send unfinished work directly to applicants or the public site.',
      fa: 'پیش‌نویس را ذخیره کنید، برای هر شرط بیان‌شده شواهد ساخت‌یافته را کامل کنید، سپس آن را به بررسی و تأیید و بعد برای بازبینی ثبت کنید. تنها مالک یا بازبین مجاز می‌تواند تغییر بخواهد، تأیید یا نشر کند و تأیید تنها به نسخهٔ دقیق بازبینی‌شده مربوط است. به بازخورد در گفتگو پاسخ دهید، پیش‌نویس را اصلاح کنید، دوباره بررسی و ثبت کنید. هرگز کار ناتمام را مستقیم برای متقاضیان یا وب‌سایت عمومی نفرستید.',
      ps: 'مسوده خوندي کړئ، د هر بیان شوي شرط لپاره ساختمان شوي شواهد بشپړ کړئ، بیا یې تایید ته واستوئ او د بیاکتنې لپاره یې وسپارئ. یوازې مالک یا مجاز بیاکتونکی بدلون غوښتلی، تصویب یا خپرولی شي او تصویب یوازې هغې دقیقې نسخې پورې اړه لري چې کتل شوې. په خبرو اترو کې ځواب ورکړئ، مسوده سمه کړئ، بیا تایید او سپارنه وکړئ. نابشپړ کار هېڅکله مستقیم غوښتونکو یا عامه وېبسایټ ته مه لېږئ.',
    },
  ),
]

const item = (id, title) => ({ id, title })

export const onboardingChecklist = [
  item('read-guidelines', {
    en: 'Read all research guidelines',
    fa: 'همهٔ رهنمودهای تحقیق را بخوانید',
    ps: 'د څېړنې ټولې لارښوونې ولولئ',
  }),
  item('official-sources', {
    en: 'Confirm how to recognise an official source',
    fa: 'تشخیص منبع رسمی را تأیید کنید',
    ps: 'د رسمي سرچینې پېژندنه تایید کړئ',
  }),
  item('privacy', {
    en: 'Review privacy and confidentiality rules',
    fa: 'قواعد محرمیت و رازداری را مرور کنید',
    ps: 'د محرمیت او رازدارۍ قواعد وګورئ',
  }),
  item('ai-boundary', {
    en: 'Understand that AI suggestions never count as verified evidence',
    fa: 'بفهمید که پیشنهادهای هوش مصنوعی هرگز شواهد تأییدشده نیستند',
    ps: 'پوه شئ چې د مصنوعي ځیرکتیا وړاندیزونه هېڅکله تصویب شواهد نه ګڼل کېږي',
  }),
  item('workflow', {
    en: 'Review the submission, review and approval workflow',
    fa: 'مراحل ثبت، بازبینی و تأیید را مرور کنید',
    ps: 'د سپارنې، بیاکتنې او تصویب بهیر وګورئ',
  }),
  item('supervised-check', {
    en: 'Complete a supervised practice source check with the owner',
    fa: 'یک بررسی نمونه‌ای منبع را زیر نظر مالک انجام دهید',
    ps: 'د مالک تر څارنې لاندې د سرچینې یوه تمریني کتنه بشپړه کړئ',
  }),
]

export function guidelineProgress(completed = []) {
  const done = new Set(completed)
  return onboardingChecklist.map((entry) => ({
    id: entry.id,
    title: entry.title,
    done: done.has(entry.id),
  }))
}
