---
name: videos-de-canciones
description: Hacer lyric videos virales verticales (TikTok/Reels/Shorts) de una canción con tipografía pixel-art 3D (voxels), cámara que viaja entre "mundos", portales, magia (constelaciones, casino, expansiones de dominio) y efectos al ritmo. Usar cuando el usuario pida un video con la letra de una canción, un edit tipo "lyrics", "otro como Amor Explosivo" o "como Apuesto por ti".
---

# Skill: lyric video pixel-art 3D para canciones

Receta probada en dos proyectos:
- `amor-explosivo/` (MegaR ft. Nyako, 45 s, 17 mundos: luna, ciudad, feria, bomba, corazones…).
- `apuesto-por-ti/` (Hakari × Kirara, 58 s, 22 mundos con **magia**: constelaciones, casino,
  expansiones de dominio, choque de dominios). Ver `referencias/magia.md`.

**No empezar de cero**: copiar `motor/` a una carpeta nueva y cambiar solo audio, letra, mundos y director.
Todo se hace en local (Chromium + ffmpeg): **no gasta créditos** de ninguna herramienta de pago.

## 0. Lo que el usuario suele querer (preferencias ya conocidas)
- Español, escribe rápido y con faltas: interpretar con buena fe, responder en español sencillo.
- Video **vertical 1080×1920, 30 fps, < 60 s**, solo la parte más pegajosa (estribillo con el título).
- **Gastar pocos puntos**: usar esta carpeta y el motor, nada de vidIQ/Canva/ElevenLabs de pago.
- Estilo "tipo" la creadora SilverWolf (@ahaahahaha999: letras pixel con iconitos, fondos de estrellas
  moradas con franjas), **sin copiar su diseño**, "mucho mejor".
- **Mucho zoom / la cámara se mueve a todos lados / el espectador viaja a otro mundo**.
- Quiere que el espectador diga "esto es una obra de arte": **variedad** (no solo corazones), un
  objeto/idea distinto por frase, poderes de los personajes (p. ej. Kirara = constelaciones,
  Hakari = casino), **expansiones de dominio** y efectos que dejen flipando.

## 1. Pasos (orden y tiempos reales)
1. **Audio** (≈15 min): el usuario manda un video/edit (mp4) → `ffmpeg -i edit.mp4 -vn out/edit.wav`.
   YouTube, TikTok, webs de letras y HuggingFace están BLOQUEADOS; GitHub releases sí funcionan.
   Si hace falta la canción entera o separar la voz: `tools/separar_voz.py` (MDX-Net ONNX, CPU).
   Elegir el fragmento (pre-coro + coro con el título, 40-58 s). Ver `referencias/audio.md`.
2. **Letra con tiempos** (≈20 min): si la letra no está en internet → `tools/transcribir.py` (Whisper
   con sherpa-onnx sobre la voz separada) + subtítulos del edit → `data/letra.txt` (una frase por línea:
   `id | who | t0 | t1 | TEXTO`) → `python3 tools/alinear.py out/vocals.wav data/letra.txt data/lyrics.json`
   (cada palabra cae en una sílaba cantada; `PALABRA@segundo` fija una a mano).
3. `python3 tools/prepare_audio.py out/song.wav out/instrumental.wav out/` → `out/audio.wav` +
   `data/timeline.json` (beats, compases, kicks, envolvente, palabras en tiempo del fragmento).
   Ajustar `S`, `DUR`, `BPM`, `DOWN_PHASE`, fundido final.
4. **Plan de mundos**: 1 mundo por frase (1.5-4 s cada uno), cortes en compases. Escribir la tabla
   `seq` en `src/director.js` y los `events` (flash/zoom/shake/rgb) en palabras fuertes.
   Alternar transiciones (portal con forma, domain, spin, whip, glitch, zoomblur, pixel).
5. **Mundos** en `src/worlds/*.js` (plantillas: `referencias/plantilla-mundo.js` y
   `referencias/plantilla-magia.js`; ejemplos completos en `motor/src/worlds/`).
6. **Revisar** con previews + hoja de contactos (nunca renderizar todo a ciegas):
   `node tools/preview.js /tmp/pv 0:58:0.5 && python3 tools/sheet.py /tmp/pv /tmp/pv.jpg 10 216`
   y leer la imagen; luego una hoja grande (4 columnas, 400 px) de los fotogramas dudosos.
7. **Render**: `node tools/render.js --workers 3` (la duración sale de `data/timeline.json`)
   → `out/video.mp4` (máster CRF16) + `out/video_tiktok.mp4` (2 pasadas 10 Mbps, cabe en Android).
   45 s ≈ 10 min; 58 s con mucha magia ≈ 15-20 min (0.7-0.9 s/frame por worker).
8. Revisar el mp4 (`referencias/revision.sh`), enviar con SendUserFile el `_tiktok.mp4`, commit + push.

## 2. Setup del motor (una vez por sesión)
```bash
cp -r skills-para-canciones/motor nuevo-video && cd nuevo-video
npm install three@0.187 @fontsource/press-start-2p   # Playwright y Chromium ya vienen preinstalados
mkdir -p out   # out/ y node_modules/ van en .gitignore (no subir audio con copyright)
```
Chromium headless con SwiftShader (flags en `tools/browser.js`). ffmpeg, librosa, soundfile, scipy,
onnxruntime disponibles (sherpa-onnx con `pip install sherpa-onnx` si hace falta transcribir).

## 3. Reglas de oro (errores que ya costaron tiempo)
Ver `referencias/lecciones.md`. Lo más importante:
- **Texto nunca cortado**: `this.frame(bloque, d)` o calcular: ancho visible = 0.5246·d; fila más ancha
  ≤ 80 %. `this.stack(...)` apila filas que se auto-ajustan (maxW 15.5 → d ≥ 37).
- Texto ~7 % por encima del centro; nada importante en el 20 % inferior ni en el 12 % superior
  ni pegado a la derecha (botones de TikTok).
- Flashes: se mezclan en HDR lineal → la intensidad se eleva al cuadrado (ya hecho en el director);
  0.5 ya es mucho, y ≤ 0.4 si en ese momento hay una estrella/explosión blanca grande.
- Cuando la cámara se mueve al siguiente plano, el bloque anterior debe salir ANTES (`exitAt`
  0.3 s antes del movimiento, explode/shrink) o quedará cortado en el borde.
- Objetos que saltan o vuelan no deben cruzar el texto: ponerlos detrás (z < 0) y con poca altura.
- Letras de estrellas: `starSize` ~30 y sin nada brillante detrás (ver `referencias/magia.md`).
- Brillo: soles/lunas con glow ≤ 0.25; el bloom ya está activo.
- Revisar SIEMPRE una hoja de contactos cada 0.4-0.6 s antes del render final.

## 4. Mensaje final al usuario (formato que funcionó)
Qué archivo se envía y su tamaño; qué parte de la canción y por qué (ser honesto si no se pudieron ver
estadísticas); cómo se ve (mundos, en orden); avisos (letra sacada de oído → corregible en
`data/letra.txt`); consejo de publicación (dejar el audio, texto con hashtags); rama de git; cómo regenerar.
