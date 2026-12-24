// El taller gratis: preparar el pedido, llevárselo y colocar lo que vuelve. Con pantalla de celular, que es donde se usa.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { strToU8, unzipSync, zipSync } from 'fflate';

const CEL = { ancho: 390, alto: 844, limite: 80_000 };
const leer = (t) => { const [v, z] = t.trim().split('.'); if (v !== 'PELEA1') throw new Error(`no es un pedido: ${t.slice(0, 40)}`); return JSON.parse(inflateRawSync(Buffer.from(z, 'base64url')).toString('utf8')); };
let webp = null; const fotoWebp = (m) => (webp ??= execFileSync('ffmpeg', ['-v', 'error', '-i', m.rutas[2], '-vf', 'scale=640:-2', '-c:v', 'libwebp', '-f', 'webp', '-'], { maxBuffer: 1e8 }));
/** Un ZIP como el del cuaderno. `corta` deja fuera los últimos clips. */
function resultado(o, medios, { corta = 0, rompe = '' } = {}) {
  const h = (t, s) => Buffer.from(`${t}${s}`).toString('hex').slice(-10).padStart(10, '0'), piezas = [], faltan = [], z = {}, mete = (d, a, b) => { piezas.push({ ...d, archivo: a }); z[a] = [new Uint8Array(b), { level: 0 }]; };
  for (const f of o.fichas) mete({ tipo: 'ficha', l: f.l, s: f.s, h: f.usa ?? h('f', f.s), trae: !!f.trae }, `fichas/${f.l}.webp`, fotoWebp(medios));
  for (const x of o.planos) mete({ tipo: 'dibujo', n: x.n, id: x.id, s: x.s, h: x.usa ?? h('d', x.s), trae: !!x.trae }, `dibujos/${String(x.n).padStart(2, '0')}.webp`, fotoWebp(medios));
  const cl = o.planos.filter((x) => x.f && !o.solo); cl.forEach((x, i) => { const d = { tipo: 'clip', n: x.n, id: x.id, s: x.sv, h: h('c', x.sv), fps: x.fps, f: x.f }; if (i >= cl.length - corta) faltan.push(d); else mete(d, `clips/${String(x.n).padStart(2, '0')}.mp4`, readFileSync(medios.mudo)); });
  if (rompe) z[rompe] = [strToU8('esto no es un video'), { level: 0 }];
  return Buffer.from(zipSync({ 'manifiesto.json': strToU8(JSON.stringify({ v: 1, taller: true, id: o.id, titulo: o.titulo, piezas, faltan })), ...z }));
}

export default ({ caso, igual, cierto, hasta }) => {
  const trae = async (p, buffer, name = 'pelea.zip') => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.puente.taller, dialog[open]').last().getByRole('button', { name: 'Traer lo del taller' }).click()]); await fc.setFiles({ name, mimeType: 'application/zip', buffer }); };
  const mira = (p) => p.evaluate(() => { window.__copias = []; const c = { writeText: async (t) => { window.__copias.push(t); } }; Object.defineProperty(navigator, 'clipboard', { value: c, configurable: true }); });
  const abre = async (p) => { await p.locator('.puente.taller').getByRole('button', { name: /Hacerla en anime|Ver el pedido/ }).click(); await p.locator('dialog[open] .pasos').waitFor(); }, d = (p) => p.locator('dialog[open]');
  const corta = async (h, largo = '30 s') => { const { p, ir, listo } = h; await ir(); await p.fill('#nombre-A', 'Nira'); await p.fill('#nombre-B', 'Dargo'); await p.getByRole('radio', { name: largo, exact: true }).check({ force: true }); await p.click('#armar'); await p.waitForSelector('.linea'); await listo(); await mira(p); };

  caso('taller: copiar el pedido en el celular, traer el ZIP y ver la pelea', { ...CEL, sinConector: ['Kling AI', 'Cardboard', 'Picsart Media Studio'] }, async (h) => {
    const { p, estacion, sana, guardado, medios, foto } = h; await corta(h); for (const n of [3, 4, 5]) { await estacion(n); await p.locator('.puente.taller').waitFor(); await sana(`estación ${n + 1} con el taller`); } igual(await p.locator('button.kling').count(), 0, 'Kling ocupa sitio sin estar conectado');
    await estacion(4); await foto('taller-banda'); await abre(p); await sana('panel del taller'); await foto('taller-panel'); const enlace = await d(p).getByRole('link', { name: 'Abrir el taller' }).getAttribute('href'); cierto(/^https:\/\/colab\.research\.google\.com\/github\/pruebasxxx08-ai\/criss\/blob\/[0-9a-f]{40}\/taller\/Taller_de_peleas_anime\.ipynb$/.test(enlace), `enlace ${enlace}`);
    await d(p).getByRole('button', { name: 'Copiar el pedido' }).click(); await d(p).getByRole('button', { name: /^Copiado/ }).waitFor(); const o = leer((await p.evaluate(() => window.__copias)).at(-1)), f = (await guardado())[0]; igual(o.planos.map((x) => x.id), f.planos.map((x) => x.id), 'planos del pedido'); igual([o.motor, o.calidad, o.fichas.length], ['anime', 'normal', 2], 'opciones del pedido');
    cierto(!/nira|dargo/i.test(JSON.stringify([o.fichas, o.planos])), 'los nombres escritos llegaron al dibujante'); cierto(o.planos.every((x) => x.img.length > 200 && (!x.f || (x.vid.length > 120 && (x.f - 1) % 4 === 0))), 'alguna orden está vacía');
    await trae(p, resultado(o, medios)); await p.locator('.aviso.bien').getByText(/^Colocado en la pelea: 2 fichas, \d+ dibujos y \d+ clips\.$/).waitFor({ timeout: 40000 }); await p.locator('.puente.taller.hecho').waitFor(); await sana('con todo hecho');
    const g = (await guardado())[0]; cierto(g.planos.every((x) => x.imagen?.origen === 'taller' && x.imagen.blob && (!o.planos.find((y) => y.id === x.id).f || (x.video?.origen === 'taller' && x.video.blob && x.fuente === 'auto'))), 'algún plano quedó sin su pieza'); cierto(g.luchadores.every((l) => l.ficha?.origen === 'taller'), 'faltan las fichas');
    await p.locator('.aviso.bien').getByRole('button', { name: 'Ver la pelea' }).click(); await p.locator('.marco canvas').first().waitFor(); await sana('montaje con lo del taller'); await estacion(4); await trae(p, resultado(o, medios)); await p.getByText('Todo lo de ese archivo ya estaba en la pelea.').waitFor(); igual((await guardado())[0].planos.map((x) => x.imagenes.length + x.videos.length), g.planos.map((x) => x.imagenes.length + x.videos.length), 'traerlo dos veces duplica piezas');
  });
  caso('taller: un resultado a medias entra y el siguiente pedido solo lleva lo que falta', { ...CEL }, async (h) => {
    const { p, estacion, guardado, medios } = h; await corta(h); await estacion(5); await abre(p); await d(p).getByText('Cambiar qué hace, el animador o el detalle').click(); await d(p).getByRole('radio', { name: /^Rápido/ }).check({ force: true }); await d(p).getByRole('button', { name: 'Copiar el pedido' }).click(); await d(p).getByRole('button', { name: /^Copiado/ }).waitFor(); const o = leer((await p.evaluate(() => window.__copias)).at(-1)); igual(o.motor, 'rapido', 'animador elegido');
    await d(p).getByRole('button', { name: 'Cerrar' }).click(); await p.getByRole('heading', { name: '¿Ya terminó el taller?' }).waitFor(); await trae(p, resultado(o, medios, { corta: 3 })); await p.getByText(/3 piezas se quedaron sin hacer/).waitFor({ timeout: 40000 }); const conC = o.planos.filter((x) => x.f), faltan = conC.slice(-3).map((x) => x.id); await hasta(async () => (await guardado())[0].planos.filter((x) => x.video).length === conC.length - 3, 'los clips que venían');
    await abre(p); await d(p).getByRole('button', { name: 'Copiar el pedido' }).click(); await d(p).getByRole('button', { name: /^Copiado/ }).waitFor(); const q = leer((await p.evaluate(() => window.__copias)).at(-1)); igual(q.planos.map((x) => x.id), faltan, 'planos del segundo pedido'); cierto(q.planos.every((x) => x.usa && !x.trae) && q.fichas.every((x) => x.usa), 'no reutiliza los dibujos ya hechos');
    await trae(p, resultado(q, medios)); await p.getByText(/^Colocado en la pelea: 3 clips\.$/).waitFor({ timeout: 40000 }); await p.locator('.puente.taller.hecho').waitFor();
  });
  caso('taller: repetir un dibujo pide otro y deja viejo su clip', { ...CEL }, async (h) => {
    const { p, estacion, guardado, medios } = h; await corta(h); await estacion(4); const copia = async () => { await abre(p); await d(p).getByRole('button', { name: 'Copiar el pedido' }).click(); await d(p).getByRole('button', { name: /^Copiado/ }).waitFor(); return leer((await p.evaluate(() => window.__copias)).at(-1)); }, o = await copia(); await trae(p, resultado(o, medios)); await p.locator('.puente.taller.hecho').waitFor({ timeout: 40000 });
    const i = o.planos.findIndex((x) => x.f), c = p.locator('.cartas .carta').nth(i); await c.locator('.cuadro').click(); await d(p).getByRole('button', { name: 'Pedir otro dibujo' }).click(); await d(p).getByRole('button', { name: 'Ya no lo repitas' }).waitFor(); await d(p).getByRole('button', { name: 'Hecho' }).click(); await c.getByText('Va otra vez en el próximo pedido').waitFor();
    const q = await copia(); igual(q.planos.map((x) => x.id), [o.planos[i].id], 'planos del pedido'); cierto(q.planos[0].s !== o.planos[i].s && !q.planos[0].usa && q.planos[0].f > 0, `mismo dibujo: ${JSON.stringify(q.planos[0]).slice(-200)}`); const antes = (await guardado())[0].planos[i].video.id; await trae(p, resultado({ ...q, solo: 'dibujos' }, medios)); await p.getByText(/^Colocado en la pelea: 1 dibujo\.$/).waitFor({ timeout: 20000 });
    const x = (await guardado())[0].planos[i]; igual([x.imagenes.length, !!x.video, x.rehacer ?? '', x.videos.map((v) => v.id)], [2, false, '', [antes]], 'el plano después de cambiar su dibujo');
  });
  caso('taller: con dibujos tuyos el pedido va en un archivo', { ...CEL }, async (h) => {
    const { p, estacion, medios, sim } = h; await corta(h); await estacion(4); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('button', { name: 'Subir una imagen para el plano 2' }).click()]); await fc.setFiles(medios.rutas[1]); await p.locator('.cartas .carta').nth(1).getByText('Dibujado').waitFor(); await abre(p); await d(p).getByText(/Lleva dentro 1 dibujo tuyo/).waitFor();
    const n = sim.descargas.length; await d(p).getByRole('button', { name: 'Guardar el pedido' }).click(); await d(p).getByRole('button', { name: /^Guardado/ }).waitFor(); await hasta(() => sim.descargas.length > n, 'la descarga'); const z = unzipSync(new Uint8Array(sim.descargas.at(-1).datos)); igual(Object.keys(z).sort(), ['dibujos/02.jpg', 'pedido.txt'], 'contenido del pedido'); const o = leer(Buffer.from(z['pedido.txt']).toString()); igual([o.planos[1].trae, o.planos[0].trae ?? false], [true, false], 'planos que traen dibujo');
    await trae(p, resultado(o, medios)); await p.locator('.puente.taller.hecho').waitFor({ timeout: 40000 }); const x = (await h.guardado())[0].planos[1]; igual([x.imagen.origen, x.imagenes.length], ['archivo', 1], 'mi dibujo sigue siendo el elegido');
  });
  caso('taller: archivos equivocados se explican', { ...CEL }, async (h) => {
    const { p, estacion, medios } = h; await corta(h); await estacion(4); const quita = async () => { for (const b of await p.locator('.aviso .x').all()) await b.click().catch(() => undefined); };
    await trae(p, Buffer.from('no soy un zip')); await p.getByText(/no es un ZIP completo/).waitFor(); await quita(); await trae(p, Buffer.from(zipSync({ 'foto.txt': strToU8('hola') }))); await p.getByText(/no es del taller/).waitFor(); await quita();
    await trae(p, resultado({ id: 'f_otra', titulo: 'Otra pelea', fichas: [], planos: [{ n: 1, id: 'p_nada', s: 1 }] }, medios)); await p.getByText(/Ese resultado es de la pelea «Otra pelea»/).waitFor(); await quita();
    await abre(p); await d(p).getByRole('button', { name: 'Copiar el pedido' }).click(); await d(p).getByRole('button', { name: /^Copiado/ }).waitFor(); const o = leer((await p.evaluate(() => window.__copias)).at(-1)), x = o.planos.find((y) => y.f); await trae(p, resultado(o, medios, { rompe: `clips/${String(x.n).padStart(2, '0')}.mp4` })); await p.getByText(/1 pieza venía dañada/).waitFor({ timeout: 40000 });
  });
};
