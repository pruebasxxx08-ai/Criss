// Los dibujos y clips de la pelea de ejemplo viajan dentro de la app. Los hizo el taller gratis con el pedido
// que sale de la propia pelea, así que enseñan lo que el taller devuelve de verdad.
import type { Recurso } from './tipos';

const direcciones = import.meta.glob('../muestra/*.{webp,mp4}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const fichas = import.meta.glob('../muestra/piezas.json', { eager: true, import: 'default' }) as Record<string, { piezas: PiezaMuestra[] }>;
/** Lo que se guarda de cada pieza: dónde va, la huella con la que la nombra el taller y sus medidas. */
export interface PiezaMuestra { de: string; archivo: string; h: string; ancho: number; alto: number; dur?: number; golpe?: number }

const donde = new Map(Object.entries(direcciones).map(([k, u]) => [k.slice(k.lastIndexOf('/') + 1), u]));
/** `p:` marca los archivos que vienen con la app: ni se suben a la cuenta ni se borran. */
export const esDeMuestra = (id: string | undefined): boolean => !!id?.startsWith('p:');
export const urlMuestra = (id: string): string | undefined => donde.get(id.slice(2));

/** La figura recortada de cada luchador del ejemplo, para la portada. */
export const recorteDe = (l: 'A' | 'B'): string | undefined => (donde.has(`busto-${l}.webp`) ? `p:busto-${l}.webp` : undefined);

const piezas = (Object.values(fichas)[0]?.piezas ?? []).filter((x) => donde.has(x.archivo));
/** La pieza real de una ficha (`A`, `B`) o de un plano (`ej09`), si la app la trae. */
export function piezaDe(de: string, tipo: Recurso['tipo']): Recurso | undefined {
  const x = piezas.find((q) => q.de === de && q.archivo.endsWith('.mp4') === (tipo === 'video')); if (!x) return undefined; const cara = tipo === 'video' ? `${de}.webp` : '';
  return { id: `m${tipo[0]}${de}`, tipo, origen: 'taller', blob: `p:${x.archivo}`, tarea: x.h, nombre: 'Taller gratis', ancho: x.ancho, alto: x.alto, ...(x.dur ? { dur: x.dur } : {}), ...(x.golpe ? { golpe: x.golpe } : {}), ...(donde.has(cara) ? { portada: `p:${cara}` } : {}), ...(tipo === 'video' ? { mudo: true } : {}), creado: 0 };
}
