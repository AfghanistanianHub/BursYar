// Mission 42: OCR language selection is independent of the interface language.
// "auto" loads the pinned compact English/Dari/Pashto models together, then
// classifies the script and language from the recognised text. A specific
// language or "mixed" can always be chosen manually. Detection is deliberately
// conservative: doubtful text is flagged for review, never treated as verified.

export const OCR_LANGUAGES = Object.freeze(['eng', 'fas', 'pus']);
export const DEFAULT_OCR_LANGUAGE = 'auto';
const LANGUAGE_SET = new Set(OCR_LANGUAGES);
const ALL_LANGUAGES = OCR_LANGUAGES;
const PASHTO_MARK_CHARS = /[ټډړږښګڼېۍڅځڂ]/gu;
const normalizeWord = word => word.replace(/\u064A/gu, '\u06CC').replace(/\u0643/gu, '\u06A9');
const PASHTO_WORDS = new Set([
  'لېسانس', 'اوسط', 'نېټه', 'پوهنتون', 'شپږنه', 'زده', 'کوونکي', 'کوونکې', 'کچه',
  'یوازې', 'ازموینې', 'ورکوي', 'دې', 'چې', 'پښتو', 'ښوونکي', 'ښځینه', 'نارینه'
].map(normalizeWord));
const DARI_WORDS = new Set([
  'مدرک', 'معدل', 'دانشگاه', 'دانشجویی', 'کارنامه', 'آزمایشی', 'نمره', 'مقیاس',
  'میگوید', 'لیسانس', 'دیپلوم', 'است', 'این', 'برای', 'صنف'
].map(normalizeWord));

// Accepts the UI values (auto, eng, fas, pus, mixed) and Tesseract-style
// combinations such as "eng+fas" in any order. Returns null for anything else.
export function parseOcrLanguage(value = DEFAULT_OCR_LANGUAGE) {
  const raw = value === undefined || value === null ? DEFAULT_OCR_LANGUAGE : value;
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase();
  if (!clean || clean === DEFAULT_OCR_LANGUAGE) {
    return Object.freeze({
      mode: 'auto', requested: DEFAULT_OCR_LANGUAGE,
      tesseract: ALL_LANGUAGES.join('+'), languages: ALL_LANGUAGES
    });
  }
  if (clean === 'mixed') {
    return Object.freeze({
      mode: 'manual', requested: 'mixed',
      tesseract: ALL_LANGUAGES.join('+'), languages: ALL_LANGUAGES
    });
  }
  const parts = clean.split('+').map(part => part.trim());
  if (!parts.length || parts.some(part => !LANGUAGE_SET.has(part))) return null;
  const languages = OCR_LANGUAGES.filter(language => parts.includes(language));
  if (languages.length !== parts.length) return null;
  return Object.freeze({
    mode: 'manual', requested: clean,
    tesseract: languages.join('+'), languages: Object.freeze(languages)
  });
}

const normalizeForWords = text => String(text ?? '').normalize('NFC')
  .replace(/\u064A/gu, '\u06CC').replace(/\u0643/gu, '\u06A9')
  .replace(/[\u064B-\u065F\u0640\u200C\u200D]/gu, '');
// Contact addresses are not evidence of the page language or stray OCR words.
const withoutContactTokens = text => String(text ?? '')
  .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/gu, ' ')
  .replace(/(?:https?:\/\/|www\.)[^\s]+/giu, ' ');

// Classify the recognised text. `selection` describes what the reader was
// asked to recognise; confidence is Tesseract's 0-100 page confidence when
// available. `uncertain` means the student must check or override the choice.
export function detectOcrLanguage(text, {selection = DEFAULT_OCR_LANGUAGE, confidence = null} = {}) {
  const parsed = typeof selection === 'string' ? parseOcrLanguage(selection) : selection;
  const selected = parsed ?? parseOcrLanguage(DEFAULT_OCR_LANGUAGE);
  const raw = String(text ?? '').normalize('NFC');
  const languageText = withoutContactTokens(raw);
  let latin = 0, arabic = 0;
  for (const char of languageText) {
    if (/[A-Za-z]/.test(char)) latin += 1;
    else if (/\p{Script=Arabic}/u.test(char)) arabic += 1;
  }
  const letters = latin + arabic;
  const words = normalizeForWords(raw).split(/[^\p{L}]+/u).filter(Boolean);
  let pashtoWordHits = 0, dariWordHits = 0;
  for (const word of words) {
    if (PASHTO_WORDS.has(word)) pashtoWordHits += 1;
    if (DARI_WORDS.has(word)) dariWordHits += 1;
  }
  const pashtoChars = (raw.match(PASHTO_MARK_CHARS) ?? []).length;
  const pashtoScore = pashtoChars * 2 + pashtoWordHits * 3;
  const dariScore = dariWordHits * 3;
  const scripts = {latin, arabic};
  const result = (languages, uncertain, reason, extra = {}) => {
    const ordered = OCR_LANGUAGES.filter(language => languages.includes(language));
    return {
      mode: selected.mode,
      requested: selected.requested,
      languages: ordered,
      detected: ordered.length ? ordered.join('+') : 'unknown',
      uncertain,
      reason,
      scripts,
      confidence: typeof confidence === 'number' && Number.isFinite(confidence) ? confidence : null,
      ...extra
    };
  };
  if (!letters) return result([], true, 'no_text');
  const arabicPresent = arabic >= 3 && arabic >= letters * 0.05;
  // Short lowercase Latin words inside an Arabic-script line are often stray
  // OCR contamination (for example "pole" or "aly"). Keep the recognised
  // text unchanged, but flag the page for review instead of calling it clear
  // or reporting a minority English language it may not contain.
  const strayLatin = [];
  if (arabicPresent && latin > 0 && latin < letters * 0.25) {
    for (const rawLine of raw.split(/\r?\n/u)) {
      // E-mail addresses and URLs are legitimate contact details, not stray
      // English OCR words. Ignore them when looking for stray tokens.
      const line = withoutContactTokens(rawLine);
      if (!/\p{Script=Arabic}/u.test(line) || !/[A-Za-z]/.test(line)) continue;
      for (const token of line.match(/[A-Za-z]+/g) ?? []) {
        if (/^[a-z]{2,4}$/.test(token) && !strayLatin.includes(token)) strayLatin.push(token);
        if (strayLatin.length >= 10) break;
      }
      if (strayLatin.length >= 10) break;
    }
  }
  const suppressMinorityLatin = strayLatin.length > 0 && latin < letters * 0.2;
  const latinPresent = !suppressMinorityLatin && latin >= 3 && latin >= letters * 0.05;

  let arabicLanguages = [];
  let arabicAmbiguous = false;
  let manualMixedArabic = false;
  if (arabicPresent) {
    const strongPashto = pashtoScore >= 2;
    const strongDari = dariScore >= 2;
    if (strongPashto && strongDari) {
      // Both language markers appear: treat the Arabic text as bilingual only
      // when the weaker evidence is meaningful, otherwise keep the stronger.
      arabicLanguages = Math.min(pashtoScore, dariScore) >= Math.max(pashtoScore, dariScore) * 0.5
        ? ['fas', 'pus']
        : [pashtoScore > dariScore ? 'pus' : 'fas'];
    } else if (strongPashto) arabicLanguages = ['pus'];
    else if (strongDari) arabicLanguages = ['fas'];
    else arabicAmbiguous = true;
    // A manual choice is the override: trust a single Arabic language for
    // unmarked text, but still flag a clear contradiction below.
    if (arabicAmbiguous && selected.mode === 'manual') {
      arabicLanguages = selected.languages.filter(language => language !== 'eng');
    }
    // Choosing "mixed" (or an explicit fas+pus combination) does not resolve
    // which Arabic language the text is; keep that doubt visible in review.
    if (arabicAmbiguous && selected.mode === 'manual'
      && selected.languages.includes('fas') && selected.languages.includes('pus')) {
      manualMixedArabic = true;
    }
  }

  const languages = [];
  if (latinPresent) languages.push('eng');
  for (const language of arabicLanguages) if (!languages.includes(language)) languages.push(language);

  let mismatch = false;
  if (selected.mode === 'manual') {
    if (latinPresent && !selected.languages.includes('eng') && latin >= Math.max(3, letters * 0.2)) mismatch = true;
    if (arabicPresent && !selected.languages.some(language => language === 'fas' || language === 'pus')
      && arabic >= Math.max(3, letters * 0.2)) mismatch = true;
    if (!arabicAmbiguous) {
      for (const language of arabicLanguages) if (!selected.languages.includes(language)) mismatch = true;
    }
  }
  const lowConfidence = typeof confidence === 'number' && Number.isFinite(confidence) && confidence < 70;
  const ambiguous = arabicPresent && arabicAmbiguous && (selected.mode === 'auto' || manualMixedArabic);
  const shortText = selected.mode === 'auto' && letters < 8;
  const strayLatinUncertain = strayLatin.length > 0 && (selected.mode === 'auto' ||
    ((selected.languages.includes('fas') || selected.languages.includes('pus')) && !selected.languages.includes('eng')));
  if (mismatch) return result(languages, true, 'script_mismatch');
  if (ambiguous) return result(languages, true, 'ambiguous_language');
  if (strayLatinUncertain) return result(languages, true, 'stray_latin_in_arabic_text', {strayLatin});
  if (lowConfidence) return result(languages, true, 'low_confidence');
  if (shortText) return result(languages, true, 'short_text');
  return result(languages, false, 'clear');
}

// Suggested manual language after detection, or '' when the choice is unclear.
// Ambiguous Arabic text or empty text stays unselected instead of guessing.
export function suggestedOcrLanguage(detection) {
  const languages = Array.isArray(detection?.languages) ? detection.languages : [];
  if (!languages.length) return '';
  if (languages.length > 1) return 'mixed';
  if (detection.reason === 'ambiguous_language') return '';
  return languages[0];
}
