"""Create an offline starter mask with Google's pinned selfie multiclass model."""
import argparse
import hashlib
import io
from pathlib import Path

import mediapipe as mp
import numpy as np
from PIL import Image

DIGEST = "c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0"
MODEL_BYTES = 16371837


def segment(model, image, include_body=False, threshold=0.8):
    if image.mode != "RGB" or image.width * image.height > 24_000_000 or image.getexif().get(274, 1) != 1:
        raise ValueError("Use an orientation-normalized RGB portrait up to 24 MP.")
    if not 0.5 <= threshold <= 1:
        raise ValueError("Confidence must be between 0.5 and 1.")
    with Path(model).open("rb") as stream:
        blob = stream.read(MODEL_BYTES + 1)
    if len(blob) != MODEL_BYTES or hashlib.sha256(blob).hexdigest() != DIGEST:
        raise ValueError("Expected the documented Google selfie multiclass float32/1 model.")
    preview = image.copy()
    preview.thumbnail((768, 768), Image.Resampling.LANCZOS)
    options = mp.tasks.vision.ImageSegmenterOptions(
        base_options=mp.tasks.BaseOptions(model_asset_buffer=blob),
        output_confidence_masks=True, output_category_mask=True)
    with mp.tasks.vision.ImageSegmenter.create_from_options(options) as engine:
        result = engine.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.asarray(preview).copy()))
        winner = result.category_mask.numpy_view()
        if len(result.confidence_masks) != 6 or winner.shape != (preview.height, preview.width):
            raise ValueError("Unexpected model result.")
        coverage = np.zeros(winner.shape, dtype=np.uint8)
        for label in ((2, 3) if include_body else (3,)):
            confidence = result.confidence_masks[label].numpy_view()
            eligible = (winner == label) & (confidence >= threshold)
            coverage[eligible] = np.rint(255 * confidence[eligible]).astype(np.uint8)
    return Image.fromarray(coverage).resize(image.size, Image.Resampling.NEAREST)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True)
    parser.add_argument("--image", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--include-body", action="store_true")
    parser.add_argument("--threshold", type=float, default=0.8)
    args = parser.parse_args()
    if args.output.suffix.lower() != ".png":
        parser.error("Choose a new .png output file.")
    with Image.open(args.image) as image:
        mask = segment(args.model, image, args.include_body, args.threshold)
    encoded = io.BytesIO()
    mask.save(encoded, format="PNG")
    with args.output.open("xb") as stream:
        stream.write(encoded.getbuffer())
