// Tomas 1-9: "¿Por qué Dios mío me hiciste tan perfecto?..." hasta "...yo lo sé"
import * as THREE from 'three';
import { mkScene, mkCam, setCam, aimInChar, worldPos, heroRig, breath, add3, faceAuto, postDefaults,
  AXE_SHOULDER, axeOnShoulder, dofOn, faceYaw,
  DEG, track, impulse, clamp, smoothstep } from './shotkit.js';
import { addLights, setCourtyard, setThroneRoom, setBattlements, makeDemon, makeKing, makeBackdrop } from './sets.js';
import { makeSky, makeSunDisc } from './world.js';
import { Sparkles, CubeBurst, Tears, makeRayBurst, makeGlowSprite, Dust } from './fx.js';
import { Ease, spring, noise1 } from './util.js';

export const AXE_DIR = [-0.25, 0.42, -0.87];
export const AXE_DIR_FRONT = [-0.74, 0.46, -0.5];

// ===================================================== S01 0.000-1.333 "¿Porque Dios mío"
export function S01(A) {
  const S = mkScene({ bg: 0x141c30, fog: [0x141c30, 200, 900], env: A.env, envIntensity: 0.3 });
  S.add(setCourtyard(A, { wallZ: -8, height: 12, width: 20, floorDepth: [-7, 8] }));
  addLights(S, {
    hemi: [0x7890c8, 0x241c16, 1.0],
    key: { color: 0xffd9b4, int: 3.0, pos: [-50, 90, 90], target: [8, 18, 0], box: 90 },
    rims: [{ color: 0xc4d2ff, int: 1.6, pos: [70, 50, -70], target: [8, 22, 0] }, { color: 0xffc488, int: 1.3, pos: [-80, 30, -60], target: [8, 22, 0] }],
  });
  const hp = [-8, 0, 0];
  const R = heroRig(A, S, { axe: true, buff: 0.35 });
  R.hero.group.position.set(...hp);
  const dp = [44, 0, -95];
  const demon = makeDemon();
  demon.group.scale.setScalar(1.8);
  demon.group.position.set(...dp);
  demon.group.rotation.y = faceYaw(dp, hp) * DEG;
  S.add(demon.group);
  const dust = new Dust({ n: 90, box: [[-90, 0, -110], [90, 70, 40]], color: [0.8, 0.86, 1], intensity: 0.45 });
  S.add(dust.obj);
  const cam = mkCam(38);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t);
      const g1 = track([[0, 0], [0.34, 0, 'outBack'], [0.62, 1]], lt);
      const g2 = track([[0, 0], [0.68, 0, 'outBack'], [0.98, 1]], lt);
      R.hero.setPose({
        root: { r: [0, 38 - 4 * g2, 0] },
        hips: [0, -3, 0],
        spine: add3([-3 - 3 * g2, -4, -1], b.spine),
        head: add3([-5 - 12 * g2, -10 + 4 * g2, -3 + 5 * g2], b.head),
        ...AXE_SHOULDER,
        armL: [-14 - 46 * g1, -10 * g1, 10 + 24 * g1], elbowL: 14 + 58 * g1,
        legR: [3, 0, -5], legL: [-4, 0, 6], kneeR: 3, kneeL: 6,
      });
      R.hero.setTime(t);
      axeOnShoulder(R, AXE_DIR);
      faceAuto(R.face, t, { eyes: g2 > 0.5 ? 'smug' : 'open', blinkSeed: 1 });
      demon.setPose({ root: {}, armR: [-22, 0, -12], armL: [-30 + 4 * Math.sin(t * 2), 0, 16], elbowL: 25, elbowR: 15, head: [6, 0, 0], spine: [4 + Math.sin(t * 1.7), 0, 0] });
      demon.setTime(t);
      dust.update(t);
      const k = Ease.inOutSine(lt / 1.333);
      setCam(cam, [-2 + 2 * k, 23 + 0.5 * k, 54 - 8 * k], [3, 25, 0], { fov: 38, shakeAmt: 0.18, t });
      const P = postDefaults();
      P.dof = dofOn(cam, [-8, 27, 3], 0.00014, 0.011);
      P.bloom = [0.5, 0.45, 1.0];
      P.grade.gain = [0.97, 1.0, 1.05];
      return P;
    },
  };
}

// ===================================================== S02 1.333-3.600 "me hiciste tan perfecto?"
export function S02(A) {
  const S = mkScene({ bg: 0x111a2e, fog: [0x111a2e, 140, 700], env: A.env, envIntensity: 0.3 });
  S.add(setCourtyard(A, { wallZ: -7, height: 12, width: 18, lanterns: true }));
  addLights(S, {
    hemi: [0x6a84c0, 0x221a16, 1.0],
    key: { color: 0xffdcb8, int: 3.2, pos: [-60, 70, 80], target: [0, 26, 0], box: 50 },
    rims: [{ color: 0xd0dcff, int: 2.0, pos: [60, 45, -50], target: [0, 27, 0] }, { color: 0xffc890, int: 1.6, pos: [-70, 30, -40], target: [0, 27, 0] }],
  });
  const R = heroRig(A, S, { axe: false, buff: 0.35 });
  const sp = new Sparkles({ n: 24, seed: 4, center: [0, 30, 4], radius: [16, 12, 8], size: [2.5, 7], intensity: 1.6, rate: 1.1 });
  S.add(sp.obj);
  const ting = makeGlowSprite([1, 0.92, 0.7], 10, 2.2);
  S.add(ting);
  const tingStar = new Sparkles({ n: 1, seed: 9, center: [0, 0, 0], radius: [0, 0, 0], size: [26, 26], intensity: 3.0, rate: 0.0001 });
  S.add(tingStar.obj);
  const dust = new Dust({ n: 60, box: [[-60, 0, -100], [60, 60, 0]], color: [0.75, 0.85, 1], intensity: 0.6 });
  S.add(dust.obj);
  const cam = mkCam(30);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t);
      const perf = track([[0, 0], [0.82, 0, 'outBack'], [1.05, 1, 'inOutSine'], [2.0, 0.85]], lt);
      const bob = Math.sin(t * Math.PI * 2 * 1.05) * 2.0;
      R.hero.setPose({
        root: { r: [0, 10, 0] },
        spine: add3([-3 - 2 * perf, 0, 0], b.spine),
        head: add3([-6 - 7 * perf + bob * 0.4, -16 + 5 * perf, -3 - 6 * perf], b.head),
        armR: [-6, 0, -8], elbowR: 12, armL: [-8, 0, 10], elbowL: 15,
      });
      R.hero.setTime(t);
      const eyes = t < 2.2 ? 'smug' : t < 3.15 ? 'happy' : 'smug';
      faceAuto(R.face, t, { eyes, blinkSeed: 2, closedMouth: 'smile' });
      sp.update(t, 0.5 + 0.4 * perf);
      const head = worldPos(R.hero.sockets.headTop);
      const tt = lt - 0.98;
      const ta = tt > 0 ? Math.exp(-tt * 3.2) * smoothstep(0, 0.05, tt) : 0;
      const tp = [head.x - 6.5, head.y - 2, head.z + 7];
      ting.position.set(...tp);
      ting.scale.setScalar(3 + 12 * ta);
      ting.material.opacity = ta;
      tingStar.center = tp;
      tingStar.parts[0].sz = 26 * ta + 0.01; tingStar.parts[0].ph = 0.5; tingStar.update(0, ta > 0.01 ? 1 : 0);
      dust.update(t);
      const k = Ease.inOutSine(lt / 2.267);
      setCam(cam, [-12 + 3 * k, 22.5 + 0.5 * k, 31 - 6 * k], [0.5, 28, 0], { fov: 30, shakeAmt: 0.1, t });
      const P = postDefaults();
      P.dof = dofOn(cam, [0, 28.5, 3], 0.0002, 0.014);
      P.bloom = [0.55, 0.5, 1.0];
      P.grade.gain = [0.98, 1.0, 1.05];
      return P;
    },
  };
}

// ===================================================== S03 3.600-4.900 "¿Porque señor" (se pone mamado)
export function S03(A) {
  const S = mkScene({ bg: 0x0c111c, fog: [0x0c111c, 100, 500], env: A.env, envIntensity: 0.35 });
  S.add(setCourtyard(A, { wallZ: -5, height: 10, wall: 'darkWall', lanterns: false }));
  const L = addLights(S, {
    hemi: [0x55648c, 0x161010, 0.85],
    key: { color: 0xffdcb0, int: 2.8, pos: [30, 45, 90], target: [0, 18, 0], box: 50 },
    rims: [{ color: 0xffcf80, int: 2.6, pos: [-50, 40, -50], target: [0, 20, 0] }, { color: 0xffe2b0, int: 2.6, pos: [55, 30, -50], target: [0, 20, 0] }],
    points: [{ color: 0xffb04a, int: 0, pos: [0, 21, 16], dist: 120, decay: 1.5 }],
  });
  const glowLight = L.points[0];
  const R = heroRig(A, S, { buff: 0 });
  const T0 = 3.80, T1 = 4.22;
  const burst = new CubeBurst({ n: 90, seed: 3, origin: [0, 20, 1], t0: T0, speed: [40, 110], up: 20, colors: [[0.04, 0.04, 0.045], [0.07, 0.07, 0.08], [0.11, 0.11, 0.12], [0.03, 0.03, 0.03]], size: [0.8, 2.4], gravity: -140, life: 1.3, dir: [0, 0.1, 1], dirBias: 0.35, floor: 0.5 });
  S.add(burst.mesh);
  const burst2 = new CubeBurst({ n: 40, seed: 8, origin: [0, 20, 0], t0: T0 + 0.02, speed: [30, 80], up: 30, colors: [[1, 0.8, 0.35]], size: [0.4, 1.0], gravity: -60, life: 0.9, dirBias: 0.2, emissive: 1.6 });
  S.add(burst2.mesh);
  const rays = makeRayBurst({ rays: 36, inner: 4, outer: 200, color: [1, 0.8, 0.4], intensity: 1.0 });
  rays.position.set(0, 22, -40);
  S.add(rays);
  const aura = makeGlowSprite([1, 0.72, 0.32], 70, 0.6);
  aura.position.set(0, 20, -8);
  S.add(aura);
  const sp = new Sparkles({ n: 28, seed: 12, center: [0, 22, 0], radius: [22, 16, 10], size: [2.5, 7], intensity: 1.8, rate: 1.6, drift: [0, 6, 0] });
  S.add(sp.obj);
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const pre = smoothstep(3.6, 3.78, t);
      const pump = t < T0 ? 0 : Ease.outElastic(clamp((t - T0) / 0.6));
      const pump2 = spring(t, T1, 18, 7) * 0.18;
      const buff = clamp(pump * 1.0 + pump2, 0, 1.25);
      R.hero.setBuff(buff);
      const roar = smoothstep(3.95, 4.05, t) * (1 - smoothstep(4.55, 4.8, t));
      const shakeBody = (t > T0 ? Math.exp(-(t - T0) * 5) : 0) * Math.sin(t * 90) * 2;
      R.hero.setPose({
        root: { r: [0, -12, 0], p: [0, -1.0 * pre * (1 - pump), 0] },
        spine: [8 * pre * (1 - pump) - 7 * pump - 5 * roar + shakeBody, 0, 0],
        head: [12 * pre * (1 - pump) - 12 * pump - 14 * roar, 0, 0],
        armR: [-10 + 5 * pre - 25 * pump, 20 * pump, -10 - 35 * pump + 8 * pre], elbowR: 30 * pre + 75 * pump,
        armL: [-10 + 5 * pre - 25 * pump, -20 * pump, 10 + 35 * pump - 8 * pre], elbowL: 30 * pre + 75 * pump,
        legR: [0, 0, -4 - 6 * pump], legL: [0, 0, 4 + 6 * pump], kneeR: 8 * pre, kneeL: 8 * pre,
      });
      R.hero.setTime(t);
      const cross = t < T0 ? 0.15 * pre : 1.6 * Math.exp(-(t - T0) * 1.6) + 0.7;
      faceAuto(R.face, t, { eyes: t < T0 ? 'open' : 'wide', crossGlow: cross, eyeGlow: t < T0 ? 0 : 0.9, mouthOverride: roar > 0.5 ? 'open' : null, blinkSeed: 3, noBlink: true });
      glowLight.intensity = 380 * (t < T0 ? 0 : Math.exp(-(t - T0) * 1.8) + 0.3);
      burst.update(t); burst2.update(t);
      const ra = t < T0 ? 0 : smoothstep(T0, T0 + 0.15, t) * (0.55 + 0.45 * Math.exp(-(t - T0) * 2));
      rays.scale.setScalar(0.3 + 0.7 * ra); rays.rotation.z = t * 0.6;
      rays.material.color.setRGB(0.9 * ra, 0.68 * ra, 0.32 * ra);
      aura.material.opacity = ra; aura.scale.setScalar(55 + 25 * ra);
      sp.update(t, t < T0 ? 0 : 1);
      const imp = impulse(t, T0, 6, 40) * 2.0 + impulse(t, T1, 8, 45) * 0.9;
      const k = Ease.inOutSine(lt / 1.3);
      setCam(cam, [5 - 2 * k + imp * 0.5, 20 + imp * 0.4, 36 - 5 * k - 5 * pre * (1 - pump)], [0, 20.5, 0], { fov: 40 + 4 * pump - 2 * pre, shakeAmt: 0.12 + 0.45 * Math.max(0, imp), t });
      const P = postDefaults();
      P.bloom = [0.55 + 0.35 * ra * Math.exp(-(t - T0) * 2), 0.55, 0.95];
      P.dof = dofOn(cam, [0, 20, 2], 0.00008, 0.008);
      const fl = t < T0 ? 0 : Math.exp(-(t - T0) * 10);
      P.grade.flash = fl * 0.3; P.grade.flashColor = [1, 0.92, 0.75];
      P.grade.speed = t < T0 ? 0 : 0.45 * Math.exp(-(t - T0) * 2.2) + (t > T1 ? 0.25 * Math.exp(-(t - T1) * 3) : 0);
      P.grade.speedCenter = [0.5, 0.52];
      P.grade.radial = t < T0 ? 0 : 0.6 * Math.exp(-(t - T0) * 7);
      P.grade.radialCenter = [0.5, 0.45];
      P.grade.contrast = 1.1; P.grade.sat = 1.08; P.grade.gain = [1.04, 1.0, 0.95];
      P.grade.chroma = 0.0015 + 0.006 * fl;
      return P;
    },
  };
}

// ===================================================== S04 4.900-7.100 "no me diste algún defecto?"
export function S04(A) {
  const S = mkScene({ env: A.env, envIntensity: 0.55 });
  // la cámara mira hacia arriba desde abajo-delante; el sol queda detrás de la mano
  const camP = [-21, 17, 25], fist = [-6.0, 38, -3.0];
  const sunDir = new THREE.Vector3(fist[0] - camP[0], fist[1] - camP[1] + 8, fist[2] - camP[2]).normalize();
  const sky = makeSky({ top: '#2a66cc', horizon: '#a8d2f2', sunDir: sunDir.toArray(), cover: 0.44, cloudScale: 1.15, sunPower: 0.7, cloudShadow: '#8fa6c8', glow: 0.8 });
  S.add(sky);
  const sun = makeSunDisc(300);
  sun.position.copy(sunDir).multiplyScalar(2600);
  sun.material.color.setRGB(1.5, 1.4, 1.2);
  S.add(sun);
  addLights(S, {
    hemi: [0xa8ccff, 0x4a4038, 1.4],
    key: { color: 0xfff0d6, int: 2.6, pos: [-60, 40, 80], target: [0, 26, 0], box: 50 },
    rims: [{ color: 0xffe6b8, int: 3.0, pos: sunDir.clone().multiplyScalar(120).toArray(), target: [0, 28, 0] }],
  });
  const R = heroRig(A, S, { buff: 1 });
  // dedo índice estilo pixel (señalando al cielo)
  const finger = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.2, 1.3), new THREE.MeshStandardMaterial({ color: 0x2c2c2c, roughness: 0.85 }));
  finger.position.set(-0.5, -8.0, 0.6); finger.castShadow = true;
  R.hero.bones.armRL.add(finger);
  const sp = new Sparkles({ n: 16, seed: 5, center: [-4, 40, -2], radius: [8, 8, 8], size: [3, 8], intensity: 1.8, rate: 1.3 });
  S.add(sp.obj);
  const cam = mkCam(52);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const raise = track([[0, 0], [0.03, 0, 'outBackBig'], [0.32, 1]], lt);
      // "algún defecto?": el brazo se mueve de lado a lado (no, no, no)
      const wagOn = smoothstep(5.87, 5.95, t) * (1 - smoothstep(6.55, 6.8, t));
      const wag = Math.sin((t - 5.87) * Math.PI * 2 * 2.3) * 11 * wagOn;
      const tremble = noise1(t * 14, 3) * 0.8;
      R.hero.setPose({
        root: { r: [0, -30, 0] },
        spine: [-6 * raise, 0, -3 * raise],
        head: [-26 * raise, -10, 0],
        armR: [-20 - 158 * raise + tremble, 0, -10 + 4 * raise + wag], elbowR: 20 * (1 - raise) + 3,
        armL: [-8 + 10 * raise, 0, 16], elbowL: 25,
        legR: [0, 0, -5], legL: [0, 0, 5],
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: 'smug', blinkSeed: 4, closedMouth: 'smile' });
      sky.userData.update(t, cam);
      const hand = worldPos(R.hero.sockets.handR);
      sp.center = [hand.x, hand.y + 5, hand.z]; sp.update(t, raise);
      const k = Ease.inOutSine(lt / 2.2);
      setCam(cam, [camP[0] + 3 * k, camP[1] + 1 * k, camP[2] - 3 * k], [-5, 32 + 1 * k, -2], { fov: 48 - 4 * k, roll: -5 + 7 * k, shakeAmt: 0.16, t });
      const P = postDefaults();
      P.bloom = [0.45, 0.5, 1.1];
      P.grade.sat = 1.1; P.grade.contrast = 1.05; P.grade.vignette = 0.28;
      P.grade.flash = 0.25 * Math.exp(-lt * 9); P.grade.flashColor = [1, 1, 1];
      return P;
    },
  };
}

// ===================================================== S05 7.100-9.350 "Yo sufro tanto, por ser tan diferente"
export function S05(A) {
  const S = mkScene({ bg: 0x1a120e, fog: [0x1a120e, 160, 700], env: A.envWarm, envIntensity: 0.25 });
  S.add(setThroneRoom(A));
  addLights(S, {
    hemi: [0xffd8b0, 0x2a1a12, 0.9],
    key: { color: 0xffe0c0, int: 2.8, pos: [-40, 80, 90], target: [0, 20, 0], box: 60 },
    rims: [{ color: 0xffb070, int: 1.8, pos: [60, 40, -60], target: [0, 24, 0] }, { color: 0xb8c8ff, int: 1.0, pos: [-70, 40, -40], target: [0, 24, 0] }],
    points: [{ color: 0xffa050, int: 500, pos: [0, 70, -100], dist: 300 }],
  });
  const kp = [8, 0, -2];
  const king = makeKing();
  king.group.position.set(...kp);
  king.group.rotation.y = -18 * DEG;
  S.add(king.group);
  const R = heroRig(A, S, { buff: 0 });
  R.hero.group.position.set(-5.5, 0, 6);
  const tears = new Tears({ n: 70, seed: 11, eyes: [[-1.5, 5.3, 4.4], [1.5, 5.3, 4.4]], speed: 22, spread: 0.35, life: 0.5, size: 0.8 });
  R.hero.bones.head.add(tears.mesh);
  const dust = new Dust({ n: 70, box: [[-80, 0, -100], [80, 70, 30]], color: [1, 0.85, 0.6], intensity: 0.5 });
  S.add(dust.obj);
  const cam = mkCam(34);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const sob = Math.sin(t * 15) * 0.5 + 0.5;
      const sobBig = Math.abs(Math.sin(t * 6.2));
      const enter = track([[0, 0.4], [0.25, 1, 'outBack']], lt);
      R.hero.setPose({
        root: { r: [8, 62, 0], p: [0, -0.4 * sobBig, 0] },
        hips: [0, 0, 0],
        spine: [16 + 3 * sob, 0, 4],
        head: [-14 + 4 * sob, -58, -6 + 3 * Math.sin(t * 7)],
        armR: [-78 - 6 * sob, 10, -6], elbowR: 35 + 8 * sob,
        armL: [-96 + 5 * sob, -12, 10], elbowL: 22,
        legR: [12, 0, -3], legL: [-8, 0, 4], kneeR: 18, kneeL: 10,
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: 'sad', tears: 1, blinkSeed: 5, noBlink: true });
      tears.update(t, 1);
      // el rey, en shock, se echa hacia atrás con las manos arriba
      const jolt = spring(t, 7.12, 14, 5) * 6;
      king.setPose({
        root: { r: [0, 0, 0] },
        spine: [-10 - jolt * 0.5, 0, 3], head: [-12 - jolt, 14, 4 + 2 * Math.sin(t * 9)],
        armR: [-40 * enter, 0, -48 * enter], elbowR: 60 * enter,
        armL: [-30 * enter, 0, 42 * enter], elbowL: 50 * enter,
        legR: [-4, 0, -4], legL: [6, 0, 4],
      });
      king.cape.rotation.x = 0.12 + 0.04 * Math.sin(t * 2);
      king.setTime(t);
      dust.update(t);
      const k = Ease.inOutSine(clamp(lt / 1.9));
      const zoom = smoothstep(8.95, 9.35, t);
      const cp = [-3 + 2 * k - 2 * zoom, 25 + 1 * k + 2 * zoom, 50 - 8 * k - 13 * zoom * zoom];
      const tg = [0 - 4.5 * zoom, 24 + 4 * zoom, 0 + 4 * zoom];
      setCam(cam, cp, tg, { fov: 34 - 4 * zoom, shakeAmt: 0.15 + 0.2 * zoom, t });
      const P = postDefaults();
      P.dof = dofOn(cam, [-4, 28, 7], 0.00012, 0.01);
      P.bloom = [0.55, 0.5, 1.0];
      P.grade.gain = [1.04, 0.98, 0.92]; P.grade.sat = 1.04;
      P.grade.fade = smoothstep(9.1, 9.35, t) * 0.92; P.grade.fadeColor = [1.0, 0.62, 0.8];
      return P;
    },
  };
}

// ===================================================== S05b 9.350-10.200 llanto dramático (fondo rosa)
export function S05b(A) {
  const S = mkScene({ bg: 0xff7ab0, env: A.env, envIntensity: 0.45 });
  const bd = makeBackdrop({ colors: ['#b03a7a', '#ffc2dc', '#fff0f6'], center: [0.45, 0.55], bubbles: 1, rays: 0.25, size: [900, 560], z: -260 });
  S.add(bd);
  addLights(S, {
    hemi: [0xffe0f0, 0x804060, 0.9],
    key: { color: 0xfff0f6, int: 2.2, pos: [-30, 60, 80], target: [0, 28, 0], box: 30, shadow: false },
    rims: [{ color: 0xffb0d8, int: 1.3, pos: [50, 40, -40], target: [0, 28, 0] }],
  });
  const R = heroRig(A, S, { buff: 0 });
  const tears = new Tears({ n: 80, seed: 13, eyes: [[-1.5, 5.3, 4.4], [1.5, 5.3, 4.4]], speed: 24, spread: 0.4, life: 0.5, size: 0.6 });
  R.hero.bones.head.add(tears.mesh);
  const sp = new Sparkles({ n: 24, seed: 21, center: [0, 28, -10], radius: [26, 16, 6], size: [3, 8], intensity: 1.6, rate: 1.2, colors: [[1, 0.85, 0.95], [1, 1, 1]] });
  S.add(sp.obj);
  const cam = mkCam(30);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      bd.userData.uniforms.uTime.value = t;
      const wail = Math.abs(Math.sin(t * 7.5));
      R.hero.setPose({
        root: { r: [0, 8, 0] },
        spine: [6 + 3 * wail, 0, 0],
        head: [-10 - 8 * wail, 6 + 6 * Math.sin(t * 5), 8 * Math.sin(t * 6.3)],
        armR: [-60, 0, -30], elbowR: 110, armL: [-60, 0, 30], elbowL: 110,
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: 'sad', tears: 1, mouthOverride: wail > 0.35 ? 'open' : 'small', noBlink: true });
      tears.update(t, 1);
      sp.update(t, 1);
      const z = Ease.outExpo(clamp(lt / 0.3));
      setCam(cam, [-2, 28.5, 52 - 18 * z], [0, 28.2, 0], { fov: 32 - 4 * z, roll: 4 * Math.sin(t * 3), shakeAmt: 0.35, t, shakeFreq: 1.5 });
      const P = postDefaults();
      P.bloom = [0.4, 0.5, 1.1];
      P.grade.vignette = 0.45; P.grade.sat = 1.12;
      P.grade.fade = (1 - smoothstep(9.35, 9.5, t)) * 0.92; P.grade.fadeColor = [1.0, 0.62, 0.8];
      P.grade.flash = smoothstep(10.08, 10.2, t) * 0.8; P.grade.flashColor = [1, 1, 1];
      return P;
    },
  };
}

// ===================================================== S06 10.200-12.167 "Quiero ser feo" (mamado, hacha al hombro)
export function battlementsScene(A, { sunDir = [0.55, 0.45, -0.7], warm = 0 } = {}) {
  const sd = new THREE.Vector3(...sunDir).normalize();
  const S = mkScene({ env: A.env, envIntensity: 0.45 });
  const sky = makeSky({ top: warm ? '#3a6ac0' : '#2f6fd6', horizon: warm ? '#f2d2a8' : '#b4dbf6', sunDir: sd.toArray(), cover: 0.46, cloudScale: 1.2, sunPower: 0.8, cloudShadow: '#93a8c8' });
  S.add(sky);
  S.add(setBattlements(A));
  const L = addLights(S, {
    hemi: [0xb0d0ff, 0x5a4a3a, 1.25],
    key: { color: 0xfff0d8, int: 3.2, pos: sd.clone().multiplyScalar(160).toArray(), target: [0, 18, 0], box: 70, far: 500 },
    rims: [{ color: 0xd6e4ff, int: 1.2, pos: [-60, 40, -50], target: [0, 24, 0] }],
  });
  return { S, sky, L };
}

export function S06(A) {
  const { S, sky } = battlementsScene(A, { sunDir: [0.6, 0.5, 0.62] });
  const R = heroRig(A, S, { axe: true, buff: 1 });
  const sp = new Sparkles({ n: 16, seed: 31, center: [6, 24, 4], radius: [14, 12, 8], size: [2.5, 7], intensity: 1.6, rate: 1.0 });
  S.add(sp.obj);
  const cam = mkCam(36);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t, 1.2);
      const flex = track([[0, 0.25], [0.12, 0.25, 'outBackBig'], [0.4, 1]], lt);
      const pump = spring(t, 10.73, 16, 6) * 0.6 + spring(t, 11.1, 16, 6) * 0.4;
      // "feo": niega con la cabeza
      const noOn = smoothstep(11.38, 11.45, t) * (1 - smoothstep(11.95, 12.1, t));
      const no = Math.sin((t - 11.4) * Math.PI * 2 * 2.6) * 22 * noOn;
      R.hero.setPose({
        root: { r: [0, -20, 0] },
        hips: [0, 0, -2],
        spine: add3([-4, -4, -3], b.spine),
        head: add3([-8 + 3 * noOn, -12 + no, -4], b.head),
        ...AXE_SHOULDER,
        armL: [0, 90 * flex, 88 * flex, 'ZYX'], elbowL: 25 + (105 + 10 * pump) * flex,
        legR: [2, 0, -6], legL: [-3, 0, 6],
      });
      R.hero.setBuff(1 + 0.12 * pump);
      R.hero.setTime(t);
      axeOnShoulder(R, AXE_DIR_FRONT);
      faceAuto(R.face, t, { eyes: noOn > 0.3 ? 'closed' : 'smug', blinkSeed: 6, closedMouth: 'smile' });
      sky.userData.update(t, cam);
      sp.update(t, 0.6);
      const k = Ease.inOutSine(lt / 1.967);
      setCam(cam, [-16 + 8 * k, 19 + 1 * k, 44 - 5 * k], [1, 24, 0], { fov: 36, shakeAmt: 0.12, t });
      const P = postDefaults();
      P.dof = dofOn(cam, [0, 26, 3], 0.00008, 0.008);
      P.bloom = [0.5, 0.5, 1.0];
      P.grade.sat = 1.1;
      P.grade.flash = 0.55 * Math.exp(-lt * 10);
      return P;
    },
  };
}

// ===================================================== S07 12.167-14.500 "como toda la gente" (de espaldas, frente al demonio)
export function S07(A) {
  const S = mkScene({ bg: 0x1a1620, fog: [0x1a1620, 220, 900], env: A.env, envIntensity: 0.3 });
  S.add(setCourtyard(A, { wallZ: -11, height: 12, width: 22, wall: 'darkBricks', floorDepth: [-10, 4] }));
  addLights(S, {
    hemi: [0x8a98c8, 0x241c1c, 1.2],
    key: { color: 0xffd8a8, int: 3.0, pos: [-50, 80, 60], target: [0, 20, -40], box: 120, far: 700 },
    rims: [{ color: 0xffb070, int: 2.6, pos: [-40, 50, -160], target: [0, 26, 0] }, { color: 0xc8d4ff, int: 1.6, pos: [80, 40, -100], target: [0, 24, 0] }, { color: 0xffd8a0, int: 2.2, pos: [-30, 60, -60], target: [0, 26, 0] }],
  });
  const R = heroRig(A, S, { axe: true, buff: 1 });
  R.hero.group.rotation.y = Math.PI;
  const dp = [-6, 0, -82];
  const demon = makeDemon();
  demon.group.scale.setScalar(1.75);
  demon.group.position.set(...dp);
  S.add(demon.group);
  const dust = new Dust({ n: 80, box: [[-80, 0, -140], [80, 70, 20]], color: [1, 0.85, 0.7], intensity: 0.5 });
  S.add(dust.obj);
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t, 1.2);
      // gesto con la mano izquierda: "toda la gente"
      const g = track([[0, 0], [0.38, 0, 'outBack'], [0.72, 1, 'inOutSine'], [1.6, 1, 'inOutSine'], [2.33, 0.75]], lt);
      const sweep = track([[0, 0], [0.9, 0, 'inOutSine'], [1.5, 1]], lt);
      R.hero.setPose({
        root: { r: [0, 0, 0] },
        spine: add3([-3, 6 - 10 * sweep, 0], b.spine),
        head: add3([2, 10 - 22 * sweep, 0], b.head),
        ...AXE_SHOULDER,
        armL: [-25 * g - 10 * sweep * g, -10 * g, 12 + 96 * g + 6 * Math.sin(t * 5) * g], elbowL: 25 - 15 * g,
        legR: [2, 0, -6], legL: [-3, 0, 6],
      });
      R.hero.setTime(t);
      axeOnShoulder(R, AXE_DIR);
      faceAuto(R.face, t, { eyes: 'smug', blinkSeed: 7 });
      const growl = Math.sin(t * 2.3) * 2;
      demon.setPose({ root: {}, spine: [6 + growl, 0, 0], head: [10 + growl, -4, 0], armR: [-25, 0, -18], elbowR: 30, armL: [-25, 0, 18], elbowL: 30, legR: [0, 0, -6], legL: [0, 0, 6] });
      demon.setTime(t);
      dust.update(t);
      const k = Ease.inOutSine(lt / 2.333);
      setCam(cam, [-12 + 2 * k, 40 - 1 * k, 54 - 4 * k], [-4, 26, -50], { fov: 42, shakeAmt: 0.12, t });
      const P = postDefaults();
      P.dof = dofOn(cam, [0, 26, -4], 0.00003, 0.006);
      P.bloom = [0.55, 0.5, 1.0];
      P.grade.gain = [1.03, 0.99, 0.95];
      return P;
    },
  };
}

// ===================================================== S08 14.500-16.367 "Soy tan hermoso, ya lo ven" (primer plano)
export function S08(A) {
  const { S, sky } = battlementsScene(A, { sunDir: [-0.5, 0.35, -0.8], warm: 1 });
  const R = heroRig(A, S, { axe: true, buff: 1 });
  const sp = new Sparkles({ n: 30, seed: 41, center: [0, 29, 2], radius: [14, 10, 8], size: [2.5, 7], intensity: 1.6, rate: 1.0 });
  S.add(sp.obj);
  const star = new Sparkles({ n: 1, seed: 3, center: [0, 0, 0], radius: [0, 0, 0], size: [22, 22], intensity: 3.0, rate: 0.0001 });
  S.add(star.obj);
  const cam = mkCam(28);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t, 1.0);
      const sway = Math.sin((t - 14.5) * 2.4);
      const yaLoVen = smoothstep(15.62, 15.75, t);
      R.hero.setPose({
        root: { r: [0, -4, 0] },
        spine: add3([-2, 0, 2 * sway], b.spine),
        head: add3([-6 - 6 * yaLoVen, 5 * sway - 4 * yaLoVen, 5 * sway + 10 * yaLoVen], b.head),
        ...AXE_SHOULDER,
        armL: [-6, 0, 14], elbowL: 12,
      });
      R.hero.setTime(t);
      axeOnShoulder(R, AXE_DIR_FRONT);
      const eyes = t < 15.62 ? 'smug' : (t > 16.0 && t < 16.2 ? 'wink' : 'happy');
      faceAuto(R.face, t, { eyes, blinkSeed: 8, closedMouth: 'smile' });
      sky.userData.update(t, cam);
      sp.update(t, 0.5 + 0.5 * yaLoVen);
      // estrellita del guiño
      const head = worldPos(R.hero.sockets.headTop);
      const tw = t - 16.0;
      const ta = tw > 0 ? Math.exp(-tw * 4) * smoothstep(0, 0.05, tw) : 0;
      star.center = [head.x + 5.5, head.y - 1.5, head.z + 6];
      star.parts[0].sz = 22 * ta + 0.01; star.parts[0].ph = 0.5; star.update(0, ta > 0.01 ? 1 : 0);
      const k = Ease.inOutSine(lt / 1.867);
      setCam(cam, [-6 + 3 * k, 27 + 0.5 * k, 34 - 6 * k], [0, 28, 0], { fov: 28, shakeAmt: 0.08, t });
      const P = postDefaults();
      P.dof = dofOn(cam, [0, 28.5, 3], 0.00022, 0.014);
      P.bloom = [0.55, 0.55, 1.0];
      P.grade.gain = [1.05, 1.0, 0.94]; P.grade.sat = 1.08;
      return P;
    },
  };
}

// ===================================================== S09 16.367-18.167 "Soy tan precioso, yo lo sé" (hacha al sol + destello)
export function S09(A) {
  const camP = [10, 6, 28];
  const sunDir = new THREE.Vector3(-0.35, 0.86, -0.37).normalize();
  const S = mkScene({ env: A.env, envIntensity: 0.55 });
  const sky = makeSky({ top: '#2a6ad2', horizon: '#a8d4f4', sunDir: sunDir.toArray(), cover: 0.47, cloudScale: 1.1, sunPower: 0.8, cloudShadow: '#90a8cc' });
  S.add(sky);
  const sun = makeSunDisc(300);
  sun.position.copy(sunDir).multiplyScalar(2600);
  sun.material.color.setRGB(1.5, 1.4, 1.2);
  S.add(sun);
  const L = addLights(S, {
    hemi: [0xb0d4ff, 0x504030, 1.3],
    key: { color: 0xfff0d6, int: 2.8, pos: [50, 40, 80], target: [0, 26, 0], box: 60 },
    rims: [{ color: 0xffe6b8, int: 3.2, pos: sunDir.clone().multiplyScalar(120).toArray(), target: [0, 30, 0] }],
    points: [{ color: 0xffd060, int: 0, pos: [0, 60, 0], dist: 200, decay: 1.2 }],
  });
  const glow = L.points[0];
  const R = heroRig(A, S, { axe: true, buff: 1 });
  const flare = makeGlowSprite([1, 0.85, 0.4], 60, 1.0);
  S.add(flare);
  const rays = makeRayBurst({ rays: 40, inner: 3, outer: 260, color: [1, 0.85, 0.35], intensity: 1.0 });
  S.add(rays);
  const sp = new Sparkles({ n: 30, seed: 51, center: [0, 60, 0], radius: [18, 18, 18], size: [3, 9], intensity: 2.0, rate: 1.4 });
  S.add(sp.obj);
  const cam = mkCam(50);
  const qRoot = new THREE.Quaternion();
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const raise = track([[0, 0], [0.05, 0, 'outBack'], [0.55, 1]], lt);
      const shine = smoothstep(17.45, 18.0, t);
      R.hero.setPose({
        root: { r: [0, -35, 0] },
        spine: [-6 * raise, 0, 4 * raise],
        head: [-26 * raise, -10, 0],
        armR: [-57 - 118 * raise, 0, -27 + 22 * raise], elbowR: 125 * (1 - raise) + 6,
        armL: [-6, 0, 16], elbowL: 20,
      });
      R.hero.setTime(t);
      // el hacha pasa del hombro a apuntar al cielo
      const d0 = new THREE.Vector3(...AXE_DIR), d1 = new THREE.Vector3(-0.05, 1, 0.15);
      const d = d0.clone().lerp(d1, Ease.inOutSine(raise)).normalize();
      aimInChar(R.axe, R.hero, d.toArray(), [0, 0.2, 1]);
      faceAuto(R.face, t, { eyes: shine > 0.2 ? 'happy' : 'smug', blinkSeed: 9, closedMouth: 'smile', eyeGlow: 0.6 * shine });
      sky.userData.update(t, cam);
      // la cabeza del hacha (aprox. a 2/3 del mango)
      const hand = worldPos(R.hero.sockets.handR);
      R.hero.bones.root.getWorldQuaternion(qRoot);
      const headP = hand.clone().addScaledVector(d.clone().applyQuaternion(qRoot), 34);
      const glint = Math.exp(-Math.max(0, t - 16.87) * 5) * smoothstep(16.82, 16.9, t);
      flare.position.copy(headP);
      flare.material.opacity = Math.min(1, 0.4 * glint + 1.2 * shine);
      flare.scale.setScalar(30 + 60 * glint + 200 * shine);
      rays.position.copy(headP); rays.lookAt(cam.position);
      rays.scale.setScalar(0.4 + 0.9 * shine); rays.rotateZ(t * 0.8);
      rays.material.color.setRGB(1.4 * shine, 1.1 * shine, 0.45 * shine);
      glow.position.copy(headP); glow.intensity = 1500 * shine + 200 * glint;
      sp.center = [headP.x, headP.y, headP.z]; sp.update(t, 0.3 + glint + shine);
      const k = Ease.inOutSine(lt / 1.8);
      setCam(cam, [camP[0] - 3 * k, camP[1] + 1 * k, camP[2] - 2 * k], [-1, 36 + 6 * raise, -2], { fov: 50 - 4 * k, roll: 6 - 6 * k, shakeAmt: 0.15 + 0.4 * shine, t });
      const P = postDefaults();
      P.bloom = [0.45 + 1.2 * shine, 0.55 + 0.2 * shine, 1.1 - 0.4 * shine];
      P.grade.sat = 1.1 + 0.2 * shine;
      P.grade.flash = 0.95 * Math.pow(shine, 1.6) * (1 - 0.15 * Math.sin(t * 40)); P.grade.flashColor = [1.0, 0.86, 0.25];
      P.grade.gain = [1.0 + 0.1 * shine, 1.0, 1.0 - 0.3 * shine];
      P.grade.speed = 0.35 * shine; P.grade.speedCenter = [0.5, 0.75]; P.grade.speedColor = [1, 0.9, 0.5];
      return P;
    },
  };
}
