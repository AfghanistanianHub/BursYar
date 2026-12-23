// One numeral convention per language for every count the UI prints.
//
// Chromium has no Pashto numbering default: `Intl.NumberFormat('ps')` answers
// in Latin digits while the Pashto copy and `formatLocalizedDate` write
// Eastern Arabic-Indic digits (۰۱۲۳…). A page count therefore rendered as
// "له 1 پاڼې څخه 1 پاڼه" beside a ۱۴۰۵ date (Mission 26 defect M26-D08).
// Persian already resolves to its own digits through `fa`; Pashto needs the
// numbering system named explicitly. Every count goes through this module so
// one surface can never disagree with another.
const PASHT0_LOCALE = 'ps-AF-u-nu-arabext';

export function localizedNumberFormat(language, options) {
 return new Intl.NumberFormat(language === 'ps' ? PASHT0_LOCALE : language, options);
}

export function localizedNumber(language, value, options) {
 return localizedNumberFormat(language, options).format(value);
}
