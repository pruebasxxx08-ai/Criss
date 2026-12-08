// Entry point: sets up the renderer + post-processing chain and exposes a deterministic
// window.renderAt(t) used by the offline renderer (render.js) and the preview tool.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { W, H, WorldPass, gradeMaterial } from './fx.js';
import { loadFonts } from './font.js';
import { Director } from './director.js';

const params = new URLSearchParams(location.search);
const SAMPLES = +(params.get('msaa') ?? 4);

async function boot() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.autoClear = true;
  document.body.appendChild(renderer.domElement);
  if (params.has('preview')) document.body.classList.add('preview');

  const tl = await (await fetch('/data/timeline.json')).json();
  await loadFonts();

  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, rt);
  const wp = new WorldPass(renderer, SAMPLES);
  composer.addPass(wp);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.5, 0.5, 0.86);
  composer.addPass(bloom);
  const grade = new ShaderPass(gradeMaterial());
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  const ctx = { tl, renderer, wp, bloom, grade, composer };
  const director = new Director(ctx);
  window.director = director;

  const gl = renderer.getContext();
  const buf = new Uint8Array(W * H * 4);

  window.renderAt = (t) => {
    director.update(t);
    composer.render();
    return true;
  };
  // raw RGBA (bottom-up rows) as base64
  window.grab = async () => {
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    if (buf.toBase64) return buf.toBase64();
    const blob = new Blob([buf]);
    const url = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
    return url.slice(url.indexOf(',') + 1);
  };
  const px = new Uint8Array(4);
  window.sync = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return true; };
  window.png = () => renderer.domElement.toDataURL('image/png');
  // warm-up: compile every world's shaders once so the first real frames are not slow
  window.warm = () => {
    for (const s of director.seq) { s.w.update(s.t0 + 0.01); renderer.compile(s.w.scene, s.w.camera); }
    return true;
  };
  // live preview in a normal browser: ?preview&t=12.3 or ?preview&play
  if (params.has('preview')) {
    let t = +(params.get('t') ?? 0);
    if (params.has('play')) {
      const audio = new Audio('/out/audio.wav');
      const t0 = performance.now();
      audio.currentTime = t; audio.play().catch(() => {});
      const loop = () => { window.renderAt(t + (performance.now() - t0) / 1000); requestAnimationFrame(loop); };
      loop();
    } else window.renderAt(t);
  }
  window.ready = true;
}

boot().catch((e) => { console.error('BOOT ERROR', e && (e.stack || e)); window.bootError = String(e && (e.stack || e)); });
