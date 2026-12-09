// Meme navideño, tomas 1-9: la espera eterna en el salón (parte lenta de la canción) hasta el silencio.
// Tiempos del video (s). Letra: Make my wish come true (0.25-5.8) / All I want for Christmas (6.25-12) / is... (12.22) / YOU (12.92-16.1)
import * as THREE from 'three';
import { mkScene, mkCam, setCam, heroRig, breath, add3, faceAuto, postDefaults, dofOn, worldPos, DEG, track, impulse, clamp, smoothstep } from './shotkit.js';
import { addLights } from './sets.js';
import { Ease, spring, noise1, hash1, lerp } from './util.js';
import { makeNPC, addBackpack, setClock, Papers, ShockRings, pixTexture, stdMat } from './xmas.js';
import { setClassroom, classroomLights, CLASS } from './xmas_sets.js';
import { Sparkles, Dust, makeRayBurst, makeGlowSprite } from './fx.js';

// ------------------------------------------------------------------ utilidades de pose
export function mixPose(a, b, k) {
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[key], vb = b[key];
    if (va === undefined) { out[key] = vb; continue; }
    if (vb === undefined) { out[key] = va; continue; }
    if (typeof va === 'number') out[key] = va + (vb - va) * k;
    else if (Array.isArray(va)) out[key] = va.map((x, i) => (typeof x === 'number' ? x + ((vb[i] ?? x) - x) * k : (k < 0.5 ? x : (vb[i] ?? x))));
    else if (typeof va === 'object') out[key] = mixPose(va, vb, k);
  }
  return out;
}
// Sentado en la silla del pupitre (el grupo del personaje va en el asiento)
export const SIT = { root: { p: [0, 0.3, 0] }, legR: [-88, 0, -4], kneeR: 88, legL: [-88, 0, 4], kneeL: 88 };
const SEAT_DZ = -1.5;

// Ángulos de cabeza (pitch, yaw) para mirar un punto desde la cabeza de un alumno sentado
function lookAngles(x, z, target, hy = 28.3) {
  const dx = target[0] - x, dy = target[1] - hy, dz = target[2] - z;
  return [-Math.atan2(dy, Math.hypot(dx, dz)) / DEG, Math.atan2(dx, dz) / DEG];
}

// Poses de alumnos aburridos
function moodPose(mood, t, ph) {
  const b = Math.sin(t * 1.5 + ph);
  switch (mood) {
    case 'sleep': return { spine: [36 + b * 1.2, 0, 0], head: [26, ph % 2 > 1 ? 14 : -14, 0], armR: [-98, 30, 0], elbowR: 64, armL: [-98, -30, 0], elbowL: 64 };
    case 'fist': return { spine: [10, 0, -3], head: [6 + b * 0.8, 6, -14], armR: [-78, 16, 0], elbowR: 98, armL: [-62, -18, 0], elbowL: 28 };
    case 'doodle': { const w = Math.sin(t * 9 + ph) * 4; return { spine: [16, 0, 0], head: [26, -8, 0], armR: [-66 + w * 0.5, 10 + w, 0], elbowR: 34, armL: [-62, -24, 0], elbowL: 38 }; }
    case 'shock': return { spine: [-16, 0, 0], head: [-8, 0, 0], armR: [-130, 0, -34], elbowR: 40, armL: [-130, 0, 34], elbowL: 40 };
    default: return { spine: [-4, 0, 0], head: [-8 + b * 0.5, 0, 0], armR: [-12, 0, -6], elbowR: 14, armL: [-12, 0, 6], elbowL: 14 }; // stare
  }
}
const MOODS = ['sleep', 'fist', 'doodle', 'stare', 'fist', 'stare', 'sleep', 'doodle'];
const MOOD_FACE = { sleep: { eyes: 'closed', mouth: 'o' }, fist: { eyes: 'bored', mouth: 'closed' }, doodle: { eyes: 'open', mouth: 'closed', look: -1 }, stare: { eyes: 'bored', mouth: 'o' }, shock: { eyes: 'wide', mouth: 'open' } };

// Letra Z flotante (alumnos dormidos)
let _zTex = null;
function zTex() { return (_zTex ||= pixTexture(32, 32, (ctx) => { ctx.clearRect(0, 0, 32, 32); ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2a3a6a'; ctx.lineWidth = 3; ctx.font = 'bold 28px "Liberation Sans", Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeText('Z', 16, 17); ctx.fillText('Z', 16, 17); })); }
function makeZs(n = 3) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex(), transparent: true, depthWrite: false })); s.userData.i = i; g.add(s); }
  g.userData.update = (t) => g.children.forEach(s => { const u = ((t * 0.45 + s.userData.i / n) % 1); s.position.set(Math.sin(u * 6 + s.userData.i) * 2 + u * 5, u * 14, 0); const sc = 2.5 + u * 3.5; s.scale.set(sc, sc, 1); s.material.opacity = Math.sin(u * Math.PI); });
  return g;
}

// Gotas de sudor (en el socket de la cara del héroe)
function makeSweat(hero, n = 3) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.05, metalness: 0.1, emissive: 0x223344, transparent: true, opacity: 0.92 });
  const drops = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), mat); hero.sockets.face.add(m); drops.push(m); }
  return (t, amt = 1) => drops.forEach((m, i) => {
    const u = ((t * 0.8 + i * 0.37) % 1);
    const side = i % 2 ? 1 : -1;
    m.position.set(side * (3.2 - i * 0.2), 3.2 - u * 6, 0.3);
    m.visible = amt > 0.01; const sc = (0.5 + 0.6 * Math.sin(Math.min(1, u * 3) * Math.PI / 2)) * amt * (1 - smoothstep(0.85, 1, u)); m.scale.set(sc, sc * 1.4, sc * 0.6);
  });
}

// ------------------------------------------------------------------ salón con todos los personajes
export function buildClass(A, S, { backpack = false, kids = true, teacher = true, zs = false } = {}) {
  const C = setClassroom(A);
  S.add(C.group);
  const K = { C, kids: [], teacher: null };
  let i = 0;
  if (kids) CLASS.rows.forEach((z, r) => CLASS.cols.forEach((x, c) => {
    if (x === CLASS.hero[0] && z === CLASS.hero[1]) return;
    const ch = makeNPC('kid', i);
    ch.group.position.set(x, 0, z + SEAT_DZ); S.add(ch.group);
    const mood = MOODS[i];
    const kid = { ch, x, z: z + SEAT_DZ, r, c, i, mood, ph: hash1(i * 3.7) * 6.28 };
    if (mood === 'sleep' && zs) { kid.zs = makeZs(3); kid.zs.position.set(x + 3, 33, z + 4); kid.zs.scale.setScalar(0.6); S.add(kid.zs); }
    K.kids.push(kid); i++;
  }));
  if (teacher) { K.teacher = makeNPC('teacher'); S.add(K.teacher.group); K.teacher.group.position.set(...CLASS.teacher); }
  K.R = heroRig(A, S);
  K.R.hero.group.position.set(CLASS.hero[0], 0, CLASS.hero[1] + SEAT_DZ);
  if (backpack) addBackpack(K.R.hero);
  return K;
}
// Anima a los alumnos: mood base -> (k) mirar al reloj / otro objetivo
export function animKids(K, t, { lookK = 0, target = CLASS.clock, shockK = 0, sync = 0, faceOverride = null } = {}) {
  for (const kid of K.kids) {
    const base = mixPose(SIT, moodPose(kid.mood, t, kid.ph), 1);
    let P = base;
    if (lookK > 0) {
      const [pitch, yaw] = lookAngles(kid.x, kid.z, target);
      const look = { ...SIT, spine: [-2 - sync * 6, yaw * 0.25, 0], head: [pitch - sync * 4, yaw * 0.75, 0, 'YXZ'], armR: [-60, 12, 0], elbowR: 30, armL: [-60, -12, 0], elbowL: 30 };
      P = mixPose(base, look, lookK);
    }
    if (shockK > 0) P = mixPose(P, { ...SIT, ...moodPose('shock', t, kid.ph) }, shockK);
    kid.ch.setPose(P);
    let f = MOOD_FACE[kid.mood];
    if (lookK > 0.5) f = { eyes: 'wide', mouth: 'closed' };
    if (shockK > 0.4) f = MOOD_FACE.shock;
    if (faceOverride) f = faceOverride(kid) || f;
    kid.ch.face.set(f);
    if (kid.zs) { kid.zs.userData.update(t + kid.i); kid.zs.visible = lookK < 0.3 && shockK < 0.3; }
  }
}
// Maestro dando la clase (de frente al grupo, gesticulando)
export function teacherTalk(T, t, { point = 0, raise = 0, shock = 0, yaw = 180 } = {}) {
  const g = Math.sin(t * 2.3), g2 = Math.sin(t * 1.3 + 1);
  T.setPose({
    root: { r: [0, yaw + g2 * 8, 0] },
    spine: [2 - shock * 10, g2 * 4, 0], head: [4 * g - shock * 8, g2 * 10, 0],
    armR: [-40 - 50 * point - 110 * raise + g * 6 * (1 - raise) - 60 * shock, 0, -10 - 20 * shock], elbowR: 40 - 30 * point + 30 * raise - 20 * shock,
    armL: [-20 + g2 * 5 - 60 * shock, 0, 12 + 20 * shock], elbowL: 50 + g * 10 - 20 * shock,
    legR: [0, 0, -3], legL: [0, 0, 3],
  });
  const talk = Math.max(0, Math.sin(t * 11)) > 0.5 && shock < 0.5;
  T.face.set({ eyes: shock > 0.5 ? 'wide' : 'open', mouth: shock > 0.5 ? 'o' : talk ? 'open' : 'closed' });
}

function postClass(P) {
  P.bloom = [0.42, 0.5, 1.0];
  P.grade.gain = [1.02, 1.0, 0.97];
  P.grade.vignette = 0.38;
  return P;
}

// ===================================================== S01 0.00-2.40 "Make my wish come true" (el salón aburrido)
export function S01(A) {
  const S = mkScene({ bg: 0xdfe6ee, env: A.env, envIntensity: 0.18 });
  const K = buildClass(A, S, { zs: true });
  classroomLights(addLights, S);
  addLights(S, { rims: [{ color: 0xfff0e0, int: 0.9, pos: [-40, 90, 120], target: [60, 28, -44] }] }); // relleno frontal para la cara
  const dust = new Dust({ n: 120, seed: 4, box: [[10, 4, -80], [96, 70, 70]], color: [1, 0.92, 0.78], intensity: 0.55, size: [0.4, 1.0] });
  S.add(dust.obj);
  const cam = mkCam(48);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      K.C.update(t);
      animKids(K, t);
      teacherTalk(K.teacher, t, { point: smoothstep(0.6, 1.0, lt) * (1 - smoothstep(1.8, 2.2, lt)) });
      const b = breath(t);
      // héroe: cachete en el puño mirando por la ventana, soñando
      // héroe: cachete en el puño, aburridísimo, suspira
      const sigh = Math.sin(lt * 2.2) * 2;
      K.R.hero.setPose(mixPose(SIT, {
        spine: add3([10, 8, 0], b.spine), head: add3([-2 + sigh, 10, 14], b.head),
        armR: [-62, 12, 0], elbowR: 30, armL: [-80, -16, 0], elbowL: 104,
      }, 1));
      faceAuto(K.R.face, t, { eyes: 'smug', blinkSeed: 3, closedMouth: 'closed' });
      dust.update(t);
      const k = Ease.inOutSine(clamp(lt / 2.4));
      const kx = Ease.inOutSine(clamp(lt / 1.9));
      const pos = [lerp(-80, 26, kx), lerp(66, 38, k), lerp(86, -6, k)];
      const tgt = [lerp(16, 62, k), lerp(12, 27, k), lerp(-18, -46, k)];
      setCam(cam, pos, tgt, { fov: lerp(54, 30, k), shakeAmt: 0.12, t });
      const P = postClass(postDefaults());
      P.dof = dofOn(cam, [60, 27, -46], 0.00008, 0.008);
      return P;
    },
  };
}

// ===================================================== S02 2.40-6.20 "...true" (pide su deseo mirando la nieve)
export function S02(A) {
  const S = mkScene({ bg: 0xdfe6ee, env: A.env, envIntensity: 0.18 });
  const K = buildClass(A, S, { kids: true, teacher: false });
  classroomLights(addLights, S, { key: 2.6 });
  addLights(S, { rims: [{ color: 0xffc890, int: 1.2, pos: [-200, 120, -160], target: [60, 28, -46] }] });
  const sp = new Sparkles({ n: 30, seed: 7, center: [0, 0, 0], radius: [10, 9, 6], size: [2.0, 5.5], intensity: 1.8, rate: 0.9, colors: [[1, 0.95, 0.8], [0.8, 0.9, 1], [1, 1, 1]] });
  S.add(sp.obj);
  const glow = makeGlowSprite([1, 0.85, 0.6], 26, 0.5); S.add(glow);
  const cam = mkCam(24);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      K.C.update(t);
      animKids(K, t);
      const b = breath(t, 0.6);
      const pray = track([[0, 0.75], [0.5, 1, 'outCubic'], [2.5, 1]], lt);
      const peek = track([[2.5, 0], [2.75, 1, 'outBack'], [3.3, 1], [3.6, 0, 'inOutSine']], lt); // espía el reloj con un ojo
      const turn = smoothstep(3.25, 3.75, lt);
      K.R.hero.setPose(mixPose(SIT, {
        spine: add3([-2 * pray + 4 * turn, 12 * (1 - turn) * (1 - peek), 0], b.spine),
        head: add3([lerp(-16 * pray, 6, peek) * (1 - turn), lerp(14 * pray, 30, peek) * (1 - turn), lerp(-6 * pray, 8, peek) * (1 - turn), 'YXZ'], b.head),
        armR: [-24 * pray - 12, 40 * pray, 2 * pray], elbowR: 22 + 90 * pray,
        armL: [-24 * pray - 12, -40 * pray, -2 * pray], elbowL: 22 + 90 * pray,
      }, 1));
      const eyes = peek > 0.5 ? 'wink' : pray > 0.5 && turn < 0.5 ? 'closed' : 'open';
      faceAuto(K.R.face, t, { eyes, noBlink: true, closedMouth: peek > 0.5 ? 'grin' : 'smile' });
      const hands = worldPos(K.R.hero.sockets.handR);
      sp.center = [hands.x - 2, hands.y + 8, hands.z - 4]; sp.update(t, 0.7 * pray * (1 - turn));
      glow.position.set(hands.x - 6, hands.y + 14, hands.z - 10); glow.material.opacity = 0.22 * pray * (1 - turn);
      // cámara adentro, entre el héroe y la ventana: la luz de la ventana le pega en la cara
      const k = Ease.inOutSine(clamp(lt / 3.8));
      setCam(cam, [lerp(88, 84, k), lerp(22, 23, k), lerp(2, -6, k)], [61, lerp(27, 29, k), -42], { fov: lerp(40, 34, k), shakeAmt: 0.06, t });
      const P = postClass(postDefaults());
      P.dof = dofOn(cam, [61, 31, -43], 0.0001, 0.01);
      P.bloom = [0.5, 0.55, 1.0];
      P.grade.gain = [1.02, 1.0, 1.0];
      return P;
    },
  };
}

// ===================================================== S03 6.20-9.00 "All I want for" (el reloj, cada segundo eterno)
function secondsTrack(lt, s0, ticks) {
  // ticks: tiempos locales en que avanza un segundo; rebote mecánico
  let s = s0;
  for (const tk of ticks) if (lt >= tk) s += 1 + 0.18 * Math.exp(-(lt - tk) * 18) * Math.sin((lt - tk) * 60);
  return s;
}
export function S03(A) {
  const S = mkScene({ bg: 0xdfe6ee, env: A.env, envIntensity: 0.18 });
  const K = buildClass(A, S);
  classroomLights(addLights, S);
  const cam = mkCam(26);
  const ticks = [0.32, 1.25, 2.18];
  return {
    scene: S, camera: cam,
    update(lt, t) {
      K.C.update(t);
      animKids(K, t);
      teacherTalk(K.teacher, t, { yaw: 160 });
      K.R.hero.setPose(mixPose(SIT, { spine: [-4, 0, 0], head: [-14, 0, 0], armR: [-60, 12, 0], elbowR: 30, armL: [-60, -12, 0], elbowL: 30 }, 1));
      const sec = secondsTrack(lt, 41, ticks);
      setClock(K.C.clock, 2, 59, sec);
      const k = Ease.inOutSine(clamp(lt / 2.8));
      const tilt = Ease.inOutCubic(smoothstep(1.05, 2.0, lt));
      // desde los pupitres: primero se lee la tarea del pizarrón, luego sube al reloj
      const kick = ticks.reduce((a, tk) => a + Math.max(0, impulse(lt, tk, 10, 25)) * 0.35, 0);
      setCam(cam, [lerp(-24, -18, k), lerp(40, 38, k), lerp(17, 26, k)], [lerp(0, 0, tilt), lerp(33, 62, tilt), 95], { fov: lerp(lerp(40, 37, smoothstep(0, 1.05, lt)), 19, smoothstep(1.6, 2.8, lt)) - kick, shakeAmt: 0.05, t });
      const P = postClass(postDefaults());
      P.dof = dofOn(cam, [0, lerp(32, 63, tilt), 94.6], 0.00008, 0.01);
      P.grade.vignette = 0.5;
      return P;
    },
  };
}

// ===================================================== S04 9.00-10.70 "Christmas" (todos voltean al reloj al mismo tiempo)
export function S04(A) {
  const S = mkScene({ bg: 0xdfe6ee, env: A.env, envIntensity: 0.18 });
  const K = buildClass(A, S, { teacher: false });
  classroomLights(addLights, S);
  const cam = mkCam(44);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      K.C.update(t);
      setClock(K.C.clock, 2, 59, 47 + Math.floor(lt));
      // "Christ-" (9.05): giro sincronizado; "-mas" (9.82): se inclinan hacia adelante
      const look = track([[0, 0], [0.05, 0], [0.22, 1, 'outBack']], lt);
      const lean = track([[0.8, 0], [0.95, 1, 'outBack']], lt);
      animKids(K, t, { lookK: look, sync: lean });
      const [pitch, yaw] = lookAngles(CLASS.hero[0], CLASS.hero[1] + SEAT_DZ, CLASS.clock);
      K.R.hero.setPose(mixPose(SIT, {
        spine: [-2 - lean * 6, yaw * 0.25 * look, 0], head: [(-8 + (pitch + 8) * look) - lean * 4, yaw * 0.75 * look, 0, 'YXZ'],
        armR: [-60, 12, 0], elbowR: 30, armL: [-60, -12, 0], elbowL: 30,
      }, 1));
      faceAuto(K.R.face, t, { eyes: look > 0.5 ? 'wide' : 'open', blinkSeed: 4 });
      const k = Ease.inOutSine(clamp(lt / 1.7));
      setCam(cam, [lerp(-84, -80, k), lerp(70, 67, k), lerp(90, 86, k)], [14, 6, -18], { fov: lerp(64, 60, k), shakeAmt: 0.1 + 0.4 * Math.max(0, impulse(lt, 0.05, 9, 30)), t, roll: -2 * look });
      const P = postClass(postDefaults());
      P.dof = dofOn(cam, [4, 28, -6], 0.00005, 0.006);
      return P;
    },
  };
}

// ===================================================== S05 10.70-12.22 (el héroe con la mochila ya puesta, sudando)
export function S05(A) {
  const S = mkScene({ bg: 0xdfe6ee, env: A.env, envIntensity: 0.18 });
  const K = buildClass(A, S, { backpack: true, teacher: false });
  classroomLights(addLights, S);
  const sweat = makeSweat(K.R.hero, 3);
  const cam = mkCam(30);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      K.C.update(t);
      animKids(K, t, { lookK: 1, sync: 1 });
      const jit = Math.sin(t * 38) * 0.6; // tiembla de la emoción
      const leg = Math.sin(t * 2 * Math.PI * 5) * 6; // pierna inquieta
      const [pitch, yaw] = lookAngles(CLASS.hero[0], CLASS.hero[1] + SEAT_DZ, CLASS.clock);
      K.R.hero.setPose({
        root: { p: [0, 0.3 + Math.abs(Math.sin(t * 2 * Math.PI * 5)) * 0.3, 0] },
        spine: [8 + jit, yaw * 0.2, 0], head: [pitch + 6 + jit, yaw * 0.6, 0, 'YXZ'],
        armR: [-74, 6, 0], elbowR: 22, armL: [-74, -6, 0], elbowL: 22, // agarrado del pupitre
        legR: [-88 + leg, 0, -4], kneeR: 88 - leg, legL: [-88, 0, 4], kneeL: 88,
      });
      faceAuto(K.R.face, t, { eyes: 'wide', closedMouth: 'grin', noBlink: true });
      sweat(t, 1);
      const k = Ease.inOutSine(clamp(lt / 1.52));
      setCam(cam, [lerp(84, 82, k), lerp(34, 33, k), lerp(-2, -10, k)], [58, 25, -46], { fov: lerp(34, 28, k), shakeAmt: 0.25, shakeFreq: 2.5, t });
      const P = postClass(postDefaults());
      P.dof = dofOn(cam, [60, 28, -46], 0.0003, 0.016);
      P.grade.vignette = 0.5;
      return P;
    },
  };
}

// ===================================================== S06 12.22-12.92 "is..." (primerísimo plano del reloj: 59... 60)
export function S06(A) {
  const S = mkScene({ bg: 0xdfe6ee, env: A.env, envIntensity: 0.18 });
  const K = buildClass(A, S, { teacher: false });
  classroomLights(addLights, S);
  const cam = mkCam(30);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      K.C.update(t);
      animKids(K, t, { lookK: 1, sync: 1 });
      const sec = secondsTrack(lt, 58, [0.28, 0.66]);
      setClock(K.C.clock, 2, 59, sec);
      // efecto vértigo: la cámara se acerca mientras el lente se abre
      const k = Ease.inQuad(clamp(lt / 0.7));
      const d = lerp(34, 13, k);
      const fov = 2 * Math.atan(9.5 / d) / DEG;
      const [cx, cy, cz] = CLASS.clock;
      setCam(cam, [cx + 0.6, cy - 0.4, cz - d], [cx, cy, cz], { fov, shakeAmt: 0.08 + 0.3 * k, shakeFreq: 2, t, roll: 3 * k });
      const P = postClass(postDefaults());
      P.dof = dofOn(cam, CLASS.clock, 0.0001, 0.01);
      P.grade.vignette = 0.6 + 0.2 * k;
      P.grade.radial = 0.015 * k;
      return P;
    },
  };
}

// ===================================================== S07 12.92-14.10 "YOU" (¡RIIIING! el timbre)
export function S07(A) {
  const S = mkScene({ bg: 0xdfe6ee, env: A.env, envIntensity: 0.18 });
  const K = buildClass(A, S, { teacher: true });
  const L = classroomLights(addLights, S);
  const rings = new ShockRings({ n: 5, color: [1, 0.85, 0.55], intensity: 0.9, radius: 24, period: 0.13, life: 0.5, t0: 0 });
  rings.g.position.copy(new THREE.Vector3(...CLASS.bell)).add(new THREE.Vector3(0, 0, -3)); S.add(rings.g);
  const rays = makeRayBurst({ rays: 30, inner: 6, outer: 90, color: [1, 0.85, 0.5], intensity: 0.9, seed: 3 });
  rays.position.copy(rings.g.position).add(new THREE.Vector3(0, 0, -1)); rays.rotation.y = Math.PI; S.add(rays);
  const cam = mkCam(32);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      K.C.update(t);
      setClock(K.C.clock, 3, 0, lt);
      const shock = track([[0, 0], [0.12, 1, 'outBack']], lt);
      animKids(K, t, { lookK: 1 - shock, shockK: shock });
      teacherTalk(K.teacher, t, { shock });
      K.R.hero.setPose(mixPose(SIT, { spine: [-6, 0, 0], head: [-12, 0, 0], armR: [-74, 6, 0], elbowR: 22, armL: [-74, -6, 0], elbowL: 22 }, 1));
      faceAuto(K.R.face, t, { eyes: 'wide' });
      const ring = Math.max(0, 1 - smoothstep(0.9, 1.18, lt));
      K.C.bell.userData.ring(t, ring);
      rings.update(lt, ring);
      rays.rotation.z = lt * 0.8; rays.material.opacity = 0.55 * ring; rays.scale.setScalar(0.8 + 0.2 * Math.sin(lt * 40));
      // primero el timbre en grande, luego la cámara se aleja y revela al salón brincando
      const back = Ease.inOutCubic(smoothstep(0.42, 1.18, lt));
      const [bx, by, bz] = CLASS.bell;
      const pos = [lerp(bx + 17, bx + 40, back), lerp(by - 9, by - 14, back), lerp(bz - 27, bz - 118, back)];
      const tgt = [lerp(bx + 1, bx + 30, back), lerp(by - 1, by - 26, back), lerp(bz, bz - 40, back)];
      const sh = 0.6 * ring + 1.4 * Math.max(0, impulse(lt, 0, 7, 34));
      setCam(cam, pos, tgt, { fov: lerp(40, 52, back), shakeAmt: sh, shakeFreq: 3.5, t });
      const P = postClass(postDefaults());
      P.grade.flash = 0.7 * Math.exp(-lt * 12);
      P.grade.flashColor = [1, 0.95, 0.85];
      P.grade.chroma = 0.0012 + 0.006 * ring * (0.5 + 0.5 * Math.sin(lt * 50));
      P.grade.radial = 0.03 * ring;
      P.grade.radialCenter = [0.5, 0.55];
      P.bloom = [0.6, 0.55, 1.0];
      return P;
    },
  };
}

// ===================================================== S08 14.10-16.20 "YOOOU" (tiempo bala: se levanta brillando)
export function S08(A) {
  const S = mkScene({ bg: 0xdfe6ee, env: A.env, envIntensity: 0.18 });
  const K = buildClass(A, S, { backpack: true });
  const L = classroomLights(addLights, S, { key: 2.0 });
  const glowL = new THREE.PointLight(0xffd08a, 0, 120, 1.4); S.add(glowL);
  const T0 = 14.10;
  const papers = new Papers({ n: 46, seed: 5, origin: [CLASS.hero[0], 24, CLASS.hero[1] + 6], t0: T0, speed: [12, 34], up: 26, gravity: -5, drag: 1.2, spin: 4, area: [40, 6, 60] });
  S.add(papers.mesh);
  const rays = makeRayBurst({ rays: 40, inner: 4, outer: 120, color: [1, 0.82, 0.5], intensity: 0.8, seed: 8 });
  S.add(rays);
  const aura = makeGlowSprite([1, 0.8, 0.45], 60, 0.9); S.add(aura);
  const sp = new Sparkles({ n: 40, seed: 12, center: [0, 0, 0], radius: [16, 22, 16], size: [2, 6], intensity: 2.2, rate: 1.4, drift: [0, 6, 0] });
  S.add(sp.obj);
  const deskH = K.C.desks.find(d => Math.abs(d.position.x - CLASS.hero[0]) < 1 && Math.abs(d.position.z - CLASS.hero[1]) < 1);
  const cam = mkCam(34);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      K.C.update(t);
      setClock(K.C.clock, 3, 0, 1 + lt * 0.3);
      animKids(K, t, { shockK: 1 });
      teacherTalk(K.teacher, t, { shock: 1 });
      // se levanta en cámara lenta y queda flotando de pie con los puños apretados
      const up = Ease.inOutCubic(clamp(lt / 1.1));
      const pw = smoothstep(0.5, 1.4, lt);
      const fl = Math.sin(t * 2.2) * 0.6;
      const stand = { root: { p: [0, 1.5 + 4 * pw + fl, 6] }, spine: [-8 * pw, 0, 0], head: [-14 * pw, 0, 0], armR: [-18, 0, -26 - 8 * pw], elbowR: 30 + 40 * pw, armL: [-18, 0, 26 + 8 * pw], elbowL: 30 + 40 * pw, legR: [0, 0, -6], kneeR: 4, legL: [0, 0, 6], kneeL: 4 };
      K.R.hero.setPose(mixPose(mixPose(SIT, { spine: [10, 0, 0], head: [-8, 0, 0], armR: [-74, 6, 0], elbowR: 22, armL: [-74, -6, 0], elbowL: 22 }, 1), stand, up));
      faceAuto(K.R.face, t, { eyes: pw > 0.3 ? 'smug' : 'wide', eyeGlow: 2.2 * pw, crossGlow: 1.6 * pw, noBlink: true });
      if (deskH && deskH.userData.chair) { const c = deskH.userData.chair; const f = Ease.outCubic(clamp((lt - 0.15) / 1.4)); c.rotation.x = -1.35 * f; c.position.z = -5 - 8 * f; }
      papers.update(T0 + lt * 0.55);
      const chest = worldPos(K.R.hero.sockets.chest);
      glowL.position.copy(chest).add(new THREE.Vector3(0, 4, 10)); glowL.intensity = 70 * pw;
      rays.position.copy(chest).add(new THREE.Vector3(0, 2, -16)); rays.rotation.z = lt * 0.25; rays.material.opacity = 0.32 * pw;
      aura.position.copy(chest).add(new THREE.Vector3(0, 0, -6)); aura.material.opacity = 0.22 * pw; aura.scale.setScalar(44 + 5 * Math.sin(t * 3));
      sp.center = [chest.x, chest.y, chest.z]; sp.update(t, pw);
      // órbita lenta alrededor del héroe
      const k = Ease.inOutSine(clamp(lt / 2.1));
      const ang = lerp(18, 66, k) * DEG, r = lerp(36, 31, k);
      const ct = [CLASS.hero[0], 24 + 7 * up, CLASS.hero[1] + 2];
      setCam(cam, [ct[0] + Math.sin(ang) * r, lerp(16, 22, k), ct[2] + Math.cos(ang) * r], ct, { fov: 50, shakeAmt: 0.1, t });
      rays.lookAt(cam.position);
      const P = postClass(postDefaults());
      P.dof = dofOn(cam, ct, 0.0002, 0.012);
      P.bloom = [0.55 + 0.35 * pw, 0.6, 1.0];
      P.grade.sat = 1.12; P.grade.gain = [1.06, 1.0, 0.92];
      P.grade.flash = 0.25 * Math.exp(-Math.max(0, lt - 0.5) * 5) * smoothstep(0.4, 0.5, lt);
      return P;
    },
  };
}

// ===================================================== S09 16.20-17.21 (silencio: posición de arranque frente a la puerta)
export function S09(A) {
  const S = mkScene({ bg: 0xdfe6ee, env: A.env, envIntensity: 0.18 });
  const K = buildClass(A, S);
  classroomLights(addLights, S);
  K.R.hero.group.position.set(-62, 0, 58);
  addBackpack(K.R.hero);
  K.teacher.group.position.set(-6, 0, 78);
  const cam = mkCam(36);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      K.C.update(t, { snowScale: 0.2 });
      setClock(K.C.clock, 3, 0, 4);
      // todos voltean a verlo, el maestro levanta el dedo: "antes de que se vayan..."
      animKids(K, t, { lookK: 1, target: [-62, 20, 58], sync: 0 });
      teacherTalk(K.teacher, t, { raise: smoothstep(0.1, 0.4, lt), yaw: 230 });
      const set = smoothstep(0.0, 0.6, lt);
      const tw = Math.sin(t * 30) * 0.6 * set;
      K.R.hero.setPose({
        root: { p: [0, -4.6 * set, 0], r: [0, -90, 0] },
        hips: [30 * set, 0, 0], spine: [16 * set + tw * 0.3, 0, 0], head: [-46 * set, 0, 0],
        legR: [-80 * set, 0, -4], kneeR: 98 * set, legL: [-10 * set, 0, 4], kneeL: 56 * set,
        armR: [44 * set, 0, -10], elbowR: 24, armL: [-86 * set, 0, 12], elbowL: 36 * set,
      });
      faceAuto(K.R.face, t, { eyes: 'smug', mouthOverride: 'closed', eyeGlow: 0.6 * set, noBlink: true });
      const k = Ease.inOutSine(clamp(lt / 1.0));
      setCam(cam, [lerp(-91, -90, k), lerp(10, 12, k), lerp(24, 30, k)], [-62, lerp(17, 18, k), 58], { fov: lerp(54, 44, k), shakeAmt: 0.05, t });
      const P = postClass(postDefaults());
      P.dof = dofOn(cam, [-62, 18, 58], 0.0001, 0.008);
      P.grade.vignette = 0.6;
      P.grade.sat = 0.9;
      return P;
    },
  };
}
