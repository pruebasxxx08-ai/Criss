# Kit de animación de memes con tu personaje de Minecraft

Motor 3D propio (Three.js renderizado en Chromium sin pantalla) que convierte un meme de video en una
versión con tu skin, sincronizada con el audio original. Resultado de ejemplo: `../output/gordolfo_minecraft.mp4`.

## Cómo pedir un video nuevo (para el usuario)

Abre una sesión en este repo y manda **el video del meme** (y la skin si es otra). Con eso basta.
Frase útil: *"Lee animacion/GUIA.md y haz este meme con mi personaje"*.

## Flujo de trabajo (para Claude) — orden recomendado, sin re-derivar nada

1. **Analizar la referencia** (1 comando): `python3 tools/analizar_audio.py ref.mp4 proyectos/NOMBRE`
   → `audio.wav`, `cortes.txt` (planos), `golpes.txt` (sílabas/beats), `onda.png`, `tomas/` (1 cuadro por plano)
   y una plantilla `meme.json`. Mira `tomas/` con una sola hoja: `python3 tools/sheet.py hoja.png 5 1 proyectos/NOMBRE/tomas/*.png`.
2. **Llenar `meme.json`**: textos de la cabecera y la letra palabra por palabra (inicio de cada palabra
   usando `golpes.txt`). Ejemplo completo: `proyectos/gordolfo/meme.json`.
   Copiar la misma letra a `LYRICS` en `src/face.js` (con nº de sílabas) — de ahí sale el lip-sync de la boca.
3. **Escribir las tomas**: copiar `src/plantilla_toma.js` por cada plano a un `src/shots_NOMBRE.js` y
   registrar la lista `[id, inicio, fin, función]` en `SHOTS` de `src/film.js` (+ `FILM_END`).
   Reutiliza escenarios/efectos de la tabla de abajo antes de crear nuevos.
4. **Probar cuadros sueltos** (≈1,5 s por cuadro):
   `./build.sh && node tools/render.cjs --program film --times 1.2,3.4,6 --out out/p/f` (crear `out/p` antes)
   y mirarlos en una hoja: `python3 tools/sheet.py out/p/hoja.png 4 0.5 out/p/f_*.png`.
   Una sola toma: `--opts '{"only":"S03"}'`. Cámara libre de depuración: `--opts '{"cam":[x,y,z,tx,ty,tz,fov]}'`.
5. **Video final** (1 comando): `tools/hacer_video.sh proyectos/NOMBRE` (60 fps, ≈25 min para 29 s, en
   segundo plano) o `... rapido` (30 fps, ≈6 min). Sale en `../output/NOMBRE.mp4` + `out/NOMBRE/revision.png`.
   Ojo: el render usa `src/film.js` (la película registrada ahí), el JSON solo da texto y audio.
6. Commit + push de código, `proyectos/NOMBRE/` y el MP4 (`out/`, `dist/` y `node_modules/` están ignorados).

## Archivos

| Archivo | Qué es |
|---|---|
| `src/rig.js` | Personaje Minecraft con malla flexible (codos/rodillas se doblan suave), brazos slim, `setPose`, `setBuff` (músculos), `setHurt`, armadura |
| `src/face.js` | Expresiones pintadas en la skin + lip-sync por sílabas (`LYRICS`) |
| `src/shotkit.js` | Ayudas para tomas: `heroRig`, `setCam`, `faceAuto`, `breath`, `postDefaults`, `dofOn`, `aimInChar`, `faceYaw`, hacha al hombro |
| `src/sets.js` | Escenarios y personajes: `setCourtyard`, `setThroneRoom`, `setBattlements`, `setTown`, `setTowerTop`, `setRubble`, `makeBackdrop` (fondo anime con burbujas/rayos), `makeCloudSea`, `makeKing`, `makeDemon`, `makeKnight`, `makeAxe`, `addGoldArmor`, `envGold` |
| `src/world.js` | Mundo de bloques (`VoxelWorld`), cielo con nubes y sol (`makeSky`), `makeFireball`, `makeSunDisc` |
| `src/fx.js` | Partículas: `Sparkles`, `Embers`, `CubeBurst`, `Tears`, `Dust`, `makeRayBurst`, `makeGlowSprite` |
| `src/post.js` | Post-proceso: DOF, bloom, ACES, gradación (viñeta, saturación, flash, aberración, grano, líneas de velocidad, zoom radial, fundido) |
| `src/textures.js` | Texturas pixel-art procedurales (piedra, ladrillo, madera, oro, corazón...) |
| `src/shots_a.js`, `shots_b.js` | Las 19 tomas del meme Gordolfo: **el mejor catálogo de ejemplos** (poses, cámaras, efectos) |
| `src/plantilla_toma.js` | Plantilla comentada de una toma |
| `tools/render.cjs` | Render headless → PNG o video FFV1 sin pérdida |
| `tools/composite.py` | Cabecera + subtítulos palabra a palabra + audio → MP4 (lee `meme.json`) |
| `tools/hacer_video.sh` | Todo el pipeline en un comando |
| `tools/analizar_audio.py` | Cortes, golpes, onda y plantilla de proyecto desde el video de referencia |
| `tools/revisar.py`, `tools/sheet.py` | Hojas de contactos para revisar |

## Catálogo de tomas ya hechas (copiar y adaptar)

| Toma | Qué muestra | Útil para |
|---|---|---|
| S01 | Héroe con hacha + demonio al fondo, cámara se acerca | presentación, enemigo |
| S02 | Primer plano, cabeza inclinada, destello "ting" | cara presumida |
| S03 | Transformación con rayos, aura, flash | power-up |
| S04 | Dedo levantado frente al sol, contraluz | "no" con el dedo, señalar |
| S05 / S05b | Llorando abrazado al rey; fondo rosa con burbujas | drama, llanto anime |
| S06 | Saca bíceps con hacha, niega con la cabeza | presumir músculos |
| S07 | De espaldas frente al demonio, gesto con el brazo | sobre el hombro |
| S08 | Primer plano sonriente con guiño | guiño, coqueto |
| S09 | Levanta el hacha al sol, brillo dorado | clímax, gloria |
| S10–S11 | Armadura dorada, caballero NPC, corazón | interacción con NPC |
| S12 | Rezando / reverencia | gratitud |
| S13 | Bola de fuego sobre la mano en un pueblo | poder |
| S14 | Doble bíceps contra el cielo | pose de culturista |
| S15 | De espaldas en una torre con brazos en V y sol | victoria épica |
| S16 | Golpeado (rojo) con sangre en la boca | recibir daño |
| S17 | Primerísimo plano del ojo brillando | intensidad |
| S18 | Cuerpo como gelatina (wobble), flash y fundido a negro | final gracioso |

## Reglas aprendidas (evitan errores y vueltas)

- **Escala**: 1 píxel de skin = 1 unidad; personaje 32 de alto; cabeza de y=24 a 32; un bloque = 16.
- **Poses** (grados): brazo hacia adelante = x negativo; abrir brazo derecho = z negativo, izquierdo = z positivo;
  codo = número (dobla hacia adelante); cabeza x negativo = mirar arriba; `root.r` usa orden YXZ.
  Doble bíceps: `armR: [0,-90,-90,'ZYX'], elbowR: 110` (izquierdo con signos +).
- **La cara solo existe en el frente de la cabeza** (es Minecraft): usar vistas 3/4, nunca perfil puro.
- **Expresiones**: ojos `open, smug, closed, sad, happy, wide, blink, wink`; boca cerrada `closed, smile, grin, tongue`
  (la boca abierta la pone el lip-sync). Extras de `faceAuto`: `tears`, `eyeGlow`, `blood`.
  ⚠️ Los píxeles de ojos (x 42 y 45, y 9–10) y boca (x 10–13, y 14–15) están ajustados a la skin actual:
  con otra skin, revisar esas coordenadas en `src/face.js`.
- **Metal dorado**: usar `envGold` y rugosidad ≥0.6; con `RoomEnvironment` y caras planas se quema a blanco.
- **Bloom**: umbral 1.0 (HDR lineal). Más bajo lava los cielos. Soles: pequeños y tenues, el bloom los agranda.
- **Las tomas son funciones puras del tiempo**: cualquier cuadro se renderiza solo, sin simular los anteriores.
- `render.cjs` necesita que la carpeta de salida exista; recompilar con `./build.sh` tras cambiar `src/`.
- Rendimiento: ≈1–1,7 s/cuadro con supersampling 1.5 → 29 s a 60 fps ≈ 25 min. Lanzarlo en segundo plano.
- Formato del meme: cuadrado 1080x1080 = cabecera 424 px + escena 1080x656. Subtítulos Liberation Serif 100 px,
  naranja (223,125,33) / amarillo (227,202,57). Sin cabecera: `composite.py --sin-cabecera` y renderizar con `--h 1080`.
  Vertical 9:16: `--w 1080 --h 1920` (la cámara toma el aspecto del render sola; revisar encuadres, el fov horizontal se estrecha).

## Requisitos

`npm install` (three + esbuild), ffmpeg, python3 con numpy y Pillow, Chromium de Playwright
(`require('playwright')`). Fuentes Liberation (`fonts-liberation`).
