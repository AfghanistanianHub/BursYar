// Words for low-memory reading, partial results and recovery (Mission 40).
// fa/ps strings are UNREVIEWED pending fluent human review
// (docs/mission40/TRANSLATION-REVIEW.md lists every one of them).
export const scanRecoveryCopy={
 en:{
  memoryLegend:'Memory use',
  memoryAuto:'Automatic',
  memoryLow:'Use less memory (older phones, long scans)',
  memoryNote:'Pages are drawn smaller to save memory. Very small print may be read less well.',
  interrupted:'The last reading stopped before it finished. This device may have run out of memory. Nothing was saved or sent. Choose the file again: “Use less memory” is now selected. You can also read a few pages at a time, or type the text yourself.',
  failed:'This device could not finish reading the document. You can try again with less memory, read a few pages at a time, or type the text yourself.',
  failedLow:'This device could not finish reading the document, even with less memory. Read a few pages at a time, or type the text yourself.',
  downloadFailed:'The text reader could not be downloaded. Check your connection and try again, or type the text yourself.',
  retryLow:'Try again using less memory',
  typeMyself:'Type the text myself',
  typeHere:'Look at your document and type or paste its text below. It is recorded as your own transcription, not as text read from the file.',
  cancelledKept:'Reading stopped. The pages already read are below, and nothing is saved yet. Pages not read: {pages}.',
  cancelReprocess:'Stop reprocessing',
  reprocessStopped:'Reprocessing stopped. The earlier text of this page is unchanged.',
  compareNumbers:'This text was read from a picture. A wrong digit can look right, so compare every number with the original page.',
  factUncertain:'Read from a picture or an unclear line. Compare it with your document.',
  rejectedManual:'OCR found text on this scan, but it was rejected because it did not look like readable text. Choose another OCR language above and try again, or type the visible text below.',
  warnings:{
   numbers_disagree:'Two readings of this page gave different numbers. Check the lines listed below first.',
   numbers_unclear:'Some numbers on this page were hard to read. Check the lines listed below first.',
   missed_lines:'Some printed lines may be missing from this text. Compare it with the original page and add what is missing.',
   ocr_content_rejected:'Page {page}: OCR found text, but it was rejected because it did not look like readable text. Type the page text yourself, or choose a language for this page and reprocess it.',
   ocr_unreadable:'Page {page}: OCR could not read legible text. Type the page text yourself, or choose a language for this page and reprocess it.'
  },
  shadow:'shadow removal'
 },
 fa:{
  memoryLegend:'مصرف حافظه',
  memoryAuto:'خودکار',
  memoryLow:'حافظهٔ کمتر (تلفن‌های قدیمی، اسکن‌های طولانی)',
  memoryNote:'برای صرفه‌جویی در حافظه، صفحه‌ها کوچک‌تر پردازش می‌شوند. نوشته‌های بسیار ریز ممکن است ضعیف‌تر خوانده شوند.',
  interrupted:'خواندن پیشین پیش از پایان متوقف شد. شاید حافظهٔ این دستگاه پر شده باشد. چیزی ذخیره یا فرستاده نشد. فایل را دوباره انتخاب کنید؛ گزینهٔ «حافظهٔ کمتر» اکنون انتخاب شده است. همچنین می‌توانید هر بار چند صفحه را بخوانید یا متن را خودتان بنویسید.',
  failed:'این دستگاه نتوانست خواندن سند را تمام کند. می‌توانید با حافظهٔ کمتر دوباره تلاش کنید، هر بار چند صفحه را بخوانید یا متن را خودتان بنویسید.',
  failedLow:'این دستگاه حتی با حافظهٔ کمتر نتوانست خواندن سند را تمام کند. هر بار چند صفحه را بخوانید یا متن را خودتان بنویسید.',
  downloadFailed:'ابزار خواندن متن دانلود نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید، یا متن را خودتان بنویسید.',
  retryLow:'تلاش دوباره با حافظهٔ کمتر',
  typeMyself:'متن را خودم می‌نویسم',
  typeHere:'به سند خود نگاه کنید و متن آن را در کادر زیر بنویسید یا بچسبانید. این متن به‌عنوان رونویسی خودتان ثبت می‌شود، نه متنی که از فایل خوانده شده است.',
  cancelledKept:'خواندن متوقف شد. صفحه‌های خوانده‌شده در پایین آمده‌اند و هنوز چیزی ذخیره نشده است. صفحه‌های خوانده‌نشده: {pages}.',
  cancelReprocess:'توقف پردازش دوباره',
  reprocessStopped:'پردازش دوباره متوقف شد. متن پیشین این صفحه تغییر نکرده است.',
  compareNumbers:'این متن از روی تصویر خوانده شده است. رقم نادرست ممکن است درست به نظر برسد؛ پس هر عدد را با صفحهٔ اصلی مقایسه کنید.',
  factUncertain:'از روی تصویر یا سطری ناواضح خوانده شده است. آن را با سند خود مقایسه کنید.',
  rejectedManual:'OCR در این اسکن متنی یافت، اما چون متن خوانا به نظر نمی‌رسید رد شد. زبان OCR دیگری را در بالا انتخاب کنید و دوباره تلاش کنید، یا متن قابل‌دیدن را در پایین بنویسید.',
  warnings:{
   numbers_disagree:'دو بار خواندن این صفحه عددهای متفاوتی داد. نخست سطرهای فهرست‌شده در پایین را بررسی کنید.',
   numbers_unclear:'خواندن برخی عددهای این صفحه دشوار بود. نخست سطرهای فهرست‌شده در پایین را بررسی کنید.',
   missed_lines:'ممکن است برخی سطرهای چاپ‌شده در این متن نیامده باشند. آن را با صفحهٔ اصلی مقایسه کنید و بخش‌های جاافتاده را بیفزایید.',
   ocr_content_rejected:'صفحهٔ {page}: OCR متن را خواند، اما چون متن خوانا به نظر نمی‌رسید رد شد. متن این صفحه را خودتان بنویسید یا زبان این صفحه را انتخاب کنید و آن را دوباره پردازش کنید.',
   ocr_unreadable:'صفحهٔ {page}: OCR نتوانست متن خوانا بخواند. متن این صفحه را خودتان بنویسید یا زبان این صفحه را انتخاب کنید و آن را دوباره پردازش کنید.'
  },
  shadow:'حذف سایه'
 },
 ps:{
  memoryLegend:'د حافظې کارول',
  memoryAuto:'خپلکار',
  memoryLow:'لږه حافظه (زاړه ټلیفونونه، اوږده سکنونه)',
  memoryNote:'د حافظې د سپما لپاره پاڼې په کوچنۍ کچه پروسس کېږي. ډېرې وړې لیکنې ښايي کمزورې ولوستل شي.',
  interrupted:'مخکینی لوستل له پای ته رسېدو مخکې ودرېدل. ښايي د دې وسیلې حافظه ډکه شوې وي. هېڅ شی نه دی ساتل شوی او نه لېږل شوی. فایل بیا وټاکئ؛ د «لږه حافظه» ټاکنه اوس فعاله ده. همداراز کولی شئ هر ځل څو پاڼې ولولئ یا متن پخپله ولیکئ.',
  failed:'دې وسیلې د سند لوستل پای ته ونه رسول. کولی شئ په لږه حافظه بیا هڅه وکړئ، هر ځل څو پاڼې ولولئ یا متن پخپله ولیکئ.',
  failedLow:'دې وسیلې حتی په لږه حافظه هم د سند لوستل پای ته ونه رسول. هر ځل څو پاڼې ولولئ یا متن پخپله ولیکئ.',
  downloadFailed:'د متن لوستونکی ډاونلوډ نه شو. انټرنېټ وګورئ او بیا هڅه وکړئ، یا متن پخپله ولیکئ.',
  retryLow:'په لږه حافظه بیا هڅه وکړئ',
  typeMyself:'متن پخپله لیکم',
  typeHere:'خپل سند ته وګورئ او متن یې په لاندې ځای کې ولیکئ یا ونښلوئ. دا ستاسو د لاس لیکنې په توګه ثبتېږي، نه له فایله د لوستل شوي متن په توګه.',
  cancelledKept:'لوستل ودرول شول. لوستل شوې پاڼې لاندې دي او لا هېڅ شی نه دی ساتل شوی. نالوستل شوې پاڼې: {pages}.',
  cancelReprocess:'بیا پروسس ودروئ',
  reprocessStopped:'بیا پروسس ودرول شو. د دې پاڼې مخکینی متن نه دی بدل شوی.',
  compareNumbers:'دا متن له انځوره لوستل شوی دی. ناسمه شمېره ښايي سمه ښکاره شي؛ نو هره شمېره له اصلي پاڼې سره پرتله کړئ.',
  factUncertain:'له انځوره یا ناڅرګندې کرښې لوستل شوی. له خپل سند سره یې پرتله کړئ.',
  rejectedManual:'OCR په دې سکن کې متن وموند، خو ځکه چې لوستنی متن نه ښکارېده رد شو. پورته بله د OCR ژبه وټاکئ او بیا هڅه وکړئ، یا لاندې لیدل کېدونکی متن ولیکئ.',
  warnings:{
   numbers_disagree:'د دې پاڼې دوو لوستنو بېلابېلې شمېرې ورکړې. لومړی لاندې لیست شوې کرښې وګورئ.',
   numbers_unclear:'د دې پاڼې د ځینو شمېرو لوستل ستونزمن وو. لومړی لاندې لیست شوې کرښې وګورئ.',
   missed_lines:'ښايي ځینې چاپ شوې کرښې په دې متن کې نه وي. له اصلي پاڼې سره یې پرتله کړئ او پاتې برخې ورزیاتې کړئ.',
   ocr_content_rejected:'پاڼه {page}: OCR متن ولوست، خو ځکه چې لوستنی متن نه ښکارېده رد شو. د دې پاڼې متن پخپله ولیکئ یا د دې پاڼې ژبه وټاکئ او بیا یې پروسس کړئ.',
   ocr_unreadable:'پاڼه {page}: OCR ونه توانید چې لوستنی متن ولولي. د دې پاڼې متن پخپله ولیکئ یا د دې پاڼې ژبه وټاکئ او بیا یې پروسس کړئ.'
  },
  shadow:'د سیوري لرې کول'
 }
};
