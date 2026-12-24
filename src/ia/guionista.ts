// Estación 3: inventa a los dos luchadores y escribe la pelea plano a plano.
// Los nombres que escribió la persona no llegan aquí: solo el tipo de combatiente y su nivel.
import {
  type Escenario, type Luchador, type Plano, type Poder, type Proyecto,
  ACCIONES, ARMAS, ATUENDOS, CAMARAS, COMPLEXIONES, EFECTOS, ELEMENTOS, ENCUADRES, EXTRAS, FPS, HORAS, MIRADAS, PEINADOS, SONIDOS, TIPOS_FONDO,
} from '../nucleo/tipos';
import { texto } from '../nucleo/util';
import { lista, obj, validarEscenario, validarLuchador, validarPlano } from '../nucleo/validar';
import { objetosListos } from '../nucleo/json';
import { type Pedido, pedirDatos } from './claude';
import { sinNombres } from './nombres';

export interface Reparto { titulo: string; sinopsis: string; luchadores: [Luchador, Luchador]; escenario: Escenario; actos: string[] }
const op = (l: readonly string[]): string => l.join(' | ');
export const numActos = (s: number): number => (s <= 35 ? 3 : s <= 75 ? 4 : 5);

const datosDe = (p: Proyecto, l: 'A' | 'B'): string => {
  const f = (p.poder as Poder)[l === 'A' ? 'a' : 'b'], propio = l === 'A' ? p.propioA : p.propioB, nombre = l === 'A' ? p.a : p.b;
  return `Luchador ${l}\n- Tipo de combatiente: ${sinNombres(p, f.arquetipo)}\n- Nivel: ${f.nivel} (${f.rango} de 100). Fuerza ${f.ejes.fuerza}, velocidad ${f.ejes.velocidad}, resistencia ${f.ejes.resistencia}, técnica ${f.ejes.tecnica}, energía ${f.ejes.energia}, estrategia ${f.ejes.estrategia}.${propio ? `\n- Lo creó la persona que usa la app: se llama «${nombre}» y es así: «${propio}». Respeta su nombre, su aspecto y su forma de pelear. Si ese nombre o ese aspecto son de un personaje conocido, trátalo como a los demás: nombre y aspecto nuevos, con la misma forma de pelear.` : ''}`;
};

export function promptReparto(p: Proyecto): string {
  const po = p.poder as Poder, n = numActos(p.ajustes.segundos), g = po.ganador;
  return `Diriges el arte y el guion de una pelea de anime original de ${p.ajustes.segundos} segundos. Crea a los dos luchadores, el lugar y los actos.

${datosDe(p, 'A')}
${datosDe(p, 'B')}

Gana ${g}. Cómo se decide: ${sinNombres(p, po.clave)}
${p.ajustes.lugar ? `Lugar que pidió la persona: «${sinNombres(p, p.ajustes.lugar)}»` : 'El lugar lo eliges tú: que cambie durante la pelea (se inunda, se derrumba, arde, se abre el cielo).'}
${p.ajustes.extra ? `Petición de la persona: «${sinNombres(p, p.ajustes.extra)}»` : ''}

Reglas de los personajes
- Son nuevos, inventados por ti: nombre, silueta, peinado, ropa, colores y técnicas propios. No se parecen a ningún personaje de series, videojuegos o cómics, ni son uno conocido con cambios. Si algo te recuerda a uno, cámbialo entero.
- Se distinguen a primera vista: otra silueta, otro peso, otros colores y otro elemento.
- Ropa con dos o tres piezas claras y un detalle raro que se recuerde. Nada de uniformes naranjas, bandas ninja ni sombreros de paja.
- Cada uno tiene de dos a tres técnicas con nombre inventado y una forma visual clara y fácil de animar.
- "aspecto_en": de 45 a 70 palabras en inglés que sirvan para dibujarlo igual en todos los planos: edad adulta aproximada, cuerpo, pelo (forma y color), ojos, ropa pieza a pieza con sus colores, arma y marcas. Sin nombre y sin comparaciones con nadie.
- "aspecto" es la versión para el boceto de la app: elige los valores más parecidos a "aspecto_en".

Reglas del lugar y los actos
- "en": de 30 a 50 palabras en inglés con el sitio, la hora, la luz y los colores.
- ${n} actos. Cada uno, una frase con lo que cambia en la pelea. El primero abre con tensión; el último, el golpe que decide y el silencio de después. Tiene que haber un momento en el que parezca que gana quien va a perder.

Valores permitidos
complexion: ${op(COMPLEXIONES)}
peinado: ${op(PEINADOS)}
mirada: ${op(MIRADAS)}
atuendo: ${op(ATUENDOS)} (artes = ropa de artes marciales, vendas = torso desnudo con vendas, tirantes = camiseta sin mangas)
arma: ${op(ARMAS)}
elemento: ${op(ELEMENTOS)}
extras (hasta 3): ${op(EXTRAS)}
tipo de lugar: ${op(TIPOS_FONDO)}
hora: ${op(HORAS)}

Textos en español salvo los campos que terminan en "en". Colores en hexadecimal. Devuelve solo este JSON:
{"titulo":"","sinopsis":"dos frases","a":{"nombre":"","apodo":"","historia":"una o dos frases","estilo":"cómo pelea","frase":"algo que diría","aspecto_en":"","aspecto":{"complexion":"","piel":"#","pelo":"#","ojos":"#","peinado":"","mirada":"","atuendo":"","c1":"# color principal","c2":"# pantalón o segunda pieza","c3":"# detalles","arma":"","elemento":"","aura":"#","extras":[]},"tecnicas":[{"nombre":"","que":"qué hace","en":"how it looks, 15-25 words"}]},"b":{igual que a},"escenario":{"nombre":"","descripcion":"","en":"","tipo":"","hora":""},"actos":["",""]}`;
}
export function validarReparto(v: unknown, p: Proyecto): Reparto {
  const o = obj(v), a = validarLuchador(o.a ?? o.A, 'A', p.a), b = validarLuchador(o.b ?? o.B, 'B', p.b);
  if (!a.aspectoEn || !b.aspectoEn) throw new Error('falta el aspecto');
  const n = numActos(p.ajustes.segundos), actos = lista(o.actos).map((x) => texto(typeof x === 'string' ? x : obj(x).texto ?? obj(x).descripcion, 240)).filter(Boolean).slice(0, n);
  while (actos.length < n) actos.push(actos.length === n - 1 ? 'El golpe que decide la pelea y el silencio de después.' : 'El combate sube de nivel y el lugar empieza a romperse.');
  return { titulo: texto(o.titulo, 70, `${a.nombre} contra ${b.nombre}`), sinopsis: texto(o.sinopsis, 500), luchadores: [a, b], escenario: validarEscenario(o.escenario), actos };
}
export const crearReparto = async (p: Proyecto, o: Pedido): Promise<Reparto> => (await pedirDatos(promptReparto(p), (v) => validarReparto(v, p), o)).datos;

// ---------- planos ----------
/** Reparte los segundos entre los actos: el centro pesa más. */
export function repartir(segundos: number, actos: number): number[] {
  const peso = Array.from({ length: actos }, (_, i) => (i === 0 ? 0.9 : i === actos - 1 ? 1 : 1.15)), t = peso.reduce((a, b) => a + b, 0);
  return peso.map((x) => Math.round((segundos * x) / t));
}
export const cuantosPlanos = (s: number): number => Math.max(3, Math.round(s / 2.7));

const quienEs = (l: Luchador): string => `${l.lado} = ${l.nombre}${l.apodo ? `, ${l.apodo}` : ''}. ${l.estilo} Elemento: ${l.aspecto.elemento}. Arma: ${l.aspecto.arma}. Técnicas: ${l.tecnicas.map((t) => `${t.nombre} (${t.que})`).join('; ') || 'a tu criterio'}.`;
const VALORES = `accion: ${op(ACCIONES)}
  (paisaje = el lugar, presentacion = un luchador posa, mirada = ojos, carga = reúne energía, choque = los dos golpes se encuentran, vuelo = el rival sale despedido y choca, aire = golpe en el aire, caida = cae desde arriba, tecnica = técnica especial, final = quién queda en pie)
encuadre: ${op(ENCUADRES)} (primer = primer plano de la cara, detalle = ojos o manos, holandes = cámara inclinada, hombro = sobre el hombro del rival)
camara: ${op(CAMARAS)}
efectos (hasta 4): ${op(EFECTOS)}
sonidos (hasta 3): ${op(SONIDOS)}`;
const FORMA = `{"titulo":"de dos a cinco palabras","quien":"A o B, quien lleva la acción","accion":"","encuadre":"","camara":"","segundos":2.5,"golpe":1.0,"descripcion":"qué pasa, en una o dos frases","dialogo":{"quien":"A, B o narrador","texto":""} o null,"onoma":"sonido escrito, corto, o vacío","efectos":[],"sonidos":[],"imagen":"","movimiento":""}`;
const COMO = `Cómo escribir cada plano
- Una sola acción por plano. Se entiende sin leer el texto.
- Duran entre 1.2 y 5 segundos. Los golpes, cortos (1.2 a 2.2). La tensión y la técnica especial, más largas.
- "golpe" es el segundo exacto del impacto dentro del plano, o -1 si no lo hay. Antes del golpe hay carga; después, reacción.
- Cambia de encuadre en cada plano: abierto, cerrado, desde abajo. Nunca dos iguales seguidos.
- A está a la izquierda y B a la derecha. "quien" es quien hace la acción; en vuelo y caida, "quien" es quien golpeó.
- Diálogo solo en uno de cada cuatro planos: corto, con carácter, sin explicar lo que ya se ve.
- "imagen": de 35 a 60 palabras en inglés. Describe el dibujo congelado justo antes del momento fuerte: pose exacta de cada uno (brazos, piernas, peso del cuerpo), expresión, ángulo de cámara, luz y qué vuela por el aire. Llámalos "fighter A" y "fighter B". No repitas su ropa ni escribas sus nombres.
- "movimiento": de 25 a 45 palabras en inglés. Qué se mueve desde ese dibujo: anticipación, golpe, reacción y cámara.
- Sin sangre explícita ni heridas detalladas. Nada de poses, técnicas ni escenas de series conocidas.`;

export interface Escrito { titulo: string; accion: string }
export function promptActo(p: Proyecto, i: number, seg: number, n: number, antes: Plano[]): string {
  const [a, b] = p.luchadores!, e = p.escenario!, po = p.poder!;
  return `Escribes el storyboard de una pelea de anime original. Ahora toca el acto ${i + 1} de ${p.actos.length}.

Luchadores
${quienEs(a)}
${quienEs(b)}
Lugar: ${e.nombre}. ${e.descripcion}
Gana ${po.ganador}. Cómo se decide: ${sinNombres(p, po.clave)}
${p.ajustes.extra ? `Petición de la persona: «${sinNombres(p, p.ajustes.extra)}»` : ''}

Actos
${p.actos.map((x, j) => `${j + 1}. ${x}${j === i ? '  <- este' : ''}`).join('\n')}

Planos ya escritos
${antes.length ? antes.map((x, j) => `${j + 1}. [${x.quien}, ${x.accion}, ${x.encuadre}] ${x.titulo}: ${x.descripcion}`).join('\n').slice(-6000) : 'Ninguno todavía.'}

Escribe exactamente ${n} planos para el acto ${i + 1}. Sus segundos suman ${seg}, más o menos.
${i === 0 ? 'Empieza con el lugar, presenta a los dos y termina con el primer choque.' : i === p.actos.length - 1 ? `Termina con el golpe que decide y un plano "final" en el que ${po.ganador} queda en pie.` : 'Enlaza con lo anterior y sube la intensidad.'}

${COMO}

Valores permitidos
${VALORES}

Todo en español menos "imagen" y "movimiento". Devuelve solo este JSON:
{"planos":[${FORMA}]}`;
}
const planosDe = (v: unknown, acto: number): Plano[] => { const l = Array.isArray(v) ? v : lista(obj(v).planos); return l.filter((x) => x && typeof x === 'object').map((x) => validarPlano(x, acto)); };

/** Ajusta las duraciones para que el acto dure lo pedido, sin estirar los golpes. */
export function ajustarDuracion(ps: Plano[], seg: number): Plano[] {
  const total = ps.reduce((s, p) => s + p.dur, 0), meta = seg * FPS; if (!total) return ps;
  const k = Math.min(1.35, Math.max(0.7, meta / total)); if (Math.abs(k - 1) < 0.06) return ps;
  return ps.map((p) => { const d = Math.max(24, Math.round(p.dur * k)); return { ...p, dur: d, golpe: p.golpe < 0 ? -1 : Math.min(d - 1, Math.round((p.golpe * d) / p.dur)) }; });
}
/** Escribe un acto. `alSalir` recibe los planos completos a medida que aparecen. */
export async function escribirActo(p: Proyecto, i: number, antes: Plano[], o: Pedido, alSalir?: (ps: Plano[]) => void): Promise<Plano[]> {
  const seg = repartir(p.ajustes.segundos, p.actos.length)[i]!, n = cuantosPlanos(seg); let vistos = 0;
  const { datos } = await pedirDatos(promptActo(p, i, seg, n, antes), (v) => { const r = planosDe(v, i); if (!r.length) throw new Error('sin planos'); return r; }, {
    ...o, alEscribir: (t) => { const l = objetosListos(t, 'planos'); if (l.length > vistos) { vistos = l.length; alSalir?.(l.map((x) => validarPlano(x, i))); } },
  });
  return ajustarDuracion(datos.slice(0, n + 3), seg);
}

/** Reescribe un plano según lo que pida la persona, sin tocar los demás. */
export async function cambiarPlano(p: Proyecto, x: Plano, peticion: string, o: Pedido): Promise<Plano> {
  const [a, b] = p.luchadores!, i = p.planos.findIndex((q) => q.id === x.id), ve = (q?: Plano) => (q ? `[${q.quien}, ${q.accion}] ${q.titulo}: ${q.descripcion}` : 'no hay');
  const { datos } = await pedirDatos(`Corriges un plano del storyboard de una pelea de anime original.

Luchadores
${quienEs(a)}
${quienEs(b)}
Lugar: ${p.escenario!.nombre}
Plano anterior: ${ve(p.planos[i - 1])}
Plano siguiente: ${ve(p.planos[i + 1])}

Plano actual
${JSON.stringify({ titulo: x.titulo, quien: x.quien, accion: x.accion, encuadre: x.encuadre, camara: x.camara, segundos: +(x.dur / FPS).toFixed(2), golpe: x.golpe < 0 ? -1 : +(x.golpe / FPS).toFixed(2), descripcion: x.descripcion, dialogo: x.dialogo ?? null, onoma: x.onoma ?? '', efectos: x.efectos, sonidos: x.sonidos, imagen: x.imagenEn, movimiento: x.videoEn })}

Lo que pide la persona: «${sinNombres(p, peticion.slice(0, 600))}»

Cambia solo lo necesario.

${COMO}

Valores permitidos
${VALORES}

Devuelve solo este JSON:
${FORMA}`, (v) => { const q = obj(v); if (!q.accion && !q.descripcion) throw new Error('vacío'); return validarPlano(q, x.acto); }, o);
  return { ...datos, id: x.id, acto: x.acto, imagenes: x.imagenes, videos: x.videos, ...(x.imagen ? { imagen: x.imagen } : {}), ...(x.video ? { video: x.video } : {}), ...(x.tarea ? { tarea: x.tarea } : {}), fuente: x.fuente, recorte: x.recorte, velocidad: x.velocidad, volumen: x.volumen };
}
