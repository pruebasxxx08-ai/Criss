import { describe, expect, it } from 'vitest';
import type { Recurso, TareaGen } from '../../src/nucleo/tipos';
import { borrarArchivo, desempacar, empacar, fichaDe, urlArchivo } from '../../src/nucleo/almacen';
import { urlMuestra } from '../../src/nucleo/muestra';
import { deshacer, editar, editarPlano, fusionar, guardado, proyecto, puede, rehacer } from '../../src/nucleo/estado';
import { guionEjemplo, peleaEjemplo } from '../../src/nucleo/ejemplo';

const kling: Recurso = { id: 'k1', tipo: 'imagen', origen: 'kling', url: 'https://a/1', tarea: 't1', creado: 5 }, tarea: TareaGen = { id: 't2', motor: 'kling', para: 'video', estado: 'cola', desde: 1 };
describe('guardar', () => {
  it('lo pequeño va tal cual y lo grande comprimido', () => { const t = JSON.stringify({ x: 'año ñandú 🙂' }); expect(empacar(t)).toEqual({ json: t }); const g = JSON.stringify({ l: Array.from({ length: 9000 }, (_, i) => ({ id: `p${i}`, texto: 'El agua sube y nadie retrocede.' })) }), z = empacar(g, { titulo: 'a' })!; expect(z.json).toBeUndefined(); expect(z.titulo).toBe('a'); expect(JSON.stringify(z).length).toBeLessThan(250_000); expect(desempacar(z)).toBe(g); });
  it('lo que no cabe ni comprimido se dice', () => { let s = '', a = 7; for (let i = 0; i < 700_000; i++) { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; s += String.fromCharCode(33 + ((a >>> 12) % 90)); } expect(empacar(s) === null).toBe(true); });
  it('un archivo que viene con la app se lee de ella y no se puede borrar', async () => { const id = peleaEjemplo().luchadores![0].ficha!.blob!; await borrarArchivo(id); expect(await urlArchivo(id)).toBe(urlMuestra(id)); expect(urlMuestra(id)).toMatch(/ficha-A.*webp$/); });
  it('el cartel usa un dibujo de cada luchador a solas, y ninguno si falta uno', () => {
    const p = guionEjemplo(), pon = (id: string) => { p.planos.find((x) => x.id === id)!.imagen = { id, tipo: 'imagen', origen: 'taller', blob: `n:${id}`, creado: 1 }; };
    for (const id of ['ej03', 'ej07', 'ej14', 'ej22']) pon(id); expect(fichaDe(p).fotos).toBeUndefined(); pon('ej37'); expect(fichaDe(p).fotos).toEqual(['n:ej37', 'n:ej22']); pon('ej04'); pon('ej05'); expect(fichaDe(p).fotos).toEqual(['n:ej04', 'n:ej05']);
  });
  it('un documento roto no rompe la app', () => { for (const v of [null, {}, { z: 'no es nada' }, { z: 5 }, { json: 3 }]) expect(desempacar(v)).toBeNull(); });
});
describe('deshacer', () => {
  it('nunca pierde lo pagado', () => {
    const viejo = guionEjemplo(), hoy = structuredClone(viejo), x = hoy.planos[2]!; x.imagenes = [kling]; x.imagen = kling; x.tarea = tarea; x.titulo = 'Otro'; hoy.gasto.push({ cuando: 1, que: 'imagen', modelo: 'm', ajustes: '', creditos: 8 }); hoy.luchadores![0].fichas = [kling]; hoy.luchadores![0].ficha = kling;
    const n = fusionar(viejo, hoy); expect(n.planos[2]).toMatchObject({ titulo: viejo.planos[2]!.titulo, imagen: { id: 'k1' }, tarea: { id: 't2' } }); expect(n.gasto).toHaveLength(1); expect(n.luchadores![0].ficha?.id).toBe('k1');
  });
  it('un archivo tuyo deja de estar puesto, pero sigue en Versiones', () => { const viejo = guionEjemplo(), hoy = structuredClone(viejo), r: Recurso = { ...kling, origen: 'archivo' }; hoy.planos[0]!.imagenes = [r]; hoy.planos[0]!.imagen = r; const n = fusionar(viejo, hoy); expect(n.planos[0]!.imagen).toBeUndefined(); expect(n.planos[0]!.imagenes).toHaveLength(1); });
  it('una tarea ya recogida no vuelve al deshacer', () => { const viejo = guionEjemplo(); viejo.planos[1]!.tarea = tarea; const hoy = structuredClone(viejo); delete hoy.planos[1]!.tarea; expect(fusionar(viejo, hoy).planos[1]!.tarea).toBeUndefined(); });
  it('ida y vuelta, y el ejemplo pasa a ser tuyo', () => {
    proyecto.value = peleaEjemplo(); const id = proyecto.value.id, p = proyecto.value.planos[0]!.id, t0 = proyecto.value.planos[0]!.titulo; editarPlano(p, (x) => { x.titulo = 'Uno'; }); expect(proyecto.value.ejemplo).toBeUndefined(); expect(proyecto.value.id).not.toBe(id); const mio = proyecto.value.id;
    editarPlano(p, (x) => { x.titulo = 'Dos'; }); for (const v of ['a', 'b', 'c']) editar((q) => { q.titulo = v; }, 'titulo'); expect(puede.value).toEqual({ deshacer: true, rehacer: false }); deshacer(); expect(proyecto.value.titulo).toBe(peleaEjemplo().titulo); deshacer(); expect(proyecto.value.planos[0]!.titulo).toBe('Uno'); deshacer(); expect(proyecto.value.planos[0]!.titulo).toBe(t0); expect(proyecto.value.id).toBe(mio); expect(puede.value.deshacer).toBe(false); deshacer();
    rehacer(); rehacer(); rehacer(); expect([proyecto.value.titulo, proyecto.value.planos[0]!.titulo]).toEqual(['c', 'Dos']); expect(puede.value).toEqual({ deshacer: true, rehacer: false }); editar((q) => { q.titulo = 'd'; }); expect(guardado.value.fase).toBe('pendiente');
  });
});
