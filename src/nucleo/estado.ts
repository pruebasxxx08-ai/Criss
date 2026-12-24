// Estado de la app: la pelea abierta, el historial de deshacer y el guardado automático.
import { computed, signal } from '@preact/signals';
import type { Luchador, Plano, Proyecto } from './tipos';
import { type Donde, type Ficha, fichaDe, guardarPelea, leerPelea, listarPeleas } from './almacen';
import { fallo } from './plataforma';
import { uid, unoAUno } from './util';
import { proyectoNuevo } from './validar';

export const proyecto = signal<Proyecto>(proyectoNuevo());
export const peleas = signal<Ficha[] | null>(null);
export const guardado = signal<{ fase: 'quieto' | 'pendiente' | 'guardando' | 'listo' | 'error'; texto: string; donde: Donde | null }>({ fase: 'quieto', texto: '', donde: null });
export const plano = (id: string): Plano | undefined => proyecto.value.planos.find((x) => x.id === id);
/** Estación abierta (0 a 6). Se guarda con la pelea en el siguiente cambio. */
export const estacion = signal(0);
export const duracion = computed(() => proyecto.value.planos.reduce((s, x) => s + x.dur, 0));

// ---------- avisos ----------
export interface Aviso { id: string; tono: 'bien' | 'mal' | 'nota'; texto: string; accion?: { texto: string; hacer: () => void } }
export const avisos = signal<Aviso[]>([]);
export function avisar(texto: string, tono: Aviso['tono'] = 'nota', accion?: Aviso['accion']): void {
  const id = uid('v'); avisos.value = [...avisos.value.filter((a) => a.texto !== texto).slice(-2), { id, tono, texto, ...(accion ? { accion } : {}) }];
  setTimeout(() => { avisos.value = avisos.value.filter((a) => a.id !== id); }, tono === 'mal' ? 12_000 : accion ? 9000 : 4500);
}

// ---------- cambios ----------
const pasado: Proyecto[] = [], futuro: Proyecto[] = []; let clave = '', ultimo = 0;
export const puede = signal({ deshacer: false, rehacer: false });
const avisaHist = () => { puede.value = { deshacer: pasado.length > 0, rehacer: futuro.length > 0 }; };
/** Cambia la pelea. `junta` une cambios seguidos del mismo control en un solo paso de deshacer; `false` no deja rastro. */
export function editar(fn: (p: Proyecto) => void, junta: string | false = ''): void {
  const antes = proyecto.value, n = structuredClone(antes); fn(n); n.actualizado = Date.now(); n.estacion = estacion.value;
  if (n.ejemplo) { delete n.ejemplo; n.id = uid('f'); n.creado = n.actualizado; }
  if (junta !== false) { const ya = Date.now(); if (!(junta && junta === clave && ya - ultimo < 1200)) { pasado.push(antes); if (pasado.length > 60) pasado.shift(); } clave = junta; ultimo = ya; futuro.length = 0; avisaHist(); }
  proyecto.value = n; guardarPronto();
}
export const editarPlano = (id: string, fn: (x: Plano, p: Proyecto) => void, junta: string | false = ''): void => { if (plano(id)) editar((p) => fn(p.planos.find((x) => x.id === id)!, p), junta); };
export const editarLuchador = (l: 'A' | 'B', fn: (x: Luchador, p: Proyecto) => void, junta: string | false = ''): void => { if (proyecto.value.luchadores) editar((p) => fn(p.luchadores![l === 'A' ? 0 : 1], p), junta); };
/** Al deshacer no se pierde nada pagado: imágenes, videos, tareas y gastos se conservan. */
export function fusionar(viejo: Proyecto, hoy: Proyecto): Proyecto {
  const n = structuredClone(viejo); n.gasto = hoy.gasto; n.id = hoy.id; delete n.ejemplo;
  for (const x of n.planos) { const y = hoy.planos.find((q) => q.id === x.id); if (!y) { delete x.tarea; continue; } x.imagenes = y.imagenes; x.videos = y.videos; if (y.tarea) x.tarea = y.tarea; else delete x.tarea; if (!x.imagen && y.imagen) x.imagen = y.imagen; if (!x.video && y.video) x.video = y.video; }
  if (n.luchadores && hoy.luchadores) n.luchadores.forEach((l, i) => { const m = hoy.luchadores![i]!; l.fichas = m.fichas; if (m.tarea) l.tarea = m.tarea; else delete l.tarea; if (!l.ficha && m.ficha) l.ficha = m.ficha; });
  return n;
}
const salta = (de: Proyecto[], a: Proyecto[]) => { const x = de.pop(); if (!x) return; a.push(proyecto.value); proyecto.value = { ...fusionar(x, proyecto.value), actualizado: Date.now() }; clave = ''; avisaHist(); guardarPronto(); };
export const deshacer = (): void => salta(pasado, futuro);
export const rehacer = (): void => salta(futuro, pasado);

// ---------- guardar ----------
let reloj: ReturnType<typeof setTimeout> | null = null; let sucio = false;
const graba = unoAUno(async () => {
  const p = proyecto.value; if (p.ejemplo || (!p.a && !p.b && !p.planos.length)) { sucio = false; return; }
  guardado.value = { ...guardado.value, fase: 'guardando' }; sucio = false;
  try { const d = await guardarPelea(p); guardado.value = { fase: sucio ? 'pendiente' : 'listo', texto: '', donde: d }; if (peleas.value) apuntar(p); } catch (e) { sucio = true; guardado.value = { fase: 'error', texto: fallo(e, 'archivo').texto, donde: guardado.value.donde }; }
});
const apuntar = (p: Proyecto) => { peleas.value = [fichaDe(p), ...peleas.value!.filter((x) => x.id !== p.id)].sort((x, y) => y.actualizado - x.actualizado); };
export function guardarPronto(): void { sucio = true; if (guardado.value.fase !== 'guardando') guardado.value = { ...guardado.value, fase: 'pendiente' }; if (reloj) clearTimeout(reloj); reloj = setTimeout(() => { reloj = null; void graba(); }, 900); }
/** Guarda ahora mismo y espera. Se usa antes de gastar créditos. */
export async function guardarYa(): Promise<void> { if (reloj) { clearTimeout(reloj); reloj = null; } await graba(); }
export const hayCambios = (): boolean => sucio || !!reloj;

// ---------- abrir ----------
export async function abrir(p: Proyecto): Promise<void> {
  if (hayCambios()) await guardarYa(); pasado.length = 0; futuro.length = 0; clave = ''; avisaHist(); sucio = false; proyecto.value = p; estacion.value = Math.max(0, Math.min(6, p.estacion));
  guardado.value = { ...guardado.value, fase: p.ejemplo ? 'quieto' : 'listo', texto: '' };
}
export async function abrirGuardada(id: string): Promise<boolean> { const p = await leerPelea(id); if (!p) return false; await abrir(p); return true; }
export async function cargarLista(): Promise<void> { try { peleas.value = await listarPeleas(); } catch (e) { peleas.value = peleas.value ?? []; avisar(`No pude leer tus peleas guardadas. ${fallo(e, 'archivo').texto}`, 'mal'); } }
