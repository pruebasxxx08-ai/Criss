# Expansiones visuales: magia, constelaciones, casino y expansiones de dominio

Módulos nuevos del motor (hechos para "Apuesto por ti", Hakari × Kirara). Están en `motor/src/magia/`
y `motor/src/worlds/kit.js`. Todo es función del tiempo `t` (sin estado), como el resto del motor.
Ejemplos completos que funcionan: `motor/src/worlds/hakari.js`, `kirara.js`, `kirara2.js`.

## 1. Brillo: `GlowField` y `LineField` (`magia/glow.js`)
- `new GlowField(points, {scale: 40, pop, twinkle})` → estrellas aditivas con destello en cruz.
  `points: [{p:[x,y,z], c:'#hex', s: tamaño, t0, t1, spike: 0..1, k: brillo}]`. Aparecen en `t0` con un
  "pop", desaparecen en `t1`. Moverlas: `setPos(i, x, y, z)` y luego `done('pos')`.
  Tamaño en pantalla ≈ `s · 40 / distancia` px (s 30 a 40 u. de distancia ≈ 30 px).
- `new LineField(segs, {width})` → líneas que se dibujan solas. `segs: [{a, b, c, w, k, t0, d, t1}]`
  (`d` = tiempo en dibujarse). Mover: `setSeg(i, a, b)` + `done()`. Desvanecer: `f.u.uFade.value`.
- Ayudas: `circleSegs(r, n, {c, k, t0, dur, w, plane:'xz'})`, `starPolySegs(r, n, m, …)` (pentagrama 5/2).
- Añadirlos SIEMPRE con `this.light(f, padre?)` (los mete en la escena y en la lista de animación).

## 2. Constelaciones (`magia/constelacion.js`) — el poder de Kirara
- `new Constellation({text | geo, t0, dur, scale, color, starColor, lineW, starSize, lineK, starK, pop, pos})`
  dibuja la palabra con estrellas unidas por líneas, letra a letra (`order: 'ltr'`).
  `color` puede ser un array (un color por letra). Devuelve `.group`, `.w`, `.h` (ya escalados).
- Medidas: cada letra 4×6 unidades, avance 6.2 → **ancho = (6.2·n − 2.2)·scale**, alto = 6·scale.
- Glifos: A-Z, Ñ, vocales con tilde, `¿ ? ¡ !`, `7`, `-`, `×`, `♥`, `★`. Los demás números no existen
  (un glifo que falta deja un hueco): se añaden al objeto `G` como trazos en una rejilla 4×6.
- Geometrías libres: `strokesGeo([[[x,y],…], …])` (p. ej. una nota musical), `heartGeo(n, s)`
  (corazón de n estrellas, ancho ≈ 32·s), `randomConstellation(R, k, spread)` (cielo de fondo).
- **Legible** (probado): letras de 2.5-3.5 u. de alto → `scale 0.42-0.6, starSize 30-34, lineW 0.34-0.36,
  lineK 1.5-1.6, starK 1.6-1.7`. Con `starSize ≥ 56` en letras pequeñas salen "manchas".
  Figuras grandes (nota, estrella, corazón de 15-20 u.): `starSize 60-70, lineW 0.3-0.5, lineK 1.8-2`.
- Palabras largas: partir en filas ≤ 6 letras (`CONSTE / LACIÓN`, `CONS / TELA / CIÓN`). Una fila de
  12 letras no cabe nunca a una distancia en la que se lea.
- Truco bonito: las estrellas de la palabra ya están en el cielo (GlowField tenue con los nodos de
  `starText(txt).nodes`, `t1` = cuando aparece la constelación) y las líneas las unen al cantarla.
- Nada brillante detrás (rodillos, focos): mata la lectura. Cielo de estrellas ≤ 300 puntos.

## 3. Casino (`magia/casino.js` + `kit.js`) — el poder de Hakari
- `SlotMachine({symbols, title, bulbs, frame, top, spins:[{t0, t1, target, speed}], pull})` — 3 rodillos
  reales que frenan con rebote en `t1` mostrando el símbolo `target`. `update(t, brilloBombillas)`.
  Medidas a escala 1: mueble 30×24, ventana 23.8×9.6, frente en z = +8.4, título a y = +9.
  Escala 0.66-0.72 y cámara a ≥ 38 u. del frente para ver título + rodillos enteros.
  `frame.visible / marquee.mesh.visible / lever.visible = false` → solo rodillos (fondo gigante).
- `Roulette({pockets, radius, colA, colB, zero, rim, spin, ballSpin, drop, pocket})` — la bola cae en
  `drop` y acaba en la casilla `pocket` (0 = verde). `wheel.ball` para seguirla.
- `Cylinder({…})` + `load` / `clicks` / `spinT` / `spinEnd` — tambor de revólver (ruleta rusa).
- `cardGroup(rango, spriteDePalo)`, `diceMesh({body, pip})` + `DICE_FACE[n]`, `chipMesh(color)`,
  `Led7('8:88', {on, off, bright})` con `update('4:11')`, `Marquee(puntos, {colors, speed, size})`
  + `rectPath(w, h, paso)`, sprites `seven(c)`, `star5(c)`, `CHERRY`, `BELL`, `GEM`, `SPADE`, `DIAMOND`.
- `kit.js`: `casinoHall(w, {seed, floorY, carpetA, carpetB, …})` (pasillo con máquinas y lámparas),
  `chipRain(w, {n, t0, z, d, w, h, speed})` (fichas cayendo), `slab(w, {...})` (tapete/pared con textura).

## 4. Expansiones de dominio (`magia/dominio.js` + director)
- `magicCircle({r, t0, dur, color, color2, n, m, ticks, runes, width})` → `{group, meshes}`: anillos,
  marcas, estrella {n/m} y runas que se dibujan; girar `group.rotation.z` con t.
- `celestialSphere({r, t0, dur, color, color2, stars, seed})` → esfera celeste (meridianos, ecuador,
  banda del zodiaco + estrellas). Rotarla despacio = "estás dentro de su dominio".
- `DomainSphere({rim, inner, gridCol, grid, rimAmt})` → esfera con borde brillante (choque de dominios:
  dos esferas que se empujan + `Lightning` entre ellas). `s.u.uRimAmt.value` para el destello.
- Transición `{type: 'domain', pre: 0.5, post: 0.32, rim: '#2bff88', center: [0.5, 0.56]}`: el mundo
  nuevo se extiende como una mancha de tinta circular con borde brillante (sin `center` usa `portal()`
  del mundo que sale). El mundo que entra debe empezar oscuro (`bg.u.uBright` de 0.12 a 1) para que
  se lea como "dominio".
- Título "EXPANSIÓN / DE DOMINIO": `this.overlay(texto, {style, y: 0.37, size: 0.05})` (pegado a la
  cámara, nunca se corta) + `typeOn(malla, t, t0, 0.35, tFin)` (se escribe letra a letra).

## 5. Otras piezas mágicas (`kit.js`)
- `starSky(w, {n, r, colors, size, t0, dur})` cielo esférico de estrellas que titilan.
- `new Comets(w, [{t0, from, dir, speed, len, c}])` + `update(t)` estrellas fugaces.
- `new Lightning(w, {bolts, n, color, width})` + `update(t, pares[[V3, V3]], amplitud, on)` rayos.
- `new Equalizer(w, {n, width, height, rows, pos})` + `update(t, beat)` ecualizador voxel.
- `typeOn`, `popS(t, t0, dur, t1, s)` (escala con rebote para "pop").

## 6. Transiciones nuevas (`fx.js` modos 6 y 7 + formas de portal)
- `domain` (modo 6, ver arriba), `spin` (modo 7: remolino que gira y cambia de mundo a mitad).
- `portal` con `shape: 1` corazón, `2` diamante, `3` estrella de 5 puntas; `rim` color del borde;
  el centro sale de `portal(t)` del mundo que sale (`return this.project(posMundo, radioMundo)`).
  Queda genial si el portal nace de un objeto con la misma forma (estrella de constelación → portal
  estrella, puerta del casino → portal diamante, corazón de estrellas → portal corazón).

## 7. Ideas de escenas ya hechas (Apuesto por ti, 22 mundos)
Pasillo de casino con tragaperras; dominio verde con LED 4:11 en cuenta atrás y rodillos gigantes;
tambor de revólver que se carga bala a bala y gira (ruleta rusa); escalera real de corazones en abanico;
"MUSA" escrita en estrellas; dados verde/rosa que caen en 6-6; fachada del casino del día a la noche
con portal-diamante en la puerta; moneda corazón/estrella al aire; dominio celeste de Kirara; jackpot
7-7-7; ruleta cósmica con giro de cámara de 360° y estrella-portal; pentagrama de estrellas con notas y
ecualizador; medidor de tensión con aguja a MAX y rayos; red de estrellas que se vuelve corazón; título
HAKARI × KIRARA en estrellas con bombillas; rueda de la fortuna de constelaciones (♥ ★ 7 A K Q J);
vinilo con ondas de sonido; choque de dominios; tragaperras de corazones (jackpot = conexión);
final con dos círculos mágicos y el LED 4:11.
