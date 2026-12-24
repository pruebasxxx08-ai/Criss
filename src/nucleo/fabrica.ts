// La parte de la fábrica que trabaja sola: poder, luchadores y guion. No gasta créditos.
// Usa Claude; si no está, la propia app escribe la pelea con sus reglas.
import { signal } from '@preact/signals';
import type { Plano, Proyecto } from './tipos';
import { conectarClaude } from '../ia/claude';
import { crearReparto, escribirActo } from '../ia/guionista';
import { juzgar } from '../ia/juez';
import { actoLocal, decidir, poderLocal, repartoLocal } from '../ia/plantillas';
import { avisar, editar, guardarYa, proyecto } from './estado';
import { fallo } from './plataforma';
import { cancelado, esCancelado } from './util';

export type Fase = 'poder' | 'reparto' | 'actos';
export interface Obra { fase: Fase; acto: number; actos: number; desde: number; con: 'claude' | 'app'; letras: number }
/** Lo que se está escribiendo ahora mismo; null si la fábrica está quieta. */
export const obra = signal<Obra | null>(null);
/** Planos del acto que Claude está escribiendo, según van saliendo. */
export const enVivo = signal<Plano[]>([]);
export const tropiezo = signal<{ fase: Fase; texto: string; detenido: boolean } | null>(null);
let control: AbortController | null = null, enCurso: Promise<boolean> | null = null;
export const pararObra = (): void => control?.abort();
/** Un solo trabajo a la vez. Si el anterior ya está detenido, espera a que suelte y entra; si sigue vivo, no entra. */
async function turno(fn: (senal: AbortSignal) => Promise<boolean>): Promise<boolean> {
  while (enCurso) { if (!control?.signal.aborted) return false; await enCurso; }
  const c = (control = new AbortController()); tropiezo.value = null; enVivo.value = [];
  enCurso = fn(c.signal).finally(() => { enVivo.value = []; obra.value = null; if (control === c) control = null; enCurso = null; }); return enCurso;
}
/** Busca a Claude sin quedarse esperando si se detiene el trabajo. */
const llamar = (senal: AbortSignal): Promise<Awaited<ReturnType<typeof conectarClaude>>> => new Promise((si, no) => { const f = () => no(cancelado()); if (senal.aborted) { f(); return; } senal.addEventListener('abort', f, { once: true }); void conectarClaude().then(si, no).finally(() => senal.removeEventListener('abort', f)); });

export interface Orden { desde: Fase; hasta?: Fase; con?: 'claude' | 'app'; buscar?: boolean; semilla?: number }
const ORDEN: Fase[] = ['poder', 'reparto', 'actos'];
/** Produce de una fase a otra. Un solo paso de deshacer para todo. Devuelve si llegó al final. */
export const producir = (o: Orden): Promise<boolean> => turno(async (senal) => {
  let id = '', primera = true, fase: Fase = o.desde, claude: Awaited<ReturnType<typeof conectarClaude>> = null, con: Obra['con'] = o.con === 'app' ? 'app' : 'claude'; const sem = o.semilla ?? Date.now();
  const mirar = () => { if (senal.aborted || (id && proyecto.value.id !== id)) throw cancelado(); };
  const poner = (fn: (p: Proyecto) => void) => { mirar(); editar(fn, primera ? '' : false); primera = false; id = proyecto.value.id; };
  const di = (x: Partial<Obra>) => { obra.value = { ...(obra.value ?? { fase, acto: 0, actos: 0, letras: 0 }), con, desde: Date.now(), ...x } as Obra; }, letras = (t: string) => { if (obra.value) obra.value = { ...obra.value, letras: t.length }; };
  const pasos = ORDEN.slice(ORDEN.indexOf(o.desde), ORDEN.indexOf(o.hasta ?? 'actos') + 1); id = proyecto.value.ejemplo ? '' : proyecto.value.id;
  try {
    di({ fase, letras: 0 }); if (con === 'claude') { claude = await llamar(senal); if (!claude) con = 'app'; } mirar();
    for (fase of pasos) {
      if (fase === 'poder') {
        di({ fase, letras: 0 }); const p = proyecto.value, r = claude ? await juzgar({ a: p.a, b: p.b, propioA: p.propioA, propioB: p.propioB, ajustes: p.ajustes }, { senal, alEscribir: letras, ...(o.buscar ? { buscar: true } : {}) }) : poderLocal(p);
        poner((q) => { q.poder = r; });
      } else if (fase === 'reparto') {
        di({ fase, letras: 0 }); if (!proyecto.value.poder) poner((q) => { q.poder = poderLocal(q); }); const p = proyecto.value, r = claude ? await crearReparto(p, { senal, alEscribir: letras }) : repartoLocal(p, sem);
        poner((q) => { q.titulo = r.titulo; q.sinopsis = r.sinopsis; q.luchadores = r.luchadores; q.escenario = r.escenario; q.actos = r.actos; q.planos = []; });
      } else {
        const n = proyecto.value.actos.length; if (o.desde === 'actos') poner((q) => { q.planos = []; });
        for (let i = 0; i < n; i++) {
          di({ fase, acto: i, actos: n, letras: 0 }); const p = proyecto.value;
          const r = claude ? await escribirActo(p, i, p.planos, { senal, alEscribir: letras }, (ps) => { enVivo.value = ps; }) : actoLocal(p, i, sem % 9973); enVivo.value = []; poner((q) => { q.planos.push(...r); });
        }
      }
    }
    await guardarYa(); return true;
  } catch (e) { const f = fallo(e, 'claude'); if (!id || proyecto.value.id === id) tropiezo.value = { fase, texto: f.texto, detenido: esCancelado(e) }; return false; }
});
/** Vuelve a escribir un solo acto y deja los demás como están. */
export const reescribirActo = (i: number, con?: 'app'): Promise<boolean> => turno(async (senal) => {
  const p = proyecto.value, id = p.id; obra.value = { fase: 'actos', acto: i, actos: p.actos.length, desde: Date.now(), con: con ?? 'claude', letras: 0 };
  try {
    const claude = con === 'app' ? null : await llamar(senal); obra.value = { ...obra.value, con: claude ? 'claude' : 'app' };
    const antes = p.planos.filter((x) => x.acto < i), r = claude ? await escribirActo(p, i, antes, { senal, alEscribir: (t) => { if (obra.value) obra.value = { ...obra.value, letras: t.length }; } }, (ps) => { enVivo.value = ps; }) : actoLocal(p, i, Date.now() % 9973);
    if (senal.aborted || proyecto.value.id !== id) return false; editar((q) => { q.planos = [...q.planos.filter((x) => x.acto < i), ...r, ...q.planos.filter((x) => x.acto > i)]; }); return true;
  } catch (e) { if (!esCancelado(e)) avisar(`No pude reescribir el acto. ${fallo(e, 'claude').texto}`, 'mal'); return false; }
});
/** Cambia una barra de poder y vuelve a decidir quién gana. */
export const moverPoder = (fn: (p: NonNullable<Proyecto['poder']>) => void, junta: string): void => editar((p) => { if (!p.poder) return; fn(p.poder); p.poder = decidir(p.poder, p.ajustes.resultado); }, junta);
