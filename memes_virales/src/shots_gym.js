// Película 'gym': "Nadie: / Yo después de mi primer día en el gym" con Metamorphosis (INTERWORLD).
// Intro tranquila (0–10.94): flaquito sufriendo con 1 kg y viéndose al espejo. DROP 10.94: se transforma y presume
// (un corte cada medio compás = 1.37 s). 21.91: la realidad (día 2, no se puede ni levantar). 32.20: "ya no fui".
import * as THREE from 'three';
import { mkScene, mkCam, setCam, heroRig, breath, add3, faceAuto, postDefaults, dofOn, DEG, track, smoothstep, clamp, impulse, worldPos, aimInChar } from './shotkit.js';
import { addLights, makeBackdrop, makeCloudSea, setTowerTop } from './sets.js';
import { makeSky } from './world.js';
import { Sparkles, Embers, CubeBurst, Tears, makeRayBurst, makeGlowSprite } from './fx.js';
import { makeNPC, ShockRings, SnowPuff, setClock } from './xmas.js';
import { Ease, spring } from './util.js';
import { setGym, gymLights, makeDumbbell, makeBarbell, GYM, setBedroom, bedroomLights } from './gym_sets.js';

// Tiempos (s) medidos en el audio: corchea = 0.3429 s, compás = 2.743 s.
export const T = { a1: 2.72, a2: 5.45, a3: 8.20, drop: 10.94, h1: 12.31, h2: 13.68, h3: 15.06, h4: 16.43, h5: 17.80, h6: 19.17, h7: 20.54,
  brk: 21.91, b1: 25.35, b2: 28.09, b3: 30.83, drop2: 32.20, end: 34.2 };
const E8 = 0.3429;
const SKINNY = -0.42, BUFF = 1.25;
const PINK = [255, 70, 170];
// golpe del beat durante el drop (0..1, decae tras cada corchea)
function beat(t, t0 = T.drop, dec = 9) { if (t < t0) return 0; const k = Math.floor((t - t0) / E8); return Math.exp(-(t - t0 - k * E8) * dec); }
const tremble = (t, a = 1) => (Math.sin(t * 47) * 2.2 + Math.sin(t * 29.3) * 1.4) * a;

// ------------------------------------------------------------------ ayudas
function gymScene(A, { mirror = true, extras = true, key = 2.2, pink = 2.6 } = {}) {
  const S = mkScene({ bg: 0x07060a, fog: [0x0b0810, 160, 520], env: A.env, envIntensity: 0.35 });
  const G = setGym(A, { mirror, extras }); S.add(G.root);
  const L = gymLights(addLights, S, { key, pink });
  return { S, G, L };
}
function bro(S, i, pos, yaw = 0, buff = 1.15) {
  const c = makeNPC('kid', i); S.add(c.group);
  c.group.position.set(...pos); c.group.rotation.y = yaw * DEG; c.setBuff(buff);
  return c;
}
// barra entre las dos manos de un personaje (a lo largo de X del mundo, girada con el personaje)
function barInHands(bar, ch) {
  ch.group.updateMatrixWorld(true);
  const a = worldPos(ch.sockets.handR), b = worldPos(ch.sockets.handL);
  bar.position.copy(a).add(b).multiplyScalar(0.5);
  bar.rotation.set(0, Math.atan2(-(b.z - a.z), b.x - a.x), 0);
}
function gymPost(P, { vignette = 0.42 } = {}) {
  P.grade.vignette = vignette; P.grade.sat = 1.1; P.grade.contrast = 1.08; P.grade.gain = [1.04, 0.98, 1.04]; P.grade.lift = [0.01, 0, 0.015];
  P.grade.grain = 0.025;
  return P;
}
const CURL_POSE = (t, lift, strain) => ({
  root: { r: [0, 12, 0] },
  spine: [-5 * strain + tremble(t, 0.25 * strain), 0, 2 * strain],
  head: [10 - 14 * strain, -8, 0],
  armR: [-8 - 10 * lift + tremble(t, 0.6 * strain), 0, -6], elbowR: 12 + 100 * lift + tremble(t, 2 * strain),
  armL: [6, 0, 10 + 4 * strain], elbowL: 15,
  legR: [0, 0, -5], legL: [0, 0, 5],
});

// ================================================== G01 0–2.72 día 1: el gym, flaquito con la pesita rosa de 1 kg
export function G01(A) {
  const { S, G } = gymScene(A);
  const R = heroRig(A, S, { buff: SKINNY });
  const db = makeDumbbell({ size: 0.7, color: 0xff4aa8, kg: '1 KG', glow: 0.15 }); R.hero.sockets.handR.add(db);
  const b1 = bro(S, 0, [36, 0, -26], -20, 1.25), b2 = bro(S, 2, [-34, 0, -32], 15, 1.1);
  const bar = makeBarbell({ len: 56, plates: [10, 10, 9] }); S.add(bar);
  const dL = makeDumbbell({ size: 1.3 }), dR = makeDumbbell({ size: 1.3 }); b2.sockets.handL.add(dL); b2.sockets.handR.add(dR);
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const tries = smoothstep(0.3, 0.9, lt) * (1 - smoothstep(1.2, 1.5, lt)) * 0.35 + smoothstep(1.7, 2.2, lt) * 0.28;
      R.hero.setPose(CURL_POSE(t, tries, 0.4 + tries * 2));
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: tries > 0.1 ? 'closed' : 'sad', closedMouth: tries > 0.1 ? 'grin' : 'closed', blinkSeed: 2 });
      const c1 = 0.5 + 0.5 * Math.sin(t * 4.2);
      b1.setPose({ root: { r: [0, 0, 0] }, spine: [-4, 0, 0], head: [-6, 0, 0], armR: [-10 - 25 * c1, 0, -12], elbowR: 30 + 110 * c1, armL: [-10 - 25 * c1, 0, 12], elbowL: 30 + 110 * c1, legR: [0, 0, -6], legL: [0, 0, 6] });
      barInHands(bar, b1);
      b1.face.set({ eyes: 'bored', mouth: 'closed' });
      const c2 = 0.5 + 0.5 * Math.sin(t * 3.4 + 1);
      b2.setPose({ armR: [0, -90, -(75 + 50 * c2), 'ZYX'], elbowR: 95 - 80 * c2, armL: [0, 90, 75 + 50 * c2, 'ZYX'], elbowL: 95 - 80 * c2, legR: [0, 0, -6], legL: [0, 0, 6] });
      b2.face.set({ eyes: 'open', mouth: 'closed' });
      const k = Ease.inOutSine(clamp(lt / 2.72));
      setCam(cam, [30 - 18 * k, 46 - 16 * k, 112 - 46 * k], [0, 20 - 2 * k, -8 + 6 * k], { fov: 42, shakeAmt: 0.08, t });
      const P = gymPost(postDefaults());
      P.dof = dofOn(cam, [0, 20, 0], 0.00006, 0.006);
      P.bloom = [0.55, 0.5, 1.0];
      P.grade.fade = 1 - smoothstep(0, 0.35, lt);
      return P;
    },
  };
}

// ================================================== G02 2.72–5.45 primer plano: no puede ni con 1 kg; el compa sí
export function G02(A) {
  const { S } = gymScene(A, { mirror: false });
  const R = heroRig(A, S, { buff: SKINNY });
  const db = makeDumbbell({ size: 0.7, color: 0xff4aa8, kg: '1 KG', glow: 0.15 }); R.hero.sockets.handR.add(db);
  const sweat = new Tears({ n: 26, seed: 4, eyes: [[-3.6, 7.2, 4.3], [3.6, 7.4, 4.3]], speed: 9, spread: 0.5, gravity: -70, life: 0.7, size: 0.75 });
  R.hero.bones.head.add(sweat.mesh);
  const b1 = bro(S, 0, [-24, 0, -40], 25, 1.3);
  const bar = makeBarbell({ len: 60, plates: [11, 11, 10, 9] }); S.add(bar);
  const cam = mkCam(34);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const lift = track([[0, 0.1], [0.5, 0.45, 'outCubic'], [1.3, 0.62, 'inOutSine'], [1.75, 0.55], [1.95, 0.05, 'inQuad'], [2.73, 0.1]], lt);
      const strain = lt < 1.95 ? 1 : 0.6;
      R.hero.setPose(CURL_POSE(t, lift, strain));
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: lt < 1.95 ? 'closed' : 'wide', closedMouth: lt < 1.95 ? 'grin' : 'closed', noBlink: true });
      sweat.update(t, 1);
      const c1 = 0.5 + 0.5 * Math.sin(t * 4.6);
      const look = smoothstep(1.9, 2.2, lt);
      b1.setPose({ spine: [-4, 0, 0], head: [-6, -30 * look, 0], armR: [-10 - 25 * c1, 0, -12], elbowR: 30 + 110 * c1, armL: [-10 - 25 * c1, 0, 12], elbowL: 30 + 110 * c1, legR: [0, 0, -6], legL: [0, 0, 6] });
      barInHands(bar, b1);
      b1.face.set({ eyes: look > 0.5 ? 'bored' : 'open', mouth: look > 0.5 ? 'smile' : 'closed', look: look > 0.5 ? -1 : 0 });
      const k = Ease.inOutSine(clamp(lt / 2.73));
      const imp = impulse(t, T.a1 + 1.95, 10, 30);
      setCam(cam, [20 - 6 * k, 27 - 1 * k, 40 - 8 * k], [-2, 21.5, 0], { fov: 34, shakeAmt: 0.06 + 0.3 * Math.max(0, imp), t });
      const P = gymPost(postDefaults());
      P.dof = dofOn(cam, [0, 22, 3], 0.0003, 0.014);
      return P;
    },
  };
}

// ================================================== G03 5.45–8.20 frente al espejo: saca su "bíceps"
export function G03(A) {
  const { S } = gymScene(A, { extras: true });
  const R = heroRig(A, S, { buff: SKINNY });
  const HZ = -14;
  const cam = mkCam(38);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t);
      const f1 = track([[0.15, 0], [0.4, 1, 'outBack'], [1.25, 1], [1.4, 0.2, 'inOutSine']], lt);   // un brazo
      const f2 = track([[1.35, 0], [1.6, 1, 'outBack']], lt);                                         // los dos
      const lean = smoothstep(2.25, 2.75, lt);
      const fR = Math.max(f1, f2), fL = f2;
      R.hero.setPose({
        root: { p: [0, 0, HZ - 2 * lean], r: [0, 180, 0] },
        spine: add3([8 * lean, 0, 0], b.spine), head: add3([-4 + 6 * lean, 10 * f1 * (1 - f2), 6 * f1 * (1 - f2)], b.head),
        armR: [0, -90 * fR, -90 * fR, 'ZYX'], elbowR: 20 + 105 * fR,
        armL: [0, 90 * fL, 90 * fL, 'ZYX'], elbowL: 20 + 105 * fL,
        legR: [0, 0, -5], legL: [0, 0, 5],
      });
      R.hero.setBuff(SKINNY + 0.08 * spring(t, T.a2 + 1.6, 16, 6));
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: f2 > 0.5 ? 'smug' : 'open', closedMouth: 'smile', blinkSeed: 5 });
      const k = Ease.inOutSine(clamp(lt / 2.75));
      setCam(cam, [22 - 4 * k, 30 - 1 * k, HZ + 36 - 8 * k], [-2, 24, GYM.mirrorZ], { fov: 31 - 4 * k, shakeAmt: 0.05, t });
      const P = gymPost(postDefaults());
      P.dof = dofOn(cam, [0, 26, 2 * GYM.mirrorZ - HZ], 0.00008, 0.008);   // enfoca el reflejo
      return P;
    },
  };
}

// ================================================== G04 8.20–10.94 se mira fijo... y algo despierta (ojos que brillan)
export function G04(A) {
  const { S, G, L } = gymScene(A, { mirror: false });
  const R = heroRig(A, S, { buff: SKINNY });
  const HZ = -14;
  const cam = mkCam(30);
  const glow = makeGlowSprite([1, 0.3, 0.7], 30, 0.0); S.add(glow);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t, 0.6);
      const pre = smoothstep(T.drop - 0.5, T.drop - 0.05, t);
      const eg = smoothstep(T.drop - 1.6, T.drop - 0.1, t);
      R.hero.setPose({
        root: { p: [0, -0.8 * pre, HZ], r: [0, 180, 0] },
        spine: add3([5 + 10 * pre, 0, 0], b.spine), head: add3([-2 + 10 * pre, 0, 0], b.head),
        armR: [-10 + 6 * pre, 0, -8 - 6 * pre], elbowR: 25 + 50 * pre,
        armL: [-10 + 6 * pre, 0, 8 + 6 * pre], elbowL: 25 + 50 * pre,
        legR: [0, 0, -6], legL: [0, 0, 6], kneeR: 10 * pre, kneeL: 10 * pre,
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: t > T.a3 + 1.0 ? 'smug' : 'open', noBlink: t > T.a3 + 1.0, blinkSeed: 9, eyeGlow: eg * 1.2, eyeColor: PINK, crossGlow: 0.6 * eg, crossColor: PINK });
      // luces que parpadean y se apagan; el contraluz rosa sube
      const fl = t > T.a3 + 0.9 ? (Math.sin(t * 37) > 0.55 ? 0.35 : 1) * (1 - 0.7 * eg) : 1;
      L.key.intensity = 2.2 * fl; L.hemi.intensity = 0.75 * (0.45 + 0.55 * fl);
      L.rims[0].intensity = 2.6 + 5 * eg;
      G.neon2.userData.setOn(fl > 0.5 ? 1 : 0.15);
      R.hero.group.updateMatrixWorld(true);
      const face = worldPos(R.hero.sockets.face);
      glow.position.copy(face).add(new THREE.Vector3(0, 0, -6)); glow.material.opacity = 0.35 * eg;
      const k = Ease.inOutSine(clamp(lt / 2.74));
      const z = Ease.inExpo(smoothstep(T.drop - 0.35, T.drop, t));
      const d = 42 - 14 * k - 6 * z;
      setCam(cam, [face.x - 3 + 2 * k, face.y + 1 - 0.5 * k, face.z - d], [face.x, face.y - 1.5, face.z], { fov: 30 - 3 * z, shakeAmt: 0.05 + 0.5 * eg * eg, t, shakeFreq: 1 + 2 * eg, roll: 2 * k });
      const P = gymPost(postDefaults(), { vignette: 0.42 + 0.35 * k });
      P.dof = dofOn(cam, [face.x, face.y, face.z], 0.0004, 0.016);
      P.grade.sat = 1.1 - 0.4 * k + 0.4 * eg; P.grade.chroma = 0.0012 + 0.006 * eg;
      P.grade.radial = 0.4 * z; P.grade.radialCenter = [0.5, 0.48];
      return P;
    },
  };
}

// ================================================== G05 10.94–12.31 DROP: la metamorfosis
export function G05(A) {
  const { S, L } = gymScene(A, { mirror: true });
  const R = heroRig(A, S, { buff: SKINNY });
  const T0 = T.drop, T1 = T.drop + 2 * E8;
  const burst = new CubeBurst({ n: 110, seed: 3, origin: [0, 20, 1], t0: T0, speed: [40, 120], up: 24, colors: [[0.03, 0.03, 0.035], [0.07, 0.07, 0.08], [0.11, 0.1, 0.12]], size: [0.8, 2.6], gravity: -140, life: 1.3, dir: [0, 0.1, 1], dirBias: 0.35, floor: 0.5 });
  const burst2 = new CubeBurst({ n: 60, seed: 8, origin: [0, 20, 0], t0: T0 + 0.02, speed: [30, 90], up: 30, colors: [[1, 0.35, 0.75], [1, 0.8, 0.95]], size: [0.4, 1.1], gravity: -60, life: 1.0, dirBias: 0.2, emissive: 2.2 });
  S.add(burst.mesh, burst2.mesh);
  const rays = makeRayBurst({ rays: 40, inner: 4, outer: 220, color: [1, 0.35, 0.75], intensity: 1.0 }); rays.position.set(0, 22, -40); S.add(rays);
  const aura = makeGlowSprite([1, 0.3, 0.7], 70, 0.6); aura.position.set(0, 20, -8); S.add(aura);
  const sp = new Sparkles({ n: 34, seed: 12, center: [0, 22, 0], radius: [24, 18, 10], size: [2.5, 7], intensity: 2.0, rate: 1.6, drift: [0, 7, 0], colors: [[1, 0.6, 0.9], [1, 1, 1], [1, 0.4, 0.8]] });
  S.add(sp.obj);
  const pl = new THREE.PointLight(0xff4aa8, 0, 140, 1.5); pl.position.set(0, 21, 16); S.add(pl);
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const pump = Ease.outElastic(clamp((t - T0) / 0.6));
      const pump2 = spring(t, T1, 18, 7) * 0.18;
      R.hero.setBuff(SKINNY + (BUFF - SKINNY) * clamp(pump + pump2, 0, 1.15));
      const roar = smoothstep(T0 + 0.05, T0 + 0.15, t) * (1 - smoothstep(T0 + 0.7, T0 + 0.95, t));
      const sh = Math.exp(-(t - T0) * 5) * Math.sin(t * 90) * 2;
      R.hero.setPose({
        root: { r: [0, -12, 0] },
        spine: [-7 * pump - 5 * roar + sh, 0, 0], head: [-12 * pump - 14 * roar, 0, 0],
        armR: [-10 - 25 * pump, 20 * pump, -10 - 35 * pump], elbowR: 30 + 75 * pump,
        armL: [-10 - 25 * pump, -20 * pump, 10 + 35 * pump], elbowL: 30 + 75 * pump,
        legR: [0, 0, -4 - 6 * pump], legL: [0, 0, 4 + 6 * pump],
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: 'wide', crossGlow: 1.6 * Math.exp(-(t - T0) * 1.6) + 0.7, crossColor: PINK, eyeGlow: 1.2, eyeColor: PINK, mouthOverride: roar > 0.5 ? 'open' : null, noBlink: true });
      pl.intensity = 420 * (Math.exp(-(t - T0) * 1.8) + 0.3);
      L.rims[0].intensity = 6;
      burst.update(t); burst2.update(t);
      const ra = smoothstep(T0, T0 + 0.15, t) * (0.55 + 0.45 * Math.exp(-(t - T0) * 2));
      rays.scale.setScalar(0.3 + 0.7 * ra); rays.rotation.z = t * 0.6;
      rays.material.color.setRGB(0.95 * ra, 0.3 * ra, 0.65 * ra);
      aura.material.opacity = ra; aura.scale.setScalar(55 + 25 * ra);
      sp.update(t, 1);
      const imp = impulse(t, T0, 6, 40) * 2.0 + impulse(t, T1, 8, 45) * 0.9;
      const k = Ease.inOutSine(clamp(lt / 1.37));
      setCam(cam, [5 - 2 * k + imp * 0.5, 20 + imp * 0.4, 50 - 8 * k], [0, 20.5, 0], { fov: 40 + 4 * pump, shakeAmt: 0.15 + 0.5 * Math.max(0, imp), t });
      const P = gymPost(postDefaults());
      P.bloom = [0.6 + 0.4 * ra * Math.exp(-(t - T0) * 2), 0.55, 0.95];
      P.dof = dofOn(cam, [0, 20, 2], 0.00008, 0.008);
      const fl = Math.exp(-(t - T0) * 10);
      P.grade.flash = fl * 0.55; P.grade.flashColor = [1, 0.75, 0.9];
      P.grade.speed = 0.5 * Math.exp(-(t - T0) * 2.2) + (t > T1 ? 0.25 * Math.exp(-(t - T1) * 3) : 0); P.grade.speedCenter = [0.5, 0.52]; P.grade.speedColor = [1, 0.7, 0.9];
      P.grade.radial = 0.6 * Math.exp(-(t - T0) * 7); P.grade.radialCenter = [0.5, 0.45];
      P.grade.chroma = 0.0015 + 0.008 * fl;
      return P;
    },
  };
}

// ================================================== G06 12.31–13.68 doble bíceps: el espejo revienta, los compas en shock
export function G06(A) {
  const { S, G } = gymScene(A, { mirror: true, extras: false });
  const R = heroRig(A, S, { buff: BUFF });
  const T0 = T.h1;
  const cracked = new THREE.Mesh(new THREE.PlaneGeometry(120, 74), new THREE.MeshStandardMaterial({ color: 0x1a1d24, metalness: 0.9, roughness: 0.25 }));
  cracked.position.set(0, 44, GYM.mirrorZ + 0.2); cracked.visible = false; S.add(cracked);
  const shards = new CubeBurst({ n: 160, seed: 21, origin: [0, 44, GYM.mirrorZ + 2], t0: T0, speed: [30, 90], up: 10, spread: [1.6, 1.0, 0.3], colors: [[0.75, 0.82, 0.95], [0.9, 0.95, 1], [0.55, 0.6, 0.75]], size: [0.8, 3.2], gravity: -120, life: 1.4, dir: [0, 0, 1], dirBias: 0.6, floor: 0.4, emissive: 0.25 });
  S.add(shards.mesh);
  const bros = [bro(S, 0, [-30, 0, -22], 30, 1.25), bro(S, 3, [32, 0, -20], -30, 1.1)];
  const sp = new Sparkles({ n: 26, seed: 81, center: [0, 30, 0], radius: [22, 12, 8], size: [3, 8], intensity: 1.8, rate: 1.2, colors: [[1, 0.6, 0.9], [1, 1, 1]] });
  S.add(sp.obj);
  const cam = mkCam(42);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t, 1.2);
      const flex = track([[0, 0.4], [0.1, 1, 'outBackBig']], lt);
      const bt = beat(t);
      R.hero.setPose({
        root: { r: [0, -12, 0] },
        spine: add3([-4 - 4 * bt, 0, 0], b.spine), head: add3([-6 - 3 * bt, 8, 5], b.head),
        armR: [0, -90 * flex, -90 * flex, 'ZYX'], elbowR: 30 + (85 + 18 * bt) * flex,
        armL: [0, 90 * flex, 90 * flex, 'ZYX'], elbowL: 30 + (85 + 18 * bt) * flex,
        legR: [0, 0, -9], legL: [0, 0, 9],
      });
      R.hero.setBuff(BUFF + 0.12 * bt);
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: 'smug', closedMouth: 'smile', blinkSeed: 14, eyeGlow: 0.5, eyeColor: PINK });
      const broken = t >= T0 + 0.03;
      G.mirror.glass.visible = !broken; G.mirror.dirt.visible = !broken; cracked.visible = broken;
      shards.update(t);
      const shock = smoothstep(T0 + 0.1, T0 + 0.3, t);
      bros.forEach((c, i) => {
        c.setPose({ root: { r: [0, 0, 0] }, spine: [-10 * shock, 0, 0], head: [-6 * shock, (i ? -1 : 1) * 12 * shock, 0], armR: [-20 * shock, 0, -10 - 20 * shock], elbowR: 40 * shock, armL: [-20 * shock, 0, 10 + 20 * shock], elbowL: 40 * shock, legR: [0, 0, -6], legL: [0, 0, 6] });
        c.face.set({ eyes: shock > 0.5 ? 'wide' : 'open', mouth: shock > 0.5 ? 'o' : 'closed' });
      });
      sp.update(t, 0.6 + 0.5 * bt);
      const k = Ease.inOutSine(clamp(lt / 1.37));
      const imp = impulse(t, T0, 8, 40);
      setCam(cam, [-12 + 6 * k, 9 + 1 * k, 60 - 8 * k], [0, 27, 0], { fov: 42 - 3 * k, roll: -3, shakeAmt: 0.12 + 0.5 * Math.max(0, imp), t });
      const P = gymPost(postDefaults());
      P.bloom = [0.6, 0.55, 1.0];
      P.grade.flash = 0.25 * Math.exp(-(t - T0) * 9); P.grade.flashColor = [0.9, 0.95, 1];
      P.grade.speed = 0.25 * Math.max(0, imp); P.grade.speedCenter = [0.5, 0.55];
      return P;
    },
  };
}

// ================================================== G07 13.68–15.06 levanta la barra gigante: el piso se raja
export function G07(A) {
  const { S } = gymScene(A, { mirror: false });
  const R = heroRig(A, S, { buff: BUFF });
  const T0 = T.h2 + 0.04;
  const bar = makeBarbell({ len: 66, plates: [13, 13, 12, 11, 10], colors: [0xc0242c, 0x2450c0, 0xe0b020, 0x2a9a48, 0x1c1c22] }); S.add(bar);
  const chips = new CubeBurst({ n: 60, seed: 31, origin: [0, 0.5, 0], t0: T0, speed: [25, 70], up: 50, spread: [1.2, 1, 1.2], colors: [[0.24, 0.17, 0.11], [0.32, 0.23, 0.14], [0.15, 0.1, 0.07]], size: [0.5, 1.6], gravity: -160, life: 1.3, dir: [0, 1, 0], dirBias: 0.3, floor: 0.5 });
  S.add(chips.mesh);
  const puff = new SnowPuff({ n: 70, seed: 7, origin: [0, 1, 0], t0: T0, radius: 46, rise: 10, life: 1.4, size: [8, 18], color: [0.55, 0.5, 0.48], intensity: 0.7 });
  S.add(puff.obj);
  const cracks = new THREE.Mesh(new THREE.RingGeometry(3, 26, 9, 1), new THREE.MeshBasicMaterial({ color: 0x050403, transparent: true, opacity: 0, wireframe: true }));
  cracks.rotation.x = -Math.PI / 2; cracks.position.y = 0.2; S.add(cracks);
  const sp = new Sparkles({ n: 30, seed: 5, center: [0, 52, 0], radius: [42, 8, 8], size: [3, 8], intensity: 2.0, rate: 1.4, colors: [[1, 0.85, 0.5], [1, 1, 1]] });
  S.add(sp.obj);
  const cam = mkCam(46);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const up = t < T0 ? 0 : Ease.outBack(clamp((t - T0) / 0.22));
      const bt = beat(t, T0);
      const squat = (1 - up) * 1 + 0.15 * bt;
      R.hero.setPose({
        root: { p: [0, -2.5 * squat, 0], r: [0, -8, 0] },
        spine: [6 * squat - 6 * up, 0, 0], head: [-14 * up + 4 * squat, 0, 0],
        armR: [-40 - 138 * up, 0, -22 + 8 * up], elbowR: 140 * (1 - up) + 8 * bt,
        armL: [-40 - 138 * up, 0, 22 - 8 * up], elbowL: 140 * (1 - up) + 8 * bt,
        legR: [-14 * squat, 0, -12], legL: [-14 * squat, 0, 12], kneeR: 26 * squat, kneeL: 26 * squat,
      });
      R.hero.setBuff(BUFF + 0.1 * bt);
      R.hero.setTime(t);
      barInHands(bar, R.hero);
      bar.position.y += 0.4 * Math.sin(t * 30) * Math.exp(-(t - T0) * 4) * (t > T0 ? 1 : 0);
      faceAuto(R.face, t, { eyes: up > 0.5 ? 'smug' : 'closed', closedMouth: up > 0.5 ? 'smile' : 'grin', noBlink: true, eyeGlow: 0.6 * up, eyeColor: PINK });
      chips.update(t); puff.update(t);
      cracks.material.opacity = 0.9 * smoothstep(T0, T0 + 0.08, t); cracks.scale.setScalar(0.4 + 0.6 * smoothstep(T0, T0 + 0.15, t));
      sp.update(t, up);
      const k = Ease.inOutSine(clamp(lt / 1.38));
      const imp = impulse(t, T0, 7, 38);
      setCam(cam, [-30 + 8 * k, 8 + 2 * k, 72 - 6 * k], [0, 36, 0], { fov: 50, roll: 4, shakeAmt: 0.12 + 0.7 * Math.max(0, imp), t });
      const P = gymPost(postDefaults());
      P.bloom = [0.6, 0.55, 1.0];
      P.grade.flash = 0.35 * Math.exp(-Math.max(0, t - T0) * 10) * (t > T0 ? 1 : 0); P.grade.flashColor = [1, 0.9, 0.75];
      P.grade.speed = 0.3 * Math.max(0, imp); P.grade.speedCenter = [0.5, 0.35];
      return P;
    },
  };
}

// ================================================== G08 15.06–16.43 la mirada (ojo que brilla, fondo phonk)
export function G08(A) {
  const S = mkScene({ bg: 0x14040c, env: A.envWarm, envIntensity: 0.3 });
  const bd = makeBackdrop({ colors: ['#0a0206', '#6a0a3a', '#ff4aa8'], center: [0.5, 0.5], size: [700, 900], z: -200, rays: 0.6 }); S.add(bd);
  addLights(S, {
    hemi: [0xffc8e8, 0x200810, 0.7],
    key: { color: 0xffe0f0, int: 2.4, pos: [-30, 50, 70], target: [0, 29, 0], box: 30 },
    rims: [{ color: 0xff3a9a, int: 3.0, pos: [50, 40, -40], target: [0, 29, 0] }],
  });
  const R = heroRig(A, S, { buff: BUFF });
  const glint = makeGlowSprite([1, 0.55, 0.85], 6, 1.4); S.add(glint);
  const cam = mkCam(28);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      bd.userData.uniforms.uTime.value = t;
      R.hero.setPose({ root: { r: [0, 8, 0] }, head: [-3, -4, 0], armR: [-6, 0, -10], armL: [-6, 0, 10] });
      R.hero.setTime(t);
      const bt = beat(t);
      const g = 0.5 + 0.7 * smoothstep(T.h3 + 0.3, T.h3 + 0.7, t) + 0.25 * bt;
      faceAuto(R.face, t, { eyes: 'smug', noBlink: true, closedMouth: 'smile', eyeGlow: g, eyeColor: PINK });
      R.hero.group.updateMatrixWorld(true);
      const eye = new THREE.Vector3(1.5, 5.9, 4.6); R.hero.bones.head.localToWorld(eye);
      glint.position.copy(eye).add(new THREE.Vector3(0.2, 0.2, 0.6));
      glint.material.opacity = 0.1 + 0.12 * g; glint.scale.setScalar(2 + 2.5 * g + 0.4 * Math.sin(t * 9));
      const k = Ease.inOutSine(clamp(lt / 1.37));
      const dist = 32 - 12 * k;
      setCam(cam, [eye.x - 2.5 + 1.5 * k, eye.y + 0.3, eye.z + dist], [eye.x - 0.6, eye.y - 0.4, eye.z], { fov: 28, shakeAmt: 0.05 + 0.2 * bt, t, roll: -5 });
      const P = postDefaults();
      P.dof = dofOn(cam, [eye.x, eye.y, eye.z], 0.0004, 0.014);
      P.bloom = [0.6, 0.5, 1.0];
      P.grade.gain = [1.06, 0.95, 1.04]; P.grade.vignette = 0.55; P.grade.chroma = 0.0015 + 0.004 * bt;
      return P;
    },
  };
}

// ================================================== G09 16.43–17.80 los compas voltean a la vez... y le hacen reverencia
export function G09(A) {
  const { S } = gymScene(A, { mirror: false, extras: true });
  const xs = [-26, 0, 26];
  const bros = xs.map((x, i) => bro(S, [0, 3, 5][i], [x, 0, -16 - Math.abs(x) * 0.3], 0, [1.25, 1.1, 1.2][i]));
  const db = [0, 1, 2].map(() => makeDumbbell({ size: 1.2 }));
  bros.forEach((c, i) => c.sockets.handR.add(db[i]));
  const sp = new Sparkles({ n: 22, seed: 44, center: [0, 30, -16], radius: [40, 14, 8], size: [3, 7], intensity: 1.6, rate: 1.0, colors: [[1, 0.6, 0.9], [1, 1, 1]] });
  S.add(sp.obj);
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const turn = smoothstep(T.h4 + 0.02, T.h4 + 0.12, t);
      const bow = Ease.outBack(clamp((t - (T.h4 + 2 * E8)) / 0.25));
      const sync = beat(t) * (1 - bow);
      bros.forEach((c, i) => {
        const ph = i * 1.3;
        const curl = (1 - turn) * (0.5 + 0.5 * Math.sin(t * 4.5 + ph));
        c.setPose({
          root: { r: [0, 40 * bow, 0] },
          spine: [-3 + 55 * bow, 0, 0], head: [-4 + 18 * bow - 4 * sync, 50 * turn * (1 - bow), 0, 'YXZ'],
          armR: [-10 - 20 * curl + 10 * bow, 0, -10], elbowR: 20 + 110 * curl,
          armL: [-12 + 10 * bow, 0, 10], elbowL: 15,
          legR: [0, 0, -6], legL: [0, 0, 6],
        });
        c.face.set({ eyes: bow > 0.5 ? 'closed' : turn > 0.5 ? 'wide' : 'open', mouth: turn > 0.5 && bow < 0.5 ? 'o' : 'closed', look: turn > 0.5 && bow < 0.5 ? 1 : 0 });
      });
      sp.update(t, bow);
      const k = Ease.inOutSine(clamp(lt / 1.37));
      const imp = impulse(t, T.h4, 10, 40) + impulse(t, T.h4 + 2 * E8, 8, 30);
      setCam(cam, [-10 + 4 * k, 30 - 2 * k, 70 - 10 * k], [0, 22, -18], { fov: 40, shakeAmt: 0.08 + 0.35 * Math.max(0, imp), t });
      const P = gymPost(postDefaults());
      P.dof = dofOn(cam, [0, 22, -18], 0.00008, 0.008);
      P.grade.flash = 0.18 * Math.exp(-Math.max(0, t - T.h4 - 2 * E8) * 8) * (t > T.h4 + 2 * E8 ? 1 : 0); P.grade.flashColor = [1, 0.8, 0.95];
      return P;
    },
  };
}

// ================================================== G10 17.80–19.17 caminata en cámara lenta (modo sigma)
export function G10(A) {
  const { S, G } = gymScene(A, { mirror: false, pink: 3.4 });
  const R = heroRig(A, S, { buff: BUFF });
  const emb = new Embers({ n: 140, seed: 9, box: [[-50, 0, -40], [50, 60, 40]], rise: 14, size: [1.2, 3.2], color: [1, 0.35, 0.7], intensity: 3 });
  S.add(emb.obj);
  const cam = mkCam(36);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const slow = 0.42;                       // cámara lenta
      const ph = lt * slow * 2.4 * Math.PI;
      const z = -26 + lt * slow * 22;
      const s = Math.sin(ph);
      R.hero.setPose({
        root: { p: [0, Math.abs(Math.cos(ph)) * 0.8, z], r: [0, 4 * s, 0] },
        spine: [-3, -6 * s, 0], head: [-5, 5 * s, 0],
        armR: [24 * s, 0, -14], elbowR: 22 + 8 * Math.max(0, s),
        armL: [-24 * s, 0, 14], elbowL: 22 + 8 * Math.max(0, -s),
        legR: [-26 * s, 0, -3], kneeR: 14 * Math.max(0, s), legL: [26 * s, 0, 3], kneeL: 14 * Math.max(0, -s),
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: 'smug', closedMouth: 'smile', noBlink: true, eyeGlow: 0.7 + 0.3 * beat(t), eyeColor: PINK });
      emb.update(t * 0.5, 1);
      G.neon.userData.setOn(1 + 0.5 * beat(t));
      const k = Ease.inOutSine(clamp(lt / 1.37));
      setCam(cam, [12 - 6 * k, 7, z + 62 - 8 * k], [0, 19, z], { fov: 38, shakeAmt: 0.06, t, roll: -4 + 3 * k });
      const P = gymPost(postDefaults(), { vignette: 0.55 });
      P.bloom = [0.7, 0.6, 0.95];
      P.dof = dofOn(cam, [0, 24, z], 0.00012, 0.01);
      P.grade.speed = 0.18; P.grade.speedCenter = [0.5, 0.45]; P.grade.speedColor = [1, 0.6, 0.85];
      return P;
    },
  };
}

// ================================================== G11 19.17–20.54 cómo se siente: guerrero dorado sobre las nubes
export function G11(A) {
  const sunDir = new THREE.Vector3(0.85, 0.25, -0.6).normalize();
  const S = mkScene({ env: A.envWarm, envIntensity: 0.5 });
  const sky = makeSky({ top: '#3a2a78', horizon: '#ff9a7a', sunDir: sunDir.toArray(), cover: 0.3, cloudScale: 1.0, sunPower: 0.6, cloudColor: '#ffe0f0', cloudShadow: '#a070a8' });
  S.add(sky);
  S.add(setTowerTop(A));
  const sea = makeCloudSea({ n: 70, seed: 4, y: -150, spread: 1100, color: '#ffe4f0', shadow: '#b088b8' }); S.add(sea);
  addLights(S, {
    hemi: [0xffd8f0, 0x40284a, 1.0],
    key: { color: 0xffe8d0, int: 2.6, pos: [70, 70, 60], target: [0, 24, 0], box: 50 },
    rims: [{ color: 0xffa070, int: 3.0, pos: sunDir.clone().multiplyScalar(100).toArray(), target: [0, 28, 0] }],
  });
  const R = heroRig(A, S, { armor: true, axe: true, buff: BUFF });
  const rays = makeRayBurst({ rays: 30, inner: 6, outer: 400, color: [1, 0.75, 0.55], intensity: 0.8 });
  rays.position.copy(sunDir.clone().multiplyScalar(500)); rays.lookAt(0, 0, 0); S.add(rays);
  const sp = new Sparkles({ n: 30, seed: 61, center: [0, 34, 0], radius: [26, 22, 12], size: [3, 8], intensity: 2.0, rate: 1.2 });
  S.add(sp.obj);
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const raise = track([[0, 0.3], [0.18, 1, 'outBack']], lt);
      const bt = beat(t);
      R.hero.setPose({
        root: { r: [0, -20, 0] },
        spine: [-8 * raise, 0, 0], head: [-18 * raise, -10, 0],
        armR: [-90 - 85 * raise, 0, -12], elbowR: 30 * (1 - raise),
        armL: [-10, 0, 35 + 10 * raise], elbowL: 70, legR: [0, 0, -10], legL: [0, 0, 10],
      });
      R.hero.setBuff(BUFF + 0.08 * bt);
      R.hero.setTime(t);
      aimInChar(R.axe, R.hero, [0.05, 1, 0.1], [1, 0, 0]);
      faceAuto(R.face, t, { eyes: 'smug', closedMouth: 'smile', noBlink: true, eyeGlow: 0.6, eyeColor: [255, 220, 150] });
      sky.userData.update(t, cam);
      rays.rotation.z = t * 0.2; rays.material.color.setRGB(0.4 * raise, 0.27 * raise, 0.2 * raise);
      sp.update(t, 1);
      const k = Ease.inOutSine(clamp(lt / 1.37));
      const a = (-35 + 55 * k) * DEG, d = 62 - 8 * k;
      setCam(cam, [Math.sin(a) * d, 16 + 3 * k, Math.cos(a) * d], [0, 32, 0], { fov: 44, shakeAmt: 0.05, t, roll: 3 });
      const P = postDefaults();
      P.bloom = [0.6, 0.6, 1.0];
      P.grade.sat = 1.12; P.grade.gain = [1.06, 0.98, 1.0];
      P.grade.flash = 0.5 * Math.exp(-lt * 8); P.grade.flashColor = [1, 0.85, 0.7];
      return P;
    },
  };
}

// ================================================== G12 20.54–21.91 guiño "ting"... y la música se corta (congelado)
export function G12(A) {
  const { S } = gymScene(A, { mirror: false });
  const R = heroRig(A, S, { buff: BUFF });
  const glint = makeGlowSprite([1, 0.85, 0.95], 5, 1.6); S.add(glint);
  const star = makeRayBurst({ rays: 4, inner: 0.2, outer: 9, color: [1, 0.9, 1], intensity: 2.5 }); S.add(star);
  const sp = new Sparkles({ n: 18, seed: 71, center: [4, 30, 4], radius: [10, 8, 4], size: [2, 6], intensity: 2.2, rate: 2 });
  S.add(sp.obj);
  const cam = mkCam(32);
  const TW = T.h7 + E8, TF = 21.6;
  return {
    scene: S, camera: cam,
    update(lt, t0) {
      const t = Math.min(t0, TF);                // congelado cuando se corta la música
      const wink = t > TW && t < TW + 0.45;
      R.hero.setPose({ root: { r: [0, -14, 0] }, spine: [-3, 0, 0], head: [-6, -10, 8 * smoothstep(TW - 0.1, TW + 0.1, t)], armR: [-8, 0, -12], elbowR: 20, armL: [-8, 0, 12], elbowL: 20, legR: [0, 0, -7], legL: [0, 0, 7] });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: wink ? 'wink' : 'smug', closedMouth: 'grin', noBlink: true, eyeGlow: 0.4, eyeColor: PINK });
      R.hero.group.updateMatrixWorld(true);
      const p = new THREE.Vector3(-3, 7, 4.8); R.hero.bones.head.localToWorld(p);
      const g = t > TW ? Math.exp(-(t - TW) * 3) : 0;
      glint.position.copy(p); glint.material.opacity = 0.6 * g; glint.scale.setScalar(4 + 10 * g);
      star.position.copy(p).add(new THREE.Vector3(0, 0, 0.5)); star.lookAt(cam.position); star.rotation.z += t * 2;
      star.scale.setScalar(0.2 + 1.2 * g); star.visible = g > 0.02;
      sp.update(t, g);
      const k = Ease.inOutSine(clamp((t - T.h7) / 1.37));
      const pz = impulse(t, T.h7 + 2 * E8, 12, 30) + impulse(t, T.h7 + 3 * E8, 12, 30);
      setCam(cam, [-7 + 3 * k, 29, 40 - 6 * k - 3 * pz], [0, 27, 0], { fov: 30, shakeAmt: 0.06, t, roll: -3 });
      const P = gymPost(postDefaults());
      P.dof = dofOn(cam, [0, 28, 3], 0.0003, 0.012);
      const fr = smoothstep(TF, TF + 0.02, t0);
      P.grade.sat = 1.1 - 0.9 * fr; P.grade.contrast = 1.08 + 0.15 * fr; P.grade.vignette = 0.42 + 0.3 * fr;
      P.grade.fade = smoothstep(TF + 0.12, T.brk, t0); P.grade.fadeColor = [1, 1, 1];
      return P;
    },
  };
}

// ------------------------------------------------------------------ recámara
// Acostado: el cuerpo va a lo largo de -X desde los pies (root.p). roll: -90 boca arriba, 0 de lado (mirando a +Z).
function lying(feet, roll, extra = {}) {
  return { root: { p: feet, r: [roll, 0, 90] }, armR: [0, 0, -4], armL: [0, 0, 4], legR: [0, 0, -2], legL: [0, 0, 2], ...extra };
}
const FEET_BED = [-24, 14, -8];
const FEET_FLOOR = [-22, 6.2, 20];

function bedroomScene(A, { evening = false } = {}) {
  const S = mkScene({ bg: 0x10141c, env: A.envWarm, envIntensity: 0.45 });
  const B = setBedroom(A); S.add(B.root);
  const L = bedroomLights(addLights, S);
  if (evening) { L.key.color.set(0xff9a60); L.key.intensity = 2.2; L.hemi.intensity = 0.65; B.shaft.material.color.setRGB(0.32, 0.16, 0.08); }
  return { S, B, L };
}

// ================================================== G13 21.91–25.35 DÍA 2: suena el despertador; no se puede ni mover
export function G13(A) {
  const { S, B } = bedroomScene(A);
  const R = heroRig(A, S, { buff: SKINNY });
  const rings = new ShockRings({ n: 4, color: [1, 0.85, 0.5], intensity: 1.6, radius: 14, period: 0.17, life: 0.5, t0: T.brk + 0.2 });
  rings.g.position.set(-76, 22, -22); S.add(rings.g);
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const ring = t > T.brk + 0.2;
      R.hero.setPose(lying(FEET_BED, -90, { head: [0, 0, 6 * Math.sin(t * 1.3)], armR: [0, 0, -8], armL: [0, 0, 8] }));
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: lt < 1.4 ? 'closed' : 'sad', closedMouth: 'closed', noBlink: lt < 1.4, blinkSeed: 31 });
      setClock(B.clock, 6, 0, (t - T.brk) * 2);
      B.clock.rotation.z = ring ? 0.12 * Math.sin(t * 70) : 0;
      B.clock.position.x = -76 + (ring ? 0.3 * Math.sin(t * 53) : 0);
      rings.g.lookAt(cam.position);
      rings.update(t, ring ? 1 : 0);
      const k = Ease.inOutSine(clamp(lt / 3.44));
      setCam(cam, [-50 + 4 * k, 74 - 22 * k, 14 - 4 * k], [-47, 12, -9], { fov: 40, shakeAmt: 0.04, t, roll: 90 });
      const P = postDefaults();
      P.dof = dofOn(cam, [-40, 14, -8], 0.00005, 0.006);
      P.grade.fade = 1 - smoothstep(0, 0.25, lt); P.grade.fadeColor = [1, 1, 1];
      P.grade.gain = [1.04, 1.0, 0.95]; P.grade.sat = 0.95;
      return P;
    },
  };
}

// ================================================== G14 25.35–28.09 intenta levantarse: gelatina... y se cae de la cama
export function G14(A) {
  const { S } = bedroomScene(A);
  const R = heroRig(A, S, { buff: SKINNY });
  const TFALL = 26.72, TLAND = 27.06;
  const puff = new SnowPuff({ n: 60, seed: 12, origin: [-36, 1, 22], t0: TLAND, radius: 30, rise: 8, life: 1.3, size: [7, 15], color: [0.7, 0.62, 0.52], intensity: 0.6 });
  S.add(puff.obj);
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const lift = track([[T.b1 + 0.1, 0], [T.b1 + 0.6, 0.55, 'outCubic'], [TFALL - 0.25, 0.7], [TFALL - 0.05, 0.4, 'inQuad']], t);
      const shake = t < TFALL ? tremble(t, 1.6) : 0;
      const u = clamp((t - TFALL) / (TLAND - TFALL));
      const fall = Ease.inQuad(u);
      const feet = [FEET_BED[0] + (FEET_FLOOR[0] - FEET_BED[0]) * u, FEET_BED[1] + (FEET_FLOOR[1] - FEET_BED[1]) * fall + 5 * Math.sin(u * Math.PI) * 0.5, FEET_BED[2] + (FEET_FLOOR[2] - FEET_BED[2]) * Ease.outSine(u)];
      const roll = -90 + 90 * Ease.inOutSine(u);
      R.hero.setPose(lying(feet, roll, {
        spine: [34 * lift * (1 - u) + shake, 0, 0], head: [14 * lift * (1 - u), 0, 0],
        armR: [-20 * lift * (1 - u) + shake, 0, -18 * (1 - u) - 4], elbowR: 30 * lift * (1 - u),
        armL: [-20 * lift * (1 - u) - shake, 0, 18 * (1 - u) + 4], elbowL: 30 * lift * (1 - u),
        legR: [-8 * u, 0, -2], legL: [8 * u, 0, 2], kneeR: 10 * u, kneeL: 20 * u,
      }));
      const land = t > TLAND ? Math.exp(-(t - TLAND) * 2.5) : 0;
      R.hero.setWobble((t < TFALL ? 0.9 * lift : 0) + 1.4 * land);
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: t < TFALL ? 'closed' : t < TLAND + 0.3 ? 'wide' : 'sad', closedMouth: t < TFALL ? 'grin' : 'closed', noBlink: true, mouthOverride: t > TFALL && t < TLAND + 0.15 ? 'open' : null });
      puff.update(t);
      const k = Ease.inOutSine(clamp(lt / 2.74));
      const imp = impulse(t, TLAND, 9, 34);
      setCam(cam, [-30 + 4 * k, 26 - 6 * k, 74 - 8 * k], [-36, 10, 0], { fov: 40, shakeAmt: 0.05 + 0.9 * Math.max(0, imp), t });
      const P = postDefaults();
      P.dof = dofOn(cam, [-36, 10, 4], 0.00006, 0.006);
      P.grade.gain = [1.04, 1.0, 0.95]; P.grade.sat = 0.95;
      return P;
    },
  };
}

// ================================================== G15 28.09–30.83 en el piso, llorando (me duele hasta el alma)
export function G15(A) {
  const { S } = bedroomScene(A);
  const R = heroRig(A, S, { buff: SKINNY });
  const tears = new Tears({ n: 90, seed: 11, speed: 22, spread: 0.35, life: 0.6, size: 0.85 });
  R.hero.bones.head.add(tears.mesh);
  const bd = makeBackdrop({ colors: ['#ff9ac8', '#ffd0e4', '#ffffff'], center: [0.5, 0.5], size: [500, 400], z: 0, bubbles: 1 });
  bd.material.depthWrite = true; S.add(bd);
  const cam = mkCam(30);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      R.hero.setPose(lying(FEET_FLOOR, 0, { head: [0, 0, 0], armR: [-60, 0, -4], elbowR: 40, armL: [-40, 0, 6], elbowL: 70 }));
      R.hero.setTime(t);
      const sob = 0.5 + 0.5 * Math.sin(t * 9);
      R.hero.setWobble(0.25 * sob);
      faceAuto(R.face, t, { eyes: 'sad', tears: 1, mouthOverride: 0.35 + 0.4 * sob, noBlink: true });
      tears.update(t, 1);
      R.hero.group.updateMatrixWorld(true);
      const face = worldPos(R.hero.sockets.face);
      const k = Ease.inOutSine(clamp(lt / 2.74));
      const camP = [face.x - 2 + 3 * k, face.y + 0.5, face.z + 38 - 9 * k];
      // fondo rosa de anime detrás de él (siempre de frente a la cámara)
      bd.position.set(face.x, face.y, face.z - 12); bd.lookAt(...camP);
      bd.userData.uniforms.uTime.value = t;
      setCam(cam, camP, [face.x, face.y, face.z], { fov: 32, shakeAmt: 0.04 + 0.06 * sob, t, roll: 90 });
      const P = postDefaults();
      P.dof = dofOn(cam, [face.x, face.y, face.z], 0.0004, 0.014);
      P.grade.gain = [1.06, 0.98, 1.02]; P.grade.sat = 1.08;
      P.grade.flash = 0.5 * Math.exp(-lt * 7); P.grade.flashColor = [1, 0.8, 0.9];
      return P;
    },
  };
}

// ================================================== G16 30.83–34.20 DÍA 3: sigue tirado... (drop) YA NO FUI
export function G16(A) {
  const { S, B } = bedroomScene(A, { evening: true });
  const R = heroRig(A, S, { buff: SKINNY });
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      R.hero.setPose(lying(FEET_FLOOR, 0, { armR: [-60, 0, -4], elbowR: 40, armL: [-40, 0, 6], elbowL: 70 }));
      R.hero.setTime(t);
      const twitch = t > T.drop2 + 0.9 && t < T.drop2 + 1.1 ? 1 : 0;
      R.hero.setWobble(0.6 * twitch);
      faceAuto(R.face, t, { eyes: 'closed', closedMouth: 'tongue', noBlink: true });
      setClock(B.clock, 18, 40, (t - T.b3) * 4);
      R.hero.group.updateMatrixWorld(true);
      const face = worldPos(R.hero.sockets.face);
      const hit = t >= T.drop2;
      const z = hit ? Ease.outExpo(clamp((t - T.drop2) / 0.18)) : 0;
      const k = Ease.inOutSine(clamp(lt / 1.37));
      const wide = [20 - 6 * k, 40 - 4 * k, 96 - 8 * k];
      const close = [face.x + 1, face.y + 2, face.z + 30];
      const p = [wide[0] + (close[0] - wide[0]) * z, wide[1] + (close[1] - wide[1]) * z, wide[2] + (close[2] - wide[2]) * z];
      const tg = [-36 + (face.x + 36) * z, 10 + (face.y - 10) * z, 4 + (face.z - 4) * z];
      const bt = hit ? beat(t, T.drop2, 7) : 0;
      setCam(cam, p, tg, { fov: 40 - 6 * z, shakeAmt: 0.04 + (hit ? 0.25 + 0.35 * bt : 0), t, roll: 90 * z + (hit ? 5 * Math.sin((t - T.drop2) * 5) : 0) });
      const P = postDefaults();
      P.dof = dofOn(cam, hit ? [face.x, face.y, face.z] : [-36, 8, 16], 0.0002, 0.01);
      P.grade.gain = [1.08, 0.96, 0.9]; P.grade.sat = 0.9 + 0.3 * z;
      P.grade.flash = hit ? 0.7 * Math.exp(-(t - T.drop2) * 8) : 0; P.grade.flashColor = [1, 0.5, 0.8];
      P.grade.radial = hit ? 0.5 * Math.exp(-(t - T.drop2) * 6) : 0;
      P.grade.chroma = 0.0012 + 0.006 * bt;
      P.grade.fade = smoothstep(T.end - 0.4, T.end - 0.05, t);
      return P;
    },
  };
}
