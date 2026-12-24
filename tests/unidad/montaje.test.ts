import { describe, expect, it } from 'vitest';
import { FPS, type Plano, type Proyecto, type Recurso } from '../../src/nucleo/tipos';
import { REMATE, cuadrosDe, fuenteDe, largoDe, localDe, segundoClip, tramoEn, tramos } from '../../src/montaje/linea';
import { type Pulso, cuadrar, golpeEn } from '../../src/montaje/compas';
import { planDeSonido } from '../../src/sonido/plan';
import { peleaEjemplo } from '../../src/nucleo/ejemplo';
import { golpeDe } from '../../src/dibujo/escena';

const clip = (dur: number): Recurso => ({ id: 'v', tipo: 'video', origen: 'archivo', blob: 'n:1', creado: 1, dur });
describe('línea de tiempo', () => {
  it('quitar y repetir fotogramas', () => {
    expect(cuadrosDe({ dur: 6, marcas: { 2: 'quitar', 4: 'repetir' } })).toEqual([0, 1, 3, 3, 5]); expect(cuadrosDe({ dur: 4, marcas: { 0: 'repetir', 1: 'repetir' } })).toEqual([0, 0, 2, 3]); expect(cuadrosDe({ dur: 5, marcas: { 1: 'quitar', 2: 'repetir', 3: 'impacto' } })).toEqual([0, 0, 3, 4]);
    expect(cuadrosDe({ dur: 3, marcas: { 0: 'quitar', 1: 'quitar', 2: 'quitar' } }), 'un plano nunca desaparece del todo').toEqual([0]);
  });
  it('cada fotograma cae en un solo plano, sin huecos', () => {
    const p = peleaEjemplo(); p.planos[1]!.marcas = { 3: 'quitar', 4: 'quitar', 9: 'repetir' }; const ts = tramos(p), n = largoDe(ts); let f = 0; for (const t of ts) for (let i = 0; i < t.largo; i++, f++) { expect(tramoEn(ts, f)).toBe(t); expect(localDe(t, f)).toBe(t.cuadros[i]); } expect(f).toBe(n); expect(tramoEn(ts, n + 50)).toBe(ts.at(-1)); expect(tramoEn(ts, -3)).toBe(ts[0]); expect(largoDe([])).toBe(0);
  });
  it('elige lo mejor que haya y nunca lo que falta', () => {
    const v = clip(5), i: Recurso = { ...v, tipo: 'imagen' }, sin = { ...v, blob: '' }; expect(fuenteDe({ fuente: 'auto' })).toBe('boceto'); expect(fuenteDe({ fuente: 'auto', imagen: i })).toBe('imagen'); expect(fuenteDe({ fuente: 'auto', imagen: i, video: v })).toBe('video'); expect(fuenteDe({ fuente: 'imagen', imagen: i, video: v })).toBe('imagen'); expect(fuenteDe({ fuente: 'video', imagen: i, video: sin })).toBe('imagen'); expect(fuenteDe({ fuente: 'boceto', video: v })).toBe('boceto');
  });
  it('segundo del clip: recorte, velocidad y final', () => { const x = { recorte: 1, velocidad: 2, video: clip(3) } as Plano; expect(segundoClip(x, 0)).toBe(1); expect(segundoClip(x, 12)).toBe(2); expect(segundoClip(x, 240)).toBeCloseTo(2.97); });
});

describe('sonido', () => {
  const con = (cambia: (x: Plano) => void): Proyecto => { const p = peleaEjemplo(); p.planos.forEach(cambia); return p; };
  it('cada golpe suena en su fotograma, también con fotogramas quitados', () => {
    const p = con((x) => { if (golpeDe(x) >= 0) { x.sonidos = ['golpe_fuerte']; x.marcas = { 1: 'quitar', 2: 'quitar', 3: 'repetir' }; } else x.sonidos = []; }), ts = tramos(p), plan = planDeSonido(p, ts), espera = ts.filter((t) => golpeDe(t.plano) >= 0).map((t) => (t.desde + t.cuadros.findIndex((c) => c >= golpeDe(t.plano))) / FPS);
    expect(plan.eventos.filter((e) => e.s === 'golpe_fuerte').map((e) => e.t)).toEqual(espera); expect(espera.length).toBeGreaterThan(5);
  });
  it('la música calla en el cartel, se aleja en los recuerdos y en la furia late un corazón', () => {
    const p = peleaEjemplo(), ts = tramos(p), s = planDeSonido(p, ts), de = (a: string) => ts.find((t) => t.plano.accion === a)!, queda = (seg: number) => Math.min(1, ...s.huecos.filter((h) => h.t0 <= seg && h.t1 > seg).map((h) => h.f)), medio = (t: (typeof ts)[number]) => (t.desde + t.largo / 2) / FPS;
    expect(queda(medio(de('cartel')))).toBeLessThan(0.05); expect(queda(medio(ts.at(-1)!))).toBeLessThan(0.1); expect(queda(medio(ts.find((t) => t.plano.tono === 'recuerdo')!))).toBeLessThanOrEqual(0.3); expect(queda(medio(de('final')))).toBe(1);
    const rojo = ts.filter((t) => t.plano.tono === 'rojo' && t.largo / FPS > 0.6); expect(rojo.length).toBeGreaterThan(0); for (const t of rojo) expect(s.eventos.some((e) => e.s === 'latido' && e.t === t.desde / FPS)).toBe(true);
    const r = ts.find((t) => t.plano.efectos.includes('remate'))!, g = (r.desde + golpeDe(r.plano)) / FPS; expect(queda(g + 0.1)).toBeLessThan(0.05); expect(s.eventos.some((e) => e.s === 'explosion' && Math.abs(e.t - g - REMATE.length / FPS) < 1e-6)).toBe(true);
  });
  it('la música cubre toda la pelea sin huecos', () => { const p = peleaEjemplo(), ts = tramos(p), s = planDeSonido(p, ts).secciones; expect(s[0]!.t0).toBe(0); expect(s.at(-1)!.t1).toBeCloseTo(largoDe(ts) / FPS); for (let i = 1; i < s.length; i++) expect(s[i]!.t0).toBeCloseTo(s[i - 1]!.t1); expect(s.at(-1)!.papel).toBe('final'); });
  it('aguanta peleas de un solo plano o vacías', () => { const p = peleaEjemplo(); for (const n of [0, 1, 2]) { const q = { ...p, planos: p.planos.slice(0, n) }, plan = planDeSonido(q, tramos(q)); expect(plan.secciones.every((s) => s.t1 >= s.t0)).toBe(true); expect(plan.eventos.every((e) => e.t >= 0 && e.t < Math.max(plan.dur, 0.001))).toBe(true); } });
});

describe('el golpe de cada clip', () => {
  /** Un clip inventado: movimiento parejo y, en los fotogramas dados, el salto que se pida. */
  const pulsos = (n: number, saltos: Record<number, [cambio: number, luz: number]>, fps = 24): Pulso[] => Array.from({ length: n }, (_, i) => ({ s: i / fps, cambio: i ? (saltos[i]?.[0] ?? 0.02 + 0.004 * Math.sin(i)) : 0, luz: saltos[i]?.[1] ?? 0.3 }));
  it('encuentra el destello, no su apagado ni el arranque del clip', () => {
    expect(golpeEn(pulsos(33, { 20: [0.5, 0.95], 21: [0.02, 0.95], 22: [0.5, 0.3] }))).toBeCloseTo(20 / 24, 5); expect(golpeEn(pulsos(33, { 1: [0.6, 0.9], 2: [0.6, 0.3], 14: [0.2, 0.32] }))).toBeCloseTo(14 / 24, 5);
  });
  it('sin un momento que destaque no toca nada', () => { expect(golpeEn(pulsos(33, {}))).toBeNull(); expect(golpeEn(pulsos(5, { 3: [0.9, 1] }))).toBeNull(); expect(golpeEn(pulsos(33, { 31: [0.6, 0.9] })), 'un salto al final no es el golpe').toBeNull(); });
  const con = (x: Partial<Plano>, r: Partial<Recurso>): Plano => ({ accion: 'punetazo', efectos: [], golpe: 12, dur: 33, recorte: 0, velocidad: 1, video: { ...clip(33 / 24), ...r }, ...x }) as unknown as Plano;
  const suena = (x: Plano): number => segundoClip(x, golpeDe(x));
  it('con el clip justo, el golpe del plano va al del clip', () => { const x = con({}, { golpe: 20 / 24 }); cuadrar(x); expect([x.golpe, x.recorte]).toEqual([20, 0]); expect(suena(x)).toBeCloseTo(20 / 24, 3); });
  it('si sobra clip, elige el trozo y el golpe no se mueve', () => { const x = con({}, { golpe: 3, dur: 5 }); cuadrar(x); expect(x.golpe).toBe(12); expect(x.recorte).toBeCloseTo(2.5, 3); expect(suena(x)).toBeCloseTo(3, 2); });
  it('a otra velocidad también cuadra', () => { const x = con({ velocidad: 2 }, { golpe: 1.5, dur: 2.4 }); cuadrar(x); expect(suena(x)).toBeCloseTo(1.5, 1); });
  it('un plano sin golpe, o un golpe que quedaría fuera, se queda como estaba', () => { const a = con({ golpe: -1 }, { golpe: 1 }); cuadrar(a); expect([a.golpe, a.recorte]).toEqual([-1, 0]); const b = con({ dur: 14, golpe: 6 }, { golpe: 0.9, dur: 0.95 }); const antes = [b.golpe, b.recorte]; cuadrar(b); expect(b.golpe).toBeLessThanOrEqual(14 * 0.9); expect(antes).toEqual([6, 0]); });
});
