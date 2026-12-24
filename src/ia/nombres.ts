// Los nombres que se escriben en la portada solo los lee el juez. De ahí en adelante los luchadores son «A» y «B».
import type { Proyecto } from '../nucleo/tipos';
import { llano } from '../nucleo/util';

const NUNCA = new Set('a b e y o u el la lo un al de en se su si no es ya of los las les del una uno con sin por que the and san'.split(' '));
/** Palabras corrientes que también pueden ser un nombre: solo cuentan si van en mayúscula. */
const COMUNES = new Set('don rey reina gran contra golpe fuerza fuego hielo rayo trueno tormenta viento agua mar tierra acero sangre sombra luna sol noche dia luz lobo tigre leon dragon aguila cuervo serpiente maestro maestra guerrero guerrera luchador luchadora capitan doctor negro negra blanco blanca rojo roja azul verde oscuro oscura viejo vieja joven ultimo ultima primer final'.split(' '));

/** Cambia por «A» y «B» los nombres de la portada que aparezcan en un texto. */
export function sinNombres(p: Pick<Proyecto, 'a' | 'b'>, t: string): string {
  const m = new Map<string, 'A' | 'B'>(); for (const [n, l] of [[p.b, 'B'], [p.a, 'A']] as const) for (const w of n.split(/[^\p{L}\p{N}]+/u)) { const k = llano(w); if (k && !NUNCA.has(k)) m.set(k, l); }
  if (!m.size) return t;
  const cambia = (w: string): string => { const k = llano(w), l = m.get(k); return l && ((k.length >= 3 && !COMUNES.has(k)) || /^\p{Lu}/u.test(w)) ? l : w; };
  return t.replace(/[\p{L}\p{N}]+/gu, cambia).replace(/\b([AB])(?:[\s'’-]+\1)+\b/g, '$1');
}
