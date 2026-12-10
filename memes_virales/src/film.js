// Programa "film": la animación completa como una lista de tomas en el tiempo.
import * as THREE from 'three';
import { loadImage, imageToCanvas } from './rig.js';
import { buildAtlas } from './textures.js';
import { envMap, envMapWarm } from './sets.js';
import * as SA from './shots_a.js';
import * as SB from './shots_b.js';
import { setLyricsFromConfig } from './face.js';
import { setPointScale } from './fx.js';
import { NAVIDAD_SHOTS, NAVIDAD_END } from './film_navidad.js';
import { GYM_SHOTS, GYM_END } from './film_gym.js';

// Película 'gordolfo' (meme de los psicólogos). Las demás películas se registran en FILMS (abajo).
export const SHOTS = [
  ['S01', 0.0, 1.333, SA.S01],
  ['S02', 1.333, 3.6, SA.S02],
  ['S03', 3.6, 4.9, SA.S03],
  ['S04', 4.9, 7.1, SA.S04],
  ['S05', 7.1, 9.35, SA.S05],
  ['S05b', 9.35, 10.2, SA.S05b],
  ['S06', 10.2, 12.167, SA.S06],
  ['S07', 12.167, 14.5, SA.S07],
  ['S08', 14.5, 16.367, SA.S08],
  ['S09', 16.367, 18.167, SA.S09],
  ['S10', 18.167, 19.267, SB.S10],
  ['S11', 19.267, 20.1, SB.S11],
  ['S12', 20.1, 21.9, SB.S12],
  ['S13', 21.9, 23.633, SB.S13],
  ['S14', 23.633, 24.767, SB.S14],
  ['S15', 24.767, 25.533, SB.S15],
  ['S16', 25.533, 26.667, SB.S16],
  ['S17', 26.667, 27.567, SB.S17],
  ['S18', 27.567, 29.0, SB.S18],
].filter(s => typeof s[3] === 'function');

export const FILM_END = 28.8;

// Películas disponibles: --opts '{"film":"navidad"}'. 'config' = meme.json del que se lee la letra (lip-sync).
export const FILMS = {
  gordolfo: { shots: SHOTS, end: FILM_END },
  navidad: { pointRef: 740, shots: NAVIDAD_SHOTS, end: NAVIDAD_END, config: 'proyectos/navidad/meme.json' },
  gym: { pointRef: 740, shots: GYM_SHOTS, end: GYM_END, config: 'proyectos/gym/meme.json' },
};

export async function createFilm({ renderer, post, W, H, opts }) {
  const film = FILMS[opts.film || 'gordolfo'];
  const SHOTS = film.shots.filter(s => typeof s[3] === 'function');
  let cfg = null;
  if (film.config) {
    cfg = await (await fetch(film.config)).json();
    if (cfg.letra) setLyricsFromConfig(cfg.letra);
  }
  // tamaño de partículas proporcional a la resolución interna (referencia: la resolución con que se afinó cada película)
  setPointScale((H * +(opts.ss || 1.5)) / (film.pointRef || 984));
  const img = await loadImage('assets/skin.png');
  const A = {
    renderer,
    heroSkin: imageToCanvas(img),
    atlas: buildAtlas(7),
    env: envMap(renderer),
    envWarm: envMapWarm(renderer),
    cfg, W, H,
  };
  const cache = new Map();
  let last = null;
  const getShot = (t) => {
    let s = SHOTS.find(s => t >= s[1] && t < s[2]);
    if (!s) s = t < SHOTS[0][1] ? SHOTS[0] : SHOTS[SHOTS.length - 1];
    if (opts.only) s = SHOTS.find(x => x[0] === opts.only) || s;
    return s;
  };
  return {
    render(t) {
      const s = getShot(t);
      if (!cache.has(s[0])) {
        // liberar tomas viejas para no acumular memoria
        if (cache.size > 2) { const k = cache.keys().next().value; cache.delete(k); }
        cache.set(s[0], s[3](A));
      }
      const shot = cache.get(s[0]);
      const P = shot.update(t - s[1], t);
      if (opts.cam) { const c = opts.cam; shot.camera.position.set(c[0], c[1], c[2]); shot.camera.lookAt(c[3], c[4], c[5]); shot.camera.fov = c[6] || 40; shot.camera.updateProjectionMatrix(); P.dof = null; }
      if (Math.abs(shot.camera.aspect - W / H) > 1e-4) { shot.camera.aspect = W / H; shot.camera.updateProjectionMatrix(); }
      post.setScene(shot.scene, shot.camera);
      post.bloom.strength = P.bloom[0]; post.bloom.radius = P.bloom[1]; post.bloom.threshold = P.bloom[2];
      if (P.dof) post.setDOF(true, P.dof[0], P.dof[1], P.dof[2]); else post.setDOF(false);
      const g = post.grade.uniforms, G = P.grade;
      g.uVignette.value = G.vignette; g.uSat.value = G.sat; g.uContrast.value = G.contrast;
      g.uLift.value.set(...G.lift); g.uGain.value.set(...G.gain);
      g.uFlash.value = G.flash; g.uFlashColor.value.set(...G.flashColor);
      g.uChroma.value = G.chroma; g.uGrain.value = G.grain; g.uSeed.value = (t * 60) % 1000;
      g.uSpeed.value = G.speed; g.uSpeedCenter.value.set(...G.speedCenter); g.uSpeedColor.value.set(...(G.speedColor || [1, 1, 1]));
      g.uRadial.value = G.radial; g.uRadialCenter.value.set(...G.radialCenter);
      g.uFade.value = G.fade; g.uFadeColor.value.set(...G.fadeColor);
      g.uTime.value = t;
      renderer.toneMappingExposure = P.exposure ?? 1;
      post.render();
      last = s[0];
    },
    info() { return { shots: SHOTS.map(s => s[0]), last }; },
  };
}
