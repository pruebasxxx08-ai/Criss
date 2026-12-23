/* Mide el balance jugando cientos de partidas sin pantalla:
     node pruebas/simular.js 300
   Cada escenario le da regalos extra a México y mira cuántas rondas gana.
   Con "público" los demás países también reciben regalos, como en la prueba. */
'use strict';
require('../js/paises.js');
require('../js/regalos.js');
require('../js/partida.js');
require('../js/publico.js');
const { GP } = globalThis;

const OTROS = ['colombia', 'argentina', 'peru', 'chile', 'venezuela', 'brasil', 'espana'];

function jugar(semilla, plan = [], { likes = 0, publico = 0 } = {}) {
  const orden = ['mexico', ...OTROS].sort(() => 0); // la posición de salida la da la semilla
  const giro = semilla % orden.length;
  const g = new GP.Partida({ alto: 470, semilla: semilla * 7919 + 13, paises: [...orden.slice(giro), ...orden.slice(0, giro)] });
  const yo = g.buscar('mexico');
  const gente = new GP.Publico({ azar: GP.azarCon(semilla * 31 + 5), nivel: publico });
  const pendientes = plan.map((x) => ({ ...x }));
  const caidas = [];
  const dt = 1 / 60;
  while (g.fase !== 'fin' && g.t < 400) {
    g.paso(dt);
    gente.paso(dt, g, (e) => {
      if (e.une) g.unir(e.usuario, e.pais.id);
      else if (e.tipo === 'like') g.like(e.pais);
      else if (e.tipo === 'regalo') g.regalar(e.usuario, e.pais, e.id);
    });
    for (const x of pendientes) if (!x.hecho && g.t >= x.t) { x.hecho = true; g.regalar({ id: 'yo', nombre: 'Yo' }, yo, x.id); }
    if (likes && Math.floor(g.t * likes) !== Math.floor((g.t - dt) * likes)) g.like(yo);
    for (const e of g.eventos) if (e.tipo === 'cae') caidas.push(g.t);
    g.eventos.length = 0;
  }
  return { t: g.t, gana: g.ganador?.id, puesto: yo.puesto, caidas };
}

const cada = (id, t0, paso, n) => Array.from({ length: n }, (_, k) => ({ id, t: t0 + k * paso }));
const ESCENARIOS = {
  'sin regalos': [],
  '1 rosa': cada('rosa', 5, 1, 1),
  '10 rosas': cada('rosa', 5, 8, 10),
  '30 rosas': cada('rosa', 5, 4, 30),
  '1 helado': cada('helado', 60, 1, 1),
  '3 helados': cada('helado', 40, 30, 3),
  '1 perfume': cada('perfume', 40, 1, 1),
  '1 dona': cada('dona', 40, 1, 1),
  '1 gorra': cada('gorra', 60, 1, 1),
  '1 confeti': cada('confeti', 20, 1, 1),
  '1 pistola': cada('dinero', 60, 1, 1),
  '1 galaxia': cada('galaxia', 60, 1, 1),
  '1 cohete': cada('cohete', 60, 1, 1),
  '1 león': cada('leon', 60, 1, 1),
  'león + cohete + galaxia': [{ id: 'leon', t: 40 }, { id: 'cohete', t: 80 }, { id: 'galaxia', t: 110 }],
};

const { Worker, isMainThread, parentPort } = require('worker_threads');
const media = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);

function escenario(nombre, plan, N, publico) {
  const r = Array.from({ length: N }, (_, k) => (plan === 'likes' ? jugar(k + 1, [], { likes: 3, publico }) : jugar(k + 1, plan, { publico })));
  const t = r.map((x) => x.t);
  return [
    nombre.padEnd(28),
    `gana ${((100 * r.filter((x) => x.gana === 'mexico').length) / N).toFixed(1).padStart(5)} %`,
    ` puesto medio ${media(r.map((x) => x.puesto)).toFixed(1)}`,
    ` ronda ${media(t).toFixed(0)} s (${Math.min(...t).toFixed(0)}-${Math.max(...t).toFixed(0)})`,
    ` caídas: 1ª ${media(r.map((x) => x.caidas[0])).toFixed(0)} s, 4ª ${media(r.map((x) => x.caidas[3])).toFixed(0)} s`,
  ].join(' ');
}

if (!isMainThread) {
  parentPort.on('message', (x) => parentPort.postMessage([x[0], escenario(...x)]));
} else if (require.main === module) {
  const N = Number(process.argv[2] || 200);
  const filtro = process.argv[3];
  const publico = Number(process.argv[4] ?? 1); // 0 = nadie más dona, 1 = normal, 2 = lleno
  const lista = Object.entries({ ...ESCENARIOS, 'solo likes (3 por segundo)': 'likes' }).filter(([n]) => !filtro || n.match(filtro));
  console.log(`${N} rondas por escenario, 8 países, público ${publico} (sin ayuda, lo justo es 12.5 %)\n`);
  const salida = {};
  const porHacer = [...lista];
  const n = Math.min(lista.length, Math.max(1, require('os').cpus().length - 1));
  for (let k = 0; k < n; k++) {
    const w = new Worker(__filename);
    const sigue = () => { const x = porHacer.shift(); if (x) w.postMessage([...x, N, publico]); else w.terminate(); };
    w.on('message', ([nombre, texto]) => {
      salida[nombre] = texto;
      sigue();
      if (Object.keys(salida).length === lista.length) lista.forEach(([q]) => console.log(salida[q]));
    });
    sigue();
  }
}
module.exports = { jugar, cada };
