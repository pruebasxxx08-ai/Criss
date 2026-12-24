import { describe, expect, it } from 'vitest';
import { ACCIONES, CAMARAS, EFECTOS, ENCUADRES, FPS, SONIDOS, type Plano, type Proyecto } from '../../src/nucleo/tipos';
import { DUR_MAX, DUR_MIN, nivelDe, proyectoNuevo, validarPlano, validarProyecto } from '../../src/nucleo/validar';
import { decidir, guionLocal, poderLocal, repartoLocal } from '../../src/ia/plantillas';
import { ajustarDuracion, numActos, repartir } from '../../src/ia/guionista';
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
      expect(p.actos.length).toBe(numActos(seg)); expect(l[0]!.accion).toBe('paisaje'); expect(l.at(-1)!.accion).toBe('final'); expect(l.at(-1)!.quien).toBe(p.poder!.ganador); expect(l.map((x) => x.acto)).toEqual([...l.map((x) => x.acto)].sort((a, b) => a - b));
      expect(l.every((x) => !/[{}]/.test(x.titulo + x.descripcion + x.imagenEn + x.videoEn)), 'queda una llave sin rellenar').toBe(true); expect(p.luchadores![0].nombre).not.toBe(p.luchadores![1].nombre); expect(l.every((x) => !/\b(Uno|Dos)\b/.test(x.titulo + x.descripcion + x.imagenEn))).toBe(true);
    }
  });
  it('reparte los segundos entre los actos', () => { for (const s of [15, 33, 60, 180]) for (const n of [3, 4, 5]) expect(Math.abs(repartir(s, n).reduce((a, b) => a + b, 0) - s)).toBeLessThanOrEqual(2); });
  it('al ajustar la duración el golpe sigue dentro del plano', () => { const l = [validarPlano({ accion: 'punetazo', segundos: 1.2, golpe: 0.9 }), validarPlano({ accion: 'mirada', segundos: 4 })]; for (const s of [2, 5, 9, 40]) ajustarDuracion(l, s).forEach(sano); });
});
