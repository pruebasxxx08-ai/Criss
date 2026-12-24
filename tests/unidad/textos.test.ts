import { describe, expect, it } from 'vitest';
import { leerJSON, objetosListos } from '../../src/nucleo/json';
import { nombreArchivo, reloj, segundos, texto } from '../../src/nucleo/util';
import { numeroDe, repartir } from '../../src/nucleo/importar';
import { sinNombres } from '../../src/ia/nombres';
import { promptActo, promptReparto } from '../../src/ia/guionista';
import { promptJuez } from '../../src/ia/juez';
import { ordenFicha, ordenImagen, ordenVideo } from '../../src/ia/dibujante';
import { guionEjemplo, peleaEjemplo } from '../../src/nucleo/ejemplo';
import type { Proyecto } from '../../src/nucleo/tipos';

describe('leer lo que escribe la IA', () => {
  const bien = { a: 1, l: [{ t: 'uno, "dos"' }, { t: 'tres' }] };
  it.each([
    ['limpio', JSON.stringify(bien)],
    ['con texto alrededor', `Aquí tienes:\n\`\`\`json\n${JSON.stringify(bien, null, 2)}\n\`\`\`\n¿Quieres otro?`],
    ['con comas de más', '{"a":1,"l":[{"t":"uno, \\"dos\\"",},{"t":"tres"},],}'],
    ['con comillas curvas', '{“a”:1,“l”:[{“t”:"uno, \\"dos\\""},{“t”:“tres”}]}'],
  ])('%s', (_, t) => expect(leerJSON(t)).toEqual(bien));
  it('cortado a la mitad: conserva lo que estaba completo', () => expect(leerJSON('{"planos":[{"t":"uno"},{"t":"dos"},{"t":"tr')).toEqual({ planos: [{ t: 'uno' }, { t: 'dos' }] }));
  it('sin datos: falla con su código', () => expect(() => leerJSON('No puedo.')).toThrowError(expect.objectContaining({ code: 'invalid_json' })));
  it('a medio escribir: solo entrega objetos completos', () => {
    const t = '{"planos":[{"t":"uno","x":{"y":[1,2]}},{"t":"con } y ] dentro"},{"t":"a med';
    expect(objetosListos(t, 'planos')).toEqual([{ t: 'uno', x: { y: [1, 2] } }, { t: 'con } y ] dentro' }]); expect(objetosListos(t, 'otra')).toEqual([]); expect(objetosListos('{"planos":', 'planos')).toEqual([]);
  });
  it('cualquier corte de una respuesta larga se puede leer o falla con orden', () => {
    const t = JSON.stringify({ titulo: 'Sal y hierro', planos: Array.from({ length: 6 }, (_, i) => ({ titulo: `Plano "${i}"`, efectos: ['velocidad'], dialogo: { quien: 'A', texto: 'Ya, {casi}.' } })) });
    for (let i = 1; i <= t.length; i++) { let r: unknown; try { r = leerJSON(t.slice(0, i)); } catch (e) { expect((e as { code?: string }).code).toBe('invalid_json'); continue; } expect(r && typeof r).toBe('object'); }
  });
});

describe('textos cortos', () => {
  it('nombres de archivo', () => { expect(nombreArchivo('¡La Última: Sal & Hierro!')).toBe('la-ultima-sal-hierro'); expect(nombreArchivo('???')).toBe('pelea'); });
  it('tiempos', () => { expect(reloj(0)).toMatch(/^0:00/); expect(reloj(24 * 61)).toMatch(/^1:01/); expect(segundos(2.5)).toBe('2,5 s'); });
  it('recorta y limpia', () => { expect(texto('  hola   mundo ', 20)).toBe('hola mundo'); expect(texto(null, 5, 'x')).toBe('x'); expect(texto('a'.repeat(50), 10)).toBe(`${'a'.repeat(10)}…`); });
});

describe('número de plano en el nombre del archivo', () => {
  it.each([['07-choque.png', 7], ['plano 7.mp4', 7], ['Plano_12_final.jpg', 12], ['p3.webp', 3], ['shot-004.mov', 4], ['1.png', 1], ['IMG_2041.jpg', null], ['2024-05-01 foto.png', null], ['guerrero.png', null]])('%s', (n, r) => expect(numeroDe(n)).toBe(r));
  it('reparte por número y lo suelto en los huecos', () => {
    const p = guionEjemplo(), f = (n: string, type = 'image/png') => new File(['x'], n, { type }), l = repartir(p, [f('03-a.png'), f('suelta.png'), f('plano 1.mp4', 'video/mp4'), f('nota.txt', 'text/plain')]);
    expect(l.map((x) => `${x.n} ${x.f.name}`).sort()).toEqual(['1 plano 1.mp4', '1 suelta.png', '3 03-a.png']);
  });
});

describe('los nombres escritos no salen del juez', () => {
  const p: Proyecto = { ...peleaEjemplo(), a: 'Nira Solano', b: 'dargo peñalver', propioA: '', propioB: '' };
  it('los cambia por A y B', () => {
    expect(sinNombres(p, 'Nira Solano aguanta hasta que Dargo se cansa; PEÑALVER cae.')).toBe('A aguanta hasta que B se cansa; B cae.');
    expect(sinNombres(p, 'que nira gane con el último golpe')).toBe('que A gane con el último golpe');
    expect(sinNombres({ a: 'La Reina Roja', b: 'Rayo' }, 'La pelea tiene un rayo rojo. Rayo pega primero, la Reina Roja espera.')).toBe('La pelea tiene un rayo rojo. B pega primero, la A espera.');
    expect(sinNombres({ a: '', b: '' }, 'Nada cambia.')).toBe('Nada cambia.');
  });
  it('ninguna orden posterior los lleva, aunque el juez y la persona los escriban', () => {
    const q: Proyecto = { ...p, poder: { ...p.poder!, clave: 'Nira desgasta a Dargo Peñalver.', a: { ...p.poder!.a, arquetipo: 'Solano pelea de lejos' } }, ajustes: { ...p.ajustes, extra: 'que nira remonte', lugar: 'la casa de Dargo' } }, nombres = /nira|solano|dargo|pe[nñ]alver/i;
    expect(promptJuez(q)).toMatch(/Nira Solano/); expect(promptReparto(q)).not.toMatch(nombres); q.actos.forEach((_, i) => expect(promptActo(q, i, 20, 7, q.planos.slice(0, 3))).not.toMatch(nombres));
    for (const x of q.planos) { expect(ordenImagen(q, x)).not.toMatch(nombres); expect(ordenVideo(q, x, 5, { sonido: true, final: false })).not.toMatch(nombres); } for (const l of q.luchadores!) expect(ordenFicha(q, l)).not.toMatch(nombres);
  });
  it('un luchador propio sí lleva su nombre al reparto', () => expect(promptReparto({ ...p, propioA: 'Cartera de montaña que pelea con su bastón.' })).toMatch(/se llama «Nira Solano»/));
});
