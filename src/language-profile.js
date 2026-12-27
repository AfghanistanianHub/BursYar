// The language record the student can read, correct and trace back to evidence.
//
// The verdict, the reason and the guidance all come from the server's reviewed
// language policy (engine/language-profile.js). The browser never converts a
// band to a TOEFL score, never invents an institutional waiver and never decides
// eligibility. Every value is shown beside its original scale and its source.
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
import {getInferenceToken} from './auth.js';
import {documentRequest} from './document-request.js';
import {validProfileValue} from '../engine/profile-schema.js';
import {scanRecoveryCopy} from './scan-recovery-copy.js';

export const languageProfileCopy = {
 en: {
  title: 'Language evidence',
  intro: 'The English test you recorded, shown on its own scale, and how the reviewed policy reads it. The receiving institution still decides what it accepts.',
  reported: 'Reported by you · not verified by the issuer',
  empty: 'No language certificate is recorded yet. Add a reviewed document that contains a test result, or record one yourself below.',
  test: 'Test', takenOn: 'Test date', overall: 'Overall', sections: 'Section scores', scale: 'Original scale',
  scaleNote: 'Shown as issued. BursYar does not convert it to another test or a CEFR level.',
  status: {met: 'Meets the reviewed thresholds', not_met: 'Below the reviewed thresholds', unknown: 'Not decided'},
  reason: {
   language_test_thresholds_met: 'Every required score in the reviewed rule is met by this sitting.',
   language_test_thresholds_not_met: 'At least one score in the reviewed rule is below its threshold. This does not settle your application.',
   language_certificate_missing: 'No usable certificate is recorded.',
   language_certificate_invalid: 'The recorded certificate does not match the test own scale, or its date is in the future.',
   language_certificate_outside_cycle: 'The test date is before the earliest date this cycle accepts.',
   language_evidence_unresolved: 'The recorded certificate could not be used for this rule.',
   uncertain_evidence_requires_confirmation: 'The recorded language evidence is marked uncertain. Confirm it before this policy can decide.',
   language_policy_review_required: 'The reviewed policy is outside its review window. It must be checked against the source before it is used.'
  },
  reasonFallback: 'The reviewed policy did not settle this record.',
  evidence: 'Evidence and review', noEvidence: 'No linked evidence.',
  origin: {document_extracted: 'From your document', user_declared: 'Your declaration', issuer_verified: 'Issuer verified'},
  reviewStatus: {confirmed_by_user: 'Confirmed by you', corrected_by_user: 'Corrected by you', disputed: 'Disputed', pending: 'Pending review', conflicting: 'Conflicting', mapped_from_document: 'Mapped from a document line'},
  claimCount: ['1 linked claim', '{n} linked claims'],
  extracted: 'Result read from a document', waiver: 'Institutional waiver', expiry: 'Test expiry', courseStart: 'Course start',
  waiverNote: 'Only the institution can grant a waiver. A recorded waiver is your statement until the institution confirms it.',
  waiverDecision: 'Recorded waiver decision', offerRecord: 'Graduate offer', instructionRecord: 'Language of instruction',
  trustedEvidenceNote: 'Only an issuer-verified waiver, offer or instruction record can change this verdict.',
  noOffer: 'An offer condition is read only when the offer record is issuer-verified. Ask the institution whether a condition applies.',
  conflicts: 'Conflicting language evidence', conflictsNote: 'These records disagree. Nothing has been chosen for you.',
  guidance: 'What this evidence needs next', guidanceNote: 'From the reviewed policy. Each item names the evidence and when to reassess.',
  requiredEvidence: 'Evidence', reassessWhen: 'Reassess', alternatives: 'Other routes',
  source: 'Reviewed source', policyLabel: 'Language policy', policyNote: 'Policy reviewed {date}. It applies to the {cycle} only.',
  policyNoteShort: 'Reviewed source for {institution}. The receiving institution still decides what it accepts.',
  editor: 'Record or update your test result', editorNote: 'These are your own declarations. They do not verify the certificate.',
  kind: 'Test', date: 'Test date', overallField: 'Overall score', sectionField: 'Section score',
  consent: 'I confirm this matches my official result.', consentRequired: 'Confirm that this matches your official result before saving.',
  save: 'Save test result', saved: 'Test result saved as your declaration.', working: 'Working…',
  invalid: 'Check the score and date: use the test own scale and a real date.',
  error: 'Could not save or load the language record.', unavailable: 'The language record is unavailable. Sign in with an approved account.',
  signedOut: 'Sign in to see and correct your language evidence.', choose: 'Not recorded',
  guidanceAction: {
   language_certificate_missing: 'Add an official result, or ask admissions which other English route applies.',
   language_test_thresholds_not_met: 'At least one score is below the reviewed threshold. Ask admissions about other routes before paying for another test.',
   language_certificate_outside_cycle: 'This sitting is outside the published cycle. Check whether a newer result or another route applies.',
   language_certificate_invalid: 'The recorded result could not be used. Check the scores and date against the official report.',
   language_evidence_unresolved: 'Resolve the conflicting language evidence before this verdict is used.',
   language_policy_review_required: 'BursYar must recheck the published policy before using it.'
  },
  guidanceFallback: 'Ask the institution which English evidence or route applies to this programme.',
  guidanceEvidenceText: 'The evidence named by the reviewed policy, or a written institutional decision.',
  guidanceReassessText: 'A usable result or a written institutional decision is available.',
  alternativeLabels: {waiver_request: 'Institutional waiver request', vantage_one: 'UBC Vantage One', recognised_test: 'Recognised test certificate', english_instruction_exemption: 'English-language instruction exemption', presessional_course: 'Pre-sessional English course'},
  states: {available: 'Recorded', missing: 'Not recorded', unknown: 'Unknown'}
 },
 fa: {
  title: 'شواهد زبان',
  intro: 'آزمون انگلیسی که ثبت کرده‌اید، با مقیاس اصلی خودش، و خوانش سیاست بازبینی‌شده. پذیرش نهایی را همچنان دانشگاه پذیرنده تعیین می‌کند.',
  reported: 'اعلام شما · تأییدنشده توسط صادرکننده',
  empty: 'هنوز سند زبان ثبت نشده است. سندی بازبینی‌شده با نتیجهٔ آزمون بیفزایید یا نتیجه را خودتان در پایین ثبت کنید.',
  test: 'آزمون', takenOn: 'تاریخ آزمون', overall: 'نمرهٔ کلی', sections: 'نمرهٔ بخش‌ها', scale: 'مقیاس اصلی',
  scaleNote: 'همان‌گونه که صادر شده نشان داده می‌شود. بورس‌یار آن را به آزمون دیگر یا سطح CEFR تبدیل نمی‌کند.',
  status: {met: 'حد نصاب بازبینی‌شده را برمی‌آورد', not_met: 'کمتر از حد نصاب بازبینی‌شده', unknown: 'تعیین نشده'},
  reason: {
   language_test_thresholds_met: 'همهٔ نمره‌های لازم در قاعدهٔ بازبینی‌شده با همین نوبت آزمون برآورده می‌شود.',
   language_test_thresholds_not_met: 'دست‌کم یک نمره کمتر از حد نصاب است. این دربارهٔ درخواست شما تصمیم نمی‌گیرد.',
   language_certificate_missing: 'هیچ سند قابل استفاده‌ای ثبت نشده است.',
   language_certificate_invalid: 'سند ثبت‌شده با مقیاس خود آزمون نمی‌خواند یا تاریخش در آینده است.',
   language_certificate_outside_cycle: 'تاریخ آزمون پیش از نخستین تاریخ پذیرفته‌شده در این دوره است.',
   language_evidence_unresolved: 'سند ثبت‌شده برای این قاعده قابل استفاده نبود.',
   uncertain_evidence_requires_confirmation: 'شواهد زبانی ثبت‌شده نامطمئن علامت‌گذاری شده است. پیش از تصمیم این سیاست، آن را تأیید کنید.',
   language_policy_review_required: 'سیاست بازبینی‌شده بیرون از بازهٔ بازبینی است و پیش از استفاده باید با منبع بررسی شود.'
  },
  reasonFallback: 'سیاست بازبینی‌شده دربارهٔ این سند تصمیم نگرفت.',
  evidence: 'شواهد و بازبینی', noEvidence: 'هیچ شاهد مرتبطی ثبت نشده است.',
  origin: {document_extracted: 'از سند شما', user_declared: 'اعلام شما', issuer_verified: 'تأیید صادرکننده'},
  reviewStatus: {confirmed_by_user: 'تأییدشده توسط شما', corrected_by_user: 'اصلاح‌شده توسط شما', disputed: 'مورد اختلاف', pending: 'در انتظار بازبینی', conflicting: 'متعارض', mapped_from_document: 'از یک سطر سند نگاشت شد'},
  claimCount: ['یک شاهد مرتبط', '{n} شاهد مرتبط'],
  extracted: 'نتیجهٔ خوانده‌شده از سند', waiver: 'معافیت مؤسسه', expiry: 'پایان اعتبار آزمون', courseStart: 'آغاز دوره',
  waiverNote: 'معافیت را فقط مؤسسه می‌تواند بدهد. معافیت ثبت‌شده تا تأیید مؤسسه، اظهار خود شماست.',
  waiverDecision: 'تصمیم ثبت‌شدهٔ معافیت', offerRecord: 'پیشنهاد پذیرش تحصیلات تکمیلی', instructionRecord: 'زبان تحصیل',
  trustedEvidenceNote: 'تنها معافیت، پیشنهاد پذیرش یا سند زبان تحصیل که صادرکننده تأیید کرده می‌تواند این نتیجه را تغییر دهد.',
  noOffer: 'شرط انگلیسی پیشنهاد پذیرش تنها وقتی خوانده می‌شود که سند پیشنهاد از سوی صادرکننده تأیید شده باشد. از مؤسسه بپرسید آیا شرطی وجود دارد.',
  conflicts: 'شواهد زبانی متعارض', conflictsNote: 'این سوابق با هم نمی‌خوانند. هیچ‌چیز به‌جای شما انتخاب نشده است.',
  guidance: 'این شواهد اکنون به چه چیزی نیاز دارد', guidanceNote: 'از سیاست بازبینی‌شده. هر مورد سند لازم و زمان بازبینی را نام می‌برد.',
  requiredEvidence: 'سند', reassessWhen: 'بازبینی', alternatives: 'مسیرهای دیگر',
  source: 'منبع بازبینی‌شده', policyLabel: 'سیاست زبان', policyNote: 'سیاست در {date} بازبینی شده و فقط برای {cycle} است.',
  policyNoteShort: 'منبع بازبینی‌شده برای {institution}. تصمیم نهایی دربارهٔ پذیرش همچنان با مؤسسه است.',
  editor: 'ثبت یا به‌روزرسانی نتیجهٔ آزمون', editorNote: 'این‌ها اظهارات خود شماست؛ سند را تأیید نمی‌کند.',
  kind: 'آزمون', date: 'تاریخ آزمون', overallField: 'نمرهٔ کلی', sectionField: 'نمرهٔ بخش',
  consent: 'تأیید می‌کنم این با نتیجهٔ رسمی من می‌خواند.', consentRequired: 'پیش از ذخیره تأیید کنید که با نتیجهٔ رسمی شما می‌خواند.',
  save: 'ذخیرهٔ نتیجهٔ آزمون', saved: 'نتیجهٔ آزمون به‌عنوان اظهار شما ذخیره شد.', working: 'در حال انجام…',
  invalid: 'نمره و تاریخ را بررسی کنید: مقیاس خود آزمون و تاریخ واقعی.',
  error: 'ذخیره یا بارگذاری سابقهٔ زبان ممکن نشد.', unavailable: 'سابقهٔ زبان در دسترس نیست. با حساب مجاز وارد شوید.',
  signedOut: 'برای دیدن و اصلاح شواهد زبان وارد شوید.', choose: 'ثبت نشده',
  guidanceAction: {
   language_certificate_missing: 'یک نتیجهٔ رسمی بیفزایید یا از پذیرش بپرسید کدام مسیر دیگر انگلیسی پذیرفته می‌شود.',
   language_test_thresholds_not_met: 'دست‌کم یک نمره کمتر از حد نصاب بازبینی‌شده است. پیش از پرداخت هزینهٔ آزمون دیگر، از پذیرش دربارهٔ مسیرهای دیگر بپرسید.',
   language_certificate_outside_cycle: 'این نوبت آزمون بیرون از دورهٔ اعلام‌شده است. بررسی کنید آیا نتیجهٔ تازه‌تر یا مسیر دیگری هست.',
   language_certificate_invalid: 'نتیجهٔ ثبت‌شده قابل استفاده نبود. نمره‌ها و تاریخ را با گزارش رسمی بسنجید.',
   language_evidence_unresolved: 'پیش از استفاده از این نتیجه، شواهد زبانی متعارض را روشن کنید.',
   language_policy_review_required: 'بورس‌یار باید سیاست منتشرشده را پیش از استفاده دوباره بررسی کند.'
  },
  guidanceFallback: 'از مؤسسه بپرسید کدام سند یا مسیر انگلیسی برای این برنامه پذیرفته می‌شود.',
  guidanceEvidenceText: 'سندی که سیاست بازبینی‌شده نام می‌برد، یا تصمیم کتبی مؤسسه.',
  guidanceReassessText: 'نتیجهٔ قابل استفاده یا تصمیم کتبی مؤسسه در دسترس است.',
  alternativeLabels: {waiver_request: 'درخواست معافیت از مؤسسه', vantage_one: 'مسیر Vantage One دانشگاه UBC', recognised_test: 'سند آزمون به‌رسمیت‌شناخته‌شده', english_instruction_exemption: 'معافیت زبان تحصیل انگلیسی', presessional_course: 'دورهٔ انگلیسی پیش‌آمادگی'},
  states: {available: 'ثبت‌شده', missing: 'ثبت نشده', unknown: 'نامعلوم'}
 },
 ps: {
  title: 'د ژبې شواهد',
  intro: 'هغه انګلیسي ازموینه چې ثبت کړې، په خپل اصلي مقیاس، او د بیاکتل شوې تګلارې لوستل. وروستې پرېکړه بیا هم منونکی پوهنتون کوي.',
  reported: 'ستاسو اعلان · د صادرونکي لخوا نه دی تایید شوی',
  empty: 'لا د ژبې سند نه دی ثبت شوی. د ازموینې پایله لرونکی بیاکتل شوی سند ورزیات کړئ یا پایله لاندې پخپله ثبت کړئ.',
  test: 'ازموینه', takenOn: 'د ازموینې نېټه', overall: 'ټوله نمره', sections: 'د برخو نمرې', scale: 'اصلي مقیاس',
  scaleNote: 'لکه څنګه چې صادر شوی ښودل کیږي. بورس‌یار یې بلې ازموینې یا CEFR کچې ته نه اړوي.',
  status: {met: 'د بیاکتل شوې کچې سره سمون لري', not_met: 'د بیاکتل شوې کچې څخه ټیټ', unknown: 'نه دی ټاکل شوی'},
  reason: {
   language_test_thresholds_met: 'په بیاکتل شوې قاعده کې ټولې اړینې نمرې د دې ناستې له مخې پوره دي.',
   language_test_thresholds_not_met: 'لږ تر لږه یوه نمره له خپلې کچې ټیټه ده. دا ستاسو پر غوښتنلیک پرېکړه نه کوي.',
   language_certificate_missing: 'هیڅ د کار وړ سند نه دی ثبت شوی.',
   language_certificate_invalid: 'ثبت شوی سند د ازموینې له مقیاس سره سمون نه لري یا نېټه یې راتلونکې ده.',
   language_certificate_outside_cycle: 'د ازموینې نېټه د دې دورې له لومړنۍ منل شوې نېټې مخکې ده.',
   language_evidence_unresolved: 'ثبت شوی سند دې قاعدې لپاره د کار وړ نه و.',
   uncertain_evidence_requires_confirmation: 'ثبت شوي ژبني شواهد ناڅرګند په نښه شوي دي. له دې تګلارې د پرېکړې مخکې یې تایید کړئ.',
   language_policy_review_required: 'بیاکتل شوې تګلاره د بیاکتنې له دورې بهر ده او له کارولو مخکې باید له سرچینې سره وکتل شي.'
  },
  reasonFallback: 'بیاکتل شوې تګلاره دا سند ونه ټاکه.',
  evidence: 'شواهد او بیاکتنه', noEvidence: 'هیڅ تړلی شاهد نه دی ثبت شوی.',
  origin: {document_extracted: 'ستاسو له سنده', user_declared: 'ستاسو اعلان', issuer_verified: 'د صادرونکي تایید'},
  reviewStatus: {confirmed_by_user: 'ستاسو لخوا تایید شوی', corrected_by_user: 'ستاسو لخوا سم شوی', disputed: 'اختلاف لري', pending: 'د بیاکتنې په تمه', conflicting: 'متضاد', mapped_from_document: 'له یوې سند کرښې ونیول شو'},
  claimCount: ['یو تړلی شاهد', '{n} تړلي شواهد'],
  extracted: 'له سنده لوستل شوې پایله', waiver: 'د ادارې معافیت', expiry: 'د ازموینې پای نېټه', courseStart: 'د کورس پیل',
  waiverNote: 'معافیت یوازې اداره ورکولی شي. ثبت شوی معافیت تر ادارې تایید پورې ستاسو اعلان دی.',
  waiverDecision: 'ثبت شوې د معافیت پرېکړه', offerRecord: 'د لوړو زده‌کړو منلو وړاندیز', instructionRecord: 'د تدریس ژبه',
  trustedEvidenceNote: 'یوازې هغه معافیت، منلو وړاندیز یا د تدریس ژبې سند چې صادرونکي تایید کړی وي دا پایله بدلولی شي.',
  noOffer: 'د منلو د انګلیسي شرط یوازې هغه وخت لوستل کیږي چې د منلو سند د صادرونکي لخوا تایید شوی وي. له ادارې وپوښتئ چې شرط شته که نه.',
  conflicts: 'متضادې ژبې شواهد', conflictsNote: 'دا سوابق سره سمون نه لري. هیچا ستاسو پر ځای نه دی ټاکلی.',
  guidance: 'دا شواهد اوس څه ته اړتیا لري', guidanceNote: 'له بیاکتل شوې تګلارې. هر مورد اړین سند او د بیا ارزونې وخت نوموي.',
  requiredEvidence: 'سند', reassessWhen: 'بیا ارزونه', alternatives: 'نورې لارې',
  source: 'بیاکتل شوې سرچینه', policyLabel: 'د ژبې تګلاره', policyNote: 'تګلاره په {date} بیاکتل شوې او یوازې د {cycle} لپاره ده.',
  policyNoteShort: 'د {institution} لپاره بیاکتل شوې سرچینه. وروستې پرېکړه بیا هم منونکې اداره کوي.',
  editor: 'د ازموینې پایله ثبت یا نوی کړئ', editorNote: 'دا ستاسو اعلان دی؛ سند نه تاییدوي.',
  kind: 'ازموینه', date: 'د ازموینې نېټه', overallField: 'ټوله نمره', sectionField: 'د برخې نمره',
  consent: 'تاییدوم چې دا زما له رسمي پایلې سره سمون لري.', consentRequired: 'له خوندي کولو مخکې تایید کړئ چې له رسمي پایلې سره سمون لري.',
  save: 'پایله خوندي کړه', saved: 'پایله ستاسو د اعلان په توګه خوندي شوه.', working: 'روان دی…',
  invalid: 'نمره او نېټه وګورئ: د ازموینې خپل مقیاس او ریښتینې نېټه.',
  error: 'د ژبې سابقه خوندي یا لوستل نشوه.', unavailable: 'د ژبې سابقه نشته. د اجازه لرونکي حساب سره ننوځئ.',
  signedOut: 'د ژبې شواهدو لپاره ننوځئ.', choose: 'نه دی ثبت شوی',
  guidanceAction: {
   language_certificate_missing: 'یوه رسمي پایله ورزیاته کړئ یا له داخلې وپوښتئ چې بله کومه انګلیسي لاره منل کیږي.',
   language_test_thresholds_not_met: 'لږ تر لږه یوه نمره له بیاکتل شوې کچې ټیټه ده. تر بلې ازموینې تادیه کولو مخکې له داخلې د نورو لارو په اړه وپوښتئ.',
   language_certificate_outside_cycle: 'دا ناسته د اعلان شوې دورې بهر ده. وګورئ چې نوې پایله یا بله لاره شته که نه.',
   language_certificate_invalid: 'ثبت شوې پایله د کار وړ نه وه. نمرې او نېټه له رسمي راپور سره وګورئ.',
   language_evidence_unresolved: 'تر دې پرېکړې کارولو مخکې متضادې ژبې شواهد روښانه کړئ.',
   language_policy_review_required: 'بورس‌یار باید خپره شوې تګلاره له کارولو مخکې بیا وګوري.'
  },
  guidanceFallback: 'له ادارې وپوښتئ چې دې پروګرام ته کوم انګلیسي سند یا لاره منل کیږي.',
  guidanceEvidenceText: 'هغه سند چې بیاکتل شوې تګلاره نوموي، یا د ادارې لیکلې پرېکړه.',
  guidanceReassessText: 'د کار وړ پایله یا د ادارې لیکلې پرېکړه شته.',
  alternativeLabels: {waiver_request: 'د ادارې معافیت غوښتنه', vantage_one: 'د UBC Vantage One لاره', recognised_test: 'په رسمیت پېژندل شوی ازموینه سند', english_instruction_exemption: 'د انګلیسي تدریس ژبې معافیت', presessional_course: 'د انګلیسي مخکیني چمتووالي کورس'},
  states: {available: 'ثبت شوی', missing: 'نه دی ثبت شوی', unknown: 'نامعلوم'}
 }
};

const SECTION_NAMES = ['reading', 'listening', 'writing', 'speaking'];

// Pure summary for tests and the panel: no conversion, no new verdict.
export function languageProfileModel({profile = {}, payload = null} = {}) {
 const certificate = payload?.certificate ?? profile?.languageCertificate?.value ?? null;
 const kind = certificate?.kind ?? null;
 const test = kind ? (payload?.tests?.[kind] ?? null) : null;
 const evaluation = payload?.evaluation ?? null;
 return {
  recorded: !!certificate,
  certificate,
  kind,
  test,
  status: evaluation?.status ?? 'unknown',
  reason: evaluation?.reason ?? null,
  evaluation,
  guidance: payload?.guidance ?? null,
  conflicts: Array.isArray(payload?.conflicts) ? payload.conflicts : [],
  fact: payload?.certificateFact ?? null,
  evidence: payload?.evidence ?? {},
  policy: payload?.policy ?? null,
  policies: Array.isArray(payload?.policies) ? payload.policies : []
 };
}

const KIND_ORDER = ['ielts_academic', 'toefl_ibt_120', 'toefl_ibt_6', 'duolingo', 'cambridge_b2_first', 'cambridge_c1_advanced', 'cambridge_c2_proficiency'];

export function mountLanguageProfile(root, language = 'en') {
 if (!root) return;
 const t = languageProfileCopy[language] ?? languageProfileCopy.en;
 let epoch = 0;
 let busy = false;
 let notice = '';
 let selectedPolicy = 'ubc-undergraduate';

 const el = (tag, parent, text) => { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; if (parent) parent.append(node); return node; };
 const badge = (parent, text, state) => { const node = el('span', parent, text); node.className = 'academic-badge'; if (state) node.dataset.state = state; return node; };
 const testLabel = (kind, payload) => payload?.tests?.[kind]?.label ?? String(kind ?? '').replace(/_/g, ' ');
 const scoreText = (value, test) => value === null || value === undefined ? '—' : `${value}${test?.unit ? ' ' + test.unit : ''}`;

 function render(profile, payload) {
  root.replaceChildren();
  const section = el('section', root);
  section.className = 'language-profile';
  section.id = 'language-profile';
  section.setAttribute('aria-labelledby', 'language-profile-title');
  const head = el('div', section); head.className = 'academic-profile-head';
  el('p', head, t.title).className = 'academic-eyebrow';
  const heading = el('h3', head, t.title); heading.id = 'language-profile-title';
  el('p', head, t.intro).className = 'academic-intro';
  if (notice) { const status = el('p', section, notice); status.className = 'academic-notice'; status.setAttribute('role', 'status'); }

  const model = languageProfileModel({profile, payload});
  // The reviewed policies differ by institution. The student chooses which
  // policy to read; the server still computes every verdict.
  if (model.policies.length > 1) {
   const picker = el('div', section); picker.className = 'academic-field language-policy-picker';
   const label = el('label', picker, t.policyLabel); label.htmlFor = 'language-policy';
   const select = el('select', picker); select.id = 'language-policy'; select.dataset.policy = selectedPolicy;
   for (const option of model.policies) { const item = el('option', select, option.institution ?? option.id); item.value = option.id; }
   select.value = selectedPolicy;
   select.addEventListener('change', () => { selectedPolicy = select.value; notice = ''; void load(); });
  }
  // The reviewed source belongs to the policy, not to the certificate, so it is
  // shown even before a result is recorded.
  if (model.policy?.source) {
   const policy = el('p', section);
   policy.className = 'academic-hint language-policy';
   policy.textContent = model.policy.reviewedOn && model.policy.cycle
    ? t.policyNote.replace('{date}', model.policy.reviewedOn).replace('{cycle}', model.policy.cycle)
    : t.policyNoteShort.replace('{institution}', model.policy.institution ?? '');
   const link = el('a', policy, t.source); link.href = model.policy.source; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.className = 'academic-source';
  }
  if (!model.recorded) {
   el('p', section, t.empty).className = 'academic-empty';
   renderEditor(section, profile, payload);
   return;
  }

  const bar = el('div', section); bar.className = 'academic-statusbar';
  badge(bar, t.reported, 'unverified');
  const verdict = el('span', bar, t.status[model.status] ?? t.status.unknown);
  verdict.className = 'academic-badge';
  verdict.dataset.state = model.status;

  const grid = el('dl', section); grid.className = 'academic-facts';
  const row = (label, value, hint) => {
   const item = el('div', grid); item.className = 'academic-fact';
   el('dt', item, label);
   const dd = el('dd', item);
   el('span', dd, value ?? t.choose).className = 'academic-value';
   if (hint) el('p', dd, hint).className = 'academic-hint';
   return item;
  };
  row(t.test, testLabel(model.kind, payload));
  row(t.takenOn, model.certificate?.takenOn ?? null);
  row(t.overall, model.certificate ? `${scoreText(model.certificate.overall, model.test)} · ${t.scale}` : null, t.scaleNote);
  if (model.certificate?.sections) {
   const item = row(t.sections, null);
   const list = el('ul', item.lastElementChild); list.className = 'language-sections';
   for (const name of SECTION_NAMES) {
    const li = el('li', list);
    el('strong', li, name);
    el('span', li, scoreText(model.certificate.sections?.[name], model.test));
   }
  }

  if (model.reason) {
   const reason = el('p', section, t.reason[model.reason] ?? (language === 'en' ? model.reason : t.reasonFallback));
   reason.className = 'academic-hint';
  }

  // Evidence and review. The extracted result is shown beside the recorded one
  // so a disagreement is visible instead of being silently preferred.
  const evidenceKeys = Object.keys(model.evidence).filter(key => model.evidence[key]);
  const block = el('section', section); block.className = 'academic-evidence';
  el('h4', block, t.evidence);
  if (!evidenceKeys.length && !model.fact) el('p', block, t.noEvidence).className = 'academic-hint';
  if (model.fact) {
   const line = el('p', block); line.className = 'academic-evidence-field';
   el('strong', line, t.test);
   if (model.fact.origin) badge(line, t.origin[model.fact.origin] ?? String(model.fact.origin), model.fact.origin === 'issuer_verified' ? 'verified' : 'reported');
   if (model.fact.reviewStatus) badge(line, t.reviewStatus[model.fact.reviewStatus] ?? String(model.fact.reviewStatus), model.fact.reviewStatus);
   const count = Array.isArray(model.fact.claimIds) ? model.fact.claimIds.length : 0;
   el('p', block, count ? t.claimCount[count === 1 ? 0 : 1].replace('{n}', String(count)) : t.noEvidence).className = 'academic-evidence-note';
   if (model.fact.uncertain === true) el('p', block, (scanRecoveryCopy[language] ?? scanRecoveryCopy.en).factUncertain).className = 'academic-evidence-note';
  }
  const evidenceRow = (label, key) => {
   const item = model.evidence[key];
   if (!item) return;
   const line = el('p', block); line.className = 'academic-evidence-field';
   el('strong', line, label);
   if (item.origin) badge(line, t.origin[item.origin] ?? String(item.origin), item.origin === 'issuer_verified' ? 'verified' : 'reported');
   if (item.reviewStatus) badge(line, t.reviewStatus[item.reviewStatus] ?? String(item.reviewStatus), item.reviewStatus);
   const value = item.value;
   el('p', block, typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')).className = 'academic-evidence-note';
  };
  evidenceRow(t.extracted, 'languageTest');
  evidenceRow(t.waiver, 'languageExemption');
  evidenceRow(t.waiverDecision, 'languageWaiver');
  evidenceRow(t.offerRecord, 'graduateOffer');
  evidenceRow(t.instructionRecord, 'languageOfInstruction');
  evidenceRow(t.expiry, 'testExpiry');
  evidenceRow(t.courseStart, 'courseStart');
  if (model.evidence.languageExemption) el('p', block, t.waiverNote).className = 'academic-hint';
  if (model.evidence.languageWaiver || model.evidence.graduateOffer || model.evidence.languageOfInstruction) el('p', block, t.trustedEvidenceNote).className = 'academic-hint';
  if (!model.evidence.graduateOffer) el('p', block, t.noOffer).className = 'academic-hint';

  if (model.conflicts.length) {
   const conflicts = el('section', section); conflicts.className = 'academic-conflicts';
   el('h4', conflicts, t.conflicts);
   el('p', conflicts, t.conflictsNote).className = 'academic-hint';
   const list = el('ul', conflicts); list.className = 'academic-conflict-list';
   for (const field of model.conflicts) { const item = el('li', list, field); item.dataset.field = field; }
  }

  if (model.guidance) {
   const guidance = el('section', section); guidance.className = 'academic-guidance';
   el('h4', guidance, t.guidance);
   el('p', guidance, t.guidanceNote).className = 'academic-hint';
   const list = el('ul', guidance); list.className = 'academic-guidance-list';
   const item = el('li', list);
   // The engine's sentence is English. A known barrier is rendered from the
   // localized copy; only an unknown barrier falls back to the reviewed text.
   const barrier = model.guidance.barrier;
   el('p', item, t.guidanceAction[barrier] ?? (language === 'en' ? model.guidance.action : t.guidanceFallback) ?? '').className = 'academic-guidance-code';
   if (model.guidance.requiredEvidence) el('p', item, `${t.requiredEvidence}: ${t.guidanceEvidenceText ?? model.guidance.requiredEvidence}`).className = 'academic-guidance-need';
   if (model.guidance.reassessWhen) el('p', item, `${t.reassessWhen}: ${t.guidanceReassessText ?? model.guidance.reassessWhen}`).className = 'academic-guidance-when';
   if (Array.isArray(model.guidance.alternatives) && model.guidance.alternatives.length) {
    const routes = el('p', item, `${t.alternatives}: ${model.guidance.alternatives.map(route => t.alternativeLabels[route.kind] ?? String(route.kind ?? '').replace(/_/g, ' ')).join(', ')}`).className = 'academic-guidance-when';
   }
   if (model.guidance.source?.url) {
    const link = el('a', item, t.source); link.href = model.guidance.source.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.className = 'academic-source';
   }
  }

  renderEditor(section, profile, payload);
 }

 function renderEditor(section, profile = {}, payload = null) {
  const tests = payload?.tests ?? {};
  const existing = profile?.languageCertificate?.value ?? null;
  const details = el('details', section); details.className = 'academic-editor';
  const summary = el('summary', details, t.editor);
  summary.setAttribute('aria-describedby', 'language-editor-note');
  const form = el('form', details); form.id = 'language-profile-form';
  const note = el('p', form, t.editorNote); note.id = 'language-editor-note'; note.className = 'academic-hint';

  const field = (parent, id, labelText, kind = 'select') => {
   const wrap = el('div', parent); wrap.className = 'academic-field';
   const label = el('label', wrap, labelText); label.htmlFor = id;
   const control = document.createElement(kind === 'select' ? 'select' : 'input');
   control.id = id; control.name = id;
   if (kind === 'number') { control.type = 'number'; control.step = 'any'; control.min = '0'; control.inputMode = 'decimal'; }
   if (kind === 'date') control.type = 'date';
   wrap.append(control); return control;
  };

  const kind = field(form, 'language-kind', t.kind);
  for (const value of KIND_ORDER) { const option = el('option', kind, tests[value]?.label ?? value); option.value = value; }
  if (!existing) { const option = el('option', kind, t.choose); option.value = ''; kind.prepend(option); kind.value = ''; }
  else kind.value = existing.kind;

  const date = field(form, 'language-date', t.date, 'date'); date.value = existing?.takenOn ?? '';
  const overall = field(form, 'language-overall', t.overallField, 'number'); overall.value = existing?.overall ?? '';

  const sections = el('fieldset', form); sections.className = 'academic-fieldset';
  el('legend', sections, t.sections);
  const controls = {};
  for (const name of SECTION_NAMES) {
   // A select cannot become a number input: the field factory decides the
   // element, and the section score is a number field from the start.
   const control = field(sections, 'language-' + name, `${t.sectionField} · ${name}`, 'number');
   control.value = existing?.sections?.[name] ?? '';
   controls[name] = control;
  }
  const consentWrap = el('div', form); consentWrap.className = 'academic-consent';
  const consent = el('input', consentWrap); consent.type = 'checkbox'; consent.id = 'language-profile-consent';
  const consentLabel = el('label', consentWrap, t.consent); consentLabel.htmlFor = consent.id;
  const actions = el('div', form); actions.className = 'academic-actions';
  const save = el('button', actions, t.save); save.type = 'submit'; save.className = 'primary-link';
  const status = el('p', form); status.className = 'academic-notice'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');

  form.addEventListener('submit', async event => {
   event.preventDefault();
   if (busy) return;
   if (!consent.checked) { status.textContent = t.consentRequired; consent.setAttribute('aria-invalid', 'true'); consent.focus(); return; }
   consent.removeAttribute('aria-invalid');
   const kindValue = kind.value;
   const rule = tests[kindValue];
   if (!rule) { status.textContent = t.invalid; return; }
   const value = {
    kind: kindValue,
    overall: Number(overall.value),
    sections: rule.sections ? Object.fromEntries(SECTION_NAMES.map(name => [name, Number(controls[name].value)])) : null,
    takenOn: date.value
   };
   if (!validProfileValue('languageCertificate', value)) { status.textContent = t.invalid; return; }
   busy = true; save.disabled = true; status.textContent = t.working;
   try {
    const token = await getInferenceToken();
    const saved = await documentRequest('/api/profile', {token, method: 'PUT', body: {consent: true, values: {languageCertificate: value}}});
    notice = t.saved;
    document.dispatchEvent(new CustomEvent('bursyar:profile', {detail: saved}));
   } catch {
    status.textContent = t.error;
   } finally { busy = false; save.disabled = false; }
  });
 }

 async function load() {
  const own = ++epoch;
  root.replaceChildren();
  const loading = el('p', root, t.working); loading.className = 'academic-notice';
  let token;
  try { token = await getInferenceToken(); } catch {
   if (own !== epoch || !root.isConnected) return;
   root.replaceChildren();
   const signedOut = el('p', root, t.signedOut); signedOut.className = 'academic-notice'; signedOut.dataset.state = 'signedout';
   return;
  }
  try {
   const [profile, payload] = await Promise.all([
    documentRequest('/api/profile', {token}),
    documentRequest('/api/language?policy=' + encodeURIComponent(selectedPolicy), {token})
   ]);
   if (own !== epoch || !root.isConnected) return;
   render(profile && typeof profile === 'object' ? profile : {}, payload ?? null);
  } catch (failure) {
   if (own !== epoch || !root.isConnected) return;
   root.replaceChildren();
   const error = el('p', root, t.unavailable); error.className = 'academic-notice'; error.dataset.state = 'error';
   if (globalThis.__languageProfileDebug) error.dataset.detail = String(failure?.stack ?? failure).slice(0, 800);
  }
 }

 document.addEventListener('bursyar:identity', () => { notice = ''; void load(); });
 document.addEventListener('bursyar:profile', () => { if (epoch !== 0) void load(); });
 void load();
}
