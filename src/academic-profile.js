// The academic record the student can read, correct and trace back to evidence.
//
// It renders the server's Qualification V2 interpretation (engine/afghan-
// qualification.js) rather than deriving a classification, a grade conversion
// or an equivalency in the browser. Every value is shown beside its source and
// review status, and the original claim stays linked when the student corrects
// a field, so a correction never overwrites the evidence it came from.
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
import {getInferenceToken} from './auth.js';
import {documentRequest} from './document-request.js';
import {validProfileValue} from '../engine/profile-schema.js';

export const academicProfileCopy = {
 en:{
  title:'Academic record', intro:'How BursYar reads the qualification you reported. It describes the education system the award belongs to; the receiving university still decides recognition.',
  notVerified:'Reported by you · not verified by the issuer', equivalency:'Equivalency: not established', equivalencyNote:'BursYar does not convert this award to another country’s scale or level.',
  classification:'Qualification type', institution:'Institution', programme:'Programme', attendance:'Attendance', from:'From', to:'To',
  completion:'Completion', documents:'Documents', transcript:'Transcript', certificate:'Graduation certificate',
  status:{awarded:'Awarded (reported)',in_progress:'In progress',interrupted:'Interrupted',unknown:'Not recorded'},
  available:'Available', missing:'Reported missing', unknown:'Not recorded',
  marks:'Reported marks', marksNote:'Shown as stated on your record. No conversion is applied.', grade:'{score} out of {scale}',
  evidence:'Evidence and review', noEvidence:'No linked evidence for this field.', claimCount:['1 linked claim','{n} linked claims'],
  origin:{document_extracted:'From your document',user_declared:'Your declaration',issuer_verified:'Issuer verified'},
  reviewStatus:{confirmed_by_user:'Confirmed by you',corrected_by_user:'Corrected by you',disputed:'Disputed',pending:'Pending review',conflicting:'Conflicting'},
  usedInAssessment:'Used in the assessment', excludedFromAssessment:'Context only — not used in the assessment',
  conflicts:'Contradictory records', conflictsNote:'These fields disagree across your records. Nothing has been chosen for you.',
  chronologyConflict:'The end year is before the start year.',
  guidance:'What this record needs next', guidanceNote:'From the reviewed qualification guidance. Each item names the evidence it asks for and when to reassess.',
  requiredEvidence:{original_records_and_issuer_confirmation:'original records and issuer confirmation',graduation_certificate_or_written_admissions_response:'graduation certificate or a written admissions response',transcript_or_written_admissions_response:'transcript or a written admissions response',completed_coursework_and_attendance_records:'completed coursework and attendance records',written_decision_for_selected_programme:'a written decision for the programme you selected'},
  reassessWhen:{conflict_reviewed:'after the conflict is reviewed',evidence_received:'after the evidence arrives',institution_reviews_partial_study:'after the institution reviews partial study',receiving_institution_responds:'after the receiving institution responds'},
  source:'Reviewed source', noSource:'No reviewed source is recorded.',
  edit:'Record or update your qualification', editNote:'These are your own declarations. They do not verify the document or the award.',
  credential:'Qualification type', institutionField:'Institution', programmeField:'Programme', start:'Start year', end:'End year', calendarLabel:'Calendar', transcriptField:'Transcript', certificateField:'Graduation certificate', score:'Mark as stated', scale:'Scale',
  calendarNames:{gregorian:'Gregorian',solar_hijri:'Solar Hijri'}, choose:'Not recorded',
  consent:'I confirm these details match my records.', consentRequired:'Confirm that these details match your records before saving.',
  save:'Save qualification', saved:'Qualification saved as your declaration.', error:'Could not save or load the academic record.', invalid:'Check the years and marks: use a real year and a mark within its scale.', working:'Working…',
  unavailable:'The academic record is unavailable. Sign in with an approved account.', signedOut:'Sign in to see and correct your academic record.', country:'Country', afghanistan:'Afghanistan',
  reviewLink:'Review the source document', expand:'Show evidence', collapse:'Hide evidence', empty:'No qualification is recorded yet. Documents you add and review appear here; you can also record the qualification yourself below.'
 },
 fa:{
  title:'سابقهٔ تحصیلی', intro:'این است که بورس‌یار مدرک اعلام‌شدهٔ شما را چگونه می‌خواند. این توصیف، نظام آموزشی مدرک را نشان می‌دهد؛ شناخت رسمی آن را هنوز دانشگاه پذیرنده تعیین می‌کند.',
  notVerified:'اعلام شما · تأییدنشده توسط صادرکننده', equivalency:'معادل‌سازی: هنوز تعیین نشده', equivalencyNote:'بورس‌یار این مدرک را به مقیاس یا سطح کشور دیگری تبدیل نمی‌کند.',
  classification:'نوع مدرک', institution:'مؤسسه', programme:'برنامهٔ تحصیلی', attendance:'دورهٔ حضور', from:'از', to:'تا',
  completion:'وضعیت اتمام', documents:'اسناد', transcript:'ریزنمرات', certificate:'سند فراغت',
  status:{awarded:'دریافت‌شده (اعلام شما)',in_progress:'در جریان',interrupted:'ناتمام',unknown:'ثبت نشده'},
  available:'موجود', missing:'به‌گفتهٔ شما موجود نیست', unknown:'ثبت نشده',
  marks:'نمره‌های اعلام‌شده', marksNote:'همان‌گونه که در سند شما آمده نشان داده می‌شود؛ هیچ تبدیلی انجام نمی‌شود.', grade:'{score} از {scale}',
  evidence:'شواهد و بازبینی', noEvidence:'هیچ شاهد مرتبطی برای این بخش ثبت نشده است.', claimCount:['یک شاهد مرتبط','{n} شاهد مرتبط'],
  origin:{document_extracted:'از سند شما',user_declared:'اعلام شما',issuer_verified:'تأیید صادرکننده'},
  reviewStatus:{confirmed_by_user:'تأییدشده توسط شما',corrected_by_user:'اصلاح‌شده توسط شما',disputed:'مورد اختلاف',pending:'در انتظار بازبینی',conflicting:'متعارض'},
  usedInAssessment:'در ارزیابی استفاده شد', excludedFromAssessment:'فقط زمینه — در ارزیابی استفاده نشد',
  conflicts:'سوابق متعارض', conflictsNote:'این بخش‌ها در سوابق شما با هم نمی‌خوانند. هیچ‌چیز به‌جای شما انتخاب نشده است.',
  chronologyConflict:'سال پایان پیش از سال شروع است.',
  guidance:'این سابقه اکنون به چه چیزی نیاز دارد', guidanceNote:'از راهنمای بازبینی‌شدهٔ مدرک. هر مورد سندی را که لازم است و زمان بازبینی را نام می‌برد.',
  requiredEvidence:{original_records_and_issuer_confirmation:'سوابق اصلی و تأیید صادرکننده',graduation_certificate_or_written_admissions_response:'سند فراغت یا پاسخ کتبی بخش پذیرش',transcript_or_written_admissions_response:'ریزنمرات یا پاسخ کتبی بخش پذیرش',completed_coursework_and_attendance_records:'سوابق دروس تکمیل‌شده و حضور',written_decision_for_selected_programme:'تصمیم کتبی برنامهٔ انتخاب‌شده'},
  reassessWhen:{conflict_reviewed:'پس از بازبینی تعارض',evidence_received:'پس از رسیدن سند',institution_reviews_partial_study:'پس از بررسی تحصیل ناتمام توسط مؤسسه',receiving_institution_responds:'پس از پاسخ مؤسسهٔ پذیرنده'},
  source:'منبع بازبینی‌شده', noSource:'هیچ منبع بازبینی‌شده‌ای ثبت نشده است.',
  edit:'ثبت یا به‌روزرسانی مدرک تحصیلی', editNote:'این‌ها اظهارات خود شماست؛ سند یا مدرک را تأیید نمی‌کند.',
  credential:'نوع مدرک', institutionField:'مؤسسه', programmeField:'برنامهٔ تحصیلی', start:'سال شروع', end:'سال پایان', calendarLabel:'تقویم', transcriptField:'ریزنمرات', certificateField:'سند فراغت', score:'نمرهٔ درج‌شده', scale:'مقیاس',
  calendarNames:{gregorian:'میلادی',solar_hijri:'هجری شمسی'}, choose:'ثبت نشده',
  consent:'تأیید می‌کنم این جزئیات با سوابق من می‌خواند.', consentRequired:'پیش از ذخیره تأیید کنید که این جزئیات با سوابق شما می‌خواند.',
  save:'ذخیرهٔ مدرک', saved:'مدرک به‌عنوان اظهار شما ذخیره شد.', error:'ذخیره یا بارگذاری سابقهٔ تحصیلی ممکن نشد.', invalid:'سال‌ها و نمره‌ها را بررسی کنید: سال واقعی و نمره در محدودهٔ مقیاس باشد.', working:'در حال انجام…',
  unavailable:'سابقهٔ تحصیلی در دسترس نیست. با حساب مجاز وارد شوید.', signedOut:'برای دیدن و اصلاح سابقهٔ تحصیلی وارد شوید.', country:'کشور', afghanistan:'افغانستان',
  reviewLink:'مشاهدهٔ سند منبع', expand:'نمایش شواهد', collapse:'پنهان کردن شواهد', empty:'هنوز مدرکی ثبت نشده است. اسنادی که می‌افزایید و بازبینی می‌کنید اینجا دیده می‌شوند؛ می‌توانید مدرک را خودتان در پایین ثبت کنید.'
 },
 ps:{
  title:'تحصیلي سابقه', intro:'بورس‌یار ستاسو اعلان شوې سند څنګه لولي. دا هغه زده‌کړیز نظام ښيي چې سند ورته تړاو لري؛ رسمي پېژندنه یې لا هم منونکی پوهنتون ټاکي.',
  notVerified:'ستاسو اعلان · د صادرونکي لخوا نه دی تایید شوی', equivalency:'معادلت: لا نه دی ټاکل شوی', equivalencyNote:'بورس‌یار دا سند بل هېواد مقیاس یا کچې ته نه اړوي.',
  classification:'د سند ډول', institution:'اداره', programme:'پروګرام', attendance:'د زده‌کړې دوره', from:'له', to:'تر',
  completion:'د بشپړېدو حالت', documents:'اسناد', transcript:'د نمرو لړلیک', certificate:'د فراغت سند',
  status:{awarded:'ترلاسه شوی (ستاسو اعلان)',in_progress:'روان',interrupted:'نیمګړی',unknown:'نه دی ثبت شوی'},
  available:'شته', missing:'ستاسو په وینا نشته', unknown:'نه دی ثبت شوی',
  marks:'اعلان شوې نمرې', marksNote:'لکه څنګه چې ستاسو په سند کې دي ښودل کېږي؛ هېڅ بدلون نه پرې کېږي.', grade:'{score} له {scale} څخه',
  evidence:'شواهد او بیاکتنه', noEvidence:'د دې برخې لپاره هېڅ تړلی شاهد نه دی ثبت شوی.', claimCount:['یو تړلی شاهد','{n} تړلي شواهد'],
  origin:{document_extracted:'ستاسو له سنده',user_declared:'ستاسو اعلان',issuer_verified:'د صادرونکي تایید'},
  reviewStatus:{confirmed_by_user:'ستاسو لخوا تایید شوی',corrected_by_user:'ستاسو لخوا سم شوی',disputed:'په اختلاف کې',pending:'د بیاکتنې په تمه',conflicting:'متضاد'},
  usedInAssessment:'په ارزونه کې کارول شوی', excludedFromAssessment:'یوازې زمینه — په ارزونه کې نه دی کارول شوی',
  conflicts:'متضاد سوابق', conflictsNote:'دا برخې ستاسو په سوابقو کې سره نه ځي. ستاسو په ځای هېڅ نه دی ټاکل شوی.',
  chronologyConflict:'د پای کال د پیل له کاله مخکې دی.',
  guidance:'دا سابقه اوس څه ته اړتیا لري', guidanceNote:'له بیاکتل شوې سند لارښوونې. هره برخه هغه سند او د بیاکتنې وخت نوموي.',
  requiredEvidence:{original_records_and_issuer_confirmation:'اصلي سوابق او د صادرونکي تایید',graduation_certificate_or_written_admissions_response:'د فراغت سند یا د داخلې څانګې لیکلی ځواب',transcript_or_written_admissions_response:'د نمرو لړلیک یا د داخلې څانګې لیکلی ځواب',completed_coursework_and_attendance_records:'بشپړ شوي درسي او حاضري سوابق',written_decision_for_selected_programme:'د ټاکلي پروګرام لیکلې پرېکړه'},
  reassessWhen:{conflict_reviewed:'تر اختلاف بیاکتنې وروسته',evidence_received:'تر سند رسېدو وروسته',institution_reviews_partial_study:'تر هغه چې اداره نیمګړې زده‌کړې وګوري',receiving_institution_responds:'تر هغه چې منونکې اداره ځواب ووايي'},
  source:'بیاکتل شوې سرچینه', noSource:'هېڅ بیاکتل شوې سرچینه نه ده ثبت شوې.',
  edit:'خپله سند ثبت یا تازه کړئ', editNote:'دا ستاسو خپل اعلانونه دي؛ سند یا مدرک نه تاییدوي.',
  credential:'د سند ډول', institutionField:'اداره', programmeField:'پروګرام', start:'د پیل کال', end:'د پای کال', calendarLabel:'تقویم', transcriptField:'د نمرو لړلیک', certificateField:'د فراغت سند', score:'لکه څنګه ثبت شوې نمره', scale:'مقیاس',
  calendarNames:{gregorian:'میلادي',solar_hijri:'لمریز هجري'}, choose:'نه دی ثبت شوی',
  consent:'تاییدوم چې دا معلومات زما له سوابقو سره سم دي.', consentRequired:'تر ساتلو مخکې تایید کړئ چې دا معلومات ستاسو له سوابقو سره سم دي.',
  save:'سند وساتئ', saved:'سند ستاسو د اعلان په توګه وساتل شو.', error:'تحصیلي سابقه ونه ساتل شوه یا ونه لوستل شوه.', invalid:'کلونه او نمرې وګورئ: ریښتینی کال او په مقیاس کې نمره ولیکئ.', working:'کار روان دی…',
  unavailable:'تحصیلي سابقه نشته. له مجاز حساب سره ننوځئ.', signedOut:'د تحصیلي سابقې د کتلو او سمولو لپاره ننوځئ.', country:'هېواد', afghanistan:'افغانستان',
  reviewLink:'د سرچینې سند وګورئ', expand:'شواهد ښودل', collapse:'شواهد پټول', empty:'تر اوسه سند نه دی ثبت شوی. هغه اسناد چې زیاتوئ او بیاکوئ دلته ښکاري؛ کولای شئ سند په لاندې برخه کې خود ثبت کړئ.'
 }
};

export const CREDENTIAL_TYPES = ['grade_12_general','grade_12_vocational','class_14_vocational','bachelor','master','medical_doctor','doctor_of_veterinary_medicine'];
export const COMPLETION_STATES = ['awarded','in_progress','interrupted'];
const CALENDARS = ['gregorian','solar_hijri'];
const AVAILABILITY = ['available','missing','unknown'];

const availabilityOf = value => value === true ? 'available' : value === false ? 'missing' : 'unknown';
const isYear = value => Number.isInteger(value) && value >= 1200 && value <= 2200;

// A pure projection of the server interpretation. It never adds a conversion,
// an equivalency or a deadline; anything the server did not state is null.
const CLASSIFICATIONS = {
 en: {technical_vocational: 'Technical and vocational', university_first_degree: 'University first degree', university_postgraduate_degree: 'University postgraduate degree', first_professional_degree: 'First professional degree', interrupted: 'Interrupted university study', unknown: 'Not known'},
 fa: {technical_vocational: 'فنی و حرفه‌ای', university_first_degree: 'لیسانس (دورهٔ اول دانشگاه)', university_postgraduate_degree: 'دورهٔ تحصیلات تکمیلی', first_professional_degree: 'دورهٔ اول حرفه‌ای', interrupted: 'تحصیل دانشگاهی نیمه‌تمام', unknown: 'نامعلوم'},
 ps: {technical_vocational: 'تخنیکي او مسلکي', university_first_degree: 'د لومړي دورې پوهنتوني سند', university_postgraduate_degree: 'د لوړو زده‌کړو سند', first_professional_degree: 'لومړنی مسلکي سند', interrupted: 'نیمګړې پوهنتوني زده‌کړې', unknown: 'نامعلوم'}
};

export function academicProfileModel({profile = {}, qualification = null, actions = []} = {}) {
 const fact = key => (profile && typeof profile === 'object' ? profile[key] ?? null : null);
 const value = key => fact(key)?.value ?? null;
 const evidence = qualification?.evidence && typeof qualification.evidence === 'object' ? qualification.evidence : {};
 const conflicts = Array.isArray(qualification?.conflicts) ? qualification.conflicts : [];
 const started = qualification?.attendance?.started ?? value('started');
 const ended = qualification?.attendance?.ended ?? value('ended');
 const grade = qualification?.reportedGrade ?? (() => {
  const score = value('academicScore');
  return score && Number.isFinite(score.score) && Number.isFinite(score.scale) ? {score:score.score, scale:score.scale} : null;
 })();
 const missing = [];
 if ((qualification?.graduationCertificate ?? availabilityOf(value('graduationCertificateAvailable'))) === 'missing') missing.push('graduationCertificate');
 if ((qualification?.transcript ?? availabilityOf(value('transcriptAvailable'))) === 'missing') missing.push('transcript');
 if (conflicts.length) missing.push('conflicts');
 return {
  contractVersion: qualification?.contractVersion ?? null,
  classification: qualification?.classification ?? null,
  institution: qualification?.institution ?? value('qualificationInstitution') ?? null,
  programme: qualification?.programme ?? value('qualificationProgramme') ?? null,
  attendance: {started: started ?? null, ended: ended ?? null, chronology: qualification?.chronology ?? 'unknown'},
  completion: qualification?.completion ?? value('completion') ?? 'unknown',
  transcript: qualification?.transcript ?? availabilityOf(value('transcriptAvailable')),
  graduationCertificate: qualification?.graduationCertificate ?? availabilityOf(value('graduationCertificateAvailable')),
  grade: grade ? {score:grade.score, scale:grade.scale} : null,
  equivalency: 'unknown',
  conflicts,
  evidence,
  actions: Array.isArray(actions) ? actions : [],
  missing,
  recorded: !!(qualification || value('credentialType') || value('educationCountry'))
 };
}

export function mountAcademicProfile(root, language = 'en') {
 if (!root) return;
 const t = academicProfileCopy[language] ?? academicProfileCopy.en;
 let epoch = 0;
 let busy = false;
 let notice = '';

 const el = (tag, parent, text) => { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; if (parent) parent.append(node); return node; };
 const badge = (parent, text, state) => { const node = el('span', parent, text); node.className = 'academic-badge'; if (state) node.dataset.state = state; return node; };
 const formatYear = date => date && isYear(date.year) ? `${date.year} · ${t.calendarNames[date.calendar] ?? date.calendar}` : t.unknown;

 function render(profile, payload) {
  root.replaceChildren();
  const section = el('section', root);
  section.className = 'academic-profile';
  section.id = 'academic-profile';
  section.setAttribute('aria-labelledby', 'academic-profile-title');
  const head = el('div', section); head.className = 'academic-profile-head';
  el('p', head, t.title).className = 'academic-eyebrow';
  const heading = el('h3', head, t.title); heading.id = 'academic-profile-title';
  el('p', head, t.intro).className = 'academic-intro';

  if (notice) { const status = el('p', section, notice); status.className = 'academic-notice'; status.setAttribute('role', 'status'); }

  const model = academicProfileModel({profile, qualification: payload?.qualification ?? null, actions: payload?.actions ?? []});
  if (!model.recorded) {
   const empty = el('p', section, t.empty); empty.className = 'academic-empty';
   renderEditor(section);
   return;
  }

  const bar = el('div', section); bar.className = 'academic-statusbar';
  badge(bar, t.notVerified, 'unverified');
  badge(bar, t.equivalency, 'unknown');
  el('p', bar, t.equivalencyNote).className = 'academic-equivalency-note';

  const grid = el('dl', section); grid.className = 'academic-facts';
  const factRow = (label, value, {source, state, hint} = {}) => {
   const row = el('div', grid); row.className = 'academic-fact';
   el('dt', row, label);
   const dd = el('dd', row);
   const body = el('span', dd, value ?? t.unknown); body.className = 'academic-value';
   if (state) badge(dd, state === 'missing' ? t.missing : state === 'available' ? t.available : t.unknown, state);
   if (hint) el('p', dd, hint).className = 'academic-hint';
   if (source) { const link = el('a', dd, t.source); link.href = source; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.className = 'academic-source'; }
   return row;
  };
  // The server classifies; the browser only localizes the label and never
  // derives a classification or an equivalency from the code.
  if (model.classification) factRow(t.classification, CLASSIFICATIONS[language]?.[model.classification] ?? model.classification);
  if (model.institution) factRow(t.institution, model.institution);
  if (model.programme) factRow(t.programme, model.programme);
  factRow(t.attendance, `${formatYear(model.attendance.started)} → ${formatYear(model.attendance.ended)}`,
   model.attendance.chronology === 'conflicting' ? {hint: t.chronologyConflict} : {});
  factRow(t.completion, t.status[model.completion] ?? t.status.unknown);
  factRow(t.transcript, undefined, {state: model.transcript});
  factRow(t.certificate, undefined, {state: model.graduationCertificate});
  if (model.grade) {
   const row = factRow(t.marks, t.grade.replace('{score}', String(model.grade.score)).replace('{scale}', String(model.grade.scale)), {source: payload?.qualification?.gradeSourceUrl ?? undefined});
   el('p', row.lastElementChild, t.marksNote).className = 'academic-hint';
  }

  // Evidence: one row per interpreted field, naming what the value came from
  // and whether the assessment used it.
  const evidenceKeys = Object.keys(model.evidence);
  if (evidenceKeys.length) {
   const block = el('section', section); block.className = 'academic-evidence';
   const h = el('h4', block, t.evidence); h.id = 'academic-evidence-title';
   block.setAttribute('aria-labelledby', h.id);
   const list = el('ul', block); list.className = 'academic-evidence-list';
   for (const key of evidenceKeys) {
    const item = model.evidence[key] ?? {};
    const li = el('li', list); li.className = 'academic-evidence-item';
    li.dataset.field = key;
    const title = el('p', li); title.className = 'academic-evidence-field';
    el('strong', title, key);
    if (item.origin) badge(title, t.origin[item.origin] ?? String(item.origin), item.origin === 'issuer_verified' ? 'verified' : 'reported');
    if (item.reviewStatus) badge(title, t.reviewStatus[item.reviewStatus] ?? String(item.reviewStatus), item.reviewStatus);
    const count = Array.isArray(item.claimIds) ? item.claimIds.length : 0;
    el('p', li, count ? t.claimCount[count === 1 ? 0 : 1].replace('{n}', String(count)) : t.noEvidence).className = 'academic-evidence-note';
    el('p', li, item.used === false ? t.excludedFromAssessment : t.usedInAssessment).className = 'academic-evidence-use';
   }
  }

  const conflicts = [...new Set([...model.conflicts, ...(model.attendance.chronology === 'conflicting' ? ['started','ended'] : [])])];
  if (conflicts.length) {
   const block = el('section', section); block.className = 'academic-conflicts';
   el('h4', block, t.conflicts);
   el('p', block, t.conflictsNote).className = 'academic-hint';
   const list = el('ul', block); list.className = 'academic-conflict-list';
   for (const field of conflicts) { const li = el('li', list); li.textContent = field; li.dataset.field = field; }
   if (model.attendance.chronology === 'conflicting') el('p', block, t.chronologyConflict).className = 'academic-hint';
  }

  if (model.actions.length) {
   const block = el('section', section); block.className = 'academic-guidance';
   el('h4', block, t.guidance);
   el('p', block, t.guidanceNote).className = 'academic-hint';
   const list = el('ol', block); list.className = 'academic-guidance-list';
   for (const action of model.actions) {
    const li = el('li', list); li.dataset.code = action.code ?? '';
    el('p', li, action.code ?? '').className = 'academic-guidance-code';
    const need = el('p', li); need.className = 'academic-guidance-need';
    need.textContent = t.requiredEvidence[action.requiredEvidence] ?? String(action.requiredEvidence ?? '');
    if (action.reassessWhen) el('p', li, t.reassessWhen[action.reassessWhen] ?? String(action.reassessWhen)).className = 'academic-guidance-when';
    if (action.sourceUrl) { const link = el('a', li, t.source); link.href = action.sourceUrl; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.className = 'academic-source'; }
   }
  }

  renderEditor(section, profile);
 }

 function renderEditor(section, profile = {}) {
  const details = el('details', section); details.className = 'academic-editor';
  const summary = el('summary', details, t.edit);
  summary.setAttribute('aria-describedby', 'academic-editor-note');
  const form = el('form', details); form.id = 'academic-profile-form';
  const note = el('p', form, t.editNote); note.id = 'academic-editor-note'; note.className = 'academic-hint';

  const field = (parent, id, labelText, kind = 'select') => {
   const wrap = el('div', parent); wrap.className = 'academic-field';
   const label = el('label', wrap, labelText); label.htmlFor = id;
   const control = document.createElement(kind === 'select' ? 'select' : 'input');
   control.id = id; control.name = id;
   if (kind === 'number') { control.type = 'number'; control.min = '1200'; control.max = '2200'; control.step = '1'; control.inputMode = 'numeric'; }
   if (kind === 'text') { control.type = 'text'; control.maxLength = 160; control.dir = 'auto'; }
   wrap.append(control); return control;
  };
  const current = key => profile?.[key]?.value ?? null;
  el('p', form, `${t.country}: ${t.afghanistan}`).className = 'academic-hint';

  const credential = field(form, 'academic-credential', t.credential);
  for (const type of CREDENTIAL_TYPES) { const option = el('option', credential, type); option.value = type; }
  if (!credential.value) { const option = el('option', credential, t.choose); option.value = ''; credential.prepend(option); credential.value = ''; }
  credential.value = current('credentialType') ?? '';

  const institution = field(form, 'academic-institution', t.institutionField, 'text'); institution.value = current('qualificationInstitution') ?? '';
  const programme = field(form, 'academic-programme', t.programmeField, 'text'); programme.value = current('qualificationProgramme') ?? '';

  const attendance = el('fieldset', form); attendance.className = 'academic-fieldset';
  el('legend', attendance, t.attendance);
  const startWrap = el('div', attendance); startWrap.className = 'academic-date-row';
  const startYear = field(startWrap, 'academic-start', t.start, 'number');
  const startCalendar = field(startWrap, 'academic-start-calendar', t.calendarLabel);
  for (const calendar of CALENDARS) { const option = el('option', startCalendar, t.calendarNames[calendar]); option.value = calendar; }
  const endWrap = el('div', attendance); endWrap.className = 'academic-date-row';
  const endYear = field(endWrap, 'academic-end', t.end, 'number');
  const endCalendar = field(endWrap, 'academic-end-calendar', t.calendarLabel);
  for (const calendar of CALENDARS) { const option = el('option', endCalendar, t.calendarNames[calendar]); option.value = calendar; }
  const started = current('started'), ended = current('ended');
  startYear.value = started?.year ?? ''; startCalendar.value = started?.calendar ?? 'solar_hijri';
  endYear.value = ended?.year ?? ''; endCalendar.value = ended?.calendar ?? 'solar_hijri';

  const completion = field(form, 'academic-completion', t.completion);
  for (const state of COMPLETION_STATES) { const option = el('option', completion, t.status[state]); option.value = state; }
  { const option = el('option', completion, t.choose); option.value = ''; completion.prepend(option); }
  completion.value = current('completion') ?? '';

  const availability = (key, labelText) => {
   const control = field(form, 'academic-' + key, labelText);
   for (const state of AVAILABILITY) { const option = el('option', control, t[state]); option.value = state; }
   const existing = current(key === 'transcript' ? 'transcriptAvailable' : 'graduationCertificateAvailable');
   control.value = existing === true ? 'available' : existing === false ? 'missing' : 'unknown';
   return control;
  };
  const transcript = availability('transcript', t.transcriptField);
  const certificate = availability('certificate', t.certificateField);

  const marks = el('fieldset', form); marks.className = 'academic-fieldset';
  el('legend', marks, t.marks);
  const marksRow = el('div', marks); marksRow.className = 'academic-date-row';
  const score = field(marksRow, 'academic-score', t.score, 'number'); score.step = 'any'; score.min = '0';
  const scale = field(marksRow, 'academic-scale', t.scale, 'number'); scale.step = 'any'; scale.min = '1';
  const existingScore = current('academicScore');
  score.value = existingScore?.score ?? ''; scale.value = existingScore?.scale ?? '';

  const consentWrap = el('div', form); consentWrap.className = 'academic-consent';
  const consent = el('input', consentWrap); consent.type = 'checkbox'; consent.id = 'academic-profile-consent';
  const consentLabel = el('label', consentWrap, t.consent); consentLabel.htmlFor = consent.id;
  const actions = el('div', form); actions.className = 'academic-actions';
  const save = el('button', actions, t.save); save.type = 'submit'; save.className = 'primary-link';
  const status = el('p', form); status.className = 'academic-notice'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');

  const yearValue = (year, calendar) => year.value.trim() ? {year: Number(year.value), calendar: calendar.value} : null;
  function valuesForSave() {
   // Every qualification here belongs to the Afghan system the reviewed
   // interpretation covers; a different country must not be recorded silently.
   const values = {educationCountry: 'AF'};
   if (credential.value) values.credentialType = credential.value;
   if (institution.value.trim()) values.qualificationInstitution = institution.value.trim();
   if (programme.value.trim()) values.qualificationProgramme = programme.value.trim();
   const from = yearValue(startYear, startCalendar), to = yearValue(endYear, endCalendar);
   if (from) values.started = from;
   if (to) values.ended = to;
   if (completion.value) values.completion = completion.value;
   values.transcriptAvailable = transcript.value === 'available' ? true : transcript.value === 'missing' ? false : null;
   values.graduationCertificateAvailable = certificate.value === 'available' ? true : certificate.value === 'missing' ? false : null;
   if (score.value.trim() || scale.value.trim()) values.academicScore = {score: Number(score.value), scale: Number(scale.value)};
   for (const [key, value] of Object.entries(values)) {
    if (value === null) continue;
    if (!validProfileValue(key, value)) throw Error('Invalid profile value');
   }
   return values;
  }

  form.addEventListener('submit', async event => {
   event.preventDefault();
   if (busy) return;
   if (!consent.checked) { status.textContent = t.consentRequired; consent.setAttribute('aria-invalid', 'true'); consent.focus(); return; }
   consent.removeAttribute('aria-invalid');
   let values;
   try { values = valuesForSave(); } catch { status.textContent = t.invalid; return; }
   if (!Object.keys(values).length) return;
   busy = true; save.disabled = true; status.textContent = t.working;
   try {
    const token = await getInferenceToken();
    const profile = await documentRequest('/api/profile', {token, method: 'PUT', body: {consent: true, values}});
    notice = t.saved;
    document.dispatchEvent(new CustomEvent('bursyar:profile', {detail: profile}));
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
   const [profile, qualification] = await Promise.all([
    documentRequest('/api/profile', {token}),
    documentRequest('/api/qualification', {token})
   ]);
   if (own !== epoch || !root.isConnected) return;
   render(profile && typeof profile === 'object' ? profile : {}, qualification ?? null);
  } catch {
   if (own !== epoch || !root.isConnected) return;
   root.replaceChildren();
   const error = el('p', root, t.unavailable); error.className = 'academic-notice'; error.dataset.state = 'error';
  }
 }

 document.addEventListener('bursyar:identity', () => { notice = ''; void load(); });
 document.addEventListener('bursyar:profile', event => {
  if (epoch === 0) return;
  const profile = event.detail && typeof event.detail === 'object' ? event.detail : {};
  // A profile event carries no server interpretation, so refresh the pair.
  void load();
 });
 void load();
}
