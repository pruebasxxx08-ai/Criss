// Constellation lettering: every glyph is a few stars joined by glowing lines (hand-made "star font"
// on a 4x6 grid, y up). Constellation(...) builds the stars (GlowField) + strokes (LineField) and
// schedules them: stars ignite one after another, each stroke is drawn from star to star.
import * as THREE from 'three';
import { GlowField, LineField } from './glow.js';

const ACC = [[1.7, 7.0], [2.9, 8.0]];
const G = {
  A: [[[0, 0], [1, 3], [2, 6], [3, 3], [4, 0]], [[1, 3], [3, 3]]],
  B: [[[0, 0], [0, 6], [3, 6], [4, 4.8], [3, 3], [0, 3]], [[3, 3], [4, 1.5], [3, 0], [0, 0]]],
  C: [[[4, 5], [3, 6], [1, 6], [0, 4.5], [0, 1.5], [1, 0], [3, 0], [4, 1]]],
  D: [[[0, 0], [0, 6], [2.5, 6], [4, 4], [4, 2], [2.5, 0], [0, 0]]],
  E: [[[4, 6], [0, 6], [0, 3], [0, 0], [4, 0]], [[0, 3], [3, 3]]],
  F: [[[4, 6], [0, 6], [0, 3], [0, 0]], [[0, 3], [3, 3]]],
  G: [[[4, 5], [3, 6], [1, 6], [0, 4.5], [0, 1.5], [1, 0], [3, 0], [4, 1.5], [4, 3], [2, 3]]],
  H: [[[0, 0], [0, 3], [0, 6]], [[4, 0], [4, 3], [4, 6]], [[0, 3], [4, 3]]],
  I: [[[1, 6], [2, 6], [3, 6]], [[2, 6], [2, 0]], [[1, 0], [2, 0], [3, 0]]],
  J: [[[4, 6], [4, 1.5], [3, 0], [1, 0], [0, 1.5]]],
  K: [[[0, 0], [0, 3], [0, 6]], [[4, 6], [0, 3], [4, 0]]],
  L: [[[0, 6], [0, 0], [4, 0]]],
  M: [[[0, 0], [0, 6], [2, 3], [4, 6], [4, 0]]],
  N: [[[0, 0], [0, 6], [4, 0], [4, 6]]],
  O: [[[1, 0], [0, 1.5], [0, 4.5], [1, 6], [3, 6], [4, 4.5], [4, 1.5], [3, 0], [1, 0]]],
  P: [[[0, 0], [0, 3], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]]],
  Q: [[[1, 0], [0, 1.5], [0, 4.5], [1, 6], [3, 6], [4, 4.5], [4, 1.5], [3, 0], [1, 0]], [[2.6, 1.6], [4.4, -0.6]]],
  R: [[[0, 0], [0, 3], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[2, 3], [4, 0]]],
  S: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]],
  T: [[[0, 6], [2, 6], [4, 6]], [[2, 6], [2, 0]]],
  U: [[[0, 6], [0, 1.5], [1, 0], [3, 0], [4, 1.5], [4, 6]]],
  V: [[[0, 6], [2, 0], [4, 6]]],
  W: [[[0, 6], [1, 0], [2, 4], [3, 0], [4, 6]]],
  X: [[[0, 6], [2, 3], [4, 0]], [[4, 6], [2, 3], [0, 0]]],
  Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]],
  Z: [[[0, 6], [4, 6], [0, 0], [4, 0]]],
  '?': [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [2, 2.5], [2, 1.6]], [[2, 0], [2, 0]]],
  '¿': [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 2], [2, 3.5], [2, 4.4]], [[2, 6], [2, 6]]],
  '!': [[[2, 6], [2, 1.6]], [[2, 0], [2, 0]]],
  '¡': [[[2, 0], [2, 4.4]], [[2, 6], [2, 6]]],
  '×': [[[0.6, 4.6], [2, 3], [3.4, 1.4]], [[3.4, 4.6], [2, 3], [0.6, 1.4]]],
  '-': [[[0.8, 3], [3.2, 3]]],
  '7': [[[0, 6], [4, 6], [1.6, 0]], [[1.2, 3], [3.4, 3]]],
  '♥': [[[2, 0.4], [0.2, 2.6], [-0.2, 4.4], [0.8, 5.6], [2, 5.0], [3.2, 5.6], [4.2, 4.4], [3.8, 2.6], [2, 0.4]]],
  '★': [[[2, 6], [2.9, 3.9], [4.9, 3.7], [3.4, 2.3], [3.9, 0], [2, 1.2], [0.1, 0], [0.6, 2.3], [-0.9, 3.7], [1.1, 3.9], [2, 6]]],
};
for (const [k, b] of [['Á', 'A'], ['É', 'E'], ['Í', 'I'], ['Ó', 'O'], ['Ú', 'U']]) G[k] = [...G[b], ACC];
G['Ñ'] = [...G.N, [[0.6, 7.0], [1.6, 7.7], [2.6, 7.0], [3.6, 7.7]]];

/**
 * Layout a string as constellation geometry, centred on the origin, 1 unit = 1 grid step.
 * returns {nodes:[{x,y,li}], edges:[{a,b,li,order}], w, h}
 */
export function starText(str, o = {}) {
  const adv = o.adv ?? 6.2, space = o.space ?? 4;
  const nodes = [], edges = [], key = new Map();
  let x0 = 0, li = 0;
  const node = (x, y, l) => {
    const k = Math.round(x * 100) + ',' + Math.round(y * 100);
    if (!key.has(k)) { key.set(k, nodes.length); nodes.push({ x, y, li: l }); }
    return key.get(k);
  };
  let ord = 0;
  for (const ch of str.toUpperCase()) {
    if (ch === ' ') { x0 += space; continue; }
    const g = G[ch];
    if (!g) { x0 += adv; continue; }
    for (const stroke of g) {
      let prev = null;
      for (const [x, y] of stroke) {
        const id = node(x0 + x, y, li);
        if (prev !== null && prev !== id) edges.push({ a: prev, b: id, li, order: ord++ });
        prev = id;
      }
    }
    x0 += adv; li++;
  }
  const w = x0 - adv + 4;
  for (const n of nodes) { n.x -= w / 2; n.y -= 3; }
  return { nodes, edges, w, h: 6, letters: li };
}

/**
 * A drawable constellation. o: {t0, dur (time to draw everything), scale, pos, color, starColor,
 *  lineW, starSize, jitterZ, order:'ltr'|'random', seed}
 * geometry either from starText(o.text) or explicit {nodes:[{x,y,z}], edges:[{a,b}]}
 */
export class Constellation {
  constructor(o = {}) {
    const geo = o.geo || starText(o.text || '★', o);
    this.geo = geo;
    const sc = o.scale ?? 1;
    const t0 = o.t0 ?? 0, dur = o.dur ?? 1;
    const N = geo.nodes.length;
    // ignition time of each node = first time an edge reaches it (or by letter order)
    const nodeT = new Array(N).fill(Infinity);
    const E = geo.edges.length;
    const letters = Math.max(1, geo.letters ?? 1);
    const edgeT = geo.edges.map((e, i) => {
      const k = o.order === 'random' ? ((i * 0.618034) % 1) : (o.byLetter !== false && geo.letters ? (e.li + (i - firstOf(geo.edges, e.li)) / Math.max(1, countOf(geo.edges, e.li)) * 0.9) / letters : i / Math.max(1, E));
      return t0 + dur * k;
    });
    const edgeD = o.edgeDur ?? Math.max(0.05, dur / Math.max(4, E) * 1.6);
    geo.edges.forEach((e, i) => { nodeT[e.a] = Math.min(nodeT[e.a], edgeT[i]); nodeT[e.b] = Math.min(nodeT[e.b], edgeT[i] + edgeD); });
    for (let i = 0; i < N; i++) if (!isFinite(nodeT[i])) nodeT[i] = t0 + dur * (geo.nodes[i].li ?? 0) / letters;
    this.nodeT = nodeT; this.edgeT = edgeT;
    const zj = o.jitterZ ?? 0;
    const P = geo.nodes.map((n, i) => [n.x * sc, n.y * sc, (n.z ?? 0) * sc + (zj ? Math.sin(i * 12.9898) * zj : 0)]);
    this.P = P;
    const starCol = o.starColor || '#ffffff', lineCol = o.color || '#ff9cf0';
    this.stars = new GlowField(P.map((p, i) => ({ p, c: Array.isArray(starCol) ? starCol[i % starCol.length] : starCol, s: (o.starSize ?? 34) * (0.8 + 0.5 * ((i * 0.37) % 1)), t0: nodeT[i], t1: o.t1, spike: o.spike ?? 0.8, k: o.starK ?? 1.6 })), { scale: o.pointScale ?? 40, twinkle: 0.3, pop: o.pop ?? 2.2 });
    this.lines = new LineField(geo.edges.map((e, i) => ({ a: P[e.a], b: P[e.b], c: Array.isArray(lineCol) ? lineCol[e.li % lineCol.length] : lineCol, t0: edgeT[i], d: edgeD, t1: o.t1, k: o.lineK ?? 1, w: 1 })), { width: (o.lineW ?? 0.14) * sc });
    this.group = new THREE.Group();
    this.group.add(this.lines.mesh, this.stars.mesh);
    if (o.pos) this.group.position.set(...o.pos);
    this.w = geo.w * sc; this.h = (geo.h ?? 6) * sc;
    this.tEnd = t0 + dur + edgeD;
  }
  /** register both layers with a World so their uTime is driven */
  addTo(world, parent) {
    (parent || world.scene).add(this.group);
    world.anim.push(this.stars.mesh, this.lines.mesh);
    return this;
  }
  fade(v) { this.stars.u.uFade.value = v; this.lines.u.uFade.value = v; }
}

function firstOf(edges, li) { return edges.findIndex((e) => e.li === li); }
function countOf(edges, li) { let n = 0; for (const e of edges) if (e.li === li) n++; return n; }

/** constellation geometry from free strokes [[[x,y],...], ...] (centred, like starText) */
export function strokesGeo(strokes, o = {}) {
  const nodes = [], edges = [], key = new Map();
  const node = (x, y) => { const k = Math.round(x * 100) + ',' + Math.round(y * 100); if (!key.has(k)) { key.set(k, nodes.length); nodes.push({ x, y, li: 0 }); } return key.get(k); };
  let ord = 0;
  for (const st of strokes) { let prev = null; for (const [x, y] of st) { const id = node(x, y); if (prev !== null && prev !== id) edges.push({ a: prev, b: id, li: 0, order: ord++ }); prev = id; } }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const n of nodes) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
  if (o.center !== false) for (const n of nodes) { n.x -= (x0 + x1) / 2; n.y -= (y0 + y1) / 2; }
  return { nodes, edges, w: x1 - x0, h: y1 - y0, letters: 1 };
}

/** heart curve as a closed constellation with n stars */
export function heartGeo(n = 20, s = 1) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * Math.PI * 2;
    pts.push([16 * Math.sin(u) ** 3 * s, (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * s]);
  }
  return strokesGeo([pts]);
}

/** random sky constellation: k stars in a loose chain/branch shape (for background star-maps) */
export function randomConstellation(R, k = 7, spread = 10) {
  const nodes = [{ x: 0, y: 0 }], edges = [];
  for (let i = 1; i < k; i++) {
    const from = R() < 0.75 ? i - 1 : Math.floor(R() * i);
    const a = R() * Math.PI * 2, d = spread * (0.35 + R() * 0.5);
    nodes.push({ x: nodes[from].x + Math.cos(a) * d, y: nodes[from].y + Math.sin(a) * d });
    edges.push({ a: from, b: i, li: 0 });
  }
  return { nodes, edges, w: spread * 2, h: spread * 2, letters: 1 };
}
