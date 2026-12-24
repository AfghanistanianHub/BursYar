// Bounded academic-claim parser (Mission 38).
// Recognises only explicit academic labels in already-extracted text. It never
// infers a missing field, never changes the value semantics of the profile
// schema, and keeps the exact original line as evidence. Forms that need
// whitespace/decimal normalisation are marked uncertain for human review.

const DEGREE_EXACT = /^Degree: (secondary|bachelor|master|doctorate)$/;
const DEGREE_TOLERANT = /^Degree\s*:\s*(.+)$/;
const GPA_EXACT = /^GPA: (\d(?:\.\d{1,2})?)\/(4(?:\.0)?|5(?:\.0)?)$/;
const GPA_TOLERANT = /^(?:(?:Cumulative|Overall|Total)\s+)?(?:GPA|CGPA|Grade Point Average)\s*:\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*\/\s*(\d(?:[.,]0{1,2})?)\s*(\([^()]{1,40}\))?$/;
const LOCALIZED_GPA = /^(?:معدل|اوسط نمرات|د نمرو اوسط)\s*[:：]\s*(\d(?:\.\d{1,2})?)\s*\/\s*(4(?:\.0)?|5(?:\.0)?)$/u;
const LOCALIZED_DEGREE = /^(?:مدرک تحصیلی|مقطع تحصیلی|درجه تحصیلی|تحصیلی کچه|تحصیلی درجه)\s*[:：]\s*(لیسانس|لېسانس|کارشناسی|ماستری|ماسټری|ماسټري|کارشناسی ارشد|دکترا|دوکتورا|دیپلم|دیپلوم|بکلوریا)$/u;
const IELTS_EXACT = /^IELTS Academic: overall=(\d(?:\.\d)?); listening=(\d(?:\.\d)?); reading=(\d(?:\.\d)?); writing=(\d(?:\.\d)?); speaking=(\d(?:\.\d)?)$/;
const TOEFL_EXACT = /^TOEFL iBT: overall=(\d{1,3}); listening=(\d{1,2}); reading=(\d{1,2}); writing=(\d{1,2}); speaking=(\d{1,2})$/;
const LANGUAGE_PREFIX = /^(IELTS Academic|TOEFL iBT)\s*:\s*(.+)$/;
const LANGUAGE_KEYS = ['overall', 'listening', 'reading', 'writing', 'speaking'];
const LANGUAGE_SEGMENT = /^(overall|listening|reading|writing|speaking)\s*(?:[:=]\s*|\s+)(\d+(?:\.\d)?)$/i;

const LOCAL_DEGREES = {
  'لیسانس': 'bachelor', 'لېسانس': 'bachelor', 'کارشناسی': 'bachelor',
  'ماستری': 'master', 'ماسټری': 'master', 'ماسټري': 'master', 'کارشناسی ارشد': 'master',
  'دکترا': 'doctorate', 'دوکتورا': 'doctorate',
  'دیپلم': 'secondary', 'دیپلوم': 'secondary', 'بکلوریا': 'secondary'
};

function normalizeCollapsed(line) {
  return line.trim().replace(/\t+/gu, ' ').replace(/ {2,}/gu, ' ');
}

// Qualifiers that describe a non-awarded, unfinished, expected or honorary
// degree must never become an awarded-degree claim from a tolerant match.
const DEGREE_DISQUALIFIED = /\b(?:incomplete|not\s+completed|unfinished|in\s+progress|ongoing|expected|pending|pursuing|pursued|candidate|candidacy|enrolled|studying|student|failed|withdrawn|dropped|not\s+awarded|anticipat\w*|honorary)\b/iu;
const BACHELOR_PROGRAM = /^(?:science|arts|engineering|commerce|education|technology|business(?:\s+administration)?|computer\s+science|law|nursing|medicine|pharmacy|economics|finance|management|information\s+technology|fine\s+arts|architecture|public\s+health|public\s+administration)$/u;
const MASTER_PROGRAM = BACHELOR_PROGRAM;
const DOCTORATE_PROGRAM = /^(?:philosophy|medicine|education|science|engineering|laws?|business(?:\s+administration)?|public\s+health)$/u;

function normalizeDegreeValue(raw) {
  // Strip an explicit honours suffix, then reject any other parenthetical or
  // status qualifier (for example "(incomplete)" or "expected 2027"). Keep
  // the full-string match so truncated phrases such as "doctor of" fail.
  const value = raw.trim().replace(/\s+/gu, ' ').replace(/[.;]+$/u, '').trim()
    .replace(/\s*\(\s*(?:hons?|honours?|honors?)\s*\)\s*$/iu, '').trim();
  const lower = value.toLowerCase();
  if (['secondary', 'bachelor', 'master', 'doctorate'].includes(value)) return {value, uncertain: false};
  if (!lower || /[()]/u.test(lower) || DEGREE_DISQUALIFIED.test(lower)) return null;
  if (/^(?:secondary|secondary\s+school(?:\s+diploma)?|high\s+school(?:\s+diploma)?)$/u.test(lower)) {
    return {value: 'secondary', uncertain: true};
  }
  if (/^(?:bachelor(?:'s|s)?(?:\s+degree)?|b\.?\s?(?:sc|a|eng|com|ed|tech)|ll\.?b)\.?$/u.test(lower)) {
    return {value: 'bachelor', uncertain: true};
  }
  const bachelorOf = /^bachelor\s+of\s+(.+)$/u.exec(lower);
  if (bachelorOf && BACHELOR_PROGRAM.test(bachelorOf[1])) return {value: 'bachelor', uncertain: true};
  if (/^(?:master(?:'s|s)?(?:\s+degree)?|m\.?\s?(?:sc|a|eng|ed|tech|ba|phil)|ll\.?m)\.?$/u.test(lower)) {
    return {value: 'master', uncertain: true};
  }
  const masterOf = /^master\s+of\s+(.+)$/u.exec(lower);
  if (masterOf && MASTER_PROGRAM.test(masterOf[1])) return {value: 'master', uncertain: true};
  if (/^(?:doctorate|doctoral(?:\s+degree)?|ph\.?\s?d|d\.?phil)\.?$/u.test(lower)) {
    return {value: 'doctorate', uncertain: true};
  }
  const doctorOf = /^doctor\s+of\s+(.+)$/u.exec(lower);
  if (doctorOf && DOCTORATE_PROGRAM.test(doctorOf[1])) return {value: 'doctorate', uncertain: true};
  return null;
}

function parseLanguageTest(line, exactLine) {
  const prefix = LANGUAGE_PREFIX.exec(line);
  if (!prefix) return null;
  const test = prefix[1];
  const body = prefix[2].trim();
  if (!body || body.length > 300) return null;
  // OCR often turns a ';' separator between key=value segments into ':' or
  // leaves trailing punctuation before the next key; strip trailing separators
  // from each split segment. The form is still marked uncertain unless exact.
  const segments = body.split(/\s*[;,|]\s*|\s+(?=(?:overall|listening|reading|writing|speaking)\s*(?:[:=]\s*|\s+)\d)/i)
    .map(segment => segment.trim().replace(/[;,:|]+$/u, '').trim()).filter(Boolean);
  if (segments.length !== 5) return null;
  const values = {};
  for (const segment of segments) {
    const match = LANGUAGE_SEGMENT.exec(segment);
    if (!match) return null;
    const key = match[1].toLowerCase();
    if (Object.prototype.hasOwnProperty.call(values, key)) return null;
    values[key] = Number(match[2]);
  }
  if (!LANGUAGE_KEYS.every(key => Object.prototype.hasOwnProperty.call(values, key))) return null;
  const exact = test === 'IELTS Academic' ? IELTS_EXACT.test(exactLine) : TOEFL_EXACT.test(exactLine);
  if (test === 'IELTS Academic') {
    if (!LANGUAGE_KEYS.every(key => values[key] >= 0 && values[key] <= 9 && Number.isInteger(values[key] * 2))) return null;
    return {
      field: 'languageTest',
      value: {test: 'IELTS Academic', overall: values.overall, bands: {listening: values.listening, reading: values.reading, writing: values.writing, speaking: values.speaking}},
      uncertain: !exact
    };
  }
  if (!LANGUAGE_KEYS.every(key => Number.isInteger(values[key]))) return null;
  if (!(values.overall >= 0 && values.overall <= 120 && ['listening', 'reading', 'writing', 'speaking'].every(key => values[key] >= 0 && values[key] <= 30))) return null;
  return {
    field: 'languageTest',
    value: {test: 'TOEFL iBT', overall: values.overall, sections: {listening: values.listening, reading: values.reading, writing: values.writing, speaking: values.speaking}},
    uncertain: !exact
  };
}

function parseGpa(line) {
  // Exact legacy English form first.
  const exact = GPA_EXACT.exec(line);
  if (exact) {
    const gpa = Number(exact[1]), scale = Number(exact[2]);
    return gpa <= scale ? {field: 'gpa', value: {gpa, scale}, uncertain: false} : null;
  }
  const tolerant = GPA_TOLERANT.exec(line);
  if (tolerant) {
    const gpaText = tolerant[1].replace(',', '.');
    const scaleText = tolerant[2].replace(',', '.');
    const gpa = Number(gpaText), scaleValue = Number(scaleText);
    if (!Number.isFinite(gpa) || !Number.isFinite(scaleValue) || !Number.isInteger(scaleValue) || ![4, 5].includes(scaleValue)) return null;
    if (!(gpa >= 0 && gpa <= scaleValue)) return null;
    // Reject more than two decimal places even if the regex stopped early.
    if (!/^\d{1,2}(?:\.\d{1,2})?$/u.test(gpaText)) return null;
    return {field: 'gpa', value: {gpa, scale: scaleValue}, uncertain: true};
  }
  return null;
}

function parseDegree(line, exactLine) {
  if (DEGREE_EXACT.test(exactLine)) {
    return {field: 'degree', value: DEGREE_EXACT.exec(exactLine)[1], uncertain: false};
  }
  const tolerant = DEGREE_TOLERANT.exec(line);
  if (tolerant) {
    const mapped = normalizeDegreeValue(tolerant[1]);
    if (mapped) return {field: 'degree', value: mapped.value, uncertain: mapped.uncertain};
  }
  return null;
}

// Parse one line into zero or more bounded claims. The returned objects do not
// carry start offsets yet; extractAcademicClaims adds them.
export function parseAcademicLine(rawLine) {
  if (typeof rawLine !== 'string') return [];
  const exactLine = rawLine.trim();
  if (!exactLine) return [];
  const line = normalizeCollapsed(rawLine);
  const excerpt = exactLine.length <= 500 ? exactLine : exactLine.slice(0, 500);
  const claims = [];
  const add = claim => {
    if (!claim) return;
    claims.push({field: claim.field, value: claim.value, sourceExcerpt: excerpt, ...(claim.uncertain ? {uncertain: true} : {})});
  };

  add(parseDegree(line, exactLine));

  // Conservative exact-label translations for Afghan academic records.
  // Never infer degree equivalency from layout or a model guess. OCR often
  // emits Arabic yeh/kaf or drops ZWNJ/diacritics; normalize only those
  // orthographic variants before matching the exact localized labels.
  const localizedLine = exactLine
    .replace(/[\u064A\u0649]/gu, '\u06CC').replace(/\u0643/gu, '\u06A9')
    .replace(/\s*[:\uFF1A\u061B]+\s*/gu, ': ')
    .replace(/[\u064B-\u065F\u0640\u200C\u200D]/gu, '');
  const localDegree = LOCALIZED_DEGREE.exec(localizedLine);
  if (localDegree) add({field: 'degree', value: LOCAL_DEGREES[localDegree[1]], uncertain: false});

  add(parseGpa(line));

  const normalizedDigits = localizedLine
    .replace(/\u066B/gu, '.').replace(/\u066C/gu, '')
    .replace(/[۰-۹]/gu, ch => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/gu, ch => String(ch.charCodeAt(0) - 0x0660));
  const localGpa = LOCALIZED_GPA.exec(normalizedDigits);
  if (localGpa) {
    const gpa = Number(localGpa[1]), scale = Number(localGpa[2]);
    if (gpa <= scale) add({field: 'gpa', value: {gpa, scale}, uncertain: false});
  }

  add(parseLanguageTest(line, exactLine));
  return claims;
}

// Extract claims from extracted text with exact character offsets in the text.
export function extractAcademicClaims(text) {
  if (typeof text !== 'string' || !text) return [];
  const claims = [];
  const linePattern = /([^\r\n]*)(?:\r?\n|$)/gu;
  let match;
  while ((match = linePattern.exec(text)) !== null) {
    if (match[0].length === 0) break;
    const lineClaims = parseAcademicLine(match[1]);
    for (const claim of lineClaims) claims.push({...claim, start: match.index});
    if (linePattern.lastIndex >= text.length) break;
  }
  return claims;
}
