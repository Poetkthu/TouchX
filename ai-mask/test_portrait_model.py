"""Real-model integration check on a public NASA portrait supplied with scikit-image."""
import sys

import numpy as np
from PIL import Image
from skimage import data
from portrait_mask import segment

case = sys.argv[3] if len(sys.argv) > 3 else "astronaut"
if case == "astronaut":
    photo = Image.fromarray(data.astronaut())
else:
    from pathlib import Path
    from matplotlib import get_data_path
    from PIL import ImageEnhance
    with Image.open(Path(get_data_path()) / "sample_data" / "grace_hopper.jpg") as original:
        photo = ImageEnhance.Brightness(original.convert("RGB")).enhance(
            {"hopper": 1.0, "hopper-dim": 0.65, "hopper-bright": 1.25}[case])
print(f"Portrait fixture: {case}")
face = np.asarray(segment(sys.argv[1], photo))
all_skin = np.asarray(segment(sys.argv[1], photo, include_body=True))
assert face.shape == (photo.height, photo.width)
assert np.all(all_skin >= face)
# Fixed left cheek and upper-left background patches in the NASA fixture.
cheek = face[112:120, 188:197] if case == "astronaut" else face[234:242, 307:315]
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

if len(sys.argv) > 2:
    import json
    folder = Path(sys.argv[2])
    folder.mkdir(parents=True, exist_ok=True)
    source.tofile(folder / "source.rgb")
    face.tofile(folder / "mask.gray")
    output.tofile(folder / "native.rgb")
    (folder / "size.json").write_text(json.dumps({"width":photo.width,"height":photo.height}))
