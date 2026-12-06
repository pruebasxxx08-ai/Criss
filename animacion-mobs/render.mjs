// Renderiza la animación cuadro por cuadro con Chromium y arma el MP4 con ffmpeg.
//
//   node render.mjs                       -> video/esqueletos.mp4 (con sonido)
//   node render.mjs --salida otro.mp4     -> otro nombre
//   node render.mjs --cuadros 0,120,300   -> solo guarda esas imágenes en build/ (para revisar)
//   node render.mjs --sin-audio           -> video sin sonido
//   node render.mjs --solo-audio          -> solo genera build/sonido.wav (para escucharlo)
//   node render.mjs --gpu                 -> usa la tarjeta de video (más rápido si tienes una)
//
// Necesita: Node 18+, ffmpeg y Playwright (npm install).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { iniciarServidor } from './servidor.mjs';

const raiz = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('playwright-core'));
}

const args = process.argv.slice(2);
const opcion = (nombre, def) => {
  const i = args.indexOf(nombre);
  return i >= 0 ? args[i + 1] : def;
};
const salida = path.resolve(raiz, opcion('--salida', 'video/esqueletos.mp4'));
const cuadrosSueltos = opcion('--cuadros', null);
const sinAudio = args.includes('--sin-audio');
const soloAudio = args.includes('--solo-audio');
const usarGpu = args.includes('--gpu');

const build = path.join(raiz, 'build');
fs.mkdirSync(build, { recursive: true });
fs.mkdirSync(path.dirname(salida), { recursive: true });

const srv = await iniciarServidor(0);
const puerto = srv.address().port;
const navegador = await chromium.launch({
  args: usarGpu
    ? ['--ignore-gpu-blocklist', '--enable-gpu']
    : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
});
const pagina = await navegador.newPage({ viewport: { width: 1920, height: 1080 } });
pagina.on('pageerror', (e) => console.error('Error en la página:', e.message));
pagina.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') {
    const txt = m.text();
    if (!txt.includes('GL Driver Message')) console.log(`[${m.type()}]`, txt);
  }
});
await pagina.goto(`http://127.0.0.1:${puerto}/web/index.html?render`);
await pagina.waitForFunction(() => window.listo === true, null, { timeout: 120000 });
const cfg = await pagina.evaluate(() => window.CONFIG_RENDER);
const total = Math.round(cfg.duracion * cfg.fps);

const aBuffer = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');

if (cuadrosSueltos) {
  for (const n of cuadrosSueltos.split(',').map(Number)) {
    const url = await pagina.evaluate((i) => window.renderFrame(i), n);
    const archivo = path.join(build, `cuadro_${String(n).padStart(4, '0')}.png`);
    fs.writeFileSync(archivo, aBuffer(url));
    console.log('Guardado', archivo);
  }
} else {
  let archivoAudio = null;
  if (!sinAudio) {
    console.log('Generando sonido…');
    const { base64, pico } = await pagina.evaluate(() => window.renderAudio());
    archivoAudio = path.join(build, 'sonido.wav');
    fs.writeFileSync(archivoAudio, Buffer.from(base64, 'base64'));
    console.log(`Sonido listo (pico antes de normalizar: ${pico.toFixed(2)})`);
  }

  if (soloAudio) {
    await navegador.close();
    srv.close();
    process.exit(0);
  }

  const ff = spawn(
    'ffmpeg',
    [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-framerate', String(cfg.fps), '-c:v', 'png', '-i', '-',
      ...(archivoAudio ? ['-i', archivoAudio] : []),
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
      '-movflags', '+faststart',
      ...(archivoAudio ? ['-c:a', 'aac', '-b:a', '192k', '-shortest'] : []),
      salida,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const terminado = new Promise((ok, mal) => ff.on('close', (c) => (c === 0 ? ok() : mal(new Error('ffmpeg falló: ' + c)))));

  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    const url = await pagina.evaluate((n) => window.renderFrame(n), i);
    if (!ff.stdin.write(aBuffer(url))) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 30 === 0 || i === total - 1) {
      const pasado = (Date.now() - t0) / 1000;
      const falta = (pasado / (i + 1)) * (total - i - 1);
      console.log(`Cuadro ${i + 1}/${total}  ·  faltan ~${Math.ceil(falta / 60)} min`);
    }
  }
  ff.stdin.end();
  await terminado;
  console.log('¡Listo! Video guardado en', salida);
}

await navegador.close();
srv.close();
