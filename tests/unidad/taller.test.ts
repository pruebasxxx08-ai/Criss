import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { ACCIONES, type Plano, type Proyecto, conClip, conDibujo } from '../../src/nucleo/tipos';
import { proyectoNuevo, validarPlano, validarProyecto } from '../../src/nucleo/validar';
import { poderLocal, repartoLocal, guionLocal, hacerPlano } from '../../src/ia/plantillas';
import { guionEjemplo, peleaEjemplo } from '../../src/nucleo/ejemplo';
import { esDeMuestra, urlMuestra } from '../../src/nucleo/muestra';
import { type Pulso, golpeEn } from '../../src/montaje/compas';
import { corto, cuadraBoceto, enPantalla, literal, nombrar, ordenImagen, vistaDe, soloForma } from '../../src/ia/dibujante';
import { type OpTaller, abrirZip, armarPedido, crc32, escribir, leerManifiesto, medidaClip, pendientes, semilla } from '../../src/motores/gratis';
import { rato } from '../../src/nucleo/util';

const azar = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const TODO: OpTaller = { que: 'todo', calidad: 'normal' };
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
  it('cabe en el lector de texto del dibujante, y el taller añade lo que pide cada animador', () => {
    const q = armarPedido(guionEjemplo(), TODO); for (const x of q.orden.planos) { expect(x.img.split(/\s+/).length, x.img).toBeLessThan(360); expect(x.vid ?? '').not.toMatch(/score|Japanese anime style/); }
    const [gen, sora] = JSON.parse(enPython("p = taller.leer_pedido(t)\nprint(json.dumps([[taller.orden_de(x, taller.CATALOGO[m]) for x in p['planos'] if x['f']] for m in ('animegen', 'anisora')]))", q.texto)) as [string[], string[]]; expect(gen.length).toBeGreaterThan(20);
    for (const t of gen) expect(t).toMatch(/^Japanese anime style, /); for (const t of sora) expect(t).toMatch(/aesthetic score: 5\.5\. motion score: [34]\.0\. There is no text in the video\.$/); expect(new Set(sora.map((t) => /motion score: (\S+)/.exec(t)![1])).size).toBe(2);
  });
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
  it('la prueba es una escena corta y seguida, con un golpe y los dos luchadores', () => {
    for (const p of [guionEjemplo(), pelea(60), pelea(30)]) {
      const q = armarPedido(p, { ...TODO, que: 'prueba' }), todo = armarPedido(p, TODO), n = q.orden.planos.map((x) => x.n); expect(q.clips).toBe(3); expect(q.fichas).toBe(2); expect(q.orden.solo).toBeUndefined();
      const entre = todo.orden.planos.filter((x) => x.n >= n[0]! && x.n <= n.at(-1)!).map((x) => x.n); expect(n, 'hay huecos en la escena').toEqual(entre); expect(q.orden.planos[0]!.f).toBeGreaterThan(0); expect(q.orden.planos.at(-1)!.f).toBeGreaterThan(0);
      const xs = n.map((i) => p.planos[i - 1]!); expect(xs.some((x) => x.golpe >= 0)).toBe(true); expect(new Set(xs.flatMap(enPantalla)).size).toBe(2); expect(q.minutos).toBeLessThan(50); expect(q.minutos).toBeLessThan(todo.minutos / 2);
      // Lo que hizo la prueba no se repite: el pedido entero lleva las mismas órdenes y semillas.
      for (const x of q.orden.planos) expect(todo.orden.planos.find((y) => y.n === x.n)).toEqual(x); expect(todo.orden.fichas).toEqual(q.orden.fichas);
    }
    const p = pelea(30); for (const x of p.planos.slice(2)) { x.imagen = pieza('cccccccccc'); if (conClip(x)) x.video = pieza('dddddddddd', 'video'); } expect(pendientes(p, 'prueba')).toEqual(pendientes(p));
  });
  it('de tinta se dice la forma de cada luchador, nunca sus colores', () => {
    expect(soloForma('Tall woman, light warm skin, short asymmetrical teal hair with one thin braid, calm violet eyes, sleeveless ivory long coat with indigo trim open at the front, dark-red boots, bronze buckle, carries a long glaive with a curved pale steel blade, pale cyan lightning around her')).toBe('Tall woman, short asymmetrical hair with one thin braid, sleeveless long coat, boots, carries a long glaive with a curved blade');
    const p = pelea(60), q = armarPedido(p, TODO); let n = 0;
    for (const x of p.planos) if (x.accion === 'impacto') {
      const o = q.orden.planos.find((y) => y.id === x.id)!.img, cuerpo = o.split('\n').filter((l) => /^Fighter [AB] is /.test(l)); n++;
      expect(cuerpo.length).toBeGreaterThan(0); expect(o).toMatch(/Strictly (black|grey)/);
      for (const l of cuerpo) expect(l.replace(/^Fighter [AB] is [^:]*: /, '')).not.toMatch(/\b(teal|ivory|indigo|copper|moss|bronze|amber|cyan|orange|red|blue|green|skin|eyes)\b/i);
    }
    expect(n).toBeGreaterThan(1);
  });
  it('un impacto se dibuja con tinta y sin fichas, y los colores del plano llegan al dibujante', () => { const p = pelea(60), q = armarPedido(p, TODO), de = (id: string) => q.orden.planos.find((x) => x.id === id)!; for (const x of p.planos) { if (x.accion === 'cartel') { expect(de(x.id)).toBeUndefined(); continue; } const o = de(x.id); if (x.accion === 'impacto') { expect(o.ref).toEqual([]); expect(o.f).toBeUndefined(); expect(o.img).toMatch(/impact frame/); } if (x.tono === 'dorado') expect(o.img).toContain('golden sun'); if (x.accion === 'detalle') expect(o.img).toContain('No face'); } expect(p.planos.filter((x) => x.accion === 'impacto').length).toBeGreaterThan(1); });
  it('un golpe se cuenta con los dos o con uno solo, y entonces nadie más se nombra', () => {
    const p = pelea(60), fuera = new Set(['paisaje', 'presentacion', 'mirada', 'detalle', 'carga', 'carrera', 'vuelo', 'caida', 'dialogo', 'cartel', 'energia', 'tecnica', 'impacto']);
    for (const accion of ACCIONES) { const tomas = new Set<string>(); for (let i = 0; i < 3; i++) { const x = hacerPlano(p, accion, 'B', 0, {}, i), en = enPantalla(x); expect(x.imagenEn, accion).not.toMatch(/\b(rival|opponent|enemy)\b/); if (!fuera.has(accion)) { tomas.add(en.join('')); if (en.length === 1) { expect(x.videoEn, accion).not.toMatch(new RegExp(`fighter ${en[0] === 'A' ? 'B' : 'A'}\\b`)); expect(vistaDe(x), accion).toBe('cuerpo'); expect(ordenImagen(p, x, [en[0]!])).toContain('Only this one fighter is in the frame'); expect(cuadraBoceto(x)).toBe(false); } else expect(cuadraBoceto(x), accion).toBe(en.length === 2); if (!en.length) expect(ordenImagen(p, x)).not.toMatch(/Fighter [AB]|in the frame|Bare hands|weapon|[Pp]ose/); } if (accion === 'vuelo' || accion === 'caida') expect(en, accion).toEqual(['A']); }
      if (accion === 'punetazo' || accion === 'patada' || accion === 'rafaga' || accion === 'tajo') expect([...tomas].sort(), accion).toEqual(['A', 'AB', 'B']); if (accion === 'gancho' || accion === 'esquiva') expect([...tomas].sort(), accion).toEqual(['A', 'B']); if (accion === 'final') expect([...tomas]).toEqual(['B']); if (accion === 'choque' || accion === 'guardia') expect([...tomas], accion).toEqual(['AB']); if (accion === 'explosion') expect([...tomas].sort()).toEqual(['', 'AB']); }
    const de = (accion: Plano['accion'], imagenEn: string) => enPantalla({ ...validarPlano({ accion, quien: 'A' }), imagenEn });
    expect(de('punetazo', 'fighter A hits the jaw of the rival')).toEqual(['A', 'B']); expect(de('mirada', 'the eyes of fighter A locked on the rival')).toEqual(['A']); expect(de('energia', 'fighter A lifts one hand')).toEqual(['A']); expect(de('tecnica', 'fighter A sends the wave toward the rival')).toEqual(['A']); expect(de('tecnica', 'fighter A aims at fighter B')).toEqual(['A', 'B']); expect(de('explosion', 'a dome of light, two tiny silhouettes inside')).toEqual([]); expect(de('explosion', 'both fighters shield their eyes')).toEqual(['A', 'B']); expect(de('explosion', '')).toEqual(['A', 'B']); expect(de('dialogo', 'fighter A speaks to the rival')).toEqual(['A']);
  });
  it('de cerca se pide solo lo que se ve', () => {
    const p = guionEjemplo(), q = armarPedido(p, TODO), vistos = { ojos: 0, cara: 0, pieza: 0 };
    p.planos.forEach((x, i) => {
      const o = q.orden.planos.find((y) => y.n === i + 1), v = vistaDe(x); if (!o || x.accion === 'impacto') return;
      if (v === 'cuerpo') { expect(o.cara).toBeUndefined(); if (o.ref.length === 2) { expect(o.img).toMatch(/The woman is the one in image 1: [^]*The man is the one in image 2: /); expect(o.img).not.toMatch(/fighter [AB]\b/i); expect(o.img.indexOf('The woman is')).toBeGreaterThan(60); } else if (o.ref.length) expect(o.img).toContain('character sheet of fighter'); else expect(o.img).not.toMatch(/Fighter [AB]:|two arms|small figures/); expect(o.img.includes('Place:')).toBe(x.tono !== 'recuerdo'); return; }
      vistos[v]++; expect(o.img.match(/close-up/gi), o.img).toHaveLength(1); expect(o.img).not.toMatch(v === 'cara' ? /character sheet|Place:|cranes/i : /character sheet|quarry|Place:/i);
      if (v === 'pieza') { expect(o.ref).toEqual([]); expect(o.cara).toBeUndefined(); expect(o.img).not.toMatch(/trousers|buckle|hair/); return; }
      expect(o.ref).toHaveLength(1); expect(o.cara).toBe(true); expect(o.img).toContain(`the face of fighter ${o.ref[0]}`); expect(o.img).not.toMatch(/boots|coat|trousers|glaive|buckle/); expect(o.img).toMatch(o.ref[0] === 'A' ? /teal hair/ : /red beard/);
    });
    expect(Math.min(...Object.values(vistos))).toBeGreaterThan(2);
    const de = (id: string) => q.orden.planos.find((x) => x.id === id)!; expect(de('ej24').ref).toEqual([]); expect(de('ej45').ref).toEqual([]); expect(de('ej03').ref).toEqual(['A', 'B']); expect(de('ej27').ref).toEqual(['B']);
    expect(de('ej45').vid).toMatch(/Very slow push-in.*never stop moving/); expect(de('ej28').vid).toContain('misses'); expect(de('ej28').vid).not.toContain('white flash'); expect(de('ej12').vid).toContain('the hit lands'); expect(de('ej26').vid).not.toContain('hit');
    const hueco = q.orden.planos.find((x) => x.id === 'ej29')!; expect(hueco.img).toContain('Fighter B: brown skin'); expect(hueco.img).not.toContain('Fighter A');
    const dos = validarPlano({ accion: 'punetazo', encuadre: 'primer', imagen: 'the fist of fighter A meets the guard of fighter B' }); expect(vistaDe(dos)).toBe('cuerpo'); expect(ordenImagen(p, dos, ['A', 'B'])).toMatch(/Tight close shot of the two fighters, cropped at the chest\. The fist of the woman with short[^]* teal hair meets the guard of the man with a shaved head\.[^]*never standing face to face[^]*The woman is the one in image 1[^]*The man is the one in image 2/);
  });
  it('la orden de movimiento solo nombra lo que se ve y no lleva comparaciones', () => {
    const p = guionEjemplo(), q = armarPedido(p, TODO), de = (id: string) => q.orden.planos.find((x) => x.id === id)!.vid!;
    expect(de('ej02')).toMatch(/^White steam rises.*The air and the light never stop moving\.$/); expect(de('ej02')).not.toMatch(/hair|cloth/i); expect(de('ej07')).toMatch(/Hair and light never stop/); expect(de('ej04')).toMatch(/Hair, cloth and light never stop/); expect(de('ej45')).toMatch(/The air and the light never stop/);
    for (const x of q.orden.planos) expect(x.vid ?? '', x.id).not.toMatch(/\b(curtain|veil|blanket|carpet|sheet)s? of\b|\blike\b/i);
    for (const accion of ACCIONES) for (let i = 0; i < 3; i++) expect(hacerPlano(pelea(60), accion, 'A', 0, {}, i).videoEn, accion).not.toMatch(/\blike\b|\b(curtain|veil|blanket|carpet|sheet|rain|shower|storm|sea)s? of\b/i);
    expect(literal('Two thick curtains of smoke fall, a storm of sparks crosses the frame and the sea stays calm')).toBe('smoke fall, sparks crosses the frame and the sea stays calm');
  });
  it('el detalle de una mano enseña una sola, con lo que lleva puesto', () => {
    const p = guionEjemplo(), de = (id: string) => ordenImagen(p, p.planos.find((x) => x.id === id)!), una = 'One single hand in the whole picture.';
    for (const id of ['ej01', 'ej11', 'ej39']) expect(de(id), id).toContain(una);
    expect(de('ej39')).toMatch(/Fighter B: .*brown skin.*bandages.*forearms/); expect(de('ej02')).not.toContain(una); expect(de('ej02')).not.toMatch(/bandages/); expect(de('ej37')).not.toContain(una);
    expect(ordenImagen(p, { ...validarPlano({ accion: 'detalle', quien: 'A' }), imagenEn: 'macro close-up of both hands of fighter A gripping the shaft' })).not.toContain(una);
  });
  it('un impacto de tinta solo describe a quien nombra', () => {
    const p = guionEjemplo(), de = (imagenEn: string) => ordenImagen(p, { ...validarPlano({ accion: 'impacto' }), imagenEn });
    expect(de('two fists touch, cracks of light')).not.toMatch(/Fighter [AB] is/); expect(de('the body of fighter B bent in half around a blow')).toMatch(/Fighter B is/); expect(de('the body of fighter B bent in half around a blow')).not.toMatch(/Fighter A is/); expect(de('both fighters thrown apart')).toMatch(/Fighter A is[^]*Fighter B is/);
    for (const x of p.planos.filter((q) => q.accion === 'impacto')) expect(ordenImagen(p, x)).toMatch(/Violent diagonal composition/);
  });
  it('el puño que entra al cuadro es del otro, con su piel, y uno solo', () => {
    const p = guionEjemplo(), de = (id: string) => ordenImagen(p, p.planos.find((x) => x.id === id)!, ['A']), entra = /^(One single|The) (arm|leg)s? (that )?enters? .*$/m;
    for (const id of ['ej19', 'ej28']) expect(entra.exec(de(id))?.[0], id).toBe('One single arm enters from the edge of the frame and belongs to somebody else: brown skin. No other hands or arms from outside.');
    for (const id of ['ej17', 'ej26', 'ej40', 'ejfin', 'ej42']) expect(de(id), id).not.toMatch(entra);
    const x = validarPlano({ accion: 'patada', quien: 'B', encuadre: 'medio' }); x.imagenEn = 'fighter A folds around the kick of a heavy boot that enters from the edge of the frame'; expect(entra.exec(ordenImagen(p, x))?.[0]).toMatch(/^One single leg .*brown skin, heavy moss-green work trousers, dark boots\./);
    const y = validarPlano({ accion: 'rafaga', quien: 'B' }); y.imagenEn = 'fighter A guards her head under a storm of burning fists'; expect(entra.exec(ordenImagen(p, y))?.[0]).toMatch(/^The arms that enter/);
  });
  it('de noche o en rojo el cielo del lugar no lleva la contraria', () => {
    const p = guionEjemplo(), pide = (tono: Plano['tono'], en?: string) => { if (en) p.escenario!.en = en; const o = ordenImagen(p, { ...validarPlano({ accion: 'paisaje', imagen: 'the empty place, nobody in sight' }), tono }); return /^Place: .*$/m.exec(o)![0]; };
    expect(pide('normal')).toMatch(/dusk sky.*golden dusk light/); expect(pide('noche')).toMatch(/quarry.*cranes.*night, moonlight/); expect(pide('noche')).not.toMatch(/dusk|orange|golden/); expect(pide('rojo')).not.toMatch(/dusk|orange|golden|night/);
    expect(pide('noche', 'a stone courtyard at dawn, mist between the lanterns, a pale morning sky')).toBe('Place: a stone courtyard, mist between the lanterns. night, moonlight and glow.');
  });
  it('con los dos en el cuadro cada uno se nombra por lo que lo distingue', () => {
    const p = guionEjemplo(), [a, b] = p.luchadores!, x = validarPlano({ accion: 'patada', imagen: 'fighter A kicks fighter B, fighter A lands' }), con = (u: string, v: string) => { a.aspectoEn = u; b.aspectoEn = v; return nombrar([a, b], x.imagenEn); };
    expect(con('adult woman, short teal hair, long coat', 'huge man, bald, red beard')).toBe('the woman with short teal hair kicks the bald man, the woman lands');
    expect(con('adult woman, short teal hair, long coat', 'adult woman, long red hair, red dress')).toBe('the woman with short teal hair kicks the woman with long red hair, the woman with short teal hair lands');
    expect(con('adult man, short black hair, coat', 'adult man, short black hair, armor')).toBe('the man with short black hair on the left kicks the man with short black hair on the right, the man with short black hair on the left lands');
    a.aspecto.arma = b.aspecto.arma = 'ninguna'; expect(ordenImagen(p, x, ['A', 'B'])).toContain('Bare hands, no weapons.'); a.aspecto.arma = 'katana'; expect(ordenImagen(p, x, ['A', 'B'])).toMatch(/Only one weapon in the picture, in the hands of the man with short black hair on the left\. The hands of the man with short black hair on the right are empty\./);
    expect(ordenImagen(p, x, ['A', 'B', 'anterior'])).toContain('Image 3 is the previous shot'); expect(ordenImagen(p, x)).not.toMatch(/image \d/i);
  });
  it('cada orden de movimiento dice quién se mueve, y nada que congele la imagen', () => {
    for (const p of [guionEjemplo(), pelea(60), pelea(90)]) for (const o of armarPedido(p, TODO).orden.planos) {
      if (!o.vid) continue; const x = p.planos.find((y) => y.id === o.id)!, ls = p.luchadores!;
      expect(o.vid).toMatch(/^[A-Z]/); expect(o.vid).not.toMatch(/fighter [AB]\b|\b(still|frozen|freeze|motionless|holds? (the|a) pose|same (characters|place)|in every frame|animated on twos)\b/i); expect(o.vid.split(/\s+/).length, o.vid).toBeLessThan(110);
      if (/fighter A/.test(x.videoEn)) expect(o.vid.toLowerCase()).toContain(corto(ls[0]).toLowerCase()); if (/fighter B/.test(x.videoEn)) expect(o.vid.toLowerCase()).toContain(corto(ls[1]).toLowerCase());
    }
    const con = (aspectoEn: string) => corto({ ...guionEjemplo().luchadores![0], aspectoEn });
    expect(con('young woman, short asymmetrical teal hair with one long thin braid, amber eyes')).toBe('woman with short asymmetrical teal hair'); expect(con('huge man, bald, red beard')).toBe('bald man'); expect(con('tall man, shaved head with a scar')).toBe('man with a shaved head'); expect(con('a creature made of smoke')).toBe('fighter');
  });
  it('un dibujo tuyo viaja dentro del pedido', () => { const p = pelea(30); p.planos[1]!.imagen = { id: 'r1', tipo: 'imagen', origen: 'archivo', blob: 'n:mio', creado: 1 }; p.luchadores![0].ficha = { id: 'r2', tipo: 'imagen', origen: 'archivo', blob: 'n:ficha', creado: 1 }; const q = armarPedido(p, TODO); expect(q.adjuntos).toEqual([{ nombre: 'dibujos/02', blob: 'n:mio' }, { nombre: 'dibujos/ficha-A', blob: 'n:ficha' }]); expect(q.orden.planos[1]!.trae).toBe(true); expect(q.orden.planos[0]!.trae).toBeUndefined(); expect(q.fichas).toBe(1); });
  it('la versión que se repite sobrevive al guardado', () => { const p = pelea(30); Object.assign(p.planos[0]!, { rehacer: 'video', semillaVideo: 3, semilla: 2 }); Object.assign(p.luchadores![1], { rehacer: 'imagen', semilla: 1 }); const q = validarProyecto(JSON.parse(JSON.stringify(p))); expect(q).toEqual(p); });
  it('sin guion no hay pedido', () => { expect(() => armarPedido(proyectoNuevo('a', 'b'), TODO)).toThrow('guion'); });
  it('lo que viene con la app no se pide otra vez, y el taller sabe cuál es', () => {
    const p = peleaEjemplo(), con = p.planos.filter((x) => x.imagen), q = armarPedido(p, TODO), ids = [...p.luchadores!.map((l) => l.ficha), ...con.flatMap((x) => [x.imagen, x.video])].flatMap((r) => (r?.blob ? [r.blob] : []));
    expect(ids.length).toBeGreaterThan(2); for (const b of ids) { expect(esDeMuestra(b)).toBe(true); expect(urlMuestra(b), b).toBeTruthy(); }
    expect(q.adjuntos).toEqual([]); for (const x of con) { const o = q.orden.planos.find((y) => y.id === x.id); if (o) expect(o.usa).toBe(x.imagen!.tarea); } for (const f of q.orden.fichas) expect(f.usa).toMatch(/^[0-9a-f]{10}$/);
    expect(q.dibujos).toBe(p.planos.filter((x) => x.accion !== 'cartel' && !x.imagen).length); expect(q.minutos).toBeGreaterThan(30);
  });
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
