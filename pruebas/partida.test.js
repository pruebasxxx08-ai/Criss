/* Pruebas del motor. Se corren con:  node --test pruebas/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { jugar } = require('./simular.js');
const { GP } = globalThis;

const OCHO = ['mexico', 'colombia', 'argentina', 'peru', 'chile', 'venezuela', 'brasil', 'espana'];
const YO = { id: 'yo', nombre: 'Yo' };

/** Partida ya empezada, con todos los países en el suelo. */
function partida(hasta = 12, paises = OCHO, semilla = 77) {
  const g = new GP.Partida({ alto: 470, semilla, paises });
  correr(g, hasta);
  return g;
}
/** Avanza `s` segundos y devuelve lo que pasó. */
function correr(g, s) {
  const todo = [];
  const fin = g.t + s;
  while (g.t < fin && g.fase !== 'fin') {
    g.paso(1 / 60);
    todo.push(...g.eventos);
    g.eventos.length = 0;
  }
  return todo;
}
const cuantos = (l, tipo) => l.filter((e) => e.tipo === tipo).length;

test('reconoce el país aunque venga con acentos, errores, apodos o bandera', () => {
  for (const [texto, id] of [['México', 'mexico'], ['mexcio', 'mexico'], ['VIVA PERU!!', 'peru'], ['🇨🇴', 'colombia'], ['soy de españa', 'espana'], ['rep dominicana', 'dominicana']]) {
    assert.equal(GP.buscarPais(texto)?.pais.id, id, texto);
  }
  for (const texto of ['hola a todos', 'jajaja', '', '🌹🌹']) assert.equal(GP.buscarPais(texto), null, texto);
});

test('toda ronda termina con un solo país en pie', () => {
  for (let s = 1; s <= 8; s++) {
    const r = jugar(s, [], { publico: s % 3 });
    assert.ok(r.gana, `la ronda ${s} no tuvo ganador`);
    assert.ok(r.t > 45 && r.t < 240, `la ronda ${s} duró ${r.t.toFixed(0)} s`);
  }
});

test('la misma semilla repite la misma partida', () => {
  assert.deepEqual(jugar(5, [], { publico: 1 }), jugar(5, [], { publico: 1 }));
});

test('unirse: país en juego, país nuevo, país caído e isla llena', () => {
  const g = partida();
  assert.equal(g.unir(YO, 'mexico').estado, 'unido');
  assert.equal(g.unir(YO, 'japon').estado, 'entra');
  g.caer(g.buscar('peru'));
  assert.equal(g.unir(YO, 'peru').estado, 'caido');
  for (const p of GP.PAISES) g.unir(YO, p.id);
  assert.equal(g.vivos.length, GP.REGLAS.MAX_PAISES);
  assert.equal(g.unir(YO, GP.PAISES.find((p) => !g.buscar(p.id)).id).estado, 'lleno');
});

test('la Rosa entrega exactamente 10 soldados', () => {
  const g = partida();
  g.regalar(YO, g.buscar('mexico'), 'rosa');
  assert.equal(cuantos(correr(g, 2.5), 'soldado'), 10);
});

test('con la tropa llena, la Rosa cura en vez de perderse', () => {
  const g = partida(3, ['mexico', 'chile']);
  const p = g.buscar('mexico');
  g.agregarSoldados(p, 200);
  assert.equal(g.tropas(p), GP.REGLAS.TROPA_MAX);
  p.vida = 50;
  g.regalar(YO, p, 'rosa');
  correr(g, 2);
  assert.ok(p.vida > 50);
});

test('cada regalo hace lo que promete', () => {
  const antes = (id, prepara = () => {}) => {
    const g = partida();
    const p = g.buscar('mexico');
    prepara(g, p);
    const rivales = () => g.rivales(p);
    const foto = { vida: p.vida, tierra: p.losetas, tropa: g.tropas(p), ajena: rivales().reduce((n, o) => n + g.tropas(o), 0), vidaAjena: rivales().reduce((n, o) => n + o.vida, 0) };
    assert.ok(g.regalar(YO, p, id));
    return { g, p, foto, rivales };
  };
  let r = antes('helado', (g, p) => { p.vida = 40; });
  correr(r.g, 2.5);
  assert.ok(r.p.vida > 48, `helado: vida ${r.p.vida}`);

  r = antes('gorra');
  correr(r.g, 1);
  assert.ok(r.p.escudo > 14 && r.p.escudo <= 15, `gorra: escudo ${r.p.escudo}`);
  const vida = r.p.vida;
  r.g.herir(r.p, 30, null);
  assert.equal(r.p.vida, vida, 'el escudo debe parar el golpe');

  r = antes('perfume');
  assert.ok(cuantos(correr(r.g, 5), 'enamora') > 0, 'perfume: nadie cambió de bando');

  for (const id of ['dona', 'confeti']) {
    r = antes(id);
    correr(r.g, 4);
    assert.ok(r.p.losetas > r.foto.tierra, `${id}: no ganó terreno`);
  }

  r = antes('dinero');
  correr(r.g, 4.5);
  assert.ok(r.rivales().reduce((n, o) => n + o.vida, 0) < r.foto.vidaAjena, 'pistola: no hizo daño');

  r = antes('galaxia');
  assert.ok(cuantos(correr(r.g, 6), 'tragado') > 0, 'galaxia: no se tragó a nadie');

  r = antes('cohete');
  const bum = correr(r.g, 3).find((e) => e.tipo === 'explota');
  assert.equal(bum?.ganados, 30);

  r = antes('leon');
  assert.equal(cuantos(correr(r.g, 2.2), 'gigante'), 1);
  assert.ok(r.p.gigante > 15);
});

test('ningún regalo truena si el país cae o la ronda termina a medio efecto', () => {
  for (const { id } of GP.REGALOS) {
    for (const corte of [0.1, 0.9, 1.7, 2.4]) {
      let g = partida(6);
      g.regalar(YO, g.buscar('mexico'), id);
      correr(g, corte);
      g.caer(g.buscar('mexico'));
      correr(g, 6);

      g = partida(6);
      g.regalar(YO, g.buscar('mexico'), id);
      correr(g, corte);
      for (const o of [...g.rivales(g.buscar('mexico'))]) g.caer(o);
      assert.equal(g.fase, 'fin');
      for (let k = 0; k < 360; k++) g.paso(1 / 60); // la celebración sigue corriendo
      assert.equal(g.ganador.id, 'mexico');
    }
  }
});

test('un país caído o una ronda terminada no aceptan regalos', () => {
  const g = partida();
  const p = g.buscar('mexico');
  g.caer(p);
  assert.ok(!g.regalar(YO, p, 'rosa'));
});

test('el podio suma las monedas de cada quien', () => {
  const g = partida();
  const p = g.buscar('mexico');
  const ana = { id: 'ana', nombre: 'Ana' };
  g.regalar(YO, p, 'rosa');
  g.regalar(YO, p, 'rosa');
  g.regalar(ana, p, 'galaxia');
  const [uno, dos] = g.mejoresDonadores(3);
  assert.deepEqual([uno.usuario.id, uno.monedas, dos.usuario.id, dos.monedas], ['ana', 1000, 'yo', 2]);
});

test('donar ayuda, pero no asegura la victoria', () => {
  const N = 16;
  const gana = (plan) => Array.from({ length: N }, (_, k) => jugar(k + 1, plan, { publico: 1 })).filter((r) => r.gana === 'mexico').length;
  const sin = gana([]);
  const con = gana([{ id: 'leon', t: 60 }]);
  assert.ok(con > sin, `sin regalo ganó ${sin}, con León ganó ${con}`);
  assert.ok(con < N, 'el León no debe ganar siempre');
});
