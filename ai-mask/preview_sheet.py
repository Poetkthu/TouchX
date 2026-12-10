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
