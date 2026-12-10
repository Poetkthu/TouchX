"""Conservative offline mask refinement; no AI model needed."""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from mask_adapter import check_size

def erode_square(pixels, radius):
    """Square minimum with replicated borders, computed in two 1-D passes."""
    result = pixels
    width = 2 * radius + 1
    for axis in (0, 1):
        padding = [(0, 0), (0, 0)]
        padding[axis] = (radius, radius)
        windows = np.pad(result, padding, mode="edge").swapaxes(axis, 0)
        covered = 1
        while covered < width:
            shift = min(covered, width - covered)
            windows = np.minimum(windows[:-shift], windows[shift:])
            covered += shift
        result = windows.swapaxes(axis, 0)
    return result

def refine(mask, protect=None, selection=None, inset=0, feather=0):
    check_size(mask.size)
    if type(inset)!=int or not 0<=inset<=16 or type(feather)!=int or not 0<=feather<=16:
        raise ValueError("inset and feather must be integers 0..16")
    for im in (mask,protect,selection):
        if im is not None and (im.mode!="L" or im.size!=mask.size or im.getexif().get(274,1)!=1):
            raise ValueError("all masks must be aligned orientation-normalized grayscale L")
    original=np.asarray(mask,dtype=np.uint8)
    base=original.copy()
    if protect is not None:
        base=((base.astype(np.uint16)*(255-np.asarray(protect,dtype=np.uint16))+127)//255).astype(np.uint8)
    if selection is not None:
        base=((base.astype(np.uint16)*np.asarray(selection,dtype=np.uint16)+127)//255).astype(np.uint8)
    result=Image.fromarray(erode_square(base, inset) if inset else base)
    if feather:
        result=result.filter(ImageFilter.GaussianBlur(feather))
    # Never expand into excluded skin, eyes, lips, hair or outside selection.
    return Image.fromarray(np.minimum(np.asarray(result),base))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--mask",type=Path,required=True)
    p.add_argument("--protect",type=Path)
    p.add_argument("--selection",type=Path)
    p.add_argument("--inset",type=int,default=0)
    p.add_argument("--feather",type=int,default=0)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args()
    if a.output.suffix.lower()!=".png": p.error("output must be PNG")
    from contextlib import ExitStack
    with ExitStack() as stack:
        def load(path):
            if path is None:return None
            im=stack.enter_context(Image.open(path));check_size(im.size);return im
        result=refine(load(a.mask),load(a.protect),load(a.selection),a.inset,a.feather)
        with a.output.open("xb") as f: result.save(f,format="PNG")
if __name__=="__main__":main()
