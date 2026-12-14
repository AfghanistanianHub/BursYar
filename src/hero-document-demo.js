// The hero demonstration is one reading instrument, not a form beside a card:
// 01 the source document, 02 the evidence recognised in it, 03 the comparison
// with a published-style requirement, 04 the next educational action.
// Everything shown is sample data and the logic is illustrative; the copy says so.

const copy = {
  en: {
    sample: 'Sample',
    title: 'Institutional comparison',
    sourceKicker: 'Document reader · demonstration',
    sourceTitle: 'Original document',
    badge: 'Sample data',
    tool: 'Document reader · demonstration',
    source: 'Sample transcript',
    field: 'Your qualification (editable example)',
    empty: 'Select a degree',
    bachelor: 'Bachelor’s degree',
    associate: 'Associate degree',
    master: 'Master’s degree',
    waiting: 'Read the sample to fill this field.',
    ready: 'Suggested from the sample transcript. You can review or edit it.',
    edited: 'Edited by you. The source document is unchanged.',
    requirement: 'Academic requirement',
    language: 'Language requirement',
    unknown: 'Not determined',
    met: 'Appears met',
    notMet: 'Not met',
    next: 'Next educational action',
    choose: 'Read the sample transcript.',
    tests: 'Check accepted language tests.',
    minimum: 'Check the programme’s minimum degree requirement.',
    extracted: 'Evidence extracted',
    read: 'Read sample',
    original: 'Original',
    recognised: 'Evidence recognised',
    institution: 'Institution',
    degreeField: 'Degree awarded',
    fieldName: 'Field',
    page: 'Page 1 of 2 · highlighted line',
    paperNote: 'The highlighted line is read first. Nothing is sent to a university.',
    demoNote: 'Illustrative logic · not AI or issuer verification',
    compareKicker: 'Compare with one sample requirement',
    requirementSource: 'Sample programme · illustrative requirement',
    requirementText: 'A master’s programme asks for a completed bachelor’s degree.',
    requirementTag: 'Sample, not a live scholarship',
    asks: 'The programme asks for a bachelor’s degree',
    whyEmpty: 'No qualification has been read yet.',
    whyMet: 'This qualification meets the sample bachelor’s requirement.',
    whyNotMet: 'An associate degree sits below this sample bachelor’s requirement.',
    whyLanguage: 'No language evidence is stated in this sample document.',
    transcriptMeta: 'Transcript · 2 pages · sample only',
  },
  fa: {
    sample: 'نمونه',
    title: 'مقایسهٔ نهادی',
    sourceKicker: 'خوانش مدرک · نمایشی',
    sourceTitle: 'سند اصلی',
    badge: 'دادهٔ نمونه',
    tool: 'خوانش مدرک · نمایشی',
    source: 'کارنامهٔ نمونه',
    field: 'مدرک شما (نمونهٔ قابل ویرایش)',
    empty: 'انتخاب مقطع',
    bachelor: 'کارشناسی',
    associate: 'کاردانی',
    master: 'کارشناسی ارشد',
    waiting: 'برای پر شدن این فیلد، نمونه را بخوانید.',
    ready: 'از کارنامهٔ نمونه پیشنهاد شد. می‌توانید آن را بررسی یا اصلاح کنید.',
    edited: 'شما این مقدار را اصلاح کردید. سند اصلی تغییر نکرد.',
    requirement: 'شرط تحصیلی',
    language: 'شرط زبان',
    unknown: 'نامشخص',
    met: 'برآورده به‌نظر می‌رسد',
    notMet: 'برآورده نشد',
    next: 'اقدام آموزشی بعدی',
    choose: 'کارنامهٔ نمونه را بخوانید.',
    tests: 'آزمون‌های زبان پذیرفته‌شده را بررسی کنید.',
    minimum: 'حداقل مدرک تحصیلی برنامه را بررسی کنید.',
    extracted: 'شواهد استخراج‌شده',
    read: 'خواندن نمونه',
    original: 'اصلی',
    recognised: 'شواهد شناسایی‌شده',
    institution: 'نهاد آموزشی',
    degreeField: 'مدرک اعطاشده',
    fieldName: 'رشته',
    page: 'صفحهٔ ۱ از ۲ · خط برجسته',
    paperNote: 'خط برجسته ابتدا خوانده می‌شود. هیچ چیزی به دانشگاه فرستاده نمی‌شود.',
    demoNote: 'منطق نمایشی · نه هوش مصنوعی و نه تأیید صادرکننده',
    compareKicker: 'مقایسه با یک شرط نمونه',
    requirementSource: 'برنامهٔ نمونه · شرط نمایشی',
    requirementText: 'یک برنامهٔ کارشناسی ارشد، مدرک کامل کارشناسی می‌خواهد.',
    requirementTag: 'نمونه؛ بورسیهٔ واقعی نیست',
    asks: 'برنامه مدرک کارشناسی می‌خواهد',
    whyEmpty: 'هنوز هیچ مدرکی خوانده نشده است.',
    whyMet: 'این مدرک شرط کارشناسی برنامهٔ نمونه را برآورده می‌کند.',
    whyNotMet: 'مدرک کاردانی پایین‌تر از شرط کارشناسی این نمونه است.',
    whyLanguage: 'در این سند نمونه، شواهد زبان ذکر نشده است.',
    transcriptMeta: 'کارنامه · ۲ صفحه · فقط نمونه',
  },
  ps: {
    sample: 'بېلګه',
    title: 'اداري پرتله',
    sourceKicker: 'د سند لوستل · ښودنه',
    sourceTitle: 'اصلي سند',
    badge: 'بېلګه معلومات',
    tool: 'د سند لوستل · ښودنه',
    source: 'بېلګه کارنامه',
    field: 'ستاسو سند (د سمون وړ بېلګه)',
    empty: 'کچه وټاکئ',
    bachelor: 'لیسانس',
    associate: 'دوه کلن سند',
    master: 'ماسټري',
    waiting: 'د دې برخې د ډکولو لپاره بېلګه ولولئ.',
    ready: 'له بېلګې کارنامې څخه وړاندیز شو. دا ارزښت بدلولی شئ.',
    edited: 'تاسو دا ارزښت بدل کړ. اصلي سند هماغسې پاتې دی.',
    requirement: 'تحصیلي شرط',
    language: 'د ژبې شرط',
    unknown: 'نامعلوم',
    met: 'پوره ښکاري',
    notMet: 'پوره نه شو',
    next: 'بل تعلیمي ګام',
    choose: 'د بېلګې کارنامه ولولئ.',
    tests: 'د ژبې منل شوې ازموینې وګورئ.',
    minimum: 'د پروګرام لږ تر لږه تحصیلي شرط وګورئ.',
    extracted: 'رايستل شوي شواهد',
    read: 'بېلګه ولولئ',
    original: 'اصلي',
    recognised: 'پېژندل شوي شواهد',
    institution: 'تعلیمي اداره',
    degreeField: 'ورکړل شوی سند',
    fieldName: 'څانګه',
    page: '۱ پاڼه له ۲ · روښانه کرښه',
    paperNote: 'لومړی روښانه کرښه لوستل کیږي. پوهنتون ته هېڅ نه لېږل کیږي.',
    demoNote: 'ښودنیز منطق · نه مصنوعي ځیرکتیا او نه د صادروونکي تایید',
    compareKicker: 'له یوې بېلګې شرط سره پرتله',
    requirementSource: 'بېلګه پروګرام · ښودنیز شرط',
    requirementText: 'یو ماسټري پروګرام بشپړ لیسانس سند غواړي.',
    requirementTag: 'بېلګه؛ ریښتینی بورس نه دی',
    asks: 'پروګرام لیسانس غواړي',
    whyEmpty: 'تر اوسه هېڅ سند نه دی لوستل شوی.',
    whyMet: 'دا سند د بېلګې پروګرام د لیسانس شرط پوره کوي.',
    whyNotMet: 'دوه کلن سند د دې بېلګې د لیسانس شرط څخه ټیټ دی.',
    whyLanguage: 'په دې بېلګه سند کې د ژبې شواهد نه دي یاد شوي.',
    transcriptMeta: 'کارنامه · ۲ مخونه · یوازې بېلګه',
  },
};

// A facsimile, not a real record: the sheet is Latin-script like the documents
// students actually hold, and every label says it is a sample.
function sampleTranscript() {
  const rows = [
    ['Advanced Mathematics', '4', 'A'],
    ['English Literature', '3', 'B+'],
    ['Physics', '4', 'A−'],
    ['Computer Science', '4', 'A'],
    ['Statistics', '3', 'B+'],
  ];
  const rowMarkup = rows.map(([course, credits, grade], i) => {
    const y = 134 + i * 13;
    return `<text class="hp-row" x="14" y="${y}">${course}</text><text class="hp-credit" x="176" y="${y}" text-anchor="middle">${credits}</text><text class="hp-grade" x="214" y="${y}" text-anchor="end">${grade}</text>`;
  }).join('');
  return `<svg viewBox="0 0 232 300" role="presentation" focusable="false" lang="en" dir="ltr">
    <rect class="hp-back" x="5" y="6" width="218" height="288" rx="1.5"/>
    <rect class="hp-page" x="1" y="1" width="218" height="288" rx="1.5"/>
    <path class="hp-fold" d="M205 1h14v14"/>
    <text class="hp-kicker" x="14" y="22">SAMPLE · NOT AN OFFICIAL DOCUMENT</text>
    <text class="hp-school" x="14" y="42">Kabul University</text>
    <text class="hp-sub" x="14" y="54">Office of the Registrar</text>
    <text class="hp-doc-type" x="214" y="40" text-anchor="end">TRANSCRIPT</text>
    <text class="hp-doc-type" x="214" y="49" text-anchor="end">OF RECORDS</text>
    <line class="hp-rule" x1="14" x2="214" y1="61" y2="61"/>
    <text class="hp-field-label" x="14" y="75">STUDENT</text>
    <text class="hp-field-value" x="14" y="86">Sample Student</text>
    <text class="hp-field-label" x="214" y="75" text-anchor="end">STUDENT ID</text>
    <text class="hp-field-value" x="214" y="86" text-anchor="end">•••• 4821</text>
    <text class="hp-field-label" x="14" y="101">PROGRAMME</text>
    <text class="hp-field-value" x="14" y="112">B.Sc. Computer Science</text>
    <text class="hp-field-label" x="14" y="126">COURSE</text>
    <text class="hp-field-label" x="176" y="126" text-anchor="middle">CR.</text>
    <text class="hp-field-label" x="214" y="126" text-anchor="end">GRADE</text>
    <line class="hp-rule" x1="14" x2="214" y1="129" y2="129"/>
    ${rowMarkup}
    <line class="hp-rule" x1="14" x2="214" y1="200" y2="200"/>
    <text class="hp-field-label" x="14" y="214">CUMULATIVE GPA</text>
    <text class="hp-gpa" x="214" y="214" text-anchor="end">3.72 / 4.00</text>
    <g class="hp-degree-band"><rect x="8" y="222" width="204" height="27" rx="1"/></g>
    <text class="hp-field-label hp-degree-label" x="14" y="233">DEGREE AWARDED</text>
    <text class="hp-degree" x="14" y="244">Bachelor of Science</text>
    <circle class="hp-seal" cx="190" cy="272" r="15"/>
    <circle class="hp-seal-inner" cx="190" cy="272" r="11"/>
    <text class="hp-seal-text" x="190" y="270" text-anchor="middle">KABUL</text>
    <text class="hp-seal-text" x="190" y="277" text-anchor="middle">UNIV.</text>
    <text class="hp-foot" x="14" y="284">Issued for demonstration only · sample data</text>
    <g class="hp-anno" data-anno="1"><line x1="150" y1="42" x2="200" y2="42"/><circle cx="208" cy="42" r="5.5"/><text x="208" y="44" text-anchor="middle">1</text></g>
    <g class="hp-anno" data-anno="2"><line x1="136" y1="244" x2="200" y2="244"/><circle cx="208" cy="244" r="5.5"/><text x="208" y="246" text-anchor="middle">2</text></g>
    <g class="hp-anno" data-anno="3"><line x1="150" y1="112" x2="200" y2="112"/><circle cx="208" cy="112" r="5.5"/><text x="208" y="114" text-anchor="middle">3</text></g>
  </svg>`;
}

export function heroDocumentReader(language) {
  const t = copy[language] ?? copy.en;
  return `<div class="hero-document-reader ev-reader">
    <div class="ev-head">
      <span class="hero-stage-index" aria-hidden="true">01</span>
      <div class="ev-title"><small>${t.sourceKicker}</small><strong>${t.sourceTitle}</strong></div>
      <span class="hero-reader-badge">${t.badge}</span>
    </div>
    <div class="ev-source">
      <figure class="hero-paper-preview ev-paper" aria-label="${t.transcriptMeta}">
        ${sampleTranscript()}
      </figure>
      <div class="ev-extraction">
        <p class="ev-step"><span class="hero-stage-index" aria-hidden="true">02</span><span>${t.recognised}</span></p>
        <ol class="ev-facts">
          <li><span class="ev-fact-index">1</span><span class="ev-fact"><small>${t.institution}</small><strong>Kabul University</strong></span></li>
          <li class="is-key"><span class="ev-fact-index">2</span><span class="ev-fact"><small>${t.degreeField}</small><strong>Bachelor of Science</strong></span></li>
          <li><span class="ev-fact-index">3</span><span class="ev-fact"><small>${t.fieldName}</small><strong>Computer Science</strong></span></li>
        </ol>
        <p class="ev-meta">${t.page}</p>
        <p class="ev-paper-note">${t.paperNote}</p>
      </div>
    </div>
    <div class="ev-read-row">
      <button type="button" data-demo-read aria-controls="document-demo-degree">${t.read} <span aria-hidden="true">→</span></button>
      <p class="ev-demo-note">${t.demoNote}</p>
    </div>
  </div>`;
}

export function heroDocumentDemo(language) {
  const t = copy[language] ?? copy.en;
  return `<aside class="hero-visual document-demo-visual"><section class="document-demo ev-demo" aria-labelledby="document-demo-title">
    <div class="ev-head">
      <span class="hero-stage-index" aria-hidden="true">03</span>
      <div class="ev-title"><small>${t.compareKicker}</small><h2 id="document-demo-title">${t.title}</h2></div>
    </div>
    <div class="ev-requirement">
      <div class="ev-requirement-head"><small>${t.requirementSource}</small><span>${t.requirementTag}</span></div>
      <p>${t.requirementText}</p>
    </div>
    <div class="hero-requirement-ledger">
      <div class="document-demo-field ev-field">
        <div class="document-demo-field-label"><label for="document-demo-degree">${t.field}</label><span>${t.asks}</span></div>
        <select id="document-demo-degree" aria-describedby="document-demo-hint" disabled>
          <option value="" disabled selected>${t.empty}</option>
          <option value="associate">${t.associate}</option><option value="bachelor">${t.bachelor}</option><option value="master">${t.master}</option>
        </select>
        <span class="document-demo-print-degree"></span>
        <small id="document-demo-hint">${t.waiting}</small>
      </div>
      <div class="ev-verdicts" aria-live="polite" aria-atomic="true">
        <div class="document-demo-result ev-verdict">
          <span class="ev-verdict-copy"><strong>${t.requirement}</strong><em data-demo-why>${t.whyEmpty}</em></span>
          <span data-demo-result data-status="unknown">${t.unknown}</span>
        </div>
        <div class="document-demo-result document-demo-language ev-verdict">
          <span class="ev-verdict-copy"><strong>${t.language}</strong><em>${t.whyLanguage}</em></span>
          <span data-status="unknown">${t.unknown}</span>
        </div>
      </div>
      <div class="document-demo-next ev-next">
        <span class="hero-stage-index" aria-hidden="true">04</span>
        <div><small>${t.next}</small><p data-demo-next>${t.choose}</p></div>
      </div>
    </div>
  </section></aside>`;
}

export const heroDemoCopy = copy;

export function mountHeroDocumentDemo(root, language) {
  const t = copy[language] ?? copy.en;
  const degree = root.querySelector('#document-demo-degree');
  const printDegree = root.querySelector('.document-demo-print-degree');
  const hint = root.querySelector('#document-demo-hint');
  const result = root.querySelector('[data-demo-result]');
  const why = root.querySelector('[data-demo-why]');
  const next = root.querySelector('[data-demo-next]');
  const flow = root.querySelector('.hero-evidence-flow');

  function updateResult() {
    printDegree.textContent = degree.selectedOptions[0]?.textContent ?? '';
    if (!degree.value) {
      result.dataset.status = 'unknown';
      result.textContent = t.unknown;
      why.textContent = t.whyEmpty;
      next.textContent = t.choose;
      return;
    }
    const meets = degree.value === 'bachelor' || degree.value === 'master';
    result.dataset.status = meets ? 'met' : 'not_met';
    result.textContent = meets ? t.met : t.notMet;
    why.textContent = meets ? t.whyMet : t.whyNotMet;
    next.textContent = meets ? t.tests : t.minimum;
  }

  root.querySelector('[data-demo-read]').addEventListener('click', () => {
    if (degree.disabled) {
      degree.disabled = false;
      degree.value = 'bachelor';
      hint.textContent = t.ready;
      updateResult();
    }
    flow?.classList.add('evidence-read');
    degree.focus({preventScroll: true});
    if (degree.getBoundingClientRect().bottom > window.innerHeight || degree.getBoundingClientRect().top < 0) {
      degree.scrollIntoView({block: 'center', behavior: 'instant'});
    }
  });
  degree.addEventListener('change', () => {
    hint.textContent = t.edited;
    updateResult();
  });
}
