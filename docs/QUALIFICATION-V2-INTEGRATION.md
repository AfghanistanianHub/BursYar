# Qualification V2 integration

Intelligence owns the validation, deterministic interpretation and guidance codes. Freebuff owns forms, document review, persistence and synchronization. Send the existing profile endpoint optional fields qualificationInstitution, qualificationProgramme and graduationCertificateAvailable alongside educationCountry, credentialType, completion, started, ended, transcriptAvailable and academicScore. Boolean false means reported missing; omit an unknown field or send null to clear it. Dates retain declared calendar and year. Academic marks use score and scale and are not converted.

Read assessment.qualification when present. contractVersion 2 exposes classification, reported completion, source calendar, institution, programme, document availability, original numeric scale, conflict field keys, evidence claim IDs and review status. Resolve claim IDs only inside the signed-in student's evidence reader. Evidence marked used=false is context for review. Display equivalency=unknown independently of classification. A student correction should use the existing review flow, retaining the source claim and attribution. Freebuff should bind qualificationActions to the durable plan after review, using stable codes and no second store. Scope any recognition decision, translation request or alternative to the receiving programme and intake. Request confirmation rather than offering an unverified substitute.

For the student view, place the reported value beside its claim and source. Use a jump to the source and back on narrow screens. Show both calendar names when they differ, and keep unresolved evidence visible when a correction is saved. These are integration requirements awaiting rendered verification.

## Reference cases for qualified semantic review

| Case | English | Dari | Pashto |
| --- | --- | --- | --- |
| Interrupted study | Studies were interrupted. No degree award has been established. | تحصیل ناتمام مانده است. دریافت مدرک تحصیلی هنوز ثابت نشده است. | زده کړې نیمګړې پاتې شوې دي. د تحصیلي سند ترلاسه کول لا نه دي ثابت شوي. |
| Missing transcript | A transcript is missing. Ask admissions which evidence it can accept. | کارنامهٔ تحصیلی در دسترس نیست. از بخش پذیرش بپرسید کدام سند را می‌پذیرد. | د نمرو رسمي سند نشته. د داخلې له څانګې وپوښتئ چې کوم سند منلی شي. |
| Uncertain recognition | The receiving institution has yet to confirm recognition. | مؤسسهٔ پذیرنده هنوز اعتبار این مدرک را برای پذیرش تأیید نکرده است. | منونکې ادارې لا د داخلې لپاره د دې سند اعتبار نه دی تایید کړی. |

Ask reviewers to independently restate whether an award is confirmed, what document is missing, which institution decides, and when the student can reassess. Record any change in certainty, actor or required action as a semantic error. These fixtures are draft reference translations and require qualified review in both languages.

## Official sources

- [Nuffic secondary vocational education](https://www.nuffic.nl/en/education-systems/afghanistan/secondary-vocational-education) documents multiple Class 14 routes. Classification stays separate from receiving-institution recognition.
- [Oxford Afghan women’s master’s award](https://www.ox.ac.uk/news/2026-10-12-new-scholarship-to-support-afghan-women-to-study-at-oxford) describes an eligible master’s offer, Afghan descent scope, fees, living stipend and pre-travel grant. The announcement does not establish a filing deadline or complete course criteria. The catalog record remains partial.
- [UBC Vantage One](https://you.ubc.ca/financial-planning/scholarships-awards-international-students/international-scholars/) and [University of the People’s Afghan Women’s Scholarship Fund](https://www.uopeople.edu/tuition-free/scholarships/afghan-womens-scholarship-fund/) are research leads for bridging and remote study. Confirm current intake availability and full requirements before enabling eligibility assessment.
