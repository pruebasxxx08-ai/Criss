import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { type Plano, type Proyecto, conClip, conDibujo } from '../../src/nucleo/tipos';
import { proyectoNuevo, validarPlano, validarProyecto } from '../../src/nucleo/validar';
import { poderLocal, repartoLocal, guionLocal } from '../../src/ia/plantillas';
import { peleaEjemplo } from '../../src/nucleo/ejemplo';
import { type Pulso, golpeEn } from '../../src/montaje/compas';
import { type OpTaller, abrirZip, armarPedido, crc32, escribir, leerManifiesto, medidaClip, pendientes, semilla } from '../../src/motores/gratis';
import { rato } from '../../src/nucleo/util';

const azar = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const TODO: OpTaller = { que: 'todo', motor: 'anime', calidad: 'normal' };
const taller = join(import.meta.dirname, '../../taller');
const pelea = (seg = 60, a = 'Zafira del Norte', b = 'Orlán Quebracho'): Proyecto => { const p = { ...proyectoNuevo(a, b), id: 'f_prueba01' }; p.ajustes = { ...p.ajustes, segundos: seg }; p.poder = poderLocal(p); Object.assign(p, repartoLocal(p, 3)); p.planos = guionLocal(p, 3); return validarProyecto(JSON.parse(JSON.stringify(p))); };
const pieza = (h: string, tipo: 'imagen' | 'video' = 'imagen') => ({ id: `r${h}`, tipo, origen: 'taller' as const, blob: 'n:x', tarea: h, creado: 1 });
/** El mismo lector que usa el cuaderno. */
const enPython = (codigo: string, entrada: string): string => execFileSync('python3', ['-c', `import sys\nsys.path.insert(0, ${JSON.stringify(taller)})\nsys.dont_write_bytecode = True\nimport json, taller\nt = sys.stdin.read()\n${codigo}`], { input: entrada, encoding: 'utf8' });

describe('el pedido al taller gratis', () => {
  it('el cuaderno lo lee entero y entiende lo mismo que la app', () => {
    const p = pelea(), q = armarPedido(p, TODO), leido = JSON.parse(enPython('print(json.dumps(taller.leer_pedido(t)))', `Pega esto:\n${q.texto.slice(0, 90)}\n${q.texto.slice(90)}\n`));
    const pide = p.planos.map((x, i) => ({ x, n: i + 1 })).filter((y) => conDibujo(y.x)); expect(pide).toHaveLength(p.planos.length - 1); expect(leido.planos).toHaveLength(pide.length); expect(leido.fichas.map((f: { l: string }) => f.l)).toEqual(['A', 'B']); expect([leido.id, leido.motor, leido.calidad, leido.formato]).toEqual([p.id, 'anime', 'normal', '16:9']);
    leido.planos.forEach((x: Record<string, unknown>, i: number) => { const o = q.orden.planos[i]!; expect([x.id, x.n, x.img, x.s, x.ref, x.f, x.fps, x.vid]).toEqual([pide[i]!.x.id, pide[i]!.n, o.img, o.s, o.ref, o.f ?? 0, o.fps ?? 16, o.vid ?? '']); });
  });
  it('un pedido cortado se nota', () => { const t = armarPedido(pelea(30), TODO).texto; for (const malo of [t.slice(0, -40), t.slice(0, 200) + t.slice(210)]) expect(enPython('try:\n    taller.leer_pedido(t); print("entra")\nexcept taller.Aviso as e:\n    print(e)', malo)).toContain('cortado'); });
  it('lo que escribiste en la portada nunca llega a los dibujos', () => { for (const [a, b] of [['Zafira del Norte', 'Orlán Quebracho'], ['Tormenta', 'El Gran Quebrantahuesos']] as const) { const q = armarPedido(pelea(60, a, b), TODO), t = JSON.stringify([q.orden.fichas, q.orden.planos]).toLowerCase(); for (const n of [a, b]) expect(t).not.toContain(n.toLowerCase()); } });
  it('cabe en el lector de texto del dibujante y termina como pide el animador', () => { const q = armarPedido(peleaEjemplo(), TODO); for (const x of q.orden.planos) { expect(x.img.split(/\s+/).length, x.img).toBeLessThan(340); if (x.f) expect(x.vid).toMatch(/aesthetic score: 5\.5\. motion score: [34]\.0\. There is no text in the video\.$/); } for (const x of armarPedido(peleaEjemplo(), { ...TODO, motor: 'rapido' }).orden.planos) expect(x.vid ?? '').not.toContain('score'); });
  it('los clips miden 4k+1 cuadros y cubren el plano', () => {
    for (let dur = 12; dur <= 360; dur += 7) for (const accion of ['punetazo', 'paisaje'] as const) { const x = { ...validarPlano({ accion, dur }), dur } as Plano, { f, fps } = medidaClip(x); expect((f - 1) % 4).toBe(0); expect(f).toBeGreaterThanOrEqual(9); expect(f).toBeLessThanOrEqual(81); if (dur <= 160) expect(f / fps, `${accion} ${dur}`).toBeGreaterThanOrEqual(dur / 24); }
    expect(conClip({ ...validarPlano({}), dur: 8 })).toBe(false); expect(medidaClip({ ...validarPlano({}), dur: 8 }).f).toBe(0);
  });
  it('solo pide lo que falta, y anima el mismo dibujo que ya tienes', () => {
    const p = pelea(30), [a, b, c] = p.planos as [Plano, Plano, Plano]; p.luchadores![0].ficha = pieza('aaaaaaaaaa'); p.luchadores![1].ficha = pieza('bbbbbbbbbb');
    p.planos.forEach((x, i) => { x.imagen = pieza(`c${String(i).padStart(9, '0')}`); if (conClip(x)) x.video = pieza(`d${String(i).padStart(9, '0')}`, 'video'); }); expect(pendientes(p)).toHaveLength(0);
    delete a.video; b.rehacer = 'imagen'; b.semilla = 1; c.rehacer = 'video'; c.semillaVideo = 2; const q = armarPedido(p, TODO), [x, y, z] = q.orden.planos;
    expect(q.orden.planos).toHaveLength(3); expect([q.fichas, q.dibujos, q.clips, q.adjuntos.length]).toEqual([0, 1, 3, 0]); expect(q.orden.fichas.every((f) => /^[ab]{10}$/.test(f.usa!))).toBe(true);
    expect([x!.usa, y!.usa, z!.usa]).toEqual(['c000000000', undefined, 'c000000002']); expect(y!.s).not.toBe(semilla(b.id)); expect(z!.sv).toBe(semilla(`v${c.id}`, 2)); expect(z!.s).toBe(semilla(c.id));
    const solo = armarPedido(p, { ...TODO, que: 'dibujos' }); expect([solo.orden.solo, solo.orden.planos.length, solo.clips]).toEqual(['dibujos', 1, 0]);
  });
  it('un impacto se dibuja con tinta y sin fichas, y los colores del plano llegan al dibujante', () => { const p = pelea(60), q = armarPedido(p, TODO), de = (id: string) => q.orden.planos.find((x) => x.id === id)!; for (const x of p.planos) { if (x.accion === 'cartel') { expect(de(x.id)).toBeUndefined(); continue; } const o = de(x.id); if (x.accion === 'impacto') { expect(o.ref).toEqual([]); expect(o.f).toBeUndefined(); expect(o.img).toMatch(/impact frame/); } if (x.tono === 'dorado') expect(o.img).toContain('golden sun'); if (x.accion === 'detalle') expect(o.img).toContain('no face'); } expect(p.planos.filter((x) => x.accion === 'impacto').length).toBeGreaterThan(1); });
  it('un dibujo tuyo viaja dentro del pedido', () => { const p = pelea(30); p.planos[1]!.imagen = { id: 'r1', tipo: 'imagen', origen: 'archivo', blob: 'n:mio', creado: 1 }; p.luchadores![0].ficha = { id: 'r2', tipo: 'imagen', origen: 'archivo', blob: 'n:ficha', creado: 1 }; const q = armarPedido(p, TODO); expect(q.adjuntos).toEqual([{ nombre: 'dibujos/02', blob: 'n:mio' }, { nombre: 'dibujos/ficha-A', blob: 'n:ficha' }]); expect(q.orden.planos[1]!.trae).toBe(true); expect(q.orden.planos[0]!.trae).toBeUndefined(); expect(q.fichas).toBe(1); });
  it('la versión que se repite sobrevive al guardado', () => { const p = pelea(30); Object.assign(p.planos[0]!, { rehacer: 'video', semillaVideo: 3, semilla: 2 }); Object.assign(p.luchadores![1], { rehacer: 'imagen', semilla: 1 }); const q = validarProyecto(JSON.parse(JSON.stringify(p))); expect(q).toEqual(p); });
  it('sin guion no hay pedido', () => { expect(() => armarPedido(proyectoNuevo('a', 'b'), TODO)).toThrow('guion'); });
  it('la suma es la de siempre', () => { expect(crc32(strToU8('123456789'))).toBe(0xcbf43926); expect(escribir({ v: 1, id: 'x', titulo: '', formato: '16:9', motor: 'anime', calidad: 'normal', fichas: [], planos: [] })).toMatch(/^PELEA1\.[\w-]+\.[0-9a-f]{8}$/); });
  it('dice el tiempo como lo diría una persona', () => { expect([3, 22, 50, 58, 88, 121, 155].map(rato)).toEqual(['unos 5 minutos', 'unos 20 minutos', 'unos 50 minutos', 'alrededor de una hora', 'alrededor de una hora y media', 'unas 2 horas', 'unas 2 horas y media']); });
});

describe('lo que vuelve del taller', () => {
  it('abre archivos comprimidos y sin comprimir', async () => { const largo = 'agua '.repeat(9000), z = zipSync({ 'a/ñandú.txt': [strToU8(largo), { level: 9 }], 'b.bin': [new Uint8Array([1, 2, 3]), { level: 0 }], 'vacio/': new Uint8Array(0) }), m = await abrirZip(new Blob([z as Uint8Array<ArrayBuffer>])); expect([...m.keys()]).toEqual(['a/ñandú.txt', 'b.bin']); expect(new TextDecoder().decode(await m.get('a/ñandú.txt')!())).toBe(largo); expect([...(await m.get('b.bin')!())]).toEqual([1, 2, 3]); });
  it('un ZIP a medias o de otra cosa se explica', async () => { const z = zipSync({ 'a.txt': strToU8('hola'.repeat(100)) }) as Uint8Array<ArrayBuffer>; await expect(abrirZip(new Blob([z.slice(0, z.length - 30)]))).rejects.toThrow('completo'); await expect(abrirZip(new Blob(['hola']))).rejects.toThrow('completo'); expect(() => leerManifiesto('')).toThrow('no es del taller'); expect(() => leerManifiesto('{"v":9,"taller":true,"piezas":[]}')).toThrow('más nuevo'); });
  it('lee el ZIP que empaqueta el cuaderno', async () => {
    const p = pelea(30), q = armarPedido(p, TODO), d = mkdtempSync(join(tmpdir(), 'taller-')), sal = join(d, 'x.zip'); writeFileSync(join(d, 'pedido.json'), enPython('print(json.dumps(taller.leer_pedido(t)))', q.texto));
    enPython(`import pathlib\no = taller.Obra(${JSON.stringify(d)})\nfor f in o.p['fichas']: o.ficha(f['l']).write_bytes(b'ficha' + f['l'].encode())\nfor x in o.p['planos'][:3]: o.dibujo(x['n']).write_bytes(b'dibujo')\no.clip(o.p['planos'][0]['n']).write_bytes(b'clip') if o.p['planos'][0]['f'] else None\ntaller.empaquetar(o, ${JSON.stringify(sal)})`, '');
    const z = await abrirZip(new Blob([readFileSync(sal)])), m = leerManifiesto(new TextDecoder().decode(await z.get('manifiesto.json')!())); expect(m.id).toBe(p.id); expect(m.piezas.filter((x) => x.tipo === 'ficha').map((x) => x.l)).toEqual(['A', 'B']); expect(m.piezas.filter((x) => x.tipo === 'dibujo').map((x) => x.id)).toEqual(p.planos.slice(0, 3).map((x) => x.id)); expect(m.faltan).toBeGreaterThan(5); expect(m.piezas.every((x) => /^[0-9a-f]{10}$/.test(x.h) && z.has(x.archivo))).toBe(true);
  });
});

describe('el golpe del clip se busca igual en los dos lados', () => {
  it('el taller y la app dan el mismo segundo', () => {
    const r = azar(7), clips = Array.from({ length: 40 }, (_, k) => Array.from({ length: 9 + (k % 9) * 8 }, (_, i): Pulso => { const pega = r() < 0.08; return { s: i / (k % 2 ? 24 : 16), cambio: i ? (pega ? 0.1 + r() * 0.5 : 0.01 + r() * 0.02) : 0, luz: pega && r() < 0.5 ? 0.7 + r() * 0.3 : 0.25 + r() * 0.1 }; }));
    const py = JSON.parse(enPython('print(json.dumps([taller.golpe_en([tuple(x) for x in c]) for c in json.loads(t)]))', JSON.stringify(clips.map((c) => c.map((x) => [x.s, x.cambio, x.luz]))))) as (number | null)[];
    const ts = clips.map(golpeEn); expect(py).toEqual(ts); expect(ts.filter((x) => x !== null).length).toBeGreaterThan(8); expect(ts.some((x) => x === null)).toBe(true);
  });
});
