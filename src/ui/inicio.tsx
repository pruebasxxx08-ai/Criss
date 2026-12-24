// Portada: el duelo en grande y tus peleas guardadas.
import { useMemo, useState } from 'preact/hooks';
import { avisar, cargarLista, guardado, peleas, soltar } from '../nucleo/estado';
import { type Ficha, borrarPelea, fichaDe } from '../nucleo/almacen';
import { peleaEjemplo } from '../nucleo/ejemplo';
import { fallo } from '../nucleo/plataforma';
import { plural } from '../nucleo/util';
import { BotonAzar, OpcionesDuelo, Ring, falta } from './duelo';
import { Cartel, Cine } from './lienzos';
import { Boton, Confirmar, Icono, Menu } from './piezas';
import { armar, borrador, verEjemplo, verPelea } from './ruta';

const cuando = (t: number): string => { if (!t) return ''; const d = new Date(t), hoy = new Date(), dias = Math.round((new Date(hoy.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 864e5), h = d.toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' }); return dias === 0 ? `Hoy, ${h}` : dias === 1 ? `Ayer, ${h}` : d.toLocaleDateString('es', { day: 'numeric', month: 'long', ...(d.getFullYear() === hoy.getFullYear() ? {} : { year: 'numeric' }) }); };

function Tarjeta({ f, abrir, borrar }: { f: Ficha; abrir: () => Promise<unknown> | void; borrar?: () => void }) {
  const [va, pon] = useState(false), ej = useMemo(() => fichaDe(peleaEjemplo()).caras!, []), c = f.caras ?? ej;
  return <li class="pelea"><button type="button" class="abrir" aria-busy={va} onClick={() => { pon(true); void Promise.resolve(abrir()).finally(() => pon(false)); }}><Cartel A={{ l: c[0], misterio: !f.caras, foto: f.fotos?.[0] }} B={{ l: c[1], misterio: !f.caras, foto: f.fotos?.[1] }} titulo={`${c[0].nombre} contra ${c[1].nombre}`} fijo /><span class="datos"><b>{f.titulo}</b><small>{f.ejemplo ? 'Pelea de ejemplo' : [f.a && f.b ? `${f.a} contra ${f.b}` : '', cuando(f.actualizado)].filter(Boolean).join('. ')}</small><small>{f.planos ? plural(f.planos, 'plano', 'planos') : 'Sin guion todavía'}</small></span></button>{borrar ? <Menu titulo={`Opciones de ${f.titulo}`} op={[{ t: 'Borrar', icono: 'borrar', peligro: true, hacer: borrar }]} /> : null}</li>;
}
export function Inicio() {
  const d = borrador.value, [aviso, avisa] = useState(''), [va, pon] = useState(false), [fuera, echar] = useState<Ficha | null>(null), l = peleas.value, demo = useMemo(peleaEjemplo, []), ejemplo = useMemo(() => fichaDe(demo), [demo]);
  const cambia = (x: Partial<typeof d>) => { borrador.value = { ...borrador.value, ...x }; if (aviso) avisa(falta({ ...d, ...x })); };
  const empezar = () => { const q = falta(borrador.value); avisa(q); if (q) { document.getElementById(borrador.value.a.trim() ? 'nombre-B' : 'nombre-A')?.focus(); return; } pon(true); void armar().finally(() => pon(false)); };
  return <main class="inicio">
    <Ring d={d} al={cambia} alEnter={empezar} titulo="Los dos luchadores, frente a frente" />
    <section class="banda arranque" aria-label="Preparar la pelea">
      <div class="lanzar"><Boton id="armar" tono="principal" icono="rayo" ocupado={va} onClick={empezar}>Armar la pelea</Boton><BotonAzar al={(a, b) => { cambia({ a, b, propioA: '', propioB: '' }); avisa(''); }} /><p class={aviso ? 'falta' : ''} role={aviso ? 'alert' : undefined}>{aviso || 'La app mide el poder de cada uno, decide quién gana y escribe la pelea plano a plano. Luego la dibujas y la animas.'}</p></div>
      <OpcionesDuelo d={d} al={cambia} />
      <p class="nota"><Icono n="persona" t={18} />Si escribes un personaje conocido, la app usa su nivel de poder y su forma de pelear. Los luchadores que dibuja son nuevos, con su propio nombre, ropa y técnicas.</p>
    </section>
    <section class="banda mias" aria-labelledby="mis-peleas"><h2 id="mis-peleas">Mis peleas</h2>
      {l === null ? <p class="cargando"><span class="giro" aria-hidden="true" />Buscando tus peleas guardadas</p> : null}
      {l?.length ? <ul class="peleas">{l.map((f) => <Tarjeta key={f.id} f={f} abrir={() => verPelea(f.id)} borrar={() => echar(f)} />)}<Tarjeta key="ejemplo" f={ejemplo} abrir={verEjemplo} /></ul>
        : <div class="muestra"><Cine p={demo} quieto={190} titulo="La pelea de ejemplo en movimiento" /><div><h3>{demo.titulo}</h3><p>{demo.planos.some((x) => x.imagen) ? 'Es la pelea de ejemplo, dibujada en el taller gratis y con sonido.' : 'Es la pelea de ejemplo, en boceto y con sonido.'} Ábrela para ver cómo se monta y toca lo que quieras.</p><p>Las tuyas se guardan solas y salen aquí.</p><Boton icono="play" onClick={() => void verEjemplo()}>Ver la pelea de ejemplo</Boton></div></div>}
      {guardado.value.donde === 'memoria' ? <p class="nota"><Icono n="alerta" t={18} />Este navegador no deja guardar. Las peleas se pierden al cerrar la página.</p> : null}
    </section>
    {fuera ? <Confirmar titulo="Borrar esta pelea" texto={`«${fuera.titulo}» se borra con sus imágenes y sus videos. No se puede recuperar.`} si="Borrar" alNo={() => echar(null)} alSi={() => { const f = fuera; echar(null); void soltar(f.id).then(() => borrarPelea(f)).then(() => { peleas.value = (peleas.value ?? []).filter((x) => x.id !== f.id); avisar('Pelea borrada.', 'bien'); }, (e) => { avisar(`No pude borrarla. ${fallo(e, 'guardado').texto}`, 'mal'); void cargarLista(); }); }} /> : null}
  </main>;
}
