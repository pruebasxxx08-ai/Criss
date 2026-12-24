// Panel de Kling: cómo conectarlo, qué modelos usa y cuánto queda.
import { useState } from 'preact/hooks';
import { avisar, proyecto } from '../nucleo/estado';
import { fallo } from '../nucleo/plataforma';
import { type Modelo, calidades } from '../motores/kling';
import { ayudas, cambiarGusto, conectarKling, gustos, kling, modeloImagen, modeloVideo, precio, refrescarSaldo } from '../motores/cola';
import { Boton, Copiar, Dialogo, Icono, Interruptor, Lista } from './piezas';
import { panel } from './ruta';

export const NOMBRE = 'Kling AI', DIRECCION = 'https://kling.ai/mcp';
const Dato = ({ t, v }: { t: string; v: string }) => <div class="dato"><span><small>{t}</small><code>{v}</code></span><Copiar chico texto={v}>Copiar</Copiar></div>;
function Conectar({ mirar, va }: { mirar: () => void; va: boolean }) {
  const k = kling.value;
  return <>{k.texto ? <p class={k.fase === 'error' ? 'falta' : ''} role={k.fase === 'error' ? 'alert' : undefined}>{k.texto}</p> : <p>Kling se conecta una vez a tu cuenta de Claude. Desde entonces la app dibuja y anima con tus créditos, y solo cuando tú pulsas un botón.</p>}
    <ol class="pasos"><li>En Claude, abre <b>Personalizar</b> y entra en <b>Conectores</b>.</li><li>Pulsa <b>Añadir conector personalizado</b> y copia estos dos datos tal cual.<Dato t="Nombre" v={NOMBRE} /><Dato t="Dirección" v={DIRECCION} /></li><li>Inicia sesión con tu cuenta de Kling y acepta.</li><li>Vuelve aquí y pulsa Comprobar. Si no aparece, recarga la página.</li></ol>
    <div class="acciones"><Boton tono="principal" ocupado={va} onClick={mirar}>Comprobar</Boton></div>
    <p class="nota"><Icono n="copiar" t={18} /><span>Sin conectarlo también puedes trabajar: copia la orden de cada plano, pégala en la web de Kling y suelta el resultado en su plano.</span></p></>;
}
/** Elige modelo y calidad con lo que ofrece tu cuenta. */
function Modelos({ que, l, m }: { que: 'imagen' | 'video'; l: Modelo[]; m: Modelo | null }) {
  if (!m) return <p class="falta">Tu cuenta no ofrece un modelo para esto.</p>; const g = gustos.value, cs = calidades(m), cal = que === 'imagen' ? g.calImagen : g.calVideo, n = precio(que, 5);
  return <div class="modelo"><h3>{que === 'imagen' ? 'Dibujos' : 'Videos'}</h3><div class="dos"><Lista titulo="Modelo" valor={m.model} op={l.map((x) => [x.model, x.alias] as const)} al={(v) => cambiarGusto(que === 'imagen' ? { imagen: v, calImagen: '' } : { video: v, calVideo: '' })} />{cs.length ? <Lista titulo="Calidad" valor={cs.includes(cal) ? cal : ''} op={[['', 'La que usa Kling'], ...cs.map((x) => [x, x] as const)]} al={(v) => cambiarGusto(que === 'imagen' ? { calImagen: v } : { calVideo: v })} /> : null}</div>
    <p class="gris">{n === null ? 'Todavía no sé el precio. Lo apunto la primera vez que lo uses.' : que === 'imagen' ? `La última vez costó ${n} créditos cada uno.` : `La última vez salió a unos ${n} créditos por 5 segundos.`}</p></div>;
}
function Cuenta({ mirar, va }: { mirar: () => void; va: boolean }) {
  const c = kling.value.cuenta!, g = gustos.value, a = ayudas.value, p = proyecto.value, gastado = p.gasto.reduce((s, x) => s + x.creditos, 0), [ve, pon] = useState(false);
  const saldo = async () => { pon(true); try { await refrescarSaldo(); } catch (e) { avisar(fallo(e, 'conector', 'Kling').texto, 'mal'); } finally { pon(false); } };
  return <><div class="saldo"><div><b>{c.creditos == null ? 'Sin dato' : Math.floor(c.creditos).toLocaleString('es')}</b><span>{c.creditos == null ? 'Kling no dijo cuántos créditos quedan' : 'créditos en tu cuenta'}</span></div>{c.membresia ? <p>{`Plan ${c.membresia}`}</p> : null}{gastado ? <p>{`Esta pelea lleva ${gastado.toLocaleString('es')} créditos`}</p> : null}<Boton chico icono="repetir" ocupado={ve} onClick={() => void saldo()}>Actualizar</Boton></div>
    <Modelos que="imagen" l={c.modelos.image_to_image ?? c.modelos.text_to_image ?? []} m={modeloImagen(c, true)} /><Modelos que="video" l={c.modelos.image_to_video ?? c.modelos.text_to_video ?? []} m={modeloVideo(c)} />
    <Interruptor titulo="Pedir los videos con su propio sonido" que="Se mezcla con los golpes y la música de la app. Puede costar más" valor={g.sonido} al={(v) => cambiarGusto({ sonido: v })} />
    <h3>Ayudas</h3><p class="gris">Son otros dos conectores de tu cuenta de Claude. No gastan créditos de Kling.</p>
    <Interruptor titulo="Enviar el boceto como guía de pose" que={a.alojar ? 'Usa Picsart para que Kling pueda leerlo' : 'Necesita el conector Picsart Media Studio'} valor={g.guia && a.alojar} al={(v) => cambiarGusto({ guia: v })} />
    <Interruptor titulo="Traer los videos a la app al terminar" que={a.puente ? 'Cardboard los trae a 12 dibujos por segundo y sin sonido. Para la calidad completa, descárgalos de Kling y suéltalos en su plano' : 'Necesita el conector Cardboard'} valor={g.traer && a.puente} al={(v) => cambiarGusto({ traer: v })} />
    <div class="acciones"><Boton chico icono="repetir" ocupado={va} onClick={mirar}>Volver a leer la cuenta</Boton></div></>;
}
export function PanelKling() {
  const k = kling.value, [va, pon] = useState(false), mirar = () => { pon(true); void conectarKling(true).finally(() => pon(false)); };
  return <Dialogo titulo={k.fase === 'lista' ? 'Tu cuenta de Kling' : 'Conectar Kling'} alCerrar={() => { panel.value = null; }} clase="medio">{k.fase === 'lista' && k.cuenta ? <Cuenta mirar={mirar} va={va} /> : k.fase === 'detectada' ? <><p>Kling ya está entre tus conectores. Entra para ver tus modelos y tus créditos. Entrar no gasta nada.</p><div class="acciones"><Boton tono="principal" ocupado={va} onClick={mirar}>Entrar en Kling</Boton></div></> : <Conectar mirar={mirar} va={va} />}</Dialogo>;
}
