// Saca la película: MP4 con sonido, GIF, fotogramas sueltos y un ZIP con todo lo de la pelea.
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { type AsyncZippable, zip } from 'fflate';
import { type Plano, type Proyecto, FPS, conClip, conDibujo } from '../nucleo/tipos';
import { leerArchivo, urlArchivo } from '../nucleo/almacen';
import { errorPropio, fallo, usar } from '../nucleo/plataforma';
import { cancelado, espera, nombreArchivo, segundos } from '../nucleo/util';
import { ordenFicha, ordenImagen, ordenVideo } from '../ia/dibujante';
import { aBuffer, bandaSonora } from '../sonido/sonar';
import { aBlob, medidas } from './bocetos';
import { abrirClip, abrirEscritor, lector } from './codec';
import { type Tramo, largoDe, segundoClip, tramos } from './linea';
import { letras, mapa, mapaYa } from './medios';
import { type Imagen, type OpPintar, pintar } from './pintar';

export type Avance = (texto: string, k: number) => void;
/** Medidas de salida: 720 o 1080 puntos en el lado corto. */
export const salida = (p: Pick<Proyecto, 'ajustes'>, corto: number): [number, number] => { const l = Math.round((corto * 16) / 9 / 2) * 2; return p.ajustes.formato === '16:9' ? [l, corto] : [corto, l]; };

/** Recorre los fotogramas de un tramo y entrega la imagen de cada uno, exacta aunque sea un clip. Si su archivo ya no se puede abrir lo dice y sigue con lo que haya. */
async function* cuadros(t: Tramo, w: number, h: number, falta: () => void = () => undefined): AsyncGenerator<{ i: number; f: number; im: Imagen | null }> {
  const x = t.plano;
  if (t.fuente === 'video' && x.video?.blob) {
    const c = await leerArchivo(x.video.blob).then(abrirClip).catch(() => null); if (!c) falta();
    if (c) { const s = lector(c, w, h), ss = t.cuadros.map((f) => Math.min(segundoClip(x, f), Math.max(0, c.dur - 0.02))); let i = 0, ult: Imagen | null = null; try { for await (const q of s.canvasesAtTimestamps(ss)) { if (q) ult = { src: q.canvas as HTMLCanvasElement, w: q.canvas.width, h: q.canvas.height }; yield { i, f: t.cuadros[i]!, im: ult }; i++; } } finally { c.entrada.dispose?.(); } if (i >= t.largo) return; for (; i < t.largo; i++) yield { i, f: t.cuadros[i]!, im: null }; return; }
  }
  const id = t.fuente === 'boceto' ? null : x.imagen?.blob ?? x.video?.portada ?? null, im = id ? await mapa(id).catch(() => null) : null; if (id && !im && t.fuente !== 'video') falta(); for (let i = 0; i < t.largo; i++) yield { i, f: t.cuadros[i]!, im: im && id ? mapaYa(id) ?? im : null };
}
const mirar = (s?: AbortSignal): void => { if (s?.aborted) throw cancelado(); };

export interface Pelicula { blob: Blob; ancho: number; alto: number; dur: number; sonido: boolean; /** Números de los planos cuyo archivo no se pudo abrir. */ faltan: number[] }
export async function exportarMP4(p: Proyecto, corto: number, avance: Avance, senal?: AbortSignal, conSonido = true): Promise<Pelicula> {
  const ts = tramos(p), total = largoDe(ts), [w, h] = salida(p, corto); if (!total) throw errorPropio('La pelea todavía no tiene planos.', 'vacia');
  await letras(); const suena = conSonido && p.montaje.volEfectos + p.montaje.volMusica + p.montaje.volClips > 0; let son: AudioBuffer | null = null;
  if (suena) { avance('Mezclando el sonido', 0.01); son = aBuffer(await bandaSonora(p, ts)); mirar(senal); }
  const e = await abrirEscritor(w, h, FPS, suena), faltan: number[] = []; let hechos = 0, desc = performance.now();
  try {
    if (son) await e.sonido(son);
    for (const t of ts) for await (const { i, f, im } of cuadros(t, w, h, () => faltan.push(t.i + 1))) {
      mirar(senal); pintar(e.g, e.lienzo.width, e.lienzo.height, p, im ? t : { ...t, fuente: 'boceto' }, f, im); await e.fotograma(t.desde + i); hechos++;
      const ya = performance.now(); if (ya - desc > 40) { avance(`Fotograma ${hechos} de ${total}`, 0.03 + (0.94 * hechos) / total); await espera(0); desc = performance.now(); }
    }
    avance('Cerrando el archivo', 0.98); const blob = await e.cerrar(); avance('Listo', 1); return { blob, ancho: e.lienzo.width, alto: e.lienzo.height, dur: total / FPS, sonido: e.conSonido, faltan };
  } catch (x) { await e.tirar(); throw x; }
}
const soloPlano = (p: Proyecto, x: Plano): Tramo[] => tramos({ planos: [x] }).map((t) => ({ ...t, i: p.planos.findIndex((q) => q.id === x.id) }));

export async function exportarGIF(p: Proyecto, x: Plano, avance: Avance, senal?: AbortSignal): Promise<Blob> {
  await letras(); const [w, h] = medidas(p, 640), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!, gif = GIFEncoder(), t = soloPlano(p, x)[0]!; let n = 0;
  for await (const { i, f, im } of cuadros(t, w, h)) { mirar(senal); if (i % 2) continue; pintar(g, w, h, p, im ? t : { ...t, fuente: 'boceto' }, f, im); const d = g.getImageData(0, 0, w, h).data, pal = quantize(d, 256), ix = applyPalette(d, pal); gif.writeFrame(ix, w, h, { palette: pal, delay: 83 }); n++; if (n % 3 === 0) { avance(`Fotograma ${i + 1} de ${t.largo}`, i / t.largo); await espera(0); } }
  gif.finish(); return new Blob([gif.bytes() as Uint8Array<ArrayBuffer>], { type: 'image/gif' });
}
const empaquetar = (o: AsyncZippable): Promise<Blob> => new Promise((ok, mal) => zip(o, { level: 0 }, (e, d) => (e ? mal(e) : ok(new Blob([d as Uint8Array<ArrayBuffer>], { type: 'application/zip' })))));
const datos = async (b: Blob): Promise<Uint8Array> => new Uint8Array(await b.arrayBuffer());
/** Todos los fotogramas de un plano como imágenes numeradas. */
export async function exportarFotogramas(p: Proyecto, x: Plano, avance: Avance, senal?: AbortSignal, op: OpPintar = {}): Promise<Blob> {
  await letras(); const [w, h] = salida(p, 1080), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!, t = soloPlano(p, x)[0]!, o: AsyncZippable = {};
  for await (const { i, f, im } of cuadros(t, w, h)) { mirar(senal); pintar(g, w, h, p, im ? t : { ...t, fuente: 'boceto' }, f, im, op); o[`${String(i + 1).padStart(4, '0')}.jpg`] = await datos(await aBlob(c, 'image/jpeg', 0.94)); avance(`Fotograma ${i + 1} de ${t.largo}`, (i + 1) / t.largo); }
  return empaquetar(o);
}
export async function fotograma(p: Proyecto, t: Tramo, i: number, op: OpPintar = {}): Promise<Blob> {
  await letras(); const [w, h] = salida(p, 1080), c = document.createElement('canvas'); c.width = w; c.height = h; const uno: Tramo = { ...t, largo: 1, cuadros: [t.cuadros[i]!] };
  for await (const { f, im } of cuadros(uno, w, h)) pintar(c.getContext('2d')!, w, h, p, im ? t : { ...t, fuente: 'boceto' }, f, im, op); return aBlob(c, 'image/png');
}

// ---------- textos ----------
export function guionTexto(p: Proyecto): string {
  const [a, b] = p.luchadores ?? [], n = (l: string) => (l === 'A' ? a?.nombre : l === 'B' ? b?.nombre : 'Narrador') ?? l, l: string[] = [`# ${p.titulo || 'Pelea sin título'}`, ''];
  if (p.sinopsis) l.push(p.sinopsis, ''); for (const x of [a, b]) if (x) l.push(`## ${x.nombre}${x.apodo ? `, ${x.apodo}` : ''}`, x.historia, x.estilo ? `Cómo pelea: ${x.estilo}` : '', ...x.tecnicas.map((t) => `- ${t.nombre}: ${t.que}`), '');
  if (p.escenario) l.push(`## Lugar: ${p.escenario.nombre}`, p.escenario.descripcion, ''); let acto = -1;
  p.planos.forEach((x, i) => { if (x.acto !== acto) { acto = x.acto; l.push(`## Acto ${acto + 1}`, p.actos[acto] ?? '', ''); } l.push(`${i + 1}. ${x.titulo} (${segundos(x.dur / FPS)}). ${x.descripcion}${x.dialogo ? ` ${n(x.dialogo.quien)}: «${x.dialogo.texto}»` : ''}`); }); return l.filter((x, i) => x !== '' || l[i - 1] !== '').join('\n') + '\n';
}
/** Todas las órdenes de dibujo y de video, listas para pegar en Kling a mano. */
export function ordenesTexto(p: Proyecto): string {
  if (!p.luchadores || !p.escenario) return ''; const r: string[] = ['ÓRDENES PARA KLING', 'Haz primero las fichas. Después, cada imagen con las fichas como referencia. Por último, cada video a partir de su imagen.', ''];
  for (const x of p.luchadores) r.push(`=== FICHA DE ${x.nombre.toUpperCase()} (16:9) ===`, ordenFicha(p, x), '');
  p.planos.forEach((x, i) => { if (!conDibujo(x)) return; r.push(`=== PLANO ${i + 1}: ${x.titulo.toUpperCase()} ===`, `--- Imagen (${p.ajustes.formato}) ---`, ordenImagen(p, x), ''); if (conClip(x)) r.push(`--- Video (${segundos(Math.max(3, Math.ceil(x.dur / FPS)))}) ---`, ordenVideo(p, x, Math.max(3, Math.ceil(x.dur / FPS)), { sonido: true, final: false }), ''); }); return r.join('\n');
}
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm' };
export async function exportarTodo(p: Proyecto, avance: Avance, senal?: AbortSignal): Promise<Blob> {
  const o: AsyncZippable = {}, te = new TextEncoder(); o['guion.txt'] = te.encode(guionTexto(p)); const or = ordenesTexto(p); if (or) o['ordenes-para-kling.txt'] = te.encode(or); o['pelea.json'] = te.encode(JSON.stringify(p));
  const cosas: { id: string; n: string }[] = []; for (const l of p.luchadores ?? []) if (l.ficha?.blob) cosas.push({ id: l.ficha.blob, n: `fichas/${nombreArchivo(l.nombre)}` }); p.planos.forEach((x, i) => { const n = `${String(i + 1).padStart(2, '0')}-${nombreArchivo(x.titulo)}`; if (x.imagen?.blob) cosas.push({ id: x.imagen.blob, n: `imagenes/${n}` }); if (x.video?.blob) cosas.push({ id: x.video.blob, n: `videos/${n}` }); });
  for (let i = 0; i < cosas.length; i++) { mirar(senal); avance(`Archivo ${i + 1} de ${cosas.length}`, i / Math.max(1, cosas.length)); try { const b = await leerArchivo(cosas[i]!.id); o[`${cosas[i]!.n}.${EXT[b.type] ?? 'bin'}`] = await datos(b); } catch { /* un archivo perdido no detiene el resto */ } }
  return empaquetar(o);
}

// ---------- entregar ----------
/** Ofrece la descarga. Si la página no puede descargar, devuelve la razón para mostrarla. */
export async function descargar(blob: Blob, nombre: string): Promise<{ bien: boolean; texto: string }> {
  const d = await usar('downloads'); if (!d) return { bien: false, texto: 'La descarga no está disponible en esta vista. Abre la app desde claude.ai con tu sesión iniciada.' };
  try { await d.save({ filename: nombre, data: blob }); return { bien: true, texto: `Guardado: ${nombre}` }; } catch (e) { return { bien: false, texto: fallo(e, 'descarga').texto }; }
}
export { urlArchivo };
