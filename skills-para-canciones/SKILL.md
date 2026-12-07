---
name: videos-de-canciones
description: Hacer lyric videos virales verticales (TikTok/Reels/Shorts) de una canción con tipografía pixel-art 3D (voxels), cámara que viaja entre "mundos", portales y efectos al ritmo. Usar cuando el usuario pida un video con la letra de una canción, un edit tipo "lyrics", o "otro como Amor Explosivo".
---

# Skill: lyric video pixel-art 3D para canciones

Receta probada en el proyecto `amor-explosivo/` (MegaR ft. Nyako, 45 s, 17 mundos).
**No empezar de cero**: copiar `motor/` a una carpeta nueva y cambiar solo audio, letra, mundos y director.

## 0. Lo que el usuario suele querer (preferencias ya conocidas)
- Español, escribe rápido y con faltas: interpretar con buena fe, responder en español sencillo.
- Video **vertical 1080×1920, 30 fps, < 60 s**, solo la parte más pegajosa (estribillo con el título).
- Estilo "tipo" la creadora SilverWolf (@ahaahahaha999: letras pixel con iconitos, fondos de estrellas
  moradas con franjas), **sin copiar su diseño**, "mucho mejor".
- **Mucho zoom / la cámara se mueve a todos lados / el espectador viaja a otro mundo** (portales,
  túnel, zoom dentro de un objeto, glitch). Puede usar 3D.
- Calidad alta y esfuerzo máximo ("quiero un video viral").

## 1. Pasos (orden y tiempos reales)
1. **Audio** (≈10 min): conseguir la canción (el usuario suele mandar un video/edit; YouTube, TikTok,
   webs de letras y HuggingFace están BLOQUEADOS en este entorno; vidIQ sin créditos → no llamar
   herramientas de pago de vidIQ salvo que el usuario diga que compró créditos).
   Elegir el fragmento (pre-coro + coro con el título ≈ 40-50 s). Ver `referencias/audio.md`.
2. **Letra con tiempos** (≈15 min): `data/lyrics.json` → palabras en MAYÚSCULAS con `[palabra, segundo_en_la_canción]`.
   Partir las líneas largas en sub-líneas (`L1`, `L1b`…) de 2-5 palabras. Marcar quién canta (`who`).
3. `python3 tools/prepare_audio.py song.wav instrumental.wav out/` → `out/audio.wav` + `data/timeline.json`
   (beats, compases, kicks, envolvente, palabras en tiempo del fragmento). Ajustar `S`, `E_MIX`, `DUR`, `start_bpm`.
4. **Plan de mundos**: 1 mundo por frase (1.5-3.5 s cada uno), cortes en compases. Escribir la tabla
   `seq` en `src/director.js` y los `events` (flash/zoom/shake/rgb) en palabras fuertes.
5. **Mundos** en `src/worlds/wN.js` (plantilla en `referencias/plantilla-mundo.js`).
6. **Revisar** con previews + hoja de contactos (nunca renderizar todo a ciegas):
   `node tools/preview.js /tmp/pv 0:44.9:0.6 && python3 tools/sheet.py /tmp/pv /tmp/pv.jpg 10 216`
   y leer la imagen. Corregir, repetir en los tiempos con problemas.
7. **Render**: `node tools/render.js --workers 3` (≈10 min para 45 s) → `out/x.mp4` (máster CRF16, ~250 MB)
   + `out/x_tiktok.mp4` (2 pasadas 10 Mbps, ~57 MB: cabe en el límite de subida de Android).
8. Revisar el mp4 (`referencias/revision.sh`), enviar con SendUserFile el `_tiktok.mp4`, commit + push.

## 2. Setup del motor (una vez por sesión)
```bash
cp -r skills-para-canciones/motor nuevo-video && cd nuevo-video
npm install three@0.187 @fontsource/press-start-2p   # Playwright y Chromium ya vienen preinstalados
mkdir -p out   # out/ y node_modules/ van en .gitignore (no subir audio con copyright)
```
Chromium headless con SwiftShader (flags en `tools/browser.js`). ffmpeg, librosa, soundfile, scipy disponibles.

## 3. Reglas de oro (errores que ya costaron tiempo)
Ver `referencias/lecciones.md`. Lo más importante:
- **Texto nunca cortado**: usar siempre `this.frame(bloque, d)` para la cámara (calcula la distancia mínima
  para que la fila más ancha ocupe ≤ 80 % del ancho) y `this.stack(...)` para apilar filas que se auto-ajustan.
- Texto ~7 % por encima del centro; nada importante en el 20 % inferior ni en el 12 % superior
  ni pegado a la derecha (botones de TikTok).
- Flashes: se mezclan en HDR lineal → la intensidad se eleva al cuadrado (ya hecho en el director);
  un flash de 0.5 ya es mucho.
- Cuando la cámara pasa al siguiente bloque, el bloque anterior debe salir (`exitAt` shrink/explode/drop)
  o quedará medio cortado en el borde.
- Brillo: soles/lunas con glow ≤ 0.25; el bloom ya está activo.
- Revisar SIEMPRE una hoja de contactos cada 0.6 s antes del render final.

## 4. Mensaje final al usuario (formato que funcionó)
Qué archivo se envía y su tamaño; qué parte de la canción y por qué (ser honesto si no se pudieron ver
estadísticas); cómo se ve (mundos); avisos (letra sacada de oído → corregible en `data/lyrics.json`);
consejo de publicación (dejar el audio, texto con hashtags); rama de git; cómo regenerar.
