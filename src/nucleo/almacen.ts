// Guarda peleas y archivos. Usa la base de datos de claude.ai; si no existe, el navegador; si tampoco, la memoria.
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { type Assets, type Db, type Snap, errorPropio, usar } from './plataforma';
import type { Accion, Aspecto, Lado, Proyecto, Recurso } from './tipos';
import { esDeMuestra, urlMuestra } from './muestra';
import { base64AU8, espera, u8ABase64, uid } from './util';
import { obj, validarAspecto, validarProyecto } from './validar';

export interface Cara { nombre: string; aspecto: Aspecto }
export interface Ficha { id: string; titulo: string; a: string; b: string; actualizado: number; planos: number; ejemplo?: boolean; /** Los dos luchadores, para dibujar el cartel de la lista. */ caras?: [Cara, Cara]; /** Un dibujo de cada uno a solas, si ya los hay: el cartel los usa en lugar del boceto. */ fotos?: [string, string] }
export type Donde = 'cuenta' | 'navegador' | 'memoria';
const memoria = { peleas: new Map<string, string>(), archivos: new Map<string, Blob>() };

// ---------- navegador ----------
let abierta: Promise<IDBDatabase | null> | null = null, hayNavegador = false;
const idb = (): Promise<IDBDatabase | null> => (abierta ??= new Promise((ok) => {
  try {
    const r = indexedDB.open('generador-peleas-anime', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('peleas'); r.result.createObjectStore('archivos'); };
    r.onsuccess = () => { hayNavegador = true; ok(r.result); }; r.onerror = () => ok(null); r.onblocked = () => ok(null); setTimeout(() => ok(null), 4000);
  } catch { ok(null); }
}));
type Tabla = 'peleas' | 'archivos';
async function local<T>(tabla: Tabla, modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T | undefined> {
  const d = await idb(); if (!d) return undefined;
  return new Promise((ok, mal) => { try { const t = d.transaction(tabla, modo), r = f(t.objectStore(tabla)); t.oncomplete = () => ok(r.result as T); t.onerror = () => mal(t.error); t.onabort = () => mal(t.error); } catch (e) { mal(e); } });
}

// ---------- conexión ----------
let db: Db | null = null, assets: Assets | null = null; let lista: Promise<Donde> | null = null;
/** Averigua dónde se puede guardar. Espera como mucho unos segundos a que claude.ai conteste. */
export const conectar = (limite = 9000): Promise<Donde> => (lista ??= (async () => {
  const todo = Promise.all([usar('db').then((x) => { db = x; }), usar('assets').then((x) => { assets = x; })]);
  await Promise.race([todo, espera(limite)]); if (!db) void todo.then(() => { if (db) for (const f of tarde) f(); });
  return db ? 'cuenta' : (await idb()) ? 'navegador' : 'memoria';
})());
/** Avisa si la cuenta contesta después del límite: hay que volver a leer la lista. */
const tarde = new Set<() => void>(); export const alLlegarCuenta = (f: () => void): void => { tarde.add(f); };
export const donde = (): Donde => (db ? 'cuenta' : hayNavegador ? 'navegador' : 'memoria');
export const reiniciarAlmacen = (): void => { db = null; assets = null; lista = null; };

// ---------- peleas ----------
// Cada pelea es un documento con su JSON dentro. Los dibujos a mano van aparte porque pueden pesar mucho.
// Un documento admite 256 KiB ya escrito; si no cabe tal cual, va comprimido (ocupa unas cinco veces menos).
const TOPE = 250_000, bytes = (o: unknown): number => new TextEncoder().encode(JSON.stringify(o)).length;
/** El documento listo para guardar, o null si no cabe ni comprimido. */
export function empacar(texto: string, resto: object = {}): Record<string, unknown> | null {
  const a = { ...resto, json: texto }; if (bytes(a) <= TOPE) return a; const z = { ...resto, z: u8ABase64(deflateSync(strToU8(texto), { level: 7 })) }; return bytes(z) <= TOPE ? z : null;
}
export function desempacar(d: unknown): string | null { const o = obj(d); if (typeof o.json === 'string') return o.json; if (typeof o.z !== 'string') return null; try { return strFromU8(inflateSync(base64AU8(o.z))); } catch { return null; } }
const partir = (p: Proyecto): { cuerpo: string; trazos: string } => {
  const tr: Record<string, unknown> = {};
  const c = { ...p, planos: p.planos.map((x) => { if (Object.keys(x.trazos).length) tr[x.id] = x.trazos; return { ...x, trazos: {} }; }) };
  return { cuerpo: JSON.stringify(c), trazos: Object.keys(tr).length ? JSON.stringify(tr) : '' };
};
const SOLO_UNO: Partial<Record<Accion, number>> = { presentacion: 0, dialogo: 1, carga: 2, mirada: 3 };
/** El mejor dibujo de cada luchador a solas. Los de cara muy de cerca o en tinta no sirven para un cartel. */
export function fotosDe(p: Proyecto): [string, string] | undefined {
  const de = (l: Lado): string | undefined => p.planos.filter((x) => x.imagen?.blob && SOLO_UNO[x.accion] !== undefined && x.encuadre !== 'detalle' && (!x.tono || x.tono === 'normal') && (x.accion === 'dialogo' && x.dialogo ? x.dialogo.quien : x.quien) === l).sort((x, y) => SOLO_UNO[x.accion]! - SOLO_UNO[y.accion]!)[0]?.imagen?.blob;
  const a = de('A'), b = de('B'); return a && b ? [a, b] : undefined;
}
export const fichaDe = (p: Proyecto): Ficha => ({ id: p.id, titulo: p.titulo || [p.a, p.b].filter(Boolean).join(' contra ') || 'Pelea sin nombre', a: p.a, b: p.b, actualizado: p.actualizado, planos: p.planos.length, ...(p.ejemplo ? { ejemplo: true } : {}), ...(p.luchadores ? { caras: p.luchadores.map((l) => ({ nombre: l.nombre, aspecto: l.aspecto })) as [Cara, Cara] } : {}), ...conFotos(fotosDe(p)) });
const conFotos = (v: unknown): Pick<Ficha, 'fotos'> => (Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'string' && x.length < 200) ? { fotos: [v[0], v[1]] } : {});
const carasDe = (v: unknown): Pick<Ficha, 'caras'> => { const l = Array.isArray(v) ? v.map(obj) : []; return l.length === 2 ? { caras: l.map((x, i) => ({ nombre: String(x.nombre ?? '').slice(0, 40), aspecto: validarAspecto(x.aspecto, i) })) as [Cara, Cara] } : {}; };
/** Peleas que quedaron en este navegador porque la cuenta aún no contestaba. */
const enNavegador = new Map<string, number>();
const locales = async (): Promise<Record<string, unknown>[]> => { const l = ((await local<unknown[]>('peleas', 'readonly', (s) => s.getAll()).catch(() => undefined)) ?? []).map(obj); enNavegador.clear(); for (const x of l) if (typeof x.id === 'string') enNavegador.set(x.id, Number(x.actualizado) || 0); return l; };
/** Lee un documento. Si llega de una copia vieja del navegador, pregunta otra vez para no pisar lo que se hizo en otro aparato. */
async function leerDoc(r: string): Promise<Snap> { const d = db!.doc(r); let s = await d.get(); if (s.metadata?.fromCache) { await espera(900); s = await d.get(); } return s; }

export async function guardarPelea(p: Proyecto): Promise<Donde> {
  await conectar(); const { cuerpo, trazos } = partir(p), f = fichaDe(p);
  if (db) {
    const d = empacar(cuerpo, f), t = trazos ? empacar(trazos) : null; if (!d) throw errorPropio('Esta pelea es demasiado larga para guardarla entera. Quita planos o acorta textos.', 'too_large');
    await db.doc(`peleas/${p.id}`).set(d);
    if (trazos) { if (!t) throw errorPropio('Hay demasiados dibujos a mano para guardarlos todos. Borra algunos trazos.', 'too_large'); await db.doc(`trazos/${p.id}`).set(t); conTrazos.add(p.id); }
    else if (conTrazos.has(p.id)) await db.doc(`trazos/${p.id}`).set({ json: '' });
    if (enNavegador.delete(p.id)) await local('peleas', 'readwrite', (s) => s.delete(p.id)).catch(() => undefined); return 'cuenta';
  }
  const todo = JSON.stringify(p); memoria.peleas.set(p.id, todo);
  try { if (await idb()) { await local('peleas', 'readwrite', (s) => s.put({ ...f, json: todo }, p.id)); return 'navegador'; } } catch { /* queda en memoria */ }
  return 'memoria';
}
const conTrazos = new Set<string>();

export async function leerPelea(id: string): Promise<Proyecto | null> {
  await conectar(); let j: unknown, tr: unknown; const s = db ? await leerDoc(`peleas/${id}`) : null, d = s?.exists ? s.data() : undefined;
  if (db && d && !((enNavegador.get(id) ?? 0) > Number(d.actualizado))) { j = desempacar(d); const t = await leerDoc(`trazos/${id}`); tr = t.exists ? desempacar(t.data()) : ''; }
  else j = obj(await local<unknown>('peleas', 'readonly', (q) => q.get(id)).catch(() => undefined)).json ?? memoria.peleas.get(id);
  if (typeof j !== 'string') return null;
  const o = JSON.parse(j) as { planos?: { id: string; trazos: unknown }[] };
  if (typeof tr === 'string' && tr) { conTrazos.add(id); const t = JSON.parse(tr) as Record<string, unknown>; for (const x of o.planos ?? []) if (t[x.id]) x.trazos = t[x.id]; }
  return validarProyecto(o);
}
export async function listarPeleas(): Promise<Ficha[]> {
  await conectar(); let r: unknown[];
  const l = await locales();
  if (db) { r = (await db.collection('peleas').get()).docs.map((d) => d.data()); const ya = new Map(r.map((x) => [String(obj(x).id), Number(obj(x).actualizado) || 0])); for (const x of l) { const n = ya.get(String(x.id)); if (n === undefined) r.push(x); else if ((Number(x.actualizado) || 0) > n) r = [...r.filter((y) => obj(y).id !== x.id), x]; } }
  else r = l.length ? l : [...memoria.peleas.values()].map((j) => fichaDe(JSON.parse(j) as Proyecto));
  return r.map(obj).filter((x) => typeof x.id === 'string' && x.id).map((x) => ({ id: String(x.id), titulo: String(x.titulo ?? 'Pelea'), a: String(x.a ?? ''), b: String(x.b ?? ''), actualizado: Number(x.actualizado) || 0, planos: Number(x.planos) || 0, ...(x.ejemplo === true ? { ejemplo: true } : {}), ...carasDe(x.caras), ...conFotos(x.fotos) })).sort((x, y) => y.actualizado - x.actualizado);
}
export const recursosDe = (p: Proyecto): Recurso[] => [...(p.luchadores ?? []).flatMap((l) => [...l.fichas, ...(l.ficha ? [l.ficha] : [])]), ...p.planos.flatMap((x) => [...x.imagenes, ...x.videos, ...(x.imagen ? [x.imagen] : []), ...(x.video ? [x.video] : [])])];
export const blobsDe = (p: Proyecto): string[] => [...new Set(recursosDe(p).flatMap((r) => [r.blob, r.portada]).filter((x): x is string => !!x))];
/** Borra una pelea y los archivos que solo usaba ella. */
export async function borrarPelea(p: { id: string }, enUso: ReadonlySet<string> = new Set()): Promise<void> {
  await conectar(); const q = await leerPelea(p.id).catch(() => null);
  if (db) { await db.doc(`peleas/${p.id}`).delete(); if (conTrazos.delete(p.id)) await db.doc(`trazos/${p.id}`).delete().catch(() => undefined); }
  if (!db || enNavegador.has(p.id)) await local('peleas', 'readwrite', (s) => s.delete(p.id)).catch(() => undefined);
  enNavegador.delete(p.id); memoria.peleas.delete(p.id); if (q) for (const b of blobsDe(q)) if (!enUso.has(b)) await borrarArchivo(b).catch(() => undefined);
}

// ---------- archivos ----------
// El identificador dice dónde vive: `n:` en la cuenta (nube), `l:` en este navegador, `m:` solo en memoria y `p:` dentro de la app.
const urls = new Map<string, string>(); const copia = new Map<string, Promise<Blob>>();
export const MAX_ARCHIVO = 32 * 1024 * 1024;
export async function guardarArchivo(b: Blob): Promise<string> {
  await conectar();
  if (assets) {
    if (b.size > MAX_ARCHIVO) throw Object.assign(new Error('too_large'), { code: 'too_large' });
    const sube = () => assets!.upload(b, { type: b.type }); let r;
    try { r = await sube(); } catch (e) { if ((e as { code?: string }).code !== 'store_unavailable') throw e; await espera(1500); r = await sube(); }
    const id = 'n:' + r.id; copia.set(id, Promise.resolve(b)); podar(); return id;
  }
  const k = uid();
  try { if (await idb()) { await local('archivos', 'readwrite', (s) => s.put(b, k)); copia.set('l:' + k, Promise.resolve(b)); podar(); return 'l:' + k; } } catch { /* sigue en memoria */ }
  memoria.archivos.set(k, b); return 'm:' + k;
}
/** Deja en memoria solo los últimos archivos: los videos pesan. */
function podar(): void { while (copia.size > 24) copia.delete(copia.keys().next().value!); }
export function leerArchivo(id: string): Promise<Blob> {
  const c = copia.get(id); if (c) return c;
  const k = id.slice(2), p = (async (): Promise<Blob> => {
    const u = id.startsWith('n:') ? '/_blob/' + k : esDeMuestra(id) ? urlMuestra(id) : undefined;
    if (u) { const r = await fetch(u); if (!r.ok) throw errorPropio('No encuentro ese archivo guardado.', 'no_esta'); return r.blob(); }
    const b = id.startsWith('m:') ? memoria.archivos.get(k) : await local<Blob>('archivos', 'readonly', (s) => s.get(k));
    if (!b) throw errorPropio('Ese archivo se guardó en otro navegador.', 'no_esta'); return b;
  })();
  copia.set(id, p); p.catch(() => copia.delete(id)); podar(); return p;
}
/** Dirección para <img> y <video>. */
export async function urlArchivo(id: string): Promise<string> {
  if (id.startsWith('n:')) return '/_blob/' + id.slice(2); const m = esDeMuestra(id) && urlMuestra(id); if (m) return m;
  let u = urls.get(id); if (!u) { u = URL.createObjectURL(await leerArchivo(id)); urls.set(id, u); } return u;
}
/** Un clip entero como dirección propia. Así se puede saltar a cualquier fotograma aunque el servidor no dé trozos sueltos, y el iPhone lo abre siempre. Hay que soltarla con `URL.revokeObjectURL`. */
export async function urlClip(id: string): Promise<string> { const b = await leerArchivo(id); return URL.createObjectURL(b.type.startsWith('video/') ? b : new Blob([b], { type: 'video/mp4' })); }
export async function borrarArchivo(id: string): Promise<void> {
  if (esDeMuestra(id)) return;
  const k = id.slice(2); copia.delete(id); const u = urls.get(id); if (u) { URL.revokeObjectURL(u); urls.delete(id); }
  if (id.startsWith('n:')) await assets?.delete(k); else if (id.startsWith('l:')) await local('archivos', 'readwrite', (s) => s.delete(k)); else memoria.archivos.delete(k);
}
/** Sube a la cuenta los archivos que quedaron solo en este navegador. Devuelve qué identificador cambia por cuál. */
export async function subirLocales(ids: readonly string[]): Promise<Map<string, string>> {
  const r = new Map<string, string>(); await conectar(); if (!assets) return r;
  for (const id of ids) if (!id.startsWith('n:') && !esDeMuestra(id)) try { r.set(id, await guardarArchivo(await leerArchivo(id))); } catch { /* sigue donde estaba */ } return r;
}
export async function espacio(): Promise<{ usado: number; total: number } | null> {
  await conectar(); if (!assets) return null; try { const u = (await assets.list()).usage; return { usado: u.bytes, total: u.maxBytes }; } catch { return null; }
}

// ---------- ajustes de la app (precios vistos y preferencias) ----------
export async function leerAjustes(): Promise<Record<string, unknown>> {
  await conectar(); try { if (db) { const s = await db.doc('ajustes/app').get(); return s.exists ? obj(JSON.parse(String(s.data()?.json ?? '{}'))) : {}; } return obj(JSON.parse(localStorage.getItem('peleas-ajustes') ?? '{}')); } catch { return {}; }
}
export async function guardarAjustes(o: unknown): Promise<void> {
  await conectar(); try { if (db) await db.doc('ajustes/app').set({ json: JSON.stringify(o) }); else localStorage.setItem('peleas-ajustes', JSON.stringify(o)); } catch { /* las preferencias no son críticas */ }
}
