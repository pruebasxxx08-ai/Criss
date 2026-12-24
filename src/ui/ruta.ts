// Dónde está la persona: portada o fábrica, y qué panel tiene abierto.
import { effect, signal } from '@preact/signals';
import type { Ajustes, Proyecto } from '../nucleo/tipos';
import { abrir, abrirGuardada, avisar, editar, estacion, proyecto } from '../nucleo/estado';
import { fallo } from '../nucleo/plataforma';
import { proyectoNuevo } from '../nucleo/validar';
import { peleaEjemplo } from '../nucleo/ejemplo';
import { obra, pararObra, producir, tropiezo } from '../nucleo/fabrica';
import { activas, kling, vigilar } from '../motores/cola';

export const vista = signal<'inicio' | 'fabrica'>('inicio');
export const panel = signal<'taller' | 'kling' | null>(null);
/** Plano en el que se abre el montaje, para ir directo a lo que acaba de llegar. */
export const desdePlano = signal('');
/** Plano que se está mirando de cerca en Guion, Imágenes o Videos. */
export const abierto = signal<{ id: string; como: 'guion' | 'imagen' | 'video' } | null>(null);
export interface Borrador { a: string; b: string; propioA: string; propioB: string; ajustes: Ajustes }
export const borrador = signal<Borrador>((() => { const p = proyectoNuevo(); return { a: '', b: '', propioA: '', propioB: '', ajustes: p.ajustes }; })());

const ULTIMA = 'peleas-ultima'; const recuerda = (id: string): void => { try { localStorage.setItem(ULTIMA, id); } catch { /* sin memoria local */ } };
// Si el ejemplo pasa a ser una pelea tuya, al recargar se vuelve a ella.
effect(() => { const p = proyecto.value; if (vista.value === 'fabrica' && !p.ejemplo && p.id !== ultima()) recuerda(p.id); });
export const ultima = (): string => { try { return localStorage.getItem(ULTIMA) ?? ''; } catch { return ''; } };
/** La estación donde te quedaste en la última pelea: cambiar de estación no modifica la pelea, así que se apunta aparte. */
const LUGAR = 'peleas-lugar', lugarDe = (id: string): number => { try { const [q, n] = (localStorage.getItem(LUGAR) ?? '').split('|'); return q === id && /^[0-6]$/.test(n ?? '') ? Number(n) : -1; } catch { return -1; } };
export function irA(n: number): void { estacion.value = Math.max(0, Math.min(6, n)); abierto.value = null; scrollTo({ top: 0 }); if (!proyecto.value.ejemplo) try { localStorage.setItem(LUGAR, `${proyecto.value.id}|${estacion.value}`); } catch { /* sin memoria local */ } }
export function entrar(): void { vista.value = 'fabrica'; if (location.hash !== '#pelea') location.hash = 'pelea'; scrollTo({ top: 0 }); if (!proyecto.value.ejemplo) recuerda(proyecto.value.id); if (kling.value.fase === 'lista' && activas(proyecto.value).length) vigilar(true); }
export function salir(): void { vista.value = 'inicio'; abierto.value = null; if (location.hash === '#pelea') location.hash = 'inicio'; scrollTo({ top: 0 }); }
addEventListener('hashchange', () => { const q = location.hash === '#pelea' ? 'fabrica' : 'inicio'; if (q === vista.value) return; if (q === 'fabrica' && !proyecto.value.planos.length && !proyecto.value.poder && !obra.value) return; vista.value = q; abierto.value = null; });

export async function verEjemplo(): Promise<void> { pararObra(); tropiezo.value = null; await abrir(peleaEjemplo()); estacion.value = 6; entrar(); }
export async function verPelea(id: string): Promise<boolean> {
  pararObra(); tropiezo.value = null;
  try { if (!(await abrirGuardada(id))) { avisar('Esa pelea ya no está guardada.', 'mal'); return false; } const n = lugarDe(id); if (n >= 0) estacion.value = n; entrar(); return true; } catch (e) { avisar(`No pude abrir la pelea. ${fallo(e, 'guardado').texto}`, 'mal'); return false; }
}
/** Empieza una pelea nueva con lo que hay en la portada y pone la fábrica en marcha. */
export async function armar(): Promise<void> {
  const d = borrador.value; pararObra(); const p: Proyecto = { ...proyectoNuevo(d.a.trim(), d.b.trim()), propioA: d.propioA.trim(), propioB: d.propioB.trim(), ajustes: { ...d.ajustes }, estacion: 1 };
  await abrir(p); editar(() => undefined, false); entrar(); borrador.value = { ...d, a: '', b: '', propioA: '', propioB: '' }; await fabricar();
}
/** Poder, luchadores y guion de una vez. Acompaña a la persona a la estación donde pasa algo. */
export async function fabricar(op: Parameters<typeof producir>[0] = { desde: 'poder' }): Promise<void> {
  const id = proyecto.value.id, sigue = () => vista.value === 'fabrica' && (proyecto.value.id === id || !!obra.value); irA(op.desde === 'poder' ? 1 : 2);
  const quita = obra.subscribe((o) => { if (o && o.fase !== 'poder' && estacion.peek() === 1 && sigue()) irA(2); });
  try { const ok = await producir(op); if (ok) { recuerda(proyecto.value.id); if (estacion.value !== 2) avisar('El guion está listo.', 'bien', { texto: 'Verlo', hacer: () => irA(2) }); else avisar('El guion está listo. Ya puedes ver la pelea en boceto.', 'bien'); } } finally { quita(); }
}
