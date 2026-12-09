// Meme navideño, tomas 10-18: la explosión de alegría (entra el piano 17.21, la batería 21.22, la voz rápida 24.58).
import * as THREE from 'three';
import { mkScene, mkCam, setCam, heroRig, breath, add3, faceAuto, postDefaults, dofOn, worldPos, DEG, track, impulse, clamp, smoothstep } from './shotkit.js';
import { addLights } from './sets.js';
import { makeSky } from './world.js';
import { Ease, spring, hash1, lerp, mulberry32 } from './util.js';
import { makeNPC, addBackpack, addSantaHat, addScarf, makeGift, Papers, Confetti, Fireworks, SnowPuff, Snowfall, ShockRings, makeDuskSky, makeDoor, stdMat } from './xmas.js';
import { setHallway, hallwayLights, setSchoolFront, setTownSquare, plazaLights, envDusk, PLAZA } from './xmas_sets.js';
import { Sparkles, CubeBurst, makeRayBurst, makeGlowSprite } from './fx.js';
import { mixPose } from './shots_nav_a.js';

const BEAT = 0.4, PIANO = 17.21;
const beatOf = (t) => (t - PIANO) / BEAT;
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ------------------------------------------------------------------ ciclos de movimiento
// Carrera. ph en radianes (2π = dos pasos). naruto: brazos rectos hacia atrás.
export function runPose(ph, { lean = 14, naruto = 0, arms = 1 } = {}) {
  const s = Math.sin(ph);
  const sw = 50;
  const kR = 25 + 75 * (0.5 - 0.5 * Math.sin(ph + 0.9)), kL = 25 + 75 * (0.5 + 0.5 * Math.sin(ph + 0.9));
  return {
    root: { p: [0, Math.abs(s) * 2.4 - 0.8, 0] },
    hips: [lean * 0.3, -s * 6, 0],
    spine: [lean * 0.7 + naruto * 28, s * 9 * (1 - naruto), 0],
    head: [-lean - naruto * 30, -s * 5 * (1 - naruto), 0],
    legR: [-sw * s - 8, 0, -3], kneeR: kR,
    legL: [sw * s - 8, 0, 3], kneeL: kL,
    armR: mix3([sw * 0.9 * s * arms, 0, -10], [72, 0, -16], naruto), elbowR: lerp(35 + 45 * Math.max(0, -s), 6, naruto),
    armL: mix3([-sw * 0.9 * s * arms, 0, 10], [72, 0, 16], naruto), elbowL: lerp(35 + 45 * Math.max(0, s), 6, naruto),
  };
}
// Baile de fiesta sincronizado al compás (150 bpm). move: 'swing' | 'roof' | 'disco' | 'wave'
export function dancePose(t, move = 'swing', off = 0) {
  const bt = beatOf(t) + off;
  const ph = bt * Math.PI;
  const s = Math.sin(ph), c = Math.abs(Math.cos(ph));
  const dip = 1 - c; // 0 en el golpe, 1 a medio compás -> rebote en cada tiempo
  const P = {
    root: { p: [Math.sin(ph) * 2.2, -1.6 * (1 - dip), 0], r: [0, 0, 0] },
    hips: [0, s * 8, s * 7],
    spine: [4, -s * 10, -s * 6],
    head: [-6 + 7 * (1 - dip), s * 10, s * 9],
    legR: [-12 * (1 - dip), 0, -6 - 4 * Math.max(0, s)], kneeR: 22 * (1 - dip),
    legL: [-12 * (1 - dip), 0, 6 + 4 * Math.max(0, -s)], kneeL: 22 * (1 - dip),
  };
  if (move === 'swing') { P.armR = [-70 * s - 20, 0, -18]; P.elbowR = 70; P.armL = [70 * s - 20, 0, 18]; P.elbowL = 70; }
  else if (move === 'roof') { const pump = 1 - dip; P.armR = [-160 + 18 * pump, 0, -28]; P.elbowR = 80 - 30 * pump; P.armL = [-160 + 18 * pump, 0, 28]; P.elbowL = 80 - 30 * pump; P.head[0] = -18 + 8 * pump; }
  else if (move === 'disco') {
    const up = Math.floor(bt) % 2 === 0 ? 1 : 0; const u = Ease.outBack(clamp((bt % 1) * 3.5));
    const a = up ? [-165, 0, -38] : [-20, 25, 20], b = up ? [-20, 25, 20] : [-165, 0, -38];
    P.armR = mix3(b, a, u); P.elbowR = 6; P.armL = [-40, 0, 30]; P.elbowL = 90;
    P.hips[2] = (up ? 1 : -1) * 10; P.head = [-10, up ? 20 : -10, up ? -8 : 6];
  } else { // wave: brazos arriba saludando
    P.armR = [-170 + 15 * s, 0, -30 - 15 * s]; P.elbowR = 10; P.armL = [-170 - 15 * s, 0, 30 - 15 * s]; P.elbowL = 10;
  }
  return P;
}

// ==================================================================== S10 17.21-19.21: la puerta explota y corre por el pasillo
export function S10(A) {
  const S = mkScene({ bg: 0xd8d0c0, env: A.env, envIntensity: 0.18 });
  const H = setHallway(A); S.add(H.group);
  hallwayLights(addLights, S);
  // la puerta del salón (en la pared izquierda, z 0..32)
  const door = makeDoor(32, 47); S.add(door);
  const warm = new THREE.Mesh(new THREE.PlaneGeometry(40, 50), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 1.1) }));
  warm.rotation.y = Math.PI / 2; warm.position.set(-80, 24, 16); S.add(warm);
  const R = heroRig(A, S); addBackpack(R.hero);
  const T0 = PIANO;
  const splinters = new CubeBurst({ n: 70, seed: 4, origin: [-50, 22, 16], t0: T0, speed: [40, 120], up: 30, colors: [[0.42, 0.26, 0.14], [0.52, 0.34, 0.18], [0.32, 0.2, 0.1]], size: [0.6, 2.4], gravity: -160, life: 1.4, dir: [1, 0.1, -0.2], dirBias: 0.7, floor: 0.4 });
  S.add(splinters.mesh);
  const papers = new Papers({ n: 30, seed: 9, origin: [-52, 26, 16], t0: T0 + 0.05, speed: [30, 70], up: 20, gravity: -14, drag: 1.6, area: [4, 20, 24] });
  S.add(papers.mesh);
  const dust = new SnowPuff({ n: 40, seed: 5, origin: [-46, 4, 16], t0: T0, radius: 40, rise: 26, life: 1.4, size: [10, 22], color: [0.95, 0.9, 0.82], intensity: 0.7 });
  S.add(dust.obj);
  const cam = mkCam(40);
  // recorrido del héroe: sale por la puerta y da la vuelta hacia -Z
  const path = (lt) => {
    if (lt < 0.55) {
      const u = clamp(lt / 0.55);
      const p0 = [-82, 16], p1 = [-30, 14], p2 = [-6, -14];
      const e = Ease.inQuad(u) * 0.35 + u * 0.65;
      const x = (1 - e) * (1 - e) * p0[0] + 2 * (1 - e) * e * p1[0] + e * e * p2[0];
      const z = (1 - e) * (1 - e) * p0[1] + 2 * (1 - e) * e * p1[1] + e * e * p2[1];
      return [x, z, lerp(90, 180, smoothstep(0.25, 0.55, lt))];
    }
    return [-6 + 6 * smoothstep(0.55, 0.9, lt), -14 - 190 * (lt - 0.55), 180];
  };
  return {
    scene: S, camera: cam,
    update(lt, t) {
      H.update(t);
      // puerta volando (gira y choca contra los casilleros de enfrente)
      const f = clamp(lt / 0.32);
      if (lt < 0) { door.position.set(-56, 0, 0); door.rotation.set(0, -Math.PI / 2, 0); }
      else {
        const d = Ease.outQuad(f);
        door.position.set(-56 + 96 * d, 22 * Math.sin(Math.PI * f) * 0.5 + (lt > 0.32 ? -Math.min(1, (lt - 0.32) * 3) * 4 : 0), -8 * d);
        door.rotation.set(0.5 * d, -Math.PI / 2 + 2.6 * d, 0.7 * d);
        if (lt > 0.32) { const g = clamp((lt - 0.32) / 0.4); door.rotation.set(0.5 + 0.9 * Ease.outBounce(g), -Math.PI / 2 + 2.6, 0.7); door.position.set(40, lerp(11, 1, Ease.outBounce(g)), -8); }
      }
      splinters.update(t); papers.update(t); dust.update(t);
      const [hx, hz, yaw] = path(lt);
      const ph = (t - T0) / 0.36 * Math.PI * 2;
      const run = runPose(ph, { lean: 18, naruto: smoothstep(0.7, 1.0, lt) });
      run.root.p = [hx, run.root.p[1], hz]; run.root.r = [0, yaw, 0];
      R.hero.group.position.set(0, 0, 0);
      R.hero.setPose(run);
      faceAuto(R.face, t, { eyes: 'happy', mouthOverride: 1, noBlink: true });
      // cámara: ve la puerta reventar y luego retrocede delante del héroe
      const camZ = Math.min(-40, hz - 46);
      const k = smoothstep(0.2, 0.8, lt);
      const pos = [lerp(22, 12, k), lerp(26, 22, k), camZ];
      const tgt = [lerp(-40, hx * 0.5, k), lerp(22, 20, k), lerp(14, hz, k)];
      setCam(cam, pos, tgt, { fov: lerp(46, 52, k), shakeAmt: 0.4 + 1.6 * Math.max(0, impulse(lt, 0, 8, 30)), shakeFreq: 2.5, t });
      const P = postDefaults();
      P.bloom = [0.45, 0.5, 1.0];
      P.grade.flash = 0.5 * Math.exp(-lt * 10);
      P.grade.speed = 0.55 * smoothstep(0.6, 1.0, lt);
      P.grade.speedCenter = [0.5, 0.52];
      P.grade.chroma = 0.0015 + 0.004 * Math.exp(-lt * 6);
      P.dof = dofOn(cam, [hx, 22, hz], 0.00006, 0.006);
      return P;
    },
  };
}

// ==================================================================== S11 19.21-21.22: avienta la mochila, papeles como confeti, se abren las puertas
export function S11(A) {
  const S = mkScene({ bg: 0xd8d0c0, env: A.env, envIntensity: 0.18 });
  const H = setHallway(A); S.add(H.group);
  hallwayLights(addLights, S);
  const R = heroRig(A, S);
  const bp = addBackpack(R.hero);
  // mochila suelta (vuela)
  const free = new THREE.Group(); S.add(free);
  const bpFree = bp.clone(); free.add(bpFree); bpFree.position.set(0, 0, 0);
  const T0 = 19.21, TT = 19.45, TB = 19.95, TD = 20.81;
  const z0 = -150, v = 170;
  const hz = (lt) => z0 - v * lt;
  const launch = [0, 30, hz(TT - T0) + 2];
  const papers = new Papers({ n: 70, seed: 13, origin: [0, 0, 0], t0: TB, speed: [20, 60], up: 30, gravity: -10, drag: 1.3, spin: 6, area: [4, 4, 4] });
  S.add(papers.mesh);
  const conf = new Confetti({ n: 160, seed: 6, origin: [0, 0, 0], t0: TB, speed: [20, 70], up: 30, gravity: -18, drag: 2.0, life: 3 });
  S.add(conf.mesh);
  const rays = makeRayBurst({ rays: 44, inner: 6, outer: 260, color: [1, 0.9, 0.7], intensity: 1.2, seed: 2 });
  rays.position.set(0, 26, H.exitZ + 4); S.add(rays);
  const cam = mkCam(46);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      H.update(t);
      const z = hz(lt);
      const ph = (t - PIANO) / 0.36 * Math.PI * 2;
      // lanza la mochila por encima de la cabeza
      const thr = track([[TT - T0 - 0.22, 0], [TT - T0, 1, 'inOutCubic'], [TT - T0 + 0.25, 0, 'outCubic']], lt);
      const run = runPose(ph, { lean: 16, arms: 1 - thr });
      if (thr > 0) { run.armR = mix3(run.armR, [-175, 0, -12], thr); run.elbowR = lerp(run.elbowR, 30, thr); run.armL = mix3(run.armL, [-175, 0, 12], thr); run.elbowL = lerp(run.elbowL, 30, thr); }
      // al llegar a la luz: salto con los brazos abiertos
      const leap = smoothstep(TD - T0, TD - T0 + 0.35, lt);
      if (leap > 0) { const L = { spine: [-12, 0, 0], head: [-20, 0, 0], armR: [-150, 0, -50], elbowR: 10, armL: [-150, 0, 50], elbowL: 10, legR: [-40, 0, -6], kneeR: 60, legL: [20, 0, 6], kneeL: 70 }; Object.assign(run, mixPose(run, L, leap)); }
      run.root.p = [0, run.root.p[1] + 10 * Math.sin(Math.PI * clamp((lt - (TD - T0)) / 0.8)) * leap, z]; run.root.r = [0, 180, 0];
      R.hero.setPose(run);
      faceAuto(R.face, t, { eyes: 'happy', mouthOverride: 1, noBlink: true });
      // mochila: pegada hasta TT, luego vuela y revienta en TB
      bp.visible = t < TT;
      free.visible = t >= TT && t < TB + 0.05;
      if (t >= TT) {
        const d = t - TT;
        free.position.set(launch[0] + 6 * d, launch[1] + 46 * d - 60 * d * d, launch[2] + 40 * d - v * d * 0.2);
        free.rotation.set(d * 9, d * 4, d * 3);
        const sc = 1 + 0.4 * smoothstep(TB - TT - 0.12, TB - TT, d); free.scale.set(sc, sc, sc);
      }
      const db = TB - TT; const bpos = [launch[0] + 6 * db, launch[1] + 46 * db - 60 * db * db, launch[2] + 40 * db - v * db * 0.2];
      papers.parts.forEach(q => q.o.set(bpos[0], bpos[1], bpos[2])); conf.parts.forEach(q => q.o.set(bpos[0] + (q.ph - 3) * 0.3, bpos[1], bpos[2]));
      papers.update(t); conf.update(t);
      // puertas de salida: se abren de golpe en TD
      const open = Ease.outBack(clamp((t - TD) / 0.22));
      H.doors[0].rotation.y = -1.9 * open; H.doors[1].rotation.y = Math.PI + 1.9 * open;
      H.glow.material.color.setRGB(2.4 + 1.4 * open, 2.0 + 1.2 * open, 1.5 + 0.9 * open);
      rays.material.opacity = 0.55 * open; rays.rotation.z = lt * 0.3; rays.scale.setScalar(0.6 + 0.5 * open);
      // cámara: de frente retrocediendo y, al abrirse las puertas, gira para ver la salida
      const sw = Ease.inOutCubic(smoothstep(1.05, 1.5, lt));
      // giro en arco alrededor del héroe (nunca lo atraviesa)
      const ang = Math.PI * sw, rr = lerp(44, 50, sw);
      const camP = [10 * Math.cos(ang) + 30 * Math.sin(ang), lerp(24, 19, sw), z - rr * Math.cos(ang)];
      const camT = mix3([0, 24, z], [0, 30, H.exitZ], sw);
      setCam(cam, camP, camT, { fov: lerp(50, 56, sw), shakeAmt: 0.5 + 1.2 * Math.max(0, impulse(t, TD, 6, 30)), shakeFreq: 2.4, t });
      const P = postDefaults();
      P.bloom = [0.45 + 0.1 * open, 0.55, 1.0];
      P.grade.speed = 0.45 * (1 - sw) + 0.3 * sw;
      P.grade.flash = 0.6 * smoothstep(1.93, 2.01, lt) + 0.18 * Math.exp(-Math.max(0, t - TD) * 8) * (t > TD ? 1 : 0) + 0.3 * Math.exp(-Math.max(0, t - TB) * 8) * (t > TB ? 1 : 0);
      P.grade.flashColor = [1, 0.96, 0.88];
      P.dof = dofOn(cam, [0, 22, z], 0.00005, 0.006);
      return P;
    },
  };
}

// ==================================================================== S12 21.22-23.09: ¡BATERÍA! salto en cámara lenta fuera de la escuela (atardecer)
export function S12(A) {
  // Plano contrapicado: las puertas revientan y el héroe sale volando hacia el cielo del atardecer (cámara lenta).
  const S = mkScene({ bg: 0x6a5a8a, fog: [0xd89a7a, 500, 2600], env: A.envWarm, envIntensity: 0.25 });
  const sky = makeSky({ top: '#3446a8', horizon: '#ffa266', bottom: '#5a4a6a', sunDir: [0.42, 0.12, -0.9], sunColor: '#ffd2a0', sunPower: 1.0, cover: 0.44, cloudColor: '#ffc8a8', cloudShadow: '#8a5a8a', glow: 1.6 });
  S.add(sky);
  const F = setSchoolFront(A); S.add(F.group);
  addLights(S, {
    hemi: [0x9aa8e8, 0x5a4048, 0.75],
    key: { color: 0xffc890, int: 2.4, pos: [-200, 120, 420], target: [0, 30, 0], box: 180, far: 1200 },
    rims: [{ color: 0xff9a5a, int: 2.6, pos: [260, 140, -300], target: [0, 60, 40] }, { color: 0x8ab0ff, int: 0.9, pos: [-300, 200, -200], target: [0, 60, 40] }],
  });
  const R = heroRig(A, S);
  const T0 = 21.22;
  const snow = new Snowfall({ n: 700, seed: 8, box: [[-120, 0, -20], [120, 200, 170]], size: [1.0, 2.4], speed: [8, 14], intensity: 1.0 });
  S.add(snow.obj);
  const sp = new Sparkles({ n: 50, seed: 3, center: [0, 0, 0], radius: [22, 24, 14], size: [2, 6], intensity: 2.2, rate: 1.0, colors: [[1, 0.85, 0.55], [1, 1, 1]] });
  S.add(sp.obj);
  const papers = new Papers({ n: 40, seed: 21, origin: [0, 26, -8], t0: T0, speed: [24, 56], up: 30, gravity: -5, drag: 1.3, area: [16, 12, 6] });
  S.add(papers.mesh);
  const rays = makeRayBurst({ rays: 30, inner: 6, outer: 170, color: [1, 0.85, 0.6], intensity: 1.0, seed: 6 });
  rays.position.set(0, 26, -30); S.add(rays);
  const cam = mkCam(50);
  const C0 = [12, 3, 124], C1 = [8, 5, 118];
  return {
    scene: S, camera: cam,
    update(lt, t) {
      F.update(t);
      snow.update(t, 1, 0.25);
      const open = Ease.outBack(clamp(lt / 0.14));
      F.doors[0].rotation.y = -1.9 * open; F.doors[1].rotation.y = Math.PI + 1.9 * open;
      F.glow.material.color.setRGB(2.6 + 2.4 * Math.exp(-lt * 4), 2.1 + 1.9 * Math.exp(-lt * 4), 1.4 + 1.0 * Math.exp(-lt * 4));
      rays.material.opacity = 0.7 * Math.exp(-lt * 1.4); rays.rotation.z = lt * 0.3;
      // vuelo: sale del vestíbulo y sube hasta encima del techo (desacelerando, cámara lenta)
      const u = clamp((lt + 0.18) / 2.05);
      const e = 1 - (1 - u) * (1 - u);
      const x = lerp(0, 3, u), z = lerp(-14, 70, u), y = 1 + 74 * e;
      const v = Ease.outCubic(clamp((lt + 0.05) / 0.45));
      R.hero.setPose({
        root: { p: [x, y, z], r: [14 * v, 0, Math.sin(lt * 1.3) * 5] },
        spine: [-8 * v, 0, 0], head: [16 * v, 0, 0],
        armR: [-30 * v - 20, 0, -60 - 72 * v], elbowR: 8, armL: [-30 * v - 20, 0, 60 + 72 * v], elbowL: 8,
        legR: [-34 * v, 0, -12], kneeR: 72 * v, legL: [14 * v, 0, 14], kneeL: 96 * v,
      });
      faceAuto(R.face, t, { eyes: 'happy', mouthOverride: 1, noBlink: true, eyeGlow: 0.5 });
      const chest = worldPos(R.hero.sockets.chest);
      sp.center = [chest.x, chest.y, chest.z]; sp.update(t, 0.8);
      papers.update(T0 + lt * 0.45);
      // la cámara empieza mirando las puertas y luego sigue al héroe hacia arriba
      const fk = smoothstep(0.05, 0.6, lt);
      const tgt = mix3([0, 30, 0], [chest.x * 0.9, chest.y + 2, chest.z], fk);
      const k = Ease.inOutSine(clamp(lt / 1.87));
      setCam(cam, mix3(C0, C1, k), tgt, { fov: lerp(38, 34, k), shakeAmt: 0.15 + 2.4 * Math.max(0, impulse(lt, 0, 6, 26)), t });
      sky.userData.update(t, cam);
      const P = postDefaults();
      P.bloom = [0.6, 0.6, 1.0];
      P.grade.flash = 0.6 * Math.exp(-lt * 9);
      P.grade.flashColor = [1, 0.9, 0.75];
      P.grade.gain = [1.06, 0.99, 0.93]; P.grade.sat = 1.14; P.grade.vignette = 0.4;
      P.dof = dofOn(cam, [chest.x, chest.y, chest.z], 0.00006, 0.006);
      return P;
    },
  };
}

// ------------------------------------------------------------------ plaza (hora azul): utilidades comunes
function buildPlaza(A, S, { kids = 0, santa = false, snowN = 700, hat = true } = {}) {
  const sky = makeDuskSky({ top: '#0a1230', mid: '#283470', horizon: '#c98a8a', glow: '#ffb890', stars: 0.8, sunDir: [0.25, -0.04, -1] });
  S.add(sky);
  const T = setTownSquare(A); S.add(T.group);
  // solo dos faroles con luz real (rendimiento)
  T.lamps.forEach((l, i) => { if (i >= 2) l.remove(l.userData.light); else { l.userData.light.intensity = 320; l.userData.light.distance = 160; } });
  plazaLights(addLights, S);
  const snow = new Snowfall({ n: snowN, seed: 4, box: [[-160, 0, -140], [160, 170, 170]], size: [0.8, 2.2], speed: [9, 16], intensity: 0.85 });
  S.add(snow.obj);
  const R = heroRig(A, S);
  if (hat) addSantaHat(R.hero);
  const K = [];
  for (let i = 0; i < kids; i++) { const ch = makeNPC('kid', i); if (i % 2 === 0) addScarf(ch, [0xd92a33, 0x2a8a48, 0xf0c030][i % 3]); S.add(ch.group); K.push(ch); }
  let sa = null; if (santa) { sa = makeNPC('santa'); S.add(sa.group); }
  return { sky, T, snow, R, K, santa: sa };
}
function postPlaza(P) {
  P.bloom = [0.6, 0.6, 1.0];
  P.grade.gain = [0.98, 1.0, 1.06]; P.grade.sat = 1.1; P.grade.vignette = 0.42;
  return P;
}

// ==================================================================== S13 23.09-24.58: aterriza en la nieve de la plaza, le cae el gorro de Santa
export function S13(A) {
  const S = mkScene({ bg: 0x1a2240, fog: [0x2a3060, 300, 1700], env: envDusk(A.renderer), envIntensity: 1.0 });
  const Z = buildPlaza(A, S, { kids: 0 });
  const T0 = 23.09;
  const puff = new SnowPuff({ n: 70, seed: 7, origin: [0, 0, 40], t0: T0, radius: 40, rise: 14, life: 1.1, size: [5, 12], color: [0.9, 0.94, 1], intensity: 0.6 });
  S.add(puff.obj);
  const chunks = new CubeBurst({ n: 50, seed: 8, origin: [0, 2, 40], t0: T0, speed: [30, 80], up: 50, colors: [[0.92, 0.95, 1], [0.8, 0.86, 0.95]], size: [0.8, 2.6], gravity: -150, life: 1.3, dir: [0, 1, 0], dirBias: 0.2, floor: 0.6 });
  S.add(chunks.mesh);
  const ring = new ShockRings({ n: 2, color: [0.8, 0.9, 1], intensity: 1.4, radius: 60, period: 0.12, life: 0.6, t0: T0 });
  ring.g.rotation.x = -Math.PI / 2; ring.g.position.set(0, 1, 40); S.add(ring.g);
  const ting = makeGlowSprite([1, 0.95, 0.8], 12, 2.4); S.add(ting);
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      Z.T.update(t, { treeOn: 0 });
      Z.snow.update(t);
      puff.update(t); chunks.update(t); ring.update(t);
      // aterrizaje de superhéroe y luego se levanta con las manos en la cintura
      const fall = lt < 0 ? 1 : 0;
      const rise = Ease.inOutCubic(smoothstep(0.45, 0.85, lt));
      const land = {
        root: { p: [0, -7 + 3 * Math.max(0, impulse(lt, 0, 10, 20)), 40], r: [0, -10, 0] },
        hips: [20, 0, 0], spine: [18, 0, 0], head: [-38, 0, 0],
        legR: [-100, 0, -10], kneeR: 110, legL: [-6, 0, 12], kneeL: 100,
        armR: [-20, 0, -6], elbowR: 10, armL: [-20, 0, 70], elbowL: 20,
      };
      const stand = { root: { p: [0, 0, 40], r: [0, 0, 0] }, spine: [-4, 0, 0], head: [-6, 0, 6], armR: [10, 0, -24], elbowR: 110, armL: [10, 0, 24], elbowL: 110, legR: [0, 0, -8], legL: [0, 0, 8] };
      const P0 = mixPose(land, stand, rise);
      // brinquito de felicidad cuando le cae el gorro
      const hop = Math.max(0, Math.sin(Math.PI * clamp((lt - 0.95) / 0.3))) * 3;
      P0.root.p[1] += hop;
      Z.R.hero.setPose(P0);
      // el gorro cae del cielo y rebota en la cabeza
      const hf = clamp((lt - 0.55) / 0.42);
      Z.R.hero.hat.position.y = -0.6 + 46 * (1 - Ease.outBounce(hf));
      Z.R.hero.hat.rotation.z = (1 - hf) * 1.5;
      Z.R.hero.hat.visible = lt > 0.45;
      const head = worldPos(Z.R.hero.sockets.headTop);
      const ta = Math.max(0, 1 - Math.abs(lt - 1.0) / 0.18);
      ting.position.set(head.x + 6, head.y + 8, head.z + 4); ting.material.opacity = ta; ting.scale.setScalar(4 + 14 * ta);
      faceAuto(Z.R.face, t, { eyes: lt > 0.97 ? 'happy' : 'smug', mouthOverride: lt > 0.97 ? 'grin' : 'closed', noBlink: true });
      const k = Ease.inOutSine(clamp(lt / 1.49));
      setCam(cam, [lerp(-36, -22, k), lerp(10, 18, k), lerp(130, 112, k)], [0, lerp(18, 25, k), 40], { fov: lerp(42, 34, k), shakeAmt: 0.2 + 3.0 * Math.max(0, impulse(lt, 0, 7, 24)), t });
      Z.sky.userData.update(t, cam);
      const P = postPlaza(postDefaults());
      P.grade.flash = 0.45 * Math.exp(-lt * 8); P.grade.flashColor = [0.85, 0.92, 1];
      P.dof = dofOn(cam, [0, 22, 40], 0.00008, 0.008);
      return P;
    },
  };
}

// ==================================================================== S14 24.58-27.80: "I don't want a lot for Christmas" (baila en la plaza)
export function S14(A) {
  const S = mkScene({ bg: 0x1a2240, fog: [0x2a3060, 300, 1700], env: envDusk(A.renderer), envIntensity: 1.0 });
  const Z = buildPlaza(A, S, { kids: 4 });
  const KP = [[-34, 0, 2, 25], [32, 0, -2, -25], [-16, 0, -22, 12], [18, 0, -26, -12]];
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      Z.T.update(t, { treeOn: 0 });
      Z.snow.update(t);
      // coreografía: balanceo -> "lot": vuelta completa -> "for Christmas": paso disco
      const spin = Ease.inOutCubic(smoothstep(1.2, 1.95, lt));
      let move = lt < 1.22 ? 'swing' : lt < 2.0 ? 'wave' : 'disco';
      let P0 = dancePose(t, move);
      if (lt > 1.12 && lt < 2.1) P0 = mixPose(P0, dancePose(t, 'wave'), smoothstep(1.12, 1.3, lt) * (1 - smoothstep(1.95, 2.1, lt)));
      P0.root.p = [P0.root.p[0], P0.root.p[1], 20]; P0.root.r = [0, 360 * spin, 0];
      Z.R.hero.setPose(P0);
      faceAuto(Z.R.face, t, { eyes: 'happy', closedMouth: 'grin', blinkSeed: 7 });
      // compañeros bailando atrás
      Z.K.forEach((ch, i) => {
        const p = dancePose(t, i % 2 ? 'roof' : 'swing', i * 0.5 + 0.25);
        p.root.p = [KP[i][0] + p.root.p[0], p.root.p[1], KP[i][2]]; p.root.r = [0, KP[i][3], 0];
        ch.setPose(p); ch.face.set({ eyes: 'happy', mouth: Math.sin(t * 7 + i) > 0 ? 'open' : 'grin' });
      });
      const k = Ease.inOutSine(clamp(lt / 3.22));
      const pulse = Math.max(0, impulse(beatOf(t) % 1 * BEAT, 0, 14, 0)) * 0.8;
      const a = lerp(-16, 14, k) * DEG, r = lerp(112, 96, k);
      setCam(cam, [Math.sin(a) * r, lerp(18, 24, k), 20 + Math.cos(a) * r], [0, 32, 0], { fov: 40 - pulse, shakeAmt: 0.15, t });
      Z.sky.userData.update(t, cam);
      const P = postPlaza(postDefaults());
      P.dof = dofOn(cam, [0, 24, 20], 0.00006, 0.007);
      return P;
    },
  };
}

// ==================================================================== S15 27.80-30.50: "There is just one thing I need" (se desliza de rodillas en el hielo)
export function S15(A) {
  const S = mkScene({ bg: 0x1a2240, fog: [0x2a3060, 300, 1700], env: envDusk(A.renderer), envIntensity: 1.0 });
  const Z = buildPlaza(A, S, { kids: 2 });
  const sparkle = new Sparkles({ n: 18, seed: 5, center: [0, 0, 0], radius: [3, 3, 3], size: [3, 9], intensity: 2.6, rate: 2.2 });
  S.add(sparkle.obj);
  const spray = new SnowPuff({ n: 50, seed: 2, origin: [0, 0, 0], t0: 0, radius: 16, rise: 6, life: 0.8, size: [4, 9], color: [0.9, 0.95, 1], intensity: 0.8 });
  S.add(spray.obj);
  const cam = mkCam(36);
  const T0 = 27.80, TONE = 28.72, TNEED = 29.87;
  const zOf = (lt) => {
    if (lt < 0.45) return -34 + 120 * lt; // corre
    const d = lt - 0.45; return -34 + 54 + 90 * (1 - Math.exp(-d * 1.1)) * 0.98; // se desliza frenando
  };
  return {
    scene: S, camera: cam,
    update(lt, t) {
      Z.T.update(t, { treeOn: 0 });
      Z.snow.update(t);
      const z = zOf(lt);
      const slide = smoothstep(0.35, 0.55, lt);
      const run = runPose((t - PIANO) / 0.34 * Math.PI * 2, { lean: 16 });
      const kneel = {
        root: { p: [0, -4.2, 0] }, hips: [0, 0, 0], spine: [-16, 0, 0], head: [-14, 0, 0],
        legR: [-2, 0, -8], kneeR: 92, legL: [-2, 0, 8], kneeL: 92,
        armR: [-30, 0, -80], elbowR: 16, armL: [-30, 0, 80], elbowL: 16,
      };
      let P0 = mixPose(run, kneel, slide);
      // "one": dedo arriba / "need": señala a la cámara y guiña
      const one = smoothstep(TONE - T0 - 0.1, TONE - T0 + 0.05, lt) * (1 - smoothstep(TNEED - T0 - 0.25, TNEED - T0 - 0.05, lt));
      const need = smoothstep(TNEED - T0 - 0.08, TNEED - T0 + 0.06, lt);
      P0 = mixPose(P0, { armR: [-178, 0, -8], elbowR: 0, head: [-20, 0, -6] }, one);
      P0 = mixPose(P0, { armR: [-96, -14, -4], elbowR: 0, armL: [-20, 0, 40], elbowL: 100, head: [-4, -6, -8], spine: [-4, -10, 0] }, need);
      P0.root.p = [0, P0.root.p[1], z]; P0.root.r = [0, 0, 0];
      Z.R.hero.setPose(P0);
      const eyes = need > 0.5 ? 'wink' : 'happy';
      faceAuto(Z.R.face, t, { eyes, closedMouth: need > 0.5 ? 'grin' : 'smile', noBlink: true });
      const hand = worldPos(Z.R.hero.sockets.handR);
      sparkle.center = [hand.x, hand.y + 2, hand.z]; sparkle.update(t, Math.max(one, need * 0.7));
      spray.origin = [0, 0, z + 4]; spray.t0 = T0 + 0.45 + Math.floor(Math.max(0, lt - 0.45) / 0.35) * 0.35; spray.update(t);
      spray.obj.visible = slide > 0.5 && lt < 2.2;
      Z.K.forEach((ch, i) => { const p = dancePose(t, 'wave', i * 0.5); p.root.p = [i ? 40 : -42, p.root.p[1], -10 + i * 8]; p.root.r = [0, i ? -30 : 30, 0]; ch.setPose(p); ch.face.set({ eyes: 'happy', mouth: 'open' }); });
      // cámara al ras del hielo; empuja al final hacia la cara
      const k = Ease.inOutSine(clamp(lt / 2.7));
      const push = Ease.inOutCubic(smoothstep(TNEED - T0 - 0.2, TNEED - T0 + 0.3, lt));
      const tz = z;
      setCam(cam, [lerp(10, 4, k), lerp(9, 18, push), lerp(tz + 62, tz + 30, push)], [0, lerp(18, 26, push), tz], { fov: lerp(46, 40, push), shakeAmt: 0.25, shakeFreq: 2, t });
      Z.sky.userData.update(t, cam);
      const P = postPlaza(postDefaults());
      P.dof = dofOn(cam, [0, 22, z], 0.00008, 0.008);
      P.grade.speed = 0.25 * slide * (1 - smoothstep(1.2, 1.8, lt));
      return P;
    },
  };
}

// ==================================================================== S16 30.50-31.58: "(and I)" esquiva bolas de nieve estilo Matrix
export function S16(A) {
  const S = mkScene({ bg: 0x1a2240, fog: [0x2a3060, 300, 1700], env: envDusk(A.renderer), envIntensity: 1.0 });
  const Z = buildPlaza(A, S, { kids: 2, snowN: 500 });
  const T0 = 30.50;
  const ballM = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.9, emissive: 0x202838 });
  const trailM = new THREE.MeshBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0.35, depthWrite: false });
  const balls = [];
  const paths = [[[-60, 27, 44], [60, 29, 38]], [[56, 31, 48], [-60, 25, 34]], [[-56, 34, 30], [60, 24, 50]]];
  paths.forEach(([a, b], i) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.SphereGeometry(3.0, 14, 10), ballM); m.castShadow = true; g.add(m);
    for (let k = 1; k <= 7; k++) { const tr = new THREE.Mesh(new THREE.SphereGeometry(2.8 - k * 0.3, 8, 6), trailM); tr.userData.k = k; g.add(tr); }
    S.add(g); balls.push({ g, a, b, t0: 0.05 + i * 0.22 });
  });
  const cam = mkCam(40);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      Z.T.update(t, { treeOn: 0 });
      Z.snow.update(t, 1, 0.25);
      const slow = lt * 0.35;
      const bend = Ease.inOutCubic(clamp(lt / 0.35));
      const wind = Math.sin(lt * 9);
      Z.R.hero.setPose({
        root: { p: [0, -3 * bend, 40], r: [0, 0, 0] },
        hips: [-36 * bend, 0, 0], spine: [-28 * bend, 0, 0], head: [-14 * bend, 0, 0],
        legR: [-36 * bend, 0, -8], kneeR: 78 * bend, legL: [-36 * bend, 0, 8], kneeL: 78 * bend,
        armR: [-150 * bend + 30 * wind * bend, 0, -40 - 20 * wind], elbowR: 30, armL: [-150 * bend - 30 * wind * bend, 0, 40 + 20 * wind], elbowL: 30,
      });
      faceAuto(Z.R.face, t, { eyes: 'smug', closedMouth: 'smile', noBlink: true });
      balls.forEach((B, i) => {
        const u = (lt - B.t0) / 0.75;
        B.g.visible = u > 0 && u < 1.1;
        const p = mix3(B.a, B.b, u);
        B.g.children[0].position.set(...p);
        B.g.children.forEach(c => { if (c.userData.k) { const q = mix3(B.a, B.b, u - c.userData.k * 0.025); c.position.set(...q); } });
      });
      Z.K.forEach((ch, i) => {
        const thr = clamp((lt - i * 0.22) / 0.3);
        ch.setPose({ root: { p: [i ? 72 : -72, 0, i ? 56 : 44], r: [0, i ? -100 : 100, 0] }, spine: [-10 + 20 * thr, 0, 0], armR: [-160 + 150 * Ease.outCubic(thr), 0, -10], elbowR: 30 * (1 - thr), armL: [-30, 0, 20], elbowL: 40, legR: [-20, 0, 0], kneeR: 20, legL: [20, 0, 0], kneeL: 10 });
        ch.face.set({ eyes: 'open', mouth: thr > 0.8 ? 'o' : 'grin' });
      });
      // órbita lenta (tiempo bala)
      const k = Ease.inOutSine(clamp(lt / 1.08));
      const a = lerp(-50, 30, k) * DEG, r = 76;
      setCam(cam, [Math.sin(a) * r, lerp(18, 24, k), 40 + Math.cos(a) * r], [0, 20, 40], { fov: 40, shakeAmt: 0.06, t });
      Z.sky.userData.update(t, cam);
      const P = postPlaza(postDefaults());
      P.dof = dofOn(cam, [0, 20, 40], 0.00008, 0.008);
      P.grade.sat = 0.95; P.grade.gain = [0.95, 1.0, 1.1];
      P.grade.chroma = 0.003;
      return P;
    },
  };
}

// ==================================================================== S17 31.58-34.30: "Don't care about the presents" (no quiere el regalo de Santa)
export function S17(A) {
  const S = mkScene({ bg: 0x1a2240, fog: [0x2a3060, 300, 1700], env: envDusk(A.renderer), envIntensity: 1.0 });
  const Z = buildPlaza(A, S, { santa: true, kids: 0 });
  const gift = makeGift([10, 9, 10], 0); S.add(gift);
  const sweat = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.05, emissive: 0x223344 }));
  Z.santa.sockets.face.add(sweat);
  const T0 = 31.58, TDROP = 33.30;
  const cam = mkCam(36);
  const SP = [-13, 0, 30], HP = [13, 0, 34];
  return {
    scene: S, camera: cam,
    update(lt, t) {
      Z.T.update(t, { treeOn: 0 });
      Z.snow.update(t);
      // Santa ofrece el regalo; se sorprende y lo suelta
      const shock = smoothstep(TDROP - T0 - 0.12, TDROP - T0, lt);
      const offer = Ease.outBack(clamp(lt / 0.35));
      Z.santa.setPose({
        root: { p: [SP[0], 0, SP[2]], r: [0, 60 - 6 * shock, 0] },
        spine: [6 * offer - 12 * shock, 0, 0], head: [6 - 14 * shock, -10, 0],
        armR: [-70 * offer - 60 * shock, 0, -10 - 30 * shock], elbowR: 30 - 20 * shock, armL: [-70 * offer - 60 * shock, 0, 10 + 30 * shock], elbowL: 30 - 20 * shock,
        legR: [0, 0, -4], legL: [0, 0, 4],
      });
      Z.santa.face.set({ eyes: shock > 0.5 ? 'wide' : 'happy', mouth: shock > 0.5 ? 'o' : 'smile' });
      sweat.visible = shock > 0.5; sweat.position.set(3.4, 2.5 - 3 * clamp((lt - (TDROP - T0)) / 0.8), 0.3);
      // el regalo: en las manos de Santa y luego cae y rebota
      Z.santa.group.updateMatrixWorld(true);
      const hR = worldPos(Z.santa.sockets.handR), hL = worldPos(Z.santa.sockets.handL);
      const hand = hR.clone().add(hL).multiplyScalar(0.5);
      if (t < TDROP) { gift.position.set(hand.x, hand.y - 4, hand.z); gift.rotation.set(0, 0.4, 0); }
      else { const d = t - TDROP; const g = Ease.outBounce(clamp(d / 0.55)); gift.position.set(hand.x + 2 * d, lerp(hand.y - 4, 0, g), hand.z + 3 * d); gift.rotation.set(0.3 * g, 0.4 + 0.6 * g, 0.2 * g); }
      // el héroe: dedo "no-no", se voltea con los brazos cruzados y luego señala el árbol
      const wag = smoothstep(0, 0.15, lt) * (1 - smoothstep(0.62, 0.75, lt));
      const cross = smoothstep(0.7, 0.85, lt) * (1 - smoothstep(2.15, 2.3, lt));
      const pointT = smoothstep(2.2, 2.4, lt);
      let P0 = { root: { p: [HP[0], 0, HP[2]], r: [0, -55 + 45 * cross, 0] }, spine: [-4, 0, 0], head: [-6, 0, 0], armR: [0, 0, -8], elbowR: 10, armL: [0, 0, 8], elbowL: 10, legR: [0, 0, -5], legL: [0, 0, 5] };
      P0 = mixPose(P0, { armR: [-120, 0, -12], elbowR: [-70, 0, 26 * Math.sin(t * 22)], head: [-8, 0, 10 * Math.sin(t * 11)] }, wag);
      P0 = mixPose(P0, { armR: [-70, 30, -10], elbowR: 110, armL: [-70, -30, 10], elbowL: 110, head: [-12, 30, 8], spine: [-6, 10, 0] }, cross);
      P0 = mixPose(P0, { armR: [-130, -60, -20], elbowR: 0, head: [-20, -40, 0], spine: [-6, -20, 0] }, pointT);
      Z.R.hero.setPose(P0);
      faceAuto(Z.R.face, t, { eyes: cross > 0.5 ? 'smug' : 'open', closedMouth: 'smile', blinkSeed: 9 });
      // cámara: plano de los dos; zoom cómico a la cara de Santa al soltar el regalo
      const zoom = Ease.outCubic(smoothstep(TDROP - T0 - 0.05, TDROP - T0 + 0.18, lt)) * (1 - smoothstep(2.25, 2.5, lt));
      const head = worldPos(Z.santa.sockets.face);
      const wide = { p: [0, 24, 132], t: [0, 24, 30] };
      const close = { p: [head.x + 8, head.y + 1, head.z + 26], t: [head.x, head.y - 1, head.z] };
      setCam(cam, mix3(wide.p, close.p, zoom), mix3(wide.t, close.t, zoom), { fov: lerp(40, 30, zoom), shakeAmt: 0.12 + 0.8 * Math.max(0, impulse(lt, TDROP - T0, 9, 30)), t });
      Z.sky.userData.update(t, cam);
      const P = postPlaza(postDefaults());
      P.dof = dofOn(cam, zoom > 0.5 ? [head.x, head.y, head.z] : [0, 24, 32], 0.00008, 0.008);
      return P;
    },
  };
}

// ==================================================================== S18 34.30-37.25: "underneath the Christmas tree" (se enciende el árbol, fuegos artificiales)
export function S18(A) {
  const S = mkScene({ bg: 0x1a2240, fog: [0x2a3060, 300, 1700], env: envDusk(A.renderer), envIntensity: 1.0 });
  const Z = buildPlaza(A, S, { kids: 4 });
  const TSTAR = 36.0, TBOOM = 36.81;
  const fw = new Fireworks({
    bursts: [
      { t0: TSTAR + 0.05, pos: [-70, 230, -160], color: [1, 0.35, 0.3], n: 80, speed: 70 },
      { t0: TBOOM, pos: [60, 260, -180], color: [1, 0.85, 0.3], n: 110, speed: 90 },
      { t0: TBOOM + 0.08, pos: [-40, 290, -220], color: [0.4, 1, 0.5], n: 90, speed: 80 },
      { t0: TBOOM + 0.18, pos: [110, 200, -120], color: [0.5, 0.7, 1], n: 80, speed: 70 },
      { t0: TBOOM + 0.25, pos: [-120, 210, -130], color: [1, 0.5, 0.9], n: 80, speed: 70 },
    ], seed: 3, size: 3.6, intensity: 3.2,
  });
  S.add(fw.obj);
  const confL = new Confetti({ n: 180, seed: 4, origin: [-50, 4, 50], t0: TBOOM, speed: [60, 110], up: 50, dir: [0.4, 1, 0], spread: 0.4, gravity: -30, drag: 1.6, life: 4 });
  const confR = new Confetti({ n: 180, seed: 5, origin: [50, 4, 50], t0: TBOOM, speed: [60, 110], up: 50, dir: [-0.4, 1, 0], spread: 0.4, gravity: -30, drag: 1.6, life: 4 });
  S.add(confL.mesh); S.add(confR.mesh);
  const flashL = new THREE.PointLight(0xffd8a0, 0, 600, 1.2); flashL.position.set(0, 220, -150); S.add(flashL);
  const treeGlow = new THREE.PointLight(0xffc880, 0, 260, 1.3); treeGlow.position.set(0, 50, -10); S.add(treeGlow);
  const KP = [[-46, 0, 30, 20], [46, 0, 26, -20], [-26, 0, 8, 10], [28, 0, 6, -10]];
  const cam = mkCam(48);
  return {
    scene: S, camera: cam,
    update(lt, t) {
      // ola de luz que sube por el árbol con "un-der-neath the Christ-mas", la estrella en "tree"
      const wave = lerp(-0.05, 1.05, Ease.inOutSine(clamp((t - 34.4) / (TSTAR - 34.4))));
      Z.T.update(t, { wave, strandsOn: 1 });
      treeGlow.intensity = 300 * clamp(wave);
      Z.snow.update(t);
      fw.update(t); confL.update(t); confR.update(t);
      const fl = Math.pow(fw.flash || 0, 2);
      flashL.intensity = 900 * fl;
      // el héroe de frente, el árbol detrás: levanta los brazos poco a poco y en el golpe final, la V
      const raise = smoothstep(0.1, 1.6, lt);
      const v = Ease.outBack(clamp((t - TBOOM + 0.05) / 0.22));
      const jump = Math.max(0, Math.sin(Math.PI * clamp((t - TBOOM + 0.05) / 0.45))) * 8;
      Z.R.hero.setPose({
        root: { p: [0, jump, 44], r: [0, 0, 0] },
        spine: [-4 - 6 * v, 0, 0], head: [-6 - 10 * v, 0, 0],
        armR: [-30 * raise - 20 * v, 0, -20 - 60 * raise - 50 * v], elbowR: 30 * (1 - v), armL: [-30 * raise - 20 * v, 0, 20 + 60 * raise + 50 * v], elbowL: 30 * (1 - v),
        legR: [-20 * v * (jump > 0.5 ? 1 : 0), 0, -8 - 6 * v], kneeR: 30 * v * (jump > 0.5 ? 1 : 0), legL: [0, 0, 8 + 6 * v], kneeL: 10 * v,
      });
      faceAuto(Z.R.face, t, { eyes: v > 0.5 ? 'happy' : 'open', closedMouth: 'grin', eyeGlow: 1.6 * v, crossGlow: 1.4 * v, blinkSeed: 11 });
      Z.K.forEach((ch, i) => {
        const p = dancePose(t, v > 0.3 ? 'wave' : 'roof', i * 0.5);
        p.root.p = [KP[i][0] + p.root.p[0], p.root.p[1] + (v > 0.3 ? Math.abs(Math.sin((t + i * 0.13) * 7)) * 4 : 0), KP[i][2]]; p.root.r = [0, KP[i][3], 0];
        ch.setPose(p); ch.face.set({ eyes: 'happy', mouth: v > 0.3 ? 'open' : 'grin' });
      });
      // cámara baja de frente, sube con la ola de luz
      const k = Ease.inOutSine(clamp(lt / 2.95));
      const boom = Math.max(0, impulse(t, TBOOM, 6, 22));
      setCam(cam, [lerp(8, 0, k), lerp(10, 22, k), lerp(124, 132, k)], [0, lerp(44, 78, k), lerp(0, -30, k)], { fov: lerp(52, 56, k) + 2 * boom, shakeAmt: 0.12 + 1.5 * boom, t });
      Z.sky.userData.update(t, cam);
      const P = postPlaza(postDefaults());
      P.bloom = [0.55 + 0.12 * v, 0.5, 1.0];
      P.grade.flash = 0.28 * fl;
      P.grade.flashColor = [1, 0.92, 0.8];
      P.grade.gain = [1.02, 1.0, 1.02];
      // sin desenfoque: el árbol y los fuegos artificiales deben verse nítidos
      // fundido muy corto al final (el audio también se desvanece)
      P.grade.fade = smoothstep(37.05, 37.3, t);
      return P;
    },
  };
}
