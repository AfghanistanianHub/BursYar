// One date vocabulary for account surfaces (`Documents & profile`, dashboard
// leads and activity). Persian already formats through ICU. Chromium's `ps-AF`
// data has no date patterns and silently falls back to English ("Nov 30,
// 2026"), so Pashto is built from the Persian-calendar parts plus the Afghan
// Pashto month names, instead of depending on an incomplete locale bundle.
const pashtoMonths = ['وری', 'غویی', 'غبرګولی', 'چنګاښ', 'زمری', 'وږی', 'تله', 'لړم', 'لیندۍ', 'مرغومی', 'سلواغه', 'کب'];
const pashtoDigits = '۰۱۲۳۴۵۶۷۸۹';
const toPashto = value => String(value).replace(/[0-9]/g, digit => pashtoDigits[Number(digit)]);
const solarLocale = 'fa-AF-u-ca-persian-nu-latn';
const solarParts = {year: 'numeric', month: 'numeric', day: 'numeric'};
const solar = new Intl.DateTimeFormat(solarLocale, solarParts);
const solarDateOnly = new Intl.DateTimeFormat(solarLocale, {...solarParts, timeZone: 'UTC'});
const pad = value => String(value).padStart(2, '0');

export function formatLocalizedDate(value, language = 'en', {time = false} = {}) {
 const date = value instanceof Date ? value : new Date(value);
 if (!Number.isFinite(date.getTime())) return '';
 const dateOnly = !time && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
 const options = time ? {dateStyle: 'medium', timeStyle: 'short'} : {dateStyle: 'medium'};
 if (dateOnly) options.timeZone = 'UTC';
 const locale = language === 'fa' ? 'fa-AF' : language === 'ps' ? 'ps-AF' : 'en';
 if (language !== 'ps') {
  return new Intl.DateTimeFormat(locale, options).format(date);
 }
 const parts = Object.fromEntries((dateOnly ? solarDateOnly : solar).formatToParts(date)
  .filter(part => part.type !== 'literal')
  .map(part => [part.type, part.value]));
 const month = pashtoMonths[Number(parts.month) - 1];
 if (!month || !parts.day || !parts.year) {
  // Never paint a half-translated date: fall back to the documented English
  // pattern rather than showing a monthless or yearless string.
  return new Intl.DateTimeFormat('en', options).format(date);
 }
 const day = toPashto(Number(parts.day));
 const text = `${day} ${month} ${toPashto(parts.year)}`;
 return time ? `${text}، ${toPashto(pad(date.getHours()))}:${toPashto(pad(date.getMinutes()))}` : text;
}

// Country names follow the same rule: Chromium ships no Pashto region names
// and answers in English ("Afghanistan"). Rather than invent unreviewed
// Pashto names, fall back to the browser's Dari name, written in the same
// script, and only when the Pashto lookup came back in Latin letters.
export function localizedRegionName(code, language = 'en', DisplayNames = Intl.DisplayNames) {
 const lookup = locale => {
  try { return new DisplayNames([locale], {type: 'region'}).of(code) ?? code; } catch { return code; }
 };
 const name = lookup(language);
 return language === 'ps' && /[A-Za-z]/.test(name) ? lookup('fa') : name;
}
