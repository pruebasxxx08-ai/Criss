// Decide qué suena y cuándo: pasa del guion y del montaje a una lista de sonidos con su segundo exacto.
import { type Montaje, type Proyecto, type Sonido, FPS } from '../nucleo/tipos';
import { golpeDe } from '../dibujo/escena';
import { hashString } from '../dibujo/mates';
import { type Tramo, largoDe, paradaDe } from '../montaje/linea';
import type { Seccion } from './musica';

export interface Evento { s: Sonido; t: number; dur: number; g: number; pan: number; sem: number }
/** Momento en que la música se aparta: `f` es cuánto queda (0 = silencio). */
export interface Hueco { t0: number; t1: number; f: number }
export interface PlanSonido { dur: number; sem: number; eventos: Evento[]; secciones: Seccion[]; huecos: Hueco[]; musica: Montaje['musica']; volMusica: number; volEfectos: number }

const FUERTES: Sonido[] = ['golpe_fuerte', 'explosion', 'disparo', 'choque_metal', 'derrumbe'];
export function planDeSonido(p: Proyecto, ts: readonly Tramo[]): PlanSonido {
  const eventos: Evento[] = [], huecos: Hueco[] = [], total = largoDe(ts) / FPS, m = p.montaje; let despues = false;
  for (const t of ts) {
    const x = t.plano, sem = hashString(x.id), t0 = t.desde / FPS, D = t.largo / FPS, h = golpeDe(x), en = (f: number) => { const i = t.cuadros.findIndex((c) => c >= f); return (t.desde + (i < 0 ? t.largo - 1 : i)) / FPS; };
    const golpe = h >= 0 ? en(h) : -1, centro = golpe >= 0 ? golpe : t0 + D * 0.3, pan = (x.quien === 'A' ? 1 : -1) * 0.16, pon = (s: Sonido, seg: number, dur: number, g = 1, pa = pan, v = 0) => { if (seg < total && dur > 0.05) eventos.push({ s, t: Math.max(0, seg), dur, g, pan: pa, sem: sem + v }); };
    // El cartel corta la música y la escena de después se queda casi en silencio. Los recuerdos suenan lejos y la furia, a corazón.
    if (x.accion === 'cartel') { despues = true; huecos.push({ t0: Math.max(0, t0 - 0.5), t1: t0 + D, f: 0.02 }); continue; } if (despues) huecos.push({ t0, t1: t0 + D, f: 0.05 });
    if (x.tono === 'recuerdo') huecos.push({ t0, t1: t0 + D, f: 0.3 }); if (x.tono === 'rojo') { huecos.push({ t0, t1: t0 + D, f: 0.5 }); if (D > 0.6 && !x.sonidos.includes('latido')) pon('latido', t0, D); }
    // En la tanda de impactos se corta todo; al soltarse la imagen llega el estallido.
    if (golpe >= 0 && x.efectos.includes('remate')) { const suelta = golpe + paradaDe(x) / FPS; huecos.push({ t0: Math.max(t0, golpe - 0.35), t1: suelta, f: 0.02 }); if (!x.sonidos.includes('explosion')) pon('explosion', suelta, 2.4, 0.85); }
    for (const s of new Set(x.sonidos)) switch (s) {
      case 'golpe': if (x.accion === 'rafaga') { let v = 0; for (let f = 3; f < (h < 0 ? x.dur : h) - 1; f += 4, v++) pon('golpe', en(f), 0.3, 0.62 + 0.3 * ((v * 7) % 3) / 2, (v % 2 ? -1 : 1) * 0.3, v); if (h >= 0 && !x.sonidos.includes('golpe_fuerte')) pon('golpe', golpe, 0.3, 1.2); } else pon('golpe', centro, 0.3); break;
      case 'golpe_fuerte': pon(s, centro, 1); break;
      case 'explosion': pon(s, centro, 2.9); break;
      case 'espada': pon(s, Math.max(t0, centro - 0.12), 0.6); break;
      case 'choque_metal': pon(s, centro, 1.2); break;
      case 'zumbido': pon(s, t0, D); break;
      case 'carga': { const fin = golpe >= 0 ? golpe : t0 + D, ini = Math.max(t0, fin - 3.2); pon(s, ini, fin - ini); break; }
      case 'rayo': pon(s, centro, 1.7); if (D > 2.2 && golpe - t0 > 1) pon(s, t0 + 0.25, 1.7, 0.35, -pan, 2); break;
      case 'viento': pon(s, t0, D); break;
      case 'pasos': pon(s, t0, x.accion === 'carrera' ? D : Math.min(D, 1.4)); break;
      case 'derrumbe': pon(s, centro + 0.07, 2.4); break;
      case 'latido': pon(s, t0, D); huecos.push({ t0, t1: t0 + D, f: 0.45 }); break;
      case 'disparo': pon(s, Math.max(t0, centro - 0.04), Math.min(1.9, Math.max(0.6, t0 + D - centro + 0.2))); break;
      case 'agua': pon(s, centro, 1.5); break;
      case 'silencio': huecos.push({ t0: Math.max(t0, (golpe >= 0 ? golpe : t0 + D) - 0.9), t1: golpe >= 0 ? golpe : t0 + D, f: 0.04 }); break;
    }
  }
  eventos.sort((a, b) => a.t - b.t); for (const e of eventos) if (FUERTES.includes(e.s)) huecos.push({ t0: e.t, t1: e.t + 0.16, f: 0.58 });
  return { dur: total, sem: hashString(p.id + p.titulo), eventos, secciones: seccionesDe(p, ts, total), huecos, musica: m.musica, volMusica: m.volMusica, volEfectos: m.volEfectos };
}
/** Una sección por acto. La última se parte en el golpe que decide la pelea. */
export function seccionesDe(p: Proyecto, ts: readonly Tramo[], total: number): Seccion[] {
  if (!ts.length) return []; const r: Seccion[] = []; let ini = 0; const actos: { t0: number; t1: number; ts: Tramo[] }[] = [];
  ts.forEach((t, i) => { const s = ts[i + 1]; if (!s || s.plano.acto !== t.plano.acto) { actos.push({ t0: ts[ini]!.desde / FPS, t1: (t.desde + t.largo) / FPS, ts: ts.slice(ini, i + 1) }); ini = i + 1; } });
  const n = actos.length, g = p.poder?.ganador; actos.forEach((a, i) => {
    const ult = i === n - 1, nivel = n === 1 ? 0.85 : i === 0 ? 0.34 : ult ? 0.95 : n === 3 ? 0.8 : 0.58 + (0.34 * i) / (n - 2);
    if (!ult) { r.push({ t0: a.t0, t1: a.t1, nivel, papel: i === 0 ? 'intro' : i === n - 2 ? 'alto' : 'sube' }); return; }
    const golpes = a.ts.filter((t) => golpeDe(t.plano) >= 0 && t.plano.accion !== 'carga' && t.plano.accion !== 'impacto'), k = [...golpes].reverse().find((t) => t.plano.quien === g && t.plano.accion !== 'explosion' && t.plano.accion !== 'caida') ?? golpes[golpes.length - 1], fin = a.ts.find((t) => t.plano.accion === 'final');
    const c = k ? (k.desde + Math.max(0, k.cuadros.findIndex((q) => q >= golpeDe(k.plano)))) / FPS : fin ? fin.desde / FPS : Math.max(a.t0, a.t1 - 3); if (c - a.t0 > 0.4) r.push({ t0: a.t0, t1: c, nivel, papel: 'cima' }); r.push({ t0: c, t1: Math.max(c + 0.1, a.t1), nivel: 0.5, papel: 'final' });
  });
  if (r.length) r[r.length - 1]!.t1 = total; return r;
}
