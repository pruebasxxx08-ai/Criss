// El taller gratis visto por la persona: tres pasos con el dedo y la banda que lo recuerda en cada estación.
import { useMemo, useRef, useState } from 'preact/hooks';
import { type Proyecto, conClip } from '../nucleo/tipos';
import { avisar, proyecto } from '../nucleo/estado';
import { fallo } from '../nucleo/plataforma';
import { nombreArchivo, plural, rato } from '../nucleo/util';
import { descargar } from '../montaje/exportar';
import { COLAB, KAGGLE, type OpTaller, apuntarEncargo, armarPedido, elegirTaller, encargo, opTaller, pedidoEnArchivo, pendientes, traerDelTaller, trayendo, trozoDePrueba } from '../motores/gratis';
import { Boton, Dialogo, Icono, Opciones, Progreso, alPortapapeles, elegirArchivos } from './piezas';
import { desdePlano, irA, panel } from './ruta';

const junta = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
/** «2 fichas, 24 dibujos y 21 clips». */
const cuantos = (f: number, d: number, c: number): string => junta([f ? plural(f, 'ficha', 'fichas') : '', d ? plural(d, 'dibujo', 'dibujos') : '', c ? plural(c, 'clip', 'clips') : ''].filter(Boolean));

export async function elegirResultado(): Promise<void> {
  elegirArchivos('.zip,application/zip,application/x-zip-compressed,application/octet-stream', false, (l) => void recibir(l[0]!));
}
export async function recibir(f: File): Promise<void> {
  try {
    const r = await traerDelTaller(f), hay = r.fichas + r.dibujos + r.clips, quedan = r.faltan ? 0 : pendientes(proyecto.value).length; if (hay) { panel.value = null; if (!r.faltan) { apuntarEncargo(null); elegirTaller({ que: 'todo' }); } }
    const nota = [r.faltan ? `${plural(r.faltan, 'pieza se quedó', 'piezas se quedaron')} sin hacer: pulsa otra vez ▶ en el taller y sigue por donde iba.` : '', r.mal ? `${plural(r.mal, 'pieza venía dañada', 'piezas venían dañadas')}.` : '', hay && quedan ? `${quedan === 1 ? 'Queda' : 'Quedan'} ${plural(quedan, 'plano', 'planos')} por hacer: si te gusta, pide el resto.` : ''].filter(Boolean).join(' ');
    if (hay) avisar(`Colocado en la pelea: ${cuantos(r.fichas, r.dibujos, r.clips)}. ${nota}`.trim(), 'bien', { texto: 'Ver la pelea', hacer: () => { desdePlano.value = quedan || r.faltan ? r.desde : ''; irA(6); } });
    else avisar(r.repetidas ? `Todo lo de ese archivo ya estaba en la pelea. ${nota}`.trim() : `Ese archivo no trae nada para esta pelea. ${nota}`.trim(), r.repetidas ? 'nota' : 'mal');
  } catch (e) { avisar(fallo(e, 'archivo').texto, 'mal'); }
}
/** Marca una pieza hecha para que salga otra versión en el próximo pedido. */
export const OtraVez = ({ que, va, al }: { que: 'imagen' | 'video'; va: boolean; al: (si: boolean) => void }) => <Boton icono={va ? 'cerrar' : 'repetir'} aria-pressed={va} onClick={() => al(!va)}>{va ? 'Ya no lo repitas' : que === 'video' ? 'Pedir otro clip' : 'Pedir otro dibujo'}</Boton>;

const hecho = (p: Proyecto): boolean => p.planos.length > 0 && !pendientes(p).length && (p.luchadores ?? []).every((l) => l.ficha && !l.rehacer);
export function BandaTaller({ que }: { que: 'imagen' | 'video' }) {
  const p = proyecto.value, t = trayendo.value, e = encargo.value, espera = e?.id === p.id && !hecho(p), l = pendientes(p), d = l.filter((x) => x.dibujo).length, c = l.filter((x) => x.clip).length, f = (p.luchadores ?? []).filter((x) => !x.ficha || x.rehacer).length;
  if (!p.planos.length) return null; if (t && t.id === p.id) return <div class="puente taller"><div><h2>Colocando lo del taller</h2><p>{`Pieza ${Math.min(t.van + 1, t.de)} de ${t.de}. No cierres esta página.`}</p><Progreso k={t.de ? t.van / t.de : 1} titulo="Piezas colocadas" /></div></div>;
  if (hecho(p)) return <div class="puente taller hecho"><div><h2>La pelea está dibujada y animada</h2><p>Si algo no te gusta, ábrelo y pide otro. Sale en el próximo pedido.</p></div><div class="acciones"><Boton tono="principal" icono="play" onClick={() => irA(6)}>Ver la pelea</Boton><Boton icono="subir" onClick={() => void elegirResultado()}>Traer lo del taller</Boton></div></div>;
  return <div class="puente taller"><div><h2>{espera ? '¿Ya terminó el taller?' : 'Taller gratis'}</h2><p>{espera ? 'Trae el ZIP que se descargó. Vale también si se cortó: coloca lo que haya y sigues después.' : `Una tarjeta gráfica de Google, sin pagar, hace ${cuantos(f, d, c)} en anime. Tú pegas un pedido y esperas.`}{que === 'video' && p.planos.some((x) => !conClip(x)) && !espera ? ' Los cortes de menos de medio segundo no necesitan clip.' : ''}</p></div>
    <div class="acciones"><Boton tono={espera ? 'normal' : 'principal'} icono="rayo" onClick={() => { panel.value = 'taller'; }}>{espera ? 'Ver el pedido' : 'Hacerla en anime'}</Boton><Boton tono={espera ? 'principal' : 'normal'} icono="subir" onClick={() => void elegirResultado()}>Traer lo del taller</Boton></div></div>;
}

export function PanelTaller() {
  const p = proyecto.value, op = opTaller.value, [copia, pon] = useState<'' | 'si' | 'no' | 'va'>(''), caja = useRef<HTMLTextAreaElement>(null), cierra = () => { panel.value = null; };
  const q = useMemo(() => { try { return { pedido: armarPedido(p, op), error: '' }; } catch (e) { return { pedido: null, error: fallo(e, 'archivo').texto }; } }, [p, op]), k = q.pedido, archivo = !!k?.adjuntos.length, nada = !!k && !k.fichas && !k.dibujos && !k.clips;
  const elige = (x: Partial<OpTaller>) => { elegirTaller(x); pon(''); }, tarda = useMemo(() => (x: Partial<OpTaller>): string => { try { return `, ${rato(armarPedido(p, { ...op, ...x }).minutos)}`; } catch { return ''; } }, [p, op]);
  const cabePrueba = useMemo(() => { const l = pendientes(p); return op.que === 'prueba' || trozoDePrueba(l).length < l.length / 2; }, [p, op.que]), estreno = !p.planos.some((x) => [...x.imagenes, ...x.videos].some((r) => r.origen === 'taller'));
  const copiar = async () => { if (!k) return; if (archivo) { pon('va'); try { const r = await descargar(await pedidoEnArchivo(k), `pedido-${nombreArchivo(p.titulo || 'pelea')}.zip`); pon(r.bien ? 'si' : ''); if (r.bien) apuntarEncargo(p.id); else avisar(r.texto, 'mal'); } catch (e) { pon(''); avisar(fallo(e, 'archivo').texto, 'mal'); } return; } const ok = await alPortapapeles(k.texto); pon(ok ? 'si' : 'no'); if (ok) apuntarEncargo(p.id); };
  return <Dialogo titulo="Taller gratis" alCerrar={cierra} clase="medio">
    {!k ? <p class="falta" role="alert">{q.error}</p> : nada ? <><p>No queda nada por hacer en esta pelea. Para cambiar algo, abre un dibujo o un video y pide otro.</p><div class="acciones"><Boton tono="principal" icono="play" onClick={() => { cierra(); irA(6); }}>Ver la pelea</Boton></div></> : <>
      <p>{`Este pedido hace ${cuantos(k.fichas, k.dibujos, k.clips)}. Calcula ${rato(k.minutos)}. No cuesta dinero: solo necesitas una cuenta de Google.`}</p>
      <Opciones titulo="Qué hacer" valor={op.que} op={([['todo', 'La pelea entera'], ['prueba', 'Prueba de 3 clips'], ['dibujos', 'Solo dibujos']] as const).filter(([v]) => v !== 'prueba' || cabePrueba).map(([v, t]) => ({ v, t: t + tarda({ que: v }) }))} al={(v) => elige({ que: v })} />
      {estreno && cabePrueba && op.que !== 'prueba' ? <p class="nota">La primera vez, haz la prueba: en poco rato ves una escena corta de tu pelea y luego pides el resto.</p> : null}
      <ol class="pasos grandes">
        <li>{archivo ? <><b>Guarda el pedido.</b> Lleva dentro {plural(k.adjuntos.length, 'dibujo tuyo', 'dibujos tuyos')}, así que va en un archivo.</> : <b>Copia el pedido.</b>}<div class="acciones"><Boton tono={copia === 'si' ? 'normal' : 'principal'} icono={copia === 'si' ? 'bien' : archivo ? 'bajar' : 'copiar'} ocupado={copia === 'va'} onClick={() => void copiar()}>{copia === 'si' ? (archivo ? 'Guardado. Guardar otra vez' : 'Copiado. Copiar otra vez') : archivo ? 'Guardar el pedido' : 'Copiar el pedido'}</Boton></div>
          {copia === 'no' ? <div class="a-mano"><p>Este navegador no me deja copiar. Mantén pulsado el texto, elige Seleccionar todo y cópialo.</p><textarea ref={caja} readOnly rows={3} value={k.texto} aria-label="Texto del pedido" onFocus={(e) => e.currentTarget.select()} /></div> : null}</li>
        <li><b>Abre el taller</b> y entra con tu cuenta de Google. {archivo ? 'Deja la casilla PEDIDO vacía, pulsa ▶ y elige el archivo cuando te lo pida.' : 'Pega el pedido en la casilla PEDIDO y pulsa ▶.'} Si avisa de que el cuaderno no es de Google, elige Ejecutar de todos modos.<div class="acciones"><a class={`boton ${copia === 'si' ? 'principal' : 'normal'}`} href={COLAB}><Icono n="enlace" t={20} /><span>Abrir el taller</span></a></div></li>
        <li><b>Trae el resultado.</b> Al terminar se descarga un ZIP. Vuelve aquí, elígelo y cada pieza va a su plano.<div class="acciones"><Boton icono="subir" ocupado={!!trayendo.value} onClick={() => void elegirResultado()}>Traer lo del taller</Boton></div></li>
      </ol>
      <p class="nota"><Icono n="reloj" t={18} /><span>En el celular, al empezar sale un reproductor: pulsa también su ▶. Suena un tono que no se oye y ayuda a que el teléfono no duerma la pestaña. Déjala abierta y ponlo a cargar.</span></p>
      {op.que !== 'dibujos' ? <details class="opciones-taller"><summary>Cambiar el detalle del video</summary>
        <Opciones titulo="Detalle del video" valor={op.calidad} op={(['borrador', 'normal', 'alta'] as const).map((v) => ({ v, t: { borrador: 'Borrador', normal: 'Normal', alta: 'Alto' }[v] + tarda({ calidad: v }) }))} al={(v) => elige({ calidad: v })} /></details> : null}
      <details><summary>Si se corta o se acaba el tiempo gratis</summary><p>No se pierde nada: cada pieza queda guardada en tu Drive. Abre el taller otra vez, pega el mismo pedido, pulsa ▶ y sigue por donde iba. Google da gratis unas horas de tarjeta, y el tope cambia de un día a otro. Si se acaba, sigue al día siguiente.</p></details>
      <details><summary>Si quieres apagar el celular mientras trabaja</summary><p>Kaggle hace lo mismo y sigue con el celular apagado, pero antes te pide verificar tu número de teléfono. Abre el taller allí, en Settings elige la tarjeta GPU T4 x2 y enciende Internet, pega el pedido entre las comillas de PEDIDO y pulsa Save Version, Save & Run All. El ZIP aparece al final en la pestaña Output.</p><div class="acciones"><a class="boton normal" href={KAGGLE}><Icono n="enlace" t={20} /><span>Abrir en Kaggle</span></a></div></details>
    </>}
  </Dialogo>;
}
