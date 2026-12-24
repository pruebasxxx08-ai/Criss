// Estado de la app: la pelea abierta, el historial de deshacer y el guardado automático.
import { computed, signal } from '@preact/signals';
import type { Luchador, Plano, Proyecto, Recurso } from './tipos';
import { donde, type Donde, type Ficha, alLlegarCuenta, blobsDe, borrarArchivo, fichaDe, guardarPelea, leerPelea, listarPeleas, recursosDe, subirLocales } from './almacen';
import { esDeMuestra } from './muestra';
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
/** La pelea de ejemplo pasa a ser tuya, con su propio sitio donde guardarse. */
export function hacerMia(): void { if (proyecto.value.ejemplo) editar(() => undefined, false); }
export const editarPlano = (id: string, fn: (x: Plano, p: Proyecto) => void, junta: string | false = ''): void => { if (plano(id)) editar((p) => fn(p.planos.find((x) => x.id === id)!, p), junta); };
export const editarLuchador = (l: 'A' | 'B', fn: (x: Luchador, p: Proyecto) => void, junta: string | false = ''): void => { if (proyecto.value.luchadores) editar((p) => fn(p.luchadores![l === 'A' ? 0 : 1], p), junta); };
/** Cambia una pelea aunque ya no sea la que está abierta. Se usa cuando llega algo pagado y la persona ya está en otra. */
export async function editarEn(id: string, fn: (p: Proyecto) => void): Promise<void> {
  if (proyecto.value.id === id) { editar(fn, false); return; }
  const p = await leerPelea(id); if (!p) return; if (proyecto.value.id === id) { editar(fn, false); return; } fn(p); p.actualizado = Date.now(); await guardarPelea(p); if (peleas.value) apuntar(p);
}
/** Al deshacer no se pierde nada pagado: imágenes, videos, tareas y gastos se conservan. Tus archivos dejan de estar elegidos, pero siguen en Versiones. */
/** Lo que costó créditos u horas de taller no se pierde al deshacer. */
const valioso = (r: Recurso | undefined): boolean => r?.origen === 'kling' || r?.origen === 'taller';
export function fusionar(viejo: Proyecto, hoy: Proyecto): Proyecto {
  const n = structuredClone(viejo); n.gasto = hoy.gasto; n.id = hoy.id; delete n.ejemplo;
  for (const x of n.planos) { const y = hoy.planos.find((q) => q.id === x.id); if (!y) { delete x.tarea; continue; } x.imagenes = y.imagenes; x.videos = y.videos; if (y.tarea) x.tarea = y.tarea; else delete x.tarea; if (!x.imagen && valioso(y.imagen)) x.imagen = y.imagen!; if (!x.video && valioso(y.video)) x.video = y.video!; }
  if (n.luchadores && hoy.luchadores) n.luchadores.forEach((l, i) => { const m = hoy.luchadores![i]!; l.fichas = m.fichas; if (m.tarea) l.tarea = m.tarea; else delete l.tarea; if (!l.ficha && valioso(m.ficha)) l.ficha = m.ficha!; });
  return n;
}
const salta = (de: Proyecto[], a: Proyecto[]) => { const x = de.pop(); if (!x) return; a.push(proyecto.value); proyecto.value = { ...fusionar(x, proyecto.value), actualizado: Date.now() }; clave = ''; avisaHist(); guardarPronto(); };
export const deshacer = (): void => salta(pasado, futuro);
export const rehacer = (): void => salta(futuro, pasado);

// ---------- guardar ----------
let reloj: ReturnType<typeof setTimeout> | null = null; let sucio = false, tropiezos = 0;
const graba = unoAUno(async () => {
  const p = proyecto.value; if (p.ejemplo || (!p.a && !p.b && !p.planos.length)) { sucio = false; return; }
  guardado.value = { ...guardado.value, fase: 'guardando' }; sucio = false;
  try { const d = await guardarPelea(p); tropiezos = 0; guardado.value = { fase: sucio ? 'pendiente' : 'listo', texto: '', donde: d }; if (peleas.value) apuntar(p); } catch (e) {
    // Si el guardado falla por un momento, se reintenta solo: 3, 6, 12… segundos.
    const f = fallo(e, 'guardado'); sucio = true; guardado.value = { fase: 'error', texto: f.texto, donde: guardado.value.donde }; if (f.repetir && !reloj) reloj = setTimeout(() => { reloj = null; void graba(); }, Math.min(60_000, 3000 * 2 ** tropiezos++));
  }
});
const apuntar = (p: Proyecto) => { peleas.value = [fichaDe(p), ...peleas.value!.filter((x) => x.id !== p.id)].sort((x, y) => y.actualizado - x.actualizado); };
export function guardarPronto(): void { sucio = true; if (guardado.value.fase !== 'guardando') guardado.value = { ...guardado.value, fase: 'pendiente' }; if (reloj) clearTimeout(reloj); reloj = setTimeout(() => { reloj = null; void graba(); }, 900); }
/** Guarda ahora mismo y espera. Se usa antes de gastar créditos. */
export async function guardarYa(): Promise<void> { if (reloj) { clearTimeout(reloj); reloj = null; } await graba(); }
export const hayCambios = (): boolean => sucio || !!reloj;
/** Cierra una pelea que se va a borrar: ningún guardado pendiente puede volver a crearla. */
export async function soltar(id: string): Promise<void> { if (proyecto.value.id !== id) return; if (reloj) { clearTimeout(reloj); reloj = null; } proyecto.value = proyectoNuevo(); pasado.length = 0; futuro.length = 0; avisaHist(); sucio = false; await graba(); }

// ---------- abrir ----------
export async function abrir(p: Proyecto): Promise<void> {
  if (hayCambios()) await guardarYa(); pasado.length = 0; futuro.length = 0; clave = ''; avisaHist(); sucio = false; proyecto.value = p; estacion.value = Math.max(0, Math.min(6, p.estacion));
  guardado.value = { ...guardado.value, fase: p.ejemplo ? 'quieto' : 'listo', texto: '' };
}
export async function abrirGuardada(id: string): Promise<boolean> { const p = await leerPelea(id); if (!p) return false; await abrir(p); void mudar(); return true; }
let mudando = false;
/** Lleva a la cuenta los archivos de la pelea abierta que solo estaban en este navegador, para verlos también en otro aparato. */
async function mudar(): Promise<void> {
  const p = proyecto.value, l = blobsDe(p).filter((x) => !x.startsWith('n:') && !esDeMuestra(x)); if (mudando || p.ejemplo || !l.length) return; mudando = true;
  try { const m = await subirLocales(l); if (!m.size) return; await editarEn(p.id, (q) => { for (const r of recursosDe(q)) { if (r.blob) r.blob = m.get(r.blob) ?? r.blob; if (r.portada) r.portada = m.get(r.portada) ?? r.portada; } }); await guardarYa(); for (const x of m.keys()) await borrarArchivo(x).catch(() => undefined); } catch { /* se intentará la próxima vez que se abra */ } finally { mudando = false; }
}
/** La cuenta contestó tarde: se relee la lista y lo abierto pasa a guardarse en ella. */
alLlegarCuenta(() => { void cargarLista(); if (!proyecto.value.ejemplo && proyecto.value.a) { guardarPronto(); void mudar(); } });
export async function cargarLista(): Promise<void> { try { peleas.value = await listarPeleas(); guardado.value = { ...guardado.value, donde: donde() }; } catch (e) { peleas.value = peleas.value ?? []; avisar(`No pude leer tus peleas guardadas. ${fallo(e, 'guardado').texto}`, 'mal'); } }
