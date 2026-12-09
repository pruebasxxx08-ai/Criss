// PLANTILLA DE TOMA — copiar esta función a un archivo shots_*.js, renombrarla y registrarla en film.js (SHOTS).
// Una toma es una función pura del tiempo: build una vez, update(lt, t) en cada cuadro.
//   lt = segundos desde el inicio de la toma,  t = segundos absolutos de la película (para lip-sync/letra).
import * as THREE from 'three';
import { mkScene, mkCam, setCam, heroRig, breath, add3, faceAuto, postDefaults, dofOn,
  AXE_SHOULDER, axeOnShoulder, DEG, track, smoothstep } from './shotkit.js';
import { addLights, setCourtyard } from './sets.js';
import { makeSky } from './world.js';
import { Sparkles } from './fx.js';
import { Ease, spring } from './util.js';

export function SXX(A) {
  // 1) escena + escenario + luces
  const S = mkScene({ bg: 0x8fb4e0, fog: [0x8fb4e0, 200, 900], env: A.env, envIntensity: 0.4 });
  S.add(setCourtyard(A));               // o setThroneRoom / setBattlements / setTown / setTowerTop / setRubble
  const sky = makeSky({ sunDir: [0.5, 0.4, -0.7] }); S.add(sky);
  addLights(S, {
    hemi: [0xcfe0ff, 0x5a4a38, 1.0],
    key: { color: 0xfff0d8, int: 3.0, pos: [-60, 80, 60], target: [0, 20, 0], box: 60 },   // sombras
    rims: [{ color: 0xffc070, int: 1.5, pos: [50, 30, -50], target: [0, 26, 0] }],         // contraluz
  });
  // 2) personaje (32 u. de alto; cabeza de y=24 a 32). opciones: axe, armor, buff (0..1 músculos)
  const R = heroRig(A, S, { axe: true, buff: 0 });
  const fx = new Sparkles({ n: 12, seed: 1, center: [0, 28, 4], radius: [10, 8, 6] });
  S.add(fx.obj);
  const cam = mkCam(36);

  return {
    scene: S, camera: cam,
    update(lt, t) {
      const b = breath(t);
      // 3) pose: ángulos en grados [x,y,z]. Brazo adelante = x negativo. Abrir brazo der = z negativo, izq = z positivo.
      //    codos/rodillas: un número (doblez). cabeza x negativo = mirar arriba.
      const golpe = spring(t, 5.0, 14, 6);          // rebote al tiempo absoluto 5.0 s (p.ej. una sílaba)
      R.hero.setPose({
        root: { p: [0, 0, 0], r: [0, -20, 0] },
        spine: add3([-4, 0, 0], b.spine),
        head: add3([-6, -10, 0], b.head),
        ...AXE_SHOULDER,                            // hacha al hombro (brazo derecho)
        armL: [-30 - 20 * golpe, 0, 15], elbowL: 40,
        legR: [2, 0, -4], legL: [-2, 0, 4],
      });
      R.hero.setTime(t);
      axeOnShoulder(R);
      // 4) cara: eyes 'open'|'smug'|'closed'|'sad'|'happy'...  la boca hace lip-sync solo con la letra (face.js LYRICS)
      faceAuto(R.face, t, { eyes: 'smug', blinkSeed: 3, closedMouth: 'smile' });
      sky.userData.update(t, cam);
      fx.update(t, 0.5);
      // 5) cámara: vista 3/4 (la cara solo existe en el frente de la cabeza: evitar perfiles puros)
      const k = Ease.inOutSine(Math.min(lt / 2, 1));
      setCam(cam, [-14 + 6 * k, 24, 46 - 6 * k], [0, 24, 0], { fov: 36, shakeAmt: 0.1, t });
      // 6) post: bloom [fuerza, radio, umbral], DOF, gradación de color
      const P = postDefaults();
      P.dof = dofOn(cam, [0, 28, 3]);
      P.grade.flash = 0.5 * Math.exp(-Math.max(0, t - 5.0) * 10) * (t >= 5 ? 1 : 0);
      return P;
    },
  };
}
