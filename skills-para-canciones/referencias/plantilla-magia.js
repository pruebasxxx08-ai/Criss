// Plantilla de un mundo con MAGIA (expansión de dominio + constelación + casino).
// Copiar dentro de src/worlds/ y registrar en src/director.js, por ejemplo entrando con:
//   { w: mk(X.Anterior), t0: 16.6, t1: 19.25, out: { type: 'domain', pre: 0.5, post: 0.32, rim: '#ff5fd0' } },
//   { w: mk(X.MiDominio), t0: 19.25, t1: 20.9, out: { type: 'portal', pre: 0.45, shape: 3, rim: '#ffd23f' } },
// (shape: 1 corazón, 2 diamante, 3 estrella; el centro del portal sale de portal() de este mundo)
import * as THREE from 'three';
import { World } from './base.js';
import { starSky, typeOn, chipRain } from './kit.js';
import { magicCircle, celestialSphere } from '../magia/dominio.js';
import { Constellation } from '../magia/constelacion.js';
import { GlowField } from '../magia/glow.js';
import { SlotMachine, seven, star5, CHERRY, BELL, GEM } from '../magia/casino.js';
import { Burst } from '../particles.js';
import { smooth } from '../util.js';

const T_TITLE = { top: '#ffffff', bottom: '#ff5fd0', outline: '#2a0526', shine: 0.4, glow: 0.3 };

export class MiDominio extends World {
  constructor(ctx) {
    // mode 3 = nebulosa pixel (dos colores) con estrellas
    super(ctx, { bg: { mode: 3, top: '#02010a', mid: '#0d0628', bottom: '#1f0a3d', stars: 0.6, neb: 0.85, nebA: '#5b21b6', nebB: '#db2777' } });
    starSky(this, { n: 260, r: 160, seed: 11 });                      // ≤ 300 si hay letras de estrellas
    // dominio: esfera celeste + dos círculos mágicos que se dibujan
    this.sky = this.light(celestialSphere({ r: 70, t0: 19.2, dur: 1.2, color: '#a78bfa', color2: '#ffd23f', stars: 400, seed: 12 }));
    this.mc = this.light(magicCircle({ r: 12, t0: 19.3, dur: 0.8, color: '#ff5fd0', color2: '#b794ff', n: 5, m: 2, ticks: 60, runes: 10 }));
    this.mc.group.position.set(0, 5, -8);
    // título pegado a la cámara (nunca se corta), se escribe letra a letra
    this.title = [this.overlay('EXPANSIÓN', { style: T_TITLE, y: 0.37, size: 0.05 }), this.overlay('DE DOMINIO', { style: T_TITLE, y: 0.315, size: 0.036, seed: 778 })];
    // letra de la canción en voxels (se ajusta sola al ancho)
    this.A = this.stack('L10', [
      { words: ['DIME', 'QUE'], size: 0.23, style: 'kirara' },
      { words: ['SÍ'], size: 0.62, style: 'kiraraKey', key: true, anim: 'slam' },
    ], { pos: [0, 12, 0] });
    // palabra escrita con estrellas: ancho = (6.2·letras − 2.2)·scale  → ≤ 80 % del ancho visible
    this.word = this.light(new Constellation({ text: 'MAGIA', t0: 20.35, dur: 0.4, scale: 0.5, color: ['#ff7ae0', '#b794ff', '#38e8ff', '#ffd23f', '#2bff88'],
      starColor: '#ffffff', lineW: 0.36, starSize: 32, lineK: 1.5, starK: 1.6, pop: 3, pos: [0, 3, 0] }));
    // una tragaperras pequeña abajo (escala ≤ 0.72 y cámara a ≥ 38 u. del frente para verla entera)
    this.slot = new SlotMachine({ symbols: [seven('#ff2e4c'), star5('#ff5fd0'), CHERRY, BELL, GEM, seven('#ffc21f')], title: 'JACKPOT',
      spins: [20.3, 20.5, 20.7].map((t1, r) => ({ t0: 19.4, t1, target: 0, speed: 22 + r * 2 })), pull: 19.35 });
    this.slot.group.scale.setScalar(0.4); this.slot.group.position.set(0, -9, -6);
    this.add(this.slot.group);
    chipRain(this, { n: 10, t0: 20.9, z: -4, d: 20, w: 40, h: 60, speed: 20, seed: 13 });
    this.flare = this.light(new GlowField([{ p: [0, 3, -4], c: '#ffd6f5', s: 140, spike: 1, k: 0.8, t0: 20.75 }], { scale: 40, pop: 3 }));
    this.burst = new Burst(150, ['#ff5fd0', '#ffffff', '#b794ff', '#ffd23f'], { t0: 19.9, speed: 42, drag: 2.3, gravity: 3, life: 1.2, size: 0.4, origin: new THREE.Vector3(0, 6, 0), flat: 0.7, seed: 14, glow: 1.0 });
    this.add(this.burst.mesh);
  }
  // centro del portal de salida = la palabra de estrellas
  portal() { return this.project(new THREE.Vector3(0, 3, 0), 4); }
  update(t) {
    this.camPath(t, [
      [19.1, [0, 5, 22], [0, 5, -10], -0.8],          // empieza girado y cerca (entra con la tinta del dominio)
      [19.6, [0, 4, 46], [0, 3.5, 0], 0, 'x'],
      [20.9, [1.5, 4, 42], [0, 3.5, 0], -0.03, 's'],
    ], { hand: 0.3, seed: 21 });
    super.update(t);
    this.A.update(t, this.beat, { exitAt: 20.3, exitStyle: 'shrink' }); // sale antes de que llegue la palabra de estrellas
    typeOn(this.title[0], t, 19.3, 0.35, 20.8); typeOn(this.title[1], t, 19.5, 0.35, 20.8);
    this.bg.u.uBright.value = 0.12 + 0.88 * smooth(19.2, 19.7, t); // el dominio "se enciende"
    this.sky.group.rotation.set(0.2, t * 0.12, 0);
    this.mc.group.rotation.z = -t * 0.55;
    this.mc.group.scale.setScalar(1 + 0.05 * this.beat.pulse(t, 8));
    this.word.group.scale.setScalar(1 + 0.04 * this.beat.pulse(t, 7));
    this.slot.update(t, this.beat.pulse(t, 8));
    this.burst.update(t);
  }
}
