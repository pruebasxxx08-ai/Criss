// Director: lee story.json + timeline y dibuja cada cuadro (personajes, cámara, luces, efectos).
import * as THREE from './three.module.js';
import { buildWorld } from './world.js';
import { Character } from './character.js';

let R, scene, cam, W, story, TL, FPS = 30, ASPECT = 16 / 9, FORMAT = 'largo';
const chars = {};
let segInfo = [];
const lightRig = {};
let flashPlane;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = t => t * t * (3 - 2 * t);
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

// ------------------------------------------------------------------ preparación
window.setup = async function (opts) {
  FORMAT = opts.format; FPS = opts.fps || 30; ASPECT = opts.width / opts.height;
  story = await (await fetch('/story.json')).json();
  TL = await (await fetch(`/build/timeline_${FORMAT}.json`)).json();
  R = new THREE.WebGLRenderer({ antialias: !!opts.aa, preserveDrawingBuffer: true, alpha: !!opts.alpha });
  R.setPixelRatio(1); R.setSize(opts.width, opts.height); R.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(R.domElement);
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(ASPECT < 1 ? 62 : 46, ASPECT, 0.05, 400); scene.add(cam);
  flashPlane = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, fog: false }));
  flashPlane.position.z = -0.5; flashPlane.renderOrder = 99; cam.add(flashPlane);
  W = buildWorld(scene);
  lightRig.hemi = new THREE.HemisphereLight(0xffffff, 0x777777, 1); scene.add(lightRig.hemi);
  lightRig.amb = new THREE.AmbientLight(0xffffff, 0.3); scene.add(lightRig.amb);
  lightRig.dir = new THREE.DirectionalLight(0xffffff, 2); scene.add(lightRig.dir); scene.add(lightRig.dir.target);
  lightRig.pts = [0, 1, 2].map(() => { const p = new THREE.PointLight(0xffa850, 0, 14, 1.2); scene.add(p); return p; });
  const loader = new THREE.TextureLoader();
  await Promise.all(Object.entries(story.personajes).filter(([, p]) => p.skin).map(async ([id, p]) => {
    const tex = await loader.loadAsync(`/skins/${p.skin}.png`);
    tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
    const c = new Character(tex, p.slim, { tophat: p.tophat }); c.id = id; scene.add(c.root); c.root.visible = false; chars[id] = c;
  }));
  prepare();
  await document.fonts.load('120px "Noto Color Emoji"', '😀');
  return { duracion: TL.duracion, frames: Math.ceil(TL.duracion * FPS) };
};

const lineById = id => story.lineas.find(l => l.id === id);
const parseXZ = s => s.split(',').map(Number);

function prepare() {
  let prevScene = null, pos = {}, lie = {}, hatoff = {}, entered = {};
  const segs = TL.segmentos;
  segs.forEach((seg, i) => {
    const line = seg.tipo === 'linea' ? lineById(seg.id) : null;
    const esc = seg.escena;
    if (esc !== prevScene) {
      pos = {}; lie = {}; hatoff = {}; entered = {};
      const block = story.escenas[esc][2];
      for (const [id, p] of Object.entries(block)) pos[id] = p.slice();
      // quién entra caminando más tarde: si su primera aparición en la escena es caminar/correr
      const later = segs.slice(i).filter(s => s.escena === esc && s.tipo === 'linea').map(s => lineById(s.id));
      const spk0 = later[0] && block[later[0].quien] ? block[later[0].quien] : Object.values(block)[0];
      for (const id of Object.keys(block)) {
        const first = later.find(l => l.quien === id || l.act.some(a => a.split(':')[1] === id));
        const firstAct = first ? first.act.find(a => a.split(':')[1] === id) : null;
        const far = Math.hypot(block[id][0] - spk0[0], block[id][1] - spk0[1]) > 8;
        entered[id] = !(first && firstAct && /^(walk|run)$/.test(firstAct.split(':')[0]) && far);
      }
      prevScene = esc;
    }
    const info = { seg, line, esc, start: JSON.parse(JSON.stringify(pos)), moves: [], hold: {}, lieStart: { ...lie }, getup: {}, hatoff: { ...hatoff },
      fx: {}, visible: {} };
    const dur = seg.t1 - seg.t0;
    if (line) for (const a of line.act) {
      const p = a.split(':');
      if (p[0] === 'walk' || p[0] === 'run') {
        const to = parseXZ(p[2]); const from = pos[p[1]].slice(); entered[p[1]] = true;
        const speed = p[0] === 'run' ? 5.2 : 2.5; let T = Math.hypot(to[0] - from[0], to[1] - from[1]) / speed;
        const t0 = p[1] === line.quien ? 0 : 0.05; T = Math.min(T, dur * 0.92 - t0);
        info.moves.push({ who: p[1], from, to, t0, t1: t0 + Math.max(0.3, T), run: p[0] === 'run' }); pos[p[1]] = to;
      } else if (p[0] === 'push') {
        const a1 = p[1], b1 = p[2]; const tb = pos[b1]; const from = pos[a1].slice();
        const dx = from[0] - tb[0], dz = from[1] - tb[1], dl = Math.hypot(dx, dz) || 1;
        const to = [tb[0] + dx / dl * 0.7, tb[1] + dz / dl * 0.7];
        info.moves.push({ who: a1, from, to, t0: 0, t1: dur * 0.75, run: true });
        // salen volando lejos de la dinamita
        const tn = info.tnt || prevTnt || [tb[0] - 1, tb[1] - 0.6];
        for (const w of [a1, b1]) {
          const s0 = w === a1 ? to : tb; const ex = s0[0] - tn[0], ez = s0[1] - tn[1], el = Math.hypot(ex, ez) || 1;
          const e = [s0[0] + ex / el * 2.2, s0[1] + ez / el * 2.2];
          info.moves.push({ who: w, from: s0, to: e, t0: dur * 0.78, t1: dur, run: false, fly: true }); pos[w] = e; lie[w] = 1;
        }
        info.lieFrom = { [a1]: dur * 0.8, [b1]: dur * 0.8 };
      } else if (p[0] === 'hold') info.hold[p[1]] = p[2];
      else if (p[0] === 'getup') { info.getup[p[1]] = true; lie[p[1]] = 0; }
      else if (p[0] === 'hatoff') { hatoff[p[1]] = true; info.hatoff[p[1]] = true; }
      else if (p[0] === 'tnt') { info.tnt = parseXZ(p[1]); prevTnt = info.tnt; }
      else if (p[0] === 'dig') info.dig = p[1];
      else if (p[0] === 'jump') info.jump = p[1];
      else info.fx[p[0]] = true;
    }
    if (line && line.quien in pos) entered[line.quien] = true;
    for (const id of Object.keys(pos)) info.visible[id] = !!entered[id];
    info.end = JSON.parse(JSON.stringify(pos)); info.lieEnd = { ...lie };
    segInfo.push(info);
  });
  // momentos globales (explosión, cama, trampilla, tnt, ojos)
  for (const s of segInfo) {
    if (s.fx.explode) G.explodeAt = s.seg.t0;
    if (s.fx.bed_move) G.bedAt = s.seg.t0 + (s.seg.t1 - s.seg.t0) * 0.35;
    if (s.fx.trapdoor_open) G.trapAt = s.seg.t0 + 0.2;
    if (s.tnt) { G.tntAt = s.seg.t0 + (s.seg.t1 - s.seg.t0) * 0.7; G.tntPos = s.tnt; }
    if (s.fx.ojos && G.ojosAt == null) G.ojosAt = s.seg.t0 + 1.4;
  }
}
let prevTnt = null;
const G = {};

// ------------------------------------------------------------------ luces
const LIGHTS = {
  dia: { bg: ['#6fa2ff', '#cfe3ff'], fog: ['#cfe3ff', 70, 190], hemi: [0xffffff, 0x8aa060, 1.55], amb: 0.45, dir: [0xfff6e6, 2.1, [40, 60, 25]], sky: 'sun' },
  atardecer: { bg: ['#40508f', '#ff9b5e'], fog: ['#f3a070', 50, 170], hemi: [0xffc8a0, 0x506040, 1.2], amb: 0.35, dir: [0xffa060, 2.2, [-70, 22, -30]], sky: 'sunset' },
  noche: { bg: ['#030714', '#13234a'], fog: ['#0e1a36', 18, 95], hemi: [0x7080c8, 0x101820, 0.75], amb: 0.12, dir: [0x9fb4ff, 0.75, [-30, 50, -40]], sky: 'moon', pts: 'torchSpots', pI: 9 },
  interior: { bg: ['#000000', '#000000'], fog: null, hemi: [0xffe0c0, 0x403020, 0.55], amb: 0.25, dir: [0, 0, [0, 1, 0]], pts: 'torchCuarto', pI: 10 },
  cueva: { bg: ['#000000', '#000000'], fog: ['#000000', 8, 30], hemi: [0xd0c0b0, 0x202020, 0.32], amb: 0.12, dir: [0, 0, [0, 1, 0]], pts: 'torchSotano', pI: 9 },
  mina: { bg: ['#000000', '#000000'], fog: ['#000000', 6, 24], hemi: [0xd0c0b0, 0x202020, 0.3], amb: 0.1, dir: [0, 0, [0, 1, 0]], pts: 'torchMina', pI: 11 },
  oscuro: { bg: ['#000000', '#000000'], fog: ['#000000', 3, 16], hemi: [0x304070, 0x000000, 0.18], amb: 0.03, dir: [0, 0, [0, 1, 0]], pts: null },
};
const bgCache = {};
function bgTex(top, bot) {
  const k = top + bot; if (bgCache[k]) return bgCache[k];
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; bgCache[k] = t; return t;
}
let curLight = null;
function applyLight(name) {
  const L = LIGHTS[name]; if (curLight === name) return; curLight = name;
  scene.background = bgTex(...L.bg);
  scene.fog = L.fog ? new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]) : null;
  lightRig.hemi.color.set(L.hemi[0]); lightRig.hemi.groundColor.set(L.hemi[1]); lightRig.hemi.intensity = L.hemi[2];
  lightRig.amb.intensity = L.amb;
  lightRig.dir.color.set(L.dir[0]); lightRig.dir.intensity = L.dir[1]; lightRig.dir.position.set(...L.dir[2]);
  const spots = L.pts ? W[L.pts] : [];
  lightRig.pts.forEach((p, i) => { if (spots[i]) { p.position.copy(spots[i]); p.intensity = L.pI; } else p.intensity = 0; });
  W.sun.visible = L.sky === 'sun' || L.sky === 'sunset'; W.moon.visible = L.sky === 'moon'; W.stars.visible = L.sky === 'moon';
  W.clouds.visible = L.sky === 'sun' || L.sky === 'sunset';
  W.clouds.children.forEach(c => c.material.color.set(L.sky === 'sunset' ? 0xffd0b0 : 0xffffff));
  W.sun.material.color.set(L.sky === 'sunset' ? 0xffb060 : 0xfff4b0);
}
function placeSky() {
  const L = LIGHTS[curLight]; const d = V(...L.dir[2]).normalize();
  for (const m of [W.sun, W.moon]) { m.position.copy(cam.position).addScaledVector(d, 150); m.lookAt(cam.position); }
  W.stars.position.copy(cam.position);
}

// ------------------------------------------------------------------ encuadre
function fit(points, D, margin = 0.9) {
  D = D.clone().normalize();
  const bb = new THREE.Box3().setFromPoints(points); const C = bb.getCenter(new THREE.Vector3());
  const Rr = new THREE.Vector3().crossVectors(D, V(0, 1, 0)).normalize(); const U = new THREE.Vector3().crossVectors(Rr, D);
  const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * margin, th = tv * ASPECT;
  let dist = 0.8;
  for (const p of points) {
    const r = p.clone().sub(C); const x = r.dot(Rr), y = r.dot(U), z = r.dot(D);
    dist = Math.max(dist, Math.abs(x) / th - z, Math.abs(y) / tv - z);
  }
  return { pos: C.clone().addScaledVector(D, -dist), target: C };
}
const headP = c => V(c.x, 1.78, c.z);
const fwd = y => V(Math.sin(y), 0, Math.cos(y));
function bodyPts(c, top = 2.05) { return [V(c.x - 0.4, 0, c.z), V(c.x + 0.4, 0, c.z), V(c.x, top, c.z), V(c.x, 0, c.z - 0.3), V(c.x, 0, c.z + 0.3)]; }

const WIDE_DIR = { granja: V(-0.35, -0.3, -1), escuela: V(0.3, -0.28, -1), mansion: V(0.15, -0.25, -1), cuarto: V(0.6, -0.45, -0.7), sotano: V(-0.6, -0.4, -0.7), mina: V(1, -0.1, 0) };

function shotCamera(info, u, tl) {
  const line = info.line; const spec = line ? line.cam : 'set:intro'; const p = spec.split(':');
  const vis = Object.keys(info.visible).filter(k => info.visible[k]).map(k => chars[k]);
  const loc = story.escenas[info.esc][0];
  const side = line && line.id % 2 ? 1 : -1;
  let light = story.escenas[info.esc][1];
  let r;
  if (p[0] === 'close' && chars[p[1]]) {
    const c = chars[p[1]]; const f = fwd(info.faceYaw[p[1]] ?? c.yaw);
    const Rr = V(f.z, 0, -f.x); const H = headP(c);
    const D = f.clone().multiplyScalar(-1).addScaledVector(Rr, side * 0.42).add(V(0, -0.12, 0));
    const pts = [H.clone().addScaledVector(Rr, 0.5), H.clone().addScaledVector(Rr, -0.5), H.clone().add(V(0, 0.42 + (c.hat && c.hat.visible ? 0.5 : 0), 0)), H.clone().add(V(0, -0.95, 0))];
    if (line.emoji) pts.push(H.clone().add(V(0, 1.12 + (c.hat && c.hat.visible ? 0.3 : 0), 0)));
    if (ASPECT < 1) pts.push(H.clone().add(V(0, -1.35, 0)));
    r = fit(pts, D, ASPECT < 1 ? 0.92 : 0.82); r.subject = p[1]; const push = lerp(1.06, 0.94, u);
    r.pos = r.target.clone().add(r.pos.clone().sub(r.target).multiplyScalar(push));
  } else if (p[0] === 'low' && chars[p[1]]) {
    const c = chars[p[1]]; const f = fwd(info.faceYaw[p[1]] ?? c.yaw); const Rr = V(f.z, 0, -f.x);
    const D = f.clone().multiplyScalar(-1).addScaledVector(Rr, side * 0.3).add(V(0, 0.32, 0));
    r = fit([...bodyPts(c, 2.2 + (c.hat && c.hat.visible ? 0.5 : 0)), V(c.x, 2.6, c.z)], D, 0.8);
    r.pos.addScaledVector(Rr, lerp(-0.25, 0.25, u) * side); r.subject = p[1];
  } else if (p[0] === 'two' && chars[p[1]] && chars[p[2]]) {
    const a = chars[p[1]], b = chars[p[2]];
    const ab = V(b.x - a.x, 0, b.z - a.z).normalize(); let n = V(-ab.z, 0, ab.x);
    const fs = fwd(info.faceYaw[p[1]] ?? a.yaw).add(fwd(info.faceYaw[p[2]] ?? b.yaw));
    if (fs.dot(n) < 0) n.multiplyScalar(-1);
    if (fs.length() < 0.3) n = info.twoN || n;
    const D = n.clone().multiplyScalar(-1).add(V(0, -0.22, 0)).addScaledVector(ab, 0.25 * side);
    r = fit([...bodyPts(a), ...bodyPts(b)].map(q => q.y > 1 ? q : q.setY(0.7)), D, 0.78); r.subjects = [p[1], p[2]];
    r.pos.addScaledVector(ab, lerp(-0.2, 0.2, u));
  } else if (p[0] === 'set') {
    r = setShot(p[1], info, u, vis, tl); if (r.light) light = r.light;
  } else {
    const pts = vis.flatMap(c => bodyPts(c)); if (!pts.length) pts.push(V(0, 1, 0), V(2, 1, 2));
    r = fit(pts, WIDE_DIR[loc] || V(0, -0.3, -1), 0.7);
  }
  return { ...r, light };
}

function setShot(name, info, u, vis, tl) {
  const c = id => chars[id];
  const shake = 0;
  switch (name) {
    case 'intro': return { pos: V(lerp(26, 10, ease(u)), lerp(16, 6, ease(u)), lerp(34, 16, ease(u))), target: V(-5, 1.5, -2) };
    case 'llegada': {
      const pts = vis.flatMap(x => bodyPts(x)); return fit(pts, V(-0.9, -0.26, -0.35), 0.75);
    }
    case 'sombra': { const s = c('sombra'); return fit([...bodyPts(s), V(s.x - 1.6, 0, s.z), V(s.x + 1.6, 0, s.z), V(s.x, 2.6, s.z)], V(0.8, -0.28, -0.58), 0.85); }
    case 'huida': return fit(vis.flatMap(x => bodyPts(x)), V(0.15, -0.35, -1), 0.75);
    case 'cuarto': return { pos: V(lerp(-3.6, -3.2, u), 2.9, lerp(104.3, 103.8, u)), target: V(1.6, 0.6, 98.8) };
    case 'trampilla': return { pos: V(2.5, lerp(3.5, 2.6, ease(u)), lerp(99.9, 99.4, ease(u))), target: V(2.5, 0, 98.45) };
    case 'sotano': return { pos: V(lerp(45.6, 44.8, u), 3.1, lerp(105.3, 104.6, u)), target: V(39.5, 1.0, 99.5) };
    case 'cuadro': return { pos: V(38.5, 2.1, lerp(99.4, 98.0, ease(u))), target: V(38.5, 2.1, 96.05) };
    case 'mina_diamantes': return { pos: V(lerp(71, 82, u), 1.9, 101.5), target: V(lerp(79, 90, u), 1.4, lerp(100.5, 102.5, u)), light: 'mina' };
    case 'rio': return { pos: V(lerp(-6, 6, u), 2.4, -9.5), target: V(lerp(-6, 6, u) + 3, 0, -17.5), light: info.esc === 'final' ? 'atardecer' : 'dia' };
    case 'puerta': return { pos: V(lerp(42.6, 43.4, u), 1.8, lerp(99.6, 100.4, u)), target: V(46, 1.5, 101) };
    case 'mansion': return fit([...vis.flatMap(x => bodyPts(x)), V(-50, 5.5, -5)], V(0.15, -0.2, -1), 0.8);
    case 'empujon': return fit([...['bis', 'fed'].flatMap(id => bodyPts(c(id))), V(G.tntPos[0], 1, G.tntPos[1])], V(0.6, -0.3, -0.8), 0.7);
    case 'explosion': return { pos: V(5, 5.5, 15), target: V(-7, 1.5, 0) };
    case 'casa_nueva': { const a = lerp(0.95, 0.35, u); return { pos: V(-11.5 + Math.sin(a) * 22, 8, -4 + Math.cos(a) * 22), target: V(-8, 2.4, 0) }; }
    case 'ojos': return { pos: V(lerp(94, 104.6, ease(Math.min(1, tl / 6))), 1.3, 101.5), target: V(108.5, 1.15, 101.5), light: 'oscuro' };
  }
  return { pos: V(0, 5, 15), target: V(0, 1, 0) };
}

// ------------------------------------------------------------------ cuadro
let lastT = -1, lastSeg = -1, camState = null;
window.renderFrame = function (frame) {
  const t = frame / FPS; const dt = lastT < 0 ? 1 / FPS : t - lastT; lastT = t;
  let si = segInfo.findIndex(s => t >= s.seg.t0 && t < s.seg.t1); if (si < 0) si = segInfo.length - 1;
  const info = segInfo[si]; const seg = info.seg; const tl = t - seg.t0; const dur = seg.t1 - seg.t0; const u = clamp(tl / dur);
  const newSeg = si !== lastSeg; const sceneChange = newSeg && (lastSeg < 0 || segInfo[lastSeg].esc !== info.esc); lastSeg = si;
  const line = info.line;
  const speaking = line && seg.audio != null && t >= seg.audio && t < seg.audio + seg.dur;

  // --- personajes: posición
  for (const [id, c] of Object.entries(chars)) {
    const inScene = id in info.start;
    c.root.visible = inScene && info.visible[id];
    if (!inScene) continue;
    let [x, z] = info.start[id]; let moving = 0, run = false, mdir = null, fly = false;
    for (const m of info.moves) if (m.who === id) {
      if (tl >= m.t0) {
        const k = clamp((tl - m.t0) / (m.t1 - m.t0)); const e = m.fly ? 1 - Math.pow(1 - k, 2) : k;
        x = lerp(m.from[0], m.to[0], e); z = lerp(m.from[1], m.to[1], e);
        if (k < 1) { moving = 1; run = m.run; fly = !!m.fly; mdir = Math.atan2(m.to[0] - m.from[0], m.to[1] - m.from[1]); }
      }
    }
    c.x = x; c.z = z; c.moving = moving; c.run = run; c.mdir = mdir; c.fly = fly;
  }
  // --- hacia dónde mira cada uno
  if (newSeg) {
    info.faceYaw = {};
    const ids = Object.keys(info.start).filter(k => info.visible[k]);
    const prevSpk = segInfo.slice(0, si).reverse().find(s => s.esc === info.esc && s.line && s.line.quien !== (line && line.quien) && s.line.quien in info.start);
    const nextSpk = segInfo.slice(si + 1).find(s => s.esc === info.esc && s.line && s.line.quien !== (line && line.quien) && s.line.quien in info.start);
    for (const id of ids) {
      let tgt = null;
      if (line && id === line.quien) tgt = (prevSpk && prevSpk.line.quien) || (nextSpk && nextSpk.line.quien);
      else if (line && line.quien in info.start && info.visible[line.quien]) tgt = line.quien;
      if (!tgt || !chars[tgt] || tgt === id) { const o = ids.filter(k => k !== id).sort((a, b) => dist(id, a) - dist(id, b))[0]; tgt = o; }
      if (tgt) { const end = info.end[tgt], me = info.end[id]; info.faceYaw[id] = Math.atan2(end[0] - me[0], end[1] - me[1]); }
      else info.faceYaw[id] = chars[id].yaw;
    }
  }
  for (const [id, c] of Object.entries(chars)) {
    if (!(id in info.start)) continue;
    let target = c.mdir != null && !c.fly ? c.mdir : (info.faceYaw[id] ?? c.yaw);
    if (sceneChange) c.yaw = target; else c.yaw += angDiff(c.yaw, target) * clamp(dt * 9);
    animate(c, id, info, tl, t, dur, speaking && line.quien === id);
  }

  // --- objetos de escena
  const bedK = G.bedAt != null ? ease(clamp((t - G.bedAt) / 1.2)) : 0; W.bed.position.x = 2 + bedK * 1.6;
  const trK = G.trapAt != null ? ease(clamp((t - G.trapAt) / 0.8)) : 0; W.trap.rotation.x = -1.75 * trK;
  W.trapGlow.visible = trK > 0.02; W.trapLight.intensity = trK * (6 + Math.sin(t * 7) * 0.8);
  const tntOn = G.tntAt != null && t >= G.tntAt && (G.explodeAt == null || t < G.explodeAt);
  W.tnt.visible = tntOn; if (tntOn) { W.tnt.position.set(G.tntPos[0], 0.5, G.tntPos[1]); W.tntFlash.visible = Math.floor(t * 4) % 2 === 0; }
  const te = G.explodeAt != null ? t - G.explodeAt : -1;
  if (te >= 0 && !W.blasted) { W.casa.blast(G.tntPos[0] - 0.5, 1, G.tntPos[1] - 0.5, 3.4); W.blasted = true; }
  W.casa.group.visible = info.esc !== 'final'; W.casa2.group.visible = info.esc === 'final';
  particles(te, t);
  digFx(info, tl);
  const ok = G.ojosAt != null ? clamp((t - G.ojosAt) / 0.5) : 0;
  W.eyes.visible = info.esc === 'mina';
  W.eyeMeshes.forEach(e => e.scale.set(1, info.esc === 'mina' ? Math.max(0.05, ok) : 0.05, 1));
  W.clouds.position.x = t * 0.6;

  // --- cámara
  const shot = shotCamera(info, u, tl);
  applyLight(shot.light);
  if (newSeg || !camState) camState = { pos: shot.pos.clone(), target: shot.target.clone() };
  else { const k = clamp(dt * 6); camState.pos.lerp(shot.pos, k); camState.target.lerp(shot.target, k); }
  cam.position.copy(camState.pos);
  let shake = 0;
  if (te >= 0 && te < 1.6) shake = 0.35 * (1 - te / 1.6);
  if (line && line.act.includes('shake') && !(te >= 0)) shake = 0.06;
  if (shake) cam.position.add(V(Math.sin(t * 61) * shake, Math.sin(t * 47) * shake, Math.cos(t * 53) * shake));
  cam.lookAt(camState.target);
  // oculta a quien se meta entre la cámara y lo que se está mirando (o quede pegado a la cámara)
  {
    const C = cam.position, T = camState.target; const ct = T.clone().sub(C); const L = ct.length(); ct.normalize();
    const subj = shot.subject;
    for (const [id, c] of Object.entries(chars)) if (c.root.visible && id !== subj && !(shot.subjects || []).includes(id)) {
      for (const y of [0.6, 1.4, 1.9]) {
        const p = V(c.x, y, c.z).sub(C); const along = p.dot(ct);
        if (along < -0.3 || along > L - 0.45) continue;
        const perp = p.clone().addScaledVector(ct, -along).length();
        if (perp < (subj ? 1.05 : 0.62) || p.length() < 0.8) { c.root.visible = false; break; }
      }
    }
  }
  flashPlane.material.opacity = te >= 0 && te < 0.6 ? (1 - te / 0.6) : (seg.tipo === 'intro' && tl < 0.5 ? 1 - tl / 0.5 : 0);
  placeSky();
  R.render(scene, cam);
};

function dist(a, b) { const A = chars[a], B = chars[b]; return Math.hypot(A.x - B.x, A.z - B.z); }

function animate(c, id, info, tl, t, dur, talking) {
  c.root.position.set(c.x, 0, c.z); c.root.rotation.y = c.yaw;
  const ph = t * (c.run ? 15 : 9);
  const amp = c.moving ? (c.run ? 1.0 : 0.6) : 0;
  c.legR.rotation.x = Math.sin(ph) * amp; c.legL.rotation.x = -Math.sin(ph) * amp;
  c.armR.rotation.set(-Math.sin(ph) * amp * 0.9, 0, 0.04 + Math.sin(t * 2 + c.x) * 0.02);
  c.armL.rotation.set(Math.sin(ph) * amp * 0.9, 0, -0.04 - Math.sin(t * 2 + c.x) * 0.02);
  c.head.rotation.set(0, 0, 0);
  if (talking) { c.head.rotation.x = Math.sin(t * 8.5) * 0.07 - 0.03; c.armL.rotation.x = -0.35 - Math.max(0, Math.sin(t * 4.3)) * 0.4; c.armL.rotation.z = -0.15; }
  else if (!c.moving) c.head.rotation.y = Math.sin(t * 0.7 + c.z) * 0.12;
  // objeto en la mano
  const held = info.hold[id];
  for (const [k, m] of Object.entries(c.items)) m.visible = held === k;
  if (held) { c.armR.rotation.x = -0.9; c.armR.rotation.z = 0.05; }
  // excavar
  if (info.dig === id) { c.armR.rotation.x = -1.6 + Math.abs(Math.sin(t * 7)) * 1.4; c.armL.rotation.x = -1.4 + Math.abs(Math.sin(t * 7)) * 1.2; c.head.rotation.x = 0.35; }
  // saltar
  let y = 0; if (info.jump === id && tl < 0.9) y = Math.sin(clamp(tl / 0.45) * Math.PI) * 0.55 + (tl > 0.45 ? Math.sin(clamp((tl - 0.45) / 0.45) * Math.PI) * 0.35 : 0);
  // acostado (después de la explosión) y levantarse
  let lie = info.lieStart[id] || 0;
  if (info.lieFrom && info.lieFrom[id] != null) lie = clamp((tl - info.lieFrom[id]) / 0.3);
  if (info.getup[id]) lie = 1 - clamp((tl - 0.1) / 0.7);
  if (c.fly) y += Math.sin(clamp((tl - (dur * 0.78)) / (dur * 0.22)) * Math.PI) * 0.8;
  c.body.rotation.x = -Math.PI / 2 * ease(lie); c.body.position.y = 0.13 * lie;
  if (lie > 0.5) { c.armR.rotation.x = -0.2; c.armL.rotation.x = 0.2; c.legR.rotation.x = 0.1; c.legL.rotation.x = -0.1; }
  c.root.position.y = y; c.shadow.position.y = 0.012 - y;
  // sombrero
  if (c.hat) { const off = info.hatoff[id]; c.hat.visible = !off; c.hatHand.visible = !!off; if (off) c.armL.rotation.x = -0.5; }
  // emoji del que habla
  const line = info.line;
  const k = line && line.quien === id && line.emoji ? clamp((tl - 0.05) / 0.25) : 0;
  c.setEmoji(line && line.emoji, k);
}

function particles(te, t) {
  const P = W.particles;
  if (te < 0 || te > 4) { P.forEach(p => p.visible = false); return; }
  P.forEach((p, i) => {
    const a = i * 2.39996, b = ((i * 37) % 17) / 17;
    const fire = i % 6 >= 4;
    const life = fire ? 0.7 : 3.6;
    if (te > life) { p.visible = false; return; }
    const v = fire ? 7 + b * 5 : 2 + b * 3.5;
    const dirx = Math.cos(a) * Math.sqrt(1 - b * b * 0.5), dirz = Math.sin(a) * Math.sqrt(1 - b * b * 0.5);
    const k = 1 - Math.exp(-te * (fire ? 3 : 1.6));
    p.position.set(G.tntPos[0] + dirx * v * k * 0.6, 0.6 + b * 2 + (fire ? 1.5 * k : te * (0.7 + b)), G.tntPos[1] + dirz * v * k * 0.6);
    const s = fire ? 0.6 * (1 - te / life) + 0.1 : 0.4 + te * 0.5;
    p.scale.setScalar(s); p.rotation.set(a, b * 3, te); p.visible = true;
    p.material.opacity = fire ? 1 : clamp(1 - te / life) * 0.85;
  });
}

function digFx(info, tl) {
  const s = chars.sombra;
  W.dirt.forEach((d, i) => {
    if (info.dig !== 'sombra') { d.visible = false; return; }
    const ph = (tl * 1.4 + i / W.dirt.length) % 1; const a = i * 1.7;
    const f = fwd(s.yaw);
    d.position.set(s.x + f.x * 0.8 + Math.cos(a) * ph * 0.9, Math.sin(ph * Math.PI) * 0.9, s.z + f.z * 0.8 + Math.sin(a) * ph * 0.9);
    d.visible = true;
  });
}

// ------------------------------------------------------------------ retrato para la portada (fondo transparente)
window.renderPoster = function (id, o = {}) {
  for (const ch of scene.children) if (ch.isGroup || ch.isMesh || ch.isPoints || ch.isInstancedMesh) ch.visible = false;
  const c = chars[id]; c.root.visible = true; c.x = 0; c.z = 0; c.yaw = o.yaw || 0;
  c.root.position.set(0, 0, 0); c.root.rotation.y = c.yaw; c.body.rotation.set(0, 0, 0); c.body.position.y = 0;
  c.head.rotation.set(o.pitch || 0, o.headYaw || 0, 0);
  c.armR.rotation.set(o.armR || 0, 0, 0.05); c.armL.rotation.set(o.armL || 0, 0, -0.05);
  c.legR.rotation.x = 0; c.legL.rotation.x = 0;
  for (const m of Object.values(c.items)) m.visible = o.item ? m === c.items[o.item] : false;
  if (c.hat) { c.hat.visible = true; c.hatHand.visible = false; }
  c.setEmoji(null, 0); c.shadow.visible = false;
  scene.background = null; scene.fog = null;
  lightRig.hemi.color.set(0xffffff); lightRig.hemi.groundColor.set(0x777777); lightRig.hemi.intensity = 1.5;
  lightRig.amb.intensity = 0.55; lightRig.dir.color.set(o.rim || 0xfff2e0); lightRig.dir.intensity = 2.2; lightRig.dir.position.set(3, 4, 6);
  lightRig.pts.forEach(p => p.intensity = 0); curLight = null;
  R.setClearColor(0x000000, 0);
  const D = V(-Math.sin(o.camYaw || 0), -0.08, -Math.cos(o.camYaw || 0));
  const top = 2.05 + (c.hat ? 0.5 : 0);
  const r = fit([V(-0.55, o.low ?? 0.9, 0), V(0.55, o.low ?? 0.9, 0), V(0, top, 0)], D, 0.96);
  cam.position.copy(r.pos); cam.lookAt(r.target); R.render(scene, cam);
};
