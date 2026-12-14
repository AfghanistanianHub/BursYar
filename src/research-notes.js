// Funding limits a title is too short to carry. Each sentence restates what the
// programme's official page prints; docs/RESEARCH-RECHECK-*.md holds the record.
// A note never changes a row's check date, funding label or review status.
// fa/ps copy is UNREVIEWED pending fluent human review.
export const researchNotes = Object.freeze({
 en: Object.freeze({
  'chevening-2027': 'Applications for 2027/28 opened in August 2026 and closed in October 2026, 11:00 UTC; the exact day is on each country page.',
  'uts-twente-2027': 'The published amount covers one year. Two-year programmes have separate conditions for a second year.',
  'radboud-2027': 'The €2,771 fee is provisional: the university says the amount is still to be confirmed.',
  'gates-cambridge-2027': 'The deadline depends on the course: usually 8 December 2026 or 6 January 2027, 11:59pm UK time. US residents applied by 14 October 2026.',
  'kaust-2027': 'The Spring 2027 round (PhD only) closed on 27 September 2026. The Fall 2027 deadline, 3 January 2027, is marked tentative; no time zone is given.'
 }),
 fa: Object.freeze({
  'chevening-2027': 'درخواست‌ها برای دور ۲۰۲۷/۲۸ در اگست ۲۰۲۶ باز شد و در اکتوبر ۲۰۲۶، ساعت ۱۱:۰۰ به وقت UTC، بسته شد؛ روز دقیق در صفحهٔ هر کشور آمده است.',
  'uts-twente-2027': 'مبلغ اعلام‌شده برای یک سال است. در برنامه‌های دوساله، سال دوم شرایط جداگانه دارد.',
  'radboud-2027': 'شهریهٔ ۲٬۷۷۱ یورو موقت است: دانشگاه می‌گوید این مبلغ هنوز باید تأیید شود.',
  'gates-cambridge-2027': 'مهلت به رشته بستگی دارد: معمولاً ۸ دسامبر ۲۰۲۶ یا ۶ جنوری ۲۰۲۷، ساعت ۱۱:۵۹ شب به وقت بریتانیا. مهلت متقاضیان مقیم امریکا ۱۴ اکتوبر ۲۰۲۶ بود.',
  'kaust-2027': 'دور بهار ۲۰۲۷ (فقط دوکتورا) در ۲۷ سپتامبر ۲۰۲۶ بسته شد. مهلت خزان ۲۰۲۷، یعنی ۳ جنوری ۲۰۲۷، آزمایشی اعلام شده و منطقهٔ زمانی ندارد.'
 }),
 ps: Object.freeze({
  'chevening-2027': 'د ۲۰۲۷/۲۸ دور غوښتنلیکونه د ۲۰۲۶ کال په اګست کې پرانیستل شول او د ۲۰۲۶ کال په اکتوبر کې، د UTC په وخت ۱۱:۰۰، بند شول؛ دقیقه ورځ د هر هېواد په پاڼه کې ده.',
  'uts-twente-2027': 'اعلان شوې اندازه د یوه کال لپاره ده. په دوه کلنو پروګرامونو کې دویم کال جلا شرطونه لري.',
  'radboud-2027': 'د ۲٬۷۷۱ یورو فیس موقتي دی: پوهنتون وايي دا اندازه لا باید تایید شي.',
  'gates-cambridge-2027': 'پای نېټه په رشتې پورې اړه لري: معمولاً ۸ ډسمبر ۲۰۲۶ یا ۶ جنوري ۲۰۲۷، د برتانیا په وخت د شپې ۱۱:۵۹. په امریکا کې اوسېدونکو تر ۱۴ اکتوبر ۲۰۲۶ پورې غوښتنلیک ورکړ.',
  'kaust-2027': 'د ۲۰۲۷ پسرلي پړاو (یوازې دوکتورا) د ۲۰۲۶ کال د سپټمبر په ۲۷ بند شو. د ۲۰۲۷ منی پای نېټه، د ۲۰۲۷ د جنوري ۳، لنډمهاله ښودل شوې او وخت سیمه یې نه ده ورکړل شوې.'
 })
});
export const researchNote = (id, language = 'en') => (researchNotes[language] ?? researchNotes.en)[id] ?? '';
