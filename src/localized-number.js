// One numeral convention per language for every count the UI prints.
//
// Chromium has no Pashto numbering default: `Intl.NumberFormat('ps')` answers
// in Latin digits while the Pashto copy and `formatLocalizedDate` write
// Eastern Arabic-Indic digits (۰۱۲۳…). A page count therefore rendered as
// "له 1 پاڼې څخه 1 پاڼه" beside a ۱۴۰۵ date (Mission 26 defect M26-D08).
//
// Naming the numbering system (`ps-AF-u-nu-arabext`) is not enough: Node honours
// that extension, Chromium ignores it for ps-AF and still answers in Latin
// digits, which the workspace suite caught as "1 · ۲ مرغومی ۱۴۰۵" in the
// verification list. The digits are shaped here instead, from the Persian forms
// both engines produce, plus a mapping for any Latin digit that survives.
// Every count goes through this module so one surface cannot disagree with another.
const PASHT0_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const LATIN_DIGIT = /[0-9]/g;
const toPashtoDigits = text => String(text).replace(LATIN_DIGIT, digit => PASHT0_DIGITS[Number(digit)]);

export function localizedNumberFormat(language, options) {
 // Pashto counts use the same Arabic-Indic Extended digits as Persian, so the
 // Persian locale supplies the forms instead of a numbering-system extension.
 const formatter = new Intl.NumberFormat(language === 'ps' ? 'fa-AF' : language, options);
 if (language !== 'ps') return formatter;
 return {format: value => toPashtoDigits(formatter.format(value))};
}

export function localizedNumber(language, value, options) {
 return localizedNumberFormat(language, options).format(value);
}

// "2 of 6" in reading order for each language. A bare "2 / 6" inside
// right-to-left text renders as "6 / 2" to a reader, so counts use words.
const OF_WORD = {en: 'of', fa: 'از', ps: 'له'};
export function countOf(language, current, total) {
 const number = localizedNumberFormat(language, {useGrouping: false});
 return `${number.format(current)} ${OF_WORD[language] ?? OF_WORD.en} ${number.format(total)}`;
}
