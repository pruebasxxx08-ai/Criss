# Mapa rápido del motor (para no tener que releer el código)

| Archivo | Qué hace |
|---|---|
| `index.html` | importmap de three + fuente PS2P; carga `src/main.js` |
| `src/main.js` | renderer 1080×1920, EffectComposer: WorldPass → Bloom → grade → Output. Expone `window.renderAt(t)`, `grab()` (RGBA base64, al revés), `png()`, `warm()`. `?preview&t=12.3` o `?preview&play` |
| `src/director.js` | `seq` (mundo, t0, t1, transición de salida) + `events` `[t, 'flash'|'zoom'|'shake'|'rgb', cantidad, caída, color]`; golpes de cámara por compás; fundido a negro al final |
| `src/fx.js` | WorldPass: compone mundo A/B con transiciones (portal círculo/corazón/diamante, whip, cut, glitch, iris, pixel, zoomblur) + zoom/roll/shake/RGB/flash globales; `gradeMaterial` (CA, viñeta, grano, scanlines, saturación) |
| `src/worlds/base.js` | clase `World`: `lyrics`, `stack`, `sprite`, `text`, `voxels`, `prop` (anim pop/drop/rise/zoom/spin/assemble/fly, salida shrink/explode/fall), `camPath`, `frame`, `look`, `project`; `buildCity`, `ringVoxels`, `setU`; eases `io o i l x ix b s q` |
| `src/text.js` | `STYLE`: denji, denjiKey, reze, rezeKey, white, red, ice, warm, green, gold, chalk, chalkY, chalkP, purple, cyan. `LyricBlock` anims de entrada: assemble, pop, slam, drop, type, zoom; `update(t, beat, {exitAt, exitStyle explode/drop/shrink, jitter, wave, float, lead})` |
| `src/voxel.js` | shader de cubos instanciados (ensamblar, explotar, ola, jitter, tinte, glow); `textMesh`, `spriteMesh`, `voxelMesh`, `col` |
| `src/sprites.js` | sprites pixel: HEART, heartColored(), BOMB, PIN, LIPS, SUN, CLOUD, MOUSE, LANTERN, GOOFY, APPLE, STAR, SPARKLE, FLOWER, SNOWFLAKE, PINE, CHAINSAW, DROP, MUSIC; generadores circleSprite, octagonSprite, rectSprite, splitSprite (corazón roto) |
| `src/particles.js` | `CubeCloud` (posiciones a mano), `Burst` (explosión/confeti/fuegos), `Field` (lluvia/nieve en bucle) |
| `src/bg.js` | fondo pixel: degradado + estrellas + franjas, o rayos (mode 1); parallax con la cámara |
| `src/util.js` | eases, `rng(seed)`, `fbm1`, `Beat` (`pulse`, `barPulse`, `phase`, `env`) |
| `src/worlds/w1-w4.js` | los 17 mundos de Amor Explosivo (ejemplos para copiar ideas) |
| `tools/preview.js` | PNGs sueltos: `node tools/preview.js dir 1.2 5 10:20:0.5` |
| `tools/sheet.py` | hoja de contactos de una carpeta de PNGs |
| `tools/render.js` | render paralelo por trozos + mux con `out/audio.wav` + copia `_tiktok.mp4` |
| `tools/prepare_audio.py` | corta el fragmento, cola instrumental, explosión final, `timeline.json` |
| `test/` | pruebas de fuente y rendimiento |

## Ideas de mundos ya hechas (reutilizables)
Luna con nubes → portal al sol con cara; ciudad nocturna con ratón; rayas de peligro + corazón roto;
feria con farolillos y fuego artificial en forma de corazón (portal); cara boba con estrellas;
pizarra con tiza y dibujos; bomba con cuenta 3-2-1; túnel de anillos-corazón; planeta corazón con anillo
y lunas; latido + electrocardiograma + flores; título gigante con fuegos; atardecer con calendario;
nieve con corazones que se abrazan; semáforo rojo/verde; tormenta motosierra vs bomba; tarjeta final.

## Nota de revisión
`ffmpeg -vf fps=1/0.75` toma los fotogramas a mitad de cada intervalo: el fotograma etiquetado
"4.50" es en realidad ≈4.875 s.
