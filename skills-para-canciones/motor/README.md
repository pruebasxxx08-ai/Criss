# Amor Explosivo — lyric video pixel-art 3D

Video vertical (1080×1920, 30 fps, 45 s) para TikTok con el fragmento más pegajoso de
**"Amor Explosivo" — MegaR ft. Nyako** (pre-coro + coro + post-coro).

Cada palabra es un objeto 3D hecho de cubitos (voxels) con la fuente pixel *Press Start 2P*.
La cámara viaja por 17 "mundos" (luna, sol, ciudad, feria, pizarra, bomba, túnel de corazones,
planeta, tormenta...) con portales, zooms, glitches y explosiones sincronizados al beat.

## Cómo se genera

Requisitos: Node 18+, Chromium de Playwright, ffmpeg.

```bash
npm install
# out/audio.wav = audio del fragmento (45 s). Se genera con tools/prepare_audio.py
npm run render                                  # -> out/amor_explosivo.mp4
node tools/render.js --from 20 --to 25          # solo un tramo
node tools/preview.js /tmp/pv 12.3 30 40:44:0.5 # fotogramas sueltos en PNG
python3 tools/sheet.py /tmp/pv /tmp/pv.jpg      # hoja de contactos
```

Vista previa en el navegador: `python3 -m http.server 8000` en esta carpeta y abre
`http://localhost:8000/index.html?preview&play` (reproduce con audio) o `...index.html?preview&t=30.6`.

## Dónde cambiar cosas

- `data/lyrics.json` — letra y tiempos de cada palabra (si una palabra está mal, se corrige aquí
  y se vuelve a ejecutar `tools/prepare_audio.py`).
- `src/director.js` — orden de los mundos, transiciones y "golpes" de cámara (flash, zoom, shake).
- `src/worlds/w1.js … w4.js` — cada mundo: decorado, animaciones y recorrido de cámara.
- `src/text.js` — estilos y animaciones de las palabras.
