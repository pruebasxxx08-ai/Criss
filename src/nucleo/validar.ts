// Convierte lo que llega de fuera (IA, archivos, base de datos) en datos correctos.
// Nada entra en el proyecto sin pasar por aquí: así una respuesta rara nunca rompe la app.
import {
  type Accion, type Aspecto, type Camara, type Efecto, type Eje, type Encuadre, type Escenario, type FichaPoder, type Lado, type Luchador, type Marca, type Montaje, type Plano, type Poder, type Proyecto, type Recurso, type Sonido, type TareaGen, type Tecnica, type TipoFondo, type Tono, type Trazado,
  ACCIONES, ARMAS, ATUENDOS, CAMARAS, COMPLEXIONES, EFECTOS, EJES, ELEMENTOS, ENCUADRES, ESTILOS, EXTRAS, FPS, HORAS, MIRADAS, PEINADOS, SONIDOS, TIPOS_FONDO, TONOS,
} from './tipos';
import { llano, numero, texto, uid } from './util';

type Obj = Record<string, unknown>;
export const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
export const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Busca en la lista el valor más parecido; si no lo hay, usa el de por defecto. */
export function deLista<T extends string>(op: readonly T[], v: unknown, def: T, alias: Record<string, T> = {}): T {
  const k = llano(v); if (!k) return def;
  if ((op as readonly string[]).includes(k)) return k as T;
  if (alias[k]) return alias[k]!;
  for (const a in alias) if (k.includes(a)) return alias[a]!;
  return op.find((x) => k.length > 3 && (k.startsWith(x) || x.startsWith(k) || k.split('_').includes(x))) ?? def;
}
const varios = <T extends string>(op: readonly T[], v: unknown, max: number, alias: Record<string, T> = {}): T[] => {
  const r: T[] = []; const nada = '\u0000' as T;
  for (const x of Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,;]/) : []) { const k = deLista(op, x, nada, alias); if (k !== nada && !r.includes(k)) r.push(k); if (r.length >= max) break; }
  return r;
};
export const color = (v: unknown, def: string): string => {
  const t = String(v ?? '').trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(t)) return t;
  if (/^#[0-9a-f]{3}$/.test(t)) return '#' + [...t.slice(1)].map((c) => c + c).join('');
  return def;
};
const lado = (v: unknown, def: Lado): Lado => (llano(v) === 'b' ? 'B' : llano(v) === 'a' ? 'A' : def);

// ---------- poder ----------
const RANGOS: [number, string][] = [[8, 'calle'], [18, 'edificio'], [30, 'barrio'], [42, 'ciudad'], [52, 'país'], [62, 'continente'], [72, 'planeta'], [82, 'estrella'], [90, 'galaxia'], [100, 'universo']];
export const ESCALA = RANGOS;
export const nivelDe = (rango: number): string => (RANGOS.find(([m]) => rango <= m + 2) ?? RANGOS[RANGOS.length - 1]!)[1];

function fichaPoder(v: unknown, def: number): FichaPoder {
  const o = obj(v), e = obj(o.ejes), rango = Math.round(numero(o.rango, 0, 100, def)), ejes = {} as Record<Eje, number>;
  for (const k of EJES) ejes[k] = Math.round(numero(e[k] ?? e[k === 'tecnica' ? 'técnica' : k === 'energia' ? 'energía' : k], 0, 100, rango));
  return { nivel: texto(o.nivel, 40, nivelDe(rango)).toLowerCase(), rango, ejes, hazanas: lista(o.hazanas ?? o['hazañas']).map((x) => texto(x, 220)).filter(Boolean).slice(0, 4), debilidad: texto(o.debilidad, 220), arquetipo: texto(o.arquetipo, 260, 'luchador completo que mezcla fuerza y velocidad') };
}
export function validarPoder(v: unknown): Poder {
  const o = obj(v), a = fichaPoder(o.a ?? o.A, 40), b = fichaPoder(o.b ?? o.B, 40), g = lado(o.ganador, a.rango >= b.rango ? 'A' : 'B');
  const fu = lista(o.fuentes).map(obj).map((f) => ({ titulo: texto(f.titulo, 120), url: String(f.url ?? '') })).filter((f) => f.url.startsWith('https://')).slice(0, 5);
  return { a, b, ganador: g, prob: Math.round(numero(o.prob, 50, 99, 60)), veredicto: texto(o.veredicto, 700, 'Pelea muy igualada: gana quien aguante mejor el último intercambio.'), clave: texto(o.clave, 400, 'Aguantar el empuje inicial y golpear cuando el rival se abre.'), condiciones: lista(o.condiciones).map((x) => texto(x, 200)).filter(Boolean).slice(0, 4), ...(fu.length ? { fuentes: fu } : {}) };
}

// ---------- luchadores ----------
const PIEL = ['#f3cbab', '#b06f4c'], PELO = ['#2f9a92', '#b9502c'], C1 = ['#f5f2ec', '#e8dcc6'], C2 = ['#3a4389', '#4f7350'], C3 = ['#4b55a8', '#b98a3c'], AURA = ['#4fc3ff', '#ff7a3a'];
export function validarAspecto(v: unknown, i = 0): Aspecto {
  const o = obj(v), n = i % 2;
  return {
    complexion: deLista(COMPLEXIONES, o.complexion, n ? 'musculoso' : 'atletico', { femenina: 'femenino', mujer: 'femenino', gigante: 'coloso', enorme: 'coloso', fuerte: 'musculoso', delgada: 'delgado', atletica: 'atletico' }),
    piel: color(o.piel, PIEL[n]!), pelo: color(o.pelo, PELO[n]!), ojos: color(o.ojos, n ? '#ffb03a' : '#5a7be0'),
    peinado: deLista(PEINADOS, o.peinado, n ? 'corto' : 'revuelto', { punta: 'puas', erizado: 'puas', moicano: 'cresta', mohicano: 'cresta', calva: 'calvo', trenzas: 'trenza', mono_alto: 'mono', liso: 'largo' }),
    mirada: deLista(MIRADAS, o.mirada, n ? 'feroz' : 'sereno', { seria: 'frio', fria: 'frio', serena: 'sereno', viva: 'vivo', alegre: 'vivo' }),
    atuendo: deLista(ATUENDOS, o.atuendo, n ? 'tirantes' : 'abrigo', { gabardina: 'abrigo', gi: 'artes', artes_marciales: 'artes', capucha: 'sudadera', torso: 'vendas', yukata: 'kimono' }),
    c1: color(o.c1, C1[n]!), c2: color(o.c2, C2[n]!), c3: color(o.c3, C3[n]!),
    arma: deLista(ARMAS, o.arma, 'ninguna', { espada: 'katana', sable: 'katana', mandoble: 'espadon', alabarda: 'lanza', hacha: 'martillo', maza: 'martillo', cuchillos: 'dagas', baculo: 'baston', hoz: 'guadana', nada: 'ninguna', punos: 'ninguna', sin_arma: 'ninguna' }),
    elemento: deLista(ELEMENTOS, o.elemento, n ? 'fuego' : 'rayo', { trueno: 'rayo', electricidad: 'rayo', oscuridad: 'sombra', aire: 'viento', roca: 'tierra', lava: 'fuego', ki: 'energia', acero: 'metal' }),
    aura: color(o.aura, AURA[n]!),
    extras: varios(EXTRAS, o.extras, 4, { panuelo: 'bufanda', tatuaje: 'marcas', aretes: 'pendientes', venda: 'vendas' }),
  };
}
const tecnicas = (v: unknown): Tecnica[] => lista(v).map(obj).map((t) => ({ nombre: texto(t.nombre, 60), que: texto(t.que ?? t['qué'], 240), en: texto(t.en, 320) })).filter((t) => t.nombre).slice(0, 4);

export function validarRecurso(v: unknown): Recurso | undefined {
  const o = obj(v), tipo = o.tipo === 'video' ? 'video' : o.tipo === 'imagen' ? 'imagen' : null; if (!tipo) return undefined;
  const blob = typeof o.blob === 'string' && o.blob ? o.blob : undefined, url = typeof o.url === 'string' && o.url.startsWith('https://') ? o.url : undefined, tarea = typeof o.tarea === 'string' && o.tarea ? o.tarea : undefined;
  if (!blob && !url && !tarea) return undefined;
  const r: Recurso = { id: texto(o.id, 60, uid('r')), tipo, origen: o.origen === 'kling' ? 'kling' : o.origen === 'canva' ? 'canva' : o.origen === 'taller' ? 'taller' : 'archivo', creado: numero(o.creado, 0, 9e15, 0) };
  if (blob) r.blob = blob; if (url) r.url = url; if (tarea) r.tarea = tarea; if (o.mudo === true) r.mudo = true;
  const nom = texto(o.nombre, 160); if (nom) r.nombre = nom;
  for (const k of ['ancho', 'alto', 'dur', 'golpe'] as const) { const n = numero(o[k], 0, 1e5, 0); if (n > 0) r[k] = n; }
  if (typeof o.portada === 'string' && o.portada) r.portada = o.portada;
  return r;
}
const version = (k: 'semilla' | 'semillaVideo', v: unknown): Record<string, number> => { const n = Math.round(numero(v, 0, 9999, 0)); return n ? { [k]: n } : {}; };
const recursos = (v: unknown): Recurso[] => lista(v).map(validarRecurso).filter((x): x is Recurso => !!x).slice(-12);

export function validarLuchador(v: unknown, l: Lado, base = ''): Luchador {
  const o = obj(v), i = l === 'A' ? 0 : 1, ficha = validarRecurso(o.ficha), ta = tarea(o.tarea);
  return {
    lado: l, base: texto(o.base ?? base, 80, base), nombre: texto(o.nombre, 40, l === 'A' ? 'Luchador azul' : 'Luchador rojo'), apodo: texto(o.apodo, 70), historia: texto(o.historia, 500), estilo: texto(o.estilo, 260),
    aspectoEn: texto(o.aspectoEn ?? o.aspecto_en, 900), aspecto: validarAspecto(o.aspecto, i), tecnicas: tecnicas(o.tecnicas), frase: texto(o.frase, 160), ...(ficha ? { ficha } : {}), fichas: recursos(o.fichas), ...(ta ? { tarea: ta } : {}), ...version('semilla', o.semilla), ...(o.rehacer === 'imagen' ? { rehacer: 'imagen' as const } : {}),
  };
}
const ALIAS_FONDO: Record<string, TipoFondo> = { oceano: 'mar', playa: 'mar', puerto: 'mar', calle: 'ciudad', azotea: 'ciudad', arena: 'estadio', coliseo: 'estadio', torneo: 'estadio', montana: 'cantera', canon: 'cantera', santuario: 'templo', hielo: 'nieve', lava: 'volcan', nubes: 'cielo', campo: 'pradera', selva: 'bosque', castillo: 'ruinas' };
export function validarEscenario(v: unknown): Escenario {
  const o = obj(v);
  return { nombre: texto(o.nombre, 70, 'El lugar de la pelea'), descripcion: texto(o.descripcion, 400), en: texto(o.en, 700), tipo: deLista(TIPOS_FONDO, o.tipo, 'cantera', ALIAS_FONDO), hora: deLista(HORAS, o.hora, 'atardecer', { alba: 'amanecer', manana: 'dia', mediodia: 'dia', tarde: 'atardecer', ocaso: 'atardecer', lluvia: 'tormenta', medianoche: 'noche' }) };
}

// ---------- planos ----------
const ALIAS_ACCION: Record<string, Accion> = { paisaje_general: 'paisaje', establecimiento: 'paisaje', entrada: 'presentacion', aparicion: 'presentacion', ojos: 'mirada', cara_a_cara: 'mirada', pose: 'guardia', reune: 'carga', transform: 'carga', aura: 'carga', corre: 'carrera', embestida: 'carrera', colision: 'choque', punetazo: 'punetazo', puno: 'punetazo', golpe: 'punetazo', rodillazo: 'patada', uppercut: 'gancho', combo: 'rafaga', lluvia_de_golpes: 'rafaga', espadazo: 'tajo', corte: 'tajo', estocada: 'tajo', defensa: 'bloqueo', parada: 'bloqueo', evasion: 'esquiva', sale_volando: 'vuelo', lanzado: 'vuelo', rayo: 'energia', disparo: 'energia', proyectil: 'energia', estalla: 'explosion', aereo: 'aire', salto: 'aire', derribo: 'caida', cae: 'caida', especial: 'tecnica', ultimate: 'tecnica', definitiva: 'tecnica', habla: 'dialogo', charla: 'dialogo', manos: 'detalle', objeto: 'detalle', arma_en_mano: 'detalle', fotograma_de_impacto: 'impacto', tinta: 'impacto', rotulo: 'cartel', pantalla_negra: 'cartel', negro: 'cartel', victoria: 'final', cierre: 'final', desenlace: 'final' };
const ALIAS_ENC: Record<string, Encuadre> = { gran_plano: 'general', plano_general: 'general', cuerpo: 'entero', completo: 'entero', cintura: 'medio', primer_plano: 'primer', cara: 'primer', primerisimo: 'detalle', ojos: 'detalle', cenital: 'picado', arriba: 'picado', abajo: 'contrapicado', inclinado: 'holandes', sobre_el_hombro: 'hombro' };
const ALIAS_CAM: Record<string, Camara> = { zoom_in: 'empuje', acercar: 'empuje', acerca: 'empuje', zoom_out: 'alejar', aleja: 'alejar', izquierda: 'paneo_izq', derecha: 'paneo_der', sube: 'subir', gira: 'orbita', sigue: 'seguir', sacud: 'temblor', quieta: 'fija' };
const ALIAS_EF: Record<string, Efecto> = { lineas_de_velocidad: 'velocidad', lineas: 'velocidad', concentracion: 'foco', flash: 'destello', sacudida: 'temblor', camara_lenta: 'lento', humo: 'polvo', piedras: 'escombros', onda_expansiva: 'onda', fuego: 'brasas', silueta: 'negativo', remate_de_impactos: 'remate', tanda: 'remate' };
const ALIAS_SON: Record<string, Sonido> = { punetazo: 'golpe', impacto: 'golpe_fuerte', metal: 'choque_metal', corte: 'espada', trueno: 'rayo', corazon: 'latido', aura: 'carga', energia: 'disparo', rocas: 'derrumbe', salpic: 'agua', silencio: 'silencio' };
/** Acciones con un golpe claro: si el guion no lo marca, se usa el punto natural de cada una. */
export const GOLPE_EN: Partial<Record<Accion, number>> = { choque: 0.42, punetazo: 0.36, patada: 0.38, gancho: 0.38, rafaga: 0.7, tajo: 0.4, bloqueo: 0.36, esquiva: 0.36, vuelo: 0.55, energia: 0.42, explosion: 0.18, aire: 0.45, caida: 0.4, tecnica: 0.5, carga: 0.55, impacto: 0 };
/** Lo más corto que se ve: un corte de cuatro fotogramas. */
export const DUR_MIN = 4, DUR_MAX = 15 * FPS;
/** Tres minutos a ritmo de episodio son unos cien planos. */
export const PLANOS_MAX = 160;

const MARCAS: readonly Marca[] = ['impacto', 'negativo', 'lapiz', 'cruz', 'rojo', 'blanco', 'negro', 'repetir', 'quitar'];
const ALIAS_TONO: Record<string, Tono> = { azul: 'noche', nocturno: 'noche', furia: 'rojo', sangre: 'rojo', ira: 'rojo', sepia: 'recuerdo', flashback: 'recuerdo', pasado: 'recuerdo', oro: 'dorado', calido: 'dorado', atardecer: 'dorado' };
function marcas(v: unknown, dur: number): Record<string, Marca> {
  const r: Record<string, Marca> = {}; for (const [k, m] of Object.entries(obj(v))) { const f = Number(k); if (Number.isInteger(f) && f >= 0 && f < dur && MARCAS.includes(m as Marca)) r[f] = m as Marca; } return r;
}
function trazos(v: unknown, dur: number): Record<string, Trazado[]> {
  const r: Record<string, Trazado[]> = {};
  for (const [k, l] of Object.entries(obj(v))) {
    const f = Number(k); if (!Number.isInteger(f) || f < 0 || f >= dur) continue;
    const t = lista(l).map(obj).map((x) => ({ color: color(x.color, '#ffffff'), grosor: numero(x.grosor, 0.0005, 0.2, 0.006), puntos: lista(x.puntos).map((n) => numero(n, -2, 3, 0)) })).filter((x) => x.puntos.length >= 2 && x.puntos.length % 2 === 0);
    if (t.length) r[f] = t;
  }
  return r;
}
function tarea(v: unknown): TareaGen | undefined {
  const o = obj(v), id = texto(o.id, 200), est = o.estado as TareaGen['estado'];
  if (!['enviando', 'cola', 'haciendo', 'trayendo', 'error', 'dudoso'].includes(est)) return undefined;
  const t: TareaGen = { id, motor: o.motor === 'canva' ? 'canva' : 'kling', para: o.para === 'video' ? 'video' : 'imagen', estado: est, desde: numero(o.desde, 0, 9e15, 0) };
  const m = texto(o.mensaje, 400); if (m) t.mensaje = m; const c = numero(o.creditos, 0, 1e6, -1); if (c >= 0) t.creditos = c;
  const mo = texto(o.modelo, 80), aj = texto(o.ajustes, 160); if (mo) t.modelo = mo; if (aj) t.ajustes = aj; const du = numero(o.dur, 0, 600, 0); if (du) t.dur = du;
  // Un envío que quedó a medias sin número de tarea no se repite solo: podría cobrarse dos veces.
  if (t.estado === 'enviando') { t.estado = 'dudoso'; t.mensaje = 'La página se cerró mientras se enviaba. Míralo en tu cuenta de Kling antes de repetirlo.'; }
  if (t.estado === 'trayendo') t.estado = 'haciendo';
  return t;
}

export function validarPlano(v: unknown, acto = 0): Plano {
  const o = obj(v), accion = deLista(ACCIONES, o.accion ?? o['acción'], 'guardia', ALIAS_ACCION);
  const dur = Math.round(o.dur !== undefined && o.segundos === undefined ? numero(o.dur, DUR_MIN, DUR_MAX, 60) : numero(o.segundos, DUR_MIN / FPS, DUR_MAX / FPS, 2.5) * FPS);
  const nat = GOLPE_EN[accion]; let golpe = -1;
  if (typeof o.golpe === 'number' && o.golpe >= 0) golpe = o.segundos !== undefined ? Math.round(o.golpe * FPS) : Math.round(o.golpe);
  if (nat !== undefined && (golpe < 0 || golpe < dur * 0.12 || golpe > dur * 0.88)) golpe = Math.round(dur * nat);
  if (nat === undefined) golpe = -1; golpe = Math.min(golpe, dur - 1);
  const d = obj(o.dialogo ?? o['diálogo']), dt = texto(typeof o.dialogo === 'string' ? o.dialogo : d.texto, 170), quien = lado(o.quien ?? o['quién'], 'A'), dq = llano(d.quien ?? d['quién']);
  const im = validarRecurso(o.imagen), vi = validarRecurso(o.video), ta = tarea(o.tarea), rv = obj(o.revision), on = texto(o.onoma, 24).toUpperCase();
  const p: Plano = {
    id: texto(o.id, 40, uid('p')), acto: Math.round(numero(o.acto, 0, 9, acto)), titulo: texto(o.titulo ?? o['título'], 70, 'Plano'), quien, accion,
    encuadre: deLista(ENCUADRES, o.encuadre, 'entero', ALIAS_ENC), camara: deLista(CAMARAS, o.camara ?? o['cámara'], 'fija', ALIAS_CAM), dur, golpe,
    descripcion: texto(o.descripcion ?? o['descripción'], 500), efectos: varios(EFECTOS, o.efectos, 6, ALIAS_EF), sonidos: varios(SONIDOS, o.sonidos, 4, ALIAS_SON),
    imagenEn: texto(typeof o.imagen === 'string' ? o.imagen : o.imagenEn ?? o.imagen_en, 1400), videoEn: texto(typeof o.video === 'string' ? o.video : o.videoEn ?? o.movimiento ?? o.video_en, 1200),
    imagenes: recursos(o.imagenes), videos: recursos(o.videos),
    fuente: (['auto', 'video', 'imagen', 'boceto'] as const).find((x) => x === o.fuente) ?? 'auto', recorte: numero(o.recorte, 0, 600, 0), velocidad: numero(o.velocidad, 0.25, 4, 1), volumen: numero(o.volumen, 0, 1.5, 1),
    marcas: marcas(o.marcas, dur), trazos: trazos(o.trazos, dur),
  };
  if (dt) p.dialogo = { quien: dq === 'narrador' || dq === 'narradora' ? 'narrador' : lado(dq, quien), texto: dt };
  if (on) p.onoma = on; if (im) p.imagen = im; if (vi) p.video = vi; if (ta) p.tarea = ta;
  Object.assign(p, version('semilla', o.semilla), version('semillaVideo', o.semillaVideo)); if (o.rehacer === 'imagen' || o.rehacer === 'video') p.rehacer = o.rehacer;
  const to = deLista(TONOS, o.tono, 'normal', ALIAS_TONO); if (to !== 'normal') p.tono = to;
  if (rv.texto) p.revision = { nota: numero(rv.nota, 0, 10, 5), texto: texto(rv.texto, 600) };
  return p;
}

// ---------- proyecto ----------
export const montajeNuevo = (): Montaje => ({ musica: 'taiko', volMusica: 0.6, volEfectos: 0.9, volClips: 0.5, subtitulos: true, onomatopeyas: true, franjas: false, rotulos: true, cadencia: 12 });
export function proyectoNuevo(a = '', b = ''): Proyecto {
  const t = Date.now();
  return { v: 1, id: uid('f'), titulo: '', creado: t, actualizado: t, a, b, propioA: '', propioB: '', ajustes: { formato: '16:9', segundos: 60, estilo: 'tv', resultado: 'auto', lugar: '', extra: '' }, actos: [], planos: [], montaje: montajeNuevo(), gasto: [], estacion: 0 };
}
export function validarProyecto(v: unknown): Proyecto {
  const o = obj(v), n = proyectoNuevo(), aj = obj(o.ajustes), mo = obj(o.montaje), l = lista(o.luchadores), md = montajeNuevo();
  const p: Proyecto = {
    v: 1, id: texto(o.id, 40, n.id).replace(/[^A-Za-z0-9_-]/g, '') || n.id, titulo: texto(o.titulo, 90), creado: numero(o.creado, 0, 9e15, n.creado), actualizado: numero(o.actualizado, 0, 9e15, n.actualizado),
    a: texto(o.a, 80), b: texto(o.b, 80), propioA: texto(o.propioA, 700), propioB: texto(o.propioB, 700),
    ajustes: { formato: aj.formato === '9:16' ? '9:16' : '16:9', segundos: Math.round(numero(aj.segundos, 15, 180, 60)), estilo: deLista(ESTILOS, aj.estilo, 'tv'), resultado: aj.resultado === 'A' || aj.resultado === 'B' ? aj.resultado : 'auto', lugar: texto(aj.lugar, 200), extra: texto(aj.extra, 600) },
    actos: lista(o.actos).map((x) => texto(x, 240)).filter(Boolean).slice(0, 6), planos: lista(o.planos).slice(0, PLANOS_MAX).map((x) => validarPlano(x)),
    montaje: {
      musica: (['taiko', 'electrica', 'tension', 'ninguna'] as const).find((x) => x === mo.musica) ?? md.musica, volMusica: numero(mo.volMusica, 0, 1, md.volMusica), volEfectos: numero(mo.volEfectos, 0, 1, md.volEfectos), volClips: numero(mo.volClips, 0, 1, md.volClips),
      subtitulos: mo.subtitulos !== false, onomatopeyas: mo.onomatopeyas !== false, franjas: mo.franjas === true, rotulos: mo.rotulos !== false, cadencia: mo.cadencia === 24 ? 24 : mo.cadencia === 8 ? 8 : 12,
    },
    gasto: lista(o.gasto).map(obj).map((g) => ({ cuando: numero(g.cuando, 0, 9e15, 0), que: g.que === 'video' ? 'video' as const : 'imagen' as const, modelo: texto(g.modelo, 80), ajustes: texto(g.ajustes, 160), creditos: numero(g.creditos, 0, 1e6, 0) })).slice(-300),
    estacion: Math.round(numero(o.estacion, 0, 6, 0)),
  };
  if (o.poder) p.poder = validarPoder(o.poder);
  if (l.length === 2) p.luchadores = [validarLuchador(l[0], 'A', p.a), validarLuchador(l[1], 'B', p.b)];
  if (o.escenario) p.escenario = validarEscenario(o.escenario);
  const si = texto(o.sinopsis, 900); if (si) p.sinopsis = si; if (o.ejemplo === true) p.ejemplo = true;
  const vistos = new Set<string>(); for (const x of p.planos) { if (vistos.has(x.id)) x.id = uid('p'); vistos.add(x.id); }
  return p;
}
