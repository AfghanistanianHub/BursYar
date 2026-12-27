# Dari and Pashto messages waiting for review

**Status: UNREVIEWED.** No fluent speaker has approved these. They were written
with machine help and checked only for terms used elsewhere in the app, layout
and reading direction. A fluent reviewer should fill in each decision with
"approve" or a correction, and add their name and the date here:

Reviewer: ____________ Dari: ____________ Pashto: ____________ Date: ____________

What was checked automatically: every message exists in all three languages,
`{pages}` is kept, and Dari and Pashto screens read right to left without
overflow at 320, 360 and 1280 pixels (`test:mission40-browser` and the audit's
accessibility script). None of that shows that the wording is right.

## Please look at these first

A mistake here could mislead a student.

1. `interrupted` and `cancelledKept`: it must be clear that **nothing is saved**.
2. `cancelledKept` and `extractionInterrupted`: the listed pages are the ones **not** read.
3. `compareNumbers`: a wrong digit can **look right**, so every number must be compared.
4. `typeHere`: the text is recorded as the student's **own** transcription.
5. `interrupted` quotes the name of the low-memory choice. It must match `memoryLow`.

## The two messages added in Mission 39

### `loadingReader`

Shown while the text reader downloads.

| | |
| --- | --- |
| English | Loading the text reader… On a slow connection this can take a few minutes. |
| Dari | ابزار متن‌خوانی در حال بارگذاری است… با اینترنت کند ممکن است چند دقیقه طول بکشد. |
| Pashto | متن لوستونکی راځي… په ورو انټرنېټ کې ښايي څو دقیقې ونیسي. |
| Reviewer decision | |

### `extractionInterrupted`

Shown when reading stops part way. Page numbers replace `{pages}`.

| | |
| --- | --- |
| English | Reading stopped before the whole document was finished. Pages not read: {pages}. The finished pages are below. Save them first, then enter the missing page numbers to read the rest. |
| Dari | خواندن پیش از پایان سند متوقف شد. صفحه‌های خوانده‌نشده: {pages}. صفحه‌های تمام‌شده در پایین آمده‌اند. نخست آن‌ها را ذخیره کنید، سپس شمارهٔ صفحه‌های باقی‌مانده را وارد کنید. |
| Pashto | لوستل د سند له پای ته رسېدو مخکې ودرېدل. نالوستل شوې پاڼې: {pages}. لوستل شوې پاڼې لاندې دي. لومړی هغه وساتئ، بیا د پاتې پاڼو شمېرې ولیکئ. |
| Reviewer decision | |

My reading of these two: the meaning matches the English and no change was made.
In Pashto, "متن لوستونکی راځي" says literally "the text reader is coming"; a
reviewer may prefer a verb for downloading or loading.

## Messages added in Mission 40

### `memoryLegend`

Form, heading of the two choices

| | |
| --- | --- |
| English | Memory use |
| Dari | مصرف حافظه |
| Pashto | د حافظې کارول |
| Reviewer decision | |

### `memoryAuto`

| | |
| --- | --- |
| English | Automatic |
| Dari | خودکار |
| Pashto | خپلکار |
| Reviewer decision | |

### `memoryLow`

| | |
| --- | --- |
| English | Use less memory (older phones, long scans) |
| Dari | حافظهٔ کمتر (تلفن‌های قدیمی، اسکن‌های طولانی) |
| Pashto | لږه حافظه (زاړه ټلیفونونه، اوږده سکنونه) |
| Reviewer decision | |

### `memoryNote`

| | |
| --- | --- |
| English | Pages are drawn smaller to save memory. Very small print may be read less well. |
| Dari | برای صرفه‌جویی در حافظه، صفحه‌ها کوچک‌تر پردازش می‌شوند. نوشته‌های بسیار ریز ممکن است ضعیف‌تر خوانده شوند. |
| Pashto | د حافظې د سپما لپاره پاڼې په کوچنۍ کچه پروسس کېږي. ډېرې وړې لیکنې ښايي کمزورې ولوستل شي. |
| Reviewer decision | |

### `interrupted`

After the browser closed the tab

| | |
| --- | --- |
| English | The last reading stopped before it finished. This device may have run out of memory. Nothing was saved or sent. Choose the file again: “Use less memory” is now selected. You can also read a few pages at a time, or type the text yourself. |
| Dari | خواندن پیشین پیش از پایان متوقف شد. شاید حافظهٔ این دستگاه پر شده باشد. چیزی ذخیره یا فرستاده نشد. فایل را دوباره انتخاب کنید؛ گزینهٔ «حافظهٔ کمتر» اکنون انتخاب شده است. همچنین می‌توانید هر بار چند صفحه را بخوانید یا متن را خودتان بنویسید. |
| Pashto | مخکینی لوستل له پای ته رسېدو مخکې ودرېدل. ښايي د دې وسیلې حافظه ډکه شوې وي. هېڅ شی نه دی ساتل شوی او نه لېږل شوی. فایل بیا وټاکئ؛ د «لږه حافظه» ټاکنه اوس فعاله ده. همداراز کولی شئ هر ځل څو پاڼې ولولئ یا متن پخپله ولیکئ. |
| Reviewer decision | |

### `failed`

Reading failed

| | |
| --- | --- |
| English | This device could not finish reading the document. You can try again with less memory, read a few pages at a time, or type the text yourself. |
| Dari | این دستگاه نتوانست خواندن سند را تمام کند. می‌توانید با حافظهٔ کمتر دوباره تلاش کنید، هر بار چند صفحه را بخوانید یا متن را خودتان بنویسید. |
| Pashto | دې وسیلې د سند لوستل پای ته ونه رسول. کولی شئ په لږه حافظه بیا هڅه وکړئ، هر ځل څو پاڼې ولولئ یا متن پخپله ولیکئ. |
| Reviewer decision | |

### `failedLow`

| | |
| --- | --- |
| English | This device could not finish reading the document, even with less memory. Read a few pages at a time, or type the text yourself. |
| Dari | این دستگاه حتی با حافظهٔ کمتر نتوانست خواندن سند را تمام کند. هر بار چند صفحه را بخوانید یا متن را خودتان بنویسید. |
| Pashto | دې وسیلې حتی په لږه حافظه هم د سند لوستل پای ته ونه رسول. هر ځل څو پاڼې ولولئ یا متن پخپله ولیکئ. |
| Reviewer decision | |

### `downloadFailed`

| | |
| --- | --- |
| English | The text reader could not be downloaded. Check your connection and try again, or type the text yourself. |
| Dari | ابزار خواندن متن دانلود نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید، یا متن را خودتان بنویسید. |
| Pashto | د متن لوستونکی ډاونلوډ نه شو. انټرنېټ وګورئ او بیا هڅه وکړئ، یا متن پخپله ولیکئ. |
| Reviewer decision | |

### `retryLow`

| | |
| --- | --- |
| English | Try again using less memory |
| Dari | تلاش دوباره با حافظهٔ کمتر |
| Pashto | په لږه حافظه بیا هڅه وکړئ |
| Reviewer decision | |

### `typeMyself`

| | |
| --- | --- |
| English | Type the text myself |
| Dari | متن را خودم می‌نویسم |
| Pashto | متن پخپله لیکم |
| Reviewer decision | |

### `typeHere`

| | |
| --- | --- |
| English | Look at your document and type or paste its text below. It is recorded as your own transcription, not as text read from the file. |
| Dari | به سند خود نگاه کنید و متن آن را در کادر زیر بنویسید یا بچسبانید. این متن به‌عنوان رونویسی خودتان ثبت می‌شود، نه متنی که از فایل خوانده شده است. |
| Pashto | خپل سند ته وګورئ او متن یې په لاندې ځای کې ولیکئ یا ونښلوئ. دا ستاسو د لاس لیکنې په توګه ثبتېږي، نه له فایله د لوستل شوي متن په توګه. |
| Reviewer decision | |

### `cancelledKept`

| | |
| --- | --- |
| English | Reading stopped. The pages already read are below, and nothing is saved yet. Pages not read: {pages}. |
| Dari | خواندن متوقف شد. صفحه‌های خوانده‌شده در پایین آمده‌اند و هنوز چیزی ذخیره نشده است. صفحه‌های خوانده‌نشده: {pages}. |
| Pashto | لوستل ودرول شول. لوستل شوې پاڼې لاندې دي او لا هېڅ شی نه دی ساتل شوی. نالوستل شوې پاڼې: {pages}. |
| Reviewer decision | |

### `cancelReprocess`

| | |
| --- | --- |
| English | Stop reprocessing |
| Dari | توقف پردازش دوباره |
| Pashto | بیا پروسس ودروئ |
| Reviewer decision | |

### `reprocessStopped`

| | |
| --- | --- |
| English | Reprocessing stopped. The earlier text of this page is unchanged. |
| Dari | پردازش دوباره متوقف شد. متن پیشین این صفحه تغییر نکرده است. |
| Pashto | بیا پروسس ودرول شو. د دې پاڼې مخکینی متن نه دی بدل شوی. |
| Reviewer decision | |

### `compareNumbers`

| | |
| --- | --- |
| English | This text was read from a picture. A wrong digit can look right, so compare every number with the original page. |
| Dari | این متن از روی تصویر خوانده شده است. رقم نادرست ممکن است درست به نظر برسد؛ پس هر عدد را با صفحهٔ اصلی مقایسه کنید. |
| Pashto | دا متن له انځوره لوستل شوی دی. ناسمه شمېره ښايي سمه ښکاره شي؛ نو هره شمېره له اصلي پاڼې سره پرتله کړئ. |
| Reviewer decision | |

### `factUncertain`

| | |
| --- | --- |
| English | Read from a picture or an unclear line. Compare it with your document. |
| Dari | از روی تصویر یا سطری ناواضح خوانده شده است. آن را با سند خود مقایسه کنید. |
| Pashto | له انځوره یا ناڅرګندې کرښې لوستل شوی. له خپل سند سره یې پرتله کړئ. |
| Reviewer decision | |

### `warnings.numbers_disagree`

| | |
| --- | --- |
| English | Two readings of this page gave different numbers. Check the lines listed below first. |
| Dari | دو بار خواندن این صفحه عددهای متفاوتی داد. نخست سطرهای فهرست‌شده در پایین را بررسی کنید. |
| Pashto | د دې پاڼې دوو لوستنو بېلابېلې شمېرې ورکړې. لومړی لاندې لیست شوې کرښې وګورئ. |
| Reviewer decision | |

### `warnings.numbers_unclear`

| | |
| --- | --- |
| English | Some numbers on this page were hard to read. Check the lines listed below first. |
| Dari | خواندن برخی عددهای این صفحه دشوار بود. نخست سطرهای فهرست‌شده در پایین را بررسی کنید. |
| Pashto | د دې پاڼې د ځینو شمېرو لوستل ستونزمن وو. لومړی لاندې لیست شوې کرښې وګورئ. |
| Reviewer decision | |

### `warnings.missed_lines`

| | |
| --- | --- |
| English | Some printed lines may be missing from this text. Compare it with the original page and add what is missing. |
| Dari | ممکن است برخی سطرهای چاپ‌شده در این متن نیامده باشند. آن را با صفحهٔ اصلی مقایسه کنید و بخش‌های جاافتاده را بیفزایید. |
| Pashto | ښايي ځینې چاپ شوې کرښې په دې متن کې نه وي. له اصلي پاڼې سره یې پرتله کړئ او پاتې برخې ورزیاتې کړئ. |
| Reviewer decision | |

### `shadow`

List of corrections made to a page

| | |
| --- | --- |
| English | shadow removal |
| Dari | حذف سایه |
| Pashto | د سیوري لرې کول |
| Reviewer decision | |

## Messages added in Mission 42 (document OCR language)

The automatic OCR language option (`ocrLanguageAuto`), detection labels and the
manual override controls add 11 rows in `docs/TRANSLATION-REVIEW.json`. They are
listed with their English, Dari and Pashto text in
`docs/mission42/TRANSLATION-REVIEW.md`; all remain pending human review.

## Messages added in Mission 41 (D-15 original-page access)

These six messages were added for accessible page tabs, page enlargement and
the retained original-page preview. They are also rows in
`docs/TRANSLATION-REVIEW.json` (387-row pending registry after Mission 42
remediation: 382 prior rows plus 5 remediation rows) and the Mission 31
worksheets, with **no approval**. Mission 42's 11 OCR-language messages and 5
remediation messages are listed separately in
`docs/mission42/TRANSLATION-REVIEW.md`.

### `reviewEnlarge`

Button that opens the enlarged original page

| | |
| --- | --- |
| English | Enlarge original page |
| Dari | بزرگ‌کردن صفحهٔ اصلی |
| Pashto | اصلي پاڼه لویول |
| Reviewer decision | |

### `reviewEnlargeTitle`

Heading of the enlarged-page dialog

| | |
| --- | --- |
| English | Original page enlarged |
| Dari | صفحهٔ اصلی بزرگ‌شده |
| Pashto | اصلي پاڼه لویه شوې |
| Reviewer decision | |

### `reviewClose`

Button that closes the enlarged-page dialog

| | |
| --- | --- |
| English | Close enlarged page |
| Dari | بستن صفحهٔ بزرگ‌شده |
| Pashto | لویه شوې پاڼه بندول |
| Reviewer decision | |

### `reviewViewPage`

Per-claim button that shows the original page; page number replaces `{page}`

| | |
| --- | --- |
| English | View original page {page} |
| Dari | دیدن صفحهٔ اصلی {page} |
| Pashto | اصلي پاڼه {page} وګورئ |
| Reviewer decision | |

### `reviewTabReview`

Hidden text added to a page tab that needs a check

| | |
| --- | --- |
| English | Needs check |
| Dari | نیاز به بررسی |
| Pashto | بیاکتنې ته اړتیا لري |
| Reviewer decision | |

### `reviewPreviewNote`

Note under the original-page preview in the saved reader

| | |
| --- | --- |
| English | Original page preview stays in this browser tab only. It is not uploaded or saved. |
| Dari | پیش‌نمایش صفحهٔ اصلی فقط در همین زبانهٔ مرورگر می‌ماند و بارگذاری یا ذخیره نمی‌شود. |
| Pashto | د اصلي پاڼې مخکتنه یوازې په همدې براوزر کړکۍ کې پاتې کېږي؛ نه پورته کېږي او نه ساتل کېږي. |
| Reviewer decision | |


## Mission 42 remediation additions

The following OCR rejection messages were added in Mission 42 remediation and
remain **PENDING_HUMAN_REVIEW**.

### `rejectedManual`

| | |
| --- | --- |
| English | OCR found text on this scan, but it was rejected because it did not look like readable text. Choose another OCR language above and try again, or type the visible text below. |
| Dari | OCR در این اسکن متنی یافت، اما چون متن خوانا به نظر نمی‌رسید رد شد. زبان OCR دیگری را در بالا انتخاب کنید و دوباره تلاش کنید، یا متن قابل‌دیدن را در پایین بنویسید. |
| Pashto | OCR په دې سکن کې متن وموند، خو ځکه چې لوستنی متن نه ښکارېده رد شو. پورته بله د OCR ژبه وټاکئ او بیا هڅه وکړئ، یا لاندې لیدل کېدونکی متن ولیکئ. |
| Reviewer decision | |

### `warnings.ocr_content_rejected`

| | |
| --- | --- |
| English | Page {page}: OCR found text, but it was rejected because it did not look like readable text. Type the page text yourself, or choose a language for this page and reprocess it. |
| Dari | صفحهٔ {page}: OCR متن را خواند، اما چون متن خوانا به نظر نمی‌رسید رد شد. متن این صفحه را خودتان بنویسید یا زبان این صفحه را انتخاب کنید و آن را دوباره پردازش کنید. |
| Pashto | پاڼه {page}: OCR متن ولوست، خو ځکه چې لوستنی متن نه ښکارېده رد شو. د دې پاڼې متن پخپله ولیکئ یا د دې پاڼې ژبه وټاکئ او بیا یې پروسس کړئ. |
| Reviewer decision | |

### `warnings.ocr_unreadable`

| | |
| --- | --- |
| English | Page {page}: OCR could not read legible text. Type the page text yourself, or choose a language for this page and reprocess it. |
| Dari | صفحهٔ {page}: OCR نتوانست متن خوانا بخواند. متن این صفحه را خودتان بنویسید یا زبان این صفحه را انتخاب کنید و آن را دوباره پردازش کنید. |
| Pashto | پاڼه {page}: OCR ونه توانید چې لوستنی متن ولولي. د دې پاڼې متن پخپله ولیکئ یا د دې پاڼې ژبه وټاکئ او بیا یې پروسس کړئ. |
| Reviewer decision | |
