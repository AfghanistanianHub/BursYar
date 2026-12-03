"""Run the pinned PaddleOCR recognizer on synthetic scholarship dates."""
from io import BytesIO
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import unicodedata

from PIL import Image, ImageDraw, ImageFont, ImageOps


def normalized_digits(text):
    return "".join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in text)


def line_png(text, font, direction):
    image = Image.new("RGB", (1400, 160), "white")
    ImageDraw.Draw(image).text((24, 8), text, fill="black", font=font, direction=direction)
    box = ImageOps.invert(image.convert("L")).getbbox()
    output = BytesIO()
    ImageOps.expand(image.crop(box), border=8, fill="white").save(output, "PNG")
    return output.getvalue()


model_dir, latin_font, arabic_font = sys.argv[1:]
script = Path(__file__).resolve().parents[1] / "scripts" / "paddle-ocr-line.py"
cases = (
    ("en", "short", "15 Jan 2027", r"Jan", latin_font, "ltr"),
    ("fa", "short", "۱۵ ژانویه ۲۰۲۷", r"ژانویه|ژانويه", arabic_font, "rtl"),
    ("ps", "short", "۱۵ جنوري ۲۰۲۷", r"جنور[يیۍ]", arabic_font, "rtl"),
    ("en", "full", "Deadline: 15 January 2027", r"Jan", latin_font, "ltr"),
    ("fa", "full", "مهلت درخواست: ۱۵ ژانویه ۲۰۲۷", r"ژانویه|ژانويه", arabic_font, "rtl"),
    ("ps", "full", "د غوښتنلیک وروستۍ نېټه: ۱۵ جنوري ۲۰۲۷", r"جنور[يیۍ]", arabic_font, "rtl"),
)
passed = True
for language, case, text, month, font_path, direction in cases:
    png = line_png(text, ImageFont.truetype(font_path, 48), direction)
    run = subprocess.run(
        [sys.executable, "-I", "-B", str(script), model_dir],
        input=png, stdout=subprocess.PIPE, check=True, timeout=20,
        env={"LANG": "C.UTF-8", "PATH": os.defpath},
    )
    result = json.loads(run.stdout)
    recognized = normalized_digits(result["text"])
    valid = (
        bool(re.search(r"(?<!\d)15(?!\d)", recognized))
        and bool(re.search(r"(?<!\d)2027(?!\d)", recognized))
        and bool(re.search(month, recognized, flags=re.IGNORECASE))
    )
    print(json.dumps({"language": language, "case": case, "valid": valid, **result}, ensure_ascii=False))
    passed &= valid
raise SystemExit(0 if passed else 1)
