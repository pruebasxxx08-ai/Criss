// Describe en inglés el aspecto elegido en el boceto, para que el generador dibuje lo mismo.
import type { Arma, Aspecto, Atuendo, Complexion, Elemento, Extra, Mirada, Peinado } from '../nucleo/tipos';
import { hex } from '../dibujo/mates';

/** Nombre de un color en inglés a partir de su tono, saturación y luz. */
export function nombreColor(c: string): string {
  const [r, g, b] = hex(c), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (l > 0.93) return s > 0.4 ? 'ivory white' : 'white'; if (l < 0.09) return 'black';
  if (s < 0.12) return l > 0.72 ? 'light grey' : l > 0.4 ? 'grey' : 'charcoal grey';
  let h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
  const base = h < 12 || h >= 346 ? 'red' : h < 24 ? 'red-orange' : h < 40 ? 'orange' : h < 52 ? 'golden' : h < 68 ? 'yellow' : h < 88 ? 'lime green' : h < 155 ? 'green' : h < 188 ? 'teal' : h < 205 ? 'sky blue' : h < 232 ? 'blue' : h < 256 ? 'indigo' : h < 286 ? 'violet' : h < 322 ? 'magenta' : 'rose';
  if (h >= 12 && h < 45 && l < 0.42 && s < 0.75) return l < 0.24 ? 'dark brown' : 'brown'; if (h >= 20 && h < 60 && s < 0.45 && l > 0.6) return 'sand beige';
  return (l < 0.3 ? 'dark ' : l > 0.72 ? 'pale ' : s < 0.35 ? 'muted ' : '') + base;
}
const piel = (c: string): string => { const [r, g, b] = hex(c), l = (r + g + b) / 3; return l > 0.8 ? 'fair skin' : l > 0.66 ? 'light warm skin' : l > 0.5 ? 'tan skin' : l > 0.36 ? 'brown skin' : 'deep brown skin'; };
const CUERPO: Record<Complexion, string> = { delgado: 'adult man, slim and wiry', atletico: 'adult man, lean athletic build', musculoso: 'adult man, broad muscular build', coloso: 'towering giant of a man, massive shoulders and arms', femenino: 'adult woman, lean athletic build' };
const PELO: Record<Peinado, string> = { puas: 'short hair in uneven swept-back spikes', melena_puas: 'long jagged mane of hair', corto: 'short neat hair', revuelto: 'messy medium hair', largo: 'long straight hair', coleta: 'hair in a high ponytail', trenza: 'one thick braid down the back', dos_coletas: 'two low tails of hair', rapado: 'buzz-cut hair', calvo: 'shaved bald head', cresta: 'tall narrow mohawk', bob: 'sharp chin-length bob', rastas: 'long dreadlocks tied back', mono: 'hair in a tight topknot', flequillo: 'medium hair with a heavy fringe', rizado: 'thick curly hair', asimetrico: 'asymmetrical short hair with one long thin braid' };
const ROPA: Record<Atuendo, (a: string, b: string, c: string) => string> = {
  artes: (a, b, c) => `${a} wrap-front martial jacket with torn sleeves, ${b} trousers and a ${c} sash`, abrigo: (a, b, c) => `${a} sleeveless long coat with ${c} trim over ${b} fitted trousers and dark boots`, uniforme: (a, b, c) => `${a} high-collar military tunic with ${c} piping, ${b} trousers and dark boots`,
  kimono: (a, b, c) => `${a} half-worn kimono with ${c} lining and ${b} hakama trousers`, armadura: (a, b, c) => `${a} plated shoulder and chest armor with ${c} edges over ${b} cloth`, tirantes: (a, b, c) => `${a} sleeveless top, ${b} loose combat trousers and a ${c} belt`,
  vendas: (a, b, c) => `bare chest with ${a} bandages around waist and forearms, ${b} heavy work trousers and a ${c} buckle`, sudadera: (a, b, c) => `${a} oversized hooded jacket with ${c} cords, ${b} cropped trousers`, traje: (a, b, c) => `${a} slim suit jacket with rolled sleeves, ${b} trousers and a ${c} tie`, tunica: (a, b, c) => `${a} long layered robe with ${c} hem over ${b} trousers`,
};
const ARMA: Record<Arma, string> = { ninguna: 'fights bare-handed', katana: 'carries a long curved sword', espadon: 'carries a huge broad greatsword', lanza: 'carries a long glaive with a curved blade', baston: 'carries a long iron staff', dagas: 'holds two short curved daggers', guadana: 'carries a tall scythe', martillo: 'carries a heavy two-handed war hammer' };
const ELEM: Record<Elemento, string> = { fuego: 'flames', rayo: 'crackling lightning', hielo: 'shards of frost', viento: 'spiralling wind', agua: 'swirling water', tierra: 'floating rocks', luz: 'white light', sombra: 'living shadow smoke', energia: 'dense glowing energy', metal: 'floating steel splinters' };
const MIR: Record<Mirada, string> = { feroz: 'fierce', sereno: 'calm', frio: 'cold', vivo: 'bright and daring' };
const EXTRA: Record<Extra, string> = { cicatriz: 'a scar across one eye', barba: 'a full beard', bufanda: 'a long wind-blown scarf', capa: 'a ragged cape', cinta: 'a cloth headband', mascara: 'a half-mask over the mouth', parche: 'an eyepatch', gafas: 'thin glasses', cuernos: 'two short horns', orejas: 'pointed animal ears', marcas: 'painted markings on the skin', vendas: 'bandaged forearms', pendientes: 'long earrings' };

export function describir(a: Aspecto): string {
  const pelo = a.peinado === 'calvo' ? PELO.calvo : `${nombreColor(a.pelo)} ${PELO[a.peinado].replace(/^one thick braid/, 'hair in one thick braid')}`;
  const ex = a.extras.map((x) => (x === 'barba' ? `a full ${nombreColor(a.pelo)} beard` : EXTRA[x]));
  return `${CUERPO[a.complexion]}, ${piel(a.piel)}, ${pelo}, ${MIR[a.mirada]} ${nombreColor(a.ojos)} eyes${ex.length ? `, ${ex.join(', ')}` : ''}. Wears ${ROPA[a.atuendo](nombreColor(a.c1), nombreColor(a.c2), nombreColor(a.c3))}. ${ARMA[a.arma][0]!.toUpperCase() + ARMA[a.arma].slice(1)}. Aura of ${nombreColor(a.aura)} ${ELEM[a.elemento]}.`;
}
