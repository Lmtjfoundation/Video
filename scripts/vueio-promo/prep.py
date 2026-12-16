#!/usr/bin/env python3
"""
Lays out the ad's media folder: stills/<name>.jpg (the upscaled pictures, or a careful resize where an upscale is not
there yet), jet/NNNN.jpg (every frame of the JET teaser) and qr.svg (the link as a QR code).

  python3 scripts/vueio-promo/prep.py <media dir> <upscaled dir>
"""
import json
import os
import subprocess
import sys

import segno
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
media, upscaled = sys.argv[1], sys.argv[2]
timeline = json.load(open(os.path.join(HERE, "timeline.json")))
os.makedirs(os.path.join(media, "stills"), exist_ok=True)
os.makedirs(os.path.join(media, "jet"), exist_ok=True)

for name in ["h1", "h2", "h3", "c0", "c1", "c2", "c3"]:
    sr = os.path.join(upscaled, f"{name}.png")
    if os.path.exists(sr):
        im, how = Image.open(sr).convert("RGB"), "upscaled"
    else:
        src = Image.open(os.path.join(ROOT, "public", "promo", "showcase", f"{name}.jpg")).convert("RGB")
        im = src.resize((src.width * 2, src.height * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.6, percent=50, threshold=2))
        how = "resized"
    im.save(os.path.join(media, "stills", f"{name}.jpg"), quality=95, subsampling=0)
    print(name, im.size, how)

jet = os.path.join(ROOT, timeline["jet"]["file"])
if not os.path.exists(os.path.join(media, "jet", "0239.jpg")):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", jet, "-q:v", "1", "-qmin", "1", "-start_number", "0", os.path.join(media, "jet", "%04d.jpg")], check=True)

qr = segno.make(timeline["url"], error="m")
qr.save(os.path.join(media, "qr.svg"), kind="svg", border=2, dark="#07080b", light=None, omitsize=True, xmldecl=False, svgclass=None, lineclass=None)
print("qr version", qr.version, "modules", qr.symbol_size(border=0)[0])
