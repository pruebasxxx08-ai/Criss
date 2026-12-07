// Película "Criss Gótico": batalla de rap en un escenario oscuro con focos, sincronizada con la canción.
// No hay voces: los personajes "cantan" la canción (boca por envolvente de la voz) y el texto va en subtítulos.
// Todo es determinista en función de t (segundos): personajes, utilería, luces, cámara y post.
import * as THREE from 'three';
import TL from './timeline.json';
import LIPS from './lipsync.json';
import { Character, loadImage, imageToCanvas } from './rig.js';
import { makeCrown, makeStrawHat, addMouth, addCoatTails, makeFlyingJacket, makeGameFrame, glitchFrame, makeStamp, makeFlameAura, PixelBugs, CoinFountain } from './props.js';
import { poseAt, addTo, idleLayer, walkLayer, talkLayer, pathAt } from './poses.js';
import { Sparkles, Embers, Dust, PointSystem, makeRayBurst, makeGlowSprite } from './fx.js';
import { heartTexture } from './textures.js';
import { buildStage, StageSpot, flickOn, envGold } from './stage.js';
import { Ease, track, impulse, spring, clamp, smoothstep, lerp, fbm1, DEG, TAU, window01, mulberry32 } from './util.js';

const C = TL.cue;
const BEAT = TL.beat, B0 = TL.beat0;

// ------------------------------------------------------------------ posiciones del escenario
const K0 = [0, -6], KW = [32, 1.5], KEND = [36, -48];
const LUF = [-20, -14], NAG = [20, -14];
const L1 = [8, 16], N1 = [10, -14];
const GR = [-40, 24], GB = [-52, 15], GM = [-46, 19.5];
const VA = [52, -1], VC = [60, 6.5], VM = [56, 2.75];
const yawTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / DEG;
const yKG = yawTo(K0, GR), yKW = yawTo(K0, KW);
const yKN = yawTo(KW, N1), yKL = yawTo(KW, L1);
const yLK = yawTo(L1, KW), yNK = yawTo(N1, KW);
const yLW = yawTo(LUF, L1), yNW = yawTo(NAG, N1);
const yAK = yawTo(VA, KW), yCK = yawTo(VC, KW);
const yGR = yawTo(GR, K0), yGB = yawTo(GB, K0);

// ------------------------------------------------------------------ utilidades
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const fwdV = (yaw, o = V()) => o.set(Math.sin(yaw * DEG), 0, Math.cos(yaw * DEG));
const rightV = (yaw, o = V()) => o.set(-Math.cos(yaw * DEG), 0, Math.sin(yaw * DEG));
function orbit(c, yaw, d, h) {
  const x = Array.isArray(c) ? c[0] : c.x, z = Array.isArray(c) ? c[1] : c.z;
  return V(x + Math.sin(yaw * DEG) * d, h, z + Math.cos(yaw * DEG) * d);
}
function clonePose(p) { const o = {}; for (const k in p) o[k] = Array.isArray(p[k]) ? p[k].slice() : p[k]; return o; }
function mirror(p) {
  const sw = { armR: 'armL', armL: 'armR', legR: 'legL', legL: 'legR', elbowR: 'elbowL', elbowL: 'elbowR', kneeR: 'kneeL', kneeL: 'kneeR' };
  const o = {};
  for (const k in p) { const v = p[k]; o[sw[k] || k] = Array.isArray(v) ? [v[0], -(v[1] || 0), -(v[2] || 0)] : v; }
  return o;
}
function isSlim(c) {
  const d = c.getContext('2d').getImageData(54, 20, 2, 12).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return false;
  return true;
}
const lip = (who, t) => { const a = LIPS[who]; return a ? a[Math.round(t * LIPS.rate)] || 0 : 0; };
const beatPulse = (t, k = 7) => (t < B0 ? 0 : Math.exp(-(((t - B0) % BEAT + BEAT) % BEAT) * k));
const hitAt = (t, t0, k = 4) => (t >= t0 ? Math.exp(-(t - t0) * k) : 0);

async function loadFonts() {
  const defs = [['Bangers', 'assets/fonts/Bangers.ttf'], ['Gotica', 'assets/fonts/UnifrakturMaguntia.ttf'], ['Pixel', 'assets/fonts/PressStart2P.ttf']];
  await Promise.all(defs.map(async ([n, u]) => { const f = new FontFace(n, `url(${u})`); await f.load(); document.fonts.add(f); }));
}
async function skinCanvas(n) { return imageToCanvas(await loadImage(`assets/skins/${n}.png`), 64, 64); }

// ------------------------------------------------------------------ poses propias de esta película
const X = {
  crossBowK: { armR: [0, 0, -82], armL: [0, 0, 82], elbowR: 4, elbowL: 4, head: [12, 0, 0], spine: [4, 0, 0] },
  frameShowR: { armR: [-72, 0, -36], elbowR: 44, armL: [-28, 0, 28], elbowL: 100, head: [-6, -6, 0] },
  frameHangR: { armR: [-3, 0, -13], elbowR: 6, armL: [4, 0, 8], elbowL: 12 },
  laughHangR: { armR: [-3, 0, -13], elbowR: 6, armL: [10, 0, 14], elbowL: 70, head: [-22, 0, 0], spine: [-10, 0, 0] },
  startledHangR: { armR: [-12, 0, -30], elbowR: 20, armL: [-40, 0, 50], elbowL: 60, head: [-12, 0, 0], spine: [-8, 0, 0] },
  frameCheerR: { armR: [-160, 0, -12], elbowR: 10, armL: [-150, 0, 34], elbowL: 36, head: [-14, 0, 0], spine: [-6, 0, 0] },
  sadHangR: { armR: [-3, 0, -13], elbowR: 6, armL: [6, 0, 6], elbowL: 14, head: [26, 0, 0], spine: [9, 0, 0] },
  shockShowR: { armR: [-72, 0, -36], elbowR: 44, armL: [-40, 0, 50], elbowL: 60, head: [-12, 0, 0], spine: [-10, 0, 0] },
  showTwoV: { armL: [-84, 0, 26], elbowL: 16, armR: [-150, 0, -20], elbowR: 12, head: [-6, 0, 0] },
  tossBoth: { armR: [-108, 0, -28], armL: [-108, 0, 28], elbowR: 4, elbowL: 4, spine: [10, 0, 0], head: [4, 0, 0] },
  stomp: { armR: [-24, 0, -18], elbowR: 110, armL: [-24, 0, 18], elbowL: 110, spine: [16, 0, 0], head: [12, 0, 0], kneeR: 26, kneeL: 26, legR: [-14, 0, 0], legL: [-14, 0, 0] },
  dismiss: { armR: [-36, 0, -44], elbowR: 24, armL: [4, 0, 8], elbowL: 12, head: [-8, -8, 0], spine: [-4, 0, 0] },
  sadHold: { armR: [-62, 0, -36], armL: [-62, 0, 36], elbowR: 34, elbowL: 34, head: [26, 0, 0], spine: [12, 0, 0] },
  shockHold: { armR: [-80, 0, -42], armL: [-80, 0, 42], elbowR: 26, elbowL: 26, head: [-10, 0, 0], spine: [-12, 0, 0] },
  hold: { armR: [-70, 0, -40], armL: [-70, 0, 40], elbowR: 30, elbowL: 30 },
  gloat: { armR: [-66, 0, -40], armL: [-66, 0, 40], elbowR: 30, elbowL: 30, head: [-22, 0, 0], spine: [-10, 0, 0] },
  swoon: { armR: [-118, 0, 34], elbowR: 128, armL: [-118, 0, -34], elbowL: 128, head: [-14, 0, 12], spine: [-6, 0, 0] },
  smug: { armR: [-48, 0, 14], armL: [-48, 0, -14], elbowR: 112, elbowL: 112, head: [-12, 0, 0], spine: [-5, 0, 0] },
  run: { armR: [-10, 0, -6], armL: [-10, 0, 6], elbowR: 70, elbowL: 70, spine: [12, 0, 0] },
};
for (const k of ['frameShow', 'frameHang', 'laughHang', 'startledHang', 'frameCheer', 'sadHang', 'shockShow']) X[k + 'L'] = mirror(X[k + 'R']);

// ------------------------------------------------------------------ actores
function lookLayer(p, pa, tg, amt = 1) {
  let d = Math.atan2(tg[0] - pa.x, tg[1] - pa.z) / DEG - pa.yaw;
  d = ((d + 540) % 360) - 180;
  d = clamp(d, -70, 70) * amt;
  addTo(p, 'head', [0, d * 0.6, 0]);
  addTo(p, 'spine', [0, d * 0.3, 0]);
}

export async function createFilm({ renderer, post, W, H, opts = {} }) {
  await loadFonts();
  const scene = new THREE.Scene();
  const ST = buildStage(scene, renderer);
  const env = envGold(renderer);
  const camera = new THREE.PerspectiveCamera(40, W / H, 0.5, 1400);
  post.setScene(scene, camera);

  // ---------------------------------------------------------------- personajes
  const SK = {};
  for (const n of ['kaiser', 'kaiser_chaqueta', 'luffy', 'nagi', 'chica_rosa', 'chica_blanca', 'malo_azul', 'malo_karasu', 'guardia_blanco', 'guardia_negro']) SK[n] = await skinCanvas(n);
  const mk = (name, c) => { const ch = new Character({ skinCanvas: c, slim: isSlim(c), name }); scene.add(ch.group); return ch; };
  const chK = mk('kaiser', SK.kaiser);
  chK.addArmor(SK.kaiser_chaqueta, { skip: ['head', 'legR', 'legL'] });
  chK.armorMat.metalness = 0.12; chK.armorMat.roughness = 0.5; chK.armorMat.envMap = env; chK.armorMat.envMapIntensity = 0.5;
  addCoatTails(chK); addMouth(chK);
  const chL = mk('luffy', SK.luffy); addMouth(chL);
  const hat = makeStrawHat(); hat.position.set(0, 6.2, 0.3); hat.rotation.x = -0.1; chL.bones.head.add(hat);
  const chN = mk('nagi', SK.nagi); addMouth(chN);
  const chGR = mk('chica_rosa', SK.chica_rosa);
  const chGB = mk('chica_blanca', SK.chica_blanca);
  const chA = mk('malo_azul', SK.malo_azul);
  const chC = mk('malo_karasu', SK.malo_karasu);
  const chW = mk('guardia_blanco', SK.guardia_blanco);
  const chB = mk('guardia_negro', SK.guardia_negro);

  const cast = [];
  const A = {};
  const actor = (key, ch, spec) => { const a = { key, ch, seed: cast.length * 1.7 + 0.3, idleAmt: 1, swing: 30, stride: 25, ...spec }; cast.push(a); A[key] = a; return a; };
  const headOf = (a) => [a.pa.x, a.pa.z];

  // Kaiser / Criss (protagonista)
  actor('K', chK, {
    voice: 'kaiser',
    path: [
      [0, K0, 0], [4.72, K0, 0], [5.0, K0, yKG + 10],
      [C.walk_start, K0, yKG + 10], [C.walk_start + 0.2, K0, yKW], [C.walk_end, KW, 78],
      [21.7, KW, 78], [22.3, KW, -90],
      [23.78, KW, -90], [24.38, KW, yKN],
      [26.62, KW, yKN], [27.22, KW, yKL],
      [28.5, KW, yKL], [28.84, KW, 0, 'inQuad'], [32.6, KEND, 0],
    ],
    poses: [
      [0, X.crossBowK],
      [C.crown_land - 0.06, 'crossUp', 0.2, 'outBack'],
      [3.7, 'handsHips', 0.4],
      [C.coat_grab - 0.05, 'grabCoat', 0.2, 'outCubic'],
      [C.coat_off, 'windUp', 0.22, 'outCubic'],
      [C.throw - 0.04, 'throwFwd', 0.12, 'outCubic'],
      [6.15, 'relaxed', 0.45],
      [C.walk_end - 0.1, 'stand', 0.25],
      [C.usa - 0.12, 'crossed', 0.2, 'outBack'],
      [C.point - 0.05, 'pointR', 0.15, 'outBack'],
      [C.frames_out - 0.1, X.showTwoV, 0.16, 'outBack'],
      [C.toss - 0.1, X.tossBoth, 0.12, 'outCubic'],
      [11.95, 'relaxed', 0.35],
      [C.copiais - 0.05, 'pointR', 0.15, 'outBack'],
      [13.2, 'palmR', 0.2],
      [C.pero - 0.05, 'crossed', 0.25],
      [15.2, X.dismiss, 0.2],
      [C.jugabilidad - 0.05, 'shrug', 0.2],
      [16.2, 'crossed', 0.2],
      [C.nada - 0.07, X.stomp, 0.1, 'outCubic'],
      [17.5, 'relaxed', 0.3],
      [C.brillo - 0.08, 'crossUp', 0.2, 'outBack'],
      [C.epoca - 0.05, 'proud', 0.3],
      [C.luffy_line, 'crossed', 0.35],
      [C.turn - 0.15, X.dismiss, 0.2],
      [C.ustedes - 0.05, 'pointR', 0.15, 'outBack'],
      [23.033, 'palmR', 0.2],
      [C.opinion - 0.05, 'crossed', 0.2, 'outBack'],
      [C.tus - 0.05, 'pointR', 0.15, 'outBack'],
      [C.tujuego - 0.05, 'palmR', 0.2],
      [C.bodrio - 0.05, X.dismiss, 0.15],
      [C.raise_hand - 0.05, 'raiseR', 0.16, 'outBack'],
      [C.tu - 0.05, 'pointR', 0.15, 'outBack'],
      [C.puro - 0.05, 'palmR', 0.2],
      [C.farmeo_word - 0.03, 'laugh', 0.15],
      [C.farmeo_echo, 'pointR', 0.12, 'outBack'],
      [C.grab - 0.05, 'startled', 0.12],
      [C.grab + 0.2, 'dragged', 0.25],
    ],
    walkDir: (t) => (t > C.grab ? -1 : 1),
    swingAt: (t) => (t > C.grab ? 12 : 30),
    extra(t, p) {
      // risa burlona en "FARMEO"
      const lw = window01(t, C.farmeo_word, C.farmeo_echo, 0.04, 0.06);
      if (lw > 0) { addTo(p, 'spine', [Math.sin(t * 40) * 3 * lw, 0, 0]); addTo(p, 'head', [Math.sin(t * 40 + 1) * 5 * lw, 0, 0]); }
      // pisotón en "NADA"
      p.rootY = -0.8 * window01(t, C.nada - 0.03, C.nada + 0.5, 0.05, 0.2);
      // cabeceo con el ritmo
      if (t > B0 && t < C.grab) addTo(p, 'head', [beatPulse(t, 9) * 5, 0, 0]);
      // "TUS BUGS": niega con la cabeza en "BODRIO"
      const nw = window01(t, C.bodrio, C.bodrio + 0.5, 0.05, 0.15);
      if (nw > 0) addTo(p, 'head', [0, Math.sin((t - C.bodrio) * TAU * 4) * 14 * nw, 0]);
      // arrastrado: forcejeo y barrido del brazo en "VOSOTROS CUATRO"
      if (t > C.grab + 0.2) {
        addTo(p, 'spine', [0, Math.sin(t * 9) * 6, Math.sin(t * 7) * 4]);
        const sw = window01(t, C.grab + 0.25, C.yaya, 0.15, 0.2);
        addTo(p, 'armR', [Math.sin(t * 11) * 6, 0, Math.sin((t - C.grab) * TAU * 0.9) * 26 * sw]);
      }
      // sacudida al aterrizar la corona
      const cs = spring(t, C.crown_land, 22, 7);
      if (t > C.crown_land) addTo(p, 'head', [cs * 10, 0, 0]);
    },
  });

  // Luffy (de su lado) con el cuadro de Blox Fruits en la mano derecha
  actor('L', chL, {
    voice: 'luffy',
    path: [[0, LUF, 14], [C.walk_start + 0.1, LUF, 14], [C.walk_start + 0.3, LUF, yLW], [8.85, L1, yLW], [9.2, L1, yLK]],
    poses: [
      [0, X.frameHangR],
      [C.spot_luffy - 0.05, X.frameShowR, 0.25, 'outBack'],
      [C.turn_girls + 0.1, X.frameHangR, 0.45],
      [C.nada, X.laughHangR, 0.2], [C.nada + 0.75, X.frameHangR, 0.4],
      [C.luffy_line - 0.1, X.frameCheerR, 0.2, 'outBack'],
      [20.15, X.frameHangR, 0.45],
      [C.turn, X.startledHangR, 0.15],
      [22.7, X.frameHangR, 0.5],
      [C.opinion, X.sadHangR, 0.3],
      [C.snap - 0.02, X.shockShowR, 0.22, 'outBack'],
      [C.farmeo_word, X.frameShowR, 0.2],
      [C.grab, X.startledHangR, 0.2],
    ],
    look: (t) => (t > C.walk_end ? headOf(A.K) : null),
    extra(t, p) {
      const lw = window01(t, C.nada, C.nada + 0.75);
      if (lw > 0) addTo(p, 'spine', [Math.sin(t * 38) * 3 * lw, 0, 0]);
      const g = window01(t, C.spot_luffy, C.turn_girls, 0.1, 0.3);
      if (g > 0) addTo(p, 'head', [0, Math.sin(t * 6) * 6 * g, 0]);
      const ch = window01(t, C.luffy_line, 20.1, 0.05, 0.1);
      if (ch > 0) p.rootY = Math.abs(Math.sin((t - C.luffy_line) * TAU * 1.66)) * 1.6 * ch;
      if (t > B0 && t < C.luffy_line) addTo(p, 'head', [beatPulse(t, 9) * 3, 0, 0]);
      const sh = window01(t, C.farmeo, C.grab, 0.05, 0.1);
      if (sh > 0) addTo(p, 'spine', [0, Math.sin(t * 47) * 2 * sh, Math.sin(t * 53) * 2 * sh]);
    },
  });
  // Nagi (de su lado) con el cuadro de Blue Lock Rivals en la mano izquierda
  actor('N', chN, {
    voice: 'nagi',
    path: [[0, NAG, -14], [C.walk_start + 0.2, NAG, -14], [C.walk_start + 0.4, NAG, yNW], [8.1, N1, yNW], [8.4, N1, yNK]],
    poses: [
      [0, { ...X.frameHangL, head: [22, 0, 8] }],
      [C.spot_nagi - 0.05, X.frameShowL, 0.25, 'outBack'],
      [C.turn_girls + 0.15, { ...X.frameHangL, head: [6, 0, 6] }, 0.45],
      [C.nagi_line - 0.1, X.frameCheerL, 0.2, 'outBack'],
      [21.55, { ...X.frameHangL, head: [4, 0, 4] }, 0.4],
      [C.turn, X.startledHangL, 0.15],
      [22.7, X.frameHangL, 0.5],
      [C.opinion, X.sadHangL, 0.3],
      [C.tus - 0.05, X.shockShowL, 0.22, 'outBack'],
      [C.snap, X.sadHangL, 0.4],
      [C.grab, X.startledHangL, 0.2],
    ],
    look: (t) => (t > C.walk_end ? headOf(A.K) : null),
    idleAmt: 0.7,
    extra(t, p) {
      if (t > B0 && t < C.luffy_line) addTo(p, 'head', [beatPulse(t, 9) * 2.5, 0, 0]);
      const sh = window01(t, C.bodrio, C.snap, 0.05, 0.1);
      if (sh > 0) addTo(p, 'spine', [0, Math.sin(t * 47) * 2.5 * sh, Math.sin(t * 53) * 2.5 * sh]);
    },
  });
  // chicas
  actor('GR', chGR, {
    path: [[0, GR, yGR]],
    poses: [[0, 'relaxed'], [C.throw, 'startled', 0.15], [C.catch - 0.15, 'catchUp', 0.15, 'outBack'], [C.catch + 0.25, 'hugJacket', 0.25]],
    look: (t) => (t < C.catch + 0.3 ? headOf(A.K) : null),
    extra(t, p) { const w = smoothstep(C.catch + 0.3, C.catch + 0.8, t); if (w > 0) addTo(p, 'spine', [0, Math.sin(t * 3) * 7 * w, Math.sin(t * 3) * 4 * w]); },
  });
  actor('GB', chGB, {
    path: [[0, GB, yGB]],
    poses: [[0, 'relaxed'], [C.throw, 'startled', 0.15], [C.catch + 0.05, 'cheer', 0.18, 'outBack'], [C.catch + 0.75, X.swoon, 0.35]],
    look: (t) => headOf(A.K),
    extra(t, p) { const w = window01(t, C.catch + 0.05, C.catch + 0.85); if (w > 0) p.rootY = Math.abs(Math.sin(t * 14)) * 1.6 * w; },
  });
  // villanos (las copias)
  const villainPoses = (d) => [
    [0, X.smug],
    [C.usa - 0.02 + d, 'startled', 0.15],
    [C.toss + 0.05 + d, 'catchUp', 0.15],
    [C.toss_end - 0.05, X.hold, 0.15],
    [C.copiais + d, X.sadHold, 0.35],
    [C.calidad - 0.1 + d, X.gloat, 0.25],
    [C.pero + d, X.hold, 0.3],
    [C.jugabilidad + d, X.sadHold, 0.25],
    [C.nada - 0.02, X.shockHold, 0.12],
    [17.6 + d, X.sadHold, 0.35],
    [C.turn + d, X.hold, 0.4],
    [C.grab + 0.1 + d, X.gloat, 0.3],
  ];
  const villainExtra = (ph) => (t, p) => {
    const gw = window01(t, C.grab + 0.2, 33, 0.2, 0.3);
    if (gw > 0) addTo(p, 'spine', [Math.sin(t * 30 + ph) * 2.5 * gw, 0, 0]);
    const sh = window01(t, C.nada, C.nada + 0.6, 0.03, 0.3);
    if (sh > 0) addTo(p, 'spine', [0, Math.sin(t * 47 + ph) * 2 * sh, Math.sin(t * 53) * 2 * sh]);
  };
  actor('VA', chA, { path: [[0, VA, yAK]], poses: villainPoses(0), look: (t) => headOf(A.K), extra: villainExtra(0) });
  actor('VC', chC, { path: [[0, VC, yCK]], poses: villainPoses(0.04), look: (t) => headOf(A.K), extra: villainExtra(1) });

  // guardias: corren hacia Criss y se lo llevan (posición relativa a él durante el arrastre)
  const kGrab = pathAt(A.K.path, C.grab);
  const grabSpot = (side) => { const r = rightV(kGrab.yaw), f = fwdV(kGrab.yaw); return [kGrab.x + r.x * 7 * side - f.x * 2.5, kGrab.z + r.z * 7 * side - f.z * 2.5]; };
  const gW0 = [40, -66], gB0 = [66, -62];
  const gW1 = grabSpot(1), gB1 = grabSpot(-1);
  const guardPlace = (side, keys) => (t) => {
    if (t < C.grab) return pathAt(keys, t);
    const k = A.K.pa;
    const r = rightV(k.yaw), f = fwdV(k.yaw);
    return { x: k.x + r.x * 7 * side - f.x * 2.5, z: k.z + r.z * 7 * side - f.z * 2.5, yaw: k.yaw, moving: k.moving, dist: k.dist + 100 };
  };
  const guardSpec = (side, p0, p1) => ({
    place: guardPlace(side, [[C.guards_run, p0, yawTo(p0, p1), 'linear'], [C.grab - 0.12, p1, yawTo(p0, p1)], [C.grab - 0.01, p1, kGrab.yaw]]),
    poses: [[0, X.run], [C.grab - 0.12, 'grabbing', 0.15, 'outCubic']],
    visible: (t) => t > C.guards_run,
    walkDir: (t) => (t > C.grab ? -1 : 1),
    swingAt: (t) => (t < C.grab ? 42 : 18),
    stride: 30,
  });
  actor('GW', chW, guardSpec(1, gW0, gW1));
  actor('GBk', chB, guardSpec(-1, gB0, gB1));

  function updateActor(a, t) {
    const pa = a.place ? a.place(t) : pathAt(a.path, t);
    const p = clonePose(poseAt(a.poses, t));
    idleLayer(p, t, a.seed, a.idleAmt);
    const wd = a.walkDir ? a.walkDir(t) : 1;
    const phase = (pa.dist / a.stride) * wd;
    const mv = pa.moving || 0;
    if (mv > 0.001) walkLayer(p, phase, mv, a.swingAt ? a.swingAt(t) : a.swing);
    let m = 0;
    if (a.voice) { m = lip(a.voice, t); talkLayer(p, t, m, 1, a.seed); a.ch.setMouth(m); }
    if (a.look) { const tg = a.look(t); if (tg) lookLayer(p, pa, tg, 1); }
    if (a.extra) a.extra(t, p, pa);
    const bob = mv > 0.001 ? Math.abs(Math.sin(phase * Math.PI * 2)) * 0.8 * mv : 0;
    p.root = { p: [pa.x, (p.rootY || 0) + bob, pa.z], r: [0, pa.yaw, 0] };
    a.ch.setPose(p);
    a.ch.setTime(t);
    a.ch.group.visible = a.visible ? a.visible(t) : true;
    a.pa = pa; a.mouth = m;
  }
  function poseAll(t) { for (const a of cast) updateActor(a, t); scene.updateMatrixWorld(true); }

  // ---------------------------------------------------------------- utilería
  const crown = makeCrown(env); scene.add(crown);
  const crownLocal = new THREE.Matrix4().makeTranslation(0, 7.1, 0);
  const jacket = makeFlyingJacket(); scene.add(jacket); jacket.visible = false;
  const img = (n) => loadImage(`assets/juegos/${n}.jpg`);
  const fBlox = makeGameFrame(await img('blox_fruits'), { size: 10, label: 'BLOX FRUITS', env });
  const fBLR = makeGameFrame(await img('blue_lock_rivals'), { size: 11, label: 'BLUE LOCK RIVALS', env });
  const fAzure = makeGameFrame(await img('azure_latch'), { size: 11, env });
  const fKarasu = makeGameFrame(await img('karasu'), { size: 12, env });
  for (const f of [fBlox, fBLR, fAzure, fKarasu]) { scene.add(f); f.userData.picMat.color.setScalar(0.78); }
  const stampA = makeStamp(11.5), stampC = makeStamp(11.5);
  stampA.position.set(0, -0.6, 0.9); stampC.position.set(0, -0.8, 0.9); stampC.rotation.z = 0.12;
  fAzure.add(stampA); fKarasu.add(stampC);

  // triángulo de neón detrás de Criss
  const tri = (() => {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.35, 2.4), toneMapped: false });
    const s = 50, h = (s * Math.sqrt(3)) / 2;
    const pts = [[-s / 2, 0], [s / 2, 0], [0, h]];
    for (let i = 0; i < 3; i++) {
      const a = pts[i], b = pts[(i + 1) % 3];
      const m = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) + 1.3, 1.3, 1.3), mat);
      m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
      m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
      g.add(m);
    }
    g.position.set(0, 2, -19);
    g.userData = { mat, base: mat.color.clone() };
    scene.add(g);
    return g;
  })();
  const rays = makeRayBurst({ rays: 36, inner: 3, outer: 120, color: [1, 0.7, 1], intensity: 0.9 });
  rays.position.set(0, 26, -16); rays.material.opacity = 0; scene.add(rays);
  const auraP = makeFlameAura({ w: 44, h: 60 }); scene.add(auraP);
  const auraG = makeFlameAura({ w: 50, h: 66 }); scene.add(auraG);
  auraG.material.uniforms.uC1.value.setRGB(0.45, 0.18, 0.0); auraG.material.uniforms.uC2.value.setRGB(1.0, 0.62, 0.12); auraG.material.uniforms.uC3.value.setRGB(1.0, 0.95, 0.75);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 4; scene.add(ring);
  const snapGlow = makeGlowSprite([1, 0.9, 0.7], 16, 2.5); scene.add(snapGlow);
  const crownGlow = makeGlowSprite([1, 0.8, 0.35], 26, 1.2); scene.add(crownGlow);
  const usaGlow = makeGlowSprite([1, 0.95, 0.9], 60, 0.7); scene.add(usaGlow);

  // partículas
  const dust = new Dust({ n: 160, seed: 21, box: [[-70, 2, -60], [92, 70, 45]], size: [0.45, 1.2], intensity: 0.55 }); scene.add(dust.obj);
  const embP = new Embers({ n: 90, seed: 3, box: [[-22, 0, -18], [22, 6, 6]], rise: 18, size: [0.9, 2.4], color: [0.75, 0.35, 1.0], intensity: 3 }); scene.add(embP.obj);
  const embG = new Embers({ n: 90, seed: 8, box: [[KW[0] - 22, 0, KW[1] - 14], [KW[0] + 22, 6, KW[1] + 14]], rise: 20, size: [0.9, 2.4], color: [1, 0.72, 0.25], intensity: 3 }); scene.add(embG.obj);
  const embT = new Embers({ n: 70, seed: 12, box: [[KW[0] - 26, 0, KW[1] - 16], [KW[0] + 6, 6, KW[1] + 16]], rise: 18, size: [0.9, 2.2], color: [0.75, 0.35, 1.0], intensity: 3 }); scene.add(embT.obj);
  const spCrown = new Sparkles({ n: 40, seed: 5, radius: [9, 7, 9], size: [3, 8], rate: 1.6 }); scene.add(spCrown.obj);
  const spGold = new Sparkles({ n: 60, seed: 6, radius: [22, 24, 14], size: [3, 9], rate: 1.2, colors: [[1, 0.85, 0.45], [1, 1, 0.9], [1, 0.7, 0.3]] }); scene.add(spGold.obj);
  const spHD = new Sparkles({ n: 46, seed: 7, radius: [14, 8, 10], size: [2.5, 7], rate: 2.0, colors: [[0.7, 0.9, 1], [1, 1, 1], [0.6, 1, 0.9]] }); scene.add(spHD.obj);
  const spPop = new Sparkles({ n: 30, seed: 9, radius: [10, 8, 6], size: [3, 8], rate: 2.2 }); scene.add(spPop.obj);
  const bugs = new PixelBugs(34, 9); scene.add(bugs.mesh);
  const coins = new CoinFountain(46, 3, env); scene.add(coins.mesh);
  const hearts = (() => {
    const n = 30, sys = new PointSystem(n, { texture: heartTexture(64), scale: 300 });
    const rng = mulberry32(17);
    const parts = Array.from({ length: n }, () => ({ x: (rng() - 0.5) * 22, z: (rng() - 0.5) * 12, d: rng() * 1.0, sp: 10 + rng() * 10, sz: 2.2 + rng() * 2.2, w: rng() * 6 }));
    scene.add(sys.points);
    return {
      update(t, cx, cz) {
        parts.forEach((q, i) => {
          const d = t - C.catch - q.d;
          const on = d > 0 && t < C.catch + 2.4;
          const life = on ? d % 1.6 : 0;
          sys.pos[i * 3] = cx + q.x + Math.sin(t * 2 + q.w) * 2; sys.pos[i * 3 + 1] = 26 + life * q.sp; sys.pos[i * 3 + 2] = cz + q.z;
          sys.size[i] = q.sz; sys.alpha[i] = on ? Math.sin((life / 1.6) * Math.PI) : 0; sys.rot[i] = 0;
          sys.col[i * 3] = 1.6; sys.col[i * 3 + 1] = 1.6; sys.col[i * 3 + 2] = 1.6;
        });
        sys.commit();
      },
    };
  })();

  // ---------------------------------------------------------------- luces del escenario
  const spotK = new StageSpot(scene, { angle: 0.12, intensity: 4.5, shadow: true, coneInt: 0.2, pool: 0.32, front: 55 });
  const spotP1 = new StageSpot(scene, { angle: 0.1, intensity: 4.5, coneInt: 0.2, pool: 0.3, front: 50 });
  const spotP2 = new StageSpot(scene, { angle: 0.1, intensity: 4.5, coneInt: 0.2, pool: 0.3, front: 50 });
  const spotX = new StageSpot(scene, { angle: 0.15, intensity: 4.5, coneInt: 0.16, pool: 0.3, front: 45 });
  const camFill = new THREE.PointLight(0xfff0e4, 30, 0, 1); scene.add(camFill);
  const WHITE = new THREE.Color(1, 0.94, 0.86), GOLD = new THREE.Color(1, 0.72, 0.3), RED = new THREE.Color(1, 0.08, 0.06), BLUE = new THREE.Color(0.1, 0.28, 1);
  const _c = new THREE.Color();
  function setSpotColor(s, col) { s.light.color.copy(col); s.cone.material.uniforms.uColor.value.copy(col); s.pool.material.color.copy(col); }

  // ---------------------------------------------------------------- pre-cálculos (posiciones en instantes clave)
  const _m = new THREE.Matrix4(), _v1 = V(), _v2 = V(), _v3 = V(), _v4 = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const sock = (a, n, o = V()) => a.ch.sockets[n].getWorldPosition(o);

  function frameNearHand(F, a, hand, k, side) {
    const h = F.userData.h, yaw = a.pa.yaw;
    const hp = sock(a, hand, _v1);
    const r = rightV(yaw, _v2).multiplyScalar(side), f = fwdV(yaw, _v3);
    F.position.copy(hp).addScaledVector(UP, lerp(-(h / 2 + 0.2), h / 2 - 1.8, k)).addScaledVector(r, lerp(2.2, 1.2, k)).addScaledVector(f, lerp(0.4, 2.2, k));
    F.quaternion.setFromEuler(_e.set(lerp(0, -6, k) * DEG, (yaw + side * lerp(4, -12, k)) * DEG, side * lerp(3, 0, k) * DEG, 'YXZ'));
  }
  function frameAtChest(F, a) {
    const yaw = a.pa.yaw;
    sock(a, 'chest', _v1);
    F.position.copy(_v1).addScaledVector(fwdV(yaw, _v3), 5.4).addScaledVector(UP, -1.6);
    F.quaternion.setFromEuler(_e.set(-5 * DEG, yaw * DEG, 0, 'YXZ'));
  }
  function frameInKHand(F, hand, raised) {
    const a = A.K, yaw = a.pa.yaw, h = F.userData.h;
    sock(a, hand, _v1);
    F.position.copy(_v1).addScaledVector(UP, raised ? h / 2 - 1.2 : 0.6).addScaledVector(fwdV(yaw, _v3), 1.4);
    F.quaternion.setFromEuler(_e.set(-4 * DEG, yaw * DEG, (raised ? -6 : 5) * DEG, 'YXZ'));
  }
  const tmpF = new THREE.Object3D(); tmpF.userData = fAzure.userData;
  const snapshot = (fn) => { fn(); return { p: tmpF.position.clone(), q: tmpF.quaternion.clone() }; };

  // chaqueta: mano de Criss al soltar -> brazos de la chica rosa
  const T_REL = C.throw + 0.07;
  poseAll(T_REL);
  const jac0 = sock(A.K, 'handR', V());
  poseAll(C.catch);
  const jac1 = sock(A.GR, 'chest', V()).addScaledVector(fwdV(A.GR.pa.yaw), 3.4).addScaledVector(UP, 4.2);
  // cuadros: manos de Criss al lanzar -> pecho de los villanos
  const T_TOSS = C.toss, T_TOSS_END = C.toss_end;
  poseAll(T_TOSS);
  tmpF.userData = fAzure.userData; const az0 = snapshot(() => frameInKHand(tmpF, 'handL', false));
  tmpF.userData = fKarasu.userData; const ka0 = snapshot(() => frameInKHand(tmpF, 'handR', true));
  poseAll(T_TOSS_END);
  tmpF.userData = fAzure.userData; const az1 = snapshot(() => frameAtChest(tmpF, A.VA));
  tmpF.userData = fKarasu.userData; const ka1 = snapshot(() => frameAtChest(tmpF, A.VC));
  // corona: se suelta de la cabeza mientras lo arrastran y aterriza justo en el golpe final
  const G = -170;
  function crownRelease(tf) {
    poseAll(tf);
    _m.multiplyMatrices(chK.bones.head.matrixWorld, crownLocal);
    const D = V(), Q = new THREE.Quaternion(), S = V();
    _m.decompose(D, Q, S);
    const pa = pathAt(A.K.path, tf), pb = pathAt(A.K.path, tf + 0.05);
    const vel = V((pb.x - pa.x) / 0.05, 0, (pb.z - pa.z) / 0.05);
    const Vv = vel.multiplyScalar(0.3).addScaledVector(fwdV(pa.yaw), 8).add(V(0, 16, 0));
    const tl = (Vv.y + Math.sqrt(Vv.y * Vv.y - 2 * G * D.y)) / -G;
    return { D, Q, Vv, tl };
  }
  let crFall = C.crown_land2 - 0.7;
  let CR = crownRelease(crFall);
  for (let i = 0; i < 3; i++) { crFall = C.crown_land2 - CR.tl; CR = crownRelease(crFall); }
  const crD = CR.D, crQ = CR.Q, crV = CR.Vv, crTL = CR.tl;
  const crL = V(crD.x + crV.x * crTL, 0, crD.z + crV.z * crTL);
  const crSlide = V(crV.x, 0, crV.z).multiplyScalar(0.12);
  const crR = crL.clone().add(crSlide); // punto de reposo
  const crRestQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, 0.5, 0.2, 'YXZ'));
  const crAxis = V(crV.z, 0, -crV.x).normalize();
  const T_CR_LAND = crFall + crTL;
  // dirección cartel -> corona (para que el cartel quede detrás de la corona en el plano final)
  const endDir = V(crR.x, 0, crR.z + 95.5).normalize();

  function crownUpdate(t) {
    if (t < C.crown_land - 0.75) { crown.visible = false; return; }
    crown.visible = true;
    crown.scale.set(1, 1, 1);
    if (t < crFall) {
      _m.multiplyMatrices(chK.bones.head.matrixWorld, crownLocal);
      _m.decompose(crown.position, crown.quaternion, crown.scale);
      if (t < C.crown_land) {
        const u = (t - (C.crown_land - 0.75)) / 0.75;
        crown.position.y += 70 * (1 - u * u);
        crown.rotateY((1 - u) * (1 - u) * 14);
      } else {
        const sq = spring(t, C.crown_land, 30, 10) * 0.3;
        crown.scale.set(1 + sq, 1 - sq, 1 + sq);
      }
      return;
    }
    const dt = t - crFall;
    if (dt < crTL) {
      crown.position.set(crD.x + crV.x * dt, crD.y + crV.y * dt + 0.5 * G * dt * dt, crD.z + crV.z * dt);
      _q.setFromAxisAngle(crAxis, (crTL - dt) * 9.0);
      const q2 = crRestQ.clone().premultiply(_q);
      crown.quaternion.copy(crQ).slerp(q2, smoothstep(0, 0.15, dt));
    } else {
      const s = dt - crTL;
      const sl = (1 - Math.exp(-5 * s));
      crown.position.copy(crL).addScaledVector(crSlide, sl);
      crown.position.y = 4.2 * Math.abs(Math.sin(s * Math.PI / 0.26)) * Math.exp(-6 * s);
      const wob = Math.sin(s * 16) * Math.exp(-4.5 * s) * 0.35;
      _q.setFromAxisAngle(crAxis, wob);
      crown.quaternion.copy(crRestQ).premultiply(_q);
    }
  }

  function jacketUpdate(t) {
    jacket.visible = t >= C.coat_off;
    const coatOn = t < C.coat_off;
    chK.armorMesh.visible = coatOn;
    for (const g of chK.coatTails) g.visible = coatOn;
    if (!jacket.visible) return;
    const [sl, sr] = jacket.userData.sleeves;
    if (t < T_REL) {
      // la hace girar sobre la cabeza
      sock(A.K, 'handR', jacket.position);
      const spin = (t - C.coat_off) * 15;
      jacket.quaternion.setFromEuler(_e.set(-1.25, spin, 0, 'YXZ'));
      sl.rotation.z = -0.5; sr.rotation.z = 0.5;
    } else if (t < C.catch) {
      const u = (t - T_REL) / (C.catch - T_REL);
      const e = Ease.inOutSine(u);
      jacket.position.copy(jac0).lerp(jac1, e);
      jacket.position.y += 16 * Math.sin(Math.PI * u);
      const spin = (1 - Ease.outCubic(u)) * 10 + yawTo([jac0.x, jac0.z], [jac1.x, jac1.z]) * DEG + Math.PI;
      jacket.quaternion.setFromEuler(_e.set(lerp(-1.2, -0.15, Ease.outCubic(u)), spin, Math.sin(t * 9) * 0.3, 'YXZ'));
      const fl = Math.sin(t * 22);
      sl.rotation.z = -0.9 - fl * 0.5; sr.rotation.z = 0.9 + fl * 0.5;
    } else {
      const a = A.GR;
      sock(a, 'chest', jacket.position).addScaledVector(fwdV(a.pa.yaw, _v3), 3.4).addScaledVector(UP, 4.2);
      jacket.quaternion.setFromEuler(_e.set(0.12, a.pa.yaw * DEG, 0, 'YXZ'));
      const k = Math.exp(-(t - C.catch) * 4);
      sl.rotation.z = -0.15 - Math.sin(t * 20) * 0.4 * k; sr.rotation.z = 0.15 + Math.sin(t * 20) * 0.4 * k;
    }
  }

  const K_L = [
    [0, 0], [C.spot_luffy - 0.05, 0, 'outBack'], [C.spot_luffy + 0.2, 1],
    [C.turn_girls + 0.1, 1, 'inOutCubic'], [C.turn_girls + 0.55, 0],
    [C.luffy_line - 0.1, 0, 'outBack'], [C.luffy_line + 0.12, 1],
    [20.15, 1, 'inOutCubic'], [20.6, 0],
    [C.snap - 0.02, 0, 'outBack'], [C.snap + 0.22, 1],
    [C.grab, 1, 'inOutCubic'], [C.grab + 0.45, 0],
  ];
  const K_N = [
    [0, 0], [C.spot_nagi - 0.05, 0, 'outBack'], [C.spot_nagi + 0.2, 1],
    [C.turn_girls + 0.15, 1, 'inOutCubic'], [C.turn_girls + 0.6, 0],
    [C.nagi_line - 0.1, 0, 'outBack'], [C.nagi_line + 0.12, 1],
    [21.55, 1, 'inOutCubic'], [21.95, 0],
    [C.tus - 0.05, 0, 'outBack'], [C.tus + 0.2, 1],
    [C.snap, 1, 'inOutCubic'], [C.snap + 0.4, 0],
  ];
  function framesUpdate(t) {
    // Luffy y Nagi siempre llevan su cuadro
    frameNearHand(fBlox, A.L, 'handR', track(K_L, t), 1);
    frameNearHand(fBLR, A.N, 'handL', track(K_N, t), -1);
    // los dos cuadros que saca Criss (las copias) -> a los villanos
    const show = t >= C.frames_out - 0.09;
    fAzure.visible = fKarasu.visible = show;
    if (show) {
      if (t < T_TOSS) {
        frameInKHand(fAzure, 'handL', false); frameInKHand(fKarasu, 'handR', true);
        const s = Ease.outBack(clamp((t - (C.frames_out - 0.09)) / 0.16));
        fAzure.scale.setScalar(Math.max(0.001, s)); fKarasu.scale.setScalar(Math.max(0.001, s));
      } else if (t < T_TOSS_END) {
        const u = (t - T_TOSS) / (T_TOSS_END - T_TOSS), e = Ease.inOutSine(u);
        for (const [F, s0, s1, dir] of [[fAzure, az0, az1, 1], [fKarasu, ka0, ka1, -1]]) {
          F.position.copy(s0.p).lerp(s1.p, e); F.position.y += 9 * Math.sin(Math.PI * u);
          F.quaternion.copy(s0.q).slerp(s1.q, e);
          _q.setFromAxisAngle(UP, dir * TAU * (1 - e));
          F.quaternion.premultiply(_q);
          F.scale.setScalar(1);
        }
      } else {
        frameAtChest(fAzure, A.VA); frameAtChest(fKarasu, A.VC);
        fAzure.scale.setScalar(1); fKarasu.scale.setScalar(1);
      }
    }
    // sellos "COPIA BARATA" (en "copias" y "baratas")
    for (const [S, t0] of [[stampA, C.stamp1], [stampC, C.stamp2]]) {
      S.visible = t >= t0;
      if (S.visible) { const u = clamp((t - t0) / 0.1); S.scale.setScalar(lerp(3.2, 1, Ease.inQuad(u))); S.material.opacity = Math.min(1, u * 1.5); }
    }
    // glitch del cuadro de Blue Lock Rivals (bugs / bodrio)
    let g = 0;
    if (t > C.bugs) g = 0.3 + 0.15 * Math.sin(t * 13);
    if (t > C.bodrio) g = t < C.snap ? 1 : 0.14;
    glitchFrame(fBLR, g, t);
    // "con mejor calidad": los cuadros de las copias brillan
    const hd = window01(t, C.calidad - 0.03, C.pero, 0.08, 0.3);
    for (const F of [fAzure, fKarasu]) F.userData.picMat.color.setScalar(0.78 + hd * 0.5);
    // Blox Fruits brilla dorado en "FARMEO"
    fBlox.userData.picMat.color.setScalar(0.78 + 0.6 * hitAt(t, C.farmeo, 3));
  }

  // ---------------------------------------------------------------- cámara: lista de planos
  const kPos = () => V(A.K.pa.x, 0, A.K.pa.z);
  // Encuadres pensados para vertical 9:16 (fov vertical ~40°): cuerpo entero ≈ d 60, medio ≈ d 45, primer plano ≈ d 30.
  // ots(): cámara por encima del hombro de alguien mirando a otro punto.
  function ots(from, to, back, side, h) {
    const d = V(to[0] - from[0], 0, to[1] - from[1]).normalize();
    return V(from[0] - d.x * back - d.z * side, h, from[1] - d.z * back + d.x * side);
  }
  const SHOTS = [
    // presentación
    [0, 1.067, (t, u) => ({ p: V(0, 21, 150).lerp(V(0, 19, 116), Ease.inOutSine(u)), g: V(0, 28, -8), f: 40 })],
    [1.067, 2.05, (t, u) => ({ p: orbit(K0, lerp(-20, -8, u), lerp(70, 62, u), lerp(20, 23, u)), g: V(0, 25, -6), f: 40 })],
    [2.05, C.crown_land, (t, u) => ({ p: V(7, 11, 40).lerp(V(5, 12, 36), u), g: V(0, clamp(crown.position.y - 4, 30, 96), -6), f: 46 })],
    [C.crown_land, C.spot_luffy, (t, u) => ({ p: V(0, 15, 62).lerp(V(0, 17, 54), Ease.outCubic(u)), g: V(0, 27, -8), f: 42 })],
    [C.spot_luffy, C.turn_girls, (t, u) => ({ p: V(0, 20, 122).lerp(V(0, 19, 110), u), g: V(0, 24, -10), f: 42 })],
    // chaqueta a las chicas
    [C.turn_girls, C.throw, (t, u) => ({ p: orbit(K0, yKG + 30 + 6 * u, lerp(58, 52, u), 22), g: V(K0[0], 25, K0[1]), f: 42 })],
    [C.throw, C.catch, (t, u) => ({ p: V(18, 25, 22).lerp(V(12, 24, 21), u), g: V(GM[0], 23, GM[1] + 1), f: 42 })],
    [C.catch, 6.85, (t, u) => ({ p: orbit(GM, 80 + 4 * u, lerp(66, 60, u), 25), g: V(GM[0], 23, GM[1] + 1), f: 42 })],
    // camina hacia los villanos con su equipo detrás
    [6.85, C.usa, (t, u) => { const k = kPos(); return { p: V(78, 26, 48).lerp(V(70, 25, 42), u), g: V(k.x, 22, k.z), f: 40 }; }],
    // "USA": aparecen los villanos (por encima del hombro de Criss)
    [C.usa, C.point, (t, u) => ({ p: ots(KW, VM, 24, 12, 44).add(V(0, -2 * u, 0)), g: V(VM[0], 20, VM[1]), f: 40 })],
    [C.point, C.frames_out, (t, u) => ({ p: orbit(KW, lerp(34, 40, u), lerp(56, 50, u), 24), g: V(KW[0], 25, KW[1]), f: 40 })],
    [C.frames_out, C.toss, (t, u) => ({ p: orbit(KW, lerp(135, 128, u), lerp(50, 44, Ease.outCubic(u)), 24), g: V(KW[0] + 2, 26, KW[1]), f: 40 })],
    [C.toss, C.copiais, (t, u) => ({ p: ots(KW, VM, 24, -12, 44).add(V(0, -2 * u, 0)), g: V(VM[0], 19, VM[1]), f: 40 })],
    [C.copiais, C.calidad, (t, u) => ({ p: orbit(KW, 36 - 4 * u, lerp(50, 44, u), 25), g: V(KW[0], 26, KW[1]), f: 40 })],
    [C.calidad, C.pero, (t, u) => ({ p: orbit(VM, -60, lerp(46, 42, u), 24), g: V(lerp(VM[0], VA[0], 0.35), 19, lerp(VM[1], VA[1], 0.35)), f: 44 })],
    [C.pero, 16.2, (t, u) => ({ p: orbit(KW, 130, lerp(50, 44, u), 24), g: V(KW[0], 25, KW[1]), f: 40 })],
    [16.2, 17.5, (t, u) => ({ p: orbit(KW, 40, lerp(54, 48, u), 7), g: V(KW[0], 24, KW[1]), f: 44 })],
    [17.5, C.pasada, (t, u) => ({ p: orbit(KW, 30, lerp(72, 66, u), 6), g: V(KW[0], 30, KW[1]), f: 46 })],
    [C.pasada, C.luffy_line, (t, u) => ({ p: orbit(KW, 55, lerp(44, 48, u), 22), g: V(KW[0], 26, KW[1]), f: 40 })],
    // su equipo le apoya
    [C.luffy_line, C.nagi_line, (t, u) => ({ p: orbit(L1, yLK - 40, lerp(54, 49, u), 24), g: V(L1[0], 29, L1[1]), f: 40 })],
    [C.nagi_line, 21.7, (t, u) => ({ p: orbit(N1, yNK + 40, lerp(54, 49, u), 24), g: V(N1[0], 29, N1[1]), f: 40 })],
    // se da la vuelta: "ustedes no tienen opinión"
    [21.7, C.tus, (t, u) => ({ p: V(lerp(-20, -13, u), 25, lerp(2.5, 1.5, u)), g: V(KW[0], 25, KW[1]), f: 40, whip: 21.7 })],
    // a Nagi: bugs / bodrio
    [C.tus, C.tujuego, (t, u) => ({ p: orbit(N1, 100, lerp(54, 48, u), 27), g: sock(A.N, 'chest', V()).lerp(fBLR.position, 0.5).add(V(0, 2, 0)), f: 40 })],
    [C.tujuego, C.raise_hand, (t, u) => ({ p: orbit(N1, yNK + 45, lerp(42, 36, u), 23), g: fBLR.position.clone().lerp(sock(A.N, 'chest', V()).add(V(0, 5, 0)), 0.5), f: 40 })],
    // levanta la mano: la luz salta a Luffy
    [C.raise_hand, C.tu, (t, u) => ({ p: orbit(KW, -90, lerp(54, 50, u), 26), g: V(KW[0], 28, KW[1]), f: 42 })],
    [C.tu, C.farmeo_word, (t, u) => ({ p: orbit(L1, 76, lerp(54, 48, u), 27), g: sock(A.L, 'chest', V()).lerp(fBlox.position, 0.5).add(V(0, 2, 0)), f: 40 })],
    [C.farmeo_word, C.grab, (t, u) => ({ p: orbit(L1, yLK - 30, lerp(46, 40, u), 23), g: sock(A.L, 'chest', V()).add(V(0, 5, 0)).lerp(fBlox.position, 0.45), f: 40 - 5 * hitAt(t, C.farmeo, 6) - 4 * hitAt(t, C.farmeo_echo, 6) })],
    // los guardias se lo llevan: "vosotros cuatro... y ya sabéis"
    [C.grab, C.cuatro, (t, u) => { const k = kPos(); return { p: V(33, 24, 64).lerp(V(34, 24, 58), u), g: k.add(V(0, 21, 0)), f: 40 }; }],
    [C.cuatro, C.yaya, (t, u) => ({ p: V(30, 32, 142).lerp(V(31, 30, 128), Ease.inOutSine(u)), g: V(32, 17, 0), f: 48 })],
    [C.yaya, C.crown_land2, (t, u) => {
      const k = kPos();
      const p = crR.clone().addScaledVector(endDir, lerp(74, 64, u)).add(V(0, lerp(26, 22, u), 0));
      const g = V(lerp(k.x, crR.x, 0.5), lerp(22, 12, Ease.inOutSine(u)), lerp(k.z, crR.z, 0.5));
      return { p, g, f: 42 };
    }],
    // plano final: la corona en el suelo con el cartel "Criss Gótico" detrás
    [C.crown_land2, 34, (t, u) => {
      const e = Ease.inOutSine(clamp((t - C.crown_land2) / 1.8));
      const p = crR.clone().addScaledVector(endDir, lerp(32, 24, e)).add(V(0, lerp(7, 6, e), 0));
      const g = crR.clone().add(V(0, 4, 0)).lerp(crR.clone().addScaledVector(endDir, -60).add(V(0, 26, 0)), e);
      return { p, g, f: 50 };
    }],
  ];
  const HITS = [[C.crown_land, 1.2], [C.usa, 1.0], [C.stamp1, 0.6], [C.stamp2, 0.4], [C.nada, 1.0], [C.brillo, 0.5], [C.pasada, 0.7], [C.turn, 0.6], [C.opinion, 0.35],
    [C.bodrio, 0.8], [C.snap, 0.3], [C.farmeo, 0.6], [C.farmeo_echo, 0.45], [C.grab, 0.9], [T_CR_LAND, 0.5], [C.final_hit, 0.25]];

  const camTgt = V();
  function cameraUpdate(t) {
    let s = SHOTS[SHOTS.length - 1];
    for (const sh of SHOTS) if (t >= sh[0] && t < sh[1]) { s = sh; break; }
    const u = clamp((t - s[0]) / (s[1] - s[0]));
    const r = s[2](t, u);
    if (opts.cam) { r.p = V(...opts.cam.p); r.g = V(...opts.cam.g); r.f = opts.cam.f || r.f; }
    // cámara en mano + golpes
    let hit = 0;
    for (const [t0, a] of HITS) hit += Math.abs(impulse(t, t0, 9, 40)) * a;
    const hand = 0.22 + hit * 1.2;
    r.p.x += fbm1(t * 0.9, 1) * hand; r.p.y += fbm1(t * 0.8, 2) * hand; r.p.z += fbm1(t * 0.7, 3) * hand;
    camera.position.copy(r.p);
    camTgt.copy(r.g);
    camera.up.set(0, 1, 0);
    camera.lookAt(camTgt);
    let roll = fbm1(t * 0.5, 4) * 0.012 + hit * 0.02 * Math.sin(t * 50);
    if (r.whip != null) { const w = clamp((t - r.whip) / 0.18); camera.rotateY((1 - Ease.outCubic(w)) * 0.6); roll += (1 - w) * 0.08; }
    camera.rotateZ(roll);
    // pequeño "zoom" con cada golpe del beat
    camera.fov = r.f * (1 - 0.014 * beatPulse(t, 10) * (t < C.crown_land2 ? 1 : 0));
    camera.updateProjectionMatrix();
    return r;
  }

  // ---------------------------------------------------------------- luces por tiempo
  function flickOff(t, t0, dur = 0.3) {
    if (t < t0) return 1;
    if (t > t0 + dur) return 0;
    const k = Math.floor((t - t0) * 30);
    return mulberry32(k * 13 + 5)() < 0.65 - 0.65 * ((t - t0) / dur) ? 1 : 0.06;
  }
  function siren(s, col, ph, t) {
    const w = (t - C.grab) * TAU * 0.9 + ph;
    s.angle = 0.2; s.light.angle = 0.2;
    s.setAim(30 + Math.cos(w) * 26, -12 + Math.sin(w) * 22, ph ? -10 : 80, ph ? -70 : -50);
    setSpotColor(s, col);
    s.set(flickOn(t, C.grab - 0.1 + (ph ? 0.1 : 0)) * 1.1 * (1 - smoothstep(31.6, 32.1, t)), t);
  }
  function lightsUpdate(t) {
    const kx = A.K.pa.x, kz = A.K.pa.z;
    // foco de Criss
    let lk = flickOn(t, C.spotK_on);
    lk *= 1 - 0.55 * window01(t, C.luffy_line - 0.05, C.turn - 0.1, 0.1, 0.1);
    lk *= 1 - 0.8 * smoothstep(T_CR_LAND + 0.1, T_CR_LAND + 0.8, t);
    const gold = window01(t, C.brillo - 0.03, C.luffy_line - 0.05, 0.05, 0.3);
    spotK.setAim(kx, kz);
    setSpotColor(spotK, _c.copy(WHITE).lerp(GOLD, gold));
    spotK.set(lk * (1 + 0.5 * gold) + 0.25 * beatPulse(t) * lk * (t < C.grab ? 1 : 0), t);
    // P1: Luffy -> villano azul -> Luffy -> sirena roja
    if (t < 9.0) {
      spotP1.setAim(A.L.pa.x, A.L.pa.z); setSpotColor(spotP1, WHITE);
      spotP1.set(flickOn(t, C.spot_luffy) * lerp(1, 0.3, smoothstep(C.turn_girls, C.turn_girls + 0.4, t)) * (1 - smoothstep(C.walk_start, C.walk_start + 0.6, t)), t);
    } else if (t < C.luffy_line) {
      spotP1.setAim(VA[0], VA[1]); setSpotColor(spotP1, WHITE);
      spotP1.set(0.8 * flickOn(t, C.usa), t);
    } else if (t < C.grab - 0.1) {
      spotP1.setAim(L1[0], L1[1]); setSpotColor(spotP1, _c.setRGB(1, 0.86, 0.8));
      let a = flickOn(t, C.luffy_line);
      if (t > C.nagi_line) a *= lerp(1, 0.25, smoothstep(C.nagi_line, C.nagi_line + 0.25, t));
      if (t > C.turn) a = flickOn(t, C.turn);
      if (t > C.opinion) a = flickOff(t, C.opinion, 0.3);
      if (t > C.snap) a = flickOn(t, C.snap);
      spotP1.set(a, t);
    } else siren(spotP1, RED, 0, t);
    // P2: Nagi -> villano karasu -> Nagi -> sirena azul
    if (t < 9.0) {
      spotP2.setAim(A.N.pa.x, A.N.pa.z); setSpotColor(spotP2, WHITE);
      spotP2.set(flickOn(t, C.spot_nagi) * lerp(1, 0.3, smoothstep(C.turn_girls, C.turn_girls + 0.4, t)) * (1 - smoothstep(C.walk_start, C.walk_start + 0.6, t)), t);
    } else if (t < C.nagi_line) {
      spotP2.setAim(VC[0], VC[1]); setSpotColor(spotP2, WHITE);
      spotP2.set(0.8 * flickOn(t, C.usa + 0.08) * (t > C.luffy_line ? lerp(1, 0.2, smoothstep(C.luffy_line, C.luffy_line + 0.3, t)) : 1), t);
    } else if (t < C.grab - 0.1) {
      spotP2.setAim(N1[0], N1[1]); setSpotColor(spotP2, _c.setRGB(1, 0.95, 0.75));
      let a = flickOn(t, C.nagi_line);
      if (t > C.turn) a = flickOn(t, C.turn + 0.06);
      if (t > C.opinion) a = flickOff(t, C.opinion + 0.05, 0.3);
      if (t > C.tus) a = flickOn(t, C.tus);
      if (t > C.snap - 0.02) a = flickOff(t, C.snap - 0.02, 0.12);
      spotP2.set(a, t);
    } else siren(spotP2, BLUE, Math.PI, t);
    // X: chicas -> corona final
    if (t < 12) {
      spotX.setAim(GM[0], GM[1]); setSpotColor(spotX, _c.setRGB(1, 0.8, 0.9));
      spotX.set(flickOn(t, C.turn_girls) * (1 - smoothstep(7.6, 8.4, t)), t);
    } else {
      spotX.setAim(crR.x, crR.z); setSpotColor(spotX, _c.setRGB(1, 0.86, 0.62));
      spotX.set(flickOn(t, T_CR_LAND + 0.02) * 1.15, t);
    }
    // escenario
    const drop = t >= C.crown_land;
    const bp = beatPulse(t);
    const usaB = hitAt(t, C.usa, 4);
    const sir = t > C.grab - 0.1 && t < T_CR_LAND + 0.3 ? (Math.sin((t - C.grab) * TAU * 1.8) > 0 ? 1 : 0) : -1;
    ST.neons.forEach((n, i) => {
      let k = drop ? 0.55 + 0.9 * bp + 1.2 * usaB : 0.18;
      if (t > T_CR_LAND) k = 0.3;
      n.m.color.copy(n.base).multiplyScalar(k);
      if (sir >= 0) n.m.color.copy((i + sir) % 2 ? RED : BLUE).multiplyScalar(2.2);
    });
    const bk = t < C.crown_land ? 0.25 : t < C.crown_land + 0.3 ? 1.4 : 0.75 + 0.15 * bp;
    ST.bannerMat.color.setScalar(t > T_CR_LAND ? 0.8 + 0.3 * smoothstep(T_CR_LAND, T_CR_LAND + 1.2, t) : bk);
    const tk = t < C.crown_land ? 0 : flickOn(t, C.crown_land) * (0.6 + 0.6 * bp + 1.4 * Math.exp(-(t - C.crown_land) * 3) + 0.8 * usaB);
    tri.userData.mat.color.copy(tri.userData.base).multiplyScalar(t > T_CR_LAND ? 0.5 + 0.4 * hitAt(t, C.final_hit, 3) : tk);
  }

  // ---------------------------------------------------------------- efectos por tiempo
  function fxUpdate(t) {
    const kp = kPos();
    const toCam = _v4.copy(camera.position).sub(kp).setY(0).normalize();
    // aura morada (presentación y momentos de poder)
    const land = t > C.crown_land ? Math.exp(-(t - C.crown_land) * 2) : 0;
    const ap = (smoothstep(0.9, 2.6, t) * 0.55 + 0.7 * land) * (1 - smoothstep(4.4, 4.9, t))
      + 0.75 * window01(t, C.turn - 0.1, C.opinion + 0.3, 0.1, 0.4) + 0.6 * window01(t, C.raise_hand - 0.05, C.grab, 0.12, 0.3);
    auraP.visible = ap > 0.01;
    auraP.material.uniforms.uInt.value = ap * 0.45; auraP.material.uniforms.uTime.value = t;
    auraP.position.copy(kp).addScaledVector(toCam, -3.5).add(V(0, 27, 0));
    auraP.quaternion.copy(camera.quaternion);
    // aura dorada ("BRILLO")
    const ag = window01(t, C.brillo - 0.03, C.luffy_line, 0.06, 0.4) * (1 + 0.6 * hitAt(t, C.brillo, 3));
    auraG.visible = ag > 0.01;
    auraG.material.uniforms.uInt.value = ag * 0.4; auraG.material.uniforms.uTime.value = t * 1.2;
    auraG.position.copy(kp).addScaledVector(toCam, -4).add(V(0, 30, 0));
    auraG.quaternion.copy(camera.quaternion);
    // rayos en la caída de la corona
    const ru = t - C.crown_land;
    rays.visible = ru > 0 && ru < 1.4;
    if (rays.visible) { rays.material.opacity = 0.55 * Math.exp(-ru * 2.6); rays.scale.setScalar(0.5 + Ease.outCubic(clamp(ru / 0.5)) * 0.7); rays.rotation.z = ru * 0.25; }
    // destello de "USA" sobre los villanos
    const uu = t - C.usa;
    usaGlow.visible = uu > 0 && uu < 0.6;
    if (usaGlow.visible) { usaGlow.position.set(VM[0], 26, VM[1]); usaGlow.scale.setScalar(30 + 60 * Ease.outCubic(uu / 0.6)); usaGlow.material.opacity = 0.35 * (1 - uu / 0.6); }
    // anillo del pisotón ("NADA")
    const pu = (t - C.nada) / 0.5;
    ring.visible = pu > 0 && pu < 1;
    if (ring.visible) { ring.position.set(kp.x, 0.3, kp.z); ring.scale.setScalar(3 + 46 * Ease.outCubic(pu)); ring.material.opacity = 1 - pu; }
    // chasquido de la mano -> la luz salta a Luffy
    const su = (t - (C.snap - 0.06)) / 0.35;
    snapGlow.visible = su > 0 && su < 1;
    if (snapGlow.visible) { sock(A.K, 'handR', snapGlow.position); snapGlow.scale.setScalar(6 + 26 * su); snapGlow.material.opacity = 1 - su; }
    // brillo de la corona
    crownGlow.visible = crown.visible && ((t > C.crown_land && t < C.crown_land + 1.2) || t > T_CR_LAND);
    if (crownGlow.visible) { crownGlow.position.copy(crown.position).add(V(0, 3, 0)); crownGlow.material.opacity = t > T_CR_LAND ? 0.55 * smoothstep(T_CR_LAND, T_CR_LAND + 0.6, t) : Math.exp(-(t - C.crown_land) * 2.5); }
    // partículas
    dust.update(t, 0.8);
    embP.update(t, smoothstep(0.9, 2.6, t) * (1 - smoothstep(4.4, 5.2, t)));
    embG.update(t, window01(t, C.brillo - 0.03, C.luffy_line + 0.3, 0.1, 0.5) + 0.6 * window01(t, C.farmeo, C.grab + 0.3, 0.1, 0.3));
    embT.update(t, window01(t, C.turn - 0.1, C.opinion + 0.5, 0.15, 0.4));
    spCrown.center = [crown.position.x, crown.position.y + 3, crown.position.z];
    spCrown.update(t, window01(t, C.crown_land, C.crown_land + 1.6, 0.02, 0.6) + window01(t, T_CR_LAND, 34, 0.3, 0.1) * 0.8);
    spGold.center = [kp.x, 26, kp.z];
    spGold.update(t, window01(t, C.brillo - 0.03, C.luffy_line, 0.05, 0.5));
    spHD.center = [(fAzure.position.x + fKarasu.position.x) / 2, 20, (fAzure.position.z + fKarasu.position.z) / 2];
    spHD.update(t, window01(t, C.calidad - 0.03, C.pero, 0.08, 0.3));
    spPop.center = [kp.x, 26, kp.z];
    spPop.update(t, window01(t, C.frames_out - 0.1, C.frames_out + 0.5, 0.02, 0.3));
    bugs.update(t, fBLR.position, smoothstep(C.bugs, C.bugs + 0.6, t) * (1 - smoothstep(C.snap, C.snap + 0.4, t)));
    const btop = fBlox.position.clone().add(V(0, fBlox.userData.h / 2, 0));
    coins.update(t, C.farmeo, btop, 0.5);
    coins.mesh.visible = t > C.farmeo && t < 29.9;
    hearts.update(t, GM[0], GM[1]);
  }

  // ---------------------------------------------------------------- etalonaje / post por tiempo
  const FLASH = [
    [C.spotK_on, 0.1, [1, 1, 1], 9], [C.crown_land, 0.45, [1, 0.95, 1], 8], [C.spot_luffy, 0.08, [1, 1, 1], 9], [C.spot_nagi, 0.08, [1, 1, 1], 9],
    [C.catch, 0.22, [1, 0.6, 0.8], 6], [C.usa, 0.35, [1, 1, 1], 8], [C.frames_out, 0.2, [1, 0.95, 0.8], 8], [C.stamp1, 0.2, [1, 0.25, 0.3], 9], [C.stamp2, 0.16, [1, 0.25, 0.3], 9],
    [C.nada, 0.4, [1, 1, 1], 7], [C.brillo, 0.22, [1, 0.8, 0.4], 7], [C.pasada, 0.26, [1, 0.9, 0.7], 8], [C.luffy_line, 0.15, [1, 0.4, 0.35], 8], [C.nagi_line, 0.15, [1, 0.95, 0.4], 8],
    [C.turn, 0.25, [1, 1, 1], 8], [C.opinion, 0.2, [0.8, 0.8, 1], 8], [C.bodrio, 0.3, [0.3, 1, 0.5], 6], [C.snap, 0.3, [1, 1, 1], 7], [C.farmeo, 0.45, [1, 0.8, 0.3], 5],
    [C.farmeo_echo, 0.3, [1, 0.8, 0.3], 6], [C.grab, 0.22, [1, 0.2, 0.15], 8], [T_CR_LAND, 0.25, [1, 0.9, 0.6], 7], [C.final_hit, 0.15, [1, 0.9, 0.7], 6],
  ];
  const RADIAL = [[C.crown_land, 0.6], [C.usa, 0.5], [C.stamp1, 0.35], [C.nada, 0.5], [C.brillo, 0.35], [C.pasada, 0.35], [C.turn, 0.4], [C.farmeo, 0.3], [C.grab, 0.3]];
  const SPEED = [[C.crown_land, 0.5, 0.9], [C.usa, 0.45, 0.8], [C.stamp1, 0.35, 0.5], [C.nada, 0.4, 0.6], [C.turn, 0.35, 0.8], [C.brillo, 0.6, 0.4]];
  function gradeUpdate(t, shot) {
    const U = post.grade.uniforms;
    let fl = 0; const fc = [1, 1, 1];
    for (const [t0, a, col, dec] of FLASH) { const d = t - t0; if (d >= 0 && d < 1.5) { const k = a * Math.exp(-d * dec); if (k > fl) { fl = k; fc[0] = col[0]; fc[1] = col[1]; fc[2] = col[2]; } } }
    let rad = 0; for (const [t0, a] of RADIAL) { const d = t - t0; if (d >= 0) rad += a * Math.exp(-d * 7); }
    let sp = 0; for (const [t0, dur, a] of SPEED) { const d = t - t0; if (d >= 0 && d < dur) sp = Math.max(sp, a * (1 - d / dur)); }
    let gl = 0;
    if (t > C.bugs && t < C.bugs + 0.67) gl = 0.18 * (1 - (t - C.bugs) / 0.67);
    if (t > C.bodrio && t < C.snap) gl = Math.max(gl, 0.85 * Math.exp(-(t - C.bodrio) * 1.6));
    if (t > C.opinion && t < C.opinion + 0.2) gl = Math.max(gl, 0.25);
    const sep = 0.32 * window01(t, C.epoca - 0.08, C.luffy_line, 0.15, 0.06);
    const sir = t > C.grab - 0.1 && t < T_CR_LAND ? 1 : 0;
    const sw = Math.sin((t - C.grab) * TAU * 1.8) > 0;
    U.uVignette.value = 0.5 + 0.1 * (t > T_CR_LAND ? 1 : 0);
    U.uSat.value = 1.12 - sep * 0.4;
    U.uContrast.value = 1.1;
    U.uLift.value.set(0.012, 0.0, 0.024);
    U.uGain.value.set(1.03, 1.0, 1.05);
    U.uFlash.value = fl; U.uFlashColor.value.set(fc[0], fc[1], fc[2]);
    U.uChroma.value = 0.0016 + rad * 0.006 + gl * 0.01;
    U.uGrain.value = 0.032;
    U.uSeed.value = (t * 30) % 97;
    U.uTime.value = t;
    U.uSpeed.value = sp; U.uSpeedCenter.value.set(0.5, 0.58); U.uSpeedColor.value.set(1, 1, 1);
    U.uRadial.value = Math.min(0.7, rad); U.uRadialCenter.value.set(0.5, 0.6);
    U.uGlitch.value = gl;
    U.uSepia.value = sep;
    U.uTint.value.set(sw ? 1.25 : 0.7, 0.75, sw ? 0.75 : 1.3); U.uTintAmt.value = 0.22 * sir;
    const fadeIn = 1 - smoothstep(0.0, 0.45, t);
    const fadeOut = smoothstep(C.fade_out, TL.end - 0.05, t);
    U.uFade.value = Math.max(fadeIn, fadeOut); U.uFadeColor.value.set(0, 0, 0);
    post.bloom.strength = 0.6 + 0.15 * window01(t, C.brillo - 0.03, C.luffy_line, 0.05, 0.4) + 0.25 * hitAt(t, C.crown_land, 3) + 0.2 * hitAt(t, C.usa, 4) + 0.2 * hitAt(t, C.farmeo, 4);
    post.bloom.radius = 0.5;
    post.bloom.threshold = 1.35;
    renderer.toneMappingExposure = 1.0;
    post.setDOF(false);
  }

  // ---------------------------------------------------------------- render
  function render(t) {
    poseAll(t);
    crownUpdate(t);
    jacketUpdate(t);
    framesUpdate(t);
    const shot = cameraUpdate(t);
    camFill.position.copy(camera.position).add(V(0, 8, 0));
    lightsUpdate(t);
    fxUpdate(t);
    gradeUpdate(t, shot);
    if (globalThis.__hide) {
      const H = { spotK: () => (spotK.light.intensity = 0), spotP1: () => (spotP1.light.intensity = 0), spotP2: () => (spotP2.light.intensity = 0), spotX: () => (spotX.light.intensity = 0),
        cones: () => { for (const q of [spotK, spotP1, spotP2, spotX]) { q.cone.visible = false; q.lens.visible = false; } }, fill: () => (camFill.intensity = 0),
        auraP: () => (auraP.visible = false), auraG: () => (auraG.visible = false), rays: () => (rays.visible = false), ring: () => (ring.visible = false), usaGlow: () => (usaGlow.visible = false),
        crownGlow: () => (crownGlow.visible = false), snapGlow: () => (snapGlow.visible = false), dust: () => (dust.obj.visible = false),
        emb: () => { embP.obj.visible = embG.obj.visible = embT.obj.visible = false; }, sparks: () => { spGold.obj.visible = spHD.obj.visible = spPop.obj.visible = spCrown.obj.visible = false; },
        villains: () => { A.VA.ch.group.visible = A.VC.ch.group.visible = false; }, bloom: () => (post.bloom.strength = 0) };
      for (const k of globalThis.__hide) H[k] && H[k]();
    }
    post.render();
  }
  return {
    render,
    debug: (t) => { render(t); const o = {}; for (const a of cast) { const w = sock(a, 'chest', V()); const d = w.distanceTo(camera.position); w.project(camera); o[a.key] = [+a.pa.x.toFixed(1), +a.pa.z.toFixed(1), +a.pa.yaw.toFixed(0), 'ndc', +w.x.toFixed(2), +w.y.toFixed(2), 'd', +d.toFixed(0)]; } for (const [k, f] of [['fBlox', fBlox], ['fBLR', fBLR], ['fAz', fAzure], ['fKa', fKarasu], ['crown', crown]]) { if (!f.visible) continue; const w = f.getWorldPosition(V()); const d = w.distanceTo(camera.position); w.project(camera); o[k] = [0, 0, 0, 'ndc', +w.x.toFixed(2), +w.y.toFixed(2), 'd', +d.toFixed(0), w.z]; } for (const k in o) { if (o[k][8] === undefined) { const a = cast.find((c) => c.key === k); const w = sock(a, 'chest', V()); w.project(camera); o[k][8] = w.z; } } const inView = Object.entries(o).filter(([k, v]) => Math.abs(v[4]) < 1.6 && Math.abs(v[5]) < 1.3 && v[8] < 1).sort((a, b) => a[1][7] - b[1][7]).map(([k, v]) => `${k}@${v[7]}(${v[4]},${v[5]})`).join(' '); const hL = sock(A.L, 'handR', V()); const cL = sock(A.L, 'chest', V()); return { t, cam: camera.position.toArray().map((v) => +v.toFixed(1)), tgt: camTgt.toArray().map((v) => +v.toFixed(1)), inView, hL: hL.toArray().map((v) => +v.toFixed(1)), cL: cL.toArray().map((v) => +v.toFixed(1)), fB: fBlox.getWorldPosition(V()).toArray().map((v) => +v.toFixed(1)) }; },
    pick: (t, x, y) => {
      render(t);
      const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(x, y), camera);
      const hits = rc.intersectObjects(scene.children, true).slice(0, 8);
      return hits.map((h) => { const o = h.object, m = Array.isArray(o.material) ? o.material[0] : o.material; let path = []; for (let q = o; q; q = q.parent) path.push(q.name || q.type); return { d: +h.distance.toFixed(1), geo: o.geometry ? o.geometry.type + ':' + JSON.stringify(o.geometry.parameters || {}).slice(0, 60) : null, uni: m && m.uniforms ? Object.keys(m.uniforms).join(',') : null, scl: o.scale.toArray().map((v) => +v.toFixed(1)), pos: o.position.toArray().map((v) => +v.toFixed(1)), path: path.slice(0, 4).join('<'), vis: o.visible, mat: m ? m.type : null, blend: m ? m.blending : null, color: m && m.color ? m.color.toArray().map((v) => +v.toFixed(2)) : null, emis: m && m.emissive ? [m.emissive.toArray().map((v) => +v.toFixed(2)), m.emissiveIntensity] : null, p: h.point.toArray().map((v) => +v.toFixed(1)), n: h.face ? h.face.normal.toArray().map((v) => +v.toFixed(2)) : null }; });
    },
    info: () => ({ crownRest: crR.toArray().map((v) => +v.toFixed(2)), crownFall: +crFall.toFixed(3), crownLand: +T_CR_LAND.toFixed(3), jac0: jac0.toArray().map((v) => +v.toFixed(1)), jac1: jac1.toArray().map((v) => +v.toFixed(1)), gW1, gB1 }),
  };
}
