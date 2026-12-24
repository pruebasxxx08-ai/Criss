// Estaciones 1 y 2: el duelo y la escala de poder.
import { useState } from 'preact/hooks';
import { type Eje, type FichaPoder, type Lado, type Proyecto, EJES } from '../nucleo/tipos';
import { editar, proyecto } from '../nucleo/estado';
import { nivelDe } from '../nucleo/validar';
import { moverPoder, obra } from '../nucleo/fabrica';
import { hayClaude, poderes } from '../ia/claude';
import { OpcionesDuelo, Ring, falta } from './duelo';
import { Boton, Confirmar, Interruptor, Opciones } from './piezas';
import { type Borrador, fabricar } from './ruta';
import { Cab, Obra, Siguiente } from './taller';
import { EJE } from './textos';

export function EstacionDuelo() {
  const p = proyecto.value, [aviso, avisa] = useState(''), [seguro, pregunta] = useState(false), d: Borrador = { a: p.a, b: p.b, propioA: p.propioA, propioB: p.propioB, ajustes: p.ajustes };
  const al = (x: Partial<Borrador>, junta: string) => { editar((q) => { Object.assign(q, x); }, junta && `duelo-${junta}`); if (aviso) avisa(''); }, ir = () => { const f = falta(p); if (f) { avisa(f); return; } if (p.planos.length) pregunta(true); else void fabricar(); };
  return <><Cab acciones={<Boton tono="principal" icono="rayo" disabled={!!obra.value} onClick={ir}>{p.planos.length ? 'Armar otra vez' : 'Armar la pelea'}</Boton>}>Cambia lo que quieras. Los nombres deciden el poder y la forma de pelear de cada uno.</Cab>
    {aviso ? <p class="falta" role="alert">{aviso}</p> : null}<Obra /><div class="ancho"><Ring d={d} al={al} alEnter={ir} ejemplo={p.ejemplo} luchadores={p.luchadores} titulo={`${p.a || 'Primer luchador'} contra ${p.b || 'segundo luchador'}`} /></div><OpcionesDuelo d={d} al={al} />
    {p.poder ? <Siguiente /> : null}
    {seguro ? <Confirmar titulo="Armar la pelea otra vez" texto="Se escriben de nuevo el poder, los luchadores y el guion. Las imágenes y los videos de esta versión dejan de verse. Puedes volver atrás con Deshacer." si="Armar otra vez" alNo={() => pregunta(false)} alSi={() => { pregunta(false); void fabricar(); }} /> : null}</>;
}

const nombreDe = (p: Proyecto, l: Lado): string => (l === 'A' ? p.a : p.b) || (l === 'A' ? 'El primero' : 'El segundo');
/** Fila de un eje: la barra de A crece hacia la izquierda y la de B hacia la derecha. */
function Fila({ titulo, a, b, na, nb, al, ver }: { titulo: string; a: number; b: number; na: string; nb: string; al: (l: Lado, v: number) => void; ver?: (v: number) => string }) {
  const t = (v: number) => (ver ? ver(v) : String(v));
  return <div class="eje"><output class="va">{t(a)}</output><input class="ra" type="range" min={0} max={100} value={a} aria-label={`${titulo} de ${na}`} aria-valuetext={t(a)} style={{ '--k': `${a}%` }} onInput={(e) => al('A', Number(e.currentTarget.value))} /><b>{titulo}</b><input class="rb" type="range" min={0} max={100} value={b} aria-label={`${titulo} de ${nb}`} aria-valuetext={t(b)} style={{ '--k': `${b}%` }} onInput={(e) => al('B', Number(e.currentTarget.value))} /><output class="vb">{t(b)}</output></div>;
}
const Dossier = ({ f, nombre, l }: { f: FichaPoder; nombre: string; l: Lado }) => <article class={`dossier lado-${l.toLowerCase()}`}><h2>{nombre}</h2><p class="tipo">{f.arquetipo}</p>{f.hazanas.length ? <><h3>Lo que ha demostrado</h3><ul>{f.hazanas.map((h, i) => <li key={i}>{h}</li>)}</ul></> : null}{f.debilidad ? <><h3>Punto débil</h3><p>{f.debilidad}</p></> : null}</article>;
export function EstacionPoder() {
  const p = proyecto.value, w = p.poder, [web, busca] = useState(false), [seguro, pregunta] = useState(false), na = nombreDe(p, 'A'), nb = nombreDe(p, 'B'), va = !!obra.value;
  const juzga = () => void fabricar({ desde: 'poder', hasta: 'poder', buscar: web && poderes.value.web }), reescribe = () => (p.planos.length ? pregunta(true) : void fabricar({ desde: 'reparto' }));
  if (!w) return <><Cab titulo="Escala de poder">{va ? `${na} contra ${nb}. La app compara fuerza, velocidad, aguante, técnica, energía y estrategia.` : 'Aún no se ha medido a los luchadores.'}</Cab><Obra />{va ? null : <div class="fin"><Boton tono="principal" icono="rayo" disabled={!!falta(p)} onClick={() => void fabricar()}>Medir y escribir la pelea</Boton>{falta(p) ? <p>{falta(p)}</p> : null}</div>}</>;
  const g = w.ganador, gana = nombreDe(p, g);
  return <><Cab titulo={`Gana ${gana}`} acciones={hayClaude() ? <Boton icono="repetir" disabled={va} onClick={juzga}>Volver a medir</Boton> : null}>{`Probabilidad: ${w.prob} de cada 100 peleas. Mueve las barras si no estás de acuerdo y el resultado cambia solo.`}</Cab><Obra />
    <section class="balanza" aria-label="Comparación de poder">
      <div class="nombres"><h2>{na}</h2><h2>{nb}</h2></div><div class="reparto" role="img" aria-label={`${na} ${g === 'A' ? w.prob : 100 - w.prob} por ciento, ${nb} ${g === 'B' ? w.prob : 100 - w.prob} por ciento`} style={{ '--k': `${g === 'A' ? w.prob : 100 - w.prob}%` }}><span>{`${g === 'A' ? w.prob : 100 - w.prob} %`}</span><span>{`${g === 'B' ? w.prob : 100 - w.prob} %`}</span></div>
      <Fila titulo="Nivel" a={w.a.rango} b={w.b.rango} na={na} nb={nb} ver={(v) => nivel(v)} al={(l, v) => moverPoder((q) => { q[l === 'A' ? 'a' : 'b'].rango = v; }, `rango-${l}`)} />
      {EJES.map((k: Eje) => <Fila key={k} titulo={EJE[k]} a={w.a.ejes[k]} b={w.b.ejes[k]} na={na} nb={nb} al={(l, v) => moverPoder((q) => { q[l === 'A' ? 'a' : 'b'].ejes[k] = v; }, `eje-${k}-${l}`)} />)}
    </section>
    <section class="veredicto"><div><h2>Por qué</h2><p>{w.veredicto}</p></div>{w.clave ? <div><h2>Cómo se decide</h2><p>{w.clave}</p></div> : null}{w.condiciones.length ? <div><h2>Qué lo cambiaría</h2><ul>{w.condiciones.map((c, i) => <li key={i}>{c}</li>)}</ul></div> : null}</section>
    <section class="dossieres"><Dossier f={w.a} nombre={na} l="A" /><Dossier f={w.b} nombre={nb} l="B" /></section>
    <div class="dos pie-poder"><Opciones titulo="Quién gana" valor={p.ajustes.resultado} op={[{ v: 'auto', t: 'La escala' }, { v: 'A', t: na.slice(0, 22) }, { v: 'B', t: nb.slice(0, 22) }] as const} al={(r) => { editar((q) => { q.ajustes.resultado = r; }); moverPoder(() => undefined, ''); }} />{hayClaude() && poderes.value.web ? <Interruptor titulo="Buscar datos en la web al volver a medir" que="Tarda un poco más y cita sus fuentes" valor={web} al={busca} /> : null}</div>
    {w.fuentes?.length ? <p class="fuentes">Fuentes: {w.fuentes.map((f, i) => <span key={f.url}>{i ? ', ' : ''}<a href={f.url}>{f.titulo}</a></span>)}</p> : null}
    <div class="fin">{p.planos.length ? <><Siguiente /><Boton icono="libro" disabled={va} onClick={reescribe}>Escribir el guion de nuevo con este resultado</Boton></> : <Boton tono="principal" icono="libro" disabled={va} onClick={reescribe}>Escribir la pelea</Boton>}</div>
    {seguro ? <Confirmar titulo="Escribir el guion de nuevo" texto="Se inventan otros luchadores y otro guion con este resultado. Las imágenes y los videos de esta versión dejan de verse. Puedes volver atrás con Deshacer." si="Escribir de nuevo" alNo={() => pregunta(false)} alSi={() => { pregunta(false); void fabricar({ desde: 'reparto' }); }} /> : null}</>;
}
const nivel = (v: number): string => nivelDe(v).replace(/^./, (c) => c.toUpperCase());
