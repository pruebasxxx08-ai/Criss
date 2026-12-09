// Tomas 10-18: "Soy primoroso..." hasta "...gordolfo gelatino"
import * as THREE from 'three';
import { mkScene, mkCam, setCam, worldPos, heroRig, breath, add3, faceAuto, postDefaults,
  dofOn, faceYaw, DEG, track, impulse, clamp, smoothstep } from './shotkit.js';
import { addLights, setCourtyard, setTown, setTowerTop, setRubble, makeKnight, makeBackdrop, makeCloudSea } from './sets.js';
import { makeSky, makeSunDisc, makeFireball } from './world.js';
import { Sparkles, Embers, makeRayBurst, makeGlowSprite, Dust } from './fx.js';
import { heartTexture } from './textures.js';
import { Ease, spring, noise1 } from './util.js';

function heartSprite() {
  const t = heartTexture(64);
  t.minFilter = THREE.NearestFilter;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(1.6, 0.45, 0.6) }));
  s.renderOrder = 6;
  return s;
}

// ===================================================== S10 18.167-19.267 "Soy primoroso" (perfil con armadura dorada)
export function S10(A) {
  const S = mkScene({ bg: 0x0d1220, fog: [0x0d1220, 90, 420], env: A.env, envIntensity: 0.25 });
  S.add(setRubble(A));
  addLights(S, {
    hemi: [0x5a6a98, 0x1a1410, 0.8],
    key: { color: 0xffe2b8, int: 3.0, pos: [-70, 60, 50], target: [0, 24, 0], box: 60 },
    rims: [{ color: 0xa8c0ff, int: 1.8, pos: [60, 40, -50], target: [0, 26, 0] }, { color: 0xffc070, int: 1.4, pos: [40, 20, 60], target: [0, 26, 0] }],
  });
  const R = heroRig(A, S, { armor: true, buff: 1 });
  R.hero.group.rotation.y = -25 * DEG;
  const knight = makeKnight();
  const kp = [-12, -3, 12];
  knight.group.position.set(...kp);
  knight.group.rotation.y = faceYaw(kp, [0, 0, 0]) * DEG;
  S.add(knight.group);
  const dust = new Dust({ n: 60, box: [[-60, 0, -60], [40, 50, 30]], color: [0.85, 0.9, 1], intensity: 0.5 });
  S.add(dust.obj);
  const cam = mkCam(32);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t);
      R.hero.setPose({
        root: { r: [0, 0, 0] },
        spine: add3([6, -4, 0], b.spine),
        head: add3([18 + 3 * Math.sin(t * 1.5), -12, -6], b.head),
        armR: [-8, 0, -10], elbowR: 15, armL: [-8, 0, 10], elbowL: 15,
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: 'smug', blinkSeed: 10, closedMouth: 'smile' });
      knight.setPose({ root: {}, spine: [-4, 0, 0], head: [-22, 6, 0], armR: [-20, 0, -6], elbowR: 20, armL: [-15, 0, 8], elbowL: 15 });
      knight.setTime(t);
      dust.update(t);
      const k = Ease.inOutSine(lt / 1.1);
      setCam(cam, [4 - 2 * k, 27 + 0.3 * k, 34 - 3 * k], [-4, 26, 0], { fov: 32, shakeAmt: 0.08, t });
      const P = postDefaults();
      P.dof = dofOn(cam, [-1, 28.5, 2], 0.00025, 0.016);
      P.bloom = [0.55, 0.5, 1.0];
      P.grade.gain = [1.02, 1.0, 1.02];
      return P;
    },
  };
}

// ===================================================== S11 19.267-20.100 "Bello" / "Lindo"
export function S11(A) {
  const S = mkScene({ bg: 0x8aa8c8, fog: [0x8aa8c8, 160, 600], env: A.env, envIntensity: 0.45 });
  S.add(setCourtyard(A, { wallZ: -6, height: 12, width: 18, wall: 'stoneBricks', pillar: 'smoothStone', lanterns: false }));
  addLights(S, {
    hemi: [0xd0e4ff, 0x5a4a3a, 1.3],
    key: { color: 0xfff2dc, int: 3.0, pos: [-50, 80, 80], target: [0, 24, 0], box: 60 },
    rims: [{ color: 0xffe8c0, int: 1.6, pos: [60, 40, -50], target: [0, 26, 0] }],
  });
  const R = heroRig(A, S, { armor: true, buff: 1 });
  const knight = makeKnight();
  knight.group.position.set(-26, 0, -30);
  knight.group.rotation.y = 35 * DEG;
  S.add(knight.group);
  const sp = new Sparkles({ n: 26, seed: 61, center: [0, 30, 4], radius: [14, 10, 6], size: [2.5, 7], intensity: 1.8, rate: 1.3 });
  S.add(sp.obj);
  const heart = heartSprite();
  S.add(heart);
  const cam = mkCam(30);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t);
      const lindo = smoothstep(19.52, 19.62, t);
      const pop = spring(t, 19.57, 14, 6);
      R.hero.setPose({
        root: { r: [0, -16, 0] },
        spine: add3([-2, 0, 3 * lindo], b.spine),
        head: add3([-6 - 3 * lindo + 4 * pop, -8 + 10 * lindo, -4 + 14 * lindo], b.head),
        armR: [-8, 0, -10], elbowR: 15, armL: [-8, 0, 10], elbowL: 15,
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: lindo > 0.5 ? 'happy' : 'smug', blinkSeed: 11, closedMouth: 'smile', noBlink: true });
      knight.setPose({ root: {}, head: [0, 10, 0], armR: [-5, 0, -6], armL: [-5, 0, 6] });
      sp.update(t, 0.3 + 0.9 * lindo);
      const head = worldPos(R.hero.sockets.headTop);
      const ht = t - 19.6;
      const ha = ht > 0 ? clamp(ht / 0.08) * (1 - smoothstep(0.35, 0.5, ht)) : 0;
      heart.position.set(head.x + 6 + 2 * ht, head.y + 1 + 10 * ht, head.z + 3);
      const hs = 4.5 * Ease.outBack(clamp(ht / 0.18));
      heart.scale.set(hs, hs, 1);
      heart.material.opacity = ha;
      heart.visible = ha > 0.01;
      const k = Ease.inOutSine(lt / 0.833);
      setCam(cam, [9 - 2 * k, 26 + 0.5 * k, 34 - 3 * k], [0.5, 26.5, 0], { fov: 30, shakeAmt: 0.06, t });
      const P = postDefaults();
      P.dof = dofOn(cam, [0, 28, 3], 0.00022, 0.014);
      P.bloom = [0.5, 0.5, 1.0];
      P.grade.sat = 1.08; P.grade.gain = [1.03, 1.0, 0.97];
      return P;
    },
  };
}

// ===================================================== S12 20.100-21.900 "Soy gracioso" (manos juntas, reverencia)
export function S12(A) {
  const S = mkScene({ bg: 0x101420, fog: [0x101420, 120, 500], env: A.env, envIntensity: 0.3 });
  S.add(setCourtyard(A, { wallZ: -6, height: 12, width: 18, wall: 'darkBricks', lanterns: true }));
  const L = addLights(S, {
    hemi: [0x6070a0, 0x201810, 0.75],
    key: { color: 0xffe6c4, int: 3.4, pos: [-20, 100, 50], target: [0, 22, 0], box: 50 },
    rims: [{ color: 0xffc880, int: 2.0, pos: [60, 40, -50], target: [0, 24, 0] }, { color: 0x9cb4ff, int: 1.2, pos: [-60, 30, -50], target: [0, 24, 0] }],
  });
  const R = heroRig(A, S, { armor: true, buff: 1 });
  const rays = makeRayBurst({ rays: 24, inner: 2, outer: 220, color: [1, 0.85, 0.55], intensity: 0.18 });
  rays.position.set(0, 70, -120);
  S.add(rays);
  const sp = new Sparkles({ n: 30, seed: 71, center: [0, 26, 0], radius: [18, 14, 8], size: [2, 6], intensity: 1.5, rate: 0.9, drift: [0, 2, 0] });
  S.add(sp.obj);
  const cam = mkCam(34);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t, 0.8);
      const pray = track([[0, 0.6], [0.12, 1, 'outBack']], lt);
      const bow = track([[0, 0], [0.25, 0, 'inOutSine'], [0.6, 1, 'inOutSine'], [1.25, 1, 'inOutSine'], [1.7, 0.2]], lt);
      R.hero.setPose({
        root: { r: [0, 12, 0] },
        spine: add3([4 + 14 * bow, 0, 0], b.spine),
        head: add3([6 + 18 * bow, 0, 6 * Math.sin(t * 1.3)], b.head),
        armR: [-22 * pray - 6 * bow, -24 * pray, 30 * pray], elbowR: 92 * pray,
        armL: [-22 * pray - 6 * bow, 24 * pray, -30 * pray], elbowL: 92 * pray,
        legR: [2, 0, -3], legL: [-2, 0, 3],
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: bow > 0.4 ? 'closed' : 'smug', blinkSeed: 12, closedMouth: 'smile', noBlink: true });
      rays.rotation.z = t * 0.15;
      sp.update(t, 0.8);
      const k = Ease.inOutSine(lt / 1.8);
      setCam(cam, [-12 + 5 * k, 25 + 1 * k, 54 - 7 * k], [0, 23.5, 0], { fov: 34, shakeAmt: 0.06, t });
      const P = postDefaults();
      P.dof = dofOn(cam, [0, 25, 3], 0.00014, 0.012);
      P.bloom = [0.55, 0.55, 1.0];
      P.grade.gain = [1.04, 1.0, 0.95];
      return P;
    },
  };
}

// ===================================================== S13 21.900-23.633 "Soy exquisito, yo lo sé" (sol en la mano)
export function S13(A) {
  const S = mkScene({ bg: 0x5a3a2a, fog: [0x8a5a3a, 200, 800], env: A.envWarm, envIntensity: 0.35 });
  const sky = makeSky({ top: '#3a3a6a', horizon: '#f0a060', sunDir: [0.2, 0.08, -1], cover: 0.5, cloudScale: 1.4, sunPower: 0.6, cloudColor: '#ffd0a0', cloudShadow: '#8a5a6a' });
  S.add(sky);
  const town = setTown(A);
  S.add(town);
  addLights(S, {
    hemi: [0xffc8a0, 0x302018, 0.8],
    key: { color: 0xffd0a0, int: 2.0, pos: [-60, 50, 70], target: [0, 24, 0], box: 70 },
    rims: [{ color: 0xff9a50, int: 1.6, pos: [60, 30, -60], target: [0, 24, 0] }],
  });
  const R = heroRig(A, S, { armor: true, buff: 1 });
  const fire = makeFireball(7);
  S.add(fire);
  const embers = new Embers({ n: 120, seed: 5, box: [[-50, 0, -50], [50, 20, 40]], rise: 30, intensity: 2.2 });
  S.add(embers.sys ? embers.sys.points : embers.obj);
  const cam = mkCam(42);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t);
      const up = track([[0, 0.7], [0.15, 1, 'outBack']], lt);
      const grow = Ease.outElastic(clamp((t - 22.77) / 0.7));
      const pump = spring(t, 22.77, 15, 6);
      R.hero.setPose({
        root: { r: [0, 24, 0] },
        spine: add3([-6, 0, 4], b.spine),
        head: add3([-22 - 6 * grow, -14, 0], b.head),
        armR: [-172 * up, 0, -8 + 3 * pump], elbowR: 6,
        armL: [-30, 0, 30], elbowL: 70,
        legR: [4, 0, -6], legL: [-4, 0, 6],
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: 'smug', blinkSeed: 13, closedMouth: 'smile', eyeGlow: 0.25 });
      const hand = worldPos(R.hero.sockets.handR);
      const s = 0.6 + 0.9 * grow + 0.12 * pump;
      fire.position.set(hand.x, hand.y + 4 + 9 * s, hand.z);
      fire.userData.update(t, s, 0.75);
      fire.userData.light.intensity = 900 * s;
      fire.userData.corona.material.color.setRGB(1.3, 1.0, 0.7);
      embers.update(t, 1);
      sky.userData.update(t, cam);
      const imp = impulse(t, 22.77, 7, 35);
      const k = Ease.inOutSine(lt / 1.733);
      setCam(cam, [-22 + 6 * k, 14 + 2 * k, 52 - 6 * k], [0, 34 + 4 * grow, 0], { fov: 44 + 4 * grow, shakeAmt: 0.12 + 0.6 * Math.max(0, imp), t });
      const P = postDefaults();
      P.bloom = [0.55 + 0.25 * grow, 0.6, 1.0];
      P.grade.gain = [1.06, 0.98, 0.9]; P.grade.sat = 1.1;
      P.grade.flash = 0.25 * Math.max(0, imp); P.grade.flashColor = [1, 0.8, 0.5];
      return P;
    },
  };
}

// ===================================================== S14 23.633-24.767 "Soy tan bonito" (doble bíceps)
export function S14(A) {
  const sunDir = new THREE.Vector3(0.5, 0.35, -0.8).normalize();
  const S = mkScene({ env: A.env, envIntensity: 0.45 });
  const sky = makeSky({ top: '#4a78c8', horizon: '#ffd6a8', sunDir: sunDir.toArray(), cover: 0.42, cloudScale: 1.0, sunPower: 0.9, cloudColor: '#fff4e8', cloudShadow: '#a890b0' });
  S.add(sky);
  addLights(S, {
    hemi: [0xd0dcff, 0x6a5040, 1.2],
    key: { color: 0xffecd0, int: 2.6, pos: [70, 60, 60], target: [0, 24, 0], box: 50 },
    rims: [{ color: 0xffd8a0, int: 2.2, pos: sunDir.clone().multiplyScalar(100).toArray(), target: [0, 26, 0] }],
  });
  const R = heroRig(A, S, { armor: true, buff: 1.1 });
  const sp = new Sparkles({ n: 24, seed: 81, center: [0, 30, 0], radius: [20, 10, 8], size: [3, 8], intensity: 1.8, rate: 1.2 });
  S.add(sp.obj);
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t, 1.2);
      const flex = track([[0, 0.5], [0.12, 1, 'outBackBig']], lt);
      const pump = spring(t, 24.07, 15, 5);
      R.hero.setPose({
        root: { r: [0, -18, 0] },
        spine: add3([-4 - 4 * pump, 0, 0], b.spine),
        head: add3([-6 - 3 * pump, 8, 5], b.head),
        armR: [0, -90 * flex, -90 * flex, 'ZYX'], elbowR: 30 + (85 + 18 * pump) * flex,
        armL: [0, 90 * flex, 90 * flex, 'ZYX'], elbowL: 30 + (85 + 18 * pump) * flex,
        legR: [0, 0, -8], legL: [0, 0, 8],
      });
      R.hero.setBuff(1.1 + 0.15 * Math.max(0, pump));
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: 'smug', blinkSeed: 14, closedMouth: 'smile' });
      sky.userData.update(t, cam);
      sp.update(t, 0.6 + 0.5 * Math.abs(pump));
      const k = Ease.inOutSine(lt / 1.133);
      const imp = impulse(t, 24.07, 8, 40);
      setCam(cam, [14 - 4 * k, 20 + 1 * k, 46 - 5 * k], [0, 26, 0], { fov: 38 - 3 * k, roll: 3, shakeAmt: 0.1 + 0.4 * Math.max(0, imp), t });
      const P = postDefaults();
      P.bloom = [0.55, 0.55, 1.0];
      P.grade.sat = 1.1; P.grade.gain = [1.05, 1.0, 0.95];
      P.grade.speed = 0.25 * Math.max(0, imp); P.grade.speedCenter = [0.5, 0.55];
      return P;
    },
  };
}

// ===================================================== S15 24.767-25.533 "miren bien" (de espaldas en la torre, sol gigante)
export function S15(A) {
  const sunDir = new THREE.Vector3(0.12, 0.85, -1).normalize();
  const S = mkScene({ env: A.envWarm, envIntensity: 0.3, fog: [0xffd8a0, 300, 1600] });
  const sky = makeSky({ top: '#4a6ab8', horizon: '#ffd09a', bottom: '#ffd8b0', sunDir: sunDir.toArray(), cover: 0.55, cloudScale: 1.2, sunPower: 0.7, cloudColor: '#ffe8cc', cloudShadow: '#c89aa0' });
  S.add(sky);
  const sun = makeFireball(160);
  sun.position.copy(sunDir).multiplyScalar(1500);
  S.add(sun);
  S.add(setTowerTop(A));
  S.add(makeCloudSea({ n: 70, seed: 4, y: -260, spread: 1400, color: '#fff2e0', shadow: '#d8a8b0' }));
  addLights(S, {
    hemi: [0xffe0c0, 0x6a4a40, 1.0],
    key: { color: 0xffd8a0, int: 3.0, pos: sunDir.clone().multiplyScalar(200).toArray(), target: [0, 20, 0], box: 50 },
    rims: [{ color: 0xc8d0ff, int: 0.8, pos: [0, 40, 80], target: [0, 24, 0] }],
  });
  const R = heroRig(A, S, { armor: true, buff: 1 });
  R.hero.group.rotation.y = Math.PI;
  const cam = mkCam(48);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      const spread = track([[0, 0.3], [0.1, 1, 'outBack']], lt);
      const v = track([[0, 0], [0.24, 0, 'outBack'], [0.36, 1]], lt);
      R.hero.setPose({
        root: { r: [0, 0, 0] },
        spine: [-8, 0, 0], head: [-18, 0, 0],
        armR: [-30 * v, 0, -70 * spread - 60 * v], elbowR: 8,
        armL: [-30 * v, 0, 70 * spread + 60 * v], elbowL: 8,
        legR: [0, 0, -10], legL: [0, 0, 10],
      });
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: 'smug', blinkSeed: 15 });
      sun.userData.update(t, 1, 0.9);
      sun.userData.light.intensity = 0;
      sky.userData.update(t, cam);
      const k = Ease.inOutSine(lt / 0.766);
      setCam(cam, [6 - 4 * k, -4 + 3 * k, 50 - 6 * k], [0, 46, -40], { fov: 50 - 3 * k, shakeAmt: 0.1, t });
      const P = postDefaults();
      P.bloom = [0.8, 0.7, 1.0];
      P.grade.gain = [1.06, 0.98, 0.9]; P.grade.sat = 1.08; P.grade.vignette = 0.35;
      return P;
    },
  };
}

// ===================================================== S16 25.533-26.667 "Y soy muy fino" (primer plano, golpes rojos)
export function S16(A) {
  const S = mkScene({ bg: 0x6a4020, env: A.envWarm, envIntensity: 0.3 });
  const bd = makeBackdrop({ colors: ['#5a2810', '#ffb860', '#fff0c0'], center: [0.65, 0.7], size: [900, 560], z: -200, rays: 0.15 });
  S.add(bd);
  addLights(S, {
    hemi: [0xffe0b0, 0x402010, 1.0],
    key: { color: 0xffe4c0, int: 3.0, pos: [-40, 60, 70], target: [0, 28, 0], box: 30 },
    rims: [{ color: 0xffb060, int: 2.4, pos: [50, 40, -40], target: [0, 28, 0] }],
  });
  const R = heroRig(A, S, { armor: true, buff: 1 });
  const cam = mkCam(26);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      bd.userData.uniforms.uTime.value = t;
      const b = breath(t);
      const hit1 = Math.exp(-Math.max(0, t - 25.6) * 13) * (t > 25.6 ? 1 : 0);
      const hit2 = Math.exp(-Math.max(0, t - 26.1) * 13) * (t > 26.1 ? 1 : 0);
      const hit = Math.max(hit1, hit2);
      const knock = impulse(t, 25.6, 9, 30) + impulse(t, 26.1, 9, 30);
      R.hero.setPose({
        root: { r: [0, 20, 0] },
        spine: add3([-2, 0, 0], b.spine),
        head: add3([-6 + 4 * knock, -10 + 6 * knock, 4 + 3 * knock], b.head),
        armR: [-6, 0, -10], elbowR: 12, armL: [-6, 0, 10], elbowL: 12,
      });
      R.hero.setHurt(0.42 * hit);
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: hit > 0.4 ? 'closed' : 'smug', blinkSeed: 16, closedMouth: 'smile', blood: t > 25.62 ? 1 : 0, noBlink: true });
      const k = Ease.inOutSine(lt / 1.133);
      setCam(cam, [-8 + 3 * k, 27.5, 30 - 5 * k], [0, 28.3, 0], { fov: 26, shakeAmt: 0.08 + 0.5 * Math.abs(knock), t });
      const P = postDefaults();
      P.dof = dofOn(cam, [0, 28.5, 3], 0.0002, 0.012);
      P.bloom = [0.55, 0.55, 1.0];
      P.grade.gain = [1.06, 0.98, 0.9];
      P.grade.chroma = 0.0012 + 0.008 * hit;
      return P;
    },
  };
}

// ===================================================== S17 26.667-27.567 "Soy gordolfo" (ojo en primerísimo plano)
export function S17(A) {
  const S = mkScene({ bg: 0x3a2010, env: A.envWarm, envIntensity: 0.3 });
  const bd = makeBackdrop({ colors: ['#3a1808', '#d08040', '#ffe0a0'], center: [0.5, 0.5], size: [900, 560], z: -200 });
  S.add(bd);
  addLights(S, {
    hemi: [0xffd8a8, 0x301808, 0.9],
    key: { color: 0xffe0b8, int: 2.6, pos: [-30, 50, 70], target: [0, 29, 0], box: 30 },
    rims: [{ color: 0xffa050, int: 2.0, pos: [50, 40, -40], target: [0, 29, 0] }],
  });
  const R = heroRig(A, S, { armor: true, buff: 1 });
  const glint = makeGlowSprite([1, 0.85, 0.5], 6, 1.2);
  S.add(glint);
  const cam = mkCam(30);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      R.hero.setPose({ root: { r: [0, 8, 0] }, head: [-3, -4, 0], armR: [-6, 0, -10], armL: [-6, 0, 10] });
      R.hero.setTime(t);
      const g = 0.35 + 0.55 * smoothstep(26.85, 27.3, t);
      faceAuto(R.face, t, { eyes: 'smug', noBlink: true, closedMouth: 'smile', eyeGlow: g, eyeColor: [255, 220, 150], blood: 1 });
      R.hero.group.updateMatrixWorld(true);
      const eye = new THREE.Vector3(1.5, 5.9, 4.6);
      R.hero.bones.head.localToWorld(eye);
      glint.position.copy(eye).add(new THREE.Vector3(0.2, 0.2, 0.6));
      glint.material.opacity = 0.12 + 0.15 * g;
      glint.scale.setScalar(4 + 3 * g + 0.5 * Math.sin(t * 9));
      const k = Ease.inOutSine(lt / 0.9);
      const dist = 22 - 9 * k;
      setCam(cam, [eye.x - 2.5 + 1.5 * k, eye.y + 0.3, eye.z + dist], [eye.x - 0.6, eye.y - 0.4, eye.z], { fov: 30, shakeAmt: 0.05, t, roll: -4 });
      const P = postDefaults();
      P.dof = dofOn(cam, [eye.x, eye.y, eye.z], 0.0004, 0.014);
      P.bloom = [0.5, 0.5, 1.05];
      P.grade.gain = [1.06, 0.97, 0.88]; P.grade.vignette = 0.5;
      return P;
    },
  };
}

// ===================================================== S18 27.567-28.800 "gelatino" (tiembla como gelatina, destello y fundido)
export function S18(A) {
  const S = mkScene({ bg: 0x7a4a18, env: A.envWarm, envIntensity: 0.35 });
  const bd = makeBackdrop({ colors: ['#3a1808', '#c87a30', '#ffd890'], center: [0.5, 0.62], size: [900, 560], z: -220, rays: 0.3 });
  S.add(bd);
  addLights(S, {
    hemi: [0xffe0b0, 0x402010, 1.1],
    key: { color: 0xffe8c8, int: 3.0, pos: [-40, 70, 80], target: [0, 22, 0], box: 40 },
    rims: [{ color: 0xffc070, int: 2.4, pos: [50, 40, -40], target: [0, 24, 0] }],
  });
  const R = heroRig(A, S, { armor: true, buff: 1 });
  const sp = new Sparkles({ n: 30, seed: 91, center: [0, 22, 0], radius: [22, 18, 8], size: [3, 9], intensity: 2.0, rate: 1.4 });
  S.add(sp.obj);
  const cam = mkCam(36);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      bd.userData.uniforms.uTime.value = t;
      const T = 27.57;
      const jig = t < T ? 0 : Math.exp(-(t - T) * 0.9);
      const wob = Math.sin((t - T) * 26) * jig;
      const sq = 0.12 * wob;
      R.hero.setPose({
        root: { r: [0, -10 + 6 * Math.sin(t * 9) * jig, 0] },
        spine: [-4 + 6 * wob, 0, 5 * Math.sin(t * 13) * jig],
        head: [-8 - 6 * wob, 10 * Math.sin(t * 11) * jig, 8 * Math.sin(t * 15) * jig],
        armR: [-20 + 15 * wob, 0, -40 - 20 * wob], elbowR: 40 + 30 * wob,
        armL: [-20 - 15 * wob, 0, 40 + 20 * wob], elbowL: 40 - 30 * wob,
        legR: [0, 0, -6], legL: [0, 0, 6],
        scale: [1 + sq, 1 - sq, 1 + sq],
      });
      R.hero.setWobble(1.6 * jig);
      R.hero.setTime(t);
      faceAuto(R.face, t, { eyes: t > 28.0 ? 'happy' : 'smug', blinkSeed: 18, closedMouth: 'grin', noBlink: true });
      sp.update(t, 1);
      const k = Ease.inOutSine(clamp(lt / 1.23));
      setCam(cam, [-6 + 3 * k, 22 + 1 * k, 50 - 10 * k], [0, 21 + 1 * k, 0], { fov: 36, shakeAmt: 0.15 + 0.3 * jig, t, shakeFreq: 1.4 });
      const P = postDefaults();
      P.bloom = [0.45, 0.5, 1.05];
      P.grade.gain = [1.04, 0.98, 0.92]; P.grade.sat = 1.08;
      const fl = smoothstep(28.0, 28.2, t) * (1 - smoothstep(28.25, 28.5, t));
      P.grade.flash = 0.85 * fl; P.grade.flashColor = [1, 0.9, 0.6];
      P.grade.fade = smoothstep(28.35, 28.78, t); P.grade.fadeColor = [0, 0, 0];
      return P;
    },
  };
}
