# Motor de lyric videos pixel-art 3D

Motor para hacer videos verticales (1080×1920, 30 fps) con la letra de una canción: cada palabra es un
objeto 3D de cubitos (voxels) con la fuente pixel *Press Start 2P*, la cámara viaja por "mundos" con
portales, zooms, glitches y efectos al ritmo, y hay módulos de **magia** (constelaciones, casino,
expansiones de dominio). Todo se dibuja en local con Chromium headless (Three.js) y ffmpeg.

Ahora mismo contiene el último proyecto, **"Apuesto por ti" (Hakari × Kirara)**, como ejemplo
completo (`src/director.js` + `src/worlds/hakari.js`, `kirara.js`, `kirara2.js`). Los mundos de
**"Amor Explosivo"** siguen en `src/worlds/w1-w4.js` como ideas.

## Cómo se genera

Requisitos: Node 18+, Chromium de Playwright, ffmpeg (y Python con librosa/soundfile/scipy para el audio).

```bash
npm install
# out/audio.wav = audio del fragmento. Se genera con tools/prepare_audio.py (ver referencias/audio.md)
npm run render                                   # -> out/video.mp4 + out/video_tiktok.mp4
node tools/render.js --from 20 --to 25           # solo un tramo
node tools/preview.js /tmp/pv 12.3 30 40:44:0.5  # fotogramas sueltos en PNG
python3 tools/sheet.py /tmp/pv /tmp/pv.jpg       # hoja de contactos
```

Vista previa en el navegador: `python3 -m http.server 8000` en esta carpeta y abre
`http://localhost:8000/index.html?preview&play` (reproduce con audio) o `...index.html?preview&t=30.6`.

## Dónde cambiar cosas

- `data/letra.txt` → `tools/alinear.py` → `data/lyrics.json` — letra y tiempo de cada palabra.
- `tools/prepare_audio.py` — fragmento de la canción (`S`, `DUR`), BPM y `data/timeline.json`.
- `src/director.js` — orden de los mundos, transiciones y "golpes" de cámara (flash, zoom, shake, rgb).
- `src/worlds/*.js` — cada mundo: decorado, animaciones y recorrido de cámara.
- `src/magia/` — constelaciones, casino, dominios, brillos (ver `../referencias/magia.md`).
- `src/text.js` — estilos y animaciones de las palabras.
