#!/bin/bash
# uso: bash revision.sh video.mp4 [cada_segundos=0.75] [carpeta=/tmp/revision]
# Contact sheet + stream info for the final mp4 (frames every $2 seconds)
set -e
MP4=$1; STEP=${2:-0.75}; OUT=${3:-/tmp/revision}/frames
rm -rf $OUT && mkdir -p $OUT
ffprobe -v error -show_entries format=duration,size,bit_rate -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames -of compact "$MP4"
ffmpeg -loglevel error -i "$MP4" -vf "fps=1/$STEP,scale=216:384" -start_number 0 $OUT/f_%03d.png
python3 - "$OUT" "$STEP" "${OUT%/frames}/hoja.jpg" <<'EOF'
import sys, glob
from PIL import Image, ImageDraw
d, step = sys.argv[1], float(sys.argv[2])
fs = sorted(glob.glob(d + '/f_*.png'))
cols = 12; rows = (len(fs) + cols - 1) // cols
S = Image.new('RGB', (cols * 216, rows * 400), (20, 20, 20))
dr = ImageDraw.Draw(S)
for i, f in enumerate(fs):
    x, y = (i % cols) * 216, (i // cols) * 400
    S.paste(Image.open(f).convert('RGB'), (x, y + 16))
    dr.text((x + 3, y + 2), f'{i * step:.2f}', fill=(255, 255, 0))
S.save(sys.argv[3], quality=85); print("hoja:", sys.argv[3])
print(len(fs), 'frames')
EOF
ffmpeg -hide_banner -nostats -i "$MP4" -af ebur128=framelog=quiet -f null - 2>&1 | grep -E "I:|LRA:|Peak" | head -4 || true
