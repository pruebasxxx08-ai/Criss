#!/usr/bin/env bash
# Une las 3 partes del render, superpone los subtítulos y exporta las dos versiones finales.
set -euo pipefail
cd "$(dirname "$0")/.."
F=out/final
OUT=entrega
NAME=batalla_criss_gotico
mkdir -p "$OUT"
# canción recortada a 33 s, pico final ≈ -1.5 dB tras AAC
ffmpeg -v error -y -i audio/cancion/original.wav -t 33 -af "volume=-2.7dB,afade=t=out:st=31.36:d=0.14" -c:a pcm_s16le $F/song_33.wav
printf "file 'part_a.mkv'\nfile 'part_b.mkv'\nfile 'part_c.mkv'\n" > $F/parts.txt
ffmpeg -v error -y -f concat -safe 0 -i $F/parts.txt -c copy $F/full.mkv
# vídeo con subtítulos (sin audio)
ffmpeg -v error -y -i $F/full.mkv -i $F/subs.mov \
  -filter_complex "[0:v][1:v]overlay=0:820:format=auto,format=yuv420p[v]" -map "[v]" \
  -c:v libx264 -preset slow -crf 19 -profile:v high -r 30 -t 33 -movflags +faststart \
  "$OUT/${NAME}_sin_sonido.mp4"
# misma imagen + canción
ffmpeg -v error -y -i "$OUT/${NAME}_sin_sonido.mp4" -i $F/song_33.wav \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -t 33 -movflags +faststart \
  "$OUT/${NAME}_con_sonido.mp4"
for f in "$OUT/${NAME}_sin_sonido.mp4" "$OUT/${NAME}_con_sonido.mp4"; do
  echo "== $f"; ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,duration -of compact "$f"
done
