// Shared helpers for the Mission 38 synthetic benchmark and its regressions.
// Keeping the fixture text and metadata merge pure lets unit tests pin the
// bidi-safe identifiers (D-21) and fresh generatedAt behaviour without OCR.

export const mapDigits = value => String(value ?? '')
  .replace(/[\u06F0-\u06F9]/gu, ch => String(ch.codePointAt(0) - 0x06F0))
  .replace(/[\u0660-\u0669]/gu, ch => String(ch.codePointAt(0) - 0x0660));
export const normalizeText = value => mapDigits(String(value ?? '').normalize('NFC'))
  .replace(/[\u064B-\u065F\u0640\u200C\u200D\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu, '')
  .replace(/\u064A/gu, '\u06CC').replace(/\u0643/gu, '\u06A9')
  .replace(/\u066B/gu, '.').replace(/\u066C/gu, '')
  .replace(/[\u00A0\u2000-\u200A]/gu, ' ')
  .replace(/\s+/gu, ' ').trim();

// In a right-to-left canvas line, ASCII digits joined by a hyphen are split
// into two runs and drawn in reverse visual order (1405-0042 appears as
// 0042-1405). Right-to-left marks keep the identifier in its written order on
// the rendered page while normalization removes the marks before comparison.
export function rightToLeftIdentifier(value) {
  return `\u200F${value}\u200F`;
}

export function faCertificateLines() {
  return [
    'سند موقت تحصیلی - نمونه آزمایشی',
    'دانشگاه نمونه کابل',
    'به این سند می‌گوید که',
    'نام: مریم نمونه',
    `شماره دانشجویی: ${rightToLeftIdentifier('1405-0042')}`,
    'مدرک تحصیلی: لیسانس',
    'معدل: 3.60/4.0',
    'تاریخ فراغت: 1405/04/12',
    'این سند فقط برای آزمایش است'
  ];
}

export function psCertificateLines() {
  return [
    'د تحصیلي سند نمونه - یوازې د ازموینې لپاره',
    'نمونه پوهنتون کابل',
    'دې ته د لېسانس سند ورکوي',
    'نوم: زرغونه نمونه',
    `د زده کوونکي شپږنه: ${rightToLeftIdentifier('1405-0077')}`,
    'درجه تحصیلی: لېسانس',
    'د نمرو اوسط: 3.40/4.0',
    'د فراغت نېټه: 1405/05/20',
    'دا سند یوازې د ازموینې لپاره دی'
  ];
}

// Merge a new benchmark run into existing results without letting the old
// metadata overwrite the new timestamp or labels (D-21). Unknown historical
// fields such as `phases` are preserved.
export function mergeBenchmarkMeta(existing, {generatedAt = new Date().toISOString(), environment, labels, method} = {}) {
  const previous = existing && typeof existing === 'object' ? existing : {};
  return {
    ...previous,
    mission: 'Mission 38',
    baselineCommit: '4bfdd761c0202d7e303b0feface4032357cce73b',
    generatedAt,
    ...(environment === undefined ? {} : {environment}),
    ...(labels === undefined ? {} : {labels}),
    ...(method === undefined ? {} : {method})
  };
}
