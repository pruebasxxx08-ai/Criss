// Laboratorio de poses: renderiza al héroe con una pose desde varios ángulos (t = índice de vista).
import * as THREE from 'three';
import { loadImage, imageToCanvas } from './rig.js';
import { buildAtlas } from './textures.js';
import { envMap, addLights, makeKing, makeDemon, makeKnight } from './sets.js';
import { mkScene, mkCam, setCam, aimInChar, heroRig } from './shotkit.js';
import { DEG } from './util.js';

export async function createLab({ renderer, post, W, H, opts }) {
  const img = await loadImage('assets/skin.png');
  const A = { renderer, heroSkin: imageToCanvas(img), atlas: buildAtlas(7), env: envMap(renderer) };
  const S = mkScene({ bg: 0x6a7a90, env: A.env, envIntensity: 0.5 });
  const grid = new THREE.GridHelper(160, 10, 0x333333, 0x555555); S.add(grid);
  addLights(S, { hemi: [0xcfe0ff, 0x404040, 1.6], key: { color: 0xffffff, int: 2.5, pos: [40, 80, 60], box: 60 }, rims: [{ color: 0xffffff, int: 1.5, pos: [-50, 40, -60] }] });
  const R = heroRig(A, S, { axe: !!opts.axe, armor: !!opts.armor, buff: opts.buff || 0 });
  let npc = null;
  if (opts.npc === 'king') npc = makeKing(); else if (opts.npc === 'demon') npc = makeDemon(); else if (opts.npc === 'knight') npc = makeKnight();
  if (npc) { npc.group.position.set(30, 0, 0); S.add(npc.group); npc.setPose({ root: {} }); }
  const cam = mkCam(opts.fov || 30);
  const views = opts.views || [[0, 20, 90], [-60, 20, 64], [-90, 22, 0], [60, 30, -60]];
  return {
    render(t) {
      const v = views[Math.round(t) % views.length];
      R.hero.setPose({ root: {}, ...(opts.pose || {}) });
      if (R.axe && opts.axeDir) aimInChar(R.axe, R.hero, opts.axeDir, opts.axeX || [0, 1, 0]);
      const ex = opts.exprs ? opts.exprs[Math.round(t) % opts.exprs.length] : [opts.eyes || 'open', opts.mouth ?? 0, 0];
      R.face.set({ eyes: ex[0], mouth: ex[1], tears: ex[2] || 0, t, eyeGlow: ex[3] || 0 });
      const tgt = opts.target || [0, 20, 0];
      setCam(cam, [tgt[0] + v[0], v[1] + (opts.camY || 0), tgt[2] + v[2]], tgt, { fov: opts.fov || 30 });
      post.setScene(S, cam); post.setDOF(false);
      post.bloom.strength = 0.3;
      const g = post.grade.uniforms; g.uFlash.value = 0; g.uSpeed.value = 0; g.uRadial.value = 0; g.uFade.value = 0;
      post.render();
    },
  };
}
