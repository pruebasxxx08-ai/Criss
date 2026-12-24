// Utilidades pequeñas que usa toda la fábrica.

export const uid = (prefijo = ''): string => {
  const b = new Uint8Array(9); crypto.getRandomValues(b);
  return prefijo + Array.from(b, (x) => (x % 36).toString(36)).join('');
};

/** Espera que se corta al cancelar. */
export const espera = (ms: number, senal?: AbortSignal): Promise<void> => new Promise((ok, mal) => {
  if (senal?.aborted) { mal(cancelado()); return; }
  const fin = () => { clearTimeout(id); mal(cancelado()); };
  const id = setTimeout(() => { senal?.removeEventListener('abort', fin); ok(); }, ms);
  senal?.addEventListener('abort', fin, { once: true });
});
export const cancelado = (): Error => Object.assign(new Error('Cancelado'), { code: 'cancelled' });
export const esCancelado = (e: unknown): boolean => {
  const x = e as { code?: string; name?: string } | null;
  return x?.code === 'cancelled' || x?.name === 'AbortError';
};

/** Minúsculas, sin tildes y con guiones bajos: así «Puñetazo» y «punetazo» son lo mismo. */
export const llano = (v: unknown): string => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[\s-]+/g, '_');

export const texto = (v: unknown, max: number, def = ''): string => {
  if (typeof v !== 'string' && typeof v !== 'number') return def;
  const t = String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  if (!t) return def;
  if (t.length <= max) return t;
  const c = t.slice(0, max), e = c.lastIndexOf(' ');
  return (e > max * 0.6 ? c.slice(0, e) : c).replace(/[,;:\s]+$/, '') + '…';
};
export const numero = (v: unknown, min: number, max: number, def: number): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v.replace(',', '.')) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
export const entre = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);

export const segundos = (s: number): string => {
  const t = Math.max(0, Math.round(s * 10) / 10);
  if (t < 60) return `${String(t).replace('.', ',')} s`;
  const m = Math.floor(t / 60), r = Math.round(t - m * 60);
  return r ? `${m} min ${r} s` : `${m} min`;
};
/** Reloj con fotograma: 0:12.07 */
export const reloj = (f: number, fps = 24): string => {
  const s = Math.floor(f / fps);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${String(Math.floor(f % fps)).padStart(2, '0')}`;
};
/** Un tiempo de espera dicho a ojo: «unos 20 minutos», «unas 2 horas y media». */
export const rato = (m: number): string => { if (m < 55) return `unos ${Math.max(5, Math.round(m / 5) * 5)} minutos`; const h = Math.round(m / 30) / 2, e = Math.floor(h), y = h % 1 ? ' y media' : ''; return e === 1 ? `alrededor de una hora${y}` : `unas ${e} horas${y}`; };
export const plural = (n: number, uno: string, varios: string): string => `${n.toLocaleString('es')} ${n === 1 ? uno : varios}`;
export const megas = (b: number): string => (b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0).replace('.', ',')} MB`);

export const base64AU8 = (b64: string): Uint8Array<ArrayBuffer> => {
  const bin = atob(b64.replace(/^data:[^,]*,/, '').replace(/\s+/g, '')), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
};
export const u8ABase64 = (u: Uint8Array): string => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export const base64ABlob = (b64: string, tipo: string): Blob => new Blob([base64AU8(b64)], { type: tipo });
export const blobABase64 = async (b: Blob): Promise<string> => u8ABase64(new Uint8Array(await b.arrayBuffer()));

/** Recorre una lista con un máximo de trabajos a la vez. El primer error detiene lo que falta. */
export async function enParalelo<T, R>(lista: readonly T[], maximo: number, hacer: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const r = new Array<R>(lista.length); let n = 0, roto = false;
  const obrero = async () => { while (!roto && n < lista.length) { const i = n++; try { r[i] = await hacer(lista[i]!, i); } catch (e) { roto = true; throw e; } } };
  await Promise.all(Array.from({ length: Math.min(maximo, lista.length) }, obrero));
  return r;
}

/** Un trabajo cada vez y siempre con lo último que se pidió. */
export function unoAUno(trabajo: () => Promise<void>): () => Promise<void> {
  let enCurso: Promise<void> | null = null, otra = false;
  const lanza = async (): Promise<void> => { do { otra = false; await trabajo(); } while (otra); };
  return () => { if (enCurso) { otra = true; return enCurso; } enCurso = lanza().finally(() => { enCurso = null; }); return enCurso; };
}

export const nombreArchivo = (s: string): string => llano(s).replace(/[^a-z0-9_]+/g, '').replace(/_+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'pelea';
