// Trilingual UI copy for BursYar Research Studio (EN, FA, PS).
// Stored separately from Admin Studio terms. Dari and Pashto are written
// separately; native language review is still required before release.
const part1 = `
workspace_switch|Switch workspace|تغییر فضای کاری|کاري ساحه بدلول
workspace_research|Research Studio|استودیوی تحقیق|څېړنیز سټوډیو
workspace_admin|Admin Studio|استودیوی مدیریت|د مدیریت سټوډیو
role_owner|Owner|مالک|مالک
role_researcher|Researcher|پژوهشگر|څېړونکی
role_lead|Verification Lead|سرپرست تصدیق|د تصدیق مشر
nav_dashboard|Dashboard|داشبورد|ډشبورډ
nav_tasks|My Tasks|وظایف من|زما دندې
nav_discover|Discover Scholarships|کشف بورسیه‌ها|د بورسونو موندنه
nav_database|Scholarship Database|بانک معلومات بورسیه‌ها|د بورسونو ډیټابیس
nav_queue|Verification Queue|صف بررسی|د تایید قطار
nav_sources|Research Sources|منابع تحقیق|څېړنیزې سرچینې
nav_assistant|AI Research Assistant|دستیار تحقیق هوش مصنوعی|د څېړنې مصنوعي مرستندوی
nav_messages|Messages and Feedback|پیام‌ها و بازخورد|پیغامونه او نظرونه
nav_reports|Reports|گزارش‌ها|راپورونه
nav_guidelines|Research Guidelines|رهنمودهای تحقیق|د څېړنې لارښوونې
state_discovered|Discovered|کشف‌شده|موندل شوی
state_draft|Draft|پیش‌نویس|مسوده
state_verification|Verification|بررسی|تایید
state_submitted|Submitted for review|ثبت‌شده برای بازبینی|د بیاکتنې لپاره سپارل شوی
state_changes_requested|Changes requested|تغییرات خواسته‌شده|بدلونونه غوښتل شوي
state_approved|Approved|تأییدشده|تصویب شوی
state_published|Published|منتشرشده|خپور شوی
state_reverification|Reverification|بررسی مجدد|بیا تایید
state_archived|Archived|بایگانی‌شده|آرشیف شوی
task_assigned|Assigned|سپرده‌شده|سپارل شوی
task_in_progress|In progress|در حال انجام|په جریان کې
task_submitted|Submitted|ثبت‌شده|سپارل شوی
task_changes_requested|Changes requested|تغییرات خواسته‌شده|بدلونونه غوښتل شوي
task_approved|Approved|تأییدشده|تصویب شوی
task_completed|Completed|تکمیل‌شده|بشپړ شوی
priority_low|Low|کم|ټیټ
priority_normal|Normal|عادی|نورمال
priority_high|High|زیاد|لوړ
priority_urgent|Urgent|فوری|بیړنی
task_type_scholarship_research|Scholarship research|تحقیق بورسیه|د بورس څېړنه
task_type_source_recheck|Periodic source recheck|بررسی مجدد دوره‌ای منبع|د سرچینې دوره‌ای بیاکتنه
task_type_general|General task|وظیفه عمومی|عمومي دنده
source_type_university|University|پوهنتون|پوهنتون
source_type_government|Government|دولت|حکومت
source_type_provider|Scholarship provider|ارائه‌کننده بورسیه|بورس ورکوونکی
source_type_institution|Recognised institution|نهاد شناخته‌شده|پېژندل شوی اداره
source_status_pending|Awaiting owner approval|در انتظار تأیید مالک|د مالک تصویب ته په تمه
source_status_approved|Approved official source|منبع رسمی تأییدشده|تصویب شوې رسمي سرچینه
source_status_retired|Retired source|منبع بازنشسته|تقاعد شوې سرچینه
source_fresh|Current check|بررسی تازه|تازه کتنه
source_stale|Recheck needed|نیاز به بررسی مجدد|بیاکتنې ته اړتیا
source_unknown_freshness|No human check yet|هنوز بررسی انسانی نشده|لا انساني کتنه نه ده شوې
level_bachelor|Bachelor|لیسانس|لېسانس
level_master|Master|ماستری|ماسټري
level_phd|PhD|دوکتورا|دوکتورا
level_other|Other|دیگر|نور
funding_full|Fully funded|تمویل کامل|بشپړ تمویل
funding_partial|Partial funding|تمویل جزئی|جزوي تمویل
funding_unknown|Unknown|نامعلوم|نامعلوم
afghan_unreviewed|Unreviewed|بررسی‌نشده|نه کتل شوی
afghan_applicant_eligible|Afghan applicants eligible|متقاضیان افغان واجد شرایط‌اند|افغان غوښتونکي وړ دي
afghan_applicant_restricted|Afghan applicants restricted|متقاضیان افغان محدودند|افغان غوښتونکي محدود دي
req_stated|Stated on source|در منبع ذکر شده|په سرچینه کې ذکر شوی
req_unknown|Unknown|نامعلوم|نامعلوم
name_required_en|English scholarship name is required|نام انگلیسی بورسیه لازم است|د بورس انګلیسي نوم اړین دی
name_required_fa|Dari scholarship name is required|نام دری بورسیه لازم است|د بورس دري نوم اړین دی
name_required_ps|Pashto scholarship name is required|نام پشتو بورسیه لازم است|د بورس پښتو نوم اړین دی
provider_required|Scholarship provider is required|ارائه‌کننده بورسیه لازم است|بورس ورکوونکی اړین دی
institution_required|Institution is required|نهاد لازم است|اداره اړینه ده
country_required|Destination country is required|کشور مقصد لازم است|د مقصد هېواد اړین دی
academic_level_required|Select at least one academic level|دست‌کم یک مقطع را انتخاب کنید|لږ تر لږه یوه کچه وټاکئ
source_evidence_required|Add at least 20 characters of source evidence|دست‌کم ۲۰ حرف شواهد منبع را بنویسید|لږ تر لږه ۲۰ توري د سرچینې شواهد ولیکئ
source_required|Select the official source|منبع رسمی را انتخاب کنید|رسمي سرچینه وټاکئ
source_missing|The linked source is not available|منبع پیوندشده در دسترس نیست|تړلې سرچینه شتون نه لري
source_retired|The linked source was retired|منبع پیوندشده بازنشسته شد|تړلې سرچینه تقاعد شوه
source_not_approved|The source needs owner approval first|منبع نخست به تأیید مالک نیاز دارد|سرچینه لومړی د مالک تصویب ته اړتیا لري
source_stale|The source check is out of date. Log a new human source check.|بررسی منبع کهنه است. بررسی انسانی تازه ثبت کنید.|د سرچینې کتنه زړه ده. نوې انساني کتنه ثبت کړئ.
source_url_mismatch|Official URL does not match the linked source|نشانی رسمی با منبع پیوندشده نمی‌خواند|رسمي لینک له تړلې سرچینې سره سمون نه لري
source_provider_mismatch|Provider must match the source registry|ارائه‌کننده باید با ثبت منبع یکسان باشد|برابروونکی باید له سرچینې ثبت سره سم وي
official_url_required|Official source URL is required|نشانی رسمی منبع لازم است|رسمي سرچینې لینک اړین دی
requirement_unknown|Marked unknown. Keep it unknown if the source does not state it.|نامعلوم علامت‌گذاری شده. اگر منبع چیزی نمی‌گوید، نامعلوم بماند.|نامعلوم په نښه شوی. که سرچینه یې نه وايي، نامعلوم پاتې شي.
evidence_source_required|Link this requirement to a source|این شرط را به یک منبع پیوند دهید|دا شرط له یوې سرچینې سره وتړئ
evidence_source_missing|The evidence source is not available|منبع شواهد در دسترس نیست|د شواهدو سرچینه شتون نه لري
evidence_source_retired|The evidence source was retired|منبع شواهد بازنشسته شد|د شواهدو سرچینه تقاعد شوه
evidence_source_not_approved|The evidence source needs owner approval|منبع شواهد به تأیید مالک نیاز دارد|د شواهدو سرچینه د مالک تصویب ته اړتیا لري
evidence_source_stale|The evidence source needs a fresh human check|منبع شواهد به بررسی انسانی تازه نیاز دارد|د شواهدو سرچینه نوې انساني کتنې ته اړتیا لري
evidence_excerpt_required|Add the exact source excerpt (at least 8 characters)|نقل‌قول دقیق منبع را بنویسید (دست‌کم ۸ حرف)|د سرچینې دقیق اقتباس ولیکئ (لږ تر لږه ۸ توري)
conflict_funding|Possible funding conflict in the wording. Review the source sentence.|تضاد احتمالی در متن تمویل. جمله منبع را مرور کنید.|په تمویل عبارت کې شونې ټکر. د سرچینې جمله وګورئ.
conflict_language|Possible language requirement conflict. Review the source sentence.|تضاد احتمالی در شرط زبان. جمله منبع را مرور کنید.|د ژبې شرط کې شونې ټکر. د سرچینې جمله وګورئ.
conflict_age|Possible age restriction conflict. Review the source sentence.|تضاد احتمالی در محدودیت سن. جمله منبع را مرور کنید.|د عمر محدودیت کې شونې ټکر. د سرچینې جمله وګورئ.
conflict_afghan_eligibility|Afghan eligibility may conflict with applicant restrictions|شرط افغان‌ها ممکن با محدودیت‌های متقاضیان تضاد داشته باشد|د افغانانو وړتیا کېدای شي له غوښتونکو محدودیتونو سره ټکر ولري
deadline_order|Opening date is after closing date|تاریخ آغاز پس از تاریخ ختم است|د پیل نېټه له پای نېټې وروسته ده
opening_date_unknown|Opening date is unknown|تاریخ آغاز نامعلوم است|د پیل نېټه نامعلومه ده
deadline_unknown|Closing date is unknown|تاریخ ختم نامعلوم است|د پای نېټه نامعلومه ده
deadline_required|A stated future closing date is required for approval and publication|برای تأیید و نشر تاریخ ختم آینده لازم است|د تصویب او خپرولو لپاره د راتلونکې پای نېټه اړینه ده
deadline_past|The closing date is in the past|تاریخ ختم گذشته است|د پای نېټه تېره شوې ده
verification_date_required|Add the date you checked the official source|تاریخ بررسی منبع رسمی را بنویسید|هغه نېټه ولیکئ چې رسمي سرچینه مو کتله
verification_date_future|Verification date cannot be in the future|تاریخ بررسی نمی‌تواند در آینده باشد|د کتنې نېټه نه شي راتلونکې کېدلی
verification_date_stale|Verification date is older than 30 days|تاریخ بررسی بیش از ۳۰ روز کهنه است|د کتنې نېټه له ۳۰ ورځو زړه ده
afghan_unreviewed|Afghan applicant eligibility is unreviewed|واجد شرایط بودن متقاضیان افغان بررسی نشده|د افغان غوښتونکو وړتیا نه ده کتل شوې
afghan_evidence_required|Add the exact sentence about Afghan applicants|جمله دقیق درباره متقاضیان افغان را بنویسید|د افغان غوښتونکو په اړه دقیقه جمله ولیکئ
catalog_overlap|The same official URL exists in the approved catalog|همین نشانی رسمی در فهرست تأییدشده موجود است|همدا رسمي لینک په تصویب شوي لړلیک کې شته
duplicate_existing|Another Admin Studio listing already uses this source URL|لیست دیگری در استودیوی مدیریت از همین نشانی استفاده می‌کند|بل د مدیریت سټوډیو لیست همدا سرچینه کاروي
duplicate_published|Another published listing already uses this source URL|لیست منتشرشده دیگری از همین نشانی استفاده می‌کند|بل خپور شوی لیست همدا سرچینه کاروي
duplicate_draft|Another active draft uses this source URL|پیش‌نویس فعال دیگری از همین نشانی استفاده می‌کند|بله فعاله مسوده همدا سرچینه کاروي
published_revision_exists|A published version exists. Changes stay unpublished until a new approval and publication.|نسخه منتشرشده وجود دارد. تغییرات تا تأیید و نشر تازه منتشر نمی‌شوند.|خپره نسخه شته. بدلونونه تر نوي تصویب او خپرولو پورې نه خپرېږي.
human_language_review_required|Dari and Pashto texts still need human language review|متن‌های دری و پشتو به بازبینی انسانی زبان نیاز دارند|دري او پښتو متنونه لا انساني ژبې بیاکتنې ته اړتیا لري
manual_evidence_required|Evidence must come from a human reading of the official source|شواهد باید از خواندن انسانی منبع رسمی بیاید|شواهد باید د رسمي سرچینې انساني لوستنې څخه راځي
`

const part2 = `
f_name|Scholarship name|نام بورسیه|د بورس نوم
f_summary|Public summary|خلاصه عمومی|عامه لنډیز
f_provider|Scholarship provider|ارائه‌کننده بورسیه|بورس ورکوونکی
f_institution|Institution|نهاد|اداره
f_country|Destination country|کشور مقصد|د مقصد هېواد
f_officialUrl|Official source URL|نشانی رسمی منبع|رسمي سرچینې لینک
f_source|Linked source|منبع پیوندشده|تړلې سرچینه
f_academicLevel|Academic level|مقطع تحصیلی|د زده کړې کچه
f_fundingCoverage|Funding coverage|پوشش تمویل|د تمویل پوښښ
f_nationalityRequirements|Nationality requirements|شرایط تابعیت|د تابعیت شرایط
f_residencyRequirements|Residency requirements|شرایط اقامت|د استوګنې شرایط
f_academicRequirements|Academic requirements|شرایط تحصیلی|تعلیمي شرایط
f_languageRequirements|Language requirements|شرایط زبان|د ژبې شرایط
f_ageRestriction|Age restriction|محدودیت سن|د عمر محدودیت
f_requiredDocuments|Required documents|اسناد لازم|اړین اسناد
f_applicationOpens|Application opens|آغاز درخواست|د غوښتنې پیل
f_applicationCloses|Application closes|ختم درخواست|د غوښتنې پای
f_applicationMethod|Application method|روش درخواست|د غوښتنې طریقه
f_applicantRestrictions|Applicant-specific restrictions|محدودیت‌های خاص متقاضیان|د غوښتونکو ځانګړي محدودیتونه
f_afghanEligibility|Afghan applicant eligibility|واجد شرایط بودن متقاضیان افغان|د افغان غوښتونکو وړتیا
f_afghanEligibilityEvidence|Afghan eligibility evidence|شواهد واجد شرایط بودن افغان‌ها|د افغانانو د وړتیا شواهد
f_sourceEvidence|Source evidence|شواهد منبع|د سرچینې شواهد
f_researchNotes|Research notes|یادداشت‌های تحقیق|څېړنیز یادښتونه
f_lastVerificationDate|Last verification date|تاریخ آخرین بررسی|د وروستي تایید نېټه
f_requirementValue|Requirement as stated|شرط همان‌گونه که ذکر شده|شرط لکه څنګه چې ذکر شوی
f_evidence|Exact source excerpt|نقل‌قول دقیق منبع|د سرچینې دقیق اقتباس
f_task_title|Task title|عنوان وظیفه|د دندې سرلیک
f_task_description|Instructions|دستورالعمل‌ها|لارښوونې
f_task_type|Task type|نوع وظیفه|د دندې ډول
f_task_assignee|Assign to researcher UID|سپردن به شناسه پژوهشگر|څېړونکي UID ته سپارل
f_task_priority|Priority|اولویت|لومړیتوب
f_task_due|Optional due date|تاریخ ختم اختیاری|اختیاري پای نېټه
f_task_draft|Linked draft ID|شناسه پیش‌نویس پیوندشده|تړلې مسودې ID
f_task_source|Official source URL|نشانی رسمی منبع|رسمي سرچینې لینک
f_source_url|Official source URL|نشانی رسمی منبع|رسمي سرچینې لینک
f_source_provider|Provider or institution|ارائه‌کننده یا نهاد|برابروونکی یا اداره
f_source_title|Page title|عنوان صفحه|د پاڼې سرلیک
f_source_type|Source type|نوع منبع|د سرچینې ډول
f_source_notes|Why this source is official|چرا این منبع رسمی است|ولې دا سرچینه رسمي ده
f_link_url|Saved link URL|نشانی پیوند ذخیره‌شده|خوندي شوي لینک پته
f_link_label|Link label|برچسب پیوند|د لینک نښه
f_link_note|Link note|یادداشت پیوند|د لینک یادښت
f_comment|Message|پیام|پیغام
f_note|Verification note|یادداشت بررسی|د تایید یادښت
f_researcher_filter|Researcher|پژوهشگر|څېړونکی
f_from|From|از|له
f_to|Until|تا|تر
f_draft_id|Draft ID (optional)|شناسه پیش‌نویس (اختیاری)|مسودې ID (اختیاري)
f_year_note|Unknown stays unknown. Do not invent requirements, dates or amounts.|نامعلوم نامعلوم می‌ماند. شرایط، تاریخ یا مبلغ نسازید.|نامعلوم نامعلوم پاتې کېږي. شرایط، نېټې یا مبالغ مه جوړوئ.
`

const part3 = `
btn_save_draft|Save draft|ذخیره پیش‌نویس|مسوده خوندي کړئ
btn_save_discovered|Save as discovered|ذخیره به‌عنوان کشف‌شده|د موندل شوي په توګه خوندي کړئ
btn_start_research|Start research record|آغاز ثبت تحقیق|څېړنیز ریکارډ پیل کړئ
btn_new_draft|New research draft|پیش‌نویس تحقیقی جدید|نوې څېړنیزه مسوده
btn_new_task|New task|وظیفه جدید|نوې دنده
btn_run_checks|Run verification checks|اجرای بررسی‌های تأیید|د تایید کتنې چلول
btn_verify|Send to verification|ارسال به بررسی|تایید ته لېږل
btn_submit_review|Submit for review|ثبت برای بازبینی|بیاکتنې ته سپارل
btn_request_changes|Request changes|درخواست تغییرات|بدلونونه غوښتل
btn_approve|Approve exact version|تأیید نسخه دقیق|دقیقه نسخه تصویب کړئ
btn_publish|Publish to test edition|نشر در نسخه آزمایشی|ازمایښتي نسخه کې خپرول
btn_archive|Archive record|بایگانی ثبت|ریکارډ آرشیف کړئ
btn_reverify|Request reverification|درخواست بررسی مجدد|بیا تایید غوښتل
btn_add_note|Add verification note|افزودن یادداشت بررسی|د تایید یادښت زیات کړئ
btn_comment|Send message|ارسال پیام|پیغام ولېږئ
btn_acknowledge|Acknowledge|تأیید دریافت|منل
btn_mark_read|Mark as read|علامت‌گذاری به‌عنوان خوانده‌شده|لوستل شوی په نښه کړئ
btn_approve_source|Approve source|تأیید منبع|سرچینه تصویب کړئ
btn_retire_source|Retire source|بازنشسته کردن منبع|سرچینه تقاعد کړئ
btn_log_source_check|Log human source check|ثبت بررسی انسانی منبع|انساني سرچینه کتنه ثبت کړئ
btn_save_link|Save link|ذخیره پیوند|لینک خوندي کړئ
btn_delete|Delete|حذف|ړنګول
btn_search|Search catalog|جستجو در فهرست|په لړلیک کې لټون
btn_save_task|Create task|ایجاد وظیفه|دنده جوړه کړئ
btn_start_task|Start|آغاز|پیل
btn_submit_task|Submit task|ثبت وظیفه|دنده وسپارئ
btn_approve_task|Approve task|تأیید وظیفه|دنده تصویب کړئ
btn_return_task|Return with feedback|بازگرداندن با بازخورد|له نظر سره بېرته لېږل
btn_complete_task|Complete task|تکمیل وظیفه|دنده بشپړه کړئ
btn_open|Open|باز کردن|خلاصول
btn_back|Back to list|بازگشت به فهرست|لړلیک ته بېرته
btn_refresh|Refresh|تازه‌سازی|تازه کول
btn_switch_workspace|Open Admin Studio|باز کردن استودیوی مدیریت|د مدیریت سټوډیو خلاصول
btn_switch_research|Open Research Studio|باز کردن استودیوی تحقیق|څېړنیز سټوډیو خلاصول
label_unknown|Unknown|نامعلوم|نامعلوم
label_unknown_explain|Unknown field: leave the value empty and mark why in notes|فیلد نامعلوم: مقدار را خالی بگذارید و دلیل را در یادداشت بنویسید|نامعلوم ساحه: ارزښت تش پرېږدئ او دلیل یې په یادښتونو کې ولیکئ
label_stated|Stated|ذکرشده|ذکر شوی
label_existing|Existing source|منبع موجود|شته سرچینه
label_catalog_source|Approved catalog source|منبع تأییدشده فهرست|تصویب شوې لړلیک سرچینه
label_custom_source|Research source|منبع تحقیقی|څېړنیزه سرچینه
label_select_placeholder|Select an option|یک گزینه انتخاب کنید|یو انتخاب وټاکئ
label_editor|Research editor|ویرایشگر تحقیق|څېړنیز سمونګر
label_workbench|Verification workbench|میز کار تأیید|د تایید کاري مېز
label_review_history|Review history|تاریخچه بازبینی|د بیاکتنې تاریخچه
label_version_history|Version history|تاریخچه نسخه‌ها|د نسخو تاریخچه
label_checks|Verification checks|بررسی‌های تأیید|د تایید کتنې
label_publish_checks|Publication checks|بررسی‌های نشر|د خپرولو کتنې
label_manual_notes|Manual verification notes|یادداشت‌های دستی تأیید|لاسي تایید یادښتونه
label_no_notes|No verification notes yet|هنوز یادداشت تأییدی نیست|لا د تایید یادښتونه نشته
label_submission_timeline|Submission and review events|رویدادهای ثبت و بازبینی|د سپارنې او بیاکتنې پېښې
label_source_evidence|Source evidence|شواهد منبع|د سرچینې شواهد
label_quality|Evidence quality|کیفیت شواهد|د شواهدو کیفیت
label_evidence_coverage|Evidence coverage|پوشش شواهد|د شواهدو پوښښ
label_weekly|This week|این هفته|دا اونۍ
label_monthly|This month|این ماه|دا میاشت
label_custom_range|Custom range|بازه دلخواه|ځانګړی موده
label_all_researchers|All researchers|همه پژوهشگران|ټول څېړونکي
label_own_report_only|You can see your own report only|شما فقط گزارش خود را می‌بینید|تاسو یوازې خپل راپور ګورئ
label_unread|Unread|خوانده‌نشده|نه لوستل شوی
label_acknowledged|Acknowledged|تأیید دریافت شد|منل شوی
label_ack_needed|Acknowledgment requested|تأیید دریافت لازم است|منل غوښتل شوي
label_threads|Conversations|گفتگوها|خبرې اترې
label_messages|Messages|پیام‌ها|پیغامونه
label_no_messages|No messages in this conversation yet|هنوز پیامی در این گفتگو نیست|په دې خبرو اترو کې لا پیغامونه نشته
label_my_tasks|Assigned tasks|وظایف سپرده‌شده|سپارل شوې دندې
label_no_tasks|No tasks assigned yet. The owner will assign work here.|هنوز وظیفه‌ای سپرده نشده. مالک در اینجا کار می‌سپارد.|لا دنده نه ده سپارل شوې. مالک به دلته کار وسپاري.
label_no_drafts|No research drafts yet. Start from Discover Scholarships.|هنوز پیش‌نویس تحقیقی نیست. از کشف بورسیه‌ها آغاز کنید.|لا څېړنیزې مسودې نشته. له بورسونو موندنې پیل وکړئ.
label_no_queue|Nothing is waiting in this queue. Check the next section or refresh.|چیزی در این صف در انتظار نیست. بخش بعدی را ببینید یا تازه کنید.|په دې قطار کې څه تمه نه کوي. بله برخه وګورئ یا تازه یې کړئ.
label_no_sources|No sources match this view yet. Add an official source URL to begin.|هنوز منبعی در این نما نیست. برای شروع نشانی رسمی منبع را اضافه کنید.|لا په دې نما کې سرچینه نشته. د پیل لپاره رسمي سرچینه لینک زیات کړئ.
label_no_feedback|No feedback from the owner yet. Submit a draft to request review.|هنوز بازخوردی از مالک نیست. برای درخواست بازبینی پیش‌نویس را ثبت کنید.|لا له مالک څخه نظر نه دی راغلی. د بیاکتنې غوښتنې لپاره مسوده وسپارئ.
label_no_deadlines|No upcoming deadlines in your records.|هیچ مهلت آینده در سوابق شما نیست.|په خپلو ریکارډونو کې راتلونکې نېټې نشته.
label_no_publications|No published research records yet.|هنوز ثبت منتشرشده تحقیقی نیست.|لا خپور شوی څېړنیز ریکارډ نشته.
label_no_report_data|No recorded activity in this range. Choose another range.|در این بازه فعالیتی ثبت نشده. بازه دیگری انتخاب کنید.|په دې موده کې فعالیت نه دی ثبت شوی. بله موده وټاکئ.
label_ai_unavailable_title|AI assistance is unavailable in this isolated Studio|کمک هوش مصنوعی در این استودیوی جداگانه در دسترس نیست|په دې جلا سټوډیو کې د مصنوعي ځیرکتیا مرسته نشته
label_ai_unavailable_body|No approved AI provider is configured. No draft, source text or internal data is sent anywhere. The manual research, verification and review workflow is fully available.|هیچ ارائه‌کننده تأییدشده هوش مصنوعی تنظیم نشده. هیچ پیش‌نویس، متن منبع یا معلومات داخلی جایی فرستاده نمی‌شود. روند دستی تحقیق، تأیید و بازبینی کاملاً در دسترس است.|تصویب شوی د مصنوعي ځیرکتیا برابروونکی نه دی ټاکل شوی. هېڅ مسوده، سرچینه متن یا داخلي معلومات هېڅ چېرې نه لېږل کېږي. لاسي څېړنه، تایید او بیاکتنه په بشپړه توګه شتون لري.
label_ai_planned|Planned optional assistance (disabled until an approved provider exists)|کمک‌های اختیاری برنامه‌ریزی‌شده (تا وجود ارائه‌کننده تأییدشده غیرفعال)|پلان شوې اختیاري مرستې (تر تصویب شوي برابروونکي پورې ناتوانه)
label_ai_rule|AI output would always be a suggestion. A human must read the official source before any evidence is saved.|خروجی هوش مصنوعی همیشه پیشنهاد است. پیش از ذخیره هر شاهدی، انسان باید منبع رسمی را بخواند.|د مصنوعي ځیرکتیا تولید به همېشه وړاندیز وي. تر هغه چې شواهد خوندي شي، انسان باید رسمي سرچینه ولولي.
ai_summary|Summarise official scholarship information|خلاصه‌سازی معلومات رسمی بورسیه|د رسمي بورسي معلوماتو لنډیز
ai_extract|Extract structured requirements|استخراج شرایط ساخت‌یافته|ساختمان شوي شرایط راایستل
ai_compare|Compare official sources|مقایسه منابع رسمی|رسمي سرچینو پرتله کول
ai_translate|Translate public scholarship information|ترجمه معلومات عمومی بورسیه|د عامه بورسي معلوماتو ژباړه
ai_missing|Identify missing information|شناسایی معلومات ناقص|نیمګړو معلوماتو پېژندنه
ai_conflicts|Detect contradictory requirements|شناسایی شرایط متناقض|متضادو شرایطو موندنه
ai_questions|Suggest further verification questions|پیشنهاد پرسش‌های بیشتر برای تأیید|د نور تایید لپاره پوښتنې وړاندیزول
guidelines_intro|Read these guidelines before you research. They explain official sources, deadlines, Afghan eligibility, privacy and the approval workflow.|پیش از تحقیق این رهنمودها را بخوانید. آن‌ها منابع رسمی، مهلت‌ها، واجد شرایط بودن افغان‌ها، محرمیت و روند تأیید را توضیح می‌دهند.|له څېړنې دمخه دا لارښوونې ولولئ. هغه رسمي سرچینې، وروستنۍ نېټې، د افغانانو وړتیا، محرمیت او تصویب بهیر تشریح کوي.
guidelines_onboarding|New researcher onboarding checklist|چک‌لیست آغاز کار پژوهشگر جدید|د نوي څېړونکي د پیل چک لیست
guidelines_progress|Checklist progress|پیشرفت چک‌لیست|د چک لیست پرمختګ
guidelines_human_review|Dari and Pashto texts need native human review before public release.|متن‌های دری و پشتو پیش از انتشار عمومی به بازبینی انسانی بومی نیاز دارند.|دري او پښتو متنونه تر عامه خپرېدو دمخه بومي انساني بیاکتنې ته اړتیا لري.
guidelines_source_types|Official sources: university, government, scholarship provider or recognised institution pages on https domains.|منابع رسمی: صفحات پوهنتون، دولت، ارائه‌کننده بورسیه یا نهاد شناخته‌شده در دامنه‌های https.|رسمي سرچینې: د پوهنتون، حکومت، بورس ورکوونکي یا پېژندل شوې ادارې پاڼې د https په ډومینونو کې.
report_opportunities|Opportunities researched|فرصت‌های تحقیق‌شده|څېړل شوې فرصتونه
report_drafts|Drafts created|پیش‌نویس‌های ایجادشده|جوړې شوې مسودې
report_reviewed|Submissions reviewed|ثبت‌های بازبینی‌شده|کتل شوې سپارنې
report_approved|Approved research|تحقیق تأییدشده|تصویب شوې څېړنه
report_returned|Returned submissions|ثبت‌های بازگردانده‌شده|بېرته لېږل شوې سپارنې
report_sources|Sources verified|منابع تأییدشده|تایید شوې سرچینې
report_expired|Expired opportunities|فرصت‌های منقضی‌شده|تېرې شوې فرصتونه
report_published|Published records contributed|ثبت‌های منتشرشده مشارکت‌شده|مرسته شوي خپاره ریکارډونه
report_tasks|Outstanding tasks|وظایف باقی‌مانده|پاتې دندې
report_overdue|Overdue|گذشته از مهلت|د نېټې تېر
report_export|Export report JSON|خروجی JSON گزارش|راپور JSON صادرول
report_date_error|Choose a valid date range of at most one year|بازه تاریخ معتبر حداکثر یک سال انتخاب کنید|د یو کال تر څخه لږ معتبره نېټه موده وټاکئ
status_loading|Loading|در حال بارگذاری|پورته کېږي
status_saved|Saved|ذخیره شد|خوندي شو
status_version_conflict|This record changed. Refresh and try again.|این ثبت تغییر کرد. تازه کنید و دوباره تلاش کنید.|دا ریکارډ بدل شو. تازه یې کړئ او بیا هڅه وکړئ.
status_check_failed|Verification found blocking errors. Fix them and run checks again.|تأیید خطاهای بازدارنده یافت. آن‌ها را رفع و دوباره بررسی کنید.|تایید مخنیوي تېروتنې وموندلې. هغه سمې کړئ او بیا یې وګورئ.
status_request_failed|Request failed. Check your access, recent sign-in and values.|درخواست ناکام شد. دسترسی، ورود اخیر و مقادیر را بررسی کنید.|غوښتنه ناکامه شوه. لاسرسی، وروستی ننوتل او ارزښتونه وګورئ.
status_confirm_approve_source|Approve this official source? Only approve official pages you verified.|این منبع رسمی تأیید شود؟ فقط صفحات رسمی بررسی‌شده را تأیید کنید.|دا رسمي سرچینه تصویب شي؟ یوازې هغه رسمي پاڼې تصویب کړئ چې تایید کړې مو دي.
status_confirm_publish|Publish this approved version to the local test edition?|این نسخه تأییدشده در نسخه آزمایشی محلی منتشر شود؟|دا تصویب شوې نسخه په ځایي ازمایښتي نسخه کې خپره شي؟
status_confirm_approve|Confirm that you checked the official source and all three languages?|تأیید می‌کنید که منبع رسمی و هر سه زبان را بررسی کرده‌اید؟|تایید کړئ چې رسمي سرچینه او درې واړه ژبې مو کتلي دي؟
status_confirm_languages|Confirm that a human reviewed the Dari and Pashto texts?|تأیید می‌کنید که انسان متن‌های دری و پشتو را بررسی کرده است؟|تایید کړئ چې انسان دري او پښتو متنونه کتلي دي؟
`

const part4 = `
deadline_all|All deadlines|همه مهلت‌ها|ټولې وروستنۍ نېټې
deadline_upcoming|Upcoming deadlines|مهلت‌های آینده|راتلونکې وروستنۍ نېټې
deadline_past|Past deadlines|مهلت‌های گذشته|تېرې وروستنۍ نېټې
deadline_unknown|Unknown deadline|مهلت نامعلوم|نامعلومه نېټه
label_all_drafts|All research drafts|همه پیش‌نویس‌های تحقیقی|ټولې څېړنیزې مسودې
label_my_drafts|Research drafts|پیش‌نویس‌های تحقیقی|څېړنیزې مسودې
label_published_records|Published records|ثبت‌های منتشرشده|خپاره شوي ریکارډونه
label_manual_source|Add an official source manually|افزودن دستی منبع رسمی|رسمي سرچینه په لاسي ډول زیاتول
label_search_results|Catalog results|نتایج فهرست|د لړلیک پایلې
label_no_catalog|No approved catalog rows match these filters. Change the filters or add an official source URL.|هیچ ردیف تأییدشده فهرست با این فیلترها نمی‌خواند. فیلترها را تغییر دهید یا نشانی منبع رسمی را اضافه کنید.|هېڅ تصویب شوی لړلیک ردیف له دې فلټرونو سره سمون نه لري. فلټرونه بدل کړئ یا رسمي سرچینه لینک زیات کړئ.
label_no_threads|No conversations yet. Submit a draft or assign a task to start one.|هنوز گفتگویی نیست. برای شروع پیش‌نویس ثبت کنید یا وظیفه بسپارید.|لا خبرې اترې نشته. د پیل لپاره مسوده وسپارئ یا دنده وسپارئ.
label_verification_hint|Enter the date you last read the official source. It must be within 30 days.|تاریخی را بنویسید که آخرین بار منبع رسمی را خوانده‌اید. باید در ۳۰ روز گذشته باشد.|هغه نېټه ولیکئ چې وروستی ځل رسمي سرچینه مو لوستې وه. باید په ۳۰ ورځو کې وي.
label_saved_links|Saved research links|پیوندهای ذخیره‌شده تحقیق|خوندي شوي څېړنیز لینکونه
label_no_links|No saved links yet. Save a public official link for later reading.|هنوز پیوند ذخیره‌شده نیست. یک پیوند رسمی عمومی برای مطالعه بعدی ذخیره کنید.|لا خوندي لینک نشته. د وروسته لوستلو لپاره یو عام رسمي لینک خوندي کړئ.
label_source_registry|Official source registry|ثبت منابع رسمی|د رسمي سرچینو ثبت
label_apply|Update report|به‌روزرسانی گزارش|راپور تازه کول
label_preview_version|Preview version|پیش‌نمایش نسخه|نسخه مخکتنه
msg_comment|Comment|نظر|نظر
msg_feedback|Owner feedback|بازخورد مالک|د مالک نظر
msg_correction|Correction request|درخواست اصلاح|د سمون غوښتنه
msg_notification|Notification|اطلاعیه|خبرتیا
severity_error|Blocking error|خطای بازدارنده|مخنیوونکې تېروتنه
severity_warning|Review warning|هشدار بازبینی|د بیاکتنې خبرداری
severity_info|Note|یادداشت|یادښت
status_confirm_archive|Archive this published record? History is kept and the listing leaves the test edition.|این ثبت منتشرشده بایگانی شود؟ تاریخچه می‌ماند و لیست از نسخه آزمایشی خارج می‌شود.|دا خپور شوی ریکارډ آرشیف شي؟ تاریخچه پاتې کېږي او لیست له ازمایښتي نسخې وځي.
btn_preview|Preview|پیش‌نمایش|مخکتنه
btn_details|Open|باز کردن|خلاصول
notify_draft_submitted|Draft submitted for owner review|پیش‌نویس برای بازبینی مالک ثبت شد|مسوده د مالک بیاکتنې ته وسپارل شوه
notify_draft_approved|Draft approved by the owner|پیش‌نویس توسط مالک تأیید شد|مسوده د مالک لخوا تصویب شوه
notify_draft_published|Published to the local test edition|در نسخه آزمایشی محلی منتشر شد|په ځایي ازمایښتي نسخه کې خپره شوه
notify_draft_archived|Record archived|ثبت بایگانی شد|ریکارډ آرشیف شو
notify_reverify_requested|Reverification requested by the owner|مالک بررسی مجدد را درخواست کرد|مالک بیا تایید وغوښت
notify_task_assigned|A new task was assigned to you|وظیفه جدیدی به شما سپرده شد|نوې دنده تاسو ته وسپارل شوه
notify_task_submitted|Task submitted for owner review|وظیفه برای بازبینی مالک ثبت شد|دنده د مالک بیاکتنې ته وسپارل شوه
notify_task_approved|Task approved|وظیفه تأیید شد|دنده تصویب شوه
notify_task_completed|Task completed|وظیفه تکمیل شد|دنده بشپړه شوه
btn_add_source|Add official source|افزودن منبع رسمی|رسمي سرچینه زیاتول
btn_add_link|Save research link|ذخیره پیوند تحقیق|څېړنیز لینک خوندي کړئ
lang_en|English|انگلیسی|انګلیسي
lang_fa|Dari|دری|دري
lang_ps|Pashto|پشتو|پښتو
label_requirements|Eligibility requirements and evidence|شرایط و شواهد|شرایط او شواهد
label_edit_draft|Edit draft|ویرایش پیش‌نویس|مسوده سمول
label_save_discovered_hint|Save the basic page first, then complete the requirements before verification.|نخست صفحه پایه را ذخیره کنید، سپس پیش از تأیید شرایط را کامل کنید.|لومړی بنسټیزه پاڼه خوندي کړئ، بیا د تایید دمخه شرایط بشپړ کړئ.
logout|Sign out|خروج|وتل
search|Search|جستجو|لټون
dash_awaitingReview|Awaiting review|در انتظار بازبینی|د بیاکتنې په تمه
dash_readyToPublish|Ready to publish|آماده برای نشر|د خپرولو لپاره چمتو
dash_openTasks|Open tasks|وظایف باز|خلاصې دندې
dash_pendingSources|Pending sources|منابع در انتظار|په تمه سرچینې
dash_sourcesNeedReverification|Sources needing a fresh check|منابع نیازمند بررسی تازه|تازه کتنې ته اړمنې سرچینې
dash_published|Published records|سوابق منتشرشده|خپرې شوې لیکنې
dash_drafts|Active drafts|پیش‌نویس‌های فعال|فعالې مسودې
dash_recentFeedback|Unread feedback and messages|بازخورد و پیام‌های خوانده‌نشده|نه لوستل شوي نظرونه او پیامونه
dash_assignedTasks|Assigned tasks|وظایف سپرده‌شده|سپارل شوې دندې
dash_completedResearch|Approved or published research|تحقیق تأییدشده یا منتشرشده|تصویب یا خپره شوې څېړنه
dash_returned|Returned for changes|بازگردانده‌شده برای اصلاح|د بدلون لپاره بېرته راستانه شوې
dash_upcomingDeadlines|Upcoming deadlines|مهلت‌های پیش‌رو|راتلونکې وروستنۍ نېټې
dash_recentActivity|Recent activity|فعالیت‌های اخیر|وروستي فعالیتونه
dash_onboarding|Onboarding checklist|فهرست آغاز به کار|د پیل چک لیست
record_invalid|The publication validator rejected the converted record. Shorten requirement values so the record stays within 2,000 characters.|بازبین نشر سند تبدیل‌شده را رد کرد. متن شرایط را کوتاه کنید تا سند در حد ۲۰۰۰ حرف بماند.|د خپرېدو تصدیق کوونکي بدل شوی ریکارډ رد کړ. د شرایطو متن لنډ کړئ تر څو ریکارډ په ۲۰۰۰ تورو کې پاتې شي.
reason_provider_not_configured|No approved AI provider is configured.|هیچ ارائه‌کنندهٔ تأییدشدهٔ هوش مصنوعی تنظیم نشده است.|هیڅ تصویب شوی د مصنوعي ځیرکتیا برابرونکی نه دی ټاکل شوی.
act_create|Created|ایجاد شد|جوړ شو
act_discover|Discovered|کشف شد|و موندل شو
act_save|Saved|ذخیره شد|خوندي شو
act_revise|Revised|اصلاح شد|سم شو
act_verify|Sent to verification|به بررسی فرستاده شد|تایید ته واستول شو
act_submit|Submitted for review|برای بازبینی ثبت شد|د بیاکتنې لپاره وسپارل شو
act_request_changes|Changes requested|تغییرات خواسته شد|بدلونونه وغوښتل شول
act_approve|Approved|تأیید شد|تصویب شو
act_publish|Published|منتشر شد|خپور شو
act_reverify|Reverification requested|بررسی مجدد خواسته شد|بیا تایید وغوښتل شو
act_archive|Archived|بایگانی شد|آرشیف شو
act_note|Note added|یادداشت افزوده شد|یادښت زیات شو
act_source_submit|Source submitted|منبع ثبت شد|سرچینه وسپارل شوه
act_source_approve|Source approved|منبع تأیید شد|سرچینه تصویب شوه
act_source_retire|Source retired|منبع بازنشسته شد|سرچینه تقاعد شوه
act_source_check|Source checked|منبع بررسی شد|سرچینه وکتل شوه
act_link_save|Link saved|پیوند ذخیره شد|لینک خوندي شو
act_link_delete|Link deleted|پیوند حذف شد|لینک ړنګ شو
act_comment|Comment added|نظر افزوده شد|تبصره زیاته شوه
act_acknowledge|Feedback acknowledged|بازخورد تأیید شد|نظر ومنل شو
act_mark_read|Thread marked as read|گفتگو خوانده شد|خبرې اترې لوستل شوې
act_task_create|Task created|وظیفه ایجاد شد|دنده جوړه شوه
act_task_start|Task started|وظیفه آغاز شد|دنده پیل شوه
act_task_submit|Task submitted|وظیفه ثبت شد|دنده وسپارل شوه
act_task_approve|Task approved|وظیفه تأیید شد|دنده تصویب شوه
act_task_request_changes|Task returned for changes|وظیفه برای اصلاح بازگردانده شد|دنده د بدلون لپاره بېرته راستانه شوه
act_task_complete|Task completed|وظیفه تکمیل شد|دنده بشپړه شوه
`

export const researchCopy = Object.fromEntries(
  (part1 + part2 + part3 + part4)
    .split('\n')
    .filter((line) => line.trim())
    .map((row) => {
      const [key, ...values] = row.split('|')
      return [key, values]
    }),
)

export const checkCodes = [
  'name_required_en',
  'name_required_fa',
  'name_required_ps',
  'provider_required',
  'institution_required',
  'country_required',
  'academic_level_required',
  'source_evidence_required',
  'source_required',
  'source_missing',
  'source_retired',
  'source_not_approved',
  'source_stale',
  'source_url_mismatch',
  'source_provider_mismatch',
  'official_url_required',
  'requirement_unknown',
  'evidence_source_required',
  'evidence_source_missing',
  'evidence_source_retired',
  'evidence_source_not_approved',
  'evidence_source_stale',
  'evidence_excerpt_required',
  'conflict_funding',
  'conflict_language',
  'conflict_age',
  'conflict_afghan_eligibility',
  'deadline_order',
  'opening_date_unknown',
  'deadline_unknown',
  'deadline_required',
  'deadline_past',
  'verification_date_required',
  'verification_date_future',
  'verification_date_stale',
  'afghan_unreviewed',
  'afghan_evidence_required',
  'catalog_overlap',
  'duplicate_existing',
  'duplicate_published',
  'duplicate_draft',
  'published_revision_exists',
  'human_language_review_required',
  'manual_evidence_required',
]

export const researchTermKeys = [
  ...Object.keys(researchCopy),
  ...checkCodes,
]
