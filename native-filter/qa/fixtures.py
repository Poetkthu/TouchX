"""Make synthetic host test images and aligned selection, without image libraries."""
from pathlib import Path
import struct
import sys
import zlib

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
width, height = 96, 80


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))


for bits in (8, 16):
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        for x in range(width):
            grain = ((x*7 + y*11) % 21) - 10
            for base in (165, 124, 95):
                value = base + grain
                rows.extend(bytes([value]) if bits == 8 else struct.pack(">H", value * 257))
    ihdr = struct.pack(">IIBBBBB", width, height, bits, 2, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")
    (out / f"TouchX-QA-{bits}.png").write_bytes(png)

mask = bytes(min(255,max(0,(x-40)*17)) for y in range(height) for x in range(width))
(out / "TouchX-QA.pgm").write_bytes(f"P5\n{width} {height}\n255\n".encode() + mask)
