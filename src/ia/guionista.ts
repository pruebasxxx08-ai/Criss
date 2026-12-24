// Estación 3: inventa a los dos luchadores y escribe la pelea plano a plano.
// Los nombres que escribió la persona no llegan aquí: solo el tipo de combatiente y su nivel.
import {
  type Escenario, type Luchador, type Plano, type Poder, type Proyecto,
  ACCIONES, ARMAS, ATUENDOS, CAMARAS, COMPLEXIONES, EFECTOS, ELEMENTOS, ENCUADRES, EXTRAS, FPS, HORAS, MIRADAS, PEINADOS, SONIDOS, TIPOS_FONDO, TONOS,
} from '../nucleo/tipos';
import { texto } from '../nucleo/util';
import { DUR_MIN, lista, obj, validarEscenario, validarLuchador, validarPlano } from '../nucleo/validar';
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
/** Un episodio de pelea corta mucho: de media, un plano cada segundo y ocho décimas. */
export const cuantosPlanos = (s: number): number => Math.max(4, Math.round(s / 1.8));
/** Con un minuto o más cabe un cartel y una escena de después. */
export const conEpilogo = (segundos: number): boolean => segundos >= 60;

const quienEs = (l: Luchador): string => `${l.lado} = ${l.nombre}${l.apodo ? `, ${l.apodo}` : ''}. ${l.estilo} Elemento: ${l.aspecto.elemento}. Arma: ${l.aspecto.arma}. Técnicas: ${l.tecnicas.map((t) => `${t.nombre} (${t.que})`).join('; ') || 'a tu criterio'}.`;
const VALORES = `accion: ${op(ACCIONES)}
  (paisaje = el lugar, presentacion = un luchador posa, mirada = ojos, carga = reúne energía, choque = los dos golpes se encuentran, vuelo = el rival sale despedido y choca, aire = golpe en el aire, caida = cae desde arriba, tecnica = técnica especial, final = quién queda en pie, detalle = una mano, un pie, el arma o una gota muy de cerca, impacto = dibujo de tinta a pantalla completa con el golpe, cartel = pantalla en negro con el texto de "titulo")
encuadre: ${op(ENCUADRES)} (primer = primer plano de la cara, detalle = ojos o manos, holandes = cámara inclinada, hombro = sobre el hombro del rival)
camara: ${op(CAMARAS)}
efectos (hasta 4): ${op(EFECTOS)} (impacto = dos o tres fotogramas en blanco y negro en el golpe, remate = diez seguidos y todos distintos)
tono: ${op(TONOS)} (noche = azul frío, rojo = furia, todo en rojo y negro, recuerdo = sepia, dorado = sol bajo y calma)
sonidos (hasta 3): ${op(SONIDOS)}`;
const FORMA = `{"titulo":"de dos a cinco palabras","quien":"A o B, quien lleva la acción","accion":"","encuadre":"","camara":"","segundos":2.5,"golpe":1.0,"descripcion":"qué pasa, en una o dos frases","dialogo":{"quien":"A, B o narrador","texto":""} o null,"onoma":"sonido escrito, corto, o vacío","efectos":[],"sonidos":[],"tono":"normal","imagen":"","movimiento":""}`;
const COMO = `Cómo escribir cada plano
- Una sola acción por plano. Se entiende sin leer el texto.
- Alterna dos velocidades. Tandas de 3 a 6 cortes seguidos de 0.2 a 0.4 segundos: ojos que se abren, un pie que arranca, un puño en primer plano, "impacto", la cara del otro. Y planos de 3 a 6 segundos en los que se ve un intercambio entero sin cortar.
- De cada 10 planos, unos 4 duran menos de medio segundo, 3 entre 0.8 y 2, y 3 más de 2.5.
- "impacto" dura de 0.2 a 0.4 segundos y va justo detrás de un golpe grande. Uno por golpe, sin abusar.
- "rojo" es para quien pierde el control: de 2 a 4 planos seguidos, una vez en la pelea. "recuerdo" es algo que vivió ese personaje, inventado por ti: uno o dos planos de 0.5 a 1.2 segundos, sin diálogo.
- Los planos de menos de medio segundo no llevan diálogo y su "movimiento" se deja vacío.
- "golpe" es el segundo exacto del impacto dentro del plano, o -1 si no lo hay. Antes del golpe hay carga; después, reacción.
- Cambia de encuadre en cada plano: abierto, cerrado, desde abajo. Nunca dos iguales seguidos.
- A está a la izquierda y B a la derecha. "quien" es quien hace la acción; en vuelo y caida, "quien" es quien golpeó.
- Diálogo solo en uno de cada cuatro planos: corto, con carácter, sin explicar lo que ya se ve.
- "imagen": de 35 a 60 palabras en inglés. Describe el dibujo congelado justo antes del momento fuerte: pose exacta de cada uno (brazos, piernas, peso del cuerpo), expresión, ángulo de cámara, luz y qué vuela por el aire. Llámalos siempre "fighter A" y "fighter B", nunca "the rival": quien no está nombrado no se dibuja. No repitas su ropa ni escribas sus nombres.
- Dirige los golpes como el anime. Solo en uno de cada tres salen los dos (un choque, una patada, un bloqueo), y entonces cuenta los dos cuerpos: cómo ataca uno y cómo lo recibe el otro (espalda arqueada, pies en el aire, rodillas dobladas). En los demás sale uno solo: quien ataca, lanzado hacia el espectador con el puño, la bota o el arma enorme en primer plano, o quien lo recibe, con el cuerpo doblado o volando y solo el puño o la bota del otro entrando por el borde ("a huge burning fist"). Ganchos, esquivas, técnicas especiales y el "final", siempre con uno solo. Si sale uno, nombra solo a ese, también en "movimiento". Una "caida" se enseña al estrellarse: de espaldas, vista desde arriba, con el suelo reventando debajo (boca abajo en el aire no sale bien).
- La "imagen" de un "impacto" es más corta, de 15 a 30 palabras: solo el cuerpo de quien recibe el golpe, visto de lado y doblado alrededor del punto de contacto, o solo los puños o armas que se tocan, muy de cerca. Nunca los dos de cuerpo entero. Sin colores, sin caras y sin fondo: se dibuja solo con tinta.
- "movimiento": de 25 a 45 palabras en inglés, en frases completas con sujeto y verbo ("fighter A sprints to the right, her legs pump fast"). Empieza por quién se mueve y qué hacen sus brazos, sus piernas o su cara desde ese dibujo; sigue con lo que arrastra (pelo, ropa, agua, piedras) y acaba en cómo queda. Nada de "still", "frozen" ni "holds the pose": el animador deja quieto el plano entero. Di las cosas por su nombre, sin comparaciones, y nombra solo lo que se ve en el dibujo: con "a curtain of steam" dibuja una cortina de tela, y si en el primer plano de una bota hablas de ropa, le pone una falda. La cámara va aparte.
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
${i === 0 ? 'Abre despacio con dos o tres "detalle" de 1.5 a 2.5 segundos. Después, el lugar entero desde lejos con los dos quietos (de 4 a 6 segundos). Presenta a cada uno, deja un silencio y termina con la primera tanda de cortes y el primer choque.' : i === p.actos.length - 1 ? `Antes del golpe que decide, un instante de silencio. Ese golpe lleva el efecto "remate". Después, un plano "final" con tono "dorado", de 4 a 6 segundos, en el que solo se ve a ${po.ganador}, en pie; quien cae puede tener antes su propio plano, tumbado y visto desde arriba.${conEpilogo(p.ajustes.segundos) ? ' Cierra con un "cartel" que diga «Fin» y una escena de después, de uno o dos planos tranquilos, que deje una pregunta abierta.' : ''}` : `Enlaza con lo anterior y sube la intensidad: al menos una tanda de cortes y un plano largo de coreografía.${i === p.actos.length - 2 ? ' Aquí caben el recuerdo y la furia en "rojo", justo antes de que la pelea cambie de dueño.' : ''}`}

${COMO}

Valores permitidos
${VALORES}

Todo en español menos "imagen" y "movimiento". Devuelve solo este JSON:
{"planos":[${FORMA}]}`;
}
const planosDe = (v: unknown, acto: number): Plano[] => { const l = Array.isArray(v) ? v : lista(obj(v).planos); return l.filter((x) => x && typeof x === 'object').map((x) => validarPlano(x, acto)); };

/** Hasta aquí es un corte: su duración no se toca, porque es la que da el ritmo. */
const CORTE = 15;
const durar = (x: Plano, dur: number): Plano => { const d = Math.max(DUR_MIN, Math.round(dur)); return d === x.dur ? x : { ...x, dur: d, golpe: x.golpe < 0 ? -1 : Math.min(d - 1, Math.round((x.golpe * d) / x.dur)) }; };
/** Pone en su sitio lo que rompería el ritmo: impactos eternos, frases que no da tiempo a leer, movimientos en un corte. */
export function cuidarRitmo(ps: Plano[]): Plano[] {
  return ps.map((p) => {
    let x = p; if (x.accion === 'impacto') x = durar(x, Math.min(12, x.dur)); if (x.accion === 'cartel') x = durar(x, Math.min(60, Math.max(28, x.dur)));
    if (x.dialogo && x.accion !== 'cartel') x = durar(x, Math.max(x.dur, Math.min(120, 22 + x.dialogo.texto.length)));
    return x.accion === 'cartel' && (x.dialogo || x.imagenEn || x.videoEn) ? { ...x, dialogo: undefined, imagenEn: '', videoEn: '' } : x;
  }).map((x) => { if (x.dialogo === undefined && 'dialogo' in x) { const { dialogo: _, ...r } = x; return r; } return x; });
}
/** Ajusta las duraciones para que el acto dure lo pedido. Los cortes se quedan como están: solo cambian los planos largos. */
export function ajustarDuracion(ps: Plano[], seg: number): Plano[] {
  const fijo = ps.filter((x) => x.dur <= CORTE).reduce((s, x) => s + x.dur, 0), largo = ps.reduce((s, x) => s + x.dur, 0) - fijo; if (!largo) return ps;
  const k = Math.min(1.6, Math.max(0.6, (seg * FPS - fijo) / largo)); if (Math.abs(k - 1) < 0.06) return ps;
  return ps.map((x) => (x.dur <= CORTE ? x : durar(x, Math.max(CORTE + 1, x.dur * k))));
}
/** Escribe un acto. `alSalir` recibe los planos completos a medida que aparecen. */
export async function escribirActo(p: Proyecto, i: number, antes: Plano[], o: Pedido, alSalir?: (ps: Plano[]) => void): Promise<Plano[]> {
  const seg = repartir(p.ajustes.segundos, p.actos.length)[i]!, n = cuantosPlanos(seg); let vistos = 0;
  const { datos } = await pedirDatos(promptActo(p, i, seg, n, antes), (v) => { const r = planosDe(v, i); if (!r.length) throw new Error('sin planos'); return r; }, {
    ...o, alEscribir: (t) => { const l = objetosListos(t, 'planos'); if (l.length > vistos) { vistos = l.length; alSalir?.(l.map((x) => validarPlano(x, i))); } },
  });
  return cuidarRitmo(ajustarDuracion(datos.slice(0, n + 4), seg));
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
${JSON.stringify({ titulo: x.titulo, quien: x.quien, accion: x.accion, encuadre: x.encuadre, camara: x.camara, segundos: +(x.dur / FPS).toFixed(2), golpe: x.golpe < 0 ? -1 : +(x.golpe / FPS).toFixed(2), descripcion: x.descripcion, dialogo: x.dialogo ?? null, onoma: x.onoma ?? '', efectos: x.efectos, sonidos: x.sonidos, tono: x.tono ?? 'normal', imagen: x.imagenEn, movimiento: x.videoEn })}

Lo que pide la persona: «${sinNombres(p, peticion.slice(0, 600))}»

Cambia solo lo necesario.

${COMO}

Valores permitidos
${VALORES}

Devuelve solo este JSON:
${FORMA}`, (v) => { const q = obj(v); if (!q.accion && !q.descripcion) throw new Error('vacío'); return validarPlano(q, x.acto); }, o);
  return { ...datos, id: x.id, acto: x.acto, imagenes: x.imagenes, videos: x.videos, ...(x.imagen ? { imagen: x.imagen } : {}), ...(x.video ? { video: x.video } : {}), ...(x.tarea ? { tarea: x.tarea } : {}), fuente: x.fuente, recorte: x.recorte, velocidad: x.velocidad, volumen: x.volumen };
}
