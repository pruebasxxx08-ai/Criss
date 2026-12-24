// Sacar la película y comprobar el archivo de verdad: fotogramas, sonido y sincronía, con ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync } from 'fflate';

const FPS = 24, ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', ...a], { maxBuffer: 1 << 30 });
/** Guarda unos datos en un archivo temporal y da su ruta. */
const suelta = (d, n) => { const r = join(mkdtempSync(join(tmpdir(), 'sacar-')), n); writeFileSync(r, d); return r; };
const mira = (r) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', r]).toString());
/** Todos los fotogramas en gris o en color, pequeños. */
const cuadros = (r, w, h, color = false) => { const b = ff('-i', r, '-an', '-vf', `scale=${w}:${h}:flags=area`, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', color ? 'rgb24' : 'gray', '-'), n = w * h * (color ? 3 : 1); return Array.from({ length: Math.floor(b.length / n) }, (_, i) => b.subarray(i * n, i * n + n)); };
const media = (q) => q.reduce((s, x) => s + x, 0) / q.length;
/** Segundos en los que un golpe de sonido empieza: la energía salta de golpe respecto a lo que había justo antes. */
function golpes(r) {
  const b = ff('-i', r, '-vn', '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 4))), paso = 48, e = []; for (let i = 0; i + paso <= x.length; i += paso) { let s = 0; for (let j = 0; j < paso; j++) s = Math.max(s, Math.abs(x[i + j])); e.push(s); }
  const res = []; for (let i = 0; i < e.length; i++) { const antes = Math.max(0.002, ...e.slice(Math.max(0, i - 30), i)); if (e[i] > 0.12 && e[i] > antes * 4 && (!res.length || i / 1000 - res[res.length - 1] > 0.3)) res.push(i / 1000); } return res;
}

export default ({ caso, igual, cierto, hasta, dormir }) => {
  /** Una pelea de 7 s: boceto, imagen, clip y otro boceto. Los dos golpes llevan un fotograma blanco para poder medirlos. */
  async function corta({ p, sim, ir, armar, listo, guardado, medios }, cambia = () => {}) {
    await ir(); await armar(); await listo(); await guardado(); const [k, d] = [...sim.docs].find(([q]) => q.startsWith('peleas/')), f = sim.peleas()[0];
    sim.archivos.set('b'.repeat(32), { tipo: 'image/jpeg', datos: medios.fotos[0] }); sim.archivos.set('c'.repeat(32), { tipo: 'video/mp4', datos: readFileSync(medios.clip) });
    const base = { ...f.planos.find((x) => x.accion === 'gancho' || x.accion === 'choque' || x.golpe >= 0), dialogo: null, onoma: '', efectos: [], sonidos: [], camara: 'fija', encuadre: 'entero', marcas: {}, trazos: {}, imagenes: [], videos: [], imagen: undefined, video: undefined, fuente: 'auto', recorte: 0, velocidad: 1 };
    const im = { id: 'r1', tipo: 'imagen', origen: 'archivo', blob: `n:${'b'.repeat(32)}`, ancho: 1360, alto: 768, creado: 1 }, vi = { id: 'r2', tipo: 'video', origen: 'archivo', blob: `n:${'c'.repeat(32)}`, ancho: 960, alto: 540, dur: 5, creado: 2 };
    f.planos = [
      { ...base, id: 'p1', acto: 0, titulo: 'Golpe uno', accion: 'punetazo', dur: 48, golpe: 24, sonidos: ['golpe_fuerte'], marcas: { 24: 'blanco' } },
      { ...base, id: 'p2', acto: 0, titulo: 'Con imagen', accion: 'mirada', dur: 36, golpe: -1, imagen: im, imagenes: [im] },
      { ...base, id: 'p3', acto: 1, titulo: 'Con clip', accion: 'guardia', dur: 48, golpe: -1, recorte: 1, video: vi, videos: [vi] },
      { ...base, id: 'p4', acto: 2, titulo: 'Golpe dos', accion: 'punetazo', dur: 36, golpe: 12, sonidos: ['golpe_fuerte'], marcas: { 12: 'blanco' } },
    ]; f.titulo = 'Prueba corta'; f.montaje = { ...f.montaje, volMusica: 0, volClips: 0, volEfectos: 1 }; cambia(f); sim.docs.set(k, { ...d, titulo: f.titulo, z: '', json: JSON.stringify(f) });
    await p.goto('about:blank'); await ir(); await p.locator('li.pelea .abrir').first().click(); await p.waitForSelector('.linea'); await p.locator('.linea ol button').nth(6).evaluate((b) => b.click()); await p.waitForSelector('.montaje .pantalla canvas'); await p.locator('#ficha-sacar').click(); return f;
  }
  const saca = async (h, tam) => {
    const { p, sim } = h; await p.getByLabel(tam, { exact: true }).check({ force: true }); await p.getByRole('button', { name: /^Crear el video de/ }).click(); await p.locator('.hecho video').waitFor({ timeout: 100000 }); const guarda = p.getByRole('button', { name: 'Guardar el MP4' }); await hasta(() => guarda.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), 'que el video terminado y su botón queden a la vista', 3000); await guarda.click(); await hasta(() => sim.descargas.length > 0, 'la descarga'); const d = sim.descargas.pop(); igual([d.nombre, d.toque, d.tipo], ['prueba-corta.mp4', true, 'video/mp4'], 'descarga'); return suelta(d.datos, 'v.mp4');
  };

  caso('sacar: el MP4 lleva cada fotograma y cada golpe en su sitio', { pesada: true, limite: 150000 }, async (h) => {
    await corta(h); const r = await saca(h, '720p'), m = mira(r), v = m.streams.find((s) => s.codec_type === 'video'), a = m.streams.find((s) => s.codec_type === 'audio');
    igual([v.codec_name, v.width, v.height, v.avg_frame_rate, Number(v.nb_read_frames)], ['h264', 1280, 720, '24/1', 168], 'imagen'); igual([a.codec_name, a.channels], ['aac', 2], 'sonido'); cierto(Math.abs(Number(m.format.duration) - 7) < 0.06, `dura ${m.format.duration}`); cierto(Math.abs(Number(v.start_time ?? 0)) < 0.002 && Math.abs(Number(a.start_time ?? 0)) < 0.03, `empieza en ${v.start_time} y ${a.start_time}`);
    const g = cuadros(r, 64, 36), claros = g.map((q, i) => [i, media(q)]).filter(([, x]) => x > 225).map(([i]) => i); igual(claros, [24, 144], 'fotogramas blancos de los dos golpes');
    // La imagen: su color de fondo y su cuadro claro a la izquierda.
    const c = cuadros(r, 160, 90, true), px = (q, x, y) => [...q.subarray((y * 160 + x) * 3, (y * 160 + x) * 3 + 3)], fondo = px(c[60], 120, 12); cierto(Math.abs(fondo[0] - 0x1f) < 24 && Math.abs(fondo[1] - 0x6f) < 24 && Math.abs(fondo[2] - 0x78) < 24, `color de la imagen ${fondo}`);
    // El clip: la barra dice qué segundo se ve. Empieza en el segundo 1 y avanza un fotograma cada vez.
    const ancho = cuadros(r, 960, 30), centro = (q) => { let s = 0, n = 0; for (let x = 0; x < 960; x++) { const z = q[12 * 960 + x]; if (z > 128) { s += x; n++; } } return n ? s / n : -1; }, segs = Array.from({ length: 48 }, (_, i) => ((centro(ancho[84 + i]) - 29.5) / 900) * 5), mal = segs.map((s, i) => Math.abs(s - (1 + i / 24))); cierto(Math.max(...mal) < 0.021, `el clip se desvía ${Math.max(...mal).toFixed(3)} s: ${segs.map((s) => s.toFixed(2)).slice(0, 12)}`);
    const o = golpes(r); igual(o.length, 2, `golpes que se oyen (${o})`); console.log(`         desfase del sonido: ${o.map((t, i) => `${((t - [24, 144][i] / FPS) * 1000).toFixed(0)} ms`).join(' y ')}`); cierto(o.every((t, i) => Math.abs(t - [24, 144][i] / FPS) < 0.022), `el sonido no cae con la imagen: ${o}`);
  });
  caso('sacar: vertical, con el sonido del clip y sin sonido', { pesada: true, limite: 150000 }, async (h) => {
    await corta(h, (f) => { f.ajustes.formato = '9:16'; f.montaje.volEfectos = 0; f.montaje.volClips = 1; }); let r = await saca(h, '720p'), m = mira(r), v = m.streams.find((s) => s.codec_type === 'video'); igual([v.width, v.height, Number(v.nb_read_frames)], [720, 1280, 168], 'vertical');
    // El tono del clip (440 Hz) suena solo mientras se ve: de 3,5 a 5,5 s.
    const b = ff('-i', r, '-vn', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 4))), nivel = (t0, t1) => { let s = 0; const i0 = Math.round(t0 * 8000), i1 = Math.round(t1 * 8000); for (let i = i0; i < i1; i++) s += x[i] * x[i]; return Math.sqrt(s / (i1 - i0)); }; cierto(nivel(3.8, 5.2) > 0.03 && nivel(1, 3.2) < 0.003 && nivel(5.8, 6.8) < 0.003, `niveles ${[nivel(1, 3.2), nivel(3.8, 5.2), nivel(5.8, 6.8)].map((q) => q.toFixed(4))}`);
    await h.p.getByRole('switch', { name: 'Con sonido' }).click(); await h.p.locator('.hecho').first().evaluate((e) => { e.dataset.viejo = '1'; }); r = await (async () => { await h.p.getByRole('button', { name: /^Crear el video de/ }).click(); await h.p.locator('.obra').waitFor(); await hasta(async () => !(await h.p.locator('.obra').count()), 'el segundo video', 100000); await h.p.getByText(', sin sonido').waitFor(); await h.p.getByRole('button', { name: 'Guardar el MP4' }).click(); await hasta(() => h.sim.descargas.length > 0, 'la descarga'); return suelta(h.sim.descargas.pop().datos, 'm.mp4'); })(); m = mira(r); igual(m.streams.map((s) => s.codec_type), ['video'], 'pistas');
  });
  caso('sacar: fotograma, GIF, fotogramas y toda la pelea', { pesada: true, limite: 150000 }, async (h) => {
    const { p, sim } = h; await corta(h); const pide = async (n, tarda = 60000) => { const antes = sim.descargas.length; await p.locator('.salidas').getByRole('button', { name: n }).click(); await hasta(async () => { if (sim.descargas.length > antes) return true; const b = p.getByRole('button', { name: 'Guardar', exact: true }); if (await b.count()) await b.click(); return false; }, n, tarda); const d = sim.descargas.at(-1); cierto(d.toque, `${d.nombre} se guardó sin un toque reciente`); return d; };
    let d = await pide('Este fotograma'); igual(d.nombre, 'prueba-corta-0001.png', 'nombre'); igual([d.datos.readUInt32BE(16), d.datos.readUInt32BE(20)], [1920, 1080], 'medidas');
    d = await pide('Este plano en GIF'); igual([d.nombre, d.tipo, d.datos.subarray(0, 6).toString()], ['prueba-corta-plano-01.gif', 'image/gif', 'GIF89a'], 'GIF'); let s = mira(suelta(d.datos, 'a.gif')).streams[0]; igual([s.width, s.height, Number(s.nb_read_frames)], [640, 360, 24], 'GIF por dentro');
    d = await pide('Los fotogramas de este plano'); let z = unzipSync(d.datos); igual([Object.keys(z).length, Object.keys(z)[0], Object.keys(z).at(-1)], [48, '0001.jpg', '0048.jpg'], 'fotogramas');
    d = await pide('Toda la pelea'); z = unzipSync(d.datos); const n = Object.keys(z).sort(); igual(n, ['guion.txt', 'imagenes/02-con-imagen.jpg', 'ordenes-para-kling.txt', 'pelea.json', 'videos/03-con-clip.mp4'], 'contenido'); igual(Buffer.from(z['videos/03-con-clip.mp4']).equals(readFileSync(h.medios.clip)), true, 'el clip va intacto'); igual(JSON.parse(Buffer.from(z['pelea.json']).toString()).planos.length, 4, 'pelea.json');
  });
  caso('sacar: cancelar, descarga negada y clip perdido', { pesada: true, descarga: 'declined', limite: 120000, tolera: [/404/] }, async (h) => {
    const { p, sim } = h; await corta(h, (f) => { f.montaje.volClips = 1; }); await p.getByRole('button', { name: /^Crear el video de/ }).click(); await p.getByRole('button', { name: 'Cancelar' }).click(); await hasta(async () => !(await p.locator('.obra').count()), 'que pare'); igual(await p.locator('.hecho').count(), 0, 'no debe quedar un video'); igual(await p.locator('.falta').count(), 0, 'cancelar no es un fallo');
    await p.locator('.salidas').getByRole('button', { name: 'Este fotograma' }).click(); await p.getByText('Cancelaste la descarga.').waitFor(); await p.getByRole('button', { name: 'Guardar', exact: true }).waitFor(); igual(sim.descargas.length, 0, 'no se guardó nada');
    // Si el archivo del clip ya no está, ese plano sale en boceto y el video se termina igual.
    sim.archivos.delete('c'.repeat(32)); await p.reload(); await p.waitForSelector('.montaje .pantalla canvas'); await p.locator('#ficha-sacar').click(); await p.getByLabel('720p', { exact: true }).check({ force: true }); await p.getByRole('button', { name: /^Crear el video de/ }).click(); await p.locator('.hecho video').waitFor({ timeout: 60000 }); await p.getByText('No pude abrir el archivo del plano 3.').waitFor();
  });
};
