const copy = {
  en: {
    sample:'Sample', title:'Master’s scholarship example', source:'Sample transcript', tool:'AI document reader · demo',
    read:'Read sample', field:'Degree level', empty:'Select a degree', bachelor:'Bachelor’s', associate:'Associate', master:'Master’s',
    waiting:'Read the sample to fill this field.', ready:'Suggested from the transcript. Review or edit it.', edited:'Edited by you. The source is unchanged.',
    requirement:'Academic requirement', language:'Language requirement', unknown:'Unknown', met:'Met', notMet:'Not met',
    next:'Next step', choose:'Read the sample transcript.', tests:'Check accepted language tests.', minimum:'Check the program’s minimum degree requirement.',
    extracted:'Extracted evidence', transcriptMeta:'Transcript · 2 pages · sample only', asks:'Programme asks for a bachelor’s degree',
  },
  fa: {
    sample:'نمونه', title:'نمونهٔ بورسیهٔ کارشناسی ارشد', source:'کارنامهٔ نمونه', tool:'خوانش مدرک با هوش مصنوعی · نمونه',
    read:'خواندن نمونه', field:'مقطع تحصیلی', empty:'انتخاب مقطع', bachelor:'کارشناسی', associate:'کاردانی', master:'کارشناسی ارشد',
    waiting:'نمونه را بخوانید تا این فیلد پر شود.', ready:'پیشنهاد از روی کارنامه. می‌توانید آن را اصلاح کنید.', edited:'شما این مقدار را اصلاح کردید. متن کارنامه تغییر نکرد.',
    requirement:'شرط مدرک تحصیلی', language:'شرط زبان', unknown:'نامشخص', met:'برآورده شد', notMet:'برآورده نشد',
    next:'قدم بعدی', choose:'کارنامهٔ نمونه را بخوانید.', tests:'آزمون‌های زبان پذیرفته‌شده را بررسی کنید.', minimum:'حداقل مدرک تحصیلی را در شرایط برنامه بررسی کنید.',
    extracted:'شواهد استخراج‌شده', transcriptMeta:'کارنامه · ۲ صفحه · فقط نمونه', asks:'برنامه مدرک کارشناسی می‌خواهد',
  },
  ps: {
    sample:'بېلګه', title:'د ماسټرۍ بورس بېلګه', source:'ازمایښتي کارنامه', tool:'په مصنوعي ځیرکتیا د سند لوستل · بېلګه',
    read:'بېلګه ولولئ', field:'د زده‌کړو کچه', empty:'کچه وټاکئ', bachelor:'لیسانس', associate:'دوه کلن سند', master:'ماسټري',
    waiting:'د دې برخې د ډکولو لپاره بېلګه ولولئ.', ready:'له سند څخه وړاندیز شوی. دا ارزښت بدلولی شئ.', edited:'تاسو دا ارزښت بدل کړ. اصلي سند هماغسې پاتې دی.',
    requirement:'د تحصیلي سند شرط', language:'د ژبې شرط', unknown:'نامعلوم', met:'پوره شو', notMet:'پوره نه شو',
    next:'بل ګام', choose:'د نومرو بېلګه ولولئ.', tests:'د ژبې منل شوې ازموینې وګورئ.', minimum:'د پروګرام لږ تر لږه تحصیلي شرط وګورئ.',
    extracted:'رايستل شوي شواهد', transcriptMeta:'کارنامه · ۲ مخونه · یوازې بېلګه', asks:'پروګرام لیسانس غواړي',
  },
};

export function heroDocumentReader(language) {
  const t=copy[language]??copy.en;
  return `<div class="hero-document-reader">
    <div class="hero-reader-heading"><span class="hero-stage-index" aria-hidden="true">01</span>
      <div class="hero-reader-title"><small>${t.tool}</small><strong>${t.source}</strong></div>
      <span class="hero-reader-badge">${t.sample}</span>
    </div>
    <div class="hero-reader-source">
      <figure class="hero-paper-preview" dir="ltr" aria-hidden="true">
        <svg viewBox="0 0 152 90" width="152" height="90" focusable="false">
          <rect class="hp-page" x=".6" y=".6" width="150.8" height="88.8" rx="1.5"/>
          <text class="hp-kicker" x="11" y="13">OFFICIAL TRANSCRIPT · SAMPLE</text>
          <text class="hp-name" x="11" y="27">Kabul University</text>
          <line class="hp-rule" x1="11" x2="141" y1="32.5" y2="32.5"/>
          <text class="hp-row" x="11" y="43">Advanced Mathematics</text><text class="hp-grade" x="141" y="43" text-anchor="end">A</text>
          <text class="hp-row" x="11" y="53">English Literature</text><text class="hp-grade" x="141" y="53" text-anchor="end">B+</text>
          <text class="hp-row" x="11" y="63">Physics</text><text class="hp-grade" x="141" y="63" text-anchor="end">A−</text>
          <rect class="hp-highlight" x="7" y="68" width="138" height="15"/>
          <text class="hp-degree" x="11" y="78.5">Degree awarded</text><text class="hp-degree" x="141" y="78.5" text-anchor="end">B.Sc.</text>
        </svg>
      </figure>
      <div class="hero-reader-copy">
        <small>${t.source}</small>
        <p dir="ltr" lang="en">Degree awarded: <mark>Bachelor of Science</mark></p>
        <p class="hero-reader-meta">${t.transcriptMeta}</p>
      </div>
      <button type="button" data-demo-read aria-controls="document-demo-degree">${t.read} <span aria-hidden="true">→</span></button>
    </div>
  </div>`;
}

export function heroDocumentDemo(language) {
  const t=copy[language]??copy.en;
  return `<aside class="hero-visual document-demo-visual"><section class="document-demo" aria-labelledby="document-demo-title">
    <div class="hero-assessment-heading"><span class="hero-stage-index" aria-hidden="true">02</span>
      <div class="hero-assessment-title"><small>${t.sample}</small><h2 id="document-demo-title">${t.title}</h2></div>
    </div>
    <div class="hero-requirement-ledger">
      <div class="document-demo-field">
        <div class="document-demo-field-label"><label for="document-demo-degree">${t.field}</label><span>${t.asks}</span></div>
        <select id="document-demo-degree" aria-describedby="document-demo-hint" disabled>
          <option value="" disabled selected>${t.empty}</option>
          <option value="associate">${t.associate}</option><option value="bachelor">${t.bachelor}</option><option value="master">${t.master}</option>
        </select>
        <span class="document-demo-print-degree"></span>
        <small id="document-demo-hint">${t.waiting}</small>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div class="document-demo-result"><strong>${t.requirement}</strong><span data-demo-result data-status="unknown">${t.unknown}</span></div>
        <div class="document-demo-result document-demo-language"><strong>${t.language}</strong><span data-status="unknown">${t.unknown}</span></div>
        <div class="document-demo-next"><span class="hero-stage-index" aria-hidden="true">03</span><div><small>${t.next}</small><p data-demo-next>${t.choose}</p></div></div>
      </div>
    </div>
  </section></aside>`;
}

export const heroDemoCopy = copy;

export function mountHeroDocumentDemo(root,language) {
  const t=copy[language]??copy.en;
  const degree=root.querySelector('#document-demo-degree');
  const printDegree=root.querySelector('.document-demo-print-degree');
  const hint=root.querySelector('#document-demo-hint');
  const result=root.querySelector('[data-demo-result]');
  const next=root.querySelector('[data-demo-next]');
  function updateResult(){
    printDegree.textContent=degree.selectedOptions[0].textContent;
    if(!degree.value){result.dataset.status='unknown';result.textContent=t.unknown;next.textContent=t.choose;return;}
    const meets=degree.value==='bachelor'||degree.value==='master';
    result.dataset.status=meets?'met':'not_met';
    result.textContent=meets?t.met:t.notMet;
    next.textContent=meets?t.tests:t.minimum;
  }
  root.querySelector('[data-demo-read]').addEventListener('click',()=>{
    if(degree.disabled){
      degree.disabled=false;
      degree.value='bachelor';
      hint.textContent=t.ready;
      updateResult();
    }
    root.querySelector('.hero-evidence-flow')?.classList.add('evidence-read');
    degree.focus({preventScroll:true});
    if(degree.getBoundingClientRect().bottom>window.innerHeight||degree.getBoundingClientRect().top<0)degree.scrollIntoView({block:'center',behavior:'instant'});
  });
  degree.addEventListener('change',()=>{hint.textContent=t.edited;updateResult();});
}
