# Lecciones aprendidas (Amor Explosivo + Apuesto por ti) — leer antes de tocar el motor

## Encuadre y tamaños (números clave)
- Cámara fov 50, 9:16 → a distancia `d`: alto visible = 0.9326·d, ancho visible = 0.5246·d.
- Fuente Press Start 2P rasterizada a 8 px: una palabra de n letras mide `8n − 1` voxels de ancho
  (+2 con contorno) y 8 de alto. Ancho en mundo = voxels × size.
- Ancho seguro: fila más ancha ≤ 0.8 × 0.5246 × d  →  `d ≥ ancho / 0.42`.
  `frame()` ya lo impone (opción `fill`, por defecto 0.8). NO usar fill > 0.86: los golpes de zoom
  del director (+2-20 %), el rebote del slam/pop (+9 %) y el roll cortan el texto.
- `maxW` típico 15.5 unidades → d mínima ≈ 37.
- `stack(línea, [{words, size, style, key, anim}], {pos})`: una fila por elemento, se encoge sola.
  Cuidado: `words` filtra por texto exacto (con signos: `'BESARTE?'`, `'«PARA»'`, `'¡AMOR'`).
  Si una palabra se repite en la línea, aparecerá en las dos filas.
- `frame(b, d, {x, y, up, tx, fill})`: `up` sube el texto (0.07 por defecto, 0.1-0.14 si hay
  objetos debajo, 0 para centrar).

## Errores de shader / three.js
- GLSL: "ternary operator is not allowed for opaque types" → no hacer `texture2D(c ? a : b, ...)`;
  envolver en una función `compose(uv)` y llamarla varias veces.
- `spriteMesh` consume `opts.scale` como escala de voxel → `World.sprite` pasa `scale: undefined`
  y aplica la escala al objeto (si no, sale doble de grande).
- El glifo '♪' no existe en PS2P → usar el sprite `MUSIC`. « » ¡ ¿ y acentos sí existen.
- `readPixels` devuelve la imagen al revés → ffmpeg `-vf vflip`.
- Para que algo nunca quede tapado (créditos), colgarlo de la cámara: `this.scene.add(this.camera)`
  y `parent: this.camera`, a 10 unidades (escala ~0.03 para texto).
- Un texto que debe verse derecho mientras la cámara gira con `roll = r` → `rotation.z = -r`.

## Visual
- Flash: `mix(col, blanco, f)` en HDR lineal → 0.17 ya gris-lava todo. Se usa `f²`.
- Partículas con glow alto + bloom = neblina. Glow 0.4-0.8 para explosiones, 1.2-1.5 solo chispas pequeñas.
- Lunas/soles: glow ≤ 0.25 o se queman.
- Pizarra/fondos planos grandes parecen "pantalla verde": tamaño ≤ 1.3× el ancho del texto y añadir
  manchas/textura (voxels finos de colores parecidos).
- Grano y scanlines muy bajos (0.02) — TikTok los convierte en bloques.
- La cámara no debe atravesar el texto (sale gigante y cortado): subir por encima.
- Plano general corto: con ease `'x'` (expo) la cámara llega en 0.1 s y no se ve; usar `'io'`.

## Rendimiento (4 CPU, SwiftShader)
- ~0.45 s/frame render + lectura; 3 workers en paralelo → 45 s de video ≈ 9-10 min.
- MSAA 4 por defecto (`?msaa=4`). Previews: ~0.6 s por imagen.
- Máster CRF 16 ≈ 45 Mbps (250 MB) por las partículas → siempre generar también la copia de 10 Mbps.

## Entorno / herramientas
- Bloqueados: YouTube, TikTok, webs de letras, HuggingFace. vidIQ: sin créditos (no insistir).
- `sleep` largo en primer plano está bloqueado: lanzar renders con `run_in_background` y esperar con
  un `until grep -q ... ; do sleep 5; done` en segundo plano o con Monitor (expira a los 30 min).
- El hook de Stop pide commit + push de todo cambio.
- El email del usuario es privado: nunca enviarlo a servicios externos.

## Apuesto por ti (magia, 58 s, 22 mundos)
- **Letra que no está en internet**: separar voz (`tools/separar_voz.py`, modelo Kim_Vocal_2 desde
  GitHub releases) → Whisper turbo con sherpa-onnx (`tools/transcribir.py`) → corregir con los
  subtítulos del edit → `tools/alinear.py` pega cada palabra a una sílaba. Avisar que puede fallar alguna.
- **Hoja de contactos en dos niveles**: primero todo el video cada 0.4-0.5 s (12 columnas, 180 px), luego
  una hoja de 4 columnas a 400 px con los fotogramas dudosos. Así se ven letras borrosas y cortes.
- Los fotogramas de "slam" (la palabra entra gigante) parecen cortados en la hoja: es normal si a
  los 0.2 s ya está en su sitio; mirar el fotograma siguiente antes de "arreglar".
- **Texto cortado arriba** cuando la cámara baja a un objeto (ruleta, rueda): el bloque debe explotar
  0.3 s antes de que empiece el movimiento, y la cámara mantener el plano hasta entonces.
- **Tragaperras/objetos grandes**: calcular el ancho real (mueble + bombillas + palanca) y la distancia
  al FRENTE del objeto, no a su centro. A escala 0.78 y 28 u. del frente el título JACKPOT se cortaba.
- **Letras de constelación**: con `starSize` 56 y letras de 2.6 u. salían manchas; con 30-34 y
  `lineW` 0.34-0.36 se leen. Quitar cosas brillantes detrás (rodillos blancos, polvo con glow 1.4).
- **Corazón/figura detrás del texto**: sus líneas brillantes tapan letras ("A♥OR"). Ponerla debajo del
  texto y que el portal salga de ella.
- **Dados/objetos que rebotan**: el segundo bote tapaba la última fila; bote bajo (3 u.) y z detrás del texto.
- **Clímax con todo blanco** (estrella blanca grande + explosión + flash 0.6) = imagen lavada. Flash 0.4
  y estrella más pequeña.
- **Transición de dominio**: el mundo que entra empieza oscuro (`uBright` 0.12 → 1 en 0.5 s), así la
  mancha de tinta con borde brillante se lee como "expansión". Título en overlay con `typeOn`.
- **Variedad** = lo que más gusta: cada frase con un objeto distinto (tambor de revólver, cartas, dados,
  moneda, ruleta, LED, vinilo, medidor…) y los poderes de cada personaje con su color (verde/oro
  Hakari, rosa/violeta Kirara). Repetir un motivo solo al final, como cierre.
- Render con mucha magia (GlowField/LineField + bloom): 0.75-1.0 s/frame por worker (3 workers).
- La copia `_tiktok` se limita a ~60 MB (límite de subida de Android ~72 MB): `render.js` ya calcula
  el bitrate según la duración.
