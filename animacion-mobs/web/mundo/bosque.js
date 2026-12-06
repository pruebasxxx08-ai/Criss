// Bosque de noche hecho de bloques: claro en el centro, colinas, pinos, robles, hierba,
// flores, luciérnagas y neblina baja.
import * as THREE from 'three';
import { construirVoxeles, geometriaPlantas, clave } from '../motor/voxel.js';
import * as TEX from '../motor/texturas.js';
import { azar, suave, ruido2D, ruido, TAU, RAD, difAngulo } from '../motor/util.js';
import { rgb } from '../motor/particulas.js';

const TIPOS = {
  pasto: { arriba: 'pastoArriba', abajo: 'tierra', lado: 'pastoLado', opaco: true },
  tierra: { arriba: 'tierra', abajo: 'tierra', lado: 'tierra', opaco: true },
  tronco: { arriba: 'troncoArriba', abajo: 'troncoArriba', lado: 'troncoLado', opaco: true },
  hojas: { arriba: 'hojas', abajo: 'hojas', lado: 'hojas', opaco: false, sombra: 0.55 },
  pino: { arriba: 'hojasPino', abajo: 'hojasPino', lado: 'hojasPino', opaco: false, sombra: 0.55 },
};

export function crearBosque(ctx) {
  const { escena, config } = ctx;
  const cfg = config.mundo;
  const r = azar(cfg.semilla);
  const R = cfg.tamano;
  const mundo = new Map();
  const alturas = new Map();
  const poner = (x, y, z, tipo, reemplazar = true) => {
    const k = clave(x, y, z);
    if (!reemplazar && mundo.has(k)) return;
    mundo.set(k, tipo);
  };

  // ---- Terreno ----
  for (let x = -R; x < R; x++)
    for (let z = -R; z < R; z++) {
      const d = Math.hypot(x + 0.5, z + 0.5);
      let h = 0;
      if (d > cfg.claro) {
        const n = ruido2D(x * 0.11, z * 0.11, 3) * 0.7 + ruido2D(x * 0.27, z * 0.27, 4) * 0.3;
        const az = Math.atan2(x + 0.5, z + 0.5);
        const pasillo = 1 - suave(14 * RAD, 22 * RAD, Math.abs(difAngulo(az, cfg.ventanaLuna * RAD)));
        h = Math.floor(n * 4.4 * suave(cfg.claro, cfg.claro + 7, d) * (1 - 0.45 * pasillo) + suave(R - 9, R, d) * 4 * (1 - pasillo));
      }
      alturas.set(`${x},${z}`, h);
      poner(x, h - 1, z, 'pasto');
      for (let y = h - 2; y >= -4; y--) poner(x, y, z, 'tierra');
    }
  const alturaEn = (x, z) => alturas.get(`${x},${z}`) ?? 0;

  // ---- Árboles ----
  const enVentanaLuna = (az, d) => Math.abs(difAngulo(az, cfg.ventanaLuna * RAD)) < 18 * RAD;
  const cercaDeCamara = (az, d) => d < 14.5 && az > -58 * RAD && az < 52 * RAD;

  const arbol = (x, z, tipo) => {
    const base = alturaEn(x, z);
    if (tipo === 'roble') {
      const alto = r.entero(4, 6);
      for (let y = 0; y < alto; y++) poner(x, base + y, z, 'tronco');
      const top = base + alto;
      for (let dy = -2; dy <= 1; dy++) {
        const rad = dy <= -1 ? 2 : 1;
        for (let dx = -rad; dx <= rad; dx++)
          for (let dz = -rad; dz <= rad; dz++) {
            const esquina = Math.abs(dx) === rad && Math.abs(dz) === rad;
            if (esquina && (dy === 1 || r() < 0.6)) continue;
            poner(x + dx, top + dy, z + dz, 'hojas', false);
          }
      }
    } else {
      const alto = r.entero(7, 10);
      for (let y = 0; y < alto; y++) poner(x, base + y, z, 'tronco');
      const top = base + alto;
      const radios = [0, 1, 1, 2, 1, 2, 3, 2, 3, 2];
      for (let k = 0; k < radios.length; k++) {
        const y = top + 1 - k;
        if (y < base + 2) break;
        const rad = radios[k];
        for (let dx = -rad; dx <= rad; dx++)
          for (let dz = -rad; dz <= rad; dz++) {
            if (dx * dx + dz * dz > rad * rad + 0.6) continue;
            poner(x + dx, y, z + dz, 'pino', false);
          }
      }
    }
  };

  const paso = 3.3;
  for (let gx = -R + 3; gx < R - 3; gx += paso)
    for (let gz = -R + 3; gz < R - 3; gz += paso) {
      const x = Math.floor(gx + r.rango(-1.1, 1.1));
      const z = Math.floor(gz + r.rango(-1.1, 1.1));
      const d = Math.hypot(x + 0.5, z + 0.5);
      const az = Math.atan2(x + 0.5, z + 0.5);
      if (d < cfg.claro + 1.8 || d > R - 2) continue;
      if (cercaDeCamara(az, d)) continue;
      if (enVentanaLuna(az, d)) {
        // arbustos bajos para que se vea la luna entre los árboles
        if (r() < 0.5) {
          const b = alturaEn(x, z);
          poner(x, b, z, 'hojas', false);
          if (r() < 0.5) poner(x + 1, b, z, 'hojas', false);
        }
        continue;
      }
      if (r() < 0.1) continue;
      arbol(x, z, r() < 0.62 ? 'pino' : 'roble');
    }

  // ---- Mallas de bloques ----
  const geos = construirVoxeles(mundo, TIPOS);
  for (const [tex, geo] of Object.entries(geos)) {
    const hoja = tex.startsWith('hojas');
    const mat = new THREE.MeshStandardMaterial({
      map: TEX[tex](),
      vertexColors: true,
      roughness: 0.95,
      alphaTest: hoja ? 0.5 : 0,
    });
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    escena.add(m);
  }

  // ---- Hierba y flores (se mueven con el viento) ----
  const tiempo = { value: 0 };
  const plantas = { hierba: [], rojo: [], amarillo: [], azul: [] };
  const lugaresMobs = config.mobs.map((m) => m.pos);
  for (let x = -R + 1; x < R - 1; x++)
    for (let z = -R + 1; z < R - 1; z++) {
      const h = alturaEn(x, z);
      if (mundo.has(clave(x, h, z))) continue; // hay algo encima (tronco)
      const px = x + 0.5 + r.rango(-0.22, 0.22);
      const pz = z + 0.5 + r.rango(-0.22, 0.22);
      const d = Math.hypot(px, pz);
      if (lugaresMobs.some(([mx, mz]) => Math.hypot(px - mx, pz - mz) < 0.9)) continue;
      const densidad = d < cfg.radioRitual + 0.5 ? 0.1 : 0.3;
      const q = r();
      if (q < 0.025) plantas[r.elegir(['rojo', 'amarillo', 'azul'])].push({ x: px, y: h, z: pz, tam: 0.8 });
      else if (q < densidad) plantas.hierba.push({ x: px, y: h, z: pz, tam: r.rango(0.7, 1.05) });
    }
  const texPlantas = {
    hierba: TEX.hierba(),
    rojo: TEX.flor('#c4302b'),
    amarillo: TEX.flor('#e8c33a'),
    azul: TEX.flor('#6a8cff'),
  };
  for (const [tipo, lista] of Object.entries(plantas)) {
    if (!lista.length) continue;
    const mat = new THREE.MeshStandardMaterial({
      map: texPlantas[tipo],
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.9,
    });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTiempo = tiempo;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTiempo;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float alto = uv.y;
           transformed.x += sin(uTiempo * 1.6 + position.x * 0.7 + position.z * 0.4) * 0.05 * alto;
           transformed.z += cos(uTiempo * 1.3 + position.x * 0.5 + position.z * 0.8) * 0.035 * alto;`,
        );
    };
    mat.customProgramCacheKey = () => 'plantaViento';
    const m = new THREE.Mesh(geometriaPlantas(lista), mat);
    m.receiveShadow = true;
    escena.add(m);
  }

  // ---- Luciérnagas ----
  for (let i = 0; i < cfg.luciernagas; i++) {
    // dentro del claro (lejos del recorrido de la cámara) o detrás, entre los árboles
    const lejos = r() < 0.45;
    const ang = lejos ? r.rango(110, 250) * RAD : r() * TAU;
    const rad = lejos ? r.rango(11, 17) : r.rango(2.5, 6.5);
    const y0 = r.rango(0.5, 2.8);
    const s = r() * 100;
    const frec = r.rango(1.5, 3.2);
    const base = [Math.sin(ang) * rad, y0, Math.cos(ang) * rad];
    ctx.particulas.agregar('brillo', {
      t0: -1,
      vida: 10000,
      tam: [0.045, 0.045],
      color: rgb('#d9ff70', 2.2),
      forma: () => 1,
      mover: (tau, u, out) => {
        const t = tau - 1;
        out.set(
          base[0] + ruido(t * 0.22, s) * 1.2,
          base[1] + ruido(t * 0.3, s + 3) * 0.7,
          base[2] + ruido(t * 0.22, s + 7) * 1.2,
        );
      },
      brillo: (tau) => {
        const b = 0.5 + 0.5 * Math.sin((tau - 1) * frec + s);
        return b * b * b * 1.1 + 0.04;
      },
    });
  }

  // ---- Neblina baja ----
  const capas = [];
  for (const [y, op, rep, vx, vz] of [
    [0.22, 0.2, 3, 0.012, 0.007],
    [0.6, 0.1, 2, -0.009, 0.011],
  ]) {
    const tex = TEX.niebla().clone();
    tex.needsUpdate = true;
    tex.repeat.set(rep, rep);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, depthWrite: false, color: cfg.colorNeblina }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.renderOrder = 3;
    escena.add(m);
    capas.push({ tex, vx, vz });
  }

  return {
    alturaEn,
    actualizar(t) {
      tiempo.value = t;
      for (const c of capas) c.tex.offset.set(t * c.vx, t * c.vz);
    },
  };
}
