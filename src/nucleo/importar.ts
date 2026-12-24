// Mete tus archivos en la pelea: dibujos y videos hechos en Kling, o en cualquier otro sitio.
import { type Plano, type Proyecto, type Recurso, conDibujo } from './tipos';
import { MAX_ARCHIVO, guardarArchivo } from './almacen';
import { editar, editarLuchador, editarPlano, plano } from './estado';
import { errorPropio } from './plataforma';
import { uid } from './util';
import { aBlob, lienzo } from '../montaje/bocetos';
import { abrirClip, ajustarVideo, lector } from '../montaje/codec';
import { cuadrar, medirClip } from '../montaje/compas';

export const esVideo = (f: File): boolean => f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|mkv)$/i.test(f.name);
export const esImagen = (f: File): boolean => f.type.startsWith('image/') || /\.(png|jpe?g|webp|avif|gif|bmp)$/i.test(f.name);
const nombre = (f: File): string => f.name.replace(/\.[^.]+$/, '').slice(0, 80);

export async function recursoImagen(f: File): Promise<Recurso> {
  let im: ImageBitmap; try { im = await createImageBitmap(f); } catch { throw errorPropio(`No puedo abrir «${f.name}». Guárdala en JPG o PNG.`, 'sin_abrir'); }
  let b: Blob = f, w = im.width, h = im.height; const k = Math.min(1, 2560 / Math.max(w, h));
  if (k < 1 || f.size > 9e6 || !/^image\/(png|jpeg|webp)$/.test(f.type)) { w = Math.round(w * k); h = Math.round(h * k); const [c, g] = lienzo(w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); b = await aBlob(c, 'image/jpeg', 0.93); }
  im.close(); return { id: uid('r'), tipo: 'imagen', origen: 'archivo', blob: await guardarArchivo(b), nombre: nombre(f), ancho: w, alto: h, creado: Date.now() };
}
/** `pega` es el segundo del golpe si ya se sabe, o null si ya se sabe que no lo hay; sin él, se busca aquí. */
export async function recursoVideo(f: File, avance: (k: number) => void = () => undefined, senal?: AbortSignal, pega?: number | null): Promise<Recurso> {
  const b = await ajustarVideo(f.type ? f : new File([f], f.name, { type: /\.webm$/i.test(f.name) ? 'video/webm' : /\.mp4$/i.test(f.name) ? 'video/mp4' : 'video/quicktime' }), MAX_ARCHIVO - 65_536, avance, senal), c = await abrirClip(b); if (!c) throw errorPropio(`No puedo leer «${f.name}». Guárdalo en MP4 (H.264) y prueba otra vez.`, 'sin_abrir');
  let portada: string | undefined; const e = Math.min(1, 960 / Math.max(c.ancho, c.alto));
  try { const q = await lector(c, c.ancho * e, c.alto * e).getCanvas(Math.min(c.dur * 0.4, Math.max(0, c.dur - 0.05))); if (q) { const [l, g] = lienzo(q.canvas.width, q.canvas.height); g.drawImage(q.canvas, 0, 0); portada = await guardarArchivo(await aBlob(l, 'image/jpeg', 0.86)); } } catch { /* sin portada */ }
  const [blob, golpe] = await Promise.all([guardarArchivo(b), pega === undefined ? medirClip(c).catch(() => null) : pega]);
  c.entrada.dispose?.(); return { id: uid('r'), tipo: 'video', origen: 'archivo', blob, nombre: nombre(f), ancho: c.ancho, alto: c.alto, dur: c.dur, ...(golpe ? { golpe } : {}), ...(c.sonido ? {} : { mudo: true }), ...(portada ? { portada } : {}), creado: Date.now() };
}
const ponerEn = (x: Plano, r: Recurso): void => { if (r.tipo === 'video') { x.videos.push(r); x.video = r; x.fuente = 'auto'; if (r.dur && x.recorte > r.dur) x.recorte = 0; if (!x.recorte) cuadrar(x); } else { x.imagenes.push(r); x.imagen = r; if (x.fuente === 'boceto') x.fuente = 'auto'; delete x.revision; } };
export async function meterEnPlano(id: string, f: File, avance?: (k: number) => void, senal?: AbortSignal): Promise<Recurso> {
  if (!esVideo(f) && !esImagen(f)) throw errorPropio(`«${f.name}» no es una imagen ni un video.`, 'tipo'); const r = esVideo(f) ? await recursoVideo(f, avance, senal) : await recursoImagen(f); if (!plano(id)) throw errorPropio('Ese plano ya no existe.', 'no_esta'); editarPlano(id, (x) => ponerEn(x, r)); return r;
}
export async function meterFicha(l: 'A' | 'B', f: File): Promise<void> { if (!esImagen(f)) throw errorPropio(`«${f.name}» no es una imagen.`, 'tipo'); const r = await recursoImagen(f); editarLuchador(l, (x) => { x.fichas.push(r); x.ficha = r; }); }

/** Número de plano escrito al principio del nombre: «07-choque.png», «plano 7.mp4». */
export function numeroDe(n: string): number | null { const m = /^(?:plano|shot|p)?[\s_-]*0*(\d{1,3})(?=[\s_.-]|$)/i.exec(n.trim()); return m && /^(?:(?:plano|shot|p)[\s_-]*)?0*\d{1,3}(?=[\s_.-]|$)/i.test(n.trim()) ? Number(m[1]) : null; }
/** Reparte varios archivos: por su número si lo tienen; si no, en los planos que aún no tienen nada, en orden. */
export function repartir(p: Proyecto, fs: File[]): { f: File; id: string; n: number }[] {
  const r: { f: File; id: string; n: number }[] = [], usados = { i: new Set<string>(), v: new Set<string>() }, orden = [...fs].filter((f) => esImagen(f) || esVideo(f)).sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true })), sueltos: File[] = [];
  for (const f of orden) { const n = numeroDe(nombre(f)), x = n ? p.planos[n - 1] : undefined, u = esVideo(f) ? usados.v : usados.i; if (x && conDibujo(x) && !u.has(x.id)) { u.add(x.id); r.push({ f, id: x.id, n: n! }); } else sueltos.push(f); }
  for (const f of sueltos) { const v = esVideo(f), u = v ? usados.v : usados.i, i = p.planos.findIndex((x) => conDibujo(x) && !u.has(x.id) && !(v ? x.video?.blob : x.imagen?.blob)); if (i < 0) continue; const x = p.planos[i]!; u.add(x.id); r.push({ f, id: x.id, n: i + 1 }); }
  return r.sort((a, b) => a.n - b.n);
}
/** Mete varios archivos en un solo paso de deshacer. */
export async function meterVarios(p: Proyecto, fs: File[], decir: (hechos: number, total: number) => void, senal?: AbortSignal): Promise<{ bien: number; mal: string[] }> {
  const l = repartir(p, fs), listos: { id: string; r: Recurso }[] = [], mal: string[] = []; let k = 0;
  for (const { f, id } of l) { if (senal?.aborted) break; decir(k++, l.length); try { listos.push({ id, r: esVideo(f) ? await recursoVideo(f, undefined, senal) : await recursoImagen(f) }); } catch (e) { mal.push((e as { propio?: boolean; message?: string }).propio ? String((e as Error).message) : f.name); } }
  if (listos.length) editar((q) => { for (const { id, r } of listos) { const x = q.planos.find((y) => y.id === id); if (x) ponerEn(x, r); } }); return { bien: listos.length, mal };
}
