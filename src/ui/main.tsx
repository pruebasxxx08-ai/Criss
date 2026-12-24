import { render } from 'preact';
import './estilos.css';
import './estaciones.css';
import { App } from './app';
import { cargarLista, estacion, guardarYa, hayCambios, proyecto } from '../nucleo/estado';
import { claude } from '../nucleo/plataforma';
import { conectarClaude } from '../ia/claude';
import { cargarGustos, conectarKling, gustos } from '../motores/cola';
import { letras } from '../montaje/medios';
import { type Borrador, borrador, entrar, ultima, verEjemplo, verPelea, vista } from './ruta';

interface Foto { id?: string; ejemplo?: boolean; estacion?: number; vista?: string; borrador?: Borrador }
async function abrirDonde(d: Foto): Promise<void> {
  const id = d.id ?? (location.hash === '#pelea' ? ultima() : ''), dentro = d.vista === 'fabrica' || (!d.vista && location.hash === '#pelea'); if (!dentro) return;
  if (d.ejemplo) await verEjemplo(); else if (!id || !(await verPelea(id))) { if (location.hash === '#pelea') location.hash = 'inicio'; return; }
  if (typeof d.estacion === 'number') estacion.value = d.estacion;
}
function empezar(x: unknown): void {
  const d = (x && typeof x === 'object' ? x : {}) as Foto; if (d.borrador?.ajustes) borrador.value = d.borrador; render(<App />, document.getElementById('app')!); void letras();
  void abrirDonde(d); void cargarLista(); void conectarClaude(); void cargarGustos().then(() => conectarKling(gustos.value.entrar));
}
claude()?.hot?.snapshot(() => ({ id: proyecto.value.id, ejemplo: !!proyecto.value.ejemplo, estacion: estacion.value, vista: vista.value, borrador: borrador.value }));
addEventListener('pagehide', () => { if (hayCambios()) void guardarYa(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && hayCambios()) void guardarYa(); });
const hot = claude()?.hot; if (hot?.ready) hot.ready(empezar); else empezar(hot?.data); void entrar;
