# Invocación de esqueletos: animación 3D estilo bloques

Video terminado: **`video/esqueletos.mp4`** (10 s · 1920×1080 · 60 fps · con sonido)

| Segundo | Qué pasa |
|---|---|
| 0 – 3 | Se dibuja el círculo mágico, salen rayos de luz y los 5 esqueletos salen de la tierra uno por uno |
| 3 – 8 | Voltean a la cámara, sacan el arco, apuntan y disparan flechas que pasan zumbando junto a la cámara |
| 8 – 10 | Brillan, se rompen en pedazos y desaparecen en humo mágico |

Todo es original y está hecho con código: modelos, texturas pixeladas, bosque, efectos y sonidos.
No se usa ningún archivo de otro juego.

---

## Cómo usarlo

Necesitas **Node.js 18+** y **ffmpeg**. La primera vez:

```bash
cd animacion-mobs
npm install
npx playwright install chromium
```

| Quiero… | Comando |
|---|---|
| Verlo en el navegador (con barra de tiempo y sonido) | `npm run vista` y abre http://localhost:8080 |
| Sacar el video MP4 | `npm run render` → `video/esqueletos.mp4` |
| Sacarlo más rápido con tarjeta de video | `node render.mjs --gpu` |
| Video sin sonido | `node render.mjs --sin-audio` |
| Solo unas imágenes para revisar | `node render.mjs --cuadros 0,300,540` → carpeta `build/` |
| Solo el sonido | `npm run audio` → `build/sonido.wav` |

> Cada cuadro se dibuja por separado y siempre sale igual, así que el video queda perfectamente fluido aunque tu compu sea lenta (solo tarda más en generarse).

---

## Hacer el video más largo

Todo se cambia en **`web/config.js`**:

1. Sube `duracion` (por ejemplo `duracion: 20`).
2. Mueve el `desaparece` de cada mob (por ejemplo a `18`).
3. Dales más acciones. El esqueleto entiende:
   - `'mirar'`: voltea hacia la cámara
   - `'apuntar'`: levanta el arco
   - `'disparar'`: suelta una flecha (al menos 1 segundo después de `'apuntar'`)
   - `'bajar'`: baja el arco (luego puede volver a `'apuntar'`)

   ```js
   acciones: [
     ['mirar', 3.4],
     ['apuntar', 4.3],
     ['disparar', 6.8],
     ['disparar', 8.5],
     ['bajar', 10],
     ['apuntar', 13],
     ['disparar', 15],
   ],
   ```
4. Agrega cuadros clave a la cámara hasta el nuevo final (`giro`, `radio`, `altura`, `mirarAltura`), en el formato `[segundo, valor]`.

El círculo grande, los sonidos y el final se acomodan solos.

## Agregar más esqueletos

Copia uno de los bloques de la lista `mobs` en `web/config.js` y cambia `pos` (posición `[x, z]` en bloques), `aparece`, `desaparece` y sus `acciones`.

## Agregar otro mob (zombie, creeper, araña…)

Ya viene una **plantilla que funciona**: `web/mobs/plantilla.js`, un muñeco de bloques que sale de la tierra, levanta los brazos y mira a la cámara.

1. Cópiala como `web/mobs/zombie.js` y cambia el nombre de la clase (`MobPlantilla` → `Zombie`).
2. Cambia los colores, las piezas del cuerpo (medidas en pixeles: 16 pixeles = 1 bloque) y el movimiento en `posar(t)`.
3. Regístralo en `web/mobs/index.js`:
   ```js
   import { Zombie } from './zombie.js';
   export const MOBS = { esqueleto: Esqueleto, plantilla: MobPlantilla, zombie: Zombie };
   ```
4. Úsalo en `web/config.js`:
   ```js
   { tipo: 'zombie', pos: [3, -2], aparece: 2, desaparece: 9 },
   ```

Cada mob nuevo trae gratis el círculo mágico, el rayo y las partículas al aparecer, y el destello y la explosión en pedazos al desaparecer.

---

## Qué hay en cada carpeta

| Archivo / carpeta | Qué es |
|---|---|
| `web/config.js` | **Todo lo que se puede cambiar**: duración, mobs, cámara, colores, cielo |
| `web/mobs/` | Los mobs: `esqueleto.js`, `plantilla.js` y `base.js` (lo que todos comparten) |
| `web/efectos/` | Círculo de invocación, rayos, partículas de aparecer y desaparecer |
| `web/mundo/bosque.js` | El bosque de bloques, pasto, flores, luciérnagas y neblina |
| `web/audio/sonido.js` | Todos los sonidos, sintetizados con código (sin archivos de audio) |
| `web/motor/` | Render 3D, cámara, texturas pixeladas, partículas |
| `render.mjs` | Dibuja cada cuadro y arma el MP4 con ffmpeg |
| `servidor.mjs` | Servidor para verlo en el navegador |
