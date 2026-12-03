"""Extract visible article text from an already retrieved UTF-8 HTML document."""
import sys

from trafilatura import extract

MAX_BYTES = 512 * 1024

html = sys.stdin.buffer.read(MAX_BYTES + 1)
if 0 < len(html) <= MAX_BYTES:
    text = extract(
        html.decode("utf-8"),
        favor_recall=True,
        include_comments=False,
        include_tables=True,
    )
    if text and len(text) <= 12000:
        sys.stdout.buffer.write(text.encode("utf-8"))
