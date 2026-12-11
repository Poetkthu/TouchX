"""Create an offline starter mask with Google's pinned selfie multiclass model."""
import argparse
import hashlib
import io
from pathlib import Path

import mediapipe as mp
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import ConvexHull, QhullError

DIGEST = "c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0"
MODEL_BYTES = 16371837


def face_regions(preview, protect_eyewear=False):
    """Allowed facial oval and protected eye, brow and lip regions on the model grid."""
    mesh = mp.solutions.face_mesh
    allowed = Image.new("L", preview.size)
    protected = Image.new("L", preview.size)
    with mesh.FaceMesh(static_image_mode=True, max_num_faces=8) as detector:
        faces = detector.process(np.asarray(preview)).multi_face_landmarks or []
    for face in faces:
        points = np.array([(p.x * preview.width, p.y * preview.height) for p in face.landmark])
        # Inflate feature borders slightly to preserve lashes and lip edges.
        padding = max(1, round(np.linalg.norm(points[33] - points[263]) * 0.035))
        oval = Image.new("L", preview.size)
        features = Image.new("L", preview.size)
        try:
            for edges, target in ((mesh.FACEMESH_FACE_OVAL, oval),
                                  (mesh.FACEMESH_LEFT_EYE, features),
                                  (mesh.FACEMESH_RIGHT_EYE, features),
                                  (mesh.FACEMESH_LEFT_EYEBROW, features),
                                  (mesh.FACEMESH_RIGHT_EYEBROW, features),
                                  (mesh.FACEMESH_LIPS, features)):
                region = points[sorted({i for edge in edges for i in edge})]
                hull = [tuple(region[i]) for i in ConvexHull(region).vertices]
                draw = ImageDraw.Draw(target)
                draw.polygon(hull, fill=255)
                if target is features:
                    draw.line(hull + hull[:1], fill=255, width=2*padding+1, joint="curve")
        except (QhullError, ValueError):
            continue
        if protect_eyewear:
            left = points[[33, 133]].mean(axis=0)
            right = points[[362, 263]].mean(axis=0)
            across = right - left
            down = np.array([-across[1], across[0]])
            if np.dot(down, points[152] - (left + right) / 2) < 0:
                down = -down
            # Reserve a band around both lenses, bridge and temples on each detected face.
            start, end = left - 0.85 * across, right + 0.85 * across
            band = (start - 0.5 * down, end - 0.5 * down,
                    end + 0.66 * down, start + 0.66 * down)
            ImageDraw.Draw(features).polygon([tuple(p) for p in band], fill=255)
        allowed.paste(255, mask=oval)
        protected.paste(255, mask=features)
    return np.asarray(allowed) > 0, np.asarray(protected) > 0


def segment(model, image, include_body=False, threshold=0.8, protect_eyewear=False):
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
    oval, protected = face_regions(preview, protect_eyewear)
    with mp.tasks.vision.ImageSegmenter.create_from_options(options) as engine:
        result = engine.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.asarray(preview).copy()))
        winner = result.category_mask.numpy_view()
        if len(result.confidence_masks) != 6 or winner.shape != (preview.height, preview.width):
            raise ValueError("Unexpected model result.")
        coverage = np.zeros(winner.shape, dtype=np.uint8)
        for label in ((2, 3) if include_body else (3,)):
            confidence = result.confidence_masks[label].numpy_view()
            eligible = (winner == label) & (confidence >= threshold)
            eligible &= ~protected
            if label == 3:
                eligible &= oval
            coverage[eligible] = np.rint(255 * confidence[eligible]).astype(np.uint8)
    return Image.fromarray(coverage).resize(image.size, Image.Resampling.NEAREST)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True)
    parser.add_argument("--image", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--include-body", action="store_true")
    parser.add_argument("--protect-eyewear", action="store_true",
                        help="Exclude a band around both eyes on every detected face.")
    parser.add_argument("--threshold", type=float, default=0.8)
    args = parser.parse_args()
    formats = {".png": "PNG", ".pgm": "PPM"}
    suffix = args.output.suffix.lower()
    if suffix not in formats:
        parser.error("Choose a new .png or .pgm output file.")
    with Image.open(args.image) as image:
        mask = segment(args.model, image, args.include_body, args.threshold, args.protect_eyewear)
    if mask.getbbox() is None:
        parser.exit(2, "TouchX: No eligible skin detected. No mask was written. Try a clearer portrait or adjust the confidence threshold.\n")
    encoded = io.BytesIO()
    mask.save(encoded, format=formats[suffix])
    with args.output.open("xb") as stream:
        stream.write(encoded.getbuffer())
