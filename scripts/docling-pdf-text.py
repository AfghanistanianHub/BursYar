"""Read embedded text from an operator-supplied PDF without loading ML models."""
from io import BytesIO
import sys

from docling.backend.pypdfium2_backend import PyPdfiumDocumentBackend
from docling.datamodel.base_models import InputFormat
from docling.datamodel.document import InputDocument

MAX_BYTES = 5 * 1024 * 1024
MAX_PAGES = 5
MAX_TEXT = 200_000

data = sys.stdin.buffer.read(MAX_BYTES + 1)
if not data.startswith(b"%PDF-") or len(data) > MAX_BYTES:
    raise SystemExit(2)

stream = BytesIO(data)
source = InputDocument.model_construct(
    file="snapshot.pdf", document_hash="", format=InputFormat.PDF
)
backend = PyPdfiumDocumentBackend(source, stream)
try:
    page_count = backend.page_count()
    if not 0 < page_count <= MAX_PAGES:
        raise SystemExit(2)
    lines = []
    size = 0
    for index in range(page_count):
        page = backend.load_page(index)
        try:
            for cell in page.get_text_cells():
                line = cell.text.strip()
                if not line:
                    continue
                size += len(line) + 1
                if size > MAX_TEXT:
                    raise SystemExit(2)
                lines.append(line)
        finally:
            page.unload()
    if not lines:
        raise SystemExit(3)
    sys.stdout.buffer.write("\n".join(lines).encode("utf-8"))
finally:
    backend.unload()
