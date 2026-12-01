// The viewBox is cropped to the ink: it starts below the empty band above the hub
// (y=80) and stops just below the arc baseline (y=348). Cropping never rescales the
// emblem because the viewBox width, which sets the scale, is unchanged.
const DESKTOP = {
  viewBox: '0 80 1120 268',
  track: 'M28,346 Q560,-46 1092,346',
  leftWing: 'M28,346 Q266,168 506,152',
  rightWing: 'M1092,346 Q854,168 614,152',
  cx: 560,
  cy: 150,
  glowR: 108,
  hubR: 54,
  innerR: 48,
  enY: 146,
  enSize: 19,
  nodeR: 20,
  iconTransform: 'translate(-9,-9) scale(0.75)',
};

const MOBILE = {
  viewBox: '0 0 560 216',
  track: 'M18,206 Q280,-40 542,206',
  leftWing: 'M18,206 Q124,96 202,132',
  rightWing: 'M542,206 Q436,96 358,132',
  cx: 280,
  cy: 92,
  glowR: 84,
  hubR: 54,
  innerR: 47,
  enY: 89,
  enSize: 19,
  nodeR: 22,
  iconTransform: 'translate(-10.8,-10.8) scale(0.9)',
};

// Exposed so geometry invariants (mobile legibility, band aspect) stay testable.
export const referenceHeroGeometry = Object.freeze({
  desktop: DESKTOP,
  mobile: MOBILE,
});

// The canopy is a document frieze, not an icon ring. Each node is a miniature
// sheet: student records on the left carry a warm evidence mark, official sources
// on the right carry a navy seal. Twelve nodes keep the band populated at desktop
// width; the four secondary records drop out on phones.
const NODES = [
  {side: 'left', key: 'transcript', mark: 'rules', mobile: true, anchor: true},
  {side: 'left', key: 'degree', mark: 'seal', mobile: false},
  {side: 'left', key: 'language', mark: 'band', mobile: true, anchor: true},
  {side: 'left', key: 'identity', mark: 'portrait', mobile: false},
  {side: 'left', key: 'cv', mark: 'rules', mobile: true},
  {side: 'left', key: 'translation', mark: 'band', mobile: true},
  {side: 'right', key: 'requirements', mark: 'paragraph', mobile: true, anchor: true},
  {side: 'right', key: 'eligibility', mark: 'seal', mobile: false},
  {side: 'right', key: 'deadline', mark: 'calendar', mobile: true, anchor: true},
  {side: 'right', key: 'funding', mark: 'band', mobile: false},
  {side: 'right', key: 'policy', mark: 'paragraph', mobile: true},
  {side: 'right', key: 'source', mark: 'link', mobile: true},
];

// Deterministic quadratic point helper for SSR/pre-paint node positions.
function quadPoint(p0, p1, p2, t) {
  const mt = 1 - t;
  const x = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0];
  const y = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1];
  return [x, y];
}

const DESKTOP_QUADS = {
  left: [[28, 346], [266, 168], [506, 152]],
  right: [[1092, 346], [854, 168], [614, 152]],
};

const MOBILE_QUADS = {
  left: [[22, 164], [142, 84], [240, 76]],
  right: [[538, 164], [418, 84], [320, 76]],
};

const DESKTOP_OFFSETS = [0.09, 0.25, 0.41, 0.57, 0.73, 0.89];
const MOBILE_OFFSETS = [0.14, 0.37, 0.60, 0.83];

function sheetArt(node) {
  const seal = node.mark === 'seal'
    ? '<circle class="by-sheet-seal" cx="6" cy="10.5" r="4.2"/><path class="by-sheet-seal-mark" d="M4 10.5l1.4 1.4 2.6-3"/>'
    : '';
  const band = node.mark === 'band' || node.mark === 'calendar'
    ? '<rect class="by-sheet-band" x="-8" y="7" width="16" height="3.4" rx="1"/>'
    : '';
  const calendar = node.mark === 'calendar'
    ? '<path class="by-sheet-fold-line" d="M-7 2h14"/><path class="by-sheet-tick" d="M-3 -1v-2M3 -1v-2"/>'
    : '';
  const portrait = node.mark === 'portrait'
    ? '<circle class="by-sheet-portrait" cx="0" cy="0" r="3.4"/><path class="by-sheet-rules" d="M-7 7h14M-7 11h9"/>'
    : '';
  const link = node.mark === 'link'
    ? '<circle class="by-sheet-link" cx="-2" cy="4" r="3.2"/><circle class="by-sheet-link" cx="4" cy="10" r="3.2"/>'
    : '';
  const rules = portrait || link
    ? ''
    : '<path class="by-sheet-rules" d="M-8 -7h16M-8 -2.5h16M-8 2h10"/>';
  return `<path class="by-sheet-back" d="M-11 -16h22a1.4 1.4 0 0 1 1.4 1.4v30a1.4 1.4 0 0 1-1.4 1.4h-22a1.4 1.4 0 0 1-1.4-1.4v-30a1.4 1.4 0 0 1 1.4-1.4Z"/><rect class="by-sheet" x="-13" y="-18" width="26" height="36" rx="1.4"/><path class="by-sheet-fold" d="M7 -18v6h6"/>${rules}${band}${calendar}${portrait}${link}${seal}`;
}

const copy = {
  en: {
    ariaLabel: 'Student records and published scholarship requirements being read together by BursYar',
    caption: 'Your records, read against published requirements',
    documents: 'Student records',
    sources: 'Published sources',
    pause: 'Pause evidence flow',
    play: 'Play evidence flow',
    flow: 'Evidence',
    labels: {
      transcript: 'Transcript',
      degree: 'Degree certificate',
      language: 'Language certificate',
      identity: 'Identity document',
      cv: 'Curriculum vitae',
      translation: 'Certified translation',
      requirements: 'Programme requirements',
      eligibility: 'Eligibility rules',
      deadline: 'Application deadline',
      funding: 'Funding terms',
      policy: 'Institutional policy',
      source: 'Official source',
    },
  },
  fa: {
    ariaLabel: 'مدارک دانشجو و شرایط اعلام‌شدهٔ بورسیه که بورس‌یار آن‌ها را کنار هم می‌خواند',
    caption: 'مدارک شما در کنار شرایط اعلام‌شده خوانده می‌شود',
    documents: 'مدارک شما',
    sources: 'منابع منتشرشده',
    pause: 'توقف مسیر شواهد',
    play: 'پخش مسیر شواهد',
    flow: 'شواهد',
    labels: {
      transcript: 'ریزنمرات',
      degree: 'مدرک تحصیلی',
      language: 'گواهی زبان',
      identity: 'سند هویت',
      cv: 'رزومه',
      translation: 'ترجمهٔ رسمی',
      requirements: 'شرایط برنامه',
      eligibility: 'قواعد واجدشرایطی',
      deadline: 'مهلت درخواست',
      funding: 'شرایط مالی',
      policy: 'سیاست نهاد',
      source: 'منبع رسمی',
    },
  },
  ps: {
    ariaLabel: 'د زده‌کوونکي اسناد او خپرې شوې بورس شرطونه چې بورس‌یار یوځای لولي',
    caption: 'ستاسو اسناد د خپرې شوو شرطونو تر څنګ لوستل کیږي',
    documents: 'ستاسو اسناد',
    sources: 'خپرې شوې سرچینې',
    pause: 'د شواهدو بهیر ودروئ',
    play: 'د شواهدو بهیر پیل کړئ',
    flow: 'شواهد',
    labels: {
      transcript: 'د نمرو لړلیک',
      degree: 'تحصیلي سند',
      language: 'د ژبې سند',
      identity: 'د هویت سند',
      cv: 'ژوندلیک',
      translation: 'رسمي ژباړه',
      requirements: 'د پروګرام شرطونه',
      eligibility: 'د وړتوب قواعد',
      deadline: 'د غوښتنلیک موده',
      funding: 'د لګښت شرطونه',
      policy: 'د ادارې تګلاره',
      source: 'رسمي سرچینه',
    },
  },
};

export function referenceHero(language) {
  const t = copy[language] ?? copy.en;
  const dir = language === 'en' ? 'ltr' : 'rtl';
  let leftIndex = 0;
  let rightIndex = 0;
  const nodesMarkup = NODES.map((node) => {
    const sideIdx = node.side === 'left' ? leftIndex++ : rightIndex++;
    const [ix, iy] = quadPoint(...DESKTOP_QUADS[node.side], DESKTOP_OFFSETS[sideIdx]);
    const label = t.labels[node.key] ?? node.key;
    return `<g class="by-tile${node.mobile ? '' : ' by-tile-desktop'}${node.anchor ? ' is-anchor' : ''}" data-side="${node.side}" data-side-idx="${sideIdx}" data-offset="${DESKTOP_OFFSETS[sideIdx]}" data-mobile="${node.mobile ? '1' : '0'}" transform="translate(${ix.toFixed(1)},${iy.toFixed(1)})">
      <title>${label}</title>
      <g class="by-tile-frame">${sheetArt(node)}</g>
    </g>`;
  }).join('');

  return `<div id="by-hero-cables" class="by-arc-band">
    <div id="by-stage" class="by-arc-stage">
      <div class="by-arc-art">
      <svg id="heroArc" viewBox="${DESKTOP.viewBox}" role="img" aria-label="${t.ariaLabel}">
        <title>${t.ariaLabel}</title>
        <defs>
          <radialGradient id="byHubGlow">
            <stop offset="0%" stop-color="#1E3A5F" stop-opacity="0.09"/>
            <stop offset="100%" stop-color="#1E3A5F" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <path class="by-arc-track" d="${DESKTOP.track}" fill="none" stroke="#D8D0C8" stroke-width="1.1" opacity="0.9"/>
        <path class="by-arc-wing-left" d="${DESKTOP.leftWing}" fill="none" stroke="none"/>
        <path class="by-arc-wing-right" d="${DESKTOP.rightWing}" fill="none" stroke="none"/>
        <circle class="by-hub-glow" cx="${DESKTOP.cx}" cy="${DESKTOP.cy}" r="${DESKTOP.glowR}" fill="url(#byHubGlow)"/>
        <circle class="by-hub-outer" cx="${DESKTOP.cx}" cy="${DESKTOP.cy}" r="${DESKTOP.hubR}" fill="#FEFDFB" stroke="#1A1A1A" stroke-width="1.3"/>
        <circle class="by-hub-inner" cx="${DESKTOP.cx}" cy="${DESKTOP.cy}" r="${DESKTOP.innerR}" fill="none" stroke="#D8D0C8" stroke-width="1"/>
        <g class="by-hub-ticks" aria-hidden="true">
          <path d="M${DESKTOP.cx} ${DESKTOP.cy - DESKTOP.hubR} v-5"/>
          <path d="M${DESKTOP.cx} ${DESKTOP.cy + DESKTOP.hubR} v5"/>
          <path d="M${DESKTOP.cx - DESKTOP.hubR} ${DESKTOP.cy} h-6"/>
          <path d="M${DESKTOP.cx + DESKTOP.hubR} ${DESKTOP.cy} h6"/>
        </g>
        <text class="by-hub-en" x="${DESKTOP.cx}" y="${DESKTOP.enY}" text-anchor="middle" font-size="${DESKTOP.enSize}" font-weight="700" fill="#1A1A1A">BursYar</text>
        ${nodesMarkup}
        <circle class="by-flow-dot by-flow-dot-left" cx="28" cy="346" r="3.4" fill="#1E3A5F"/>
        <circle class="by-flow-dot by-flow-dot-right" cx="1092" cy="346" r="3.4" fill="#1E3A5F"/>
      </svg>
      <span class="by-hub-fa" lang="fa" dir="rtl" aria-hidden="true">بورس‌یار</span>
      </div>
      <div class="by-arc-meta" dir="${dir}">
        <span class="by-arc-side by-arc-side-start">${t.documents}</span>
        <p class="by-diagram-caption">${t.caption}</p>
        <span class="by-arc-side by-arc-side-end">${t.sources}</span>
        <button class="by-motion" type="button" hidden>
          <svg class="by-motion-icon" aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="currentColor">
            <path class="by-pause-icon" d="M5 4h3v12H5zm7 0h3v12h-3z"/>
            <path class="by-play-icon" d="M6 4l10 6-10 6z"/>
          </svg>
          <span class="by-motion-label">${t.pause}</span>
        </button>
      </div>
    </div>
  </div>`;
}

export function mountReferenceHero(root, language, paused, onPauseChange) {
  const section = root.querySelector('#by-hero-cables');
  if (!section) return () => {};
  const svg = section.querySelector('#heroArc');
  const track = section.querySelector('.by-arc-track');
  const leftPath = section.querySelector('.by-arc-wing-left');
  const rightPath = section.querySelector('.by-arc-wing-right');
  const glow = section.querySelector('.by-hub-glow');
  const outer = section.querySelector('.by-hub-outer');
  const inner = section.querySelector('.by-hub-inner');
  const ticks = section.querySelector('.by-hub-ticks');
  const enText = section.querySelector('.by-hub-en');
  const tileNodes = [...section.querySelectorAll('.by-tile')];
  const leftDot = section.querySelector('.by-flow-dot-left');
  const rightDot = section.querySelector('.by-flow-dot-right');
  const button = section.querySelector('.by-motion');
  const buttonLabel = button.querySelector('.by-motion-label');

  const mobileMq = matchMedia('screen and (max-width: 760px)');
  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  const t = copy[language] ?? copy.en;

  let isMobile = mobileMq.matches;
  let visible = false;
  let frame = 0;
  let elapsed = 0;
  let lastFrame;
  let leftLen = 0;
  let rightLen = 0;

  function applyGeometry() {
    isMobile = mobileMq.matches;
    const cfg = isMobile ? MOBILE : DESKTOP;
    svg.setAttribute('viewBox', cfg.viewBox);
    track.setAttribute('d', cfg.track);
    leftPath.setAttribute('d', cfg.leftWing);
    rightPath.setAttribute('d', cfg.rightWing);
    glow.setAttribute('cx', cfg.cx);
    glow.setAttribute('cy', cfg.cy);
    glow.setAttribute('r', cfg.glowR);
    outer.setAttribute('cx', cfg.cx);
    outer.setAttribute('cy', cfg.cy);
    outer.setAttribute('r', cfg.hubR);
    inner.setAttribute('cx', cfg.cx);
    inner.setAttribute('cy', cfg.cy);
    inner.setAttribute('r', cfg.innerR);
    enText.setAttribute('x', cfg.cx);
    enText.setAttribute('y', cfg.enY);
    enText.setAttribute('font-size', cfg.enSize);
    if (ticks) {
      ticks.innerHTML = [
        `M${cfg.cx} ${cfg.cy - cfg.hubR} v-5`,
        `M${cfg.cx} ${cfg.cy + cfg.hubR} v5`,
        `M${cfg.cx - cfg.hubR} ${cfg.cy} h-6`,
        `M${cfg.cx + cfg.hubR} ${cfg.cy} h6`,
      ].map((d) => `<path d="${d}"/>`).join('');
    }

    // The sheets read a little larger than their nominal radius so the ruled
    // paper and evidence marks stay visible at a 1440-wide canopy.
    const scale = (cfg.nodeR / DESKTOP.nodeR) * (isMobile ? 1.06 : 1.18);
    for (const node of tileNodes) {
      const frameEl = node.querySelector('.by-tile-frame');
      if (frameEl) frameEl.setAttribute('transform', `scale(${scale.toFixed(3)})`);
    }
    leftLen = typeof leftPath.getTotalLength === 'function' ? leftPath.getTotalLength() : 0;
    rightLen = typeof rightPath.getTotalLength === 'function' ? rightPath.getTotalLength() : 0;
    placeTiles();
  }

  function pointOn(side, progress) {
    const pathEl = side === 'left' ? leftPath : rightPath;
    const pathLen = side === 'left' ? leftLen : rightLen;
    if (pathLen > 0 && typeof pathEl.getPointAtLength === 'function') {
      const pt = pathEl.getPointAtLength(progress * pathLen);
      return [pt.x, pt.y];
    }
    const quads = isMobile ? MOBILE_QUADS : DESKTOP_QUADS;
    return quadPoint(...quads[side], progress);
  }

  function placeTiles() {
    const quads = isMobile ? MOBILE_QUADS : DESKTOP_QUADS;
    const offsets = isMobile ? MOBILE_OFFSETS : DESKTOP_OFFSETS;
    let mobileLeftIdx = 0;
    let mobileRightIdx = 0;

    for (const node of tileNodes) {
      const side = node.dataset.side;
      const showOnMobile = node.dataset.mobile === '1';
      if (isMobile && !showOnMobile) {
        node.style.display = 'none';
        continue;
      }
      node.style.display = '';
      const idx = isMobile
        ? (side === 'left' ? mobileLeftIdx++ : mobileRightIdx++)
        : Number(node.dataset.sideIdx);
      const offset = offsets[idx % offsets.length];
      node.dataset.offset = offset;
      const [x, y] = pointOn(side, offset);
      node.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
      node.removeAttribute('opacity');
    }
    if (quads) {
      const [lx, ly] = pointOn('left', 0.02);
      const [rx, ry] = pointOn('right', 0.02);
      leftDot?.setAttribute('cx', lx.toFixed(1));
      leftDot?.setAttribute('cy', ly.toFixed(1));
      rightDot?.setAttribute('cx', rx.toFixed(1));
      rightDot?.setAttribute('cy', ry.toFixed(1));
    }
  }

  function markReading(progress) {
    for (const node of tileNodes) {
      if (node.style.display === 'none') {
        node.classList.remove('is-reading');
        continue;
      }
      const offset = Number(node.dataset.offset);
      const near = Math.abs(offset - progress) < 0.055;
      node.classList.toggle('is-reading', near);
    }
  }

  function draw(animateProgress) {
    const leftProgress = animateProgress ? (elapsed / 14000) % 1 : 0.32;
    const rightProgress = animateProgress ? (0.5 + elapsed / 14000) % 1 : 0.32;
    const [lx, ly] = pointOn('left', leftProgress);
    const [rx, ry] = pointOn('right', rightProgress);
    leftDot?.setAttribute('cx', lx.toFixed(1));
    leftDot?.setAttribute('cy', ly.toFixed(1));
    rightDot?.setAttribute('cx', rx.toFixed(1));
    rightDot?.setAttribute('cy', ry.toFixed(1));
    if (animateProgress) {
      markReading(leftProgress);
    } else {
      for (const node of tileNodes) node.classList.remove('is-reading');
    }
  }

  function tick(now) {
    if (lastFrame === undefined || now - lastFrame >= 1000 / 30) {
      if (lastFrame !== undefined) elapsed += now - lastFrame;
      lastFrame = now;
      draw(true);
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    lastFrame = undefined;
    const motionAvailable = Boolean(observer) && !reducedMq.matches;
    const running = motionAvailable && visible && !paused && !document.hidden;
    button.hidden = !motionAvailable;
    buttonLabel.textContent = paused ? t.play : t.pause;
    button.classList.toggle('shows-play', paused);
    section.classList.toggle('is-paused', !running);
    draw(motionAvailable);
    if (!running) return;
    frame = requestAnimationFrame(tick);
  }

  function resize() {
    applyGeometry();
    sync();
  }

  function toggle() {
    paused = !paused;
    onPauseChange(paused);
    sync();
  }

  const observer = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        sync();
      })
    : null;

  observer?.observe(section);
  button.addEventListener('click', toggle);
  document.addEventListener('visibilitychange', sync);
  mobileMq.addEventListener('change', resize);
  reducedMq.addEventListener('change', sync);
  resize();

  return () => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    button.removeEventListener('click', toggle);
    document.removeEventListener('visibilitychange', sync);
    mobileMq.removeEventListener('change', resize);
    reducedMq.removeEventListener('change', sync);
  };
}
