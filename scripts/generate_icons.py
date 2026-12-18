# generate_icons.py
import zlib
import struct
import math

def make_png(width, height):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    header = b'\x89PNG\r\n\x1a\n'
    ihdr = chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0))

    raw = bytearray()
    cx, cy = width / 2.0, height / 2.0
    r_outer = width * 0.36
    r_inner = width * 0.27

    for y in range(height):
        raw.append(0)
        for x in range(width):
            dx, dy = x - cx, y - cy
            dist = math.hypot(dx, dy)
            if r_inner < dist < r_outer:
                # Warm terracotta ring
                raw.extend([200, 90, 50])
            elif dist <= r_inner:
                # Warm cream center with leaf accent
                if abs(dx + dy * 0.5) < width * 0.04 and dy < width * 0.14 and dy > -width * 0.14:
                    raw.extend([47, 107, 79])
                else:
                    raw.extend([250, 247, 242])
            else:
                # Deep forest green background
                raw.extend([38, 70, 56])

    idat = chunk(b'IDAT', zlib.compress(bytes(raw)))
    iend = chunk(b'IEND', b'')
    return header + ihdr + idat + iend

with open("public/icon-192.png", "wb") as f:
    f.write(make_png(192, 192))

with open("public/icon-512.png", "wb") as f:
    f.write(make_png(512, 512))

print("Mise icons generated!")
