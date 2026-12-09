#!/bin/bash
# Pipeline completo en un comando: compila, renderiza la película 3D y compone el MP4 final.
#
#   tools/hacer_video.sh proyectos/gordolfo           -> final 60 fps (≈25 min) en videos/gordolfo.mp4
#   tools/hacer_video.sh proyectos/gordolfo rapido    -> prueba 30 fps, sin supersampling (≈6 min)
#
# Requiere: npm install (una vez), ffmpeg, python3 con numpy y Pillow, Chromium de Playwright.
set -e
cd "$(dirname "$0")/.."
PROY=${1:?uso: tools/hacer_video.sh proyectos/NOMBRE [rapido]}
NOMBRE=$(basename "$PROY")
CFG="$PROY/meme.json"
DUR=$(python3 -c "import json;print(json.load(open('$CFG'))['duracion'])")
# película registrada en src/film.js (FILMS) y tamaño de la escena 3D (sin cabecera); por defecto el meme cuadrado
PELI=$(python3 -c "import json;print(json.load(open('$CFG')).get('pelicula','gordolfo'))")
W=$(python3 -c "import json;print(json.load(open('$CFG')).get('formato',{}).get('w',1080))")
H=$(python3 -c "import json;print(json.load(open('$CFG')).get('formato',{}).get('h',656))")
if [ "$2" = "rapido" ]; then FPS=30; SS=1.0; SUF=_prueba; else FPS=60; SS=1.5; SUF=; fi
mkdir -p out/$NOMBRE videos
[ -d node_modules ] || npm install
./build.sh
echo "== render $NOMBRE 0-$DUR s a $FPS fps"
node tools/render.cjs --program film --opts "{\"film\":\"$PELI\"}" --w $W --h $H --from 0 --to "$DUR" --fps $FPS --ss $SS \
  --video out/$NOMBRE/film$SUF.mkv --codec ffv1 > out/$NOMBRE/render$SUF.log 2>&1
echo "== composición"
python3 tools/composite.py --config "$CFG" --scene out/$NOMBRE/film$SUF.mkv --fps $FPS --out videos/$NOMBRE$SUF.mp4
python3 tools/revisar.py videos/$NOMBRE$SUF.mp4 out/$NOMBRE/revision$SUF.png
echo "== listo: videos/$NOMBRE$SUF.mp4  (hoja de revisión: out/$NOMBRE/revision$SUF.png)"
