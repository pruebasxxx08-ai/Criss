# Datos para subir a YouTube — canal "ven conmigo al bosque"

## 1) SHORT (≈57 s, vertical) — `short_el_secreto_del_bisabuelo.mp4`

**Título:** El MILLONARIO quería la granja del BISABUELO… pero debajo de su cama había ALGO 😱 #minecraft #shorts

**Descripción:**
Un millonario le ofrece mil esmeraldas al bisabuelo por su granja… y él dice que NO. Esa noche, alguien escarba en el campo de papas. ¿Qué esconde el bisabuelo debajo de su cama? 👀
👉 La historia completa está en el canal.

#minecraft #shorts #historiasminecraft #animacionminecraft #bisabuelo #misterio #parati

**Comentario fijado:** ¿Qué crees que había debajo de la trampilla? 👇 La respuesta está en el video completo del canal.

**Al publicarlo:** en YouTube Studio, enlaza el Short al video largo con la opción "Video relacionado".

---

## 2) VIDEO LARGO (≈4 min 10 s, horizontal) — `el_secreto_del_bisabuelo_completo.mp4`

**Título:** El SECRETO del BISABUELO 😱 (el millonario quería su granja) | Historia de Minecraft

**Descripción:**
Don Federico, el hombre más rico del pueblo, quiere comprar la granja del bisabuelo a cualquier precio. Pero debajo de la cama del bisabuelo hay una trampilla… y un secreto de hace sesenta años que lo cambia todo. 💎🧨

Capítulos:
00:00 La oferta del millonario
00:31 Los gemelos
00:44 La sombra en el campo
00:55 Debajo de la cama
01:09 El sótano secreto
01:56 El plan de Don Federico
02:19 La dinamita
03:44 El verdadero tesoro
03:59 Algo despierta…

¿Quieres la parte 2? Suscríbete y ven conmigo al bosque. 🌲

#minecraft #historiaminecraft #animacionminecraft #minecraftanimacion #bisabuelo

**Etiquetas:** minecraft, historia de minecraft, animación minecraft, minecraft en español, bisabuelo minecraft, millonario minecraft, secreto minecraft, minecraft drama, minecraft misterio, ven conmigo al bosque

**Portada:** `portada_el_secreto_del_bisabuelo.png` (1280×720). También hay una versión editable en Canva: https://canva.link/0i3vp7j9znlwxw0

---

## Cómo se hizo (para repetirlo con otra historia)
1. `historia.py`: el guion (líneas, personajes, cámaras y acciones). Genera `story.json` y `guion.md`.
2. `tts.py`: las voces de cada personaje (Piper, voces en español, gratis y sin internet).
3. `timeline.py`: calcula cuándo dice cada línea, para el Short y para el video largo.
4. `node render.js short` y `node render.js largo`: dibujan el video en 3D (three.js) con las skins de `skins/`.
5. `python3 montar.py short` y `python3 montar.py largo`: música, efectos y subtítulos, y arma el MP4 final.
