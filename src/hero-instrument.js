import {homeCopy} from './home-copy.js';

// The hero instrument is a working miniature of the product: a document is read,
// evidence appears, requirements are compared, and one next step follows. It uses
// sample data only and says so, and every status comes from the interaction below
// rather than from a pre-written outcome.
//
// Visually it is a single composition, not a form: the transcript lies on a plane
// with two sheets behind it, the evidence ledger floats over its lower edge, and a
// hairline seam carries the extracted fields from one to the other.
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

const statusCopy = {
 en: {unknown: 'Unknown', met: 'Met', notMet: 'Not met'},
 fa: {unknown: 'نامشخص', met: 'برآورده شد', notMet: 'برآورده نشد'},
 ps: {unknown: 'نامعلوم', met: 'پوره شو', notMet: 'پوره نه شو'}
};

export function heroInstrument(language = 'en') {
 const t = (homeCopy[language] ?? homeCopy.en).instrument;
 const s = statusCopy[language] ?? statusCopy.en;
 return `<div class="bx-instrument" id="bx-instrument">
  <p class="bx-instrument-kicker"><span class="bx-index" aria-hidden="true">01</span><strong>${esc(t.head)}</strong><span class="bx-sample">${esc(t.sample)}</span></p>
  <div class="bx-instrument-stage">
   <div class="bx-doc-plane">
    <span class="bx-plane-sheet bx-plane-sheet-back" aria-hidden="true"></span>
    <span class="bx-plane-sheet bx-plane-sheet-mid" aria-hidden="true"></span>
    <figure class="bx-paper">
     <span class="bx-scan" aria-hidden="true"></span>
     <svg viewBox="0 0 300 210" role="img" aria-label="Sample academic transcript from Kabul University">
      <rect x="0" y="0" width="300" height="210" fill="#fff"/>
      <text x="22" y="24" font-family="Inter, sans-serif" font-size="7" letter-spacing="1.4" fill="#828b94">OFFICIAL TRANSCRIPT · SAMPLE</text>
      <text x="22" y="44" font-family="Fraunces Variable, Georgia, serif" font-size="15" fill="#15202b">Kabul University</text>
      <line x1="22" y1="53" x2="278" y2="53" stroke="#e4dfd4"/>
      <text x="22" y="70" font-family="Inter, sans-serif" font-size="8" fill="#59646f">Student</text>
      <text x="278" y="70" text-anchor="end" font-family="Inter, sans-serif" font-size="8" fill="#15202b">Faculty of Science</text>
      <g font-family="Inter, sans-serif" font-size="8" fill="#2b3947">
       <text x="22" y="90">Advanced Mathematics</text><text x="278" y="90" text-anchor="end" fill="#15202b">A</text>
       <text x="22" y="104">English Literature</text><text x="278" y="104" text-anchor="end" fill="#15202b">B+</text>
       <text x="22" y="118">Physics</text><text x="278" y="118" text-anchor="end" fill="#15202b">A−</text>
       <text x="22" y="132">Computer Science</text><text x="278" y="132" text-anchor="end" fill="#15202b">A−</text>
      </g>
      <rect x="16" y="142" width="268" height="22" fill="#f2e7d6"/>
      <text x="22" y="156" font-family="Inter, sans-serif" font-size="8" fill="#15202b">Degree awarded</text>
      <text x="278" y="156" text-anchor="end" font-family="Inter, sans-serif" font-size="8" font-weight="600" fill="#15202b">B.Sc.</text>
      <text x="22" y="178" font-family="Inter, sans-serif" font-size="8" fill="#59646f">Cumulative GPA</text>
      <text x="278" y="178" text-anchor="end" font-family="Inter, sans-serif" font-size="8" fill="#15202b">3.72 / 4.00</text>
      <line x1="22" y1="188" x2="278" y2="188" stroke="#e4dfd4"/>
      <text x="22" y="200" font-family="Inter, sans-serif" font-size="6.5" letter-spacing=".6" fill="#828b94">REGISTRAR · 14 JUNE 2026</text>
      <circle cx="262" cy="196" r="9" fill="none" stroke="#cfc7b8"/>
     </svg>
    </figure>
    <p class="bx-paper-caption"><span>${esc(t.docCaption)}</span><span>1 / 2</span></p>
    <div class="bx-instrument-controls">
     <button type="button" class="bx-read" data-bx-read aria-controls="bx-degree">${esc(t.read)} <span aria-hidden="true">→</span></button>
     <button type="button" class="bx-motion" data-bx-motion hidden aria-pressed="false"><span data-bx-motion-label>${esc(t.pause)}</span></button>
    </div>
   </div>
   <span class="bx-instrument-seam" aria-hidden="true"><i></i></span>
   <div class="bx-ledger">
    <div class="bx-ledger-head"><strong>${esc(t.ledgerTitle)}</strong><span>${esc(t.ledgerNote)}</span></div>
    <div class="bx-row">
     <div class="bx-row-top">
      <strong>${esc(t.degreeLabel)}</strong>
      <span class="bx-status" id="bx-degree-status" data-status="unknown" aria-live="polite">${esc(s.unknown)}</span>
     </div>
     <label class="sr-only" for="bx-degree">${esc(t.degreeLabel)}</label>
     <select id="bx-degree" aria-describedby="bx-degree-hint" disabled>
      <option value="" disabled selected>${esc(t.empty)}</option>
      <option value="associate">${esc(t.associate)}</option>
      <option value="bachelor">${esc(t.bachelor)}</option>
      <option value="master">${esc(t.master)}</option>
     </select>
     <small id="bx-degree-hint">${esc(t.waiting)}</small>
    </div>
    <div class="bx-row bx-read-reveal">
     <div class="bx-row-top"><strong>${esc(t.langLabel)}</strong><span class="bx-status" data-status="unknown">${esc(s.unknown)}</span></div>
     <small>${esc(t.langNote)}</small>
    </div>
    <div class="bx-row bx-read-reveal">
     <div class="bx-row-top"><strong>${esc(t.transcriptLabel)}</strong><span class="bx-status" data-status="met">${esc(s.met)}</span></div>
     <small>${esc(t.transcriptNote)}</small>
    </div>
    <div class="bx-read-reveal">
     <p class="bx-eyebrow" style="margin-bottom:6px">${esc(t.extracted)}</p>
     <ul class="bx-evidence-list">
      ${t.evidence.map(([label, value, origin]) => `<li><span aria-hidden="true">+</span><span><b>${esc(label)}</b> · ${esc(value)}</span><i>${esc(origin)}</i></li>`).join('')}
     </ul>
    </div>
    <div class="bx-next">
     <span class="bx-index" aria-hidden="true">02</span>
     <div><small>${esc(t.nextLabel)}</small><p id="bx-next">${esc(t.nextChoose)}</p></div>
    </div>
   </div>
  </div>
  <p class="bx-instrument-caption">${esc(t.stage)}</p>
 </div>`;
}

// Mounting is deliberately local: no global state, no cross-panel event bus, and
// every listener is disposed when the shell is re-rendered (language switch).
let sampleMotionPaused = false;

export function mountHeroInstrument(root, language = 'en') {
 const instrument = root.querySelector('#bx-instrument');
 if (!instrument) return () => {};
 const t = (homeCopy[language] ?? homeCopy.en).instrument;
 const s = statusCopy[language] ?? statusCopy.en;
 const read = instrument.querySelector('[data-bx-read]');
 const motion = instrument.querySelector('[data-bx-motion]');
 const motionLabel = motion?.querySelector('[data-bx-motion-label]');
 const degree = instrument.querySelector('#bx-degree');
 const hint = instrument.querySelector('#bx-degree-hint');
 const degreeStatus = instrument.querySelector('#bx-degree-status');
 const next = instrument.querySelector('#bx-next');
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 let paused = sampleMotionPaused;

 function syncMotion() {
  if (!motion) return;
  const available = !reduced.matches;
  motion.hidden = !available;
  if (!available) {
   instrument.classList.remove('is-paused');
   return;
  }
  motion.setAttribute('aria-pressed', String(paused));
  instrument.classList.toggle('is-paused', paused);
  if (motionLabel) motionLabel.textContent = paused ? t.play : t.pause;
 }

 function syncDegree() {
  if (!degree.value) {
   degreeStatus.dataset.status = 'unknown';
   degreeStatus.textContent = s.unknown;
   next.textContent = t.nextChoose;
   return;
  }
  const meets = degree.value === 'bachelor' || degree.value === 'master';
  degreeStatus.dataset.status = meets ? 'met' : 'not_met';
  degreeStatus.textContent = meets ? s.met : s.notMet;
  next.textContent = meets ? t.nextMet : t.nextMinimum;
 }

 function onRead() {
  if (degree.disabled) {
   degree.disabled = false;
   degree.value = 'bachelor';
   hint.textContent = t.ready;
   instrument.classList.add('is-read');
   syncDegree();
  }
  degree.focus({preventScroll: true});
  const box = degree.getBoundingClientRect();
  if (box.bottom > innerHeight || box.top < 0) degree.scrollIntoView({block: 'center', behavior: 'instant'});
 }

 function onDegree() {
  hint.textContent = t.edited;
  syncDegree();
 }

 function onMotion() {
  paused = !paused;
  sampleMotionPaused = paused;
  syncMotion();
 }

 read.addEventListener('click', onRead);
 degree.addEventListener('change', onDegree);
 motion?.addEventListener('click', onMotion);
 reduced.addEventListener('change', syncMotion);
 syncMotion();
 syncDegree();

 return () => {
  read.removeEventListener('click', onRead);
  degree.removeEventListener('change', onDegree);
  motion?.removeEventListener('click', onMotion);
  reduced.removeEventListener('change', syncMotion);
 };
}
