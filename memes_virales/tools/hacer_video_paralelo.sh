#!/bin/bash
# Como hacer_video.sh, pero renderiza la película en varias partes a la vez (más rápido) y con más calidad.
#
#   tools/hacer_video_paralelo.sh proyectos/gym            -> 60 fps, supersampling 2, 3 partes -> videos/gym.mp4
#   tools/hacer_video_paralelo.sh proyectos/gym 3 2 15     -> partes, supersampling, crf (menor = más calidad)
#
# Además deja videos/NOMBRE_sin_musica.mp4 (para subirlo con el sonido de la biblioteca de TikTok/Reels).
set -e
cd "$(dirname "$0")/.."
PROY=${1:?uso: tools/hacer_video_paralelo.sh proyectos/NOMBRE [partes] [ss] [crf]}
PARTES=${2:-3}; SS=${3:-2}; CRF=${4:-15}; FPS=60
NOMBRE=$(basename "$PROY")
CFG="$PROY/meme.json"
DUR=$(python3 -c "import json;print(json.load(open('$CFG'))['duracion'])")
PELI=$(python3 -c "import json;print(json.load(open('$CFG')).get('pelicula','gordolfo'))")
W=$(python3 -c "import json;print(json.load(open('$CFG')).get('formato',{}).get('w',1080))")
H=$(python3 -c "import json;print(json.load(open('$CFG')).get('formato',{}).get('h',656))")
mkdir -p out/$NOMBRE videos
[ -d node_modules ] || npm install
./build.sh
# cortes en cuadros exactos para que las partes no se encimen ni dejen huecos
NF=$(python3 -c "print(round($DUR*$FPS))")
rm -f out/$NOMBRE/partes.txt
for i in $(seq 0 $((PARTES-1))); do
  A=$(python3 -c "print(($NF*$i//$PARTES)/$FPS)"); B=$(python3 -c "print(($NF*($i+1)//$PARTES)/$FPS)")
  echo "== parte $i: $A-$B s"
  node tools/render.cjs --program film --opts "{\"film\":\"$PELI\"}" --w $W --h $H --from $A --to $B --fps $FPS --ss $SS \
    --video out/$NOMBRE/parte$i.mkv --codec ffv1 > out/$NOMBRE/render$i.log 2>&1 &
  echo "file 'parte$i.mkv'" >> out/$NOMBRE/partes.txt
done
wait
ffmpeg -v error -y -f concat -safe 0 -i out/$NOMBRE/partes.txt -c copy out/$NOMBRE/film.mkv
echo "== composición"
python3 tools/composite.py --config "$CFG" --scene out/$NOMBRE/film.mkv --fps $FPS --crf $CRF --out videos/$NOMBRE.mp4
ffmpeg -v error -y -i videos/$NOMBRE.mp4 -an -c:v copy videos/${NOMBRE}_sin_musica.mp4
python3 tools/revisar.py videos/$NOMBRE.mp4 out/$NOMBRE/revision.png
echo "== listo: videos/$NOMBRE.mp4 y videos/${NOMBRE}_sin_musica.mp4  (revisión: out/$NOMBRE/revision.png)"
