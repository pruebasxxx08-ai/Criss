// Deterministic voxel particle systems: every position is computed from t (no state).
import * as THREE from 'three';
import { voxelMesh, col } from './voxel.js';
import { rng, clamp } from './util.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export class CubeCloud {
  constructor(n, colors, opts = {}) {
    const R = rng(opts.seed ?? 99);
    const vox = [];
    for (let i = 0; i < n; i++) {
      const c = colors[Math.floor(R() * colors.length)];
      vox.push({ x: 0, y: 0, z: 0, c: col(typeof c === 'string' ? c : c.c), g: (typeof c === 'string' ? (opts.glow ?? 0.8) : c.g) });
    }
    this.mesh = voxelMesh(vox, { ...opts, seed: (opts.seed ?? 99) + 1 });
    this.n = n;
    this.R = rng((opts.seed ?? 99) + 7);
    this.rand = Array.from({ length: n }, () => [this.R(), this.R(), this.R(), this.R(), this.R(), this.R()]);
  }
  set(i, x, y, z, s, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _p.set(x, y, z); _e.set(rx, ry, rz); _q.setFromEuler(_e); _s.set(s * sx, s * sy, s * sz);
    _m.compose(_p, _q, _s);
    this.mesh.setMatrixAt(i, _m);
  }
  done() { this.mesh.instanceMatrix.needsUpdate = true; }
}

/** spherical burst (explosions, fireworks, confetti) */
export class Burst extends CubeCloud {
  constructor(n, colors, o = {}) {
    super(n, colors, o);
    Object.assign(this, { t0: o.t0 ?? 0, speed: o.speed ?? 30, drag: o.drag ?? 2.2, gravity: o.gravity ?? 12, life: o.life ?? 1.6, size: o.size ?? 0.6, origin: o.origin || new THREE.Vector3(), flat: o.flat ?? 0.6, spin: o.spin ?? 8, ring: o.ring ?? 0 });
  }
  update(t) {
    const dt = t - this.t0;
    this.mesh.visible = dt >= 0 && dt < this.life * 1.3;
    if (!this.mesh.visible) return;
    for (let i = 0; i < this.n; i++) {
      const r = this.rand[i];
      // direction on sphere (optionally a flat ring)
      const th = r[0] * Math.PI * 2, u = this.ring ? (r[1] - 0.5) * 0.15 : r[1] * 2 - 1;
      const sq = Math.sqrt(1 - u * u);
      const dir = [sq * Math.cos(th), u, sq * Math.sin(th) * this.flat];
      const sp = this.speed * (0.35 + 0.65 * r[2]);
      const k = this.drag;
      const f = (1 - Math.exp(-k * dt)) / k;
      const life = this.life * (0.55 + 0.45 * r[3]);
      const a = clamp(dt / life);
      const s = this.size * (0.5 + r[4]) * Math.pow(1 - a, 0.6);
      this.set(i, this.origin.x + dir[0] * sp * f, this.origin.y + dir[1] * sp * f - 0.5 * this.gravity * dt * dt, this.origin.z + dir[2] * sp * f, s,
        dt * this.spin * r[5], dt * this.spin * r[0], dt * this.spin * r[1]);
    }
    this.done();
  }
}

/** looping field: rain / snow / rising hearts. box: [w,h,d] centered at center */
export class Field extends CubeCloud {
  constructor(n, colors, o = {}) {
    super(n, colors, o);
    Object.assign(this, { box: o.box || [40, 60, 30], center: o.center || new THREE.Vector3(), vel: o.vel ?? -20, sway: o.sway ?? 0, size: o.size ?? 0.4, stretch: o.stretch ?? 1, spin: o.spin ?? 0, axis: o.axis || 'y' });
  }
  update(t) {
    const [W, H, D] = this.box;
    for (let i = 0; i < this.n; i++) {
      const r = this.rand[i];
      const v = this.vel * (0.7 + 0.6 * r[3]);
      let x = (r[0] - 0.5) * W, y = (r[1] - 0.5) * H, z = (r[2] - 0.5) * D;
      if (this.axis === 'y') { y = ((((r[1] * H + v * t) % H) + H) % H) - H / 2; x += Math.sin(t * (1 + r[4] * 2) + r[5] * 6) * this.sway; }
      else { z = ((((r[2] * D + v * t) % D) + D) % D) - D / 2; }
      const s = this.size * (0.6 + 0.8 * r[4]);
      const sy = this.axis === 'y' ? this.stretch : 1, sz = this.axis === 'z' ? this.stretch : 1;
      this.set(i, this.center.x + x, this.center.y + y, this.center.z + z, s, t * this.spin * r[5], t * this.spin * r[4], 0, 1, sy, sz);
    }
    this.done();
  }
}
