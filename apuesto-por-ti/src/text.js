// Kinetic voxel typography: each sung word is its own voxel mesh that appears on its syllable.
import * as THREE from 'three';
import { textMesh } from './voxel.js';
import { clamp, easeOutBack, easeOutCubic, easeInCubic, smooth } from './util.js';

export const STYLE = {
  denji: { top: '#fff6c2', bottom: '#ffb21f', outline: '#2a1005', shine: 0.5 },
  denjiKey: { top: '#ffffff', bottom: '#ff8a1f', outline: '#2a1005', shine: 0.6, glow: 0.12 },
  reze: { top: '#ffe0f2', bottom: '#ff5fae', outline: '#2a0522', shine: 0.5 },
  rezeKey: { top: '#ffffff', bottom: '#c084fc', outline: '#1f0533', shine: 0.6, glow: 0.12 },
  white: { top: '#ffffff', bottom: '#dfe6ff', outline: '#14102a', shine: 0.3 },
  red: { top: '#ffd0d0', bottom: '#ff2e4c', outline: '#2a0008', shine: 0.5, glow: 0.15 },
  ice: { top: '#ffffff', bottom: '#7dd3fc', outline: '#06223a', shine: 0.6, glow: 0.1 },
  warm: { top: '#fff1c1', bottom: '#ff6a2b', outline: '#2a0a00', shine: 0.6, glow: 0.15 },
  green: { top: '#eaffd6', bottom: '#3ddc84', outline: '#032a12', shine: 0.5, glow: 0.2 },
  gold: { top: '#fffbe0', bottom: '#ffc21f', outline: '#2a1600', shine: 0.7, glow: 0.2 },
  chalk: { top: '#ffffff', bottom: '#e9f1ff', outline: null, shine: 0, glow: 0.05 },
  chalkY: { top: '#fffbe0', bottom: '#ffe066', outline: null, shine: 0, glow: 0.07 },
  chalkP: { top: '#ffe0f0', bottom: '#ff9cc2', outline: null, shine: 0, glow: 0.07 },
  purple: { top: '#f3e8ff', bottom: '#a855f7', outline: '#1f0533', shine: 0.6, glow: 0.1 },
  cyan: { top: '#ffffff', bottom: '#38e8ff', outline: '#04202a', shine: 0.6, glow: 0.12 },
  // Hakari (casino gold / jackpot green) and Kirara (star pink / violet)
  hakari: { top: '#fffbe6', bottom: '#ffc21f', outline: '#2a1400', shine: 0.6, glow: 0.14 },
  hakariKey: { top: '#ffffff', bottom: '#2bff88', outline: '#022a14', shine: 0.7, glow: 0.22 },
  kirara: { top: '#fff0fb', bottom: '#ff5fd0', outline: '#2a0526', shine: 0.6, glow: 0.12 },
  kiraraKey: { top: '#ffffff', bottom: '#b794ff', outline: '#16073a', shine: 0.7, glow: 0.2 },
  jackpot: { top: '#ffffff', bottom: '#ff3355', outline: '#2a0008', shine: 0.7, glow: 0.25 },
  neon: { top: '#eafff6', bottom: '#2bff88', outline: '#011a0c', shine: 0.5, glow: 0.35 },
  starW: { top: '#ffffff', bottom: '#cfe8ff', outline: '#0b1030', shine: 0.5, glow: 0.3 },
  ink: { top: '#ffffff', bottom: '#d4d4d8', outline: '#000000', shine: 0.2, glow: 0.05 },
};

/**
 * A block of lyric lines laid out in rows. rows: [{line:'L1', y, size, style, keyStyle, keys:[...], anim, maxW}]
 */
export class LyricBlock {
  constructor(tl, rows, opts = {}) {
    this.group = new THREE.Group();
    this.words = [];
    this.opts = opts;
    const lines = Object.fromEntries(tl.lines.map((l) => [l.id, l]));
    for (const r of rows) {
      const line = lines[r.line];
      if (!line) throw new Error('missing line ' + r.line);
      const ws = r.words ? line.words.filter((w) => r.words.includes(w.w)) : line.words;
      const sty = STYLE[r.style || line.who] || STYLE.white;
      const keySty = STYLE[r.keyStyle || line.who + 'Key'] || sty;
      const maxW = r.maxW ?? 19;
      const items = ws.map((w) => {
        const isKey = (r.keys || []).includes(w.w);
        const s = isKey ? keySty : sty;
        const m = textMesh(w.w, { top: s.top, bottom: s.bottom, outline: s.outline, shine: s.shine, glow: s.glow || 0, depth: isKey ? (r.keyDepth ?? 3.2) : (r.depth ?? 2.2), seed: Math.floor(w.t * 1000) });
        let size = (isKey ? (r.keySize ?? r.size * 1.5) : r.size);
        const vw = m.userData.w + (s.outline ? 2 : 0); // visible width incl. outline
        if (vw * size > maxW) size = maxW / vw; // auto-fit long words
        return { w, m, size, isKey, width: vw * size, height: 8 * size };
      });
      // wrap into sub-rows
      const gap = (r.gap ?? 8) * r.size;
      const sub = []; let cur = []; let cw = 0;
      for (const it of items) {
        const forceBreak = (r.breakBefore || []).includes(it.w.w) || (it.isKey && r.keyOwnRow);
        if (cur.length && (cw + gap + it.width > maxW || forceBreak)) { sub.push(cur); cur = []; cw = 0; }
        cw += (cur.length ? gap : 0) + it.width; cur.push(it);
        if (it.isKey && r.keyOwnRow) { sub.push(cur); cur = []; cw = 0; }
      }
      if (cur.length) sub.push(cur);
      let y = r.y;
      for (const row of sub) {
        const rowH = Math.max(...row.map((i) => i.height));
        const total = row.reduce((a, i, k) => a + i.width + (k ? gap : 0), 0);
        let x = -total / 2 + (r.x || 0);
        if (r.align === 'left') x = r.x || 0;
        for (const it of row) {
          it.m.scale.setScalar(it.size);
          const bx = x + it.width / 2, by = y - rowH / 2;
          it.base = new THREE.Vector3(bx, by, r.z || 0);
          it.m.position.copy(it.base);
          it.anim = (it.isKey && r.keyAnim) || r.anim || 'assemble';
          it.exit = r.exit ?? null;
          it.rowCfg = r;
          this.group.add(it.m);
          this.words.push(it);
          x += it.width + gap;
        }
        y -= rowH + (r.lineGap ?? 2.2 * r.size * 1.6);
      }
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const it of this.words) {
      minX = Math.min(minX, it.base.x - it.width / 2); maxX = Math.max(maxX, it.base.x + it.width / 2);
      minY = Math.min(minY, it.base.y - it.height / 2); maxY = Math.max(maxY, it.base.y + it.height / 2);
    }
    this.bbox = { minX, maxX, minY, maxY };
  }
  /** world-space center of the laid-out text */
  center() {
    this.group.updateMatrixWorld(true);
    const b = this.bbox;
    return this.group.localToWorld(new THREE.Vector3((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, 0));
  }

  /** time-driven animation of every word */
  update(t, beat, o = {}) {
    for (const it of this.words) {
      const u = it.m.material.uniforms;
      const ta = it.w.t - (o.lead ?? 0.07);
      const dt = t - ta;
      const show = dt >= 0;
      it.m.visible = show;
      if (!show) continue;
      u.uTime.value = t;
      let sc = 1, dx = 0, dy = 0, dz = 0, rz = 0;
      switch (it.anim) {
        case 'assemble': {
          u.uAssemble.value = clamp(dt / 0.42); u.uScatter.value = it.isKey ? 28 : 18; u.uStagger.value = 0.7;
          break;
        }
        case 'pop': {
          u.uAssemble.value = 1; sc = easeOutBack(dt / 0.26, 2.2); break;
        }
        case 'slam': {
          u.uAssemble.value = 1; const k = clamp(dt / 0.17); sc = 1 + 1.5 * Math.pow(1 - k, 3); dz = 8 * Math.pow(1 - k, 2);
          if (k >= 1) { const after = dt - 0.17; sc *= 1 + 0.1 * Math.exp(-after * 10) * Math.cos(after * 40); }
          break;
        }
        case 'drop': {
          u.uAssemble.value = 1; const k = clamp(dt / 0.35); dy = 14 * (1 - easeOutBounce(k)); break;
        }
        case 'type': {
          u.uScatter.value = 0; u.uStagger.value = 12; u.uStagRand.value = 0; u.uAssemble.value = clamp(dt / 0.35); break;
        }
        case 'zoom': {
          u.uAssemble.value = 1; const k = easeOutCubic(dt / 0.3); sc = 0.2 + 0.8 * k; dz = -30 * (1 - k); break;
        }
        default: u.uAssemble.value = 1;
      }
      // idle life: float + beat bounce
      const bp = beat ? beat.pulse(t, 9) : 0;
      sc *= 1 + (it.isKey ? 0.07 : 0.035) * bp;
      dy += Math.sin(t * 2.1 + it.base.x * 0.4) * (o.float ?? 0.12);
      // exit
      if (o.exitAt !== undefined && t > o.exitAt) {
        const e = t - o.exitAt;
        if (o.exitStyle === 'explode') { u.uExplode.value = clamp(e / (o.exitDur ?? 0.9)) * 1.25; u.uExplodeForce.value = o.force ?? 45; u.uForward.value = o.forward ?? 0.8; u.uCenter.value.set(-it.base.x / it.size, -it.base.y / it.size, 0); }
        else if (o.exitStyle === 'drop') { dy -= 40 * easeInCubic(e / 0.5); }
        else if (o.exitStyle === 'shrink') { sc *= 1 - easeInCubic(e / 0.25); if (e > 0.25) it.m.visible = false; }
      } else { u.uExplode.value = 0; }
      u.uWave.value = o.wave ?? 0; u.uJitter.value = o.jitter ?? 0;
      it.m.scale.setScalar(it.size * sc);
      it.m.position.set(it.base.x + dx, it.base.y + dy, it.base.z + dz);
      it.m.rotation.z = rz;
    }
  }
  setFog(color, near, far) {
    for (const it of this.words) { const u = it.m.material.uniforms; u.uFogColor.value.set(color); u.uFogNear.value = near; u.uFogFar.value = far; }
  }
}

export function easeOutBounce(x) {
  const n1 = 7.5625, d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
  return n1 * (x -= 2.625 / d1) * x + 0.984375;
}

export { smooth };
