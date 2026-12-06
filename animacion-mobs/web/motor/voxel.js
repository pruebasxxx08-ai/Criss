// Herramientas para construir cosas de bloques y pixeles.
import * as THREE from 'three';

// 1 bloque = 16 pixeles.
export const PX = 1 / 16;

/**
 * Caja medida en pixeles. Las UV se escalan para que todas las piezas tengan
 * el mismo tamaño de pixel en la textura (estilo bloque).
 *  - ancla: qué punto de la caja queda en el origen (-1..1 por eje). [0,1,0] = centro de arriba.
 *  - desfase: pixeles para mover la textura (así cada pieza se ve distinta).
 *  - caraFrontal: la cara de enfrente (+Z) usa la textura completa (para caras como la calavera).
 */
export function cajaPx(w, h, d, { ancla = [0, 0, 0], desfase = [0, 0], tex = 16, caraFrontal = false } = {}) {
  const g = new THREE.BoxGeometry(w * PX, h * PX, d * PX);
  g.translate((-ancla[0] * w * PX) / 2, (-ancla[1] * h * PX) / 2, (-ancla[2] * d * PX) / 2);
  const uv = g.attributes.uv;
  // Orden de caras en BoxGeometry: +x, -x, +y, -y, +z, -z
  const dims = [
    [d, h], [d, h], [w, d], [w, d], [w, h], [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    if (caraFrontal && f === 4) continue;
    const [fw, fh] = dims[f];
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, desfase[0] / tex + (uv.getX(i) * fw) / tex, desfase[1] / tex + (uv.getY(i) * fh) / tex);
    }
  }
  return g;
}

/**
 * Junta muchos cubitos de colores en una sola geometría (para arco, flecha, etc).
 * voxeles: [{ p: [x,y,z] en pixeles, t: [w,h,d] en pixeles (opcional), c: '#color' }]
 */
export function geometriaVoxeles(voxeles) {
  const pos = [];
  const nor = [];
  const col = [];
  const idx = [];
  const color = new THREE.Color();
  const base = new THREE.BoxGeometry(1, 1, 1);
  const bp = base.attributes.position;
  const bn = base.attributes.normal;
  const bi = base.index;
  for (const v of voxeles) {
    const [w, h, d] = v.t || [1, 1, 1];
    color.set(v.c); // Three convierte el color hex a espacio lineal automáticamente
    const inicio = pos.length / 3;
    for (let i = 0; i < bp.count; i++) {
      pos.push((bp.getX(i) * w + v.p[0]) * PX, (bp.getY(i) * h + v.p[1]) * PX, (bp.getZ(i) * d + v.p[2]) * PX);
      nor.push(bn.getX(i), bn.getY(i), bn.getZ(i));
      col.push(color.r, color.g, color.b);
    }
    for (let i = 0; i < bi.count; i++) idx.push(inicio + bi.getX(i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

// ---------- Mundo de bloques con caras ocultas eliminadas y sombra suave (AO) ----------

const CARAS = [
  { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], lado: 'lado' },
  { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], lado: 'lado' },
  { n: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], lado: 'arriba' },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], lado: 'abajo' },
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], lado: 'lado' },
  { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], lado: 'lado' },
];
const UVS = [
  [0, 0], [1, 0], [1, 1], [0, 1],
];
const NIVEL_AO = [0.38, 0.6, 0.8, 1.0];

export const clave = (x, y, z) => `${x},${y},${z}`;

/**
 * mundo: Map("x,y,z" -> nombre de bloque)
 * tipos: { nombre: { arriba, abajo, lado: nombreTextura, opaco: bool, sombra: 0..1 } }
 * Devuelve { nombreTextura: BufferGeometry }
 */
export function construirVoxeles(mundo, tipos) {
  const buf = {};
  const oclusion = (x, y, z) => {
    const t = mundo.get(clave(x, y, z));
    if (!t) return 0;
    return tipos[t].sombra ?? 1;
  };
  for (const [k, tipo] of mundo) {
    const [x, y, z] = k.split(',').map(Number);
    const def = tipos[tipo];
    for (const cara of CARAS) {
      const [nx, ny, nz] = cara.n;
      const vecino = mundo.get(clave(x + nx, y + ny, z + nz));
      if (vecino && tipos[vecino].opaco) continue;
      const tex = def[cara.lado];
      const b = (buf[tex] ??= { pos: [], nor: [], uv: [], col: [], idx: [] });
      const ejes = [0, 1, 2].filter((a) => cara.n[a] === 0);
      const frente = [x + nx, y + ny, z + nz];
      const ao = cara.v.map((c) => {
        const s1 = [...frente];
        const s2 = [...frente];
        s1[ejes[0]] += c[ejes[0]] ? 1 : -1;
        s2[ejes[1]] += c[ejes[1]] ? 1 : -1;
        const sc = [...s1];
        sc[ejes[1]] += c[ejes[1]] ? 1 : -1;
        const o1 = oclusion(...s1);
        const o2 = oclusion(...s2);
        const o3 = oclusion(...sc);
        if (o1 >= 1 && o2 >= 1) return 0;
        return Math.max(0, 3 - (o1 + o2 + o3));
      });
      const inicio = b.pos.length / 3;
      cara.v.forEach((c, i) => {
        b.pos.push(x + c[0], y + c[1], z + c[2]);
        b.nor.push(nx, ny, nz);
        b.uv.push(UVS[i][0], UVS[i][1]);
        const a = ao[i];
        const f = Math.floor(a);
        const brillo = NIVEL_AO[f] + (NIVEL_AO[Math.min(3, f + 1)] - NIVEL_AO[f]) * (a - f);
        b.col.push(brillo, brillo, brillo);
      });
      if (ao[0] + ao[2] < ao[1] + ao[3]) b.idx.push(inicio, inicio + 1, inicio + 3, inicio + 1, inicio + 2, inicio + 3);
      else b.idx.push(inicio, inicio + 1, inicio + 2, inicio, inicio + 2, inicio + 3);
    }
  }
  const salida = {};
  for (const [tex, b] of Object.entries(buf)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.setIndex(b.idx);
    g.computeBoundingSphere();
    salida[tex] = g;
  }
  return salida;
}

// Plantas en cruz (dos planos cruzados), como hierba y flores.
export function geometriaPlantas(lista) {
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  for (const { x, y, z, tam = 1 } of lista) {
    const h = tam;
    const r = 0.45 * tam;
    for (const [dx, dz] of [
      [1, 1],
      [1, -1],
    ]) {
      const i = pos.length / 3;
      pos.push(x - dx * r, y, z - dz * r, x + dx * r, y, z + dz * r, x + dx * r, y + h, z + dz * r, x - dx * r, y + h, z - dz * r);
      for (let k = 0; k < 4; k++) nor.push(0, 1, 0);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
