// Plantilla de un "mundo". Copiar dentro de src/worlds/wN.js y registrar en src/director.js:
//   { w: mk(N.MiMundo), t0: 12.0, t1: 14.6, out: { type: 'portal'|'whip'|'glitch'|'zoomblur'|'pixel'|'iris'|'cut', pre, post, shape, rim, dir } },
// Todo es función del tiempo t (sin estado): se puede renderizar cualquier frame en cualquier orden.
import * as THREE from 'three';
import { World } from './base.js';
import { HEART, STAR, SPARKLE, heartColored, circleSprite } from '../sprites.js';
import { Burst, Field } from '../particles.js';
import { col } from '../voxel.js';
import { rng, clamp, smooth } from '../util.js';

export class MiMundo extends World {
  constructor(ctx) {
    // fondo pixel: degradado (top/mid/bottom) con estrellas y franjas, o mode 1 = rayos de sol
    super(ctx, { bg: { top: '#0d0420', mid: '#3a0f5a', bottom: '#ff3d7f', midPos: 0.4, stars: 0.4, bands: 0.07 } });
    // decorado: sprites pixel (ver sprites.js) o voxels sueltos {x,y,z,sx,sy,sz,c:col('#hex'),g:glow}
    const h = this.sprite(heartColored('#ff2e4c', '#9f1239'), { pos: [0, 12, -6], depth: 2, puff: 1, outline: '#2a0008' });
    this.prop(h, { t0: 12.1, anim: 'pop', s: 0.6, beat: 0.15 }); // entra con pop, late con el beat
    this.confeti = new Burst(200, ['#ffd23f', '#ff7ab6', '#38e8ff'], { t0: 13.2, origin: new THREE.Vector3(0, -10, -8), glow: 0.4 });
    this.add(this.confeti.mesh);
    // letra: una fila por elemento, se ajusta sola al ancho seguro
    this.A = this.stack('L5', [
      { words: ['YO', 'QUIERO'], size: 0.26 },
      { words: ['VEAN'], size: 0.4, key: true, style: 'gold', anim: 'slam' },
    ], { pos: [0, 4, 0] });
    this.B = this.stack('L5b', [{ words: ['CONTIGO'], size: 0.34, key: true, style: 'reze' }], { pos: [0, -10, -4] });
  }
  update(t) {
    // cámara: [tiempo, posición, objetivo, roll, ease]; frame() nunca deja cortar el texto
    this.camPath(t, [
      [11.9, [0, 10, 60], [0, 2, 0], 0.2],
      [12.3, ...this.frame(this.A, 37, { x: -2 }), 0.03, 'x'],   // llegada rápida
      [13.2, ...this.frame(this.A, 35, { x: 1.5 }), -0.02, 's'], // deriva lenta
      [13.4, ...this.frame(this.B, 36), 0, 'q'],                 // salto al siguiente bloque
      [14.6, ...this.frame(this.B, 34, { x: 2 }), -0.04, 's'],
    ], { hand: 0.25, seed: 5 });
    super.update(t); // props, fondo, tiempo de shaders
    this.A.update(t, this.beat, { exitAt: 13.45, exitStyle: 'shrink' }); // el bloque viejo sale
    this.B.update(t, this.beat);
    this.confeti.update(t);
  }
  // opcional, si el siguiente mundo entra por un portal centrado en un objeto de este:
  // portal(t) { return this.project(posMundo, radioMundo); }
}
