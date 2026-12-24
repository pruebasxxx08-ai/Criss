// Nombres en español de todo lo que se puede elegir en la app.
import type { Accion, Arma, Atuendo, Camara, Complexion, Efecto, Eje, Elemento, Encuadre, Extra, Hora, Marca, Mirada, Montaje, Peinado, Sonido, TipoFondo, Tono } from '../nucleo/tipos';

export const ESTACIONES = [
  { id: 0, nombre: 'Duelo', que: 'Quién pelea y cómo quieres el video' },
  { id: 1, nombre: 'Poder', que: 'La escala de poder decide quién gana' },
  { id: 2, nombre: 'Guion', que: 'La pelea escrita plano a plano' },
  { id: 3, nombre: 'Personajes', que: 'Cómo son los dos luchadores' },
  { id: 4, nombre: 'Imágenes', que: 'Cada plano, dibujado en anime' },
  { id: 5, nombre: 'Videos', que: 'Cada dibujo se pone en movimiento' },
  { id: 6, nombre: 'Montaje', que: 'Fotograma a fotograma, con sonido' },
] as const;

export const EJE: Record<Eje, string> = { fuerza: 'Fuerza', velocidad: 'Velocidad', resistencia: 'Aguante', tecnica: 'Técnica', energia: 'Energía', estrategia: 'Estrategia' };
export const ACCION: Record<Accion, string> = { paisaje: 'Paisaje', presentacion: 'Presentación', mirada: 'Mirada', guardia: 'Guardia', carga: 'Carga de energía', carrera: 'Carrera', choque: 'Choque', punetazo: 'Puñetazo', patada: 'Patada', gancho: 'Gancho', rafaga: 'Ráfaga de golpes', tajo: 'Tajo', bloqueo: 'Bloqueo', esquiva: 'Esquiva', vuelo: 'Sale volando', energia: 'Disparo de energía', explosion: 'Explosión', aire: 'Golpe en el aire', caida: 'Caída', tecnica: 'Técnica especial', dialogo: 'Diálogo', final: 'Final', detalle: 'Detalle del cuerpo o del arma', impacto: 'Dibujo de impacto', cartel: 'Cartel en negro' };
export const ENCUADRE: Record<Encuadre, string> = { general: 'General', entero: 'Cuerpo entero', medio: 'Plano medio', primer: 'Primer plano', detalle: 'Detalle', picado: 'Desde arriba', contrapicado: 'Desde abajo', holandes: 'Inclinado', hombro: 'Sobre el hombro' };
export const CAMARA: Record<Camara, string> = { fija: 'Fija', empuje: 'Se acerca', alejar: 'Se aleja', paneo_izq: 'Barrido a la izquierda', paneo_der: 'Barrido a la derecha', subir: 'Sube', orbita: 'Gira alrededor', seguir: 'Sigue al luchador', temblor: 'Tiembla' };
export const EFECTO: Record<Efecto, string> = { velocidad: 'Líneas de velocidad', foco: 'Líneas de foco', impacto: 'Fotograma de impacto', destello: 'Destello', temblor: 'Temblor', aura: 'Aura', chispas: 'Chispas', polvo: 'Polvo', escombros: 'Escombros', onda: 'Onda expansiva', lluvia: 'Lluvia', brasas: 'Brasas', negativo: 'Negativo', lento: 'Cámara lenta', remate: 'Tanda de impactos' };
export const TONO: Record<Tono, string> = { normal: 'Normal', noche: 'Noche azul', rojo: 'Rojo de furia', recuerdo: 'Recuerdo en sepia', dorado: 'Dorado de final' };
export const SONIDO: Record<Sonido, string> = { golpe: 'Golpe', golpe_fuerte: 'Golpe fuerte', explosion: 'Explosión', espada: 'Filo', choque_metal: 'Choque de metal', zumbido: 'Zumbido', carga: 'Carga', rayo: 'Trueno', viento: 'Viento', pasos: 'Pasos', derrumbe: 'Derrumbe', latido: 'Latido', disparo: 'Disparo', agua: 'Agua', silencio: 'Silencio antes del golpe' };
export const MARCA: Record<Marca, { nombre: string; que: string }> = {
  impacto: { nombre: 'Impacto', que: 'Blanco y negro, como tinta' }, negativo: { nombre: 'Negativo', que: 'Impacto con los tonos al revés' }, lapiz: { nombre: 'Lápiz', que: 'Solo el trazo, con líneas de foco' }, cruz: { nombre: 'Chispa', que: 'Una cruz de luz sobre negro' },
  rojo: { nombre: 'Rojo', que: 'Tiñe el dibujo de rojo' }, blanco: { nombre: 'Destello', que: 'Fotograma en blanco' }, negro: { nombre: 'Negro', que: 'Fotograma en negro' },
  repetir: { nombre: 'Sostener', que: 'Repite el dibujo anterior' }, quitar: { nombre: 'Quitar', que: 'Este fotograma no sale' },
};
export const COMPLEXION: Record<Complexion, string> = { delgado: 'Hombre delgado', atletico: 'Hombre atlético', musculoso: 'Hombre musculoso', coloso: 'Gigante', femenino: 'Mujer atlética' };
export const PEINADO: Record<Peinado, string> = { puas: 'Púas hacia atrás', melena_puas: 'Melena en púas', corto: 'Corto', revuelto: 'Revuelto', largo: 'Largo', coleta: 'Coleta alta', trenza: 'Trenza', dos_coletas: 'Dos coletas', rapado: 'Rapado', calvo: 'Calvo', cresta: 'Cresta', bob: 'Corte recto', rastas: 'Rastas', mono: 'Moño', flequillo: 'Flequillo', rizado: 'Rizado', asimetrico: 'Asimétrico' };
export const ATUENDO: Record<Atuendo, string> = { artes: 'Artes marciales', abrigo: 'Abrigo largo', uniforme: 'Uniforme', kimono: 'Kimono', armadura: 'Armadura', tirantes: 'Camiseta sin mangas', vendas: 'Torso con vendas', sudadera: 'Sudadera', traje: 'Traje', tunica: 'Túnica' };
export const ARMA: Record<Arma, string> = { ninguna: 'Sin arma', katana: 'Sable largo', espadon: 'Espadón', lanza: 'Lanza', baston: 'Bastón', dagas: 'Dagas', guadana: 'Guadaña', martillo: 'Martillo' };
export const ELEMENTO: Record<Elemento, string> = { fuego: 'Fuego', rayo: 'Rayo', hielo: 'Hielo', viento: 'Viento', agua: 'Agua', tierra: 'Tierra', luz: 'Luz', sombra: 'Sombra', energia: 'Energía', metal: 'Metal' };
export const MIRADA: Record<Mirada, string> = { feroz: 'Feroz', sereno: 'Serena', frio: 'Fría', vivo: 'Viva' };
export const EXTRA: Record<Extra, string> = { cicatriz: 'Cicatriz', barba: 'Barba', bufanda: 'Bufanda', capa: 'Capa', cinta: 'Cinta en la frente', mascara: 'Media máscara', parche: 'Parche', gafas: 'Gafas', cuernos: 'Cuernos', orejas: 'Orejas de animal', marcas: 'Marcas en la piel', vendas: 'Vendas en los brazos', pendientes: 'Pendientes' };
export const FONDO: Record<TipoFondo, string> = { cantera: 'Cantera', ciudad: 'Ciudad', bosque: 'Bosque', desierto: 'Desierto', templo: 'Templo', cielo: 'Cielo', mar: 'Mar', nieve: 'Nieve', volcan: 'Volcán', estadio: 'Estadio', ruinas: 'Ruinas', pradera: 'Pradera' };
export const HORA: Record<Hora, string> = { amanecer: 'Amanecer', dia: 'Día', atardecer: 'Atardecer', noche: 'Noche', tormenta: 'Tormenta' };
export const MUSICA: Record<Montaje['musica'], { nombre: string; que: string }> = { taiko: { nombre: 'Tambores', que: 'Tambores grandes, cuerda y metal' }, electrica: { nombre: 'Eléctrica', que: 'Batería rápida y guitarras' }, tension: { nombre: 'Tensión', que: 'Lenta, grave y oscura' }, ninguna: { nombre: 'Sin música', que: 'Solo los golpes' } };
export const DURACIONES = [30, 60, 90, 120] as const;
