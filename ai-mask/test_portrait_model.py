"""Exercise the offline segmentation and native renderer on public portrait fixtures."""
import sys

import numpy as np
from PIL import Image
from skimage import data
from portrait_mask import segment

case = sys.argv[3] if len(sys.argv) > 3 else "astronaut"
if case == "astronaut":
    photo = Image.fromarray(data.astronaut())
elif case == "jemison":
    with Image.open(sys.argv[4]) as original:
        photo = original.convert("RGB")
        photo.thumbnail((512, 640), Image.Resampling.LANCZOS)
    assert photo.size == (512, 640), photo.size
else:
    from pathlib import Path
    from matplotlib import get_data_path
    from PIL import ImageEnhance
    with Image.open(Path(get_data_path()) / "sample_data" / "grace_hopper.jpg") as original:
        photo = ImageEnhance.Brightness(original.convert("RGB")).enhance(
            {"hopper": 1.0, "hopper-eyewear": 1.0, "hopper-dim": 0.65, "hopper-bright": 1.25}[case])
print(f"Portrait fixture: {case}")
eyewear = case == "hopper-eyewear"
face = np.asarray(segment(sys.argv[1], photo, protect_eyewear=eyewear))
all_skin = np.asarray(segment(sys.argv[1], photo, include_body=True))
assert face.shape == (photo.height, photo.width)
assert face.any(), f"Empty face mask for portrait fixture: {case}"
assert all_skin.shape == face.shape, f"Unexpected body mask dimensions: {case}"
assert np.all(all_skin >= face)
if case == "jemison":
    x0, y0, x1, y1 = Image.fromarray(face).getbbox()
    assert 0 < x0 < x1 < photo.width and 0 < y0 < y1 < photo.height
    assert np.count_nonzero(face) > 700
    assert not face[:16].any() and not face[-16:].any()
    print(f"Face mask bounds={(x0, y0, x1, y1)}, selected={np.count_nonzero(face)}")
else:
    # Fixed left cheek and upper-left background patches in the NASA fixture.
    cheek = face[112:120, 188:197] if case == "astronaut" else face[234:242, 307:315]
    if eyewear:
        cheek = face[248:256, 307:315]
    background = face[8:40, 8:40]
    print(f"Cheek coverage mean={cheek.mean():.1f}/255; background max={background.max()}; "
          f"selected pixels={np.count_nonzero(face)}")
    assert cheek.mean() > 192 and background.max() == 0
    points = [(101,203),(101,247),(144,222)] if case == "astronaut" else [(189,217),(186,307),(276,264)]
    assert all(face[y,x] == 0 for y,x in points), [(pt,int(face[pt])) for pt in points]

# Exercise the shipping native preset on this real image with the reviewed mask.
import ctypes as C
from pathlib import Path

library = C.CDLL(str(Path(__file__).resolve().parents[1] / "rust-core/target/release/libtouchx_core.so"))
class Texture(C.Structure):
    _fields_ = [(name, C.c_uint32) for name in ("smooth","fine","medium","coarse","radius","amount")]

source = np.array(photo)
output = np.zeros_like(source)
ptr = C.POINTER(C.c_uint8)
render = library.touchx_render_u8_v2
render.argtypes = [ptr, C.c_size_t, ptr, C.c_size_t, ptr, C.c_size_t,
                   C.c_uint32, C.c_uint32, C.c_uint32, C.POINTER(Texture), C.c_uint32]
render.restype = C.c_int32
settings = Texture(55,80,60,40,3,75)
assert render(source.ctypes.data_as(ptr),source.size,output.ctypes.data_as(ptr),output.size,
              face.ctypes.data_as(ptr),face.size,photo.width,photo.height,3,
              C.byref(settings),C.sizeof(settings)) == 0
delta = np.abs(output.astype(np.int16) - source.astype(np.int16))
changed = np.any(delta, axis=2)
assert changed.any() and not changed[face == 0].any()
print(f"Native texture test: {changed.sum()} edited pixels, protected pixels unchanged, "
      f"largest RGB difference {delta.max()}/255")

if eyewear:
    from PIL import ImageDraw
    # Fixed image-space annotations independent of the landmark detector.
    rims = Image.new("L", photo.size)
    pen = ImageDraw.Draw(rims)
    for path in (
        [(176,184),(188,211),(200,226),(211,231),(224,231),(238,225),(246,205),(251,189)],
        [(249,186),(257,183),(268,183),(277,186)],
        [(274,188),(281,211),(291,226),(301,229),(315,228),(330,216),(339,198),(345,181)],
    ):
        pen.line(path, fill=255, width=5)
    region = np.asarray(rims) != 0
    baseline = Path(sys.argv[2]).parent / "hopper"
    baseline_render = np.fromfile(baseline / "native.rgb", np.uint8).reshape(source.shape)
    prior_edits = np.any(baseline_render != source, axis=2)
    print(f"Annotated frame samples: {region.sum()} pixels, "
          f"default edits={prior_edits[region].sum()}, protected edits={changed[region].sum()}")
    assert not face[region].any() and not changed[region].any()
    assert prior_edits[region].any()

if len(sys.argv) > 2:
    import json
    folder = Path(sys.argv[2])
    folder.mkdir(parents=True, exist_ok=True)
    source.tofile(folder / "source.rgb")
    face.tofile(folder / "mask.gray")
    output.tofile(folder / "native.rgb")
    (folder / "size.json").write_text(json.dumps({"width":photo.width,"height":photo.height}))

    if eyewear:
        import subprocess
        portrait = folder / "source.png"
        photo.save(portrait)
        subprocess.run([sys.executable, str(Path(__file__).with_name("portrait_mask.py")),
                        "--model", sys.argv[1], "--image", str(portrait),
                        "--output", str(folder / "skin.pgm"), "--protect-eyewear"], check=True)
