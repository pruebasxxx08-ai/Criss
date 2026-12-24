import { describe, expect, it } from 'vitest';
import { ACCIONES, CAMARAS, EFECTOS, ENCUADRES, FPS, SONIDOS, type Plano, type Proyecto } from '../../src/nucleo/tipos';
import { DUR_MAX, DUR_MIN, nivelDe, proyectoNuevo, validarPlano, validarProyecto } from '../../src/nucleo/validar';
import { decidir, guionLocal, poderLocal, repartoLocal } from '../../src/ia/plantillas';
import { ajustarDuracion, cuidarRitmo, numActos, repartir } from '../../src/ia/guionista';
import { REMATE, paradaDe, segundoClip } from '../../src/montaje/linea';
import { peleaEjemplo } from '../../src/nucleo/ejemplo';

/** Azar repetible, para que un fallo se pueda volver a ver. */
const azar = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const RAROS: unknown[] = [null, undefined, '', ' ', 'x'.repeat(5000), -1, 0, 1e300, NaN, Infinity, true, [], {}, [null], { a: { b: 1 } }, '#fff', '<script>', '\u0000', '🙂', ['golpe', 3], 'B', 'PUÑETAZO', '1e5'];
function destroza(v: unknown, r: () => number, k = 0.12): unknown {
  if (r() < k) return RAROS[Math.floor(r() * RAROS.length)];
  if (Array.isArray(v)) return v.filter(() => r() > 0.05).map((x) => destroza(x, r, k)); if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([q, x]) => [r() < 0.03 ? q.toUpperCase() : q, destroza(x, r, k)])); return v;
}
function sano(x: Plano): void {
  expect(ACCIONES).toContain(x.accion); expect(ENCUADRES).toContain(x.encuadre); expect(CAMARAS).toContain(x.camara); expect(Number.isInteger(x.dur) && x.dur >= DUR_MIN && x.dur <= DUR_MAX, `dur ${x.dur}`).toBe(true); expect(Number.isInteger(x.golpe) && x.golpe >= -1 && x.golpe < x.dur, `golpe ${x.golpe} de ${x.dur}`).toBe(true);
  for (const e of x.efectos) expect(EFECTOS).toContain(e); for (const s of x.sonidos) expect(SONIDOS).toContain(s); expect(['A', 'B']).toContain(x.quien); for (const f of [...Object.keys(x.marcas), ...Object.keys(x.trazos)]) expect(Number(f)).toBeLessThan(x.dur);
}
const pelea = (seg: number, i = 0): Proyecto => { const p = { ...proyectoNuevo('Uno', 'Dos'), id: `f${i}` }; p.ajustes = { ...p.ajustes, segundos: seg }; p.poder = poderLocal(p); const r = repartoLocal(p, i); return { ...p, ...r }; };

describe('nada raro entra en una pelea', () => {
  it('400 peleas destrozadas siguen siendo peleas válidas', () => {
    const base = JSON.parse(JSON.stringify(peleaEjemplo())); for (let i = 0; i < 400; i++) { const p = validarProyecto(destroza(base, azar(i + 1), 0.03 + (i % 10) * 0.03)); p.planos.forEach(sano); expect(new Set(p.planos.map((x) => x.id)).size).toBe(p.planos.length); expect(p.id).toMatch(/^[\w-]+$/); expect(p.luchadores === undefined || p.luchadores.length === 2).toBe(true); expect(validarProyecto(JSON.parse(JSON.stringify(p)))).toEqual(p); }
  });
  it('el ejemplo pasa la revisión sin cambiar', () => { const p = peleaEjemplo(); expect(validarProyecto(JSON.parse(JSON.stringify(p)))).toEqual(p); });
  it('entiende otras formas de decir lo mismo', () => {
    const x = validarPlano({ accion: 'Uppercut', encuadre: 'primer plano', camara: 'zoom in', efectos: 'líneas de velocidad, humo', sonidos: ['trueno', 'explosión'], quien: 'b', segundos: 2, golpe: 1 });
    expect([x.accion, x.encuadre, x.camara, x.efectos, x.sonidos, x.quien, x.dur, x.golpe]).toEqual(['gancho', 'primer', 'empuje', ['velocidad', 'polvo'], ['rayo', 'explosion'], 'B', 48, 24]);
  });
  it('un golpe sin momento, o en un borde, va a su punto natural', () => { for (const golpe of [undefined, -1, 0, 1.99, 50]) { const x = validarPlano({ accion: 'punetazo', segundos: 2, golpe }); expect(x.golpe).toBeGreaterThan(5); expect(x.golpe).toBeLessThan(43); } expect(validarPlano({ accion: 'mirada', segundos: 2, golpe: 1 }).golpe).toBe(-1); });
  it('un envío a medias queda en duda y no se repite solo', () => expect(validarPlano({ tarea: { id: '', estado: 'enviando', para: 'imagen' } }).tarea?.estado).toBe('dudoso'));
});

describe('escala de poder', () => {
  it('sube de calle a universo sin saltos hacia atrás', () => { const l = Array.from({ length: 101 }, (_, i) => nivelDe(i)); expect(l[0]).toBe('calle'); expect(l[100]).toBe('universo'); expect(new Set(l).size).toBe(10); expect(l.filter((x, i) => i && x !== l[i - 1]).length).toBe(9); });
  it('gana quien tiene más poder y la persona puede cambiarlo', () => {
    const p = poderLocal(pelea(60)); p.a.rango = 30; p.b.rango = 80; const r = decidir(p); expect([r.ganador, r.a.nivel, r.b.nivel]).toEqual(['B', nivelDe(30), nivelDe(80)]); expect(r.prob).toBeGreaterThan(80); expect(decidir(p, 'A')).toMatchObject({ ganador: 'A', prob: 52 }); p.a.rango = 80; expect(decidir(p).prob).toBe(50);
  });
});

describe('guion de la propia app', () => {
  it.each([30, 45, 60, 90, 120, 180])('%i segundos: dura lo pedido y está bien contado', (seg) => {
    for (let i = 0; i < 12; i++) {
      const p = pelea(seg, i), l = guionLocal(p, i); l.forEach(sano); const dura = l.reduce((s, x) => s + x.dur, 0) / FPS; expect(dura, `dura ${dura}`).toBeGreaterThan(seg * 0.75); expect(dura).toBeLessThan(seg * 1.3);
      expect(p.actos.length).toBe(numActos(seg)); expect(['detalle', 'paisaje']).toContain(l[0]!.accion); expect(l.filter((x) => x.acto === 0).some((x) => x.accion === 'paisaje')).toBe(true); const fin = l.find((x) => x.accion === 'final')!; expect(fin.quien).toBe(p.poder!.ganador); expect(fin.tono).toBe('dorado'); expect(l.filter((x) => x.accion === 'cartel')).toHaveLength(seg >= 60 ? 1 : 0); expect(l.filter((x) => x.efectos.includes('remate'))).toHaveLength(1); expect(l.map((x) => x.acto)).toEqual([...l.map((x) => x.acto)].sort((a, b) => a - b));
      expect(l.every((x) => !/[{}]/.test(x.titulo + x.descripcion + x.imagenEn + x.videoEn)), 'queda una llave sin rellenar').toBe(true); expect(p.luchadores![0].nombre).not.toBe(p.luchadores![1].nombre); expect(l.every((x) => !/\b(Uno|Dos)\b/.test(x.titulo + x.descripcion + x.imagenEn))).toBe(true);
    }
  });
  it('lleva el ritmo de un episodio: tandas de cortes y planos largos', () => {
    for (const seg of [30, 60, 90, 120]) for (let i = 0; i < 12; i++) {
      const l = guionLocal(pelea(seg, i), i), s = l.map((x) => x.dur / FPS).sort((a, b) => a - b), corte = s.filter((x) => x < 0.5).length / s.length, medio = s[Math.floor(s.length / 2)]!;
      expect(corte, `cortes ${corte}`).toBeGreaterThan(0.15); expect(corte).toBeLessThan(0.55); expect(medio, `mediana ${medio}`).toBeGreaterThan(0.4); expect(medio).toBeLessThan(2.4); expect(s.at(-1)!).toBeGreaterThan(2.5);
      for (const x of l) { if (x.dialogo) expect(x.dur, `${x.dialogo.texto} en ${x.dur}`).toBeGreaterThanOrEqual(Math.min(120, 22 + x.dialogo.texto.length)); if (x.accion === 'impacto') { expect(x.dur).toBeLessThanOrEqual(12); expect(x.golpe).toBe(0); } if (x.dur < 12) expect(x.videoEn).toBe(''); }
    }
  });
  it('arregla lo que rompe el ritmo de un guion ajeno', () => { const [a, b, c] = cuidarRitmo([validarPlano({ accion: 'impacto', segundos: 4 }), validarPlano({ accion: 'dialogo', segundos: 0.4, dialogo: { quien: 'A', texto: 'Una frase que necesita su tiempo para poder leerse.' } }), validarPlano({ accion: 'cartel', titulo: 'Fin', segundos: 9, imagen: 'algo', dialogo: { quien: 'A', texto: 'no' } })]) as [Plano, Plano, Plano]; expect([a.dur, b.dur, c.dur, c.imagenEn, c.dialogo]).toEqual([12, 22 + 'Una frase que necesita su tiempo para poder leerse.'.length, 60, '', undefined]); [a, b, c].forEach(sano); });
  it('en el golpe el clip se para mientras pasan los dibujos de impacto y luego sigue', () => {
    const x = { ...validarPlano({ accion: 'tecnica', segundos: 3, golpe: 1.5, efectos: ['remate'] }), video: { id: 'v', tipo: 'video' as const, origen: 'taller' as const, blob: 'n:x', dur: 9, creado: 1 } }, s = Array.from({ length: x.dur }, (_, f) => segundoClip(x, f)); expect(paradaDe(x)).toBe(REMATE.length);
    expect(s.every((v, i) => !i || v >= s[i - 1]!)).toBe(true); expect(s[36]).toBe(1.5); expect(s[36 + REMATE.length]).toBe(1.5); expect(s[37 + REMATE.length]).toBeCloseTo(1.5 + 1 / 24); expect(paradaDe(validarPlano({ accion: 'mirada', segundos: 1 }))).toBe(0); expect(paradaDe({ ...x, golpe: x.dur - 3 })).toBe(1); for (let i = 1; i < REMATE.length; i++) if (i % 2 === 0 && i < 9) expect(REMATE[i] === REMATE[i - 2]).toBe(false);
  });
  it('reparte los segundos entre los actos', () => { for (const s of [15, 33, 60, 180]) for (const n of [3, 4, 5]) expect(Math.abs(repartir(s, n).reduce((a, b) => a + b, 0) - s)).toBeLessThanOrEqual(2); });
  it('al ajustar la duración el golpe sigue dentro del plano', () => { const l = [validarPlano({ accion: 'punetazo', segundos: 1.2, golpe: 0.9 }), validarPlano({ accion: 'mirada', segundos: 4 })]; for (const s of [2, 5, 9, 40]) ajustarDuracion(l, s).forEach(sano); });
});
