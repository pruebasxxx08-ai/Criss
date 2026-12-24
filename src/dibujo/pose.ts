// Poses. Se escriben como objetivos (dónde van manos, pies, cadera y mirada) y el esqueleto
// se resuelve al final con cinemática inversa. Así los golpes conectan exactamente donde deben.
import { type Q4, type V3, add, clamp, cross, dot, frame, len, lerp, mix3, mul, norm, qbasis, qconj, qeuler, qmul, qrot, qslerp, sub, qaxis } from './mates';
import { ARM_DIR, Bn, FO_LEN, NB, PARENT, SH_LEN, TH_LEN, UP_LEN } from './esqueleto';

export type HandShape = 'puno' | 'abierta' | 'palma' | 'garra' | 'agarre' | 'dedo';

/** Mano: x = hacia fuera, y = arriba, z = delante; relativo al hombro, en ejes del pecho.
 *  Con `m`, los ejes son los del actor: sirve para golpes que van rectos hacia el rival. */
export interface HandSpec { p: V3; e?: V3; th?: V3; aim?: V3; s?: HandShape; m?: boolean }
/** Pie: tobillo en ejes del actor (y = 0.075 pisa suelo) o, con `air`, relativo a la cadera. */
export interface FootSpec { p: V3; k?: V3; yaw?: number; pitch?: number; air?: boolean; toe?: number }
export interface PoseSpec {
  hip?: V3;           // desplazamiento de la cadera: x izq, y altura absoluta, z delante
  hr?: V3;            // giro de cadera (guiñada, cabeceo, alabeo)
  sp?: V3;            // torsión de columna y pecho respecto a la cadera
  hd?: V3;            // mirada respecto al frente del actor
  L: HandSpec; R: HandSpec;
  fL: FootSpec; fR: FootSpec;
}

export interface Arm { v: V3; pole: V3; q: Q4 }
export interface Leg { v: V3; pole: V3; q: Q4; g: V3; ground: boolean; toe: number }
export interface Pose {
  hip: V3; qh: Q4; qs: Q4; qc: Q4; qLook: Q4;
  aL: Arm; aR: Arm; lL: Leg; lR: Leg;
  sL: HandShape; sR: HandShape;
}

const STAND = 0.965;
/** Base de reposo de la mano izquierda: dedos = ARM_DIR, pulgar = +Z. */
const REST_HAND_L = qbasis(ARM_DIR, cross([0, 0, 1], ARM_DIR), [0, 0, 1]);
const REST_HAND_R = qbasis([-ARM_DIR[0], ARM_DIR[1], 0], cross([0, 0, 1], [-ARM_DIR[0], ARM_DIR[1], 0]), [0, 0, 1]);

/** Orientación mundial para que los dedos apunten a `aim` y el pulgar hacia `th`. */
function handQ(aim: V3, th: V3, left: boolean): Q4 {
  const d = norm(aim);
  let t = sub(th, mul(d, dot(th, d)));
  if (len(t) < 1e-3) t = sub([0, 1, 0.01], mul(d, d[1]));
  t = norm(t);
  return qmul(qbasis(d, cross(t, d), t), qconj(left ? REST_HAND_L : REST_HAND_R));
}

export function compile(s: PoseSpec, mirror = false): Pose {
  if (mirror) s = mirrorSpec(s);
  const hip = s.hip ?? [0, STAND, 0], hr = s.hr ?? [0, 0, 0], sp = s.sp ?? [0, 0, 0], hd = s.hd ?? [0, 0, 0];
  const qh = qeuler(hr[0], hr[1], hr[2]);
  const qs = qeuler(sp[0] * 0.4, sp[1] * 0.45, sp[2] * 0.45), qc = qeuler(sp[0] * 0.6, sp[1] * 0.55, sp[2] * 0.55);
  const alPecho = qconj(qmul(qmul(qh, qs), qc));
  const arm = (h: HandSpec, sd: 1 | -1): Arm => {
    const fl = (v: V3): V3 => { const w: V3 = [v[0] * sd, v[1], v[2]]; return h.m ? qrot(alPecho, w) : w; };
    const v = fl(h.p), pole = norm(fl(h.e ?? [0.55, -0.8, -0.25]));
    // Dirección del antebrazo aproximada para alinear la muñeca cuando no hay `aim`.
    const L = clamp(len(v), 0.08, UP_LEN + FO_LEN - 0.004), d = norm(v);
    const el = elbow([0, 0, 0], d, L, UP_LEN, FO_LEN, pole);
    const fore = norm(sub(mul(d, L), el));
    const aim = h.aim ? fl(h.aim) : fore;
    return { v, pole, q: handQ(aim, fl(h.th ?? [-0.3, 1, 0.1]), sd > 0) };
  };
  const leg = (f: FootSpec, sd: 1 | -1): Leg => {
    const x = f.air ? f.p[0] * sd : f.p[0] * sd;
    const g: V3 = [x, f.p[1], f.p[2]];
    const root: V3 = add(hip, qrot(qh, [0.092 * sd, -0.03, 0]));
    const v = f.air ? qrot(qh, g) : sub(g, root);
    const kn = f.k ?? [0.22, 0.05, 1];
    let pole = norm([kn[0] * sd, kn[1], kn[2]]);
    if (f.air) pole = qrot(qh, pole);
    let q = qeuler((f.yaw ?? 14) * sd, f.pitch ?? 0, 0);
    if (f.air) q = qmul(qh, q);
    return { v, pole, q, g: f.air ? add(root, v) : g, ground: !f.air && f.p[1] < 0.12, toe: f.toe ?? 0 };
  };
  return { hip, qh, qs, qc, qLook: qeuler(hd[0], hd[1], hd[2]), aL: arm(s.L, 1), aR: arm(s.R, -1), lL: leg(s.fL, 1), lR: leg(s.fR, -1), sL: s.L.s ?? 'puno', sR: s.R.s ?? 'puno' };
}

export function mirrorSpec(s: PoseSpec): PoseSpec {
  const r = (v?: V3): V3 | undefined => (v ? [-v[0], v[1], -v[2]] : undefined);
  const o: PoseSpec = { L: s.R, R: s.L, fL: s.fR, fR: s.fL };
  if (s.hip) o.hip = [-s.hip[0], s.hip[1], s.hip[2]];
  const hr = r(s.hr), sp = r(s.sp), hd = r(s.hd);
  if (hr) o.hr = hr; if (sp) o.sp = sp; if (hd) o.hd = hd;
  return o;
}

/** Mezcla direcciones por arco y longitudes en línea recta: las extremidades describen curvas. */
function polar(a: V3, b: V3, t: number): V3 {
  const la = len(a), lb = len(b), da = norm(a), db = norm(b), c = clamp(dot(da, db), -1, 1);
  const L = lerp(la, lb, t);
  if (c > 0.9995) return mul(norm(mix3(da, db, t)), L);
  let ax = cross(da, db); if (len(ax) < 1e-3) ax = cross(da, [0, 1, 0.1]);
  return mul(qrot(qaxis(ax, Math.acos(c) * t), da), L);
}

export interface Timing { body: number; arms: number; legs: number; head: number }
export function blendPose(a: Pose, b: Pose, t: Timing, tDisc: number): Pose {
  const arm = (x: Arm, y: Arm): Arm => ({ v: polar(x.v, y.v, t.arms), pole: norm(polar(x.pole, y.pole, t.arms)), q: qslerp(x.q, y.q, t.arms) });
  const leg = (x: Leg, y: Leg): Leg => {
    const g = mix3(x.g, y.g, t.legs), ground = x.ground && y.ground;
    if (ground) { const d = Math.hypot(x.g[0] - y.g[0], x.g[2] - y.g[2]); if (d > 0.09) g[1] += Math.sin(Math.PI * clamp(t.legs)) * Math.min(0.13, d * 0.24); }
    return { v: polar(x.v, y.v, t.legs), pole: norm(polar(x.pole, y.pole, t.legs)), q: qslerp(x.q, y.q, t.legs), g, ground, toe: lerp(x.toe, y.toe, t.legs) };
  };
  return {
    hip: mix3(a.hip, b.hip, t.body), qh: qslerp(a.qh, b.qh, t.body), qs: qslerp(a.qs, b.qs, t.body), qc: qslerp(a.qc, b.qc, lerp(t.body, t.arms, 0.4)),
    qLook: qslerp(a.qLook, b.qLook, t.head), aL: arm(a.aL, b.aL), aR: arm(a.aR, b.aR), lL: leg(a.lL, b.lL), lR: leg(a.lR, b.lR),
    sL: tDisc < 0.5 ? a.sL : b.sL, sR: tDisc < 0.5 ? a.sR : b.sR,
  };
}

/** Codo/rodilla de una cadena de dos huesos. */
function elbow(S: V3, dir: V3, L: number, a: number, b: number, pole: V3): V3 {
  const x = clamp((L * L + a * a - b * b) / (2 * L), -a, a), h = Math.sqrt(Math.max(0, a * a - x * x));
  const [, y] = frame(dir, pole);
  return add(add(S, mul(dir, x)), mul(y, h));
}
/** Rotación que lleva (dirección, codo) de reposo a (dirección, codo) actual. */
function limbQ(rd: V3, rp: V3, d: V3, p: V3): Q4 {
  const [a, b, c] = frame(rd, rp), [x, y, z] = frame(d, p);
  return qmul(qbasis(x, y, z), qconj(qbasis(a, b, c)));
}

export interface Root { p: V3; q: Q4 }
export interface Reach { hand: 'L' | 'R'; at: V3; w: number }
export interface Solved { pos: V3[]; rot: Q4[] }

export interface SolveCtx { rest: readonly V3[]; scale: number }

export function solve(ctx: SolveCtx, P: Pose, root: Root, reach?: readonly Reach[], footLock = true): Solved {
  const { rest, scale: k } = ctx, pos: V3[] = new Array(NB), rot: Q4[] = new Array(NB);
  const off = (i: number): V3 => mul(sub(rest[i]!, rest[PARENT[i]!]!), k);
  const set = (i: number, q: Q4) => { const p = PARENT[i]!; pos[i] = add(pos[p]!, qrot(rot[p]!, off(i))); rot[i] = q; };
  pos[0] = add(root.p, qrot(root.q, mul(P.hip, k))); rot[0] = qmul(root.q, P.qh);
  set(Bn.spine, qmul(rot[0]!, P.qs)); set(Bn.chest, qmul(rot[Bn.spine]!, P.qc));
  // Mirada: el cuello reparte el giro entre pecho y objetivo, con límites naturales.
  const look = qmul(root.q, P.qLook);
  set(Bn.neck, qslerp(rot[Bn.chest]!, look, 0.42)); set(Bn.head, qslerp(rot[Bn.neck]!, look, 0.88));

  const doArm = (sd: 1 | -1) => {
    const o = sd > 0 ? Bn.clavL : Bn.clavR, A = sd > 0 ? P.aL : P.aR, qC = rot[Bn.chest]!;
    const armRest: V3 = [ARM_DIR[0] * sd, ARM_DIR[1], 0];
    // La clavícula acompaña: sube con el brazo en alto y se adelanta en los golpes largos.
    const d0 = norm(A.v), reachK = clamp(len(A.v) / 0.54);
    const lift = clamp(d0[1] + 0.35, 0, 1.35) * 21, fwd = clamp(d0[2] * reachK, -0.5, 1) * 17;
    const qCl = qmul(qC, qeuler(-fwd * sd, 0, lift * sd));
    set(o, qCl); set(o + 1, qC);
    const S = pos[o + 1]!;
    let T = add(S, qrot(qC, mul(A.v, k)));
    // Los objetivos se midieron desde el hombro en reposo: compensar el avance de la clavícula.
    const rs = add(pos[Bn.chest]!, qrot(qC, mul(sub(rest[o + 1]!, rest[Bn.chest]!), k)));
    T = add(T, mul(sub(rs, S), 0.6));
    for (const r of reach ?? []) if ((r.hand === 'L') === (sd > 0) && r.w > 0) T = mix3(T, r.at, r.w);
    const a = UP_LEN * k, b = FO_LEN * k, v = sub(T, S), L = clamp(len(v), Math.abs(a - b) + 0.03 * k, (a + b) * 0.998), d = norm(v);
    const pole = qrot(qC, A.pole), E = elbow(S, d, L, a, b, pole), W = add(S, mul(d, L));
    const ud = norm(sub(E, S)), fd = norm(sub(W, E)), out = norm(sub(E, mix3(S, W, a / (a + b))));
    const ref = len(sub(E, mix3(S, W, a / (a + b)))) > 0.004 ? out : pole;
    const rp: V3 = [0, 0, -1];
    rot[o + 1] = limbQ(armRest, rp, ud, ref);
    let qF = limbQ(armRest, rp, fd, ref);
    const qH = qmul(qC, A.q);
    // Reparte la mitad de la torsión de la muñeca en el antebrazo para que no se estrangule.
    const th0 = qrot(qF, [0, 0, 1]), th1 = qrot(qH, [0, 0, 1]);
    const p0 = norm(sub(th0, mul(fd, dot(th0, fd)))), p1v = sub(th1, mul(fd, dot(th1, fd)));
    if (len(p1v) > 0.15) { const p1 = norm(p1v); const ang = Math.atan2(dot(cross(p0, p1), fd), dot(p0, p1)); qF = qmul(qaxis(fd, clamp(ang, -2.4, 2.4) * 0.5), qF); }
    pos[o + 2] = E; rot[o + 2] = qF; pos[o + 3] = W; rot[o + 3] = qH;
  };
  doArm(1); doArm(-1);

  const doLeg = (sd: 1 | -1) => {
    const o = sd > 0 ? Bn.thighL : Bn.thighR, G = sd > 0 ? P.lL : P.lR;
    set(o, rot[0]!);
    const H = pos[o]!, a = TH_LEN * k, b = SH_LEN * k;
    const T = G.ground && footLock ? add(root.p, qrot(root.q, mul(G.g, k))) : add(H, qrot(root.q, mul(G.v, k)));
    const v = sub(T, H), L = clamp(len(v), 0.16 * k, (a + b) * 0.999), d = norm(v), pole = qrot(root.q, G.pole);
    const K = elbow(H, d, L, a, b, pole), A = add(H, mul(d, L));
    const kd = norm(sub(K, H)), sd2 = norm(sub(A, K)), ref = sub(K, mix3(H, A, a / (a + b)));
    const pr = len(ref) > 0.004 ? norm(ref) : pole, rdT = norm(sub(rest[o + 1]!, rest[o]!)), rdS = norm(sub(rest[o + 2]!, rest[o + 1]!));
    rot[o] = limbQ(rdT, [0, 0, 1], kd, pr);
    pos[o + 1] = K; rot[o + 1] = limbQ(rdS, [0, 0, 1], sd2, pr);
    pos[o + 2] = A; rot[o + 2] = qmul(root.q, G.q);
    const qT = qmul(rot[o + 2]!, qeuler(0, -G.toe, 0));
    set(o + 3, qT);
  };
  doLeg(1); doLeg(-1);
  return { pos, rot };
}

/** Punto del cuerpo en el mundo (para que los golpes conecten y los efectos se enganchen). */
export function bodyPoint(ctx: SolveCtx, s: Solved, bone: Bn, local: V3): V3 { return add(s.pos[bone]!, qrot(s.rot[bone]!, mul(local, ctx.scale))); }
