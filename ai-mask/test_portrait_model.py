"""Real-model integration check on a public NASA portrait supplied with scikit-image."""
import sys

import numpy as np
from PIL import Image
from skimage import data
from portrait_mask import segment

photo = Image.fromarray(data.astronaut())
face = np.asarray(segment(sys.argv[1], photo))
all_skin = np.asarray(segment(sys.argv[1], photo, include_body=True))
assert face.shape == (512, 512)
assert np.all(all_skin >= face)
# Fixed central forehead and upper-left background patches in the NASA fixture.
forehead = face[78:88, 214:229]
background = face[8:40, 8:40]
print(f"Forehead coverage mean={forehead.mean():.1f}/255; background max={background.max()}; "
      f"selected pixels={np.count_nonzero(face)}")
assert forehead.mean() > 192 and background.max() == 0
