import { cabeza, EXPR, semillaDe } from '../src/dibujo/cabeza';
import { qeuler } from '../src/dibujo/mates';
import { Trazo, Vista } from '../src/dibujo/trazo';
import { PEINADOS, type Aspecto } from '../src/nucleo/tipos';

export const base: Aspecto = { complexion: 'atletico', piel: '#f0c39c', pelo: '#2f8f88', ojos: '#7a4fd0', peinado: 'puas', mirada: 'feroz', atuendo: 'abrigo', c1: '#f4f1ea', c2: '#39407f', c3: '#d6453d', arma: 'ninguna', elemento: 'rayo', aura: '#7fe3ff', extras: [] };
(window as never as Record<string, unknown>).cabezas = (modo: 'color' | 'lapiz') => {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1500; document.body.replaceChildren(c);
  const g = c.getContext('2d')!; g.fillStyle = '#e9ecf2'; g.fillRect(0, 0, 1600, 1500);
  const V = new Vista(1600, 1500, { ojo: [0, 1, 6], mira: [0, 1, 0], fov: 30, giro: 0 });
  const colores = ['#2f8f88', '#c8452f', '#2b2d42', '#e7c25a', '#8c5ac8', '#d9dde6', '#7a4a2c'];
  const ex = Object.values(EXPR);
  PEINADOS.forEach((p, i) => {
    const T = new Trazo(g, modo, 1), x = 110 + (i % 6) * 262, y = 150 + Math.floor(i / 6) * 330;
    const asp: Aspecto = { ...base, peinado: p, pelo: colores[i % 7]!, complexion: (['atletico', 'femenino', 'coloso', 'delgado', 'musculoso'] as const)[i % 5]!, mirada: (['feroz', 'vivo', 'frio', 'sereno'] as const)[i % 4]! };
    for (const [dx, yaw, r] of [[0, 28, 62], [125, 150, 34]] as const) { const h = cabeza(T, V, { x: x + dx, y: y + (dx ? -40 : 0), r, q: qeuler(yaw, 0, 0), asp, semilla: semillaDe(p), expr: ex[i % ex.length]!, viento: [0, 0, 0], fase: 0, herido: 0, brillo: 1 }); h.atras(); h.delante(); }
  });
};
(window as never as Record<string, unknown>).giros = (modo: 'color' | 'lapiz') => {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1300; document.body.replaceChildren(c);
  const g = c.getContext('2d')!; g.fillStyle = '#e9ecf2'; g.fillRect(0, 0, 1600, 1300);
  const V = new Vista(1600, 1300, { ojo: [0, 1, 6], mira: [0, 1, 0], fov: 30, giro: 0 });
  const T = new Trazo(g, modo, 1);
  const A: Aspecto[] = [{ ...base, peinado: 'asimetrico', complexion: 'femenino', mirada: 'sereno' }, { ...base, peinado: 'calvo', pelo: '#b5502b', complexion: 'coloso', extras: ['barba', 'cicatriz'], piel: '#a9694a', ojos: '#f0a030' }, { ...base, peinado: 'revuelto', pelo: '#30304a', mirada: 'vivo', extras: ['cinta'] }];
  A.forEach((asp, j) => [0, 25, 55, 90, 180, -40].forEach((yaw, i) => { const h = cabeza(T, V, { x: 150 + i * 262, y: 210 + j * 420, r: 104, q: qeuler(yaw, i === 5 ? -18 : 0, 0), asp, semilla: 5 + j, expr: [EXPR.calma, EXPR.furia, EXPR.grito, EXPR.burla, EXPR.calma, EXPR.sorpresa][i]!, viento: [0, 0, 0], fase: 0, herido: j === 1 ? 0.8 : 0, brillo: 1, halo: i === 1 ? asp.aura : undefined }); h.atras(); h.delante(); }));
};
import { dibujarFigura, cuerpoDe } from '../src/dibujo/figura';
import { solve } from '../src/dibujo/pose';
import { POSES, POSE_IDS } from '../src/dibujo/poses';
import { ATUENDOS, ARMAS } from '../src/nucleo/tipos';
(window as never as Record<string, unknown>).cuerpos = (modo: 'color' | 'lapiz', que: 'ropa' | 'poses', yaw = 30) => {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1500; document.body.replaceChildren(c);
  const g = c.getContext('2d')!; g.fillStyle = '#e9ecf2'; g.fillRect(0, 0, 1600, 1500);
  const N = que === 'ropa' ? 10 : POSE_IDS.length, cols = que === 'ropa' ? 5 : 9, cw = 1600 / cols, ch = que === 'ropa' ? 500 : 280;
  for (let i = 0; i < N; i++) {
    const id = que === 'ropa' ? (i % 2 ? 'guardia_arma' : 'firme_viento') : POSE_IDS[i]!;
    const asp: Aspecto = { ...base, atuendo: que === 'ropa' ? ATUENDOS[i]! : (['abrigo', 'artes', 'kimono', 'armadura'] as const)[i % 4]!, complexion: que === 'ropa' ? (['atletico', 'femenino', 'coloso', 'delgado', 'musculoso'] as const)[i % 5]! : 'atletico', peinado: PEINADOS[(i * 5) % PEINADOS.length]!, arma: que === 'ropa' ? ARMAS[i % ARMAS.length]! : /arma|tajo|estoc|hombro/.test(id) ? 'katana' : 'ninguna', extras: que === 'ropa' ? ([['bufanda'], [], ['capa'], [], ['vendas'], ['barba'], [], ['capa'], [], []] as Aspecto['extras'][])[i]! : [], pelo: ['#2f8f88', '#c8452f', '#2b2d42', '#e7c25a', '#8c5ac8'][i % 5]!, c1: ['#f4f1ea', '#c8402f', '#2f5fae', '#d9a441', '#4d7a4a'][i % 5]!, c2: ['#39407f', '#26252e', '#e9e4d8', '#5a3550', '#6b5a48'][i % 5]! };
    const { ctx } = cuerpoDe(asp), s = solve(ctx, POSES[id as keyof typeof POSES], { p: [0, 0, 0], q: qeuler(yaw, 0, 0) });
    g.save(); g.translate((i % cols) * cw, Math.floor(i / cols) * ch); g.beginPath(); g.rect(0, 0, cw, ch); g.clip();
    const V = new Vista(cw, ch, { ojo: [0, 1.15, 5.4], mira: [0, 0.98, 0], fov: que === 'ropa' ? 12 : 15, giro: 0 });
    const T = new Trazo(g, modo, 1);
    dibujarFigura(T, V, { asp, semilla: 3 + i, s, sL: POSES[id as keyof typeof POSES].sL, sR: POSES[id as keyof typeof POSES].sR, expr: EXPR.furia, viento: [-0.12, 0, 0.02], fase: i * 3, herido: 0 });
    g.fillStyle = '#333'; g.font = '13px sans-serif'; g.fillText(que === 'ropa' ? asp.atuendo : id, 8, 16); g.restore();
  }
};

import { dibujarFondo } from '../src/dibujo/fondo';
import { TIPOS_FONDO, HORAS } from '../src/nucleo/tipos';
(window as never as Record<string, unknown>).fondos = (modo: 'color' | 'lapiz', off = 0, ojo = [0, 1.5, 8] as [number, number, number], mira = [0, 1.7, 0] as [number, number, number]) => {
  const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; document.body.replaceChildren(c); const g = c.getContext('2d')!;
  TIPOS_FONDO.forEach((t, i) => { g.save(); g.translate((i % 3) * 534, Math.floor(i / 3) * 300); g.beginPath(); g.rect(0, 0, 530, 297); g.clip(); const V = new Vista(530, 297, { ojo, mira, fov: 40, giro: 0 }); dibujarFondo(new Trazo(g, modo, 0.5), V, { tipo: t, hora: HORAS[(i + off) % 5]!, semilla: 7 }, 30); g.restore(); g.fillStyle = '#fff'; g.fillText(t, (i % 3) * 534 + 6, Math.floor(i / 3) * 300 + 12); });
};

import { dibujarPlano, golpeDe, type PlanoDibujo, type Reparto } from '../src/dibujo/escena';
import type { Accion, Encuadre, Camara, Hora, TipoFondo } from '../src/nucleo/tipos';
export const SUZU: Aspecto = { complexion: 'femenino', piel: '#f3cbab', pelo: '#2f9a92', ojos: '#8256d8', peinado: 'asimetrico', mirada: 'sereno', atuendo: 'abrigo', c1: '#f5f2ec', c2: '#3a4389', c3: '#4b55a8', arma: 'lanza', elemento: 'rayo', aura: '#7fdcff', extras: ['vendas'] };
export const DOGEN: Aspecto = { complexion: 'coloso', piel: '#b06f4c', pelo: '#b9502c', ojos: '#ffb03a', peinado: 'calvo', mirada: 'feroz', atuendo: 'vendas', c1: '#e8dcc6', c2: '#4f7350', c3: '#b98a3c', arma: 'ninguna', elemento: 'fuego', aura: '#ff7a3a', extras: ['barba', 'cicatriz'] };
const rep: Reparto = { A: SUZU, B: DOGEN, sA: 11, sB: 23 };
(window as never as Record<string, unknown>).planos = (lista: [Accion, Encuadre, ('A' | 'B')?, TipoFondo?, Hora?, Camara?, string?][], modo: 'color' | 'lapiz' = 'color', cols = 6, dur = 48, alto = false) => {
  const cw = Math.floor(1920 / cols), ch = Math.round(alto ? (cw * 16) / 9 : (cw * 9) / 16), c = document.createElement('canvas'); c.width = 1920; c.height = ch * lista.length; document.body.replaceChildren(c); const g = c.getContext('2d')!;
  lista.forEach(([accion, encuadre, quien = 'A', tipo = 'cantera', hora = 'atardecer', camara = 'fija', id = 'p' + accion], j) => {
    const p: PlanoDibujo = { id, quien, accion, encuadre, camara, dur, golpe: -1, efectos: ['velocidad', 'aura'], sonidos: [], dialogo: accion === 'dialogo' ? { quien, texto: 'x' } : undefined } as PlanoDibujo; const h = golpeDe(p);
    const fs = h < 0 ? Array.from({ length: cols }, (_, i) => Math.round((i / cols) * dur)) : [0, h - 6, h - 1, h, h + 7, h + 17, h + 24].slice(0, cols);
    fs.forEach((f, i) => { g.save(); g.translate(i * cw, j * ch); g.beginPath(); g.rect(0, 0, cw - 3, ch - 3); g.clip(); dibujarPlano(g, cw - 3, ch - 3, p, rep, { tipo, hora, semilla: 7 }, Math.max(0, Math.min(dur - 1, f)), { modo }); g.restore(); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(`${accion} ${f}`, i * cw + 5, j * ch + 13); });
  });
};
(window as never as Record<string, unknown>).grande = (accion: Accion, encuadre: Encuadre, quien: 'A' | 'B', tipo: TipoFondo, hora: Hora, f: number, modo: 'color' | 'lapiz' = 'color', w = 1280, h = 720, impacto: 'claro' | 'oscuro' | null = null, camara: Camara = 'fija') => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; document.body.replaceChildren(c);
  const p = { id: 'p' + accion, quien, accion, encuadre, camara, dur: 48, golpe: -1, efectos: ['velocidad', 'aura'], sonidos: [], dialogo: accion === 'dialogo' ? { quien, texto: 'x' } : undefined } as PlanoDibujo;
  dibujarPlano(c.getContext('2d')!, w, h, p, rep, { tipo, hora, semilla: 7 }, f, { modo, impacto });
};

// ---------- peleas enteras ----------
import { clave, pintarBoceto, pintarFicha, medidas } from '../src/montaje/bocetos';
import { peleaEjemplo } from '../src/nucleo/ejemplo';
import { guionLocal, poderLocal, repartoLocal } from '../src/ia/plantillas';
import { proyectoNuevo } from '../src/nucleo/validar';
import type { Proyecto } from '../src/nucleo/tipos';
export const local = (sem: number, formato: '16:9' | '9:16' = '16:9', seg = 60): Proyecto => { const p = proyectoNuevo('Uno', 'Otro'); p.id = 'lab' + sem; p.ajustes = { ...p.ajustes, formato, segundos: seg }; p.poder = poderLocal(p); Object.assign(p, repartoLocal(p, sem)); p.planos = guionLocal(p, sem); return p; };
(window as never as Record<string, unknown>).pelea = (sem: number | 'ej', cols = 5, modo: 'color' | 'lapiz' = 'color', formato: '16:9' | '9:16' = '16:9') => {
  const p = sem === 'ej' ? { ...peleaEjemplo() } : local(sem, formato); if (sem === 'ej') p.ajustes = { ...p.ajustes, formato };
  const cw = Math.floor(1900 / cols), [w, h] = formato === '16:9' ? medidas(p, cw) : [cw, Math.round((cw * 16) / 9)], c = document.createElement('canvas'); c.width = 1920; c.height = (h + 24) * Math.ceil(p.planos.length / cols); document.body.replaceChildren(c); const g = c.getContext('2d')!; g.fillStyle = '#222'; g.fillRect(0, 0, c.width, c.height);
  const t0 = performance.now(); p.planos.forEach((x, i) => { g.save(); g.translate((i % cols) * cw, Math.floor(i / cols) * (h + 24)); g.beginPath(); g.rect(0, 0, w - 4, h - 4); g.clip(); pintarBoceto(g, w - 4, h - 4, p, x, clave(x), modo); g.restore(); g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(`${i + 1} ${x.titulo} · ${x.accion} ${x.quien} · ${(x.dur / 24).toFixed(1)}`, (i % cols) * cw + 4, Math.floor(i / cols) * (h + 24) + h + 13); });
  return { ms: Math.round((performance.now() - t0) / p.planos.length), planos: p.planos.length, seg: p.planos.reduce((s, x) => s + x.dur, 0) / 24, titulo: p.titulo };
};
(window as never as Record<string, unknown>).fichas = (sem: number | 'ej') => {
  const p = sem === 'ej' ? peleaEjemplo() : local(sem), c = document.createElement('canvas'); c.width = 1920; c.height = 1080; document.body.replaceChildren(c); const g = c.getContext('2d')!;
  p.luchadores!.forEach((l, i) => { g.save(); g.translate(i * 960, 0); pintarFicha(g, 960, 540, l); g.restore(); }); return p.luchadores!.map((l) => [l.nombre, l.aspectoEn]);
};

// ---------- montaje ----------
import { pintar, type Imagen } from '../src/montaje/pintar';
import { largoDe, localDe, tramoEn, tramos } from '../src/montaje/linea';
import '@fontsource/dela-gothic-one/latin-400.css'; import '@fontsource/dela-gothic-one/latin-ext-400.css'; import '@fontsource/m-plus-2/latin-500.css'; import '@fontsource/m-plus-2/latin-700.css';
const letras = () => Promise.all([document.fonts.load('40px "Dela Gothic One"', 'Ñañéó¡¿'), document.fonts.load('700 40px "M PLUS 2"', 'Ñañéó¡¿')]);
(window as never as Record<string, unknown>).cine = async (lista: number[], cols = 4, w = 480, formato: '16:9' | '9:16' = '16:9', falsa = false, sem: number | 'ej' = 'ej') => {
  await letras(); const p = sem === 'ej' ? peleaEjemplo() : local(sem, formato); p.ajustes.formato = formato; const [W, H] = medidas(p, formato === '16:9' ? w : Math.round((w * 16) / 9));
  let im: Imagen | null = null; if (falsa) { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const [cw, ch] = [1280, 720]; pintarBoceto(c.getContext('2d')!, cw, ch, p, p.planos[6]!, clave(p.planos[6]!), 'color'); im = { src: c, w: cw, h: ch }; for (const x of p.planos) x.imagen = { id: 'x', tipo: 'imagen', origen: 'archivo', blob: 'm:x', creado: 0 }; }
  const ts = tramos(p), c = document.createElement('canvas'); c.width = cols * W; c.height = Math.ceil(lista.length / cols) * H; document.body.replaceChildren(c); const g = c.getContext('2d')!, uno = document.createElement('canvas'); uno.width = W - 4; uno.height = H - 4; const q = uno.getContext('2d')!; const t0 = performance.now();
  lista.forEach((f, i) => { const t = tramoEn(ts, f)!; pintar(q, uno.width, uno.height, p, t, localDe(t, f), im); g.drawImage(uno, (i % cols) * W, Math.floor(i / cols) * H); }); return { largo: largoDe(ts), ms: +((performance.now() - t0) / lista.length).toFixed(1), inicios: ts.map((t) => t.desde) };
};

// ---------- exportar ----------
import { exportarFotogramas, exportarGIF, exportarMP4, exportarTodo, guionTexto, ordenesTexto } from '../src/montaje/exportar';
const b64 = async (b: Blob) => { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
(window as never as Record<string, unknown>).saca = async (que: 'mp4' | 'gif' | 'fotos' | 'todo' | 'guion', corto = 720, sem: number | 'ej' = 'ej', formato: '16:9' | '9:16' = '16:9', cuantos = 0) => {
  const p = sem === 'ej' ? peleaEjemplo() : local(sem, formato); p.ajustes.formato = formato; if (cuantos) p.planos = p.planos.slice(0, cuantos); const t0 = performance.now(), dichos: string[] = [], di = (t: string) => { dichos.push(t); };
  if (que === 'guion') return { guion: guionTexto(p), ordenes: ordenesTexto(p) };
  const r = que === 'mp4' ? (await exportarMP4(p, corto, di)) : null, b = r ? r.blob : que === 'gif' ? await exportarGIF(p, p.planos[6]!, di) : que === 'fotos' ? await exportarFotogramas(p, p.planos[4]!, di) : await exportarTodo(p, di);
  return { ms: Math.round(performance.now() - t0), kb: Math.round(b.size / 1024), tipo: b.type, info: r ? { w: r.ancho, h: r.alto, dur: r.dur, sonido: r.sonido } : null, dichos: dichos.length, ultimo: dichos[dichos.length - 1], datos: await b64(b) };
};
