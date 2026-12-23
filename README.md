# Criss
Gioenes

## Guerra de Países (versión de prueba)

Minijuego para directos, pensado para celular. Cada país es una bola con su bandera, chocan entre sí y se roban territorio. Gana el último país en pie.

- **Comenta un país** ("México") y te unes a él.
- **Dale al corazón** y tu país recupera un poco de vida.
- **Manda un regalo** y tu país recibe ayuda. Cada regalo tiene su propia animación.
- Al final sale el top 3 de quienes más donaron y empieza otra ronda.

Los comentarios, los likes y los regalos son **simulados**: todavía no está conectado a TikTok, y los precios en monedas son aproximados.

### Regalos

| Regalo | Monedas | Qué hace |
|---|---:|---|
| Rosa | 1 | 10 soldados |
| Helado | 5 | Recupera 15 de vida |
| Perfume | 20 | Marea a los rivales y les roba soldados |
| Dona | 30 | Rueda, atropella y pinta territorio |
| Gorra | 99 | Escudo por 15 segundos |
| Confeti | 100 | Cada papel roba terreno |
| Pistola de dinero | 500 | 40 billetazos a los rivales |
| Galaxia | 1,000 | Se traga soldados y devuelve la mitad a tu país |
| Cohete | 20,000 | Bomba al rival más fuerte y 30 soldados en el cráter |
| León | 29,999 | Rugido que espanta a todos y tu país se vuelve gigante |

### Probarlo

No hay que instalar nada. Desde esta carpeta:

```
python3 -m http.server 8000
```

y abre `http://localhost:8000`. En el botón de tu perfil puedes poner tu nombre y tu foto, y elegir cuánto público simulado quieres.

### Pruebas

```
node --test pruebas/          # reglas del juego y de cada regalo
node pruebas/simular.js 60    # cuántas rondas gana un país según lo que le donen
```

### Dónde está cada cosa

| Archivo | Para qué |
|---|---|
| `js/paises.js` | Países, banderas y cómo se reconocen en un comentario |
| `js/regalos.js` | Lista de regalos, precios y dibujos |
| `js/partida.js` | Reglas del juego, sin pantalla |
| `js/publico.js` | Público simulado |
| `js/efectos.js` | Animación de cada regalo |
| `js/dibujo.js` | Isla, países y cámara |
| `js/sonido.js` | Sonidos, hechos con código |
| `js/app.js` | Pantalla, botones y rondas |

### Conectarlo a un directo

Todo entra por tres funciones, así que solo falta un programa que lea el directo y las llame:

```js
GP.directo.comentario(usuario, 'México');
GP.directo.like(usuario, 5);
GP.directo.regalo(usuario, 'rosa');   // el id del regalo en js/regalos.js
```

`usuario` es un objeto por persona, siempre el mismo: `{ id, nombre, tinte: '#e8254b' }`. El juego guarda ahí su país.
