"""Detect selected contact and identity patterns without sending the text anywhere."""
import sys
import unicodedata

from presidio_analyzer import Pattern, PatternRecognizer

MAX_BYTES = 48 * 1024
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
