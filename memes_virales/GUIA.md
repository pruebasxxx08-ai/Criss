# Kit de animación de memes con tu personaje de Minecraft

Motor 3D propio (Three.js renderizado en Chromium sin pantalla) que convierte un meme de video en una
versión con tu skin, sincronizada con el audio original. Videos hechos:

| Video | Formato | Película (`src/film.js`) | Proyecto |
|---|---|---|---|
| `videos/gordolfo_minecraft.mp4` — "Yo al ver el precio de los psicólogos" | cuadrado 1080x1080 | `gordolfo` (19 tomas, `shots_a/b.js`) | `proyectos/gordolfo/` |
| `videos/navidad.mp4` — "Yo cuando suena el timbre del último día de clases" (All I Want for Christmas Is You) | vertical 9:16 1080x1920 | `navidad` (18 tomas, `shots_nav_a/b.js`) | `proyectos/navidad/` |
| `videos/gym.mp4` — "Yo después de mi primer día en el gym (según yo)" (Metamorphosis – INTERWORLD) | vertical 9:16 1080x1920, ss 2 | `gym` (16 tomas, `shots_gym.js`) | `proyectos/gym/` |

## Cómo pedir un video nuevo (para el usuario)

Abre una sesión en este repo y manda **el video del meme** (y la skin si es otra). Con eso basta.
Frase útil: *"Lee memes_virales/GUIA.md y haz este meme con mi personaje"*.

## Flujo de trabajo (para Claude) — orden recomendado, sin re-derivar nada

1. **Analizar la referencia** (1 comando): `python3 tools/analizar_audio.py ref.mp4 proyectos/NOMBRE`
   → `audio.wav`, `cortes.txt` (planos), `golpes.txt` (sílabas/beats), `onda.png`, `tomas/` (1 cuadro por plano)
   y una plantilla `meme.json`. Mira `tomas/` con una sola hoja: `python3 tools/sheet.py hoja.png 5 1 proyectos/NOMBRE/tomas/*.png`.
2. **Llenar `meme.json`**: textos de la cabecera y la letra palabra por palabra (inicio de cada palabra
   usando `golpes.txt`). Ejemplos completos: `proyectos/gordolfo/meme.json` (cuadrado) y
   `proyectos/navidad/meme.json` (vertical, letra animada, rótulos de cómic, cabecera decorada).
   Campos nuevos: `"pelicula"` (nombre en `FILMS` de `src/film.js`), `"formato": {"w":1080,"h":1480}` (escena sin cabecera).
   Si la película registra `config`, el lip-sync sale solo de la `letra` del JSON (`setLyricsFromConfig`);
   si no, copiar la letra a `LYRICS` en `src/face.js` (con nº de sílabas).
3. **Escribir las tomas**: copiar `src/plantilla_toma.js` por cada plano a un `src/shots_NOMBRE.js`, juntar la
   lista `[id, inicio, fin, función]` en un `src/film_NOMBRE.js` (ver `film_navidad.js`) y registrarla en
   `FILMS` de `src/film.js` con `{shots, end, config, pointRef}`.
   Reutiliza escenarios/efectos de la tabla de abajo antes de crear nuevos.
4. **Probar cuadros sueltos** (≈1,5 s por cuadro):
   `./build.sh && node tools/render.cjs --program film --opts '{"film":"navidad"}' --w 540 --h 740 --ss 1 --times 1.2,3.4,6 --out out/p/f`
   (crear `out/p` antes; sin `film` usa gordolfo; para vertical usar la mitad del formato, 540x740)
   y mirarlos en una hoja: `python3 tools/sheet.py out/p/hoja.png 4 0.5 out/p/f_*.png`.
   Una sola toma: `--opts '{"only":"S03"}'`. Cámara libre de depuración: `--opts '{"cam":[x,y,z,tx,ty,tz,fov]}'`.
5. **Video final** (1 comando): `tools/hacer_video.sh proyectos/NOMBRE` (60 fps; ≈25 min para 29 s cuadrado,
   ≈70 min para 37 s vertical; en segundo plano) o `... rapido` (30 fps). Sale en `videos/NOMBRE.mp4` + `out/NOMBRE/revision.png`.
   El JSON elige la película (`pelicula`) y el tamaño (`formato`); además da texto y audio.
   Volumen: medir con `ffmpeg -i proyectos/X/audio.wav -af ebur128=peak=true -f null -` y poner `"ganancia_db"`
   para quedar cerca de -14 LUFS con el pico (Peak) por debajo de -1 dBFS (navidad: -15,5 → +2 dB).
   Probar la composición de un cuadro sin video: `python3 tools/composite.py --config proyectos/X/meme.json --scene cuadro.png --frame 12.9 --png prueba.png`.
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
| `src/textures.js` | Texturas pixel-art procedurales (piedra, ladrillo, madera, oro, corazón, nieve, hielo, pizarrón, lockers, pino nevado, lámpara...) |
| `src/shots_a.js`, `shots_b.js` | Las 19 tomas del meme Gordolfo: **el mejor catálogo de ejemplos** (poses, cámaras, efectos) |
| `src/xmas.js` | Navidad: NPCs (`makeNPC('kid'|'teacher'|'santa')` con caras `NPCFace`), `addSantaHat`, `addBackpack`, `addScarf`, pupitre, reloj (`setClock`), timbre, puerta, `makeXmasTree`, regalos, muñeco de nieve, foquitos, farol; efectos `Snowfall`, `Confetti`, `Fireworks`, `Papers`, `ShockRings`, `SnowPuff`, `makeDuskSky` |
| `src/xmas_sets.js` | Escenarios: `setClassroom` (salón con pizarrón, ventanas nevadas, `CLASS`), `setHallway` (pasillo con lockers), `setSchoolFront` (fachada), `setTownSquare` (plaza con árbol gigante y pista de hielo, `PLAZA`), luces `classroomLights`/`hallwayLights`/`plazaLights`, `envDusk` |
| `src/shots_nav_a.js`, `shots_nav_b.js` | Las 18 tomas del meme navideño (salón, pasillo, salida, plaza): poses sentado (`SIT`), correr (`runPose`), bailes (`dancePose`) |
| `src/film_navidad.js` | Lista de tomas y tiempos de la película `navidad` |
| `src/gym_sets.js` | Gym phonk: `setGym` (espejo real con `Reflector`, neón `makeNeon`, rack, banca), `makeDumbbell` (con texto "1 KG"), `makeBarbell`, `gymLights`; recámara `setBedroom` (cama, despertador, póster) y `bedroomLights` |
| `src/shots_gym.js`, `src/film_gym.js` | Las 16 tomas del meme del gym. Tiempos en `T` (medidos en el audio, cortes cada medio compás en el drop); `beat(t)` = golpe de cada corchea |
| `src/plantilla_toma.js` | Plantilla comentada de una toma |
| `tools/render.cjs` | Render headless → PNG o video FFV1 sin pérdida |
| `tools/composite.py` | Cabecera + subtítulos palabra a palabra + audio → MP4 (lee `meme.json`) |
| `tools/texto_animado.py` | Letra animada estilo `navidad` (`lento`, `grande`, `pop` en trozos), rótulos (`comic` con estallido, `ola` letra por letra) y cabecera con gorrito de Santa y foquitos al ritmo |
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

### Tomas del meme navideño (`shots_nav_a.js` / `shots_nav_b.js`)

| Toma | Qué muestra | Útil para |
|---|---|---|
| S01 | Salón aburrido, cámara viaja hasta el héroe con el cachete en el puño | presentación, aburrimiento |
| S02 | Rezando con ojos cerrados, brillitos; guiño a cámara | pedir un deseo |
| S03 | Pizarrón legible ("Tarea: págs. 1 a la 500") y sube al reloj | chistes escritos, espera |
| S04 | Todo el salón voltea al reloj a la vez | reacción grupal |
| S05 | Mochila puesta, sudando, temblando | ansiedad, impaciencia |
| S06 | Reloj en primerísimo plano con dolly-zoom | cuenta regresiva |
| S07 | Timbre sonando (ondas, rayos) y el salón brinca | el gran momento |
| S08 | Se levanta en tiempo bala, papeles, ojos brillando | transformación de felicidad |
| S09 | Posición de arranque de carrera | antes de salir corriendo |
| S10 | Revienta la puerta del salón (astillas) | salida explosiva |
| S11 | Corre por el pasillo, avienta la mochila que explota en hojas y confeti | carrera, euforia |
| S12 | Contrapicado: sale volando de la escuela hacia el atardecer | libertad |
| S13 | Aterrizaje de superhéroe en la nieve; le cae el gorro de Santa | llegada épica |
| S14 | Baile con los niños frente al árbol | fiesta |
| S15 | Se desliza de rodillas en el hielo, dedo arriba y guiño | presumir |
| S16 | Esquiva bolas de nieve estilo Matrix | acción cómica |
| S17 | Santa le ofrece regalo, el héroe lo rechaza; zoom a la cara de Santa | rechazo, sorpresa |
| S18 | Árbol se enciende de abajo a arriba, fuegos artificiales, V de victoria, fundido | final |

### Tomas del meme del gym (`shots_gym.js`)

| Toma | Qué muestra | Útil para |
|---|---|---|
| G01–G02 | Flaquito (`setBuff(-0.42)`) no puede con la pesa rosa de 1 kg; sudor (`Tears` en la cabeza); compas mamados (`makeNPC` + `setBuff`) | antes / debilidad |
| G03 | De espaldas frente al espejo real: el reflejo saca bíceps (cámara a un lado para que el cuerpo no tape el reflejo) | espejo |
| G04 | Primer plano: luces que parpadean, ojos que se encienden en rosa, cámara que se acerca hasta el drop | tensión antes del drop |
| G05 | Metamorfosis: cubos negros que salen volando, rayos rosas, músculos con `outElastic` | transformación |
| G06 | Doble bíceps y el espejo revienta (se oculta el `Reflector` y salen cubos de vidrio) | presumir, impacto |
| G07 | Barra gigante sobre la cabeza, piso rajado, polvo | fuerza |
| G08 | Ojo brillando con fondo phonk | intensidad |
| G09 | Tres compas voltean a la vez y hacen reverencia | reacción grupal |
| G10 | Caminata en cámara lenta (ciclo de caminar), chispas rosas | modo sigma |
| G11 | Armadura dorada y hacha al sol sobre un mar de nubes | fantasía épica |
| G12 | Guiño con destello y cuadro congelado cuando se corta la música | remate antes del corte |
| G13–G16 | Recámara: acostado (`lying()`), despertador, gelatina, se cae de la cama, llora en el piso, "ya no fui" con zoom que gira | la realidad / remate |

## Reglas aprendidas (evitan errores y vueltas)

- **Escala**: 1 píxel de skin = 1 unidad; personaje 32 de alto; cabeza de y=24 a 32; un bloque = 16.
- **Poses** (grados): brazo hacia adelante = x negativo; abrir brazo derecho = z negativo, izquierdo = z positivo;
  codo = número (dobla hacia adelante); cabeza x negativo = mirar arriba; `root.r` usa orden YXZ.
  Doble bíceps: `armR: [0,-90,-90,'ZYX'], elbowR: 110` (izquierdo con signos +).
- **Acostado**: `root` está en los pies; `root.r = [roll, 0, 90]` deja el cuerpo a lo largo de -X; roll -90 boca arriba,
  0 de lado mirando a +Z, 90 boca abajo. Para que la cara se vea derecha en pantalla, `setCam(..., { roll: 90 })`.
- **Espejo**: `Reflector` de three (un render extra; solo en las tomas que lo ven). El cuerpo tapa su propio reflejo si
  la cámara está justo detrás: moverla de lado. Textos en paredes salen al revés en el reflejo (es correcto).
- **Render en paralelo**: dos o tres `render.cjs` a la vez con `--from/--to` distintos sí aceleran (SwiftShader no usa
  todos los núcleos); luego unir con `ffmpeg -f concat`.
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
  Vertical 9:16 (TikTok/Reels/Shorts): cabecera 440 + escena 1080x1480 = 1080x1920. La cámara toma el aspecto
  sola, pero el fov horizontal se estrecha (medio fov horiz. = atan(0.73·tan(fov/2))): encuadres más abiertos,
  textos del escenario apilados y angostos. Letra entre 0.6 y 0.72 de la escena (abajo la tapa la interfaz de TikTok).
  Si en una toma la letra tapa texto del escenario (pizarrón, letreros) o lo importante (el reloj), muévela solo en
  ese tramo con `subtitulos.posiciones` (ver `proyectos/navidad/meme.json`: va debajo del pizarrón y, cuando la
  cámara sube, pasa arriba del reloj; los cambios de altura se esconden en paneos o cortes). Revisar el video final
  cada 0,5 s (`ffmpeg -i video.mp4 -vf fps=2,scale=216:384 f_%03d.png` + hojas de 15) antes de darlo por bueno.
  Gorro de la cabecera: `cabecera.gorro` (`tam`, `giro`, `dx`, `alto`); que se lea la primera letra completa.
- **Partículas**: `gl_PointSize` va en píxeles, así que `setPointScale` (en `film.js`) las escala con la resolución
  interna (`pointRef` = alto·ss con que se afinó la película: gordolfo 984, navidad 740). Afinar en pruebas con esa
  resolución. Los copos pegados a la cámara se desvanecen (`uNear`); si no, salen manchas grises gigantes.
- **Hielo / superficies brillantes**: rugosidad ≥0.3 y luces de contorno altas (≥30° de elevación). Con rugosidad
  0.1 y luces rasantes el reflejo especular se vuelve una neblina blanca con el bloom.
- **Piel negra del héroe**: necesita luz de relleno frontal suave para que se lea la cara; los sprites de brillo
  aditivos entre cámara y cara la lavan a gris (ponerlos detrás).
- **Cámara que cambia de lado**: interpolar en arco alrededor del personaje; un `lerp` recto lo atraviesa.
- **Puertas en edificios de vóxeles**: vaciar varios bloques de fondo (vestíbulo) para que se vea la luz de adentro.
- **Mapas de entorno propios** (`PMREMGenerator.fromScene`): esfera dentro del plano lejano y fondo con color.
- Rendimiento vertical: ≈1,8 s/cuadro a 1080x1480 ss 1.5 → 37 s a 60 fps ≈ 70 min. Componer ≈ 2 min.

## Requisitos

`npm install` (three + esbuild), ffmpeg, python3 con numpy y Pillow, Chromium de Playwright
(`require('playwright')`). Fuentes Liberation (`fonts-liberation`).
