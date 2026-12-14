"""Extract text from a local HTML snapshot without navigating or starting a browser."""
import sys

def block_external_io(event, _args):
    if event in {"socket.connect", "socket.getaddrinfo", "socket.gethostbyname",
                 "socket.gethostbyaddr", "socket.sendto", "socket.sendmsg",
                 "subprocess.Popen", "os.system"}:
        raise PermissionError("HTML snapshot extraction is offline")


sys.addaudithook(block_external_io)

from crawl4ai.content_scraping_strategy import LXMLWebScrapingStrategy
from lxml import html

MAX_BYTES = 512 * 1024
data = sys.stdin.buffer.read(MAX_BYTES + 1)
if not data or len(data) > MAX_BYTES:
    raise SystemExit(2)

result = LXMLWebScrapingStrategy().scrap(
    "https://snapshot.invalid/",
    data.decode("utf-8"),
    word_count_threshold=1,
    excluded_tags=["nav", "header", "footer", "aside", "script", "style", "noscript",
                   "template", "iframe", "form", "object", "embed"],
    exclude_external_links=True,
    exclude_external_images=True,
)
if not result.success or not result.cleaned_html:
    raise SystemExit(2)

document = html.fromstring(result.cleaned_html)
for node in document.xpath("//*[@hidden or @aria-hidden='true']"):
    if node.getparent() is not None:
        node.drop_tree()
    else:
        raise SystemExit(2)
text = " ".join(document.text_content().split())
if not 30 <= len(text) <= 200_000:
    raise SystemExit(2)
sys.stdout.buffer.write(text.encode("utf-8"))
