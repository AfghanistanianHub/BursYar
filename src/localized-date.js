// One date vocabulary for account surfaces (`Documents & profile`, dashboard
// leads and activity). Persian already formats through ICU. Chromium's `ps-AF`
// data has no date patterns and silently falls back to English ("Nov 30,
// 2026"), so Pashto is built from the Persian-calendar parts plus the Afghan
// Pashto month names, instead of depending on an incomplete locale bundle.
const pashtoMonths = ['وری', 'غویی', 'غبرګولی', 'چنګاښ', 'زمری', 'وږی', 'تله', 'لړم', 'لیندۍ', 'مرغومی', 'سلواغه', 'کب'];
const pashtoDigits = '۰۱۲۳۴۵۶۷۸۹';
const toPashto = value => String(value).replace(/[0-9]/g, digit => pashtoDigits[Number(digit)]);
const solar = new Intl.DateTimeFormat('fa-AF-u-ca-persian-nu-latn', {year: 'numeric', month: 'numeric', day: 'numeric'});
const pad = value => String(value).padStart(2, '0');

export function formatLocalizedDate(value, language = 'en', {time = false} = {}) {
 const date = value instanceof Date ? value : new Date(value);
 if (!Number.isFinite(date.getTime())) return '';
 const locale = language === 'fa' ? 'fa-AF' : language === 'ps' ? 'ps-AF' : 'en';
 if (language !== 'ps') {
  return new Intl.DateTimeFormat(locale, time ? {dateStyle: 'medium', timeStyle: 'short'} : {dateStyle: 'medium'}).format(date);
 }
 const parts = Object.fromEntries(solar.formatToParts(date)
  .filter(part => part.type !== 'literal')
  .map(part => [part.type, part.value]));
 const month = pashtoMonths[Number(parts.month) - 1];
 if (!month || !parts.day || !parts.year) {
  // Never paint a half-translated date: fall back to the documented English
  // pattern rather than showing a monthless or yearless string.
  return new Intl.DateTimeFormat('en', time ? {dateStyle: 'medium', timeStyle: 'short'} : {dateStyle: 'medium'}).format(date);
 }
 const day = toPashto(Number(parts.day));
 const text = `${day} ${month} ${toPashto(parts.year)}`;
 return time ? `${text}، ${toPashto(pad(date.getHours()))}:${toPashto(pad(date.getMinutes()))}` : text;
}
