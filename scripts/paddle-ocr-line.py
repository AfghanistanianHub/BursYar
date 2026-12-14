"""Read one manually cropped line with the local multilingual PaddleOCR model."""
from hashlib import file_digest
from io import BytesIO
import json
import os
from pathlib import Path
import sys

os.environ["PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK"] = "True"
os.environ["HF_HUB_OFFLINE"] = "1"
MODEL_HASHES = {
    "inference.json": "d43832804d89c0e18d59f8446a3babd0ef60c44bc335efddac3176caf71d50af",
    "inference.pdiparams": "4b4271fd1dd89a40b2056e1a42e58de7c0df2fdcf1a97ca9a8916d7ec45f9143",
    "inference.yml": "21368419e6c016c31db55d316d59e11c128e1913e6e6fe10287084710043d3a6",
}
model_dir = Path(sys.argv[1])
for name, expected in MODEL_HASHES.items():
    with (model_dir / name).open("rb") as model_file:
        if file_digest(model_file, "sha256").hexdigest() != expected:
            raise SystemExit("Unexpected model file: " + name)

from PIL import Image

MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 4_000_000

data = sys.stdin.buffer.read(MAX_BYTES + 1)
if not data or len(data) > MAX_BYTES:
    raise SystemExit(2)
with Image.open(BytesIO(data), formats=["PNG", "JPEG"]) as source:
    width, height = source.size
    if getattr(source, "n_frames", 1) != 1 or width * height > MAX_PIXELS or width < height:
        raise SystemExit(2)
    rgb = source.convert("RGB")

import numpy as np
from paddleocr import TextRecognition

recognizer = TextRecognition(
    model_name="arabic_PP-OCRv5_mobile_rec",
    model_dir=str(model_dir),
    input_shape=[3, 48, 640],
    device="cpu",
    cpu_threads=1,
    enable_mkldnn=False,
)
pixels = np.ascontiguousarray(np.asarray(rgb)[:, :, ::-1])
result = next(iter(recognizer.predict(pixels, batch_size=1)), None)
if result is None:
    raise SystemExit(3)
print(json.dumps({"text": result["rec_text"], "confidence": result["rec_score"]}, ensure_ascii=False))
