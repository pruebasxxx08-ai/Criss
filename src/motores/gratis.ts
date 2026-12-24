// El taller gratis: la app prepara un pedido con toda la pelea, un cuaderno lo dibuja y lo anima en una
// tarjeta gráfica prestada, y lo hecho vuelve en un ZIP que se reparte solo por los planos.
import { signal } from '@preact/signals';
import { deflateSync, inflateSync, strFromU8, strToU8, zipSync } from 'fflate';
import { type Accion, type Luchador, type Plano, type Proyecto, type Recurso, FPS, conClip, conDibujo } from '../nucleo/tipos';
import { espacio, leerArchivo } from '../nucleo/almacen';
import { editarEn, proyecto } from '../nucleo/estado';
import { recursoImagen, recursoVideo } from '../nucleo/importar';
import { errorPropio } from '../nucleo/plataforma';
import { esDeMuestra } from '../nucleo/muestra';
import { megas, numero, texto, u8ABase64 } from '../nucleo/util';
import { obj } from '../nucleo/validar';
import { type Ref, enPantalla, ordenFicha, ordenImagen, ordenMovimiento, vistaDe } from '../ia/dibujante';
import { cuadrar } from '../montaje/compas';
import { paradaDe } from '../montaje/linea';
import { CUADERNO } from './cuaderno';

export type Calidad = 'borrador' | 'normal' | 'alta';
export interface OpTaller { que: 'todo' | 'prueba' | 'dibujos'; calidad: Calidad }
export const COLAB = `https://colab.research.google.com/github/${CUADERNO.repo}/blob/${CUADERNO.version}/${CUADERNO.ruta}`;
export const KAGGLE = `https://www.kaggle.com/kernels/welcome?src=${encodeURIComponent(`https://github.com/${CUADERNO.repo}/blob/${CUADERNO.version}/${CUADERNO.ruta}`)}`;

// ---------- qué se pide ----------
const RAPIDAS: ReadonlySet<Accion> = new Set<Accion>(['carrera', 'choque', 'punetazo', 'patada', 'gancho', 'rafaga', 'tajo', 'bloqueo', 'esquiva', 'vuelo', 'explosion', 'aire', 'caida', 'tecnica']);
/** Cuadros del clip y velocidad a la que se ve: los golpes a 24 por segundo, lo tranquilo a 16 y lo muy largo a doses. */
export function medidaClip(x: Plano): { f: number; fps: number } {
  if (!conClip(x)) return { f: 0, fps: 16 };
  const s = ((x.dur - paradaDe(x)) / FPS) * x.velocidad, fps = RAPIDAS.has(x.accion) && s <= 3.2 ? 24 : s > 5 ? 12 : 16;
  return { f: Math.min(81, Math.max(9, Math.ceil(s * fps / 4) * 4 + 1)), fps };
}
/** Número estable para cada pieza: el mismo pedido da los mismos dibujos, y otra versión da otros. */
export const semilla = (de: string, v = 0): number => { let h = 2166136261; for (const c of `${de}:${v}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 15)) & 0x7fffffff; };
export interface Falta { x: Plano; n: number; dibujo: boolean; clip: boolean }
export function pendientes(p: Proyecto, que: OpTaller['que'] = 'todo'): Falta[] {
  const l = p.planos.map((x, i) => ({ x, n: i + 1, dibujo: conDibujo(x) && (!x.imagen || x.rehacer === 'imagen'), clip: que !== 'dibujos' && conClip(x) && (!x.video || !!x.rehacer) })).filter((q) => q.dibujo || q.clip);
  return que === 'prueba' ? trozoDePrueba(l) : l;
}
/** La prueba: el trozo seguido más corto con tres clips, un golpe y los dos luchadores. Así se ve una escena y no planos sueltos. */
export function trozoDePrueba(l: Falta[]): Falta[] {
  let mejor = l, marca = Infinity;
  for (let i = 0; i < l.length; i++) {
    if (!l[i]!.clip) continue; let j = i, c = 0, f = 0; for (; j < l.length && c < 3; j++) if (l[j]!.clip) { c++; f += medidaClip(l[j]!.x).f; } if (c < 3) break;
    const t = l.slice(i, j), pega = t.some((q) => q.clip && q.x.golpe >= 0 && RAPIDAS.has(q.x.accion)), dos = new Set(t.flatMap((q) => enPantalla(q.x))).size > 1, nota = f + t.length * 4 + (pega ? 0 : 400) + (dos ? 0 : 200);
    if (nota < marca) { marca = nota; mejor = t; }
  }
  return mejor;
}

interface FichaPedida { l: 'A' | 'B'; en: string; s: number; usa?: string; trae?: true }
interface PlanoPedido { n: number; id: string; img: string; ref: ('A' | 'B')[]; /** El dibujante copia solo la cabeza de la ficha. */ cara?: true; s: number; sv?: number; vid?: string; f?: number; fps?: number; usa?: string; trae?: true }
export interface Orden { v: 1; id: string; titulo: string; formato: string; /** El taller elige el mejor animador de anime que encuentre. */ motor: 'anime'; calidad: Calidad; solo?: 'dibujos'; fichas: FichaPedida[]; planos: PlanoPedido[] }
export interface Pedido { orden: Orden; texto: string; /** Dibujos tuyos que viajan dentro: si hay alguno, el pedido va en archivo. */ adjuntos: { nombre: string; blob: string }[]; fichas: number; dibujos: number; clips: number; minutos: number }
/** Una pieza que hizo el taller se nombra por su huella; un dibujo tuyo se envía entero. */
const yaEsta = (r: Recurso | undefined, nombre: string, adjuntos: Pedido['adjuntos']): { usa?: string; trae?: true } => {
  if (!r) return {}; if (r.origen === 'taller' && r.tarea) return { usa: r.tarea }; const b = r.blob; if (!b) return {}; adjuntos.push({ nombre, blob: b }); return { trae: true };
};
const PIXELES: Record<Calidad, number> = { borrador: 0.58, normal: 1, alta: 1.45 }, PASOS: Record<Calidad, number> = { borrador: 4, normal: 5, alta: 5 };
/** Minutos aproximados en la tarjeta gratuita de Google. Son una cuenta a ojo: el taller mide el tiempo de verdad mientras trabaja. */
export const minutosDe = (fichas: number, dibujos: number, cuadros: number, clips: number, op: OpTaller): number => 4 + (fichas + dibujos ? 3 : 0) + (fichas + dibujos) * 0.4 + (clips ? 8 + (cuadros / 33) * PIXELES[op.calidad] * PASOS[op.calidad] * 0.65 : 0);

export function armarPedido(p: Proyecto, op: OpTaller): Pedido {
  const ls = p.luchadores; if (!ls || !p.escenario || !p.planos.length) throw errorPropio('Primero hace falta el guion.');
  const hace = pendientes(p, op.que), adjuntos: Pedido['adjuntos'] = [], salen = new Set<'A' | 'B'>(); let cuadros = 0, clips = 0, dibujos = 0;
  const planos = hace.map(({ x, n, dibujo, clip }): PlanoPedido => {
    // La tinta de un impacto y los detalles sueltos salen de la descripción: con la ficha delante aparece el personaje entero.
    const v = vistaDe(x), ref = x.accion === 'impacto' || v === 'pieza' ? [] : enPantalla(x), cara = ref.length > 0 && v !== 'cuerpo' && !ref.some((l) => p.luchadores![l === 'A' ? 0 : 1].ficha?.origen === 'archivo'), m = medidaClip(x); for (const l of ref) salen.add(l); if (dibujo) dibujos++; if (clip) { clips++; cuadros += m.f; }
    return { n, id: x.id, img: ordenImagen(p, x, ref.map((l): Ref => (cara ? `cara ${l}` : l))), ref, ...(cara ? { cara: true as const } : {}), s: semilla(x.id, x.semilla), ...(dibujo ? {} : yaEsta(x.imagen, `dibujos/${String(n).padStart(2, '0')}`, adjuntos)), ...(clip ? { vid: ordenMovimiento(p, x), f: m.f, fps: m.fps, sv: semilla(`v${x.id}`, x.semillaVideo) } : {}) };
  });
  const pide = (l: Luchador): boolean => !l.ficha || l.rehacer === 'imagen';
  const fichas = ls.filter((l) => salen.has(l.lado) || pide(l)).map((l): FichaPedida => ({ l: l.lado, en: ordenFicha(p, l), s: semilla(`${p.id}${l.lado}`, l.semilla), ...(pide(l) ? {} : yaEsta(l.ficha, `dibujos/ficha-${l.lado}`, adjuntos)) }));
  // Los dibujos que vienen con la app no están en el Drive de la persona: el taller los repite, y eso también lleva tiempo.
  const deCasa = hace.filter((q) => !q.dibujo && esDeMuestra(q.x.imagen?.blob)).length + ls.filter((l) => !pide(l) && esDeMuestra(l.ficha?.blob)).length;
  const nuevas = ls.filter(pide).length, orden: Orden = { v: 1, id: p.id, titulo: p.titulo || 'Pelea', formato: p.ajustes.formato, motor: 'anime', calidad: op.calidad, ...(op.que === 'dibujos' ? { solo: 'dibujos' as const } : {}), fichas, planos };
  return { orden, texto: escribir(orden), adjuntos, fichas: nuevas, dibujos, clips, minutos: Math.round(minutosDe(nuevas, dibujos + deCasa, cuadros, clips, op)) };
}

// ---------- el pedido, en texto o en archivo ----------
let tabla: Uint32Array | null = null;
export function crc32(b: Uint8Array): number { if (!tabla) { tabla = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; tabla[i] = c; } } let c = 0xffffffff; for (const x of b) c = tabla[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
/** `PELEA1.` + el pedido comprimido + una suma para saber si se pegó entero. */
export function escribir(o: Orden): string { const z = deflateSync(strToU8(JSON.stringify(o)), { level: 9 }); return `PELEA1.${u8ABase64(z).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.${crc32(z).toString(16).padStart(8, '0')}`; }
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export async function pedidoEnArchivo(q: Pedido): Promise<Blob> {
  const z: Record<string, Uint8Array> = { 'pedido.txt': strToU8(q.texto) };
  for (const a of q.adjuntos) { const b = await leerArchivo(a.blob); z[`${a.nombre}.${EXT[b.type] ?? 'jpg'}`] = new Uint8Array(await b.arrayBuffer()); }
  return new Blob([zipSync(z, { level: 0 }) as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}

// ---------- lo que vuelve ----------
/** Abre un ZIP sin cargarlo entero: en un celular, cien megas de golpe pueden cerrar la página. */
export async function abrirZip(f: Blob): Promise<Map<string, () => Promise<Uint8Array<ArrayBuffer>>>> {
  const roto = () => errorPropio('Ese archivo no es un ZIP completo. Espera a que termine de descargarse y elígelo otra vez.', 'zip'), leer = async (a: number, b: number) => new Uint8Array(await f.slice(a, b).arrayBuffer());
  const desde = Math.max(0, f.size - 65_600), cola = await leer(desde, f.size), v = new DataView(cola.buffer); let i = cola.length - 22; while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--; if (i < 0) throw roto();
  const n = v.getUint16(i + 10, true), en = v.getUint32(i + 16, true), dir = await leer(en, en + v.getUint32(i + 12, true)), d = new DataView(dir.buffer), r = new Map<string, () => Promise<Uint8Array<ArrayBuffer>>>(); let k = 0;
  for (let j = 0; j < n; j++) {
    if (k + 46 > dir.length || d.getUint32(k, true) !== 0x02014b50) throw roto();
    const modo = d.getUint16(k + 10, true), pesa = d.getUint32(k + 20, true), ln = d.getUint16(k + 28, true), donde = d.getUint32(k + 42, true), nombre = strFromU8(dir.subarray(k + 46, k + 46 + ln)); k += 46 + ln + d.getUint16(k + 30, true) + d.getUint16(k + 32, true);
    if (!nombre.endsWith('/')) r.set(nombre, async () => { const c = new DataView((await leer(donde, donde + 30)).buffer); if (c.byteLength < 30) throw roto(); const a = donde + 30 + c.getUint16(26, true) + c.getUint16(28, true), b = await leer(a, a + pesa); if (b.length < pesa) throw roto(); return modo === 0 ? b : (inflateSync(b) as Uint8Array<ArrayBuffer>); });
  }
  return r;
}
interface Pieza { tipo: 'ficha' | 'dibujo' | 'clip'; archivo: string; h: string; id: string; n: number; l: 'A' | 'B' | ''; fps: number; mia: boolean; /** Segundo en que pega el clip; null si el taller miró y no lo hay. */ golpe?: number | null }
export interface Manifiesto { id: string; titulo: string; piezas: Pieza[]; faltan: number }
export function leerManifiesto(t: string): Manifiesto {
  let o: Record<string, unknown> = {}; try { o = obj(JSON.parse(t)); } catch { /* se avisa abajo */ }
  if (o.taller !== true || !Array.isArray(o.piezas)) throw errorPropio('Ese ZIP no es del taller. Busca el que se descargó al terminar: lleva el nombre de la pelea.', 'zip');
  if (numero(o.v, 0, 99, 0) > 1) throw errorPropio('Ese resultado es de un taller más nuevo que la app. Recarga la app y vuelve a traerlo.', 'zip');
  const piezas = o.piezas.map((q): Pieza => { const x = obj(q); return { tipo: x.tipo === 'ficha' ? 'ficha' : x.tipo === 'clip' ? 'clip' : 'dibujo', archivo: texto(x.archivo, 80), h: texto(x.h, 40), id: texto(x.id, 60), n: numero(x.n, 0, 999, 0), l: x.l === 'A' || x.l === 'B' ? x.l : '', fps: numero(x.fps, 1, 60, 16), mia: x.trae === true, ...('golpe' in x ? { golpe: numero(x.golpe, 0, 60, 0) || null } : {}) }; }).filter((x) => x.archivo);
  return { id: texto(o.id, 60), titulo: texto(o.titulo, 90, 'otra pelea'), piezas, faltan: Array.isArray(o.faltan) ? o.faltan.length : 0 };
}
export interface Traido { fichas: number; dibujos: number; clips: number; repetidas: number; faltan: number; mal: number; /** El primer plano que llegó, para ir a verlo. */ desde: string }
export const trayendo = signal<{ id: string; van: number; de: number } | null>(null);
const llega = (x: { rehacer?: 'imagen' | 'video' }, que: 'imagen' | 'video'): void => { if (x.rehacer === que) delete x.rehacer; };

/** Reparte el resultado por la pelea. Cada pieza se guarda en cuanto entra: si algo se corta, lo traído se queda. */
export async function traerDelTaller(f: Blob, senal?: AbortSignal): Promise<Traido> {
  if (trayendo.value) throw errorPropio('Ya estoy trayendo un resultado. Espera a que termine.');
  const p = proyecto.value, id = p.id, zip = await abrirZip(f), man = zip.get('manifiesto.json'), m = leerManifiesto(man ? strFromU8(await man()) : '');
  const suyos = new Set(p.planos.map((x) => x.id)), plano = (q: Pieza): Plano | undefined => (suyos.has(q.id) ? p.planos.find((x) => x.id === q.id) : undefined);
  if (m.id !== id && !m.piezas.some((q) => plano(q))) throw errorPropio(`Ese resultado es de la pelea «${m.titulo}». Ábrela en Mis peleas y tráelo desde allí.`, 'zip');
  const tengo = (q: Pieza): boolean => { const l = q.tipo === 'ficha' ? p.luchadores?.[q.l === 'B' ? 1 : 0].fichas : q.tipo === 'clip' ? plano(q)?.videos : plano(q)?.imagenes; return !!q.h && !!l?.some((r) => r.tarea === q.h && r.origen === 'taller'); };
  const r: Traido = { fichas: 0, dibujos: 0, clips: 0, repetidas: 0, faltan: m.faltan, mal: 0, desde: '' }, orden = { ficha: 0, dibujo: 1, clip: 2 } as const;
  const lista = m.piezas.filter((q) => { if (q.mia || (q.tipo === 'ficha' ? !q.l || !p.luchadores : !plano(q))) return false; if (tengo(q)) { r.repetidas++; return false; } return true; }).sort((a, b) => orden[a.tipo] - orden[b.tipo] || a.n - b.n);
  const libre = await espacio(); if (libre && f.size > libre.total - libre.usado) throw errorPropio(`No hay sitio: el resultado ocupa ${megas(f.size)} y en tu cuenta quedan ${megas(Math.max(0, libre.total - libre.usado))}. Borra una pelea antigua y vuelve a traerlo.`, 'sin_sitio');
  trayendo.value = { id, van: 0, de: lista.length };
  try {
    for (const [i, q] of lista.entries()) {
      if (senal?.aborted) break; trayendo.value = { id, van: i, de: lista.length };
      try {
        const saca = zip.get(q.archivo); if (!saca) { r.mal++; continue; } const video = q.tipo === 'clip', a = new File([await saca()], q.archivo.replace(/^.*\//, ''), { type: video ? 'video/mp4' : 'image/webp' });
        const c: Recurso = { ...(video ? await recursoVideo(a, undefined, senal, q.golpe) : await recursoImagen(a)), origen: 'taller', tarea: q.h, nombre: 'Taller gratis' };
        await editarEn(id, (y) => {
          if (q.tipo === 'ficha') { const l = y.luchadores?.[q.l === 'B' ? 1 : 0]; if (l) { l.fichas.push(c); l.ficha = c; llega(l, 'imagen'); } return; }
          const x = y.planos.find((z) => z.id === q.id); if (!x) return;
          if (video) { x.videos.push(c); x.video = c; x.recorte = 0; cuadrar(x); x.fuente = 'auto'; llega(x, 'video'); return; }
          // Un dibujo nuevo deja viejo al clip que salió del anterior: sigue en Versiones, pero ya no es el elegido.
          if (x.imagen && x.video) delete x.video; x.imagenes.push(c); x.imagen = c; if (x.fuente !== 'auto') x.fuente = 'auto'; delete x.revision; llega(x, 'imagen');
        });
        if (q.tipo === 'ficha') r.fichas++; else { r.desde ||= q.id; if (video) r.clips++; else r.dibujos++; }
      } catch (e) { if (/quota/.test(String((e as { code?: string }).code))) throw e; r.mal++; }
    }
  } finally { trayendo.value = null; }
  return r;
}

// ---------- lo que se recuerda en este aparato ----------
const LUGAR = 'peleas-taller';
export interface Encargo { id: string; cuando: number }
const lee = (): { op: OpTaller; encargo: Encargo | null } => {
  let o: Record<string, unknown> = {}; try { o = obj(JSON.parse(localStorage.getItem(LUGAR) ?? '{}')); } catch { /* sin memoria local */ } const e = obj(o.encargo);
  return { op: { que: 'todo', calidad: o.calidad === 'borrador' || o.calidad === 'alta' ? o.calidad : 'normal' }, encargo: typeof e.id === 'string' && Date.now() - numero(e.cuando, 0, 9e15, 0) < 4 * 864e5 ? { id: e.id, cuando: numero(e.cuando, 0, 9e15, 0) } : null };
};
export const opTaller = signal<OpTaller>(lee().op);
/** El último pedido copiado, para recordarte que hay algo cocinándose. */
export const encargo = signal<Encargo | null>(lee().encargo);
const apunta = (): void => { try { localStorage.setItem(LUGAR, JSON.stringify({ calidad: opTaller.value.calidad, encargo: encargo.value })); } catch { /* sin memoria local */ } };
export const elegirTaller = (x: Partial<OpTaller>): void => { opTaller.value = { ...opTaller.value, ...x }; apunta(); };
export const apuntarEncargo = (id: string | null): void => { encargo.value = id ? { id, cuando: Date.now() } : null; apunta(); };
