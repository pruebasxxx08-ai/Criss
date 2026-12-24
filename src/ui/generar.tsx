// Botones y estados de lo que se pide a Kling: precio a la vista, trabajo en marcha y qué hacer si falla.
import { useState } from 'preact/hooks';
import type { Proyecto, Recurso, TareaGen } from '../nucleo/tipos';
import { avisar } from '../nucleo/estado';
import { fallo } from '../nucleo/plataforma';
import { segundos } from '../nucleo/util';
import { type Destino, conectarKling, kling, precio, quitarTarea } from '../motores/cola';
import { Boton, Icono, type NombreIcono } from './piezas';
import { Clip, Foto } from './lienzos';
import { panel } from './ruta';
import { useReloj } from './taller';

const PASO: Record<TareaGen['estado'], string> = { enviando: 'Enviando a Kling', cola: 'En la cola de Kling', haciendo: 'Kling está trabajando', trayendo: 'Trayéndolo a la app', error: 'No salió', dudoso: 'Sin confirmar' };
export const enMarcha = (t: TareaGen | undefined): boolean => !!t && t.estado !== 'error' && t.estado !== 'dudoso';
export function Tarea({ t, d }: { t: TareaGen; d: Destino }) {
  const va = enMarcha(t), s = useReloj(va ? t.desde : null);
  return <div class={`tarea ${t.estado}`} role={va ? undefined : 'alert'}>{va ? <span class="giro" aria-hidden="true" /> : <Icono n="alerta" t={18} />}<p>{va ? `${t.estado === 'trayendo' && t.mensaje ? t.mensaje : PASO[t.estado]}. ${segundos(s)}` : t.mensaje ?? PASO[t.estado]}{kling.value.fase !== 'lista' && va && t.id ? ' Conecta Kling para recogerlo.' : ''}</p>{va ? null : <button type="button" onClick={() => quitarTarea(d)}>{t.estado === 'dudoso' ? 'Ya lo miré' : 'Entendido'}</button>}</div>;
}
export const costo = (que: 'imagen' | 'video', seg = 0, veces = 1): string => { const n = precio(que, seg); return n === null ? '' : `${(n * veces).toLocaleString('es')} ${n * veces === 1 ? 'crédito' : 'créditos'}`; };
/** Botón que gasta créditos. Dice el último precio conocido y nunca se repite solo. */
export function Generar({ que, seg = 0, hacer, t, children, icono, chico, tono = 'normal' }: { que: 'imagen' | 'video'; seg?: number; hacer: () => Promise<unknown>; t?: TareaGen | undefined; children: string; icono?: NombreIcono; chico?: boolean; tono?: 'principal' | 'normal' }) {
  const [va, pon] = useState(false), k = kling.value, listo = k.fase === 'lista', c = costo(que, seg);
  const pulsa = async () => { if (!listo) { if (k.fase !== 'detectada') { panel.value = 'kling'; return; } pon(true); await conectarKling(true); pon(false); if (kling.value.fase !== 'lista') panel.value = 'kling'; return; } pon(true); try { await hacer(); } catch (e) { avisar(fallo(e, 'conector', 'Kling').texto, 'mal'); } finally { pon(false); } };
  return <Boton chico={chico ?? false} tono={tono} icono={icono ?? (que === 'video' ? 'pelicula' : 'imagen')} ocupado={va || t?.estado === 'enviando'} disabled={va || enMarcha(t)} onClick={() => void pulsa()}>{listo ? <>{children}{c ? <small class="precio">{c}</small> : null}</> : k.fase === 'detectada' ? 'Entrar en Kling' : 'Conectar Kling'}</Boton>;
}
/** Versiones que hay de una imagen o un video. Se elige una sin perder las otras. */
export function Versiones({ l, elegida, al, titulo, quitar }: { l: Recurso[]; elegida?: Recurso | undefined; al: (r: Recurso) => void; titulo: string; quitar?: (r: Recurso) => void }) {
  if (l.length < 2 && !(l.length && l[0]!.id !== elegida?.id)) return null;
  return <fieldset class="versiones"><legend>{titulo}</legend><div>{l.map((r, i) => <div key={r.id} class={r.id === elegida?.id ? 'si' : ''}><button type="button" aria-pressed={r.id === elegida?.id} aria-label={`Versión ${i + 1}${r.nombre ? `, ${r.nombre}` : ''}`} onClick={() => al(r)}>{r.tipo === 'video' ? <Clip r={r} alt="" /> : <Foto r={r} alt="" />}<span>{i + 1}</span></button>{quitar && r.id !== elegida?.id ? <Boton solo={`Borrar la versión ${i + 1}`} tono="suave" chico icono="borrar" onClick={() => quitar(r)} /> : null}</div>)}</div></fieldset>;
}
/** Dónde abrir en Kling un resultado que todavía no está dentro de la app. */
export const Fuera = ({ r }: { r: Recurso }) => (r.url && !r.blob ? <a class="fuera" href={r.url} target="_blank" rel="noreferrer"><Icono n="enlace" t={18} />Abrir en Kling</a> : null);
export const nombreCorto = (p: Proyecto, l: 'A' | 'B'): string => p.luchadores?.[l === 'A' ? 0 : 1].nombre ?? l;
