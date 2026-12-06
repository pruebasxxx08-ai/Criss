// Gran círculo de invocación en el centro: se dibuja al inicio, brilla mientras hay mobs
// y se apaga al final.
import * as THREE from 'three';
import { crearCirculo, anguloRevelado } from './circulo.js';
import * as TEX from '../motor/texturas.js';
import { azar, suave, pulso, tramo, TAU } from '../motor/util.js';

export class Ritual {
  constructor(ctx, { inicio, duracionDibujo = 0.8, fin, radio, color, centro = [0, 0] }) {
    const esc = ctx.escena;
    this.inicio = inicio;
    this.dib = duracionDibujo;
    this.fin = fin;
    this.centro = centro;
    this.color = new THREE.Color(color);
    const [cx, cz] = centro;
    const niebla = ctx.config.cielo.niebla;

    this.grande = crearCirculo(TEX.circuloGrande(), radio * 2, color, niebla);
    this.grande.position.set(cx, 0.012, cz);
    this.interior = crearCirculo(TEX.circuloChico(), radio * 0.62, color, niebla);
    this.interior.position.set(cx, 0.013, cz);
    esc.add(this.grande, this.interior);

    this.luz = new THREE.PointLight(this.color, 0, 18, 2);
    this.luz.position.set(cx, 1.4, cz);
    esc.add(this.luz);

    const P = ctx.particulas;
    const r = azar(900);
    const magia = (k) => [this.color.r * k, this.color.g * k, this.color.b * k];

    // Chispas siguiendo el borde mientras se dibuja
    for (let k = 0; k < 90; k++) {
      const f = k / 90;
      const { dx, dz } = anguloRevelado(f);
      const rr = radio * r.rango(0.93, 0.99);
      P.agregar('brillo', {
        t0: inicio + f * duracionDibujo,
        vida: r.rango(0.4, 0.8),
        pos: [cx + dx * rr, 0.04, cz + dz * rr],
        vel: [r.rango(-0.2, 0.2), r.rango(1.0, 2.4), r.rango(-0.2, 0.2)],
        tam: [0.07, 0.03],
        color: r() < 0.3 ? [3.5, 3.3, 4] : magia(5),
        giro: [3, 4, 2],
      });
    }

    // Motitas de magia flotando sobre el círculo
    for (let t0 = inicio + 0.5; t0 < fin + 0.2; t0 += r.rango(0.02, 0.05)) {
      const a = r() * TAU;
      const rr = Math.sqrt(r()) * radio;
      P.agregar('brillo', {
        t0,
        vida: r.rango(1.4, 2.6),
        pos: [cx + Math.cos(a) * rr, 0.04, cz + Math.sin(a) * rr],
        vel: [r.rango(-0.1, 0.1), r.rango(0.2, 0.55), r.rango(-0.1, 0.1)],
        tam: [r.rango(0.03, 0.05), 0.015],
        color: magia(r.rango(1.8, 3)),
        giro: [1, 2, 1],
      });
    }
  }

  actualizar(t) {
    const { inicio, dib, fin } = this;
    const revelado = tramo(t, inicio, inicio + dib);
    const apagado = 1 - suave(fin, fin + 0.9, t);
    const flash = pulso(t, inicio + dib - 0.1, inicio + dib, inicio + dib + 0.05, inicio + dib + 0.7);
    const flashFinal = pulso(t, fin - 0.12, fin, fin + 0.02, fin + 0.5);
    const base = (0.5 + 0.07 * Math.sin(t * 2.1)) * apagado;
    const k = suave(inicio, inicio + 0.1, t) * (base + 1.6 * flash + 1.4 * flashFinal);

    for (const [c, giro] of [
      [this.grande, t * 0.1],
      [this.interior, -t * 0.32],
    ]) {
      c.material.uniforms.uRevelado.value = revelado;
      c.material.uniforms.uIntensidad.value = k;
      c.material.uniforms.uGiro.value = giro;
      c.visible = t > inicio && t < fin + 1;
    }
    this.luz.intensity = k * 3 + flash * 14 + flashFinal * 10;
  }

  eventosAudio() {
    const p = [this.centro[0], 0.2, this.centro[1]];
    return [
      { t: this.inicio, tipo: 'ritual', dur: this.dib, pos: p },
      { t: this.fin, tipo: 'fin', pos: p },
    ];
  }
}
