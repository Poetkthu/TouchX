from pathlib import Path
import json
import sys
from PIL import Image, ImageDraw, ImageFont

folder = Path(sys.argv[1])
size = json.loads((folder / "size.json").read_text())
def load(name, mode):
    return Image.frombytes(mode, (size["width"], size["height"]), (folder / name).read_bytes())

case = sys.argv[2] if len(sys.argv) > 2 else "astronaut"
crop = (152, 38, 305, 191) if case == "astronaut" else (132, 125, 390, 383)
if case == "jemison":
    x0, y0, x1, y1 = load("mask.gray", "L").getbbox()
    half = max(x1 - x0, y1 - y0) // 2 + 22
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    crop = (cx-half, cy-half, cx+half, cy+half)
    print(f"Jemison verification crop: {crop}")
before = load("source.rgb", "RGB").crop(crop)
after = load("panel.rgb", "RGB").crop(crop)
mask = load("mask.gray", "L").crop(crop)
overlay = Image.composite(Image.new("RGB", before.size, "#29ddbf"), before, mask.point(lambda x: x//2))
sheet = Image.new("RGB", (978, 395), "#17191c")
draw = ImageDraw.Draw(sheet)
font = ImageFont.truetype("DejaVuSans.ttf", 21)
for i, (title, tile) in enumerate([("Original", before), ("Selected skin", overlay), ("TouchX result", after)]):
    x = 12 + i * 324
    draw.text((x, 10), title, font=font, fill="white")
    sheet.paste(tile.resize((306, 306), Image.Resampling.NEAREST), (x, 44))
draw.text((12, 359), f"{case}  /  Natural preset 75%  /  packaged Rust renderer", font=font, fill="#c8ced2")
sheet.save(folder / "TouchX-portrait.png")
