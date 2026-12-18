"""Detect selected contact and identity patterns without sending the text anywhere."""
import sys
import unicodedata

from presidio_analyzer import Pattern, PatternRecognizer

MAX_BYTES = 48 * 1024
DATE_OF_BIRTH = (
    r"(?:date\s+of\s+birth|birth\s*date|dob|تاریخ\s*(?:تولد|تولّد)|د\s+زیږون\s+نېټه|د\s+زیږیدو\s+نېټه)\s*[:：]?\s*(?:"
    r"(?:1[34]|19|20)\d{2}[-/. ]\d{1,2}[-/. ]\d{1,2}"
    r"|\d{1,2}[-/. ]\d{1,2}[-/. ](?:(?:1[34]|19|20)\d{2}|\d{2})"
    r"|\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(?:1[34]|19|20)\d{2}"
    r"|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{1,2},?\s+(?:1[34]|19|20)\d{2}"
    r")"
)
ADDRESS = (
    r"(?:^\s*(?:(?:home|postal|mailing|residential|current)\s+)?address\s*[:：]\s*(?!(?:https?://|www\.))[^\n]{2,120}"
    r"|(?:^|[\n\r])\s*(?:نشانی|آدرس)\s*[:：]\s*(?!(?:https?://|www\.))[^\n]{0,120}(?:سرک|کوچه|خیابان|ناحیه|خانه|منزل|پستی|محل\s+سکونت|ولایت|کابل|هرات|مزار|قندهار|جلال‌آباد|کندز|غزنی|بامیان|ننگرهار)"
    r"|(?:نشانی|آدرس)\s*(?:منزل|پستی|محل\s+سکونت|خانه)\s*[:：]\s*[^\n]{2,120}"
    r"|(?:^|[\n\r])\s*پته\s*[:：]\s*(?!(?:https?://|www\.))[^\n]{0,120}(?:سرک|کوڅه|سیمه|کور|استوګنځ[یي]|ولایت|کابل|هرات|مزار|کندهار|جلال‌آباد|کندز|غزني|بامیان|ننګرهار)"
    r"|(?:کور|پستي|استوګنځ[یي])\s*پته\s*[:：]\s*[^\n]{2,120})"
)
FULL_NAME = (
    r"(?:^\s*(?:name|full\s+name|applicant\s+name|student\s+name|legal\s+name)\s*[:：]\s*[^\n]{2,80}"
    r"|(?:full|applicant|student|legal)\s+name\s*[:：]\s*[^\n]{2,80}"
    r"|^\s*(?:نام|اسم)\s*[:：]\s*[^\n]{2,80}"
    r"|(?:نام\s*(?:کامل|متقاضی|دانشجو|رسمی)|اسم\s*(?:کامل|متقاضی)|نام\s+و\s+تخلص)\s*[:：]\s*[^\n]{2,80}"
    r"|^\s*نوم\s*[:：]\s*[^\n]{2,80}"
    r"|(?:بشپړ\s+نوم|د\s+غوښتونکي\s+نوم|د\s+زده\s+کوونکي\s+نوم|قانوني\s+نوم|نوم\s+او\s+تخلص)\s*[:：]\s*[^\n]{2,80})"
)
AFGHAN_ID = (
    r"(?:(?:tazkira|afghan\s+national\s+id|afghan\s+id|national\s+id)\s*(?:card\s*)?(?:number|no\.?|#)?\s*[:：]\s*[A-Za-z]{0,5}[- ]?\d{6,20}"
    r"|(?:شماره\s*(?:تذکره|تذکره\s+الکترونیکی|کارت\s+ملی|هویت)|تذکره)\s*[:：]\s*[A-Za-z]{0,5}[- ]?\d{6,20}"
    r"|(?:د\s+تذکرې\s+شمېره|د\s+تذکرې\s+کارت|د\s+هویت\s+شمېره)\s*[:：]\s*[A-Za-z]{0,5}[- ]?\d{6,20})"
)
RECOGNIZERS = (
    PatternRecognizer("EMAIL_ADDRESS", patterns=[
        Pattern("email", r"(?<![\w@])[\w.%+\-]+@[\w\-]+(?:\.[\w\-]+)+", 0.95),
    ]),
    PatternRecognizer("PHONE_NUMBER", patterns=[
        Pattern(
            "international phone",
            r"(?<!\w)\+(?:\d[(). \-]{0,3}){7,14}\d(?!\d)",
            0.85,
        ),
        Pattern(
            "labeled phone",
            r"(?:phone|telephone|تلفن|تیلفون|شماره تماس|د اړیکې شمېره)\s*[:：]\s*\+?(?:\d[(). \-]{0,3}){6,14}\d(?!\d)",
            0.85,
        ),
    ]),
    PatternRecognizer("TRAVEL_DOCUMENT_NUMBER", patterns=[
        Pattern(
            "labeled travel document",
            r"(?:passport\s*(?:number|no\.?|#)|شماره\s*(?:پاسپورت|گذرنامه)|د پاسپورټ شمېره)\s*[:：]\s*(?=[\w-]{5,20}\b)[^\W_]*\d[\w-]*",
            0.85,
        ),
    ]),
    PatternRecognizer("DATE_OF_BIRTH", patterns=[
        Pattern("labeled date of birth", DATE_OF_BIRTH, 0.85),
    ]),
    PatternRecognizer("STREET_ADDRESS", patterns=[
        Pattern("labeled address", ADDRESS, 0.80),
    ]),
    PatternRecognizer("PERSON", patterns=[
        Pattern("labeled full name", FULL_NAME, 0.80),
    ]),
    PatternRecognizer("AFGHAN_NATIONAL_ID", patterns=[
        Pattern("labeled Afghan identity number", AFGHAN_ID, 0.85),
    ]),
)

data = sys.stdin.buffer.read(MAX_BYTES + 1)
if not 0 < len(data) <= MAX_BYTES:
    raise SystemExit(2)
text = unicodedata.normalize("NFKC", data.decode("utf-8"))
matched = any(
    recognizer.analyze(text, entities=recognizer.supported_entities)
    for recognizer in RECOGNIZERS
)
print("blocked" if matched else "clear")
