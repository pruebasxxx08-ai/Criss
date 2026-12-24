// Modelo de datos de la fábrica. Todo lo que se guarda en un proyecto está descrito aquí.

export type Lado = 'A' | 'B';
export const FPS = 24;

export const COMPLEXIONES = ['delgado', 'atletico', 'musculoso', 'coloso', 'femenino'] as const;
export type Complexion = (typeof COMPLEXIONES)[number];

export const PEINADOS = ['puas', 'melena_puas', 'corto', 'revuelto', 'largo', 'coleta', 'trenza', 'dos_coletas', 'rapado', 'calvo', 'cresta', 'bob', 'rastas', 'mono', 'flequillo', 'rizado', 'asimetrico'] as const;
export type Peinado = (typeof PEINADOS)[number];

export const ATUENDOS = ['artes', 'abrigo', 'uniforme', 'kimono', 'armadura', 'tirantes', 'vendas', 'sudadera', 'traje', 'tunica'] as const;
export type Atuendo = (typeof ATUENDOS)[number];

export const ARMAS = ['ninguna', 'katana', 'espadon', 'lanza', 'baston', 'dagas', 'guadana', 'martillo'] as const;
export type Arma = (typeof ARMAS)[number];

export const ELEMENTOS = ['fuego', 'rayo', 'hielo', 'viento', 'agua', 'tierra', 'luz', 'sombra', 'energia', 'metal'] as const;
export type Elemento = (typeof ELEMENTOS)[number];

export const MIRADAS = ['feroz', 'sereno', 'frio', 'vivo'] as const;
export type Mirada = (typeof MIRADAS)[number];

export const EXTRAS = ['cicatriz', 'barba', 'bufanda', 'capa', 'cinta', 'mascara', 'parche', 'gafas', 'cuernos', 'orejas', 'marcas', 'vendas', 'pendientes'] as const;
export type Extra = (typeof EXTRAS)[number];

export interface Aspecto {
  complexion: Complexion;
  piel: string; pelo: string; ojos: string;
  peinado: Peinado; mirada: Mirada;
  atuendo: Atuendo; c1: string; c2: string; c3: string;
  arma: Arma; elemento: Elemento; aura: string;
  extras: Extra[];
}

export interface Tecnica { nombre: string; que: string; en: string }

export interface Recurso {
  id: string;
  tipo: 'imagen' | 'video';
  /** De dónde salió: el generador, un archivo tuyo o el boceto de la app. */
  origen: 'kling' | 'canva' | 'taller' | 'archivo';
  /** Copia guardada en la app (se ve siempre). */
  blob?: string;
  /** Enlace del generador: sirve como entrada del siguiente paso, pero la página no puede mostrarlo sola. */
  url?: string;
  /** Número de la tarea en Kling, o huella de la pieza en el taller gratis. */
  tarea?: string;
  nombre?: string;
  ancho?: number; alto?: number;
  /** Duración en segundos, si es un video. */
  dur?: number;
  /** Segundo en que pega el clip, medido al traerlo. */
  golpe?: number;
  /** El video se trajo fotograma a fotograma: no trae sonido. */
  mudo?: boolean;
  /** Dibujo de portada de un video. */
  portada?: string;
  creado: number;
}

export interface Luchador {
  lado: Lado;
  /** Lo que escribiste: se usa para medir el poder, nunca para dibujar. */
  base: string;
  nombre: string;
  apodo: string;
  historia: string;
  estilo: string;
  /** Descripción física en inglés: va igual en todas las imágenes para que no cambie. */
  aspectoEn: string;
  aspecto: Aspecto;
  tecnicas: Tecnica[];
  frase: string;
  ficha?: Recurso;
  fichas: Recurso[];
  tarea?: TareaGen;
  /** Versión que se pide al taller gratis (otro número, otro dibujo) y si hay que rehacerla aunque ya exista. */
  semilla?: number;
  rehacer?: 'imagen';
}

export const EJES = ['fuerza', 'velocidad', 'resistencia', 'tecnica', 'energia', 'estrategia'] as const;
export type Eje = (typeof EJES)[number];

export interface FichaPoder {
  nivel: string;          // escala: calle, edificio, ciudad, país, planeta, estrella, galaxia, universo…
  rango: number;          // 0–100 dentro de toda la escala
  ejes: Record<Eje, number>;
  hazanas: string[];
  debilidad: string;
  /** Tipo de combatiente sin nombres propios: es lo único que pasa a la mesa de dibujo. */
  arquetipo: string;
}
export interface Poder {
  a: FichaPoder; b: FichaPoder;
  ganador: Lado;
  /** Probabilidad de victoria del ganador, 50–99. */
  prob: number;
  veredicto: string;
  /** Cómo gana, sin repetir historias existentes. */
  clave: string;
  condiciones: string[];
  fuentes?: { titulo: string; url: string }[];
}

export const ACCIONES = ['paisaje', 'presentacion', 'mirada', 'guardia', 'carga', 'carrera', 'choque', 'punetazo', 'patada', 'gancho', 'rafaga', 'tajo', 'bloqueo', 'esquiva', 'vuelo', 'energia', 'explosion', 'aire', 'caida', 'tecnica', 'dialogo', 'final', 'detalle', 'impacto', 'cartel'] as const;
export type Accion = (typeof ACCIONES)[number];

export const ENCUADRES = ['general', 'entero', 'medio', 'primer', 'detalle', 'picado', 'contrapicado', 'holandes', 'hombro'] as const;
export type Encuadre = (typeof ENCUADRES)[number];

export const CAMARAS = ['fija', 'empuje', 'alejar', 'paneo_izq', 'paneo_der', 'subir', 'orbita', 'seguir', 'temblor'] as const;
export type Camara = (typeof CAMARAS)[number];

export const EFECTOS = ['velocidad', 'foco', 'impacto', 'destello', 'temblor', 'aura', 'chispas', 'polvo', 'escombros', 'onda', 'lluvia', 'brasas', 'negativo', 'lento', 'remate'] as const;
export type Efecto = (typeof EFECTOS)[number];

export const SONIDOS = ['golpe', 'golpe_fuerte', 'explosion', 'espada', 'choque_metal', 'zumbido', 'carga', 'rayo', 'viento', 'pasos', 'derrumbe', 'latido', 'disparo', 'agua', 'silencio'] as const;
export type Sonido = (typeof SONIDOS)[number];

/** Color de un plano entero: `rojo` es la furia, `recuerdo` va en sepia y `dorado` es la calma del final. */
export const TONOS = ['normal', 'noche', 'rojo', 'recuerdo', 'dorado'] as const;
export type Tono = (typeof TONOS)[number];

/** Retoque de un fotograma concreto del montaje. */
export type Marca = 'impacto' | 'negativo' | 'lapiz' | 'cruz' | 'rojo' | 'blanco' | 'negro' | 'repetir' | 'quitar';
export interface Trazado { color: string; grosor: number; puntos: number[] }

export interface TareaGen {
  id: string;
  motor: 'kling' | 'canva';
  para: 'imagen' | 'video';
  estado: 'enviando' | 'cola' | 'haciendo' | 'trayendo' | 'error' | 'dudoso';
  desde: number;
  mensaje?: string;
  creditos?: number;
  /** Lo que se pidió, para la cuenta de gastos. */
  modelo?: string;
  ajustes?: string;
  /** Segundos del clip pedido. */
  dur?: number;
}

export interface Plano {
  id: string;
  acto: number;
  titulo: string;
  /** Quién lleva la acción. */
  quien: Lado;
  accion: Accion;
  encuadre: Encuadre;
  camara: Camara;
  /** Duración en fotogramas (24 por segundo). */
  dur: number;
  /** Fotograma del golpe o momento fuerte; -1 si no hay. */
  golpe: number;
  descripcion: string;
  dialogo?: { quien: Lado | 'narrador'; texto: string };
  onoma?: string;
  efectos: Efecto[];
  sonidos: Sonido[];
  /** Sin valor, los colores normales. */
  tono?: Tono;
  /** Qué se ve, en inglés, para el generador de imágenes. */
  imagenEn: string;
  /** Qué se mueve, en inglés, para el generador de video. */
  videoEn: string;
  imagen?: Recurso;
  imagenes: Recurso[];
  video?: Recurso;
  videos: Recurso[];
  tarea?: TareaGen;
  /** Versión del dibujo y del clip que se piden al taller gratis, y qué hay que rehacer aunque ya exista. */
  semilla?: number;
  semillaVideo?: number;
  rehacer?: 'imagen' | 'video';
  /** Qué se usa en el montaje; `auto` elige lo mejor que haya. */
  fuente: 'auto' | 'video' | 'imagen' | 'boceto';
  /** Segundo del clip por el que empieza el plano y su velocidad. */
  recorte: number;
  velocidad: number;
  volumen: number;
  marcas: Record<string, Marca>;
  trazos: Record<string, Trazado[]>;
  revision?: { nota: number; texto: string };
}

export interface Escenario {
  nombre: string;
  descripcion: string;
  en: string;
  tipo: TipoFondo;
  hora: Hora;
}
export const TIPOS_FONDO = ['cantera', 'ciudad', 'bosque', 'desierto', 'templo', 'cielo', 'mar', 'nieve', 'volcan', 'estadio', 'ruinas', 'pradera'] as const;
export type TipoFondo = (typeof TIPOS_FONDO)[number];
export const HORAS = ['amanecer', 'dia', 'atardecer', 'noche', 'tormenta'] as const;
export type Hora = (typeof HORAS)[number];

export const ESTILOS = ['tv', 'cine', 'retro', 'tinta', 'oscuro'] as const;
export type Estilo = (typeof ESTILOS)[number];
export type Formato = '16:9' | '9:16';
export type Resultado = 'auto' | 'A' | 'B';

export interface Ajustes {
  formato: Formato;
  segundos: number;
  estilo: Estilo;
  resultado: Resultado;
  lugar: string;
  extra: string;
}

export interface Montaje {
  musica: 'taiko' | 'electrica' | 'tension' | 'ninguna';
  volMusica: number; volEfectos: number; volClips: number;
  subtitulos: boolean; onomatopeyas: boolean; franjas: boolean; rotulos: boolean;
  /** Dibujos por segundo en bocetos e imágenes: 24 (unos), 12 (doses), 8 (treses). */
  cadencia: 24 | 12 | 8;
}

export interface Gasto { cuando: number; que: 'imagen' | 'video'; modelo: string; ajustes: string; creditos: number }

export interface Proyecto {
  v: 1;
  id: string;
  titulo: string;
  creado: number;
  actualizado: number;
  a: string; b: string;
  /** Descripción de un luchador tuyo. Vacío: la app diseña uno nuevo. */
  propioA: string; propioB: string;
  ajustes: Ajustes;
  poder?: Poder;
  luchadores?: [Luchador, Luchador];
  escenario?: Escenario;
  sinopsis?: string;
  actos: string[];
  planos: Plano[];
  montaje: Montaje;
  gasto: Gasto[];
  /** Última estación abierta (0–6). */
  estacion: number;
  ejemplo?: boolean;
}

/** Un cartel son solo letras: no hay nada que dibujar. */
export const conDibujo = (x: Plano): boolean => x.accion !== 'cartel';
/** Un corte de menos de medio segundo no necesita clip: el montaje ya mueve su dibujo con cámara y efectos. */
export const conClip = (x: Plano): boolean => x.dur >= FPS / 2 && conDibujo(x) && x.accion !== 'impacto';
