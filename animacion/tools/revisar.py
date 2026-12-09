#!/usr/bin/env python3
"""Hoja de contactos de un video (12 cuadros repartidos, o los tiempos que digas) para revisarlo de un vistazo.
  python3 tools/revisar.py video.mp4 hoja.png [t1,t2,...]
"""
import subprocess, sys
from PIL import Image, ImageDraw

vid, out = sys.argv[1], sys.argv[2]
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', vid],
                           capture_output=True, text=True).stdout)
ts = [float(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else [dur * (i + 0.5) / 12 for i in range(12)]
cols, tw = 4, 360
tiles = []
for t in ts:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', vid, '-frames:v', '1', '-vf', f'scale={tw}:-2',
                          '-f', 'image2pipe', '-vcodec', 'png', '-'], capture_output=True).stdout
    import io
    im = Image.open(io.BytesIO(raw)).convert('RGB')
    ImageDraw.Draw(im).text((4, 2), f'{t:.2f}s', fill=(255, 255, 0))
    tiles.append(im)
th = tiles[0].height
rows = (len(tiles) + cols - 1) // cols
sheet = Image.new('RGB', (cols * tw, rows * th))
for i, im in enumerate(tiles):
    sheet.paste(im, ((i % cols) * tw, (i // cols) * th))
sheet.save(out)
print(out)
