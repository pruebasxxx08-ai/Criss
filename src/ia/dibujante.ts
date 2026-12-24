// El Dibujante: convierte cada plano en una orden de dibujo anime y vigila que los personajes no cambien.
// Las órdenes se arman con piezas fijas, así los dos luchadores salen iguales en toda la pelea.
import { type Accion, type Camara, type Encuadre, type Estilo, type Hora, type Luchador, type Plano, type Proyecto, type Sonido, type Tono, FPS } from '../nucleo/tipos';
import { numero, texto } from '../nucleo/util';
import { obj } from '../nucleo/validar';
import { type Pedido, pedirDatos } from './claude';
import { sinNombres } from './nombres';

export const ESTILO: Record<Estilo, { nombre: string; que: string; en: string; video: string }> = {
  tv: { nombre: 'Serie de TV', que: 'Línea limpia y color plano, como un gran episodio de pelea.', en: 'Frame from a modern Japanese TV anime, sakuga quality. Thin clean dark linework, refined cel shading with crisp shadow shapes, luminous color grading, glowing bloom around energy and light, sharp expressive eyes, detailed hand-painted background with atmospheric depth.', video: '2D hand-drawn TV anime, cel shaded, animated on twos' },
  cine: { nombre: 'Película', que: 'Luz de cine, fondos pintados y mucho detalle.', en: 'Frame from a Japanese anime feature film. Very fine clean linework, refined cel shading with two shadow tones, lush painted background full of detail, cinematic light with long soft rays, atmospheric depth, subtle film grain.', video: '2D hand-drawn anime film, rich painted backgrounds, fluid key animation' },
  retro: { nombre: 'Años 90', que: 'Celuloide, grano y colores cálidos de cinta.', en: 'Original 1990s cel-animation look. Hand-painted cels over gouache background, thick confident ink outlines, warm slightly faded colors, visible film grain, soft halation on bright areas.', video: '1990s hand-painted cel animation, film grain, limited animation with strong poses' },
  tinta: { nombre: 'Tinta', que: 'Pincel, manchas y casi sin color.', en: 'Anime key frame drawn with expressive brush and ink. Black ink strokes, dry-brush texture, splashes of ink, near-monochrome palette with one accent color per fighter, plenty of negative space.', video: '2D ink-brush anime, expressive smears, brush-stroke trails' },
  oscuro: { nombre: 'Oscuro', que: 'Sombras duras, noche y tensión.', en: 'Hand-drawn 2D dark-fantasy anime key frame. Heavy black shadows, high contrast, sharp ink lines, desaturated palette broken by the glow of the fighters, moody backlight, dust and embers in the air.', video: '2D dark anime, heavy shadows, glowing accents, animated on twos' },
};
const ENC: Record<Encuadre, string> = { general: 'Extreme wide shot of a huge place', entero: 'Full-body shot', medio: 'Medium shot', primer: 'Close-up on the face', detalle: 'Extreme close-up on the eyes', picado: 'High-angle shot looking down', contrapicado: 'Low-angle shot from the ground looking up, strong foreshortening', holandes: 'Tilted dutch angle, dynamic diagonal composition', hombro: 'Over-the-shoulder shot' };
const CAM: Record<Camara, string> = { fija: 'locked camera', empuje: 'fast push-in', alejar: 'quick pull-back that shows the scale', paneo_izq: 'whip pan to the left', paneo_der: 'whip pan to the right', subir: 'rising from the ground', orbita: 'orbiting around the action', seguir: 'tracking at full speed', temblor: 'handheld shake that peaks at the hit' };
/** En un plano quieto la cámara también se calma. */
const CAM_QUIETA: Partial<Record<Camara, string>> = { empuje: 'very slow push-in', alejar: 'slow pull-back', paneo_izq: 'slow pan to the left', paneo_der: 'slow pan to the right', seguir: 'slow tracking move', temblor: 'slight handheld sway' };
const camara = (x: Plano): string => (QUIETAS.has(x.accion) && CAM_QUIETA[x.camara]) || CAM[x.camara];
const HORA: Record<Hora, string> = { amanecer: 'early dawn light', dia: 'clear daylight', atardecer: 'golden dusk light', noche: 'night, moonlight and glow', tormenta: 'storm light, dark clouds, wind and rain' };
const SON: Record<Sonido, string> = { golpe: 'punches', golpe_fuerte: 'a heavy bass hit', explosion: 'an explosion', espada: 'a blade cutting the air', choque_metal: 'metal clashing', zumbido: 'an energy hum', carga: 'energy building up', rayo: 'crackling thunder', viento: 'rushing wind', pasos: 'fast footsteps', derrumbe: 'crumbling rock', latido: 'a heartbeat', disparo: 'an energy blast', agua: 'splashing water', silencio: 'near silence' };
/** Qué personajes salen de verdad en cada acción. */
const SOLO: Partial<Record<Accion, 'quien' | 'rival'>> = { presentacion: 'quien', mirada: 'quien', detalle: 'quien', carga: 'quien', carrera: 'quien', vuelo: 'rival', caida: 'rival' };
/** Aquí el texto habla a menudo del otro («hacia el rival») sin que salga: solo cuenta si lo nombra por su letra. */
const UNO: ReadonlySet<Accion> = new Set<Accion>([...(Object.keys(SOLO) as Accion[]), 'dialogo', 'tecnica', 'energia']);
/** Otras formas de decir que el segundo luchador también está en el cuadro. */
const OTRO = /\b(?:rival|opponent|enemy|foe|other fighter|both fighters|two fighters)\b/i;
export function enPantalla(x: Plano): ('A' | 'B')[] {
  if (x.accion === 'cartel') return [];
  // Manda lo que dice el dibujo: si nombra a uno, sale ese. Un paisaje sin nadie se queda vacío.
  const dichos = (['A', 'B'] as const).filter((l) => new RegExp(`\\bfighter ${l}\\b`, 'i').test(x.imagenEn)); if (dichos.length) return dichos.length === 1 && !UNO.has(x.accion) && OTRO.test(x.imagenEn) ? ['A', 'B'] : [...dichos];
  // En una explosión sin nombres, las siluetas que cite el texto ya son los luchadores: con sus fichas saldrían dos veces.
  if (x.accion === 'explosion' && x.imagenEn && !OTRO.test(x.imagenEn)) return [];
  if (x.accion === 'paisaje') return !x.imagenEn || /\b(two|both|figures|fighters|silhouettes|rivals)\b/i.test(x.imagenEn) ? ['A', 'B'] : [];
  if (x.accion === 'dialogo') return [x.dialogo && x.dialogo.quien !== 'narrador' ? x.dialogo.quien : x.quien];
  const s = SOLO[x.accion]; if (!s) return ['A', 'B'];
  return [s === 'quien' ? x.quien : x.quien === 'A' ? 'B' : 'A'];
}
/** El boceto dibuja a quien sale normalmente en esa acción. Si el texto enseña a uno solo, el boceto de los dos llevaría la contraria. */
export const cuadraBoceto = (x: Plano): boolean => enPantalla(x).length === enPantalla({ ...x, imagenEn: '' }).length;
const SIN = 'Clean picture: no text, no captions, no logo, no panels, no border.';
/** Cuánto del personaje entra en el cuadro. Decide qué se describe de él y qué parte de su ficha se copia:
 *  con la ficha entera delante, un plano de ojos acaba con el cuerpo dibujado encima. */
export type Vista = 'cuerpo' | 'cara' | 'ojos' | 'pieza';
export const vistaDe = (x: Plano): Vista => (x.accion === 'detalle' ? 'pieza' : enPantalla(x).length !== 1 ? 'cuerpo' : x.encuadre === 'detalle' ? 'ojos' : x.encuadre === 'primer' ? 'cara' : 'cuerpo');
/** Con los dos en el cuadro, «de cerca» es el golpe, no una cara. */
const ENC_DOS: Partial<Record<Encuadre, string>> = { general: 'Extreme wide shot, small figures in a huge place', entero: 'Full-body shot of both fighters', primer: 'Tight close shot of the two fighters, cropped at the chest', detalle: 'Extreme close shot of the point where the two fighters touch' };
const LLENA: Record<Vista, string> = {
  cuerpo: '', ojos: 'Only the eyes, the eyebrows and the bridge of the nose fill the whole wide frame, from edge to edge. No body, no second figure.',
  cara: 'The face fills the frame from the hair to the chin, the shoulders are barely visible. No full body.', pieza: 'That single detail fills the whole frame, nothing else is visible. No face, no full body.',
};
const trozos = (s: string): string[] => s.replace(/[.;]/g, ',').split(',').map((t) => t.trim()).filter(Boolean);
/** Palabras que no dicen de qué pieza se habla: colores, tamaños y enlaces. */
const VAGAS = /^(with|from|dark|long|pale|ligh|deep|brig|warm|cold|figh|arou|abou|oran|whit|blac|blue|gree|crea|gold|silv|yell|purp|viol|teal|indi|copp|bron|crim|scar|ivor|grey|gray|larg|smal|shor|thin|thic|heav|huge|open|clos|slow|glow|burn|half|left|righ|fron|back|very|carr|their)/;
const raices = (s: string): Set<string> => new Set((s.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !VAGAS.test(w)).map((w) => w.slice(0, 4)));
const DE_CARA = /\b(hair\w*|haired|eyes?|eyed|skin\w*|beard\w*|m(o)?ustache|stubble|scar\w*|\w*brows?|face|head|bald|braids?|ponytails?|bangs|fringe|masks?|glasses|goggles|freckles|tattoo\w*|ears?|horns?|hood\w*|earrings?|fangs|lips|woman|man|person|years|twenties|thirties|forties|fifties|sixties)\b/i;
/** Una mano se reconoce por lo que lleva puesto: vendas, guantes o brazaletes, los nombre o no el guion. */
const MANO = /\b(hands?|fists?|fingers?|knuckles|palms?|grip|wrists?|forearms?)\b/i;
/** Un «detalle» de una mano enseña una sola: sin decirlo salen las dos. */
const VARIAS = /\b(two|both|each|pair of) (\w+ )?(hands|fists)\b|\bhands\b|\bfists\b/i;
/** Solo lo que se ve en ese cuadro: nombrar las botas en un plano de ojos hace que aparezcan las botas. */
function loQueSeVe(aspecto: string, v: Vista, plano: string): string {
  if (v === 'cuerpo') return aspecto; const l = trozos(aspecto);
  if (v !== 'pieza') return l.filter((t) => DE_CARA.test(t)).join(', ') || aspecto; const de = raices(plano);
  const mano = MANO.test(plano), suyo = (t: string): boolean => mano && /\b(forearms?|wrists?|fists?|hands?|knuckles|gloves?|gauntlets?|bracers?)\b/i.test(t);
  return l.filter((t) => /\bskin/i.test(t) || suyo(t) || [...raices(t)].some((r) => de.has(r))).join(', ');
}
const TONO: Record<Tono, string> = {
  normal: '', noche: 'Color of the whole picture: cold night blue with deep shadows and one single small warm accent.', rojo: 'Color of the whole picture: only black and burning red, hard shadows, no other hue.',
  recuerdo: '', dorado: 'Color of the whole picture: low golden sun, long soft shadows, dust floating in the light, quiet mood.',
};
const CIELO = /\b(sky|skies|sun|sunlight|sunset|sunrise|dusk|dawn|daylight|moon|moonlight|stars|clouds)\b/i;
/** El lugar, con su hora. De noche o en rojo manda el color del plano: el cielo del lugar se calla, o salen los dos mezclados. */
function lugar(p: Proyecto, tono: Tono = 'normal'): string {
  const e = p.escenario!, t = e.en || e.descripcion; if (tono !== 'noche' && tono !== 'rojo') return `Place: ${punto(t)} ${HORA[e.hora]}.`;
  const l = t.replace(/\s+(?:at|in the|under the|by|before|after) (?:dusk|dawn|sunset|sunrise|night|noon|morning|evening|daylight)\b/gi, '').split(',').map((q) => q.trim()).filter((q, i) => q && (!i || !CIELO.test(q)));
  return `Place: ${punto(l.join(', '))}${tono === 'noche' ? ` ${HORA.noche}.` : ''}`;
}
/** Un recuerdo cambia de acabado entero: con el estilo normal delante, el sepia pierde y sale a todo color. */
const RECUERDO = 'Memory scene from a Japanese anime, the whole picture in monochrome sepia: brown ink wash on old cream paper, rough brush lines, only brown and cream tones, the scene fills the whole frame.';
/** Dibujos de impacto: pura tinta. Cada plano usa siempre el mismo de estos acabados: papel, cómo salen las figuras y qué colores hay. */
const TINTA = [
  { papel: 'Pure black ink on blank white paper, dry brush texture, thick black strokes radiating from the point of contact.', figura: 'a solid black silhouette with no inner detail', solo: 'Strictly black and white' },
  { papel: 'Blank pitch-black background, scratchy white lines, white streaks radiating from the point of contact.', figura: 'a black shape drawn only by its thin white outline', solo: 'Strictly black and white' },
  { papel: 'Raw graphite pencil key drawing on blank white paper, loose construction lines, dense radial speed lines.', figura: 'a rough uncolored pencil outline', solo: 'Strictly grey pencil on white' },
  { papel: 'Pure black ink on blank white paper with one flat burst of pure red behind the point of contact, ink splatter flying toward the viewer.', figura: 'a solid black silhouette with no inner detail', solo: 'Strictly black, white and one pure red' },
] as const;
const deTinta = (id: string): (typeof TINTA)[number] => { let n = 2166136261; for (const c of id) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0; return TINTA[(n >>> 7) % TINTA.length]!; };
const COLOR = /\b(?:(?:very|pale|light|dark|deep|bright|warm|cold|soft|burning)[ -])*(red|orange|yellow|green|blue|purple|violet|pink|brown|black|white|gr[ea]y|silver|gold(?:en)?|teal|cyan|turquoise|ivory|cream|beige|tan|indigo|navy|crimson|scarlet|maroon|burgundy|copper|bronze|amber|olive|moss|emerald|jade|mint|lime|magenta|lavender|lilac|plum|rust|ochre|mustard|charcoal|slate|coral|salmon|khaki|azure|cobalt|sapphire|ruby|ash|sand|steel|chestnut|platinum|blond(?:e)?)(?:-(?:red|orange|yellow|green|blue|purple|violet|pink|brown|black|white|gr[ea]y|colou?red|toned))?\b(?! (?:band|ring)s?\b)/gi;
/** Lo que no cambia el contorno: detalles de la piel, del brillo y de la ropa de dentro. */
const SIN_FORMA = /\b(skin|eyes?|eyed|scars?|freckles|glow\w*|lightning|electric\w*|flames?|fires?|energy|aura|sparks?|embers?|buckle|belt|sash|tattoo\w*|lips|trim|top|shirt|t-shirt|vest|chest|torso|bandag\w*|wraps?|gloves?)\b/i;
/** De un aspecto, lo que se reconoce a contraluz. Nombrar los colores en un dibujo de tinta hace que lo pinte entero. */
export function soloForma(aspecto: string): string {
  const ropa = (t: string): string => t.replace(/ (?:over|with [\w-]+(?: [\w-]+)? trim)\b.*$/i, '').replace(/ open (?:at|down|in) the front$/i, '');
  return trozos(aspecto).map(ropa).filter((t) => !SIN_FORMA.test(t)).map((t) => t.replace(COLOR, '').replace(/\s+-|-\s+/g, ' ').replace(/\s+/g, ' ').trim()).filter((t) => /[a-z]{3}/i.test(t)).join(', ');
}
const punto = (s: string): string => { const t = s.trim(); return !t || /[.!?]$/.test(t) ? t : t + '.'; };

const QUIETAS: ReadonlySet<Accion> = new Set<Accion>(['paisaje', 'presentacion', 'mirada', 'guardia', 'dialogo', 'final', 'detalle']);
/** Orden para el dibujo de un plano. `refs` dice qué imágenes acompañan a la orden y en qué orden. */
export type Ref = 'A' | 'B' | 'cara A' | 'cara B' | 'anterior' | 'boceto';
const PAPEL: Record<Ref, string> = { A: 'the character sheet of fighter A', B: 'the character sheet of fighter B', 'cara A': 'the face of fighter A', 'cara B': 'the face of fighter B', anterior: 'the previous shot: keep its light and place', boceto: 'a rough pose sketch: copy only its composition, camera angle and poses, never its drawing style or flat colors' };
/** Detalles tan pequeños que en un plano con los dos solo gastan palabras. */
const MENUDO = /\b(scars?|buckle|earrings?|freckles|rings?|lips|nails)\b/i;
/** Un golpe entre dos. Si la orden empieza por el estilo y los presenta como «fighter A» y «fighter B», el modelo los pone de frente
 *  juntando los puños, pida lo que pida. La acción va primero, cada uno por su aspecto, y el estilo al final. */
function ordenDeDos(p: Proyecto, x: Plano, refs: Ref[], marco: string, que: string): string {
  const ls = p.luchadores!, n = porAspecto(ls), quieta = QUIETAS.has(x.accion), memoria = x.tono === 'recuerdo', [marca, ...trazo] = memoria ? [RECUERDO] : ESTILO[p.ajustes.estilo].en.split(/(?<=\.) /);
  const foto = (r: Ref): number => refs.indexOf(r) + 1, el = (l: 'A' | 'B'): string => `the ${n[l].breve}`, arman = (['A', 'B'] as const).filter((l) => ls[l === 'A' ? 0 : 1].aspecto.arma !== 'ninguna');
  return [
    `${marca} ${marco}${mayus(punto(nombrar(ls, que)))}`,
    quieta ? '' : 'Both bodies are caught in the middle of the movement, twisted and off balance, never standing face to face.',
    ...(['A', 'B'] as const).map((l) => { const i = foto(l) || foto(`cara ${l}`); return `${mayus(el(l))}${i ? ` is the one in image ${i}` : ''}: ${punto(trozos(ls[l === 'A' ? 0 : 1].aspectoEn).filter((t) => !MENUDO.test(t)).join(', '))}`; }),
    foto('A') || foto('B') ? 'Copy face, hair, outfit and colors exactly from the character sheets.' : '',
    `${x.accion === 'aire' ? '' : `${mayus(el('A'))} is on the left, ${el('B')} on the right. `}Exactly two people, each with two arms and two legs. ${!arman.length ? 'Bare hands, no weapons.' : arman.length === 2 ? 'Each one has exactly one weapon, no loose blades.' : `Only one weapon in the picture, in the hands of ${el(arman[0]!)}. The hands of ${el(arman[0] === 'A' ? 'B' : 'A')} are empty.`}`,
    memoria ? '' : lugar(p, x.tono), TONO[x.tono ?? 'normal'], ...refs.filter((r) => r === 'anterior' || r === 'boceto').map((r) => `Image ${foto(r)} is ${PAPEL[r]}.`),
    quieta ? 'Quiet frame full of tension, strong composition, light with a clear direction.' : 'Strong foreshortening, clear silhouettes, motion lines and debris flying toward the viewer.', trazo.join(' '), SIN,
  ].filter(Boolean).join('\n');
}
/**
 * Cuando solo se ve a quien recibe el golpe, el puño o la pierna que entra es del otro: sin decirlo sale con la piel
 * de quien está en el cuadro. Va en singular y sin repetir «puños»: en plural aparecen tres.
 */
const ENTRA: ReadonlySet<Accion> = new Set<Accion>(['punetazo', 'patada', 'gancho', 'rafaga', 'bloqueo', 'esquiva']);
function deQuienEntra(ls: [Luchador, Luchador], x: Plano, en: ('A' | 'B')[], que: string): string {
  if (en.length !== 1 || en[0] === x.quien || !ENTRA.has(x.accion) || !/\b(fists?|arms?|forearm|hand|elbow|legs?|knee|foot|boot|kick|punch|blows?)\b/i.test(que)) return '';
  const pierna = /\b(leg|knee|foot|boot|kick)\b/i.test(que), varios = /\b(fists|punches|blows|kicks)\b/i.test(que);
  const l = trozos(ls[x.quien === 'A' ? 0 : 1].aspectoEn).filter((t) => (pierna ? /\b(skin|boots|shoes|sandals|trousers|pants)\b/i : /\b(skin|gloves?|gauntlets?|bracers?|sleeves?)\b/i).test(t) && !/\b(chest|waist|torso|carries|holds|wields|hair|face|sleeveless)\b/i.test(t)); if (!l.length) return '';
  const que2 = pierna ? 'leg' : 'arm';
  return varios ? `The ${que2}s that enter from the edge of the frame belong to somebody else: ${l.join(', ')}.` : `One single ${que2} enters from the edge of the frame and belongs to somebody else: ${l.join(', ')}. No other hands or arms from outside.`;
}
export function ordenImagen(p: Proyecto, x: Plano, refs: Ref[] = []): string {
  if (x.accion === 'cartel') return '';
  if (x.accion === 'impacto') {
    const t = deTinta(x.id), que = x.imagenEn || x.descripcion, en = x.imagenEn && !/\bfighter [AB]\b/i.test(x.imagenEn) && !OTRO.test(x.imagenEn) ? [] : enPantalla({ ...x, accion: 'choque' });
    return [`Anime impact frame, one single flash drawing. ${t.papel}`, punto(que.trim().replace(/^[a-z]/, (l) => l.toUpperCase())), ...en.map((l) => `Fighter ${l} is ${t.figura}: ${punto(soloForma(p.luchadores![l === 'A' ? 0 : 1].aspectoEn))}`), `${t.solo}: no skin color, no clothing color, no gradients, no shading, no background, no scenery. Violent diagonal composition.`, SIN].join('\n');
  }
  const ls = p.luchadores!, e = p.escenario!, s = ESTILO[p.ajustes.estilo], v = vistaDe(x), que = x.imagenEn || x.descripcion, cerca = v !== 'cuerpo';
  const en = enPantalla(x), marco = /^\W*(extreme |low |tight |very )*(macro|close)/i.test(que) ? '' : `${v === 'pieza' ? 'Extreme macro close-up of one detail' : (en.length > 1 && ENC_DOS[x.encuadre]) || ENC[x.encuadre]}. `;
  if (en.length === 2) return ordenDeDos(p, x, refs, marco, que);
  // Sin esta línea aparecen cuchillas sueltas y armas repetidas.
  const arman = en.filter((l) => ls[l === 'A' ? 0 : 1].aspecto.arma !== 'ninguna'), armas = cerca || !en.length ? '' : !arman.length ? 'Bare hands, no weapons.' : `Exactly one weapon, held by fighter ${arman[0]}, no loose blades.`;
  const fichas = refs.length ? `Reference images: ${refs.map((r, i) => `image ${i + 1} is ${PAPEL[r]}`).join('; ')}.${refs.some((r) => /[AB]$/.test(r)) ? ` Copy ${refs.some((r) => r.startsWith('cara')) ? 'face, hair, skin and eye colors' : 'face, hair, outfit and colors'} exactly from ${refs.some((r) => r.startsWith('cara')) ? 'them' : 'the character sheets'}.` : ''}` : '';
  return [
    x.tono === 'recuerdo' ? RECUERDO : s.en, `${marco}${mayus(punto(que))} ${LLENA[v]}${v === 'pieza' && MANO.test(que) && !VARIAS.test(que) ? ' One single hand in the whole picture.' : ''}`.trim(),
    ...en.map((l) => { const d = loQueSeVe(ls[l === 'A' ? 0 : 1].aspectoEn, v, que); return d && `Fighter ${l}: ${punto(d)}`; }),
    cerca || !en.length ? '' : 'Only this one fighter is in the frame, with two arms and two legs.', deQuienEntra(ls, x, en, que), armas,
    cerca ? `Background: soft blur${x.tono === 'recuerdo' ? '.' : `${v === 'cara' ? ` of ${(e.en || e.descripcion).split(/[,.;]/)[0]!.trim()}` : ''}, ${HORA[e.hora]}.`}` : x.tono === 'recuerdo' ? '' : lugar(p, x.tono), TONO[x.tono ?? 'normal'], fichas,
    v === 'pieza' ? '' : !en.length && !QUIETAS.has(x.accion) ? 'Huge scale, strong perspective, debris flying toward the viewer.' : QUIETAS.has(x.accion) ? 'Quiet frame full of tension, strong composition, light with a clear direction.' : 'Extreme dynamic pose, strong foreshortening, clear silhouette, motion lines and debris flying toward the viewer. The frame shows the instant before the strongest moment.', SIN,
  ].filter(Boolean).join('\n');
}
export function ordenFicha(p: Proyecto, l: Luchador, guia = false): string {
  return [ESTILO[p.ajustes.estilo].en, `Character design sheet of one single original fighter, shown three times side by side at the same scale: front view, three-quarter view and back view, full body, standing in a neutral pose, plus one large head close-up on the right.`, `Design: ${punto(l.aspectoEn)}`, guia ? 'The reference image is a simple design guide made by the author: keep its hair shape, outfit pieces and color placement, and redraw everything in a refined professional anime style.' : '', l.aspecto.arma !== 'ninguna' ? 'Empty hands in every view. The weapon is drawn once on its own, upright, beside the figures.' : '', 'Same face, hair, outfit and colors in every view. Plain light grey background, even light, no scenery, no effects.', 'No text, no labels, no logo, no dividing lines, no color swatches.'].filter(Boolean).join('\n');
}
/** Lo que nunca para en un plano quieto. Solo se nombra lo que está a la vista: si la orden de una bota habla de tela, el animador le baja una falda. */
const vivo = (x: Plano): string => { const v = vistaDe(x); return v === 'pieza' || !enPantalla(x).length ? 'the air and the light' : v === 'cuerpo' ? 'hair, cloth and light' : 'hair and light'; };
/** El animador dibuja las comparaciones tal cual: con «a curtain of steam» cae una cortina. Aquí queda solo la cosa. */
const FIGURADO = /\b(?:(?:a|an|the|one|two|some|long|huge|giant|thin|thick|dense|heavy|white|dark|slow)\s+)*(?:curtain|veil|blanket|sheet|carpet|shroud|rain|shower|storm|flood|sea|ocean|forest|swarm)s?\s+of\s+/gi;
export const literal = (t: string): string => t.replace(FIGURADO, '');
/** Orden de movimiento: parte de la imagen del plano y cuenta qué pasa, segundo a segundo. */
export function ordenVideo(p: Proyecto, x: Plano, seg: number, op: { sonido: boolean; final: boolean }): string {
  if (x.accion === 'cartel') return '';
  const s = ESTILO[p.ajustes.estilo], k = seg / (x.dur / FPS), g = x.golpe >= 0 ? (x.golpe / FPS) * Math.min(k, 1.6) : -1, r = (n: number) => String(Math.round(n * 10) / 10);
  const ritmo = g >= 0 ? `Timing: 0-${r(Math.max(0.3, g - 0.3))}s anticipation; at ${r(g)}s the hit lands with one white impact frame and a two-frame freeze; then a fast reaction with debris and a settling pose until ${r(seg)}s.` : `Timing: one continuous action over ${r(seg)}s, with ${vivo(x)} always moving.`;
  const son = op.sonido ? `Sound: ${x.sonidos.filter((q) => q !== 'silencio').map((q) => SON[q]).join(', ') || 'wind and cloth'}. No music, no voices, no narration.` : 'No sound.';
  return [`${s.video}. Start exactly from the first frame and keep the same characters, outfits, colors and line style.`, punto(literal(x.videoEn || x.imagenEn || x.descripcion)), `Camera: ${camara(x)}.`, ritmo, op.final ? 'End exactly on the last frame.' : 'One single shot, no cuts.', 'Snappy key poses, smear frames on fast moves, strong follow-through, speed lines. It must look drawn by hand, not like 3D.', son, 'No burned-in subtitles, no text, clean frame.'].join(' ');
}
/** Cómo nombra el animador a un luchador. No sabe quién es «A»: hay que decirle a quién se ve. */
export function corto(l: Luchador): string {
  const quien = /\b(woman|girl|lady)\b/i.test(l.aspectoEn) ? 'woman' : /\b(man|boy|guy)\b/i.test(l.aspectoEn) ? 'man' : 'fighter';
  const pelo = trozos(l.aspectoEn).find((t) => /\b(hair|bald|shaved|ponytail|mane|braids?|bun|mohawk)\b/i.test(t) && !/\bbeard\b/i.test(t))?.replace(/ (with|on|tied|falling|over) .*$/i, '');
  return !pelo ? quien : /^bald$/i.test(pelo) ? `bald ${quien}` : `${quien} with ${/\b(head|ponytail|mane|braid|bun|mohawk)$/i.test(pelo) && !/^(a|an|one|two) /i.test(pelo) ? 'a ' : ''}${pelo}`;
}
const mayus = (t: string): string => t.replace(/^[a-z]/, (c) => c.toUpperCase());
/** El nombre de cada uno cuando salen los dos: largo la primera vez y breve después. Si el breve no los distingue, siempre el largo. */
function porAspecto(ls: [Luchador, Luchador]): Record<'A' | 'B', { largo: string; breve: string }> {
  let [a, b] = ls.map(corto) as [string, string]; if (a === b) { a += ' on the left'; b += ' on the right'; }
  const [x, y] = [a, b].map((t) => t.split(' with ')[0]!) as [string, string], iguales = x === y;
  return { A: { largo: a, breve: iguales ? a : x }, B: { largo: b, breve: iguales ? b : y } };
}
/** Cambia «fighter A» y «fighter B» por cómo se ven: ni el dibujante ni el animador saben quién es A. */
export function nombrar(ls: [Luchador, Luchador], t: string): string {
  const n = porAspecto(ls), visto = new Set<string>();
  return t.replace(/\b(?:the )?fighter ([AB])\b/gi, (_, l: string) => { const k = l.toUpperCase() as 'A' | 'B', r = visto.has(k) ? n[k].breve : n[k].largo; visto.add(k); return `the ${r}`; });
}
/** Golpes que tocan a alguien. El resto de momentos fuertes (una carga, un rayo, una caída) estalla sin que nadie pegue. */
const TOCAN = new Set<Plano['accion']>(['choque', 'punetazo', 'patada', 'gancho', 'rafaga', 'tajo', 'bloqueo', 'aire']);
/** Orden de movimiento para el taller gratis. El animador obedece a frases completas, con quién se mueve y qué hace su cuerpo;
 *  lo que hable de mantener la pose o de «igual en cada fotograma» lo toma al pie de la letra y deja la imagen congelada. */
export function ordenMovimiento(p: Proyecto, x: Plano): string {
  const g = x.golpe >= 0 ? x.golpe / x.dur : -1, quieto = QUIETAS.has(x.accion) && g < 0, ls = p.luchadores!, cuando = g < 0.45 ? 'early' : 'past the middle';
  const que = mayus(punto(nombrar(ls, literal(x.videoEn || x.imagenEn || x.descripcion))));
  const ritmo = quieto ? `${mayus(vivo(x))} never stop moving.`
    : g < 0 ? 'Fast, powerful motion from start to end, smear frames, speed lines.'
    : `${x.accion === 'esquiva' ? 'Quick wind-up, then the blow cuts the air and misses' : TOCAN.has(x.accion) ? `Quick wind-up, then the hit lands ${cuando} with a white flash, a hard recoil and flying debris` : `It builds up fast and bursts ${cuando} with a flash of light and flying debris`}. Smear frames, speed lines.`;
  return `${mayus(que)} ${mayus(camara(x))}. ${ritmo}`;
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

Reglas: escribe en inglés; llama a los luchadores "fighter A" (izquierda) y "fighter B" (derecha); no repitas su ropa; describe pose, expresión, ángulo, luz y lo que vuela por el aire; de 35 a 70 palabras cada una. En el movimiento, di las cosas por su nombre y sin comparaciones, y nombra solo lo que se ve en el dibujo. Personajes, poses y técnicas originales.

Devuelve solo este JSON:
{"imagen":"","movimiento":""}`, (v) => { const r = obj(v), im = texto(r.imagen, 1400); if (!im) throw new Error('vacío'); return { imagen: im, movimiento: texto(r.movimiento, 1200, x.videoEn) }; }, { nivel: 'default', ...o });
  return datos;
}
