---
name: short-del-bosque
description: Hace un short completo para el canal "Ven conmigo al bosque" de principio a fin, en este orden - elige la idea con más probabilidad de pegar, escribe el guion con la fórmula y los 11 ganchos, lo revisa, renderiza el video 3D con las skins de bloques del canal y al final pone la voz de Armando (ElevenLabs) sincronizada con los subtítulos. Úsala cuando el usuario pida un video, short, guion, idea viral o voz para su canal, o diga "haz otro como el del árbol".
---

# Short del bosque: de la idea al MP4 con voz

El usuario hace shorts animados en español con personajes de bloques. Su modelo es SoyGelo
(formato "En este pueblo nadie…"). Su sello es el bosque. Escribe rápido y con faltas; responde
en español sencillo, corto y sin tecnicismos.

Referencia de todo lo que ya sabemos: el doc "Banco de ideas y ganchos – Ven conmigo al bosque"
(https://claude.ai/artifact/YNcqJx5tLFTJfakkcm9KcE). Léelo con el conector de Claude Docs
(`read` con ref project `fe10001d-a76a-4fec-8743-a5a9b2f83aa3`) antes de elegir idea: ahí están
sus métricas, las de SoyGelo, las 20 ideas, los ganchos que más rinden y su checklist.
Primer video hecho con esta skill: pestaña "Guion: Te vuelves árbol" del mismo doc y la carpeta
`video/` de este repo.

## Orden de trabajo (no lo cambies)

El usuario quiere: **guion primero, revisarlo, video después, voz AL FINAL** (la voz pide
permiso y gasta créditos; si va primero se pierde tiempo). Pide permiso solo cuando de verdad
haga falta y agrupa las preguntas en una sola.

1. **Elegir la idea.** De las ideas del doc, toma la que copie la estructura de un outlier
   probado (un video que hizo varias veces el promedio de su canal) + el sello del bosque +
   lo que ya le funciona al usuario. Muestra los datos en una tabla (señal · video que lo
   prueba · resultado). Si vidIQ tiene créditos, compara 2–3 títulos con `vidiq_score_title`;
   si no, dilo y decide con los datos del doc.
2. **Guion** en una pestaña nueva del doc (no en el chat), con la fórmula de abajo, unos
   300 palabras / ~2:00, tabla con columnas Tiempo · Voz · Escena · Sonido.
3. **Revisión "¿va a petar?"**: tabla con las 11 técnicas una por una (¿cumple?) + riesgos
   reales y cómo evitarlos. Nunca prometas que será viral.
4. **Video 3D** (ver "Pipeline de video"). Muestra cuadros de prueba antes del render completo.
5. **Voz** con Armando, frase por frase, y video ajustado a la voz (ver "Pipeline de voz").
6. Guarda todo en el repo (commit + push a la rama de la sesión) y manda el MP4 con
   `SendUserFile`.

## La fórmula y las 11 técnicas ("las 11 skills")

Cuando el usuario dice "usa las 11 skills" se refiere a esto:

1. **Regla absurda + castigo en 0–3 s** ("En este pueblo, si ___, te ___"), con cartel gigante en pantalla.
2. **4–6 ejemplos graciosos antes de 0:15**, uno por corte.
3. **La amenaza**: "Dicen que…", un misterio que hace cumplir la regla.
4. **Llegada del nuevo**: "Nos mudamos un lunes y nadie nos avisó" (su frase de siempre). Él rompe la regla.
5. **Reacción del pueblo**: café que cae, desmayo, grito (en amarillo).
6. **Pista rara**: algo que no cuadra (hojas en la puerta, el suelo respira…).
7. **El alcalde culpa al nuevo + castigo**: "Desde que llegaste… esta noche vas tú solo".
8. **Giro doble**: el monstruo no era malo (tenía frío, cosquillas…) y el malo era el alcalde.
9. **Pista falsa visual**: algo visible desde el principio que se revela al final (el bonsái con bigote).
10. **Momento emotivo** antes del cierre.
11. **Final en bucle + CTA conectado**: "Dale like o esta noche ___", y la última frase repite la primera.

Además: título en MAYÚSCULAS con "!!!", subtítulos grandes en todo el video, cortes cada
1–2.5 s, narración en primera persona, sin pausas, efectos de sonido en cada chiste.
Personajes propios: nunca uses los nombres de SoyGelo (Gelo, Gela).

## Personajes (skins en `video/skins/`, 64×64 formato estándar)

| Personaje | Skin |
| --- | --- |
| Protagonista (el usuario): capucha negra con cruz blanca | `protagonista.png` |
| Lía, la vecina (rosa y blanco) | `lia.png` |
| Mamá | `mama.png` |
| Niño | `nino.png` |
| Señora / vecina | `senora.png`, `vecina.png` |
| Alcalde: sombrero de copa, monóculo, bigote (va con `{ tophat: true }`) | `alcalde.png` |
| Abuelo de barba gris | `abuelo.png` |
| Vecino de gorra de cuadros | `vecino.png` |
| Extras: ladrón, oso (`{ ears: true }`), aldeanos, luto | `ladron.png`, `oso.png`, `aldeano1-3.png`, `luto.png` |

Las skins del alcalde, abuelo, vecino y extras las genera `video/make_skins.py` (el usuario
solo dio imágenes renderizadas). Imágenes originales en `video/refs/`. Si manda skins nuevas,
cópialas a `video/skins/` y, si son 64×64, úsalas tal cual.

## Pipeline de video (3D local, sin servicios externos)

El usuario pidió explícitamente: "hazlo tú en 3D desde aquí, no te compliques". No uses Canva
ni generadores de video de IA (ver "Lo que NO funciona").

Motor en `video/` (Three.js + Chromium sin ventana + ffmpeg):
- `src/engine.js` — personajes de bloques con skins (`makeChar`, `pose({walk, hug, point, armsUp, faint, shake, nod, look})`),
  escenografía (`village`, `house`, `tree` con caras `sad`/`old`, `textPlane` para carteles),
  luces (`sky`: day, night, warm, indoor, sepia), cámara (`camLerp`), `hugPair`.
- `src/shots.js` — una toma por corte: `shot(inicio, fin, build, update, overlay)`.
- `src/subs.js` — subtítulos `[inicio, fin, texto]` (uno por frase de voz).
- `src/main.js` — subtítulos palabra por bloque y `warp()` que ajusta el tiempo a la voz.
- `render.mjs` — render cuadro por cuadro a MP4 (720×1280, 24 fps).

Para un video nuevo: copia `video/` a `videos/<titulo-corto>/` (sin `node_modules`, `out`,
`audio`), reescribe `shots.js` y `subs.js` siguiendo el guion, y borra `src/timemap.js` hasta
tener la voz. Mientras no haya voz, deja en `src/timemap.js`:
`import { SUBS } from './subs.js'; export const TIMEMAP = SUBS.map(([a, b]) => [a, b, a, b]);`

Comandos (siempre con `NODE_PATH=/opt/node22/lib/node_modules`, Playwright es global):
```bash
cd videos/<titulo> && npm install                     # instala three
node render.mjs --frames 24,300,900,1500 --png out/test1   # cuadros de prueba (segundos)
node render.mjs out/tmp_video.mp4                     # completo, en segundo plano (~5 min / 2 min de video)
```
Revisa los cuadros de prueba juntándolos en una hoja (PIL) y mirándola. Errores que ya pasaron:
cámara dentro de un personaje, cartel cortado, número en la muñeca parpadeando (plano pegado
a la superficie: sepáralo 0.05), noche demasiado oscura (el protagonista es negro: usa luz de
contorno), oso o personaje de espaldas (pon la pareja de frente a cámara). No borres carpetas
con `rm` (está bloqueado): usa una carpeta de prueba nueva (`out/test2`, `out/test3`…).

## Pipeline de voz (ElevenLabs, AL FINAL)

- Voz: **Armando**, `voice_id` `XeB4AZhQvQjLpr8KEnlE` (mexicano, cálido, con humor). Es la de
  su canal. Confírmala con `creative_list_voices` (search "Armando", languages ["es"]); si no
  aparece en la cuenta conectada, pregunta antes de usar otra. Nunca inventes una voz.
- Modelo `eleven_v4` con etiquetas de emoción: `[excited]`, `[whispering]`, `[deadpan]`,
  `[shouting]`, `[nervous]`, `[angry]`, `[serious]`, `[softly]`.
- Crea un flujo con `creative_create_flow` ("<titulo> - voces") y pásalo a cada llamada.
- **Una llamada por frase de `subs.js`, `generations_count: 1`** (el usuario quiere gastar lo
  menos posible). Cuesta ~1 crédito por carácter: un guion de 2 min ≈ 1,800 créditos.
- Plan gratuito: límite de generaciones **por minuto**. Manda tandas de 5, descarga, y si sale el
  error de límite no reintentes en ese turno: programa `send_later` de 2 minutos y sigue.
- Descarga cada MP3 a `audio/NN.mp3` (NN = índice en `subs.js`) en cuanto esté listo: los
  enlaces caducan. `elevenlabsusercontent.com` está permitido en la red.
- Arma la pista y el ajuste de tiempo:
  ```bash
  node build_audio.mjs        # escribe src/timemap.js y out/voz.wav (pausa de 0.25 s entre frases)
  node render.mjs out/tmp_video.mp4
  ffmpeg -y -i out/tmp_video.mp4 -i out/voz.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/<titulo>_con_voz.mp4
  ```
  La voz manda: el video se acelera o alarga por tramos para que cada subtítulo caiga con su
  frase. Verifica que video y audio midan lo mismo y el volumen (`volumedetect`, max ≈ -1.5 dB).

## Lo que NO funciona (no pierdas tiempo)

- **vidIQ**: la cuenta suele estar en 0 créditos (se recargan el día 1 de cada mes). Revisa
  `vidiq_balance` (gratis) antes de cualquier llamada que cueste.
- **Canva video**: el plan gratuito no permite Seedance; subir imágenes a Canva falla porque el
  proxy bloquea `www.canva.com`, y el usuario no puede aprobar el permiso desde su app.
- **Ver la voz usada en flujos viejos**: ElevenLabs no muestra el `voice_id` de nodos anteriores;
  por eso está anotado arriba.
- Cambiar la red del entorno: el usuario solo puede "denegar" en su app; si hace falta, dale los
  pasos para hacerlo él en la configuración del entorno.

## Al terminar

- Commit y push de todo (el hook del repo lo exige); los intermedios (`out/tmp_video.mp4`,
  `out/voz.wav`, `out/test*`) van en `.gitignore`.
- Manda el MP4 con `SendUserFile` (render) y resume en pocas líneas: qué tiene, qué falta
  (música y efectos van en CapCut) y recuerda marcarlo como contenido con IA y "no es para niños".
