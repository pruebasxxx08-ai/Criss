// Guarda peleas y archivos. Usa la base de datos de claude.ai; si no existe, el navegador; si tampoco, la memoria.
import { type Assets, type Db, errorPropio, usar } from './plataforma';
import type { Aspecto, Proyecto, Recurso } from './tipos';
import { espera, uid } from './util';
import { obj, validarAspecto, validarProyecto } from './validar';

export interface Cara { nombre: string; aspecto: Aspecto }
export interface Ficha { id: string; titulo: string; a: string; b: string; actualizado: number; planos: number; ejemplo?: boolean; /** Los dos luchadores, para dibujar el cartel de la lista. */ caras?: [Cara, Cara] }
export type Donde = 'cuenta' | 'navegador' | 'memoria';
const memoria = { peleas: new Map<string, string>(), archivos: new Map<string, Blob>() };

// ---------- navegador ----------
let abierta: Promise<IDBDatabase | null> | null = null;
const idb = (): Promise<IDBDatabase | null> => (abierta ??= new Promise((ok) => {
  try {
    const r = indexedDB.open('generador-peleas-anime', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('peleas'); r.result.createObjectStore('archivos'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null); setTimeout(() => ok(null), 4000);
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
  await Promise.race([todo, espera(limite)]);
  return db ? 'cuenta' : (await idb()) ? 'navegador' : 'memoria';
})());
export const donde = (): Donde => (db ? 'cuenta' : abierta ? 'navegador' : 'memoria');
export const reiniciarAlmacen = (): void => { db = null; assets = null; lista = null; };

// ---------- peleas ----------
// Cada pelea es un documento con su JSON dentro. Los dibujos a mano van aparte porque pueden pesar mucho.
const TOPE = 235_000;
const partir = (p: Proyecto): { cuerpo: string; trazos: string } => {
  const tr: Record<string, unknown> = {};
  const c = { ...p, planos: p.planos.map((x) => { if (Object.keys(x.trazos).length) tr[x.id] = x.trazos; return { ...x, trazos: {} }; }) };
  return { cuerpo: JSON.stringify(c), trazos: Object.keys(tr).length ? JSON.stringify(tr) : '' };
};
export const fichaDe = (p: Proyecto): Ficha => ({ id: p.id, titulo: p.titulo || [p.a, p.b].filter(Boolean).join(' contra ') || 'Pelea sin nombre', a: p.a, b: p.b, actualizado: p.actualizado, planos: p.planos.length, ...(p.ejemplo ? { ejemplo: true } : {}), ...(p.luchadores ? { caras: p.luchadores.map((l) => ({ nombre: l.nombre, aspecto: l.aspecto })) as [Cara, Cara] } : {}) });
const carasDe = (v: unknown): Pick<Ficha, 'caras'> => { const l = Array.isArray(v) ? v.map(obj) : []; return l.length === 2 ? { caras: l.map((x, i) => ({ nombre: String(x.nombre ?? '').slice(0, 40), aspecto: validarAspecto(x.aspecto, i) })) as [Cara, Cara] } : {}; };
const bytes = (s: string): number => new TextEncoder().encode(s).length;

export async function guardarPelea(p: Proyecto): Promise<Donde> {
  await conectar(); const { cuerpo, trazos } = partir(p), f = fichaDe(p);
  if (db) {
    if (bytes(cuerpo) > TOPE) throw errorPropio('Esta pelea es demasiado larga para guardarla entera. Quita planos o acorta textos.', 'too_large');
    await db.doc(`peleas/${p.id}`).set({ ...f, json: cuerpo });
    if (trazos) { if (bytes(trazos) > TOPE) throw errorPropio('Hay demasiados dibujos a mano para guardarlos todos. Borra algunos trazos.', 'too_large'); await db.doc(`trazos/${p.id}`).set({ json: trazos }); }
    else if (conTrazos.has(p.id)) await db.doc(`trazos/${p.id}`).set({ json: '' });
    if (trazos) conTrazos.add(p.id); return 'cuenta';
  }
  const todo = JSON.stringify(p); memoria.peleas.set(p.id, todo);
  try { if (await idb()) { await local('peleas', 'readwrite', (s) => s.put({ ...f, json: todo }, p.id)); return 'navegador'; } } catch { /* queda en memoria */ }
  return 'memoria';
}
const conTrazos = new Set<string>();

export async function leerPelea(id: string): Promise<Proyecto | null> {
  await conectar(); let j: unknown, tr: unknown;
  if (db) { const s = await db.doc(`peleas/${id}`).get(); if (!s.exists) return null; j = s.data()?.json; try { const t = await db.doc(`trazos/${id}`).get(); tr = t.exists ? t.data()?.json : ''; } catch { tr = ''; } }
  else j = obj(await local<unknown>('peleas', 'readonly', (s) => s.get(id)).catch(() => undefined)).json ?? memoria.peleas.get(id);
  if (typeof j !== 'string') return null;
  const o = JSON.parse(j) as { planos?: { id: string; trazos: unknown }[] };
  if (typeof tr === 'string' && tr) { conTrazos.add(id); const t = JSON.parse(tr) as Record<string, unknown>; for (const x of o.planos ?? []) if (t[x.id]) x.trazos = t[x.id]; }
  return validarProyecto(o);
}
export async function listarPeleas(): Promise<Ficha[]> {
  await conectar(); let r: unknown[];
  if (db) r = (await db.collection('peleas').get()).docs.map((d) => d.data());
  else { r = (await local<unknown[]>('peleas', 'readonly', (s) => s.getAll()).catch(() => undefined)) ?? []; if (!r.length) r = [...memoria.peleas.values()].map((j) => fichaDe(JSON.parse(j) as Proyecto)); }
  return r.map(obj).filter((x) => typeof x.id === 'string' && x.id).map((x) => ({ id: String(x.id), titulo: String(x.titulo ?? 'Pelea'), a: String(x.a ?? ''), b: String(x.b ?? ''), actualizado: Number(x.actualizado) || 0, planos: Number(x.planos) || 0, ...(x.ejemplo === true ? { ejemplo: true } : {}), ...carasDe(x.caras) })).sort((x, y) => y.actualizado - x.actualizado);
}
export const recursosDe = (p: Proyecto): Recurso[] => [...(p.luchadores ?? []).flatMap((l) => [...l.fichas, ...(l.ficha ? [l.ficha] : [])]), ...p.planos.flatMap((x) => [...x.imagenes, ...x.videos, ...(x.imagen ? [x.imagen] : []), ...(x.video ? [x.video] : [])])];
export const blobsDe = (p: Proyecto): string[] => [...new Set(recursosDe(p).flatMap((r) => [r.blob, r.portada]).filter((x): x is string => !!x))];
/** Borra una pelea y los archivos que solo usaba ella. */
export async function borrarPelea(p: { id: string }, enUso: ReadonlySet<string> = new Set()): Promise<void> {
  await conectar(); const q = await leerPelea(p.id).catch(() => null);
  if (db) { await db.doc(`peleas/${p.id}`).delete(); if (conTrazos.has(p.id)) await db.doc(`trazos/${p.id}`).delete().catch(() => undefined); }
  else await local('peleas', 'readwrite', (s) => s.delete(p.id)).catch(() => undefined);
  memoria.peleas.delete(p.id); if (q) for (const b of blobsDe(q)) if (!enUso.has(b)) await borrarArchivo(b).catch(() => undefined);
}

// ---------- archivos ----------
// El identificador dice dónde vive: `n:` en la cuenta (nube), `l:` en este navegador, `m:` solo en memoria.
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
    if (id.startsWith('n:')) { const r = await fetch('/_blob/' + k); if (!r.ok) throw errorPropio('No encuentro ese archivo guardado.', 'no_esta'); return r.blob(); }
    const b = id.startsWith('m:') ? memoria.archivos.get(k) : await local<Blob>('archivos', 'readonly', (s) => s.get(k));
    if (!b) throw errorPropio('Ese archivo se guardó en otro navegador.', 'no_esta'); return b;
  })();
  copia.set(id, p); p.catch(() => copia.delete(id)); podar(); return p;
}
/** Dirección para <img> y <video>. */
export async function urlArchivo(id: string): Promise<string> {
  if (id.startsWith('n:')) return '/_blob/' + id.slice(2);
  let u = urls.get(id); if (!u) { u = URL.createObjectURL(await leerArchivo(id)); urls.set(id, u); } return u;
}
export async function borrarArchivo(id: string): Promise<void> {
  const k = id.slice(2); copia.delete(id); const u = urls.get(id); if (u) { URL.revokeObjectURL(u); urls.delete(id); }
  if (id.startsWith('n:')) await assets?.delete(k); else if (id.startsWith('l:')) await local('archivos', 'readwrite', (s) => s.delete(k)); else memoria.archivos.delete(k);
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
