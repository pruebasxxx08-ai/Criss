#!/bin/bash
# Pipeline completo en un comando: compila, renderiza la película 3D y compone el MP4 final.
#
#   tools/hacer_video.sh proyectos/gordolfo           -> final 60 fps (≈25 min) en ../output/gordolfo.mp4
#   tools/hacer_video.sh proyectos/gordolfo rapido    -> prueba 30 fps, sin supersampling (≈6 min)
#
# Requiere: npm install (una vez), ffmpeg, python3 con numpy y Pillow, Chromium de Playwright.
set -e
cd "$(dirname "$0")/.."
PROY=${1:?uso: tools/hacer_video.sh proyectos/NOMBRE [rapido]}
NOMBRE=$(basename "$PROY")
CFG="$PROY/meme.json"
DUR=$(python3 -c "import json;print(json.load(open('$CFG'))['duracion'])")
if [ "$2" = "rapido" ]; then FPS=30; SS=1.0; SUF=_prueba; else FPS=60; SS=1.5; SUF=; fi
mkdir -p out/$NOMBRE ../output
[ -d node_modules ] || npm install
./build.sh
echo "== render $NOMBRE 0-$DUR s a $FPS fps"
node tools/render.cjs --program film --from 0 --to "$DUR" --fps $FPS --ss $SS \
  --video out/$NOMBRE/film$SUF.mkv --codec ffv1 > out/$NOMBRE/render$SUF.log 2>&1
echo "== composición"
python3 tools/composite.py --config "$CFG" --scene out/$NOMBRE/film$SUF.mkv --fps $FPS --out ../output/$NOMBRE$SUF.mp4
python3 tools/revisar.py ../output/$NOMBRE$SUF.mp4 out/$NOMBRE/revision$SUF.png
echo "== listo: ../output/$NOMBRE$SUF.mp4  (hoja de revisión: out/$NOMBRE/revision$SUF.png)"
