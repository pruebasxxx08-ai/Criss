// Prepara la banda sonora de la pelea y la reproduce. La misma mezcla sirve para escuchar y para exportar.
import { type Proyecto, FPS } from '../nucleo/tipos';
import { leerArchivo } from '../nucleo/almacen';
import { type Tramo } from '../montaje/linea';
import { sonidoDeClip } from '../montaje/codec';
import { type Estereo, SR } from './dsp';
import { type PistaClip, acabar, mezclar } from './mezcla';
import { type PlanSonido, planDeSonido } from './plan';

// ---------- mezcla (en segundo plano si se puede) ----------
let obrero: Worker | null = null; let roto = false; let num = 0; const esperando = new Map<number, { ok: (m: Estereo) => void; mal: (e: Error) => void }>();
function conObrero(plan: PlanSonido): Promise<Estereo> {
  if (!obrero) {
    obrero = new Worker(new URL('./obrero.ts', import.meta.url), { type: 'module' });
    obrero.onmessage = (e: MessageEvent<{ n: number; l?: Estereo['l']; r?: Estereo['r']; error?: string }>) => { const q = esperando.get(e.data.n); esperando.delete(e.data.n); if (!q) return; if (e.data.l && e.data.r) q.ok({ l: e.data.l, r: e.data.r }); else q.mal(new Error(e.data.error ?? 'sin sonido')); };
    obrero.onerror = () => { roto = true; obrero?.terminate(); obrero = null; for (const q of esperando.values()) q.mal(new Error('obrero')); esperando.clear(); };
  }
  return new Promise((ok, mal) => { const n = ++num; esperando.set(n, { ok, mal }); obrero!.postMessage({ n, plan }); });
}
const pausa = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
async function mezcla(plan: PlanSonido): Promise<Estereo> { if (!roto && typeof Worker !== 'undefined') try { return await conObrero(plan); } catch { roto = true; } return mezclar(plan, pausa); }

// ---------- sonido propio de los clips ----------
const deClip = new Map<string, Promise<AudioBuffer | null>>();
const oyeClip = (id: string): Promise<AudioBuffer | null> => { let p = deClip.get(id); if (!p) { p = leerArchivo(id).then((b) => sonidoDeClip(b, new OfflineAudioContext(2, 1, SR))).catch(() => null); if (deClip.size > 12) deClip.delete(deClip.keys().next().value!); deClip.set(id, p); } return p; };
async function pistas(p: Proyecto, ts: readonly Tramo[]): Promise<PistaClip[]> {
  const r: PistaClip[] = []; if (p.montaje.volClips <= 0) return r;
  for (const t of ts) {
    const x = t.plano, v = x.video; if (t.fuente !== 'video' || !v?.blob || v.mudo || x.volumen <= 0) continue; const b = await oyeClip(v.blob); if (!b) continue;
    const canales = Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, c) => b.getChannelData(c)), quedan: number[] = []; for (let f = 0; f < x.dur; f++) if (x.marcas[f] !== 'quitar') quedan.push(f);
    // Si quitaste fotogramas, el sonido salta igual que la imagen.
    for (let i = 0; i < quedan.length;) { let j = i + 1; while (j < quedan.length && quedan[j] === quedan[j - 1]! + 1) j++; r.push({ canales, sr: b.sampleRate, t: (t.desde + i) / FPS, desde: x.recorte + (quedan[i]! / FPS) * x.velocidad, dur: (j - i) / FPS, velocidad: x.velocidad, g: x.volumen * p.montaje.volClips }); i = j; }
  }
  return r;
}

// ---------- banda sonora ----------
/** Todo lo que cambia el sonido, en una clave: si no cambia, no se vuelve a mezclar. */
export const firma = (p: Proyecto, ts: readonly Tramo[]): string => JSON.stringify([p.id, p.titulo, p.montaje.musica, p.montaje.volMusica, p.montaje.volEfectos, p.montaje.volClips, p.poder?.ganador, ts.map((t) => [t.plano.id, t.plano.acto, t.plano.accion, t.plano.quien, t.plano.golpe, t.plano.dur, t.largo, t.fuente === 'video' ? [t.plano.video?.blob, t.plano.recorte, t.plano.velocidad, t.plano.volumen] : 0, t.plano.sonidos, Object.keys(t.plano.marcas).filter((k) => t.plano.marcas[k] === 'quitar')])]);
let ultima: { k: string; p: Promise<Estereo> } | null = null;
export function bandaSonora(p: Proyecto, ts: readonly Tramo[]): Promise<Estereo> {
  const k = firma(p, ts); if (ultima?.k === k) return ultima.p;
  const q = (async () => { const [m, c] = await Promise.all([mezcla(planDeSonido(p, ts)), pistas(p, ts)]); return acabar(m, c); })(); ultima = { k, p: q }; q.catch(() => { if (ultima?.p === q) ultima = null; }); return q;
}
export function aBuffer(m: Estereo, ctx?: BaseAudioContext): AudioBuffer { const b = ctx ? ctx.createBuffer(2, m.l.length, SR) : new AudioBuffer({ length: m.l.length, numberOfChannels: 2, sampleRate: SR }); b.copyToChannel(m.l, 0); b.copyToChannel(m.r, 1); return b; }

// ---------- altavoz ----------
let ctx: AudioContext | null = null;
/** Solo funciona después de un toque de la persona. */
export function altavoz(): AudioContext | null { try { ctx ??= new AudioContext({ latencyHint: 'interactive' }); if (ctx.state !== 'running') void ctx.resume().catch(() => undefined); return ctx; } catch { return null; } }
