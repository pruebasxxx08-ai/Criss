# Generador de peleas anime

Una fábrica de peleas de anime en una sola página. Escribes dos luchadores y sales con un video montado.

1. **Duelo**: quién pelea, cuánto dura, formato y estilo de dibujo.
2. **Poder**: compara a los dos y decide quién gana y por qué. Puedes mover las barras.
3. **Guion**: actos y planos con cámara, golpes, diálogo y sonido.
4. **Personajes**: el aspecto fijo de cada uno, para que salga igual en todos los planos.
5. **Imágenes**: un dibujo por plano.
6. **Videos**: cada dibujo se convierte en un clip.
7. **Montaje**: música, golpes, rótulos y retoque fotograma por fotograma. Saca MP4, GIF y ZIP.

Los luchadores que dibuja son siempre originales. Los nombres que escribes sirven para medir el poder y no llegan a ninguna orden de dibujo.

## Qué usa

- **Claude** hace de juez, guionista y Dibujante: escribe cada dibujo, repite a los personajes y revisa lo que vuelve.
- **El Taller gratis** dibuja y anima: es un cuaderno (`taller/`) que corre en una tarjeta gráfica gratuita de Google Colab o Kaggle con modelos abiertos. La app prepara un pedido, se pega en el cuaderno y el ZIP que devuelve vuelve a la app, con cada pieza en su plano.
- **Kling AI** es opcional: dibuja y anima con la cuenta de quien abre la página. Nada gasta créditos sin un clic. **Cardboard y Picsart** hacen de puente para traer sus resultados y enviar los bocetos.

Mientras un plano no tiene dibujo se ve su boceto animado. También se pueden copiar las órdenes y subir imágenes y videos hechos en otro sitio.

El enlace del cuaderno sale de este repositorio: si pasa a ser privado, Colab deja de abrirlo.

La página no tiene servidor propio. Está pensada para publicarse como página privada en claude.ai. Fuera de ahí arranca igual, pero sin Claude ni Kling y guardando en el navegador.

## Arrancar

```
npm ci
npm run dev        # desarrollo
npm run build      # comprueba tipos y deja la app en dist/
npm test           # pruebas de las piezas internas
npm run test:e2e   # pruebas en un navegador de verdad; antes hace falta build
```

Las pruebas de navegador necesitan Playwright y ffmpeg, y usan un Claude y un Kling simulados.

El mapa del código, las decisiones tomadas y lo que falta están en [CONTINUAR.md](CONTINUAR.md).
