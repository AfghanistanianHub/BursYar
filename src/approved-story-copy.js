export const approvedStoryCopy = {
 en: {
    navigation: {label:'Story chapters',chapters:[['how','Profile'],['requirements-story','Requirements'],['clarity','Clarity'],['evidence','Evidence'],['uncertainty','Uncertainty'],['journey','Next steps']]},
  documents: {
   eyebrow:'THE STARTING POINT · YOUR PROFILE',title:'It starts with',accent:'what you have.',
   lead:'Your documents, experience and questions are part of your story. Bring them together, review what was found, and decide what to do next.',
   profile:'YOUR PROFILE',overview:'Profile overview',
   files:[['Education history','Degrees and transcripts'],['Documents and certificates','Supporting evidence'],['Your experience','Your background']],
   action:'Review your profile and documents',sample:'See the guided example (fictional data)',note:'Your profile stays yours. Sign in only when you choose to save or sync it.',
   stepsTitle:'From documents to a next step',
   steps:[['01','Documents','Start with records you already have.'],['02','Evidence','Review what information supports.'],['03','Requirements','Compare evidence with stated criteria.'],['04','Next step','Choose a practical action.']]
  },
  requirements: {
   eyebrow:'FROM INFORMATION TO ACTION · THE REASONING SYSTEM',
   title:'Many requirements.',accent:'One clear path forward.',
   lead:'BursYar connects your profile with reviewed criteria. It explains what the available evidence supports and what still needs review.',
   example:'ILLUSTRATIVE PROCESS',system:'Scholarship reasoning system',
   columns:[
    ['Student information',['Education','Transcript','Language test']],
    ['Requirements',['Academic criteria','Language criteria','Documents needed','Funding conditions']],
    ['BursYar review',['Evidence comparison','Consistency checks','Uncertainty retained']],
    ['Possible outcomes',['Met','Not met','Unknown']],
    ['Next actions',['Prepare evidence','Check the official source','Ask admissions']]
   ],
   transition:'From your information to a better-informed next step.'
  },
  clarity: {
   eyebrow:'THE MOMENT OF CLARITY · UNDERSTAND YOUR POSITION',
   title:'Know where you stand.',accent:'Without the guesswork.',
   lead:'Each requirement is considered against the information available. Results include an explanation to help you understand what to check next.',
   example:'ILLUSTRATIVE EXAMPLE',cardTitle:'A closer look at requirements',
   items:[
    ['Academic degree','The available education record matches the stated degree requirement.','Met','met'],
    ['Language certificate','A certificate is not shown in this example, so this cannot be decided yet. Check which alternatives are accepted.','Unknown','unclear'],
    ['Minimum GPA','The GPA in this example is below the stated minimum. Check whether other evidence is accepted.','Not met','missing']
   ],
   sourceNote:'Each result needs evidence and a source. Illustrations are not assessments.'
  },
  evidence: {
   eyebrow:'THOUGHTFUL BY DESIGN · EVIDENCE SUPPORT',
   title:'Show what the evidence says.',accent:'And what it cannot.',
   lead:'A result is only as useful as its evidence. See the source, the information used, and the limits of each assessment.',
   steps:[['Evidence','Information you provide'],['Official source','The requirement to check'],['Reasoning','How they compare'],['Clarity','The result and its limits']]
  },
  uncertainty: {
   eyebrow:'CLEAR, EVEN IN UNCERTAINTY',
   title:'When we do not know,',accent:'we say so.',
   lead:'Insufficient information is not a rejection. BursYar keeps unknowns visible and helps you choose what to clarify.',
   status:'Not enough information',prompt:'What is still unclear?',
   options:[['evidence','Evidence is incomplete'],['requirement','The requirement needs review']],
   paths:{
    evidence:['More evidence is needed','Missing information does not mean a document is missing. Find the relevant record or explanation first.','Review your profile and documents','prepare'],
    requirement:['The requirement needs review','Check the official source or ask the institution to clarify how the condition applies.','Review the scholarship source','check']
   }
  },
  journey: {
   eyebrow:'YOUR NEXT CHAPTER · YOUR NEXT STEP',
   title:'The path ahead',accent:'looks clearer now.',
   lead:'You do not need every answer today. Start with what you have, understand what remains, then take one practical step.',
   points:[
    ['START HERE','What you have','Your documents and current situation.','prepare'],
    ['FIND CLARITY','What you know','Requirements, evidence and open questions.','check'],
    ['MOVE FORWARD','Your next step','A practical action you can choose.','find']
   ],
   ecosystem:'One path, supported by a wider world',
   partners:['Students','Advisors','Universities','Opportunities']
  },
  confidence: {
   eyebrow:'TRANSPARENCY BY DESIGN · EVIDENCE SUPPORT',
    exampleLabel:'ILLUSTRATIVE EXAMPLE',
   title:'Understand what the evidence supports.',
   lead:'Support depends on the information available. It is not confirmation of a document’s authenticity, ownership or origin.',
   cards:[
    ['Supported','A relevant fact and requirement can be compared.','The result still depends on the accuracy of supplied information.'],
    ['Needs review','More context may change the assessment.','Check missing dates, accepted alternatives and source wording.'],
    ['Insufficient','There is not enough evidence to assess this requirement.','Add relevant information or ask the institution.']
   ],
   explore:'Explore limits',can:['Compare supplied information','Match a stated requirement','Show evidence gaps'],cannot:['Authenticate a document','Confirm ownership or issuance','Predict an admissions decision'],
   statement:'Evidence support is not the likelihood of admission.'
  },
  integrity: {
   eyebrow:'TRANSPARENCY BY DESIGN · ASSESSMENT INTEGRITY',
   title:'Understand what an assessment means.',
   lead:'BursYar supports your decisions with evidence and reviewed criteria. It does not replace official admissions decisions.',
   cards:[
    ['Evidence reviewed',['Information you provide','Requirement excerpts','Supporting records'],'Results depend on the information available.'],
    ['Assessment scope',['Requirement matching','Evidence comparison','Next-step suggestions'],'Only reviewed requirements can be assessed.'],
    ['Not verified',['Document authenticity','Document ownership','Institutional validation'],'Confirm these directly with the issuing institution.']
   ],
   note:'Source links and documents are not automatically verified by an assessment.'
  },
  closing: {
   eyebrow:'EVERY JOURNEY STARTS SOMEWHERE',
   title:'Start with',accent:'what you have.',
   lead:'One question, a clearer picture, one step forward.',
   action:'Check a scholarship source'
  }
 },
 fa: {
    navigation: {label:'بخش‌های مسیر',chapters:[['how','پروفایل'],['requirements-story','شرایط'],['clarity','شفافیت'],['evidence','شواهد'],['uncertainty','ابهام'],['journey','گام بعدی']]},
  documents: {
   eyebrow:'نقطهٔ شروع · پروفایل شما',title:'با آنچه دارید',accent:'شروع کنید.',
   lead:'مدارک، تجربه‌ها و پرسش‌های شما بخشی از داستانتان است. آن‌ها را کنار هم بگذارید، اطلاعات استخراج‌شده را بازبینی کنید و گام بعدی را انتخاب کنید.',
   profile:'پروفایل شما',overview:'نمای کلی پروفایل',
   files:[['سوابق تحصیلی','مدارک و ریزنمرات'],['مدارک و گواهی‌ها','شواهد پشتیبان'],['تجربهٔ شما','پیشینهٔ شما']],
   action:'بازبینی پروفایل و مدارک',sample:'مشاهدهٔ نمونهٔ راهنما (اطلاعات فرضی)',note:'پروفایل متعلق به شماست. فقط وقتی بخواهید ذخیره یا همگام‌سازی شود، وارد حساب شوید.',
   stepsTitle:'از مدارک تا گام بعدی',
   steps:[['۰۱','مدارک','از اسنادی که در اختیار دارید شروع کنید.'],['۰۲','شواهد','بررسی کنید چه اطلاعاتی پشتیبانی می‌شود.'],['۰۳','شرایط','شواهد را با معیارهای اعلام‌شده بسنجید.'],['۰۴','گام بعدی','یک اقدام عملی انتخاب کنید.']]
  },
  requirements: {
   eyebrow:'از اطلاعات تا اقدام · سامانهٔ استدلال',
   title:'شرایط متعدد.',accent:'یک مسیر روشن به پیش.',
   lead:'بورس‌یار پروفایل شما را با معیارهای بازبینی‌شده پیوند می‌دهد و توضیح می‌دهد شواهد موجود چه چیزی را پشتیبانی می‌کند و چه چیزی نیازمند بررسی است.',
   example:'فرایند نمونه',system:'سامانهٔ بررسی بورسیه',
   columns:[
    ['اطلاعات دانشجو',['تحصیلات','ریزنمرات','آزمون زبان']],
    ['شرایط',['معیارهای تحصیلی','شرایط زبان','مدارک لازم','شرایط مالی']],
    ['بررسی بورس‌یار',['مقایسهٔ شواهد','بررسی سازگاری','حفظ موارد نامشخص']],
    ['نتیجه‌های ممکن',['برآورده شده','برآورده نشده','نامشخص']],
    ['گام‌های بعدی',['آماده‌کردن شواهد','بررسی منبع رسمی','پرسش از پذیرش']]
   ],
   transition:'از اطلاعات شما تا گامی آگاهانه‌تر.'
  },
  clarity: {
   eyebrow:'لحظهٔ شفافیت · جایگاه خود را بفهمید',
   title:'جایگاه خود را بدانید.',accent:'بدون حدس و گمان.',
   lead:'هر شرط با اطلاعات موجود سنجیده می‌شود. نتیجه همراه با توضیح است تا بدانید چه چیزی را باید بررسی کنید.',
   example:'نمونهٔ توضیحی',cardTitle:'نگاهی دقیق‌تر به شرایط',
   items:[
    ['مدرک تحصیلی','سوابق تحصیلی موجود با شرط مدرک سازگار است.','برآورده شده','met'],
    ['گواهی زبان','در این نمونه گواهی دیده نمی‌شود، پس هنوز نمی‌توان تصمیم گرفت. آزمون‌های جایگزین پذیرفته‌شده را بررسی کنید.','نامشخص','unclear'],
    ['حداقل معدل','معدل این نمونه کمتر از حداقل اعلام‌شده است. بررسی کنید آیا شواهد دیگری پذیرفته می‌شود.','برآورده نشده','missing']
   ],
   sourceNote:'هر نتیجه به شواهد و منبع نیاز دارد. تصویر نمونه، ارزیابی واقعی نیست.'
  },
  evidence: {
   eyebrow:'طراحی سنجیده · پشتیبانی شواهد',
   title:'آنچه شواهد می‌گویند ببینید.',accent:'و محدودیت‌های آن را.',
   lead:'ارزش نتیجه به شواهد آن بستگی دارد. منبع، اطلاعات استفاده‌شده و محدودیت هر ارزیابی را ببینید.',
   steps:[['شواهد','اطلاعاتی که ارائه می‌کنید'],['منبع رسمی','شرطی که باید بررسی شود'],['استدلال','چگونگی مقایسه'],['شفافیت','نتیجه و محدودیت‌ها']]
  },
  uncertainty: {
   eyebrow:'شفافیت، حتی هنگام ابهام',
   title:'وقتی نمی‌دانیم،',accent:'صریح می‌گوییم.',
   lead:'کمبود اطلاعات به معنای رد شدن نیست. بورس‌یار موارد نامشخص را نشان می‌دهد و کمک می‌کند بدانید چه چیزی را روشن کنید.',
   status:'اطلاعات کافی نیست',prompt:'چه چیزی هنوز نامشخص است؟',
   options:[['evidence','شواهد ناقص است'],['requirement','شرط باید بررسی شود']],
   paths:{
    evidence:['شواهد بیشتری لازم است','کمبود اطلاعات به معنی نبود مدرک نیست. ابتدا سند یا توضیح مرتبط را پیدا کنید.','بازبینی پروفایل و مدارک','prepare'],
    requirement:['شرط باید بررسی شود','منبع رسمی را بررسی کنید یا از دانشگاه بخواهید کاربرد این شرط را روشن کند.','بررسی منبع بورسیه','check']
   }
  },
  journey: {
   eyebrow:'فصل بعدی شما · گام بعدی',
   title:'مسیر پیش رو',accent:'روشن‌تر شده است.',
   lead:'لازم نیست امروز پاسخ همه‌چیز را بدانید. از داشته‌ها شروع کنید، موارد نامشخص را بشناسید و یک گام عملی بردارید.',
   points:[
    ['از اینجا شروع کنید','آنچه دارید','مدارک و وضعیت فعلی شما.','prepare'],
    ['شفافیت پیدا کنید','آنچه می‌دانید','شرایط، شواهد و پرسش‌های باز.','check'],
    ['به پیش بروید','گام بعدی شما','اقدامی عملی که خودتان انتخاب می‌کنید.','find']
   ],
   ecosystem:'یک مسیر با پشتیبانی دنیایی گسترده‌تر',
   partners:['دانشجویان','مشاوران','دانشگاه‌ها','فرصت‌ها']
  },
  confidence: {
   eyebrow:'شفافیت در طراحی · پشتیبانی شواهد',
    exampleLabel:'نمونهٔ توضیحی',
   title:'بفهمید شواهد چه چیزی را پشتیبانی می‌کند.',
   lead:'میزان پشتیبانی به اطلاعات موجود بستگی دارد؛ این تأیید اصالت، مالکیت یا منشأ سند نیست.',
   cards:[
    ['پشتیبانی‌شده','واقعیت مرتبط را می‌توان با شرط مقایسه کرد.','نتیجه همچنان به درستی اطلاعات ارائه‌شده بستگی دارد.'],
    ['نیازمند بررسی','اطلاعات بیشتر ممکن است ارزیابی را تغییر دهد.','تاریخ‌ها، جایگزین‌های پذیرفته‌شده و متن منبع را بررسی کنید.'],
    ['شواهد ناکافی','برای ارزیابی این شرط شواهد کافی وجود ندارد.','اطلاعات مرتبط اضافه کنید یا از دانشگاه بپرسید.']
   ],
   explore:'بررسی محدودیت‌ها',can:['مقایسهٔ اطلاعات ارائه‌شده','سنجش شرط اعلام‌شده','نمایش خلأهای شواهد'],cannot:['تأیید اصالت سند','تأیید مالکیت یا صدور','پیش‌بینی پذیرش'],statement:'پشتیبانی شواهد، احتمال پذیرش نیست.'
  },
  integrity: {
   eyebrow:'شفافیت در طراحی · درستی ارزیابی',
   title:'معنای ارزیابی را بدانید.',
   lead:'بورس‌یار با شواهد و معیارهای بازبینی‌شده از تصمیم شما پشتیبانی می‌کند؛ جایگزین تصمیم رسمی پذیرش نیست.',
   cards:[
    ['شواهد بررسی‌شده',['اطلاعاتی که ارائه می‌کنید','گزیده‌های شرایط','مدارک پشتیبان'],'نتیجه به اطلاعات موجود بستگی دارد.'],
    ['دامنهٔ ارزیابی',['سنجش شرایط','مقایسهٔ شواهد','پیشنهاد گام بعدی'],'فقط شرایط بازبینی‌شده ارزیابی می‌شوند.'],
    ['تأییدنشده',['اصالت سند','مالکیت سند','اعتبارسنجی دانشگاه'],'این موارد را مستقیماً از صادرکننده بررسی کنید.']
   ],
   note:'پیوندهای منبع و مدارک به‌طور خودکار در ارزیابی تأیید نمی‌شوند.'
  },
  closing: {
   eyebrow:'هر مسیری از جایی آغاز می‌شود',
   title:'با آنچه دارید',accent:'شروع کنید.',
   lead:'یک پرسش، تصویری روشن‌تر و یک گام به پیش.',
   action:'بررسی منبع بورسیه'
  }
 },
 ps: {
    navigation: {label:'د کیسې پړاوونه',chapters:[['how','پروفایل'],['requirements-story','شرطونه'],['clarity','روڼتیا'],['evidence','شواهد'],['uncertainty','ناڅرګندتیا'],['journey','راتلونکی ګام']]},
  documents: {
   eyebrow:'د پیل ځای · ستاسو پروفایل',title:'له هغه څه پیل کړئ',accent:'چې لرئ.',
   lead:'ستاسو اسناد، تجربې او پوښتنې ستاسو د کیسې برخه دي. سره یې راټول کړئ، راایستل شوي معلومات وګورئ او راتلونکی ګام وټاکئ.',
   profile:'ستاسو پروفایل',overview:'د پروفایل کتنه',
   files:[['د زده‌کړو مخینه','سندونه او کارنامې'],['اسناد او تصدیقونه','ملاتړي شواهد'],['ستاسو تجربه','ستاسو مخینه']],
   action:'خپل پروفایل او اسناد وګورئ',sample:'لارښوود بېلګه وګورئ (فرضی معلومات)',note:'پروفایل ستاسو دی. یوازې هغه وخت حساب ته ننوځئ چې خوندي کول یا همغږي کول یې غواړئ.',
   stepsTitle:'له اسنادو تر راتلونکي ګام',
   steps:[['۰۱','اسناد','له هغو اسنادو پیل وکړئ چې لرئ.'],['۰۲','شواهد','وګورئ کوم معلومات ملاتړ لري.'],['۰۳','شرطونه','شواهد له اعلان شوو معیارونو سره پرتله کړئ.'],['۰۴','راتلونکی ګام','یو عملي اقدام وټاکئ.']]
  },
  requirements: {
   eyebrow:'له معلوماتو تر اقدام · د استدلال سیستم',
   title:'ډېر شرطونه.',accent:'یوه روښانه راتلونکې لار.',
   lead:'بورس‌یار ستاسو پروفایل له بیاکتل شوو معیارونو سره نښلوي او ښيي چې شواهد څه ملاتړ کوي او څه لا کتنې ته اړتیا لري.',
   example:'د بهیر بېلګه',system:'د بورس د ارزونې سیستم',
   columns:[
    ['د زده‌کوونکي معلومات',['زده‌کړې','کارنامه','د ژبې ازموینه']],
    ['شرطونه',['تحصیلي معیارونه','د ژبې شرطونه','اړین اسناد','مالي شرطونه']],
    ['د بورس‌یار کتنه',['د شواهدو پرتله','د سمون کتنه','ناڅرګندتیا ساتل']],
    ['ممکنې پایلې',['پوره شوی','ناپوره','نامعلوم']],
    ['راتلونکي ګامونه',['شواهد چمتو کړئ','رسمي سرچینه وګورئ','له منلو دفتره وپوښتئ']]
   ],
   transition:'له ستاسو معلوماتو تر لا باخبره راتلونکي ګام.'
  },
  clarity: {
   eyebrow:'د روڼتیا شېبه · خپل حالت درک کړئ',
   title:'خپل حالت وپېژنئ.',accent:'له اټکل پرته.',
   lead:'هر شرط د شته معلوماتو پر بنسټ ارزول کېږي. پایله تشریح لري چې پوه شئ بل څه وګورئ.',
   example:'د بېلګې تشریح',cardTitle:'شرطونو ته نږدې کتنه',
   items:[
    ['تحصیلي سند','شته تحصیلي ریکارډ له اعلان شوي سندي شرط سره سمون لري.','پوره شوی','met'],
    ['د ژبې تصدیق','په دې بېلګه کې تصدیق نشته، نو لا پرېکړه نه شي کېدای. وګورئ کوم بدیلونه منل کېږي.','نامعلوم','unclear'],
    ['لږ تر لږه اوسط','په دې بېلګه کې اوسط له اعلان شوي لږ تر لږه حد څخه کم دی. وګورئ چې نور شواهد منل کېږي که نه.','ناپوره','missing']
   ],
   sourceNote:'هره پایله شواهدو او سرچینې ته اړتیا لري. انځوریزه بېلګه ارزونه نه ده.'
  },
  evidence: {
   eyebrow:'په غور طرحه شوی · د شواهدو ملاتړ',
   title:'وګورئ شواهد څه وایي.',accent:'او څه نه شي تاییدولای.',
   lead:'د پایلې ګټه د شواهدو له مخې ده. سرچینه، کارول شوي معلومات او د هرې ارزونې محدودیتونه وګورئ.',
   steps:[['شواهد','هغه معلومات چې ورکوئ'],['رسمي سرچینه','هغه شرط چې باید وکتل شي'],['استدلال','د پرتله کولو څرنګوالی'],['روڼتیا','پایله او محدودیتونه']]
  },
  uncertainty: {
   eyebrow:'په ناڅرګندتیا کې هم روڼتیا',
   title:'چې نه پوهېږو،',accent:'په ډاګه یې وایو.',
   lead:'د معلوماتو کموالی رد نه دی. بورس‌یار نامعلوم حالتونه ښکاره ساتي او د روښانه کولو لپاره لارښوونه کوي.',
   status:'کافي معلومات نشته',prompt:'لا څه ناڅرګند دي؟',
   options:[['evidence','شواهد نیمګړي دي'],['requirement','شرط بیاکتنې ته اړتیا لري']],
   paths:{
    evidence:['نور شواهد پکار دي','د معلوماتو نشتوالی د سند نشتوالی نه ثابتوي. لومړی اړوند سند یا تشریح پیدا کړئ.','پروفایل او اسناد وګورئ','prepare'],
    requirement:['شرط باید بیا وکتل شي','رسمي سرچینه وګورئ یا له پوهنتون وغواړئ چې د شرط څرنګوالی روښانه کړي.','د بورس سرچینه وګورئ','check']
   }
  },
  journey: {
   eyebrow:'ستاسو راتلونکی څپرکی · راتلونکی ګام',
   title:'راتلونکې لار',accent:'اوس روښانه ښکاري.',
   lead:'نن د هر ځواب موندل اړین نه دي. له شته معلوماتو پیل وکړئ، پاتې پوښتنې وپېژنئ او یو عملي ګام واخلئ.',
   points:[
    ['له دې ځایه پیل','هغه څه چې لرئ','ستاسو اسناد او اوسنی حالت.','prepare'],
    ['روڼتیا ومومئ','هغه څه چې پوهېږئ','شرطونه، شواهد او پرانیستې پوښتنې.','check'],
    ['مخکې لاړ شئ','راتلونکی ګام','یو عملي اقدام چې تاسې یې ټاکئ.','find']
   ],
   ecosystem:'یوه لار، د پراخې نړۍ په ملاتړ',
   partners:['زده‌کوونکي','سلاکاران','پوهنتونونه','فرصتونه']
  },
  confidence: {
   eyebrow:'په طرحه کې روڼتیا · د شواهدو ملاتړ',
    exampleLabel:'انځوریزه بېلګه',
   title:'پوه شئ شواهد څه ملاتړ کوي.',
   lead:'ملاتړ په شته معلوماتو پورې تړلی دی؛ د سند اصالت، مالکیت یا سرچینه نه تاییدوي.',
   cards:[
    ['ملاتړ شوی','اړوند حقیقت له شرط سره پرتله کېدای شي.','پایله لا هم د ورکړل شوو معلوماتو پر کره‌والي ولاړه ده.'],
    ['بیاکتنې ته اړتیا','نور شرایط ښايي ارزونه بدله کړي.','نېټې، منل شوي بدیلونه او د سرچینې متن وګورئ.'],
    ['کافي شواهد نشته','د دې شرط د ارزونې لپاره شواهد بسنه نه کوي.','اړوند معلومات زیات کړئ یا له پوهنتون وپوښتئ.']
   ],
   explore:'محدودیتونه وګورئ',can:['ورکړل شوي معلومات پرتله کول','اعلان شوی شرط کتل','د شواهدو تشې ښودل'],cannot:['د سند اصالت تاییدول','مالکیت یا صادرول تاییدول','د منلو پرېکړه اټکلول'],
   statement:'د شواهدو ملاتړ د منل کېدو احتمال نه دی.'
  },
  integrity: {
   eyebrow:'په طرحه کې روڼتیا · د ارزونې بشپړتیا',
   title:'د ارزونې مانا درک کړئ.',
   lead:'بورس‌یار له شواهدو او بیاکتل شوو معیارونو سره ستاسو پرېکړه اسانه کوي؛ د منلو رسمي پرېکړه نه بدلوي.',
   cards:[
    ['کتل شوي شواهد',['هغه معلومات چې ورکوئ','د شرطونو برخې','ملاتړي اسناد'],'پایلې پر شته معلوماتو ولاړې دي.'],
    ['د ارزونې ساحه',['د شرطونو پرتله','د شواهدو پرتله','د راتلونکي ګام وړاندیز'],'یوازې بیاکتل شوي شرطونه ارزول کېږي.'],
    ['نه دي تایید شوي',['د سند اصالت','د سند مالکیت','د پوهنتون تایید'],'دا موارد له صادرونکي پوهنتون سره تایید کړئ.']
   ],
   note:'سرچینې او اسناد د ارزونې پر مهال په خپل‌سر نه تاییدېږي.'
  },
  closing: {
   eyebrow:'هره لار له یوه ځایه پیلېږي',
   title:'له هغه څه پیل کړئ',accent:'چې لرئ.',
   lead:'یوه پوښتنه، روښانه انځور او یو ګام مخکې.',
   action:'د بورس سرچینه وارزوئ'
  }
 }
};
