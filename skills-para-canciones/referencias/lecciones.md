# Lecciones aprendidas (Amor Explosivo) — leer antes de tocar el motor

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
