// Punto de entrada: expone window.APP para el driver de render (Playwright).
import * as THREE from 'three';
import { Post } from './post.js';
import { createFilm } from './film.js';

const APP = {
  renderer: null, post: null, program: null, W: 1080, H: 1920,
  async init(opts = {}) {
    const W = (this.W = opts.outW || 1080), H = (this.H = opts.outH || 1920);
    const canvas = document.getElementById('c');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', alpha: false });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = renderer;
    this.post = new Post(renderer, W, H, opts.ss || 1.0);
    this.program = await createFilm({ renderer, post: this.post, W, H, opts });
    return { ok: true, w: W, h: H };
  },
  frame(t) { this.program.render(t); return true; },
  grab() {
    const gl = this.renderer.getContext();
    const W = this.W, H = this.H;
    const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < px.length; i += CH) s += String.fromCharCode.apply(null, px.subarray(i, i + CH));
    return btoa(s);
  },
  frameAndGrab(t) { this.frame(t); return this.grab(); },
  debug(t) { return this.program.debug(t); },
  pick(t, x, y) { return this.program.pick(t, x, y); },
  info() { return this.program.info ? this.program.info() : {}; },
};
window.APP = APP;
window.THREE = THREE;
