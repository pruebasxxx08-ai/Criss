# Continuar el Generador de peleas anime

Todo lo que hace falta para seguir este proyecto en otra sesión. Se actualiza al final de cada tanda de trabajo.

## Ahora mismo

**Actualizado: 25 de diciembre de 2026.** Esta sección manda sobre el resto del documento. La app está entregada y no queda nada por hacer sin el dueño, así que la tarea programada que retomaba el trabajo está apagada (no borrada). Lo siguiente es su primera prueba real del taller: lo que diga manda sobre las cuentas de aquí.

### Lo que pide el dueño ahora

Vio la app terminada y dijo que está bien, pero que no es lo que quería. Quiere:

- **Anime de verdad**, con el aspecto de un video de referencia que mandó: calidad de serie de TV hecha con IA. Los bocetos dibujados por código no son el producto.
- **Gratis para él.** Kling queda como opción, no como requisito.
- **Reutilizar todo el código posible.**
- **Lo usará en el celular.** Todo tiene que poder hacerse con el dedo y en pantalla estrecha.
- Que el trabajo siguiera solo al renovarse los tokens, con este resumen siempre al día. Ya está hecho.

### La solución elegida: el Taller gratis

La fábrica se queda igual (duelo, poder, guion, personajes, montaje, sonido). Cambia quién dibuja y anima: un cuaderno que corre en una tarjeta gráfica gratuita de Google Colab (o Kaggle), con modelos abiertos.

1. La app prepara un **pedido** (texto compacto con personajes, planos y órdenes) y lo copia.
2. Desde el celular se abre el cuaderno con un toque, se pega el pedido y se pulsa ejecutar. El cuaderno pide solo la tarjeta T4, guarda cada pieza en Google Drive y, si se corta, sigue por donde iba.
3. El cuaderno devuelve un ZIP con fichas, dibujos y clips. La app lo abre y pone cada pieza en su plano.

Modelos elegidos. Todos se han abierto en su página de Hugging Face; las licencias son abiertas (Apache 2.0, salvo la que se indica):

| Para | Modelo | Archivos y notas |
|---|---|---|
| Dibujar | FLUX.2 klein 4B | `black-forest-labs/FLUX.2-klein-4B` (partes pequeñas), `unsloth/FLUX.2-klein-4B-GGUF` Q8_0, `unsloth/Qwen3-4B-GGUF` Q8_0. 4 pasos y hasta 512 trozos de texto. Acepta las fichas como referencia |
| Acabado anime | Ajuste de estilo para klein | `Sawata97/flux2_4b_koni_animestyle` (0,18 GB), palabra clave `anime_style`. **Sin él, klein dibuja historieta occidental** por mucho que se le pida anime. Copia de repuesto: `Atomic-Germ/flux2_4b_koni_animestyle-lora` |
| Animar, mitad «alto» (decide el movimiento) | Wan 2.2 de 4 pasos, de octubre | `jayn7/WAN2.2-I2V_A14B-DISTILL-LIGHTX2V-4STEP-GGUF`, archivo `…high_noise…_1030-Q4_K_M.gguf` (9,7 GB) |
| Animar, mitad «bajo» (dibuja las líneas) | AnimeGen I2V, hecho para anime sobre Wan 2.2 | `NullpoLab/AnimeGen-I2V-GGUF` `I2V_low_noise_Q4_K_M.gguf`, con el ajuste de 4 pasos `lightx2v/Wan2.2-Distill-Loras` `…low_noise_lora…1022` |
| Animar, de repuesto y por este orden | Wan 2.2 de 4 pasos entero; AnimeGen entero con los ajustes 1022; AniSora V3.2 de 8 pasos | `youcef079/Index-Anisora-V3.2-GGUF` para el último. La dirección `QuantStack/…` que salía en las búsquedas no existe |
| Texto del video | umT5 XXL | `city96/umt5-xxl-encoder-gguf` Q8_0 |

Los ajustes (LoRA) se suman al peso al abrirlo, antes de redondearlo (`ajustar()` y `con_ajustes()`); el archivo comprimido no se toca. También entiende los cambios directos de sesgos y normas que traen los ajustes 1022.

### Por qué el primer clip salía quieto

Con el ajuste de 4 pasos anterior (`lightx2v/Wan2.2-Lightning`, Seko V1) la imagen se queda congelada, también cuando se aplica exacto. Se comprobó con el mismo dibujo, la misma orden y la misma semilla (plano 9 del ejemplo, 416×240, 33 fotogramas):

| Mitad «alto» | Qué hace |
|---|---|
| AnimeGen + Lightning Seko V1 | Quieto de principio a fin |
| AnimeGen + ajuste 1022 | Se mueve mucho, pero el primer segundo está casi parado |
| **Wan 2.2 de octubre (1030)** | **Corre desde el primer fotograma.** Terminado con la mitad «bajo» de AnimeGen, líneas limpias y cara estable |

### Por qué lo que se movía rápido salía punteado

Con dos pasos de línea, la mano, la trenza y las puntas del pelo salían con una malla de puntos. Se compararon cinco repartos con el mismo arranque (plano 38, 848×480). La textura fina de más se mide contra el primer fotograma; 1 es la del dibujo:

| Ruido que queda tras cada paso | Textura | Tiempo |
|---|---|---|
| 1 · 0,9375 · 0,8333 · 0,625 · 0 (el de antes) | 1,091 | igual |
| 1 · 0,9375 · 0,8333 · 0,45 · 0 → **borrador** | 1,078 | igual |
| 1 · 0,9375 · 0,8333 · 0,625 · 0,3125 · 0 | 1,062 | un paso más |
| **1 · 0,9375 · 0,8333 · 0,5 · 0,2 · 0 → normal y alta** | **1,046** | un paso más |
| Mitad «bajo» con el ajuste Seko, dos pasos | 1,094 | igual |

Está en `cortes` de la receta `mezcla`. La cuenta de minutos de la app (`PASOS` en `src/motores/gratis.ts`) ya lo incluye.

### La prueba rápida y las órdenes de movimiento

- El panel del taller ofrece tres pedidos: la pelea entera, una **prueba de 3 clips** y solo dibujos. La prueba (`trozoDePrueba` en `src/motores/gratis.ts`) es el trozo seguido más corto con tres clips, un golpe y los dos luchadores. Lo que hace no se repite después: el pedido entero lleva las mismas órdenes y semillas.
- Al traer algo a medias, «Ver la pelea» abre el montaje en el primer plano que llegó (`desdePlano`).
- El animador dibuja las comparaciones tal cual. Con «a curtain of steam» cayó una cortina sobre la bota del plano 2, y el final «hair, cloth, water…» le puso una falda. Ahora `vivo` nombra solo lo que se ve y `literal` quita las comparaciones. El guionista también tiene la regla.

### La memoria en la tarjeta gratuita

La T4 deja unos 14,7 GiB. La mitad «bajo» con su ajuste ocupa 9,7, así que quedan unos 4,6 para trabajar. Medido con un bloque del ancho del de verdad, 81 fotogramas:

| Qué | Antes | Ahora |
|---|---|---|
| Animar en «Normal» | 3,6 GiB | 1,7 GiB |
| Animar en «Alto» | 5,2 GiB: no cabía | 2,4 GiB |
| Pasar a imagen en «Normal» / «Alto» | 3,9 / 5,6 GiB con el animador aún dentro | lo mismo, con el animador fuera |

- `a_trozos` cambia la cuenta de cada bloque del animador por la misma hecha a trozos. Las pruebas la comparan con la de la biblioteca.
- `tanda` saca al animador de la tarjeta antes de pasar a imagen. No cuesta tiempo: la tanda siguiente empieza por la otra mitad.
- Un plano que no cabe se queda con su dibujo, se avisa y los demás siguen (`cada`).
- Si algo se rompe, el cuaderno entrega igual el ZIP con lo hecho. Además lo rehace en Drive cada ocho minutos (`AL_DIA`), por si Google corta la sesión.
- Si el disco va justo, borra los modelos que dibujan antes de bajar los que animan (`PESO_VIDEO`, `tirar_dibujante`).
- Si Hugging Face está saturado, espera cada vez más, hasta siete minutos en total.

### Cómo saber si un clip se mueve

Para medirlo sin mirar: el cambio medio entre trozos de tiempo en el espacio latente. Alrededor de 0,2 en todos es una foto; por encima de 0,35 hay movimiento.

**Al ensayar aquí, mirar qué receta se usa.** El taller apunta la receta elegida en `paso/receta-anime.txt` y la respeta. Una nota vieja con `animegen` hizo perder una tanda: a 640×368 y 25 fotogramas, la misma orden da 0,2 (quieto) con `animegen` y de 0,69 a 0,40 con `mezcla`. En Colab esa carpeta nace vacía en cada sesión, así que siempre entra `mezcla`.

`ANIMADO` en `taller.py` entra en la huella de cada clip. Se sube cuando cambia la forma de animar, para no reaprovechar clips viejos de su Drive.

### Cómo se escriben las órdenes de dibujo

Aprendido mirando dibujos reales del modelo:

- En un plano de cara u ojos se copia **solo la cabeza** de la ficha y se describe solo la cara. Con la ficha entera aparece el cuerpo encima.
- Un detalle suelto (mano, bota, arma) va sin ficha y nombra solo esa pieza.
- Mandan los nombres `fighter A` y `fighter B` del texto: quien no se nombra no sale. Un paisaje sin nadie va vacío.
- Las fichas se dibujan siempre apaisadas, también en peleas verticales.
- Cada luchador lleva una sola arma y se dice en la orden; si no, sale otra suelta por el aire. Si el otro pelea a puño se dice que tiene las manos vacías, o acaba con una espada.
- **Con los dos en el cuadro, la acción va primero** (`ordenDeDos`): una frase con los dos cuerpos, cada uno nombrado por su aspecto («the woman», «the man»), luego cómo es cada uno y el estilo de línea al final. Si la orden empieza por el estilo y los llama «fighter A» y «fighter B», salen de frente juntando los puños, se pida lo que se pida. Así ya salen bien patadas, bloqueos y duelos en el aire.
- **El puño que entra por el borde lleva la piel de su dueño** (`deQuienEntra`), y se dice en singular: «un solo brazo». Sin decirlo sale con la piel de quien está en el cuadro; en plural o con más detalles salen tres puños.
- **Una caída se enseña al estrellarse**: de espaldas, vista desde arriba, con el suelo reventando debajo. Boca abajo en el aire no sale.
- **El final se cuenta con uno solo.** Quien pierde puede tener antes su propio plano, tumbado y visto desde arriba. Con los dos salían tres personas.
- **El detalle de una mano dice «una sola mano»** y lleva sus vendas o guantes. Sin eso salen dos manos cualquiera.
- **Una explosión enorme va sin nadie**, y la técnica especial solo con quien la lanza. Si no, los luchadores salen repetidos. El arma en alto se sujeta «con las dos manos»: con un solo brazo levantado, en la otra mano aparece un cuchillo.
- De noche o en rojo se quita de la descripción del lugar todo lo que hable de sol, cielo o atardecer (`lugar`).
- **Ganchos y esquivas, con uno solo.** Con los dos siguen saliendo de frente aun con la orden buena. Se enseña a quien lo recibe y solo el puño del otro entra por el borde, o a quien pega viniendo a la cámara. Las plantillas y el guionista alternan esas tomas en todos los golpes; además tardan la mitad en dibujarse.
- Un impacto de tinta enseña un solo cuerpo doblado por el golpe, o el punto donde se tocan. Con los dos de cuerpo entero sale una patada de catálogo. Dice solo la **forma** (`soloForma`). Nombrar un color basta para que lo pinte entero.
- El recuerdo en sepia va en la primera frase, en lugar del estilo general. Al final de la orden no le hace caso.
- La pose no puede chocar con el arma: «brazos cruzados» con una guja en la mano da tres brazos.

### Cómo se escriben las órdenes de movimiento

Frases enteras con sujeto y verbo: quién se mueve, qué hacen piernas, brazos y cara, qué arrastra (pelo, abrigo, agua) y cómo acaba. La cámara va en su propia frase. Nada de «quieto», «congelado» ni «mantiene la pose». Los luchadores se nombran por su aspecto (`the woman with short teal hair`), no por letra.

### Qué enseña el video de referencia

Solo sirve para medir ritmo y lenguaje. No se usan sus imágenes ni sus personajes, ni se guardan aquí.

- Cortes muy rápidos: la mitad de los planos dura menos de 1,2 s. Los golpes, de 0,2 a 0,4 s, alternan con planos largos de 5 a 10 s en los que la cámara sigue la coreografía.
- Fotogramas de impacto de 0,2 a 0,5 s: siluetas de tinta negra sobre blanco, blancas sobre negro, boceto a lápiz con rayas, cruz de luz, rojo y negro. Uno en cada golpe grande y una ráfaga de ocho cerca del clímax.
- Primerísimos planos de ojos como puntuación, con la amenaza reflejada en la pupila.
- Transformación en rojo de un solo color, destello blanco y vuelta al color normal.
- Planos de situación de 7 a 9 s desde arriba, lluvia, charcos con ondas, estelas de color en las armas.
- Recuerdos en sepia, de 0,5 a 1,2 s. Final lento con luz dorada, silencios y una escena después del negro.
- Paleta: azul noche, un acento rojo, recuerdos sepia y final dorado.

### Lo que falta, por orden

1. [x] `taller/`: código del cuaderno y su generador, probado aquí con modelos enanos (`taller/pruebas/`).
2. [x] App: enviar el pedido y recibir el ZIP en las estaciones 4, 5 y 6, con Kling como opción.
3. [x] Guion, montaje y sonido con el ritmo de arriba. Además, el golpe de cada plano se mueve al golpe real de su clip.
4. [x] Versión nueva en el mismo artefacto (25 de diciembre, 00:15 UTC). Trae la prueba rápida de 3 clips y la pelea de ejemplo con sus 44 planos dibujados, siete de ellos con video de verdad (1, 2, 7, 9, 24, 36 y 38), la portada con los dos luchadores recortados y el cuaderno al que apunta `src/motores/cuaderno.ts`: un reproductor que mantiene despierta la pestaña del celular, repuesto si el compresor de video se desborda y el trazo limpio. Hay 69 pruebas de navegador, 108 internas y 28 del cuaderno, y todas pasan con esta versión.
   - El visor (`src/montaje/medios.ts`, clase `Proyector`) abre por adelantado lo que viene y, si algo tarda, deja en pantalla el dibujo anterior: el boceto no asoma nunca entre dos dibujos.
   - Donde ya hay dibujo se ve el dibujo: la línea de tiempo, la lista del guion y la ficha en Personajes enseñaban el boceto aunque existiera. El muñeco que gira pasa a «Aspecto» en cuanto hay ficha.
   - Los clips se bajan enteros (`urlClip`). Con la dirección directa, si el servidor no sabe saltar dentro del archivo, el video se queda en su primer fotograma y un iPhone no lo abre.
5. [x] Red abierta a huggingface.co: archivos y licencias confirmados.
   - [x] Dibujos reales en este equipo (sin tarjeta gráfica, de 3 a 7 minutos cada uno): fichas y planos con aspecto de anime moderno.
   - [x] Un clip real que se mueve (prueba pequeña de 416×240). Se le mandó al dueño.
   - [x] La precisión de la tarjeta gratis (la T4 calcula en `float16`; aquí todo iba en `bfloat16`). Se probó con los modelos de verdad: dibujante a 640×368 y animador a 256×144, sin un solo número desbordado. El compresor de video también se comprobó: se separa 0,02 de 255 de la precisión completa. Por si acaso, si un dibujo o un plano sale con números rotos, el cuaderno carga el modelo con la precisión completa y lo repite solo.
   - [x] Siete planos del ejemplo animados a 640×368 con los modelos de verdad (media hora cada uno aquí) y dentro de la app. El 2 se repitió con la orden corregida: el primero traía una cortina de agua. Para meter más: `taller/a_muestra.py`.
6. Cada vez que cambie `taller/taller.py`: `python3 taller/hacer_cuaderno.py`, commit, poner ese commit en `src/motores/cuaderno.ts`, otro commit, compilar y actualizar el artefacto.
7. [x] Aviso final al dueño con los pasos para el celular, y tarea programada apagada.
8. [ ] Con lo que cuente el dueño de su primera prueba en Colab: corregir los minutos que anuncia la app (`PASOS` en `src/motores/gratis.ts` son cuentas, no medidas) y lo que falle. Pedirle lo último que escribió el cuaderno.
9. [ ] Si conecta Kling: mirar que los nombres de argumentos y casillas coinciden con `src/motores/kling.ts`.

**Sin probar todavía:** el cuaderno entero con los modelos grandes en una tarjeta gráfica, Colab y Kaggle de verdad (el enlace responde, pero hace falta una cuenta de Google), Claude dentro de la app y su Kling. No decirle que eso funciona hasta verlo.

## Mensaje para pegar en la sesión nueva

> Sigue con el **Generador de peleas anime**. El trabajo está en el repositorio `criss`, rama `claude/stoic-keller-v8eaqm`. Baja esa rama, lee `CONTINUAR.md` entero y sigue por «Ahora mismo», sin preguntarme lo que ya está decidido ahí. Háblame en español sencillo.

Las dos sesiones no deben trabajar a la vez en la misma rama: antes de abrir la nueva, para la anterior.

## Qué es

Una app para una sola persona que fabrica peleas de anime de principio a fin. Se escriben dos nombres, por ejemplo «Goku contra Naruto», y la app pasa por siete estaciones:

1. **El duelo**: quién pelea, cuánto dura, formato, estilo.
2. **Escala de poder**: compara a los dos y decide quién gana y por qué.
3. **Guion**: actos y planos, con cámara, golpes, diálogo y sonido.
4. **Personajes**: el aspecto fijo de cada uno y su ficha.
5. **Imágenes**: un dibujo por plano, en el Taller gratis.
6. **Videos**: cada dibujo convertido en un clip, también en el taller.
7. **Montaje**: película con música, golpes, rótulos y retoque fotograma por fotograma. Saca MP4, GIF y ZIP.

Lo que pidió el dueño: que sea una fábrica paso por paso, con su propia IA para dibujar anime, solo peleas de anime, sin fallos, mejor que Higgsfield y privada. Al principio, con su cuenta de Kling AI; después pidió que fuera gratis para él.

## Decisiones que ya están tomadas

- **Los luchadores que dibuja la app son originales.** Los nombres escritos solo los lee el juez, para saber nivel y forma de pelear. A las órdenes de reparto, guion, imagen y video pasan el arquetipo, el nivel y los ejes, nunca el nombre. Si el usuario describe un personaje suyo, ese sí pasa. Si el juez deja escapar un nombre, `src/ia/nombres.ts` lo quita antes de cada orden. Está comprobado con pruebas (`tests/e2e/casos/1-guion.mjs` y `tests/unidad/textos.test.ts`). Lo mismo vale para ejemplos, pruebas y capturas: nada de personajes conocidos ni copias con pequeños cambios.
- **La IA de la app se llama el Dibujante.** No es un modelo entrenado desde cero, que no era viable: es Claude con instrucciones de anime que escribe cada dibujo, repite a los personajes igual y revisa resultados. Dibujan y animan los modelos abiertos del Taller gratis, o Kling si el dueño lo elige.
- **Nada gasta créditos sin un clic.** Un clic es un envío. Si no se sabe si Kling lo aceptó, la tarea queda «sin confirmar» y no se repite sola.
- **La app sirve sin Kling**: planos en boceto, copiar órdenes, subir archivos hechos fuera.
- **Página sin servidor**, publicada como artefacto privado de claude.ai desde `dist/`.
- Un motor 3D de anime que se hizo al principio no era lo pedido y se borró. No volver a eso.

## Cómo está

La app está subida a claude.ai en privado, con el título «Generador de peleas anime». El dueño la encuentra en su lista de artefactos. El enlace no se escribe aquí porque este repositorio es público. Lo que falta está arriba, en «Ahora mismo».

| Parte | Estado |
|---|---|
| Las siete estaciones, guardado y exportación | Hechas |
| Sonido y golpes en un MP4 exportado | A 1 milésima de segundo de su fotograma |
| En una copia del visor de claude.ai | Abre sin errores, guarda, recarga y saca MP4 a 720p y 1080p |
| Dibujos del taller con los modelos de verdad | Hechos en este equipo, con calidad de serie |
| Claude de verdad dentro de la página | **Sin probar**: pide permiso la primera vez que se arma una pelea |
| Kling de verdad (opcional) | **Sin probar**: el dueño todavía no lo ha conectado. Al conectarlo hay que mirar que los nombres de argumentos y casillas coinciden con lo que espera `src/motores/kling.ts` |

Para subir una versión nueva: `npm run build`, publicar `dist/` sobre el mismo artefacto (no crear otro) y quitar los archivos de `assets/` que ya no se usan. Los permisos se conservan.

## La pelea de ejemplo lleva dibujos de verdad

`src/muestra/` guarda fichas, dibujos y clips hechos por el taller con el pedido de la propia pelea de ejemplo, y `src/nucleo/muestra.ts` los pone en su sitio. Sus archivos se llaman `p:…`: viajan con la app, no se suben a la cuenta y no se borran. Lo que falte se ve en boceto.

Para cambiarlos: hacer el pedido con `guionEjemplo()` (la pelea sin nada dibujado), pasarlo por el taller y luego `python3 taller/a_muestra.py resultado.zip`.

## Arrancar y probar

```
npm ci
npm run dev -- --port 5199        # app en http://127.0.0.1:5199/
npm run build                     # tsc y vite, deja dist/
npm run test:e2e                  # todas, menos de 3 minutos; antes hace falta build
npm run test:e2e -- kling:        # solo las que contienen ese texto; con -v da detalles
npm test                          # vitest
```

Las pruebas de punta a punta abren Chromium con un claude.ai simulado (`tests/e2e/`): `plataforma.js` imita `window.claude`, `servidor.mjs` el almacén y los archivos, `claude.mjs` las respuestas de Claude y `conectores.mjs` Kling, Cardboard y Picsart. Cada caso falla también si hay un error de consola, un bloqueo de seguridad o una petición mal hecha. Las capturas de fallos quedan en `tests/e2e/.capturas/`. Hacen falta ffmpeg y Playwright.

## Mapa del código

- `src/nucleo/`: tipos, estado con deshacer y autoguardado, almacén, fábrica que ordena los pasos, importar, validar lo que llega de la IA, pelea de ejemplo y sus dibujos.
- `taller/`: el cuaderno gratis. `taller.py` es el código, `hacer_cuaderno.py` lo mete en el cuaderno, `a_muestra.py` lleva un resultado a la pelea de ejemplo y `pruebas/` lo comprueba con modelos enanos.
- `src/ia/`: juez, guionista, dibujante, plantillas para cuando no hay Claude.
- `src/motores/`: `gratis.ts` arma el pedido del taller y reparte lo que vuelve; `kling.ts` lee lo que ofrece la cuenta y arma peticiones; `cola.ts` envía, pregunta y recoge; `puente.ts` trae resultados por Cardboard; `alojar.ts` sube bocetos con Picsart.
- `src/dibujo/`: los bocetos animados de cada plano, dibujados por código.
- `src/montaje/`: línea de tiempo, efectos, visor, codificar y exportar. `src/sonido/`: golpes, energía y tres estilos de música, todo sintetizado.
- `src/ui/`: portada, línea de producción y estaciones. `lab/`: banco para ver dibujos sueltos en desarrollo.

## Lo que hay que saber

**Página en claude.ai (contrato 0.2.111).** `await claude.use('sample'|'mcp'|'db'|'assets'|'downloads'|'ui')` da el servicio o `null`. No hay red externa: imágenes y videos solo de `data:`, `blob:`, archivos propios o `/_blob/<id>`. No hay `alert`, `confirm`, `window.open` ni `<a download>`. Límites: documento 256 KiB, archivo 32 MiB, 100 MB de base de datos. `downloads.save` necesita un clic reciente y no admite wav ni mov. Permisos que hay que declarar tras publicar:

```json
{"sample":{"images":true,"webSearch":true},"db":{},"assets":{},"downloads":true,"ui":{"claims":"all"},
 "mcp":{"servers":[
  {"server":"Kling AI","tools":["who_am_i","query_membership_and_credits","text_to_image","image_to_image","text_to_video","image_to_video","query_tasks"]},
  {"server":"kling-ai","tools":["(las mismas)"]},{"server":"Kling","tools":["(las mismas)"]},
  {"server":"Cardboard","tools":["list_projects","create_project","download_media","grab_frame","job_status"]},
  {"server":"Picsart Media Studio","tools":["picsart_upload_urls"]}]}}
```

Página nueva: publicar primero, declarar después y mirar con `read_declaration` que quedó bien.

**Kling.** Se conecta en Claude → Personalizar → Conectores → Añadir conector personalizado, nombre `Kling AI`, dirección `https://kling.ai/mcp`. El nombre tiene que ser ese. Las herramientas reciben `{model, arguments:[{name,value}], inputs:[{name,inputType:"URL",url}]}` con todos los valores en texto. `who_am_i` dice modelos, argumentos y casillas de la cuenta: la app se guía por eso y no por una lista fija. El resultado trae `generationId`; `query_tasks` da el estado y los enlaces. Las imágenes de entrada tienen que ser enlaces https públicos. Los enlaces de resultado caducan.

**Cardboard y Picsart** son puentes y no gastan créditos de Kling. La página no puede abrir un video de fuera, así que Cardboard lo descarga y la app pide sus fotogramas (12 por segundo) y monta un MP4 mudo. Picsart aloja el boceto que marca la pose. Para calidad completa y sonido: abrir en Kling, descargar y soltar el archivo en su plano.

**Trampas ya encontradas.** `duration` contiene «ratio», así que un buscador de formato la confundía: se mira la duración primero. `combinedItemCap` puede ser un objeto con reglas. Un trabajo que Kling no encuentra no se pregunta para siempre. Un envío pagado se apunta en la pelea que lo pidió, aunque se haya abierto otra. La exportación usa un obrero para no pararse al cambiar de pestaña.
