# Continuar el Generador de peleas anime

Todo lo que hace falta para seguir este proyecto en otra sesión. Se actualiza al final de cada tanda de trabajo.

## Mensaje para pegar en la sesión nueva

> Sigue con el **Generador de peleas anime**. El trabajo está en el repositorio `criss`, rama `claude/stoic-keller-v8eaqm`. Baja esa rama, lee `CONTINUAR.md` entero y sigue por «Lo que falta», en orden, sin preguntarme lo que ya está decidido ahí. Háblame en español sencillo. Cuando la app esté publicada, dame el link.

Las dos sesiones no deben trabajar a la vez en la misma rama: antes de abrir la nueva, para la anterior.

## Qué es

Una app para una sola persona que fabrica peleas de anime de principio a fin. Se escriben dos nombres, por ejemplo «Goku contra Naruto», y la app pasa por siete estaciones:

1. **El duelo**: quién pelea, cuánto dura, formato, estilo.
2. **Escala de poder**: compara a los dos y decide quién gana y por qué.
3. **Guion**: actos y planos, con cámara, golpes, diálogo y sonido.
4. **Personajes**: el aspecto fijo de cada uno y su ficha.
5. **Imágenes**: un dibujo por plano.
6. **Videos**: cada dibujo convertido en un clip.
7. **Montaje**: película con música, golpes, rótulos y retoque fotograma por fotograma. Saca MP4, GIF y ZIP.

Lo que pidió el dueño: que sea una fábrica paso por paso, con su propia IA para dibujar anime, solo peleas de anime, sin fallos, mejor que Higgsfield, privada, y que use su cuenta de Kling AI para imágenes y videos.

## Decisiones que ya están tomadas

- **Los luchadores que dibuja la app son originales.** Los nombres escritos solo los lee el juez, para saber nivel y forma de pelear. A las órdenes de reparto, guion, imagen y video pasan el arquetipo, el nivel y los ejes, nunca el nombre. Si el usuario describe un personaje suyo, ese sí pasa. Está comprobado con pruebas (`tests/e2e/casos/1-guion.mjs`). Lo mismo vale para ejemplos, pruebas y capturas: nada de personajes conocidos ni copias con pequeños cambios.
- **La IA de la app se llama el Dibujante.** No es un modelo entrenado desde cero, que no era viable: es Claude con instrucciones de anime que escribe cada dibujo, repite a los personajes igual y revisa resultados. Kling es quien dibuja y anima.
- **Nada gasta créditos sin un clic.** Un clic es un envío. Si no se sabe si Kling lo aceptó, la tarea queda «sin confirmar» y no se repite sola.
- **La app sirve sin Kling**: planos en boceto, copiar órdenes, subir archivos hechos fuera.
- **Página sin servidor**, publicada como artefacto privado de claude.ai desde `dist/`.
- Un motor 3D de anime que se hizo al principio no era lo pedido y se borró. No volver a eso.

## Cómo está

| Parte | Estado |
|---|---|
| Estaciones 1 a 3 | Hechas. 13 de 13 pruebas bien |
| Personajes, imágenes y videos con Kling simulado | Hechas. 17 de 19 pruebas bien |
| Montaje, sonido y exportación | Hechos y usados a mano. Faltan pruebas automáticas |
| Guardado, varias peleas, abrir sin cuenta | Hecho. Faltan pruebas |
| Kling de verdad | **Sin probar**: hace falta que el dueño lo conecte |
| Publicación | Sin hacer |

## Lo que falta, en orden

1. Arreglar las dos pruebas de Kling que fallan: el texto de una tarea sin confirmar se queda sin ancho junto a sus dos botones (`.dos-botones` en `estaciones.css`), y el selector de las dos fichas.
2. Escribir y pasar `tests/e2e/casos/3-montaje.mjs` (reproducir, fotograma a fotograma, marcas, dibujar encima, deshacer), `4-guardar.mjs` (varias peleas, borrar, cuenta lenta o caída, sin almacén, pelea larga comprimida, importar por número) y `5-sacar.mjs` (MP4 con imágenes y clip reales, GIF, ZIP, cambiar de pestaña).
3. Medir en un MP4 exportado que los golpes suenan en su fotograma.
4. Pruebas unitarias con vitest: `json`, `validar`, `plantillas`, `almacen`, `kling` (sobre todo `duration`), `linea`, `importar`.
5. Mirar lo que nadie ha mirado: formato vertical dentro de las estaciones, tema oscuro, 360, 400 y 720 px.
6. README en español.
7. Publicar `dist/` en privado, declarar permisos, abrirla y dar el link.
8. Con Kling conectado: comprobar nombres de herramientas y casillas con la cuenta real y hacer una ficha, un dibujo y un video.

## Arrancar y probar

```
npm ci
npm run dev -- --port 5199        # app en http://127.0.0.1:5199/
npm run build                     # tsc y vite, deja dist/
npm run test:e2e                  # todas, unos 60 s; antes hace falta build
npm run test:e2e -- kling:        # solo las que contienen ese texto; con -v da detalles
npm test                          # vitest
```

Las pruebas de punta a punta abren Chromium con un claude.ai simulado (`tests/e2e/`): `plataforma.js` imita `window.claude`, `servidor.mjs` el almacén y los archivos, `claude.mjs` las respuestas de Claude y `conectores.mjs` Kling, Cardboard y Picsart. Cada caso falla también si hay un error de consola, un bloqueo de seguridad o una petición mal hecha. Las capturas de fallos quedan en `tests/e2e/.capturas/`. Hacen falta ffmpeg y Playwright.

## Mapa del código

- `src/nucleo/`: tipos, estado con deshacer y autoguardado, almacén, fábrica que ordena los pasos, importar, validar lo que llega de la IA, pelea de ejemplo.
- `src/ia/`: juez, guionista, dibujante, plantillas para cuando no hay Claude.
- `src/motores/`: `kling.ts` lee lo que ofrece la cuenta y arma peticiones; `cola.ts` envía, pregunta y recoge; `puente.ts` trae resultados por Cardboard; `alojar.ts` sube bocetos con Picsart.
- `src/dibujo/`: los bocetos animados de cada plano, dibujados por código.
- `src/montaje/`: línea de tiempo, efectos, visor, codificar y exportar. `src/sonido/`: golpes, energía y tres estilos de música, todo sintetizado.
- `src/ui/`: portada, línea de producción y estaciones. `lab/`: banco para ver dibujos sueltos en desarrollo.

## Lo que hay que saber

**Página en claude.ai (contrato 0.2.111).** `await claude.use('sample'|'mcp'|'db'|'assets'|'downloads'|'ui')` da el servicio o `null`. No hay red externa: imágenes y videos solo de `data:`, `blob:`, archivos propios o `/_blob/<id>`. No hay `alert`, `confirm`, `window.open` ni `<a download>`. Límites: documento 256 KiB, archivo 32 MiB, 100 MB de base de datos. `downloads.save` necesita un clic reciente y no admite wav ni mov. Permisos que hay que declarar tras publicar:

```json
{"sample":{"images":true,"webSearch":true},"db":{},"assets":{},"downloads":true,"ui":{"claims":"all"},
 "mcp":{"servers":[
  {"server":"Kling AI","tools":["who_am_i","query_membership_and_credits","text_to_image","image_to_image","text_to_video","image_to_video","omni_ref_video","query_tasks"]},
  {"server":"kling-ai","tools":["(las mismas)"]},{"server":"Kling","tools":["(las mismas)"]},
  {"server":"Cardboard","tools":["list_projects","create_project","download_media","grab_frame","job_status"]},
  {"server":"Picsart Media Studio","tools":["picsart_upload_urls"]}]}}
```

Página nueva: publicar primero, declarar después y mirar con `read_declaration` que quedó bien.

**Kling.** Se conecta en Claude → Personalizar → Conectores → Añadir conector personalizado, nombre `Kling AI`, dirección `https://kling.ai/mcp`. El nombre tiene que ser ese. Las herramientas reciben `{model, arguments:[{name,value}], inputs:[{name,inputType:"URL",url}]}` con todos los valores en texto. `who_am_i` dice modelos, argumentos y casillas de la cuenta: la app se guía por eso y no por una lista fija. El resultado trae `generationId`; `query_tasks` da el estado y los enlaces. Las imágenes de entrada tienen que ser enlaces https públicos. Los enlaces de resultado caducan.

**Cardboard y Picsart** son puentes y no gastan créditos de Kling. La página no puede abrir un video de fuera, así que Cardboard lo descarga y la app pide sus fotogramas (12 por segundo) y monta un MP4 mudo. Picsart aloja el boceto que marca la pose. Para calidad completa y sonido: abrir en Kling, descargar y soltar el archivo en su plano.

**Trampas ya encontradas.** `duration` contiene «ratio», así que un buscador de formato la confundía: se mira la duración primero. `combinedItemCap` puede ser un objeto con reglas. Un trabajo que Kling no encuentra no se pregunta para siempre. Un envío pagado se apunta en la pelea que lo pidió, aunque se haya abierto otra. La exportación usa un obrero para no pararse al cambiar de pestaña.
