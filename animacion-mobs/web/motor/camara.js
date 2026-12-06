// Recorrido de la cámara: gira despacio alrededor de los mobs.
import * as THREE from 'three';
import { RAD, ruido } from './util.js';

// Interpola una lista de cuadros clave [[segundo, valor], ...] de forma suave.
export function pista(claves, t) {
  const n = claves.length;
  if (n === 1 || t <= claves[0][0]) return claves[0][1];
  if (t >= claves[n - 1][0]) return claves[n - 1][1];
  let i = 0;
  while (i < n - 2 && t >= claves[i + 1][0]) i++;
  const [t1, v1] = claves[i];
  const [t2, v2] = claves[i + 1];
  const dt = t2 - t1;
  const u = (t - t1) / dt;
  // tangentes (cero en los extremos para que arranque y frene suave)
  const m1 = i > 0 ? ((v2 - claves[i - 1][1]) / (t2 - claves[i - 1][0])) * dt : 0;
  const m2 = i + 2 < n ? ((claves[i + 2][1] - v1) / (claves[i + 2][0] - t1)) * dt : 0;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * v2 + (u3 - u2) * m2;
}

export function camaraEn(t, cfg) {
  const giro = pista(cfg.giro, t) * RAD;
  const radio = pista(cfg.radio, t);
  const altura = pista(cfg.altura, t);
  const [cx, cy, cz] = cfg.centro;
  const temblor = cfg.temblor ?? 0.02;
  const pos = new THREE.Vector3(
    cx + Math.sin(giro) * radio + ruido(t * 0.7, 1) * temblor,
    altura + ruido(t * 0.6, 2) * temblor,
    cz + Math.cos(giro) * radio + ruido(t * 0.7, 3) * temblor,
  );
  const objetivo = new THREE.Vector3(cx, cfg.mirarAltura ? pista(cfg.mirarAltura, t) : cy, cz);
  return { pos, objetivo };
}
