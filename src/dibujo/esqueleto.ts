// Esqueleto. En reposo el personaje mira a +Z, con +Y arriba; su izquierda es +X.
// Todos los huesos tienen rotación identidad en reposo, así cada giro se expresa en ejes del cuerpo.
import { type V3, DEG } from './mates';

export enum Bn {
  hips, spine, chest, neck, head,
  clavL, armL, foreL, handL,
  clavR, armR, foreR, handR,
  thighL, shinL, footL, toeL,
  thighR, shinR, footR, toeR,
}
export const NB = 21;
export const PARENT: readonly number[] = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19];

export type BuildName = 'delgado' | 'atletico' | 'musculoso' | 'coloso' | 'femenino';

export interface Build {
  /** Escala global de estatura. */
  scale: number;
  sh: number; chest: number; chestD: number; waist: number; hip: number;
  arm: number; leg: number; neck: number; head: number; hand: number;
  muscle: number; bust: number;
}
export const BUILDS: Record<BuildName, Build> = {
  delgado: { scale: 0.98, sh: 0.176, chest: 0.92, chestD: 0.92, waist: 0.92, hip: 0.95, arm: 0.88, leg: 0.92, neck: 0.88, head: 1.04, hand: 1.08, muscle: 0.7, bust: 0 },
  atletico: { scale: 1, sh: 0.195, chest: 1.04, chestD: 1.02, waist: 0.96, hip: 0.98, arm: 1.06, leg: 1, neck: 1, head: 1.02, hand: 1.18, muscle: 1, bust: 0 },
  musculoso: { scale: 1.05, sh: 0.228, chest: 1.24, chestD: 1.2, waist: 1.06, hip: 1.04, arm: 1.36, leg: 1.16, neck: 1.28, head: 0.99, hand: 1.3, muscle: 1.25, bust: 0 },
  coloso: { scale: 1.2, sh: 0.262, chest: 1.44, chestD: 1.4, waist: 1.3, hip: 1.18, arm: 1.7, leg: 1.36, neck: 1.6, head: 0.92, hand: 1.55, muscle: 1.3, bust: 0 },
  femenino: { scale: 0.95, sh: 0.16, chest: 0.86, chestD: 0.88, waist: 0.8, hip: 1.03, arm: 0.76, leg: 0.95, neck: 0.78, head: 1.06, hand: 0.98, muscle: 0.35, bust: 1 },
};

/** Ángulo de los brazos en reposo respecto a la horizontal. */
export const REST_ARM = 48 * DEG;
export const ARM_DIR: V3 = [Math.cos(REST_ARM), -Math.sin(REST_ARM), 0];
export const UP_LEN = 0.285, FO_LEN = 0.255, TH_LEN = 0.44, SH_LEN = 0.42;

/** Posiciones de reposo de cada articulación (sin escala global). */
export function restJoints(b: Build): V3[] {
  const S: V3 = [b.sh, 1.405, -0.012];
  const E: V3 = [S[0] + ARM_DIR[0] * UP_LEN, S[1] + ARM_DIR[1] * UP_LEN, S[2]];
  const W: V3 = [E[0] + ARM_DIR[0] * FO_LEN, E[1] + ARM_DIR[1] * FO_LEN, E[2]];
  const hx = 0.092 * b.hip;
  const H: V3 = [hx, 0.935, 0], K: V3 = [hx + 0.008, 0.935 - TH_LEN, 0.008], A: V3 = [hx + 0.012, 0.935 - TH_LEN - SH_LEN, -0.012];
  const T: V3 = [hx + 0.016, 0.034, 0.098];
  const m = (p: V3): V3 => [-p[0], p[1], p[2]];
  const cl: V3 = [0.035, 1.415, 0];
  return [
    [0, 0.965, 0], [0, 1.065, 0], [0, 1.2, 0], [0, 1.455, -0.012], [0, 1.535, 0],
    cl, S, E, W, m(cl), m(S), m(E), m(W),
    H, K, A, T, m(H), m(K), m(A), m(T),
  ];
}
