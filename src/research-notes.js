// Funding limits a title is too short to carry. Each sentence restates what the
// programme's official page prints; docs/RESEARCH-RECHECK-*.md holds the record.
// A note never changes a row's check date, funding label or review status.
// fa/ps copy is UNREVIEWED pending fluent human review.
export const researchNotes = Object.freeze({
 en: Object.freeze({
  'uts-twente-2027': 'The published amount covers one year. Two-year programmes have separate conditions for a second year.',
  'radboud-2027': 'The €2,771 fee is provisional: the university says the amount is still to be confirmed.'
 }),
 fa: Object.freeze({
  'uts-twente-2027': 'مبلغ اعلام‌شده برای یک سال است. در برنامه‌های دوساله، سال دوم شرایط جداگانه دارد.',
  'radboud-2027': 'شهریهٔ ۲٬۷۷۱ یورو موقت است: دانشگاه می‌گوید این مبلغ هنوز باید تأیید شود.'
 }),
 ps: Object.freeze({
  'uts-twente-2027': 'اعلان شوې اندازه د یوه کال لپاره ده. په دوه کلنو پروګرامونو کې دویم کال جلا شرطونه لري.',
  'radboud-2027': 'د ۲٬۷۷۱ یورو فیس موقتي دی: پوهنتون وايي دا اندازه لا باید تایید شي.'
 })
});
export const researchNote = (id, language = 'en') => (researchNotes[language] ?? researchNotes.en)[id] ?? '';
