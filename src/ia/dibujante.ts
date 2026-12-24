// El Dibujante: convierte cada plano en una orden de dibujo anime y vigila que los personajes no cambien.
// Las órdenes se arman con piezas fijas, así los dos luchadores salen iguales en toda la pelea.
import { type Accion, type Camara, type Encuadre, type Estilo, type Hora, type Luchador, type Plano, type Proyecto, type Sonido, type Tono, FPS } from '../nucleo/tipos';
import { numero, texto } from '../nucleo/util';
import { obj } from '../nucleo/validar';
import { type Pedido, pedirDatos } from './claude';
import { sinNombres } from './nombres';

export const ESTILO: Record<Estilo, { nombre: string; que: string; en: string; video: string }> = {
  tv: { nombre: 'Serie de TV', que: 'Línea limpia y color plano, como un gran episodio de pelea.', en: 'Hand-drawn 2D anime key frame from a big-budget TV fight episode. Crisp black ink outlines with varied line weight, flat cel shading with one hard shadow tone, saturated colors, painted background, strong rim light.', video: '2D hand-drawn TV anime, cel shaded, animated on twos' },
  cine: { nombre: 'Película', que: 'Luz de cine, fondos pintados y mucho detalle.', en: 'Hand-drawn 2D anime film key frame. Fine clean linework, refined cel shading with two shadow tones, lush painted background, cinematic lighting, atmospheric depth, subtle film grain.', video: '2D hand-drawn anime film, rich painted backgrounds, fluid key animation' },
  retro: { nombre: 'Años 90', que: 'Celuloide, grano y colores cálidos de cinta.', en: 'Original 1990s cel-animation look. Hand-painted cels over gouache background, thick confident ink outlines, warm slightly faded colors, visible film grain, soft halation on bright areas.', video: '1990s hand-painted cel animation, film grain, limited animation with strong poses' },
  tinta: { nombre: 'Tinta', que: 'Pincel, manchas y casi sin color.', en: 'Anime key frame drawn with expressive brush and ink. Black ink strokes, dry-brush texture, splashes of ink, near-monochrome palette with one accent color per fighter, plenty of negative space.', video: '2D ink-brush anime, expressive smears, brush-stroke trails' },
  oscuro: { nombre: 'Oscuro', que: 'Sombras duras, noche y tensión.', en: 'Hand-drawn 2D dark-fantasy anime key frame. Heavy black shadows, high contrast, sharp ink lines, desaturated palette broken by the glow of the fighters, moody backlight, dust and embers in the air.', video: '2D dark anime, heavy shadows, glowing accents, animated on twos' },
};
const ENC: Record<Encuadre, string> = { general: 'Extreme wide shot, small figures in a huge place', entero: 'Full-body shot of both fighters', medio: 'Medium shot from the waist up', primer: 'Close-up on the face', detalle: 'Extreme close-up on the eyes', picado: 'High-angle shot looking down', contrapicado: 'Low-angle shot from the ground looking up, strong foreshortening', holandes: 'Tilted dutch angle, dynamic diagonal composition', hombro: 'Over-the-shoulder shot' };
const CAM: Record<Camara, string> = { fija: 'locked camera', empuje: 'fast push-in', alejar: 'quick pull-back that reveals the scale', paneo_izq: 'whip pan to the left', paneo_der: 'whip pan to the right', subir: 'camera rises from the ground', orbita: 'camera orbits around the fighters', seguir: 'camera tracks the fighter at full speed', temblor: 'handheld shake that peaks at the hit' };
const HORA: Record<Hora, string> = { amanecer: 'early dawn light', dia: 'clear daylight', atardecer: 'golden dusk light', noche: 'night, moonlight and glow', tormenta: 'storm light, dark clouds, wind and rain' };
const SON: Record<Sonido, string> = { golpe: 'punches', golpe_fuerte: 'a heavy bass hit', explosion: 'an explosion', espada: 'a blade cutting the air', choque_metal: 'metal clashing', zumbido: 'an energy hum', carga: 'energy building up', rayo: 'crackling thunder', viento: 'rushing wind', pasos: 'fast footsteps', derrumbe: 'crumbling rock', latido: 'a heartbeat', disparo: 'an energy blast', agua: 'splashing water', silencio: 'near silence' };
/** Qué personajes salen de verdad en cada acción. */
const SOLO: Partial<Record<Accion, 'quien' | 'rival'>> = { presentacion: 'quien', mirada: 'quien', detalle: 'quien', carga: 'quien', carrera: 'quien', vuelo: 'rival', caida: 'rival' };
export function enPantalla(x: Plano): ('A' | 'B')[] {
  if (x.accion === 'cartel') return [];
  if (x.accion === 'dialogo') return [x.dialogo && x.dialogo.quien !== 'narrador' ? x.dialogo.quien : x.quien];
  const s = SOLO[x.accion]; if (!s) return ['A', 'B'];
  return [s === 'quien' ? x.quien : x.quien === 'A' ? 'B' : 'A'];
}
const SIN = 'No text, no letters, no captions, no speech bubbles, no logo, no watermark, no comic panels, no border, no extra characters, correct hands and limbs.';
const TONO: Record<Tono, string> = {
  normal: '', noche: 'Color of the whole picture: cold night blue with deep shadows and one single small warm accent.', rojo: 'Color of the whole picture: only black and burning red, hard shadows, no other hue.',
  recuerdo: 'It is a memory: sepia ink wash on old paper, rough brush lines, almost no color, edges fading to blank paper.', dorado: 'Color of the whole picture: low golden sun, long soft shadows, dust floating in the light, quiet mood.',
};
/** Dibujos de impacto: pura tinta. Cada plano usa siempre el mismo de estos acabados. */
const TINTA = ['Solid black ink silhouettes on pure white paper, dry brush texture, thick strokes radiating from the point of contact.', 'Scratchy white lines on a pure black background, the figures drawn only by their edges.', 'Raw pencil key drawing on white paper, loose construction lines, dense radial speed lines, no shading.', 'Black ink and one flat burst of red on white paper, ink splatter flying toward the viewer.'];
const deTinta = (id: string): string => { let n = 0; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0; return TINTA[n % TINTA.length]!; };
const punto = (s: string): string => { const t = s.trim(); return !t || /[.!?]$/.test(t) ? t : t + '.'; };

const QUIETAS: ReadonlySet<Accion> = new Set<Accion>(['paisaje', 'presentacion', 'mirada', 'guardia', 'dialogo', 'final', 'detalle']);
/** Orden para el dibujo de un plano. `refs` dice qué fichas acompañan a la orden y en qué orden. */
export type Ref = 'A' | 'B' | 'anterior' | 'boceto';
const PAPEL: Record<Ref, string> = { A: 'the character sheet of fighter A', B: 'the character sheet of fighter B', anterior: 'the previous shot: keep its light and place', boceto: 'a rough pose sketch: copy only its composition, camera angle and poses, never its drawing style or flat colors' };
export function ordenImagen(p: Proyecto, x: Plano, refs: Ref[] = []): string {
  if (x.accion === 'cartel') return '';
  if (x.accion === 'impacto') return [`Hand-drawn anime impact frame, one single full-screen drawing, extreme contrast. ${deTinta(x.id)}`, punto(x.imagenEn || x.descripcion), ...(['A', 'B'] as const).map((l) => `Shape of fighter ${l}: ${punto(p.luchadores![l === 'A' ? 0 : 1].aspectoEn)}`), 'No background, no scenery, no color fills, violent diagonal composition.', SIN].join('\n');
  const ls = p.luchadores!, e = p.escenario!, en = enPantalla(x), quien = (l: 'A' | 'B') => ls[l === 'A' ? 0 : 1], s = ESTILO[p.ajustes.estilo];
  const fichas = refs.length ? `Reference images: ${refs.map((r, i) => `image ${i + 1} is ${PAPEL[r]}`).join('; ')}.${refs.some((r) => r === 'A' || r === 'B') ? ' Copy face, hair, outfit and colors exactly from the character sheets.' : ''}` : '';
  return [
    s.en, `${x.accion === 'detalle' ? 'Extreme macro close-up, one single detail fills the frame, no face' : ENC[x.encuadre]}. ${punto(x.imagenEn || x.descripcion)}`,
    ...en.map((l) => `Fighter ${l}: ${punto(quien(l).aspectoEn)}`),
    en.length === 2 ? 'Fighter A is on the left side of the frame, fighter B on the right side.' : 'Only this one fighter is in the frame.',
    `Place: ${punto(e.en || e.descripcion)} ${HORA[e.hora]}.`, TONO[x.tono ?? 'normal'], fichas,
    QUIETAS.has(x.accion) ? 'Quiet frame full of tension, strong composition, light with a clear direction.' : 'Extreme dynamic pose, clear silhouette, motion lines and debris in depth. The frame shows the instant before the strongest moment.', SIN,
  ].filter(Boolean).join('\n');
}
export function ordenFicha(p: Proyecto, l: Luchador, guia = false): string {
  return [ESTILO[p.ajustes.estilo].en, `Character design sheet of one single original fighter, shown three times side by side at the same scale: front view, three-quarter view and back view, full body, standing in a neutral pose, plus one large head close-up on the right.`, `Design: ${punto(l.aspectoEn)}`, guia ? 'The reference image is a simple design guide made by the author: keep its hair shape, outfit pieces and color placement, and redraw everything in a refined professional anime style.' : '', l.aspecto.arma !== 'ninguna' ? 'Empty hands in every view. The weapon is drawn once on its own, upright, beside the figures.' : '', 'Same face, hair, outfit and colors in every view. Plain light grey background, even light, no scenery, no effects.', 'No text, no letters, no labels, no logo, no watermark, no color swatches.'].filter(Boolean).join('\n');
}
/** Orden de movimiento: parte de la imagen del plano y cuenta qué pasa, segundo a segundo. */
export function ordenVideo(p: Proyecto, x: Plano, seg: number, op: { sonido: boolean; final: boolean }): string {
  if (x.accion === 'cartel') return '';
  const s = ESTILO[p.ajustes.estilo], k = seg / (x.dur / FPS), g = x.golpe >= 0 ? (x.golpe / FPS) * Math.min(k, 1.6) : -1, r = (n: number) => String(Math.round(n * 10) / 10);
  const ritmo = g >= 0 ? `Timing: 0-${r(Math.max(0.3, g - 0.3))}s anticipation; at ${r(g)}s the hit lands with one white impact frame and a two-frame freeze; then a fast reaction with debris and a settling pose until ${r(seg)}s.` : `Timing: one continuous action over ${r(seg)}s, with hair, cloth and light always moving.`;
  const son = op.sonido ? `Sound: ${x.sonidos.filter((q) => q !== 'silencio').map((q) => SON[q]).join(', ') || 'wind and cloth'}. No music, no voices, no narration.` : 'No sound.';
  return [`${s.video}. Start exactly from the first frame and keep the same characters, outfits, colors and line style.`, punto(x.videoEn || x.imagenEn || x.descripcion), `Camera: ${CAM[x.camara]}.`, ritmo, op.final ? 'End exactly on the last frame.' : 'One single shot, no cuts.', 'Snappy key poses, smear frames on fast moves, strong follow-through, speed lines. It must look drawn by hand, not like 3D.', son, 'No burned-in subtitles, no text, clean frame.'].join(' ');
}
/** Orden de movimiento para el animador del taller gratis: corta, sin sonido y con las notas que ese modelo espera al final. */
export function ordenMovimiento(p: Proyecto, x: Plano, motor: 'anime' | 'rapido', fuerte: boolean): string {
  const g = x.golpe >= 0 ? x.golpe / x.dur : -1, ritmo = g < 0 ? 'One continuous action; hair, cloth and light never stop moving.' : `Quick wind-up, ${g < 0.45 ? 'the hit lands early' : 'the hit lands past the middle'} with a white flash, then a hard recoil with flying debris.`;
  return [`${ESTILO[p.ajustes.estilo].video}. ${punto(x.videoEn || x.imagenEn || x.descripcion)}`, `Camera: ${CAM[x.camara]}.`, ritmo, 'Same characters, outfits and colors in every frame. Snappy key poses, smear frames, speed lines, strong follow-through. One single shot.', motor === 'anime' ? `aesthetic score: 5.5. motion score: ${fuerte ? '4.0' : '3.0'}. There is no text in the video.` : 'No text.'].join(' ');
}

export interface Revision { nota: number; texto: string; arreglo: string }
/** Mira una imagen terminada y la compara con las fichas. */
export async function revisar(p: Proyecto, x: Plano, imagen: Blob, fichas: { lado: 'A' | 'B'; blob: Blob }[], o: Pedido): Promise<Revision> {
  const en = enPantalla(x), ls = p.luchadores!, usa = fichas.filter((f) => en.includes(f.lado));
  const { datos } = await pedirDatos(`Revisas un dibujo de una pelea de anime antes de animarlo. La primera imagen es el dibujo.${usa.map((f, i) => ` La imagen ${i + 2} es la ficha del luchador ${f.lado}.`).join('')}

El plano: ${x.titulo}. ${x.descripcion}
Encuadre: ${x.encuadre}. Acción de ${x.quien}: ${x.accion}.
${en.map((l) => `Luchador ${l}: ${ls[l === 'A' ? 0 : 1].aspectoEn}`).join('\n')}

Comprueba, por este orden: que cada luchador tenga su pelo, su ropa y sus colores; que la acción se entienda; que manos, brazos y piernas estén bien; que no haya letras ni personajes de más; que parezca un dibujo de anime con fuerza.

Devuelve solo este JSON:
{"nota": de 0 a 10,"texto":"qué está bien y qué falla, en dos frases sencillas en español","arreglo":"what to change in the drawing prompt, in English, 10 to 35 words; empty if the score is 8 or more"}`, (v) => { const r = obj(v); if (r.nota === undefined) throw new Error('sin nota'); return { nota: Math.round(numero(r.nota, 0, 10, 5) * 10) / 10, texto: texto(r.texto, 500), arreglo: texto(r.arreglo, 400) }; }, { ...o, imagenes: [imagen, ...usa.map((f) => f.blob)] });
  return datos;
}
/** Cambia la orden de dibujo según lo que pida la persona («que esté más de cerca», «con lluvia»…). */
export async function cambiarDibujo(p: Proyecto, x: Plano, peticion: string, o: Pedido): Promise<{ imagen: string; movimiento: string }> {
  const { datos } = await pedirDatos(`Eres el dibujante jefe de una pelea de anime original. Ajusta las instrucciones de un plano según lo que pide la persona.

Plano: ${x.titulo}. ${x.descripcion}
Instrucción de dibujo actual: ${x.imagenEn}
Instrucción de movimiento actual: ${x.videoEn}
Lugar: ${p.escenario!.en}
Petición: «${sinNombres(p, peticion.slice(0, 600))}»

Reglas: escribe en inglés; llama a los luchadores "fighter A" (izquierda) y "fighter B" (derecha); no repitas su ropa; describe pose, expresión, ángulo, luz y lo que vuela por el aire; de 35 a 70 palabras cada una. Personajes, poses y técnicas originales.

Devuelve solo este JSON:
{"imagen":"","movimiento":""}`, (v) => { const r = obj(v), im = texto(r.imagen, 1400); if (!im) throw new Error('vacío'); return { imagen: im, movimiento: texto(r.movimiento, 1200, x.videoEn) }; }, { nivel: 'default', ...o });
  return datos;
}
