// Utilidades compartidas por las tomas.
import * as THREE from 'three';
import { DEG, track, spline, shake, impulse, clamp, smoothstep, fbm1 } from './util.js';
import { makeHero, addGoldArmor, makeAxe, envMap, envMapWarm, envGold } from './sets.js';
import { HeroFace, mouthOpen, autoBlink } from './face.js';

export const ASPECT = 1080 / 656;

export function mkScene({ bg = null, fog = null, env = null, envIntensity = 1 } = {}) {
  const s = new THREE.Scene();
  if (bg != null) s.background = new THREE.Color(bg);
  if (fog) s.fog = new THREE.Fog(fog[0], fog[1], fog[2]);
  if (env) { s.environment = env; s.environmentIntensity = envIntensity; }
  return s;
}
export function mkCam(fov = 35, near = 0.5, far = 9000) {
  const c = new THREE.PerspectiveCamera(fov, ASPECT, near, far);
  return c;
}
const _v = new THREE.Vector3();
export function setCam(cam, pos, target, { fov = null, roll = 0, shakeAmt = 0, t = 0, shakeFreq = 1 } = {}) {
  let p = pos;
  if (shakeAmt) { const s = shake(t, shakeAmt, shakeFreq, 7); p = [pos[0] + s[0], pos[1] + s[1], pos[2] + s[2]]; }
  cam.position.set(p[0], p[1], p[2]);
  cam.up.set(0, 1, 0);
  cam.lookAt(target[0], target[1], target[2]);
  if (roll) cam.rotateZ(roll * DEG);
  if (fov != null && cam.fov !== fov) { cam.fov = fov; }
  cam.aspect = ASPECT;
  cam.updateProjectionMatrix();
  return cam;
}
export function camDist(cam, p) { return cam.position.distanceTo(_v.set(p[0], p[1], p[2])); }

// Orienta un objeto hijo de un socket para que su +Y apunte a dirY y su +X hacia dirX (en espacio del personaje)
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
export function aimInChar(obj, char, dirY, dirX) {
  char.group.updateMatrixWorld(true);
  const rootQ = char.bones.root.getWorldQuaternion(_q1);
  const y = new THREE.Vector3(...dirY).normalize();
  const x = new THREE.Vector3(...dirX); x.addScaledVector(y, -x.dot(y)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  _m.makeBasis(x, y, z);
  const q = new THREE.Quaternion().setFromRotationMatrix(_m);
  const worldQ = rootQ.clone().multiply(q);
  const parentQ = obj.parent.getWorldQuaternion(_q2);
  obj.quaternion.copy(parentQ.invert().multiply(worldQ));
}
export function worldPos(obj) { obj.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld); }

// Héroe listo para usar: personaje + cara + (hacha) + (armadura)
export function heroRig(A, scene, { axe = false, armor = false, buff = 0, renderer = null, warmEnv = false } = {}) {
  const hero = makeHero(A);
  scene.add(hero.group);
  const face = new HeroFace(hero, hero.emCanvas);
  let ax = null;
  if (axe) { ax = makeAxe(1.6); hero.sockets.handR.add(ax); if (A.renderer) ax.userData.mesh.material.envMap = envGold(A.renderer); }
  if (armor) addGoldArmor(hero, A);
  hero.setBuff(buff);
  return { hero, face, axe: ax };
}

// Respiración / balanceo sutil para que nunca esté rígido
export function breath(t, amt = 1) {
  return { spine: [Math.sin(t * 2.1) * 1.2 * amt, 0, 0], head: [Math.sin(t * 2.1 + 0.6) * 1.0 * amt, 0, 0], arm: Math.sin(t * 2.1 + 0.3) * 1.5 * amt };
}
export function add3(a, b) { return [(a[0] || 0) + (b[0] || 0), (a[1] || 0) + (b[1] || 0), (a[2] || 0) + (b[2] || 0)]; }

// Cara estándar con lip-sync y parpadeo
export function faceAuto(face, t, { eyes = 'open', mouthOverride = null, tears = 0, eyeGlow = 0, crossGlow = 0, blinkSeed = 1, noBlink = false, closedMouth = 'closed', blood = 0, eyeColor, crossColor } = {}) {
  let e = eyes;
  if (!noBlink && (e === 'open' || e === 'smug' || e === 'sad') && autoBlink(t, blinkSeed)) e = 'blink';
  let m = mouthOverride;
  if (m == null) { const o = mouthOpen(t); m = o < 0.22 ? closedMouth : o; }
  face.set({ eyes: e, mouth: m, tears, t, eyeGlow, crossGlow, blood, eyeColor, crossColor });
}

export function postDefaults() {
  return {
    bloom: [0.5, 0.45, 1.0], dof: null,
    grade: { vignette: 0.35, sat: 1.06, contrast: 1.05, lift: [0, 0, 0], gain: [1, 1, 1], flash: 0, flashColor: [1, 1, 1], chroma: 0.0012, grain: 0.018, speed: 0, speedCenter: [0.5, 0.5], speedColor: [1, 1, 1], radial: 0, radialCenter: [0.5, 0.5], fade: 0, fadeColor: [0, 0, 0] },
    exposure: 1.0,
  };
}

export { DEG, track, spline, shake, impulse, clamp, smoothstep, fbm1, mouthOpen };

// Hacha apoyada en el hombro derecho
export const AXE_SHOULDER = { armR: [-57, 0, -27], elbowR: 125 };
export function axeOnShoulder(R, dir = [-0.2, 0.55, -0.81], x = [0, 1, 0.3]) { aimInChar(R.axe, R.hero, dir, x); }
// Enfoque de profundidad de campo sobre un punto
export function dofOn(cam, p, aperture = 0.00015, maxblur = 0.012) { return [camDist(cam, p), aperture, maxblur]; }
// Rotación Y para que un objeto en 'from' mire hacia 'to'
export function faceYaw(from, to) { return Math.atan2(to[0] - from[0], to[2] - from[2]) / DEG; }
export function lerp3(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
