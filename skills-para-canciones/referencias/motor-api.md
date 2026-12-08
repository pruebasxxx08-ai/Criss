# Mapa rápido del motor (para no tener que releer el código)

| Archivo | Qué hace |
|---|---|
| `index.html` | importmap de three + fuente PS2P; carga `src/main.js` |
| `src/main.js` | renderer 1080×1920, EffectComposer: WorldPass → Bloom → grade → Output. Expone `window.renderAt(t)`, `grab()` (RGBA base64, al revés), `png()`, `warm()`. `?preview&t=12.3` o `?preview&play` |
| `src/director.js` | `seq` (mundo, t0, t1, transición de salida) + `events` `[t, 'flash'|'zoom'|'shake'|'rgb', cantidad, caída, color]`; golpes de cámara por compás; fundido a negro al final. Casos `domain` (tinta circular con borde) y `spin` (remolino) |
| `src/fx.js` | WorldPass: compone mundo A/B con transiciones (portal círculo/corazón/diamante/estrella `shape 0-3`, whip, cut, glitch, iris, pixel, zoomblur, domain = modo 6, spin = modo 7) + zoom/roll/shake/RGB/flash globales; `gradeMaterial` (CA, viñeta, grano, scanlines, saturación) |
| `src/worlds/base.js` | clase `World`: `lyrics`, `stack`, `sprite`, `text`, `voxels`, `prop` (anim pop/drop/rise/zoom/spin/assemble/fly, salida shrink/explode/fall), `camPath`, `frame`, `look`, `project`, **`light(f, padre)`** (añade GlowField/LineField/Constellation/magicCircle), **`overlay(texto, {y, size, style})`** (texto pegado a la cámara); `buildCity`, `ringVoxels`, `setU` (también colores: uTint, uGlowAdd…); eases `io o i l x ix b s q` |
| `src/worlds/kit.js` | piezas reutilizables: `typeOn`, `popS`, `casinoHall`, `chipRain`, `starSky`, `Comets`, `Lightning`, `Equalizer`, `slab` |
| `src/magia/glow.js` | `GlowField` (estrellas aditivas con destello, t0/t1, setPos), `LineField` (líneas que se dibujan, setSeg, uFade), `circleSegs`, `starPolySegs` |
| `src/magia/constelacion.js` | `Constellation` (palabras/figuras hechas de estrellas), `starText`, `strokesGeo`, `heartGeo`, `randomConstellation`; fuente de trazos 4×6 |
| `src/magia/casino.js` | `SlotMachine`, `Roulette`, `Cylinder`, `cardGroup`, `diceMesh` + `DICE_FACE`, `chipMesh`, `Led7`, `Marquee` + `rectPath`; sprites `seven`, `star5`, `CHERRY`, `BELL`, `GEM`, `SPADE`, `DIAMOND` |
| `src/magia/dominio.js` | `DomainSphere` (esfera con borde brillante), `magicCircle` (círculo mágico que se dibuja), `celestialSphere` (esfera celeste) |
| `src/text.js` | `STYLE`: denji, denjiKey, reze, rezeKey, white, red, ice, warm, green, gold, chalk, chalkY, chalkP, purple, cyan, hakari, hakariKey, kirara, kiraraKey, jackpot, neon, starW, ink. `LyricBlock` anims de entrada: assemble, pop, slam, drop, type, zoom; `update(t, beat, {exitAt, exitStyle explode/drop/shrink, force, jitter, wave, float, lead})` |
| `src/voxel.js` | shader de cubos instanciados (ensamblar, explotar, ola, jitter, tinte, glow; geometría propia con `geometry`); `textMesh`, `spriteMesh`, `voxelMesh`, `col` |
| `src/sprites.js` | sprites pixel: HEART, heartColored(), BOMB, PIN, LIPS, SUN, CLOUD, MOUSE, LANTERN, GOOFY, APPLE, STAR, SPARKLE, FLOWER, SNOWFLAKE, PINE, CHAINSAW, DROP, MUSIC; generadores circleSprite, octagonSprite, rectSprite, splitSprite (corazón roto) |
| `src/particles.js` | `CubeCloud` (posiciones a mano), `Burst` (explosión/confeti/fuegos), `Field` (lluvia/nieve/polvo en bucle) |
| `src/bg.js` | fondo pixel: degradado + estrellas + franjas; `mode 1` rayos; `mode 2` rayas de peligro; `mode 3` nebulosa (`neb`, `nebA`, `nebB`); `uBright` para oscurecer; parallax con la cámara |
| `src/util.js` | eases, `rng(seed)`, `fbm1`, `Beat` (`pulse`, `barPulse`, `phase`, `env`) |
| `src/worlds/hakari.js`, `kirara.js`, `kirara2.js` | los 22 mundos de Apuesto por ti (magia, casino, constelaciones, dominios) |
| `src/worlds/w1-w4.js` | los 17 mundos de Amor Explosivo (ideas: luna, ciudad, feria, pizarra, bomba…) |
| `tools/preview.js` | PNGs sueltos: `node tools/preview.js dir 1.2 5 10:20:0.5` |
| `tools/sheet.py` | hoja de contactos de una carpeta de PNGs |
| `tools/render.js` | render paralelo por trozos + mux con `out/audio.wav` + copia `_tiktok.mp4` (≤ 60 MB) |
| `tools/prepare_audio.py` | corta el fragmento, fundido/cola, `timeline.json` |
| `tools/separar_voz.py` | voz / instrumental con MDX-Net ONNX (CPU) |
| `tools/transcribir.py` | Whisper (sherpa-onnx) sobre la voz: frases + sílabas |
| `tools/alinear.py` | `data/letra.txt` → `data/lyrics.json` (cada palabra en su sílaba) |
| `test/` | pruebas de fuente y rendimiento |

## Ideas de mundos ya hechas (reutilizables)
Amor Explosivo: luna con nubes → portal al sol con cara; ciudad nocturna con ratón; rayas de peligro +
corazón roto; feria con farolillos y fuego artificial en forma de corazón (portal); cara boba con
estrellas; pizarra con tiza y dibujos; bomba con cuenta 3-2-1; túnel de anillos-corazón; planeta corazón
con anillo y lunas; latido + electrocardiograma + flores; título gigante con fuegos; atardecer con
calendario; nieve con corazones que se abrazan; semáforo rojo/verde; tormenta motosierra vs bomba.
Apuesto por ti: ver la lista en `referencias/magia.md` (casino, dominios, constelaciones…).

## Nota de revisión
`ffmpeg -vf fps=1/0.75` toma los fotogramas a mitad de cada intervalo: el fotograma etiquetado
"4.50" es en realidad ≈4.875 s.
