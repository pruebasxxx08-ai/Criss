// Armazón de la app: cabecera, línea de producción y la estación abierta.
import { useEffect, useMemo } from 'preact/hooks';
import { type Proyecto, conClip, conDibujo } from '../nucleo/tipos';
import { deshacer, estacion, guardado, proyecto, puede, rehacer } from '../nucleo/estado';
import { obra } from '../nucleo/fabrica';
import { peleaEjemplo } from '../nucleo/ejemplo';
import { kling } from '../motores/cola';
import { Inicio } from './inicio';
import { coloresDe } from './lienzos';
import { Avisos, Boton, Icono } from './piezas';
import { irA, panel, salir, vista } from './ruta';
import { ESTACIONES } from './textos';
import { PanelKling } from './kling';
import { PanelTaller } from './gratis';
import { EstacionDuelo, EstacionPoder } from './poder';
import { EstacionGuion } from './guion';
import { EstacionPersonajes } from './personajes';
import { EstacionDibujos } from './dibujos';
import { EstacionMontaje } from './montaje';

function EstadoKling() {
  const k = kling.value, t = k.fase === 'lista' ? (k.cuenta?.creditos == null ? 'Kling conectado' : `${Math.floor(k.cuenta.creditos).toLocaleString('es')} créditos`) : k.fase === 'mirando' ? 'Kling' : k.fase === 'detectada' ? 'Entrar en Kling' : k.fase === 'caducada' ? 'Kling caducó' : 'Conectar Kling';
  if (k.fase === 'mirando' || k.fase === 'sin' || k.fase === 'error') return null;
  return <button type="button" class={`kling ${k.fase}`} aria-label={k.fase === 'lista' ? `Kling conectado. ${t}` : t} onClick={() => { panel.value = 'kling'; }}><i aria-hidden="true" /><span class="largo">{t}</span><span class="corto" aria-hidden="true">{k.cuenta?.creditos != null ? Math.floor(k.cuenta.creditos).toLocaleString('es') : 'Kling'}</span></button>;
}
function Guardado() { const g = guardado.value, p = proyecto.value; if (p.ejemplo) return <span class="guardado">Ejemplo: si lo cambias, se guarda como tuyo</span>; const t = g.fase === 'error' ? `Sin guardar. ${g.texto}` : g.fase === 'guardando' || g.fase === 'pendiente' ? 'Guardando' : g.fase === 'listo' ? (g.donde === 'cuenta' ? 'Guardado' : g.donde === 'navegador' ? 'Guardado en este navegador' : 'Solo en esta pestaña') : ''; return <span class={`guardado ${g.fase}`} role={g.fase === 'error' ? 'alert' : undefined} title={t}>{t}</span>; }

function Cabecera() {
  const f = vista.value === 'fabrica', p = proyecto.value;
  return <claude-header class="cabecera">
    {f ? <Boton solo="Volver a mis peleas" tono="suave" icono="casa" onClick={salir} /> : null}
    {f ? <div class="titulo"><b>{p.titulo || [p.a, p.b].filter(Boolean).join(' contra ') || 'Pelea nueva'}</b><Guardado /></div> : <h1 class="marca">Generador de peleas anime</h1>}
    {f ? <div class="historia"><Boton solo="Deshacer" tono="suave" icono="deshacer" disabled={!puede.value.deshacer || !!obra.value} onClick={deshacer} /><Boton solo="Rehacer" tono="suave" icono="rehacer" disabled={!puede.value.rehacer || !!obra.value} onClick={rehacer} /></div> : null}
    <EstadoKling />
  </claude-header>;
}
/** Estado de cada estación: lo que lleva hecho y si ya se puede entrar. */
export function avance(p: Proyecto): { hecho: number; de: number; abre: boolean; nota: string }[] {
  const n = p.planos.length, pi = p.planos.filter(conDibujo), pv = p.planos.filter((x) => x.video || conClip(x)), im = pi.filter((x) => x.imagen).length, vi = pv.filter((x) => x.video).length, fi = (p.luchadores ?? []).filter((l) => l.ficha).length, u = (si: boolean) => (si ? 1 : 0);
  return [
    { hecho: u(!!(p.a && p.b)), de: 1, abre: true, nota: p.a && p.b ? 'Listo' : 'Falta elegir' }, { hecho: u(!!p.poder), de: 1, abre: true, nota: p.poder ? `Gana ${p.poder.ganador === 'A' ? p.a || 'A' : p.b || 'B'}` : 'Sin medir' }, { hecho: u(n > 0), de: 1, abre: !!p.poder, nota: n ? `${n} planos` : 'Sin escribir' },
    { hecho: fi, de: 2, abre: !!p.luchadores, nota: p.luchadores ? `${fi} de 2 fichas` : 'Falta el guion' }, { hecho: im, de: pi.length || 1, abre: n > 0, nota: n ? `${im} de ${pi.length}` : 'Falta el guion' }, { hecho: vi, de: pv.length || 1, abre: n > 0, nota: n ? `${vi} de ${pv.length}` : 'Falta el guion' }, { hecho: 0, de: 1, abre: n > 0, nota: n ? 'Ya se puede ver' : 'Falta el guion' },
  ];
}
function Linea() {
  const p = proyecto.value, e = estacion.value, l = avance(p), o = obra.value, va = o ? (o.fase === 'poder' ? 1 : 2) : -1;
  return <nav class="linea" aria-label="Línea de producción"><ol>{ESTACIONES.map((s, i) => { const x = l[i]!; return <li key={s.id}><button type="button" class={`${x.hecho >= x.de ? 'hecha' : x.hecho ? 'media' : ''}${i === e ? ' esta' : ''}${i === va ? ' va' : ''}`} style={{ '--k': String(x.hecho / x.de) }} aria-current={i === e ? 'step' : undefined} disabled={!x.abre && i !== e} onClick={() => irA(i)}><span class="n">{x.hecho >= x.de ? <Icono n="bien" t={16} /> : i + 1}</span><span class="t"><b>{s.nombre}</b><small>{i === va ? 'Trabajando' : x.nota}</small></span></button></li>; })}</ol>
    <div class="paso"><Boton solo="Estación anterior" tono="suave" icono="antes" disabled={e === 0} onClick={() => irA(e - 1)} /><p><b>{ESTACIONES[e]!.nombre}</b><small>{`Estación ${e + 1} de 7`}</small></p><Boton solo="Estación siguiente" tono="suave" icono="despues" disabled={e === 6 || !l[e + 1]?.abre} onClick={() => irA(e + 1)} /></div></nav>;
}
function Estacion() { switch (estacion.value) { case 0: return <EstacionDuelo />; case 1: return <EstacionPoder />; case 2: return <EstacionGuion />; case 3: return <EstacionPersonajes />; case 4: return <EstacionDibujos que="imagen" />; case 5: return <EstacionDibujos que="video" />; default: return <EstacionMontaje />; } }

const escribiendo = (e: Event): boolean => { const t = e.target as HTMLElement | null; return !!t?.closest?.('textarea,select,[contenteditable],input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=color])'); };
export function App() {
  const p = proyecto.value, f = vista.value === 'fabrica', ej = useMemo(() => peleaEjemplo().luchadores!, []), [a, b] = (f && p.luchadores) || ej, c = coloresDe(a.aspecto.aura, b.aspecto.aura);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (vista.value !== 'fabrica' || obra.value || escribiendo(e) || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return; e.preventDefault(); if (e.shiftKey) rehacer(); else deshacer(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return <div class={`app ${vista.value}${f && p.ajustes.formato === '9:16' ? ' vertical' : ''}`} style={{ '--a': c.a, '--b': c.b, '--at': c.at, '--bt': c.bt, '--al': c.al, '--bl': c.bl, '--an': c.an, '--bn': c.bn }}>
    <Cabecera />{f ? <><Linea /><main class="fabrica" key={estacion.value}><Estacion /></main></> : <Inicio />}
    {panel.value === 'taller' ? <PanelTaller /> : panel.value === 'kling' ? <PanelKling /> : null}<Avisos />
  </div>;
}
