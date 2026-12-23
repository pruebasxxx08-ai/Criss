/* Dibujo en canvas: mar, isla, soldados, bolas y partículas.
   Las animaciones de cada regalo están aparte, en efectos.js. */
(function (GP) {
  'use strict';

  const T = GP.TINTA;
  const PI2 = Math.PI * 2;
  const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const mezcla = (a, b, k) => a + (b - a) * k;
  /** Avance de 0 a 1 mientras t va de a hasta b. */
  const tramo = (t, a, b) => lim((t - a) / (b - a));
  const suave = {
    sale: (k) => 1 - (1 - k) ** 3,
    entra: (k) => k ** 3,
    ida: (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2),
    rebasa: (k) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2,
    resorte: (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 2 ** (-9 * k) * Math.sin((k * 9 - 0.75) * (PI2 / 3)) + 1),
    bota: (k) => {
      if (k < 1 / 2.75) return 7.5625 * k * k;
      if (k < 2 / 2.75) return 7.5625 * (k -= 1.5 / 2.75) * k + 0.75;
      if (k < 2.5 / 2.75) return 7.5625 * (k -= 2.25 / 2.75) * k + 0.9375;
      return 7.5625 * (k -= 2.625 / 2.75) * k + 0.984375;
    },
  };
  const tono = (color, otro, k) => {
    const a = GP.rgb(color);
    const b = GP.rgb(otro);
    return `rgb(${a.map((x, i) => Math.round(mezcla(x, b[i], k))).join(',')})`;
  };
  const FUENTE = '"Lilita One", "Arial Black", Impact, sans-serif';

  // Celulares viejos sin roundRect
  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      this.moveTo(x + r, y);
      this.arcTo(x + w, y, x + w, y + h, r);
      this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + w, y, r);
      this.closePath();
    };
  }

  class Vista {
    constructor(lienzo) {
      this.canvas = lienzo;
      this.ctx = lienzo.getContext('2d', { alpha: false });
      this.img = {};
      this.t = 0;
      this.dt = 0;
      this.particulas = [];
      this.ondas = [];
      this.sprites = new Map();
      this.calidad = 1;
      this.temblor = 0;
      this.zoom = { k: 0, meta: 0, x: 200, y: 240 };
      this.sombraGlobal = 0; // oscurece el mapa (galaxia, león)
      this.quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.yo = null; // { id, nombre, tinte, imagen, pais, version }
      this.tiburones = [{ ang: 0.6, v: 0.13 }, { ang: 3.7, v: 0.1 }];
      this.brillos = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), f: Math.random() * 9, l: 7 + Math.random() * 9 }));
    }

    /** Convierte todos los SVG en imágenes listas para el canvas. */
    async cargar() {
      const una = async (clave, svg) => {
        const i = new Image();
        i.src = GP.uriSVG(svg);
        try { await i.decode(); } catch { await new Promise((ok) => { if (i.complete) ok(); else { i.onload = ok; i.onerror = ok; } }); }
        this.img[clave] = i;
      };
      await Promise.all([
        ...GP.PAISES.map((p) => una(`pais-${p.id}`, p.svg)),
        ...Object.entries(GP.ARTE).map(([k, s]) => una(k, s)),
      ]);
    }

    // ---------- Tamaño y sprites ----------
    /** ancho/alto en píxeles CSS; arriba/abajo = franjas que tapa la interfaz. */
    medir(ancho, alto, arriba, abajo) {
      this.css = { ancho, alto, arriba, abajo };
      this.dpr = Math.min(globalThis.devicePixelRatio || 1, 2.5) * this.calidad;
      this.canvas.width = Math.round(ancho * this.dpr);
      this.canvas.height = Math.round(alto * this.dpr);
      this.encuadrar();
    }
    encuadrar() {
      if (!this.css || !this.g) return;
      const { ancho, alto, arriba, abajo } = this.css;
      const libre = alto - arriba - abajo;
      this.s = Math.min(ancho / this.g.ancho, libre / this.g.alto);
      this.ox = (ancho - this.g.ancho * this.s) / 2;
      this.oy = arriba + (libre - this.g.alto * this.s) / 2;
      this.res = this.s * this.dpr;
      this.sprites.clear();
      this.espumaVieja = true;
      this.pintarMar();
    }
    /** De píxeles de la pantalla a coordenadas del mundo. */
    aMundo(x, y) { return { x: (x - this.ox) / this.s, y: (y - this.oy) / this.s }; }

    lienzo(w, h, fn, res = this.res) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w * res));
      c.height = Math.max(1, Math.ceil(h * res));
      const x = c.getContext('2d');
      x.scale(c.width / w, c.height / h);
      x.translate(w / 2, h / 2);
      x.lineJoin = 'round';
      x.lineCap = 'round';
      fn(x);
      return { c, w, h };
    }
    /** Sprite con memoria: se dibuja una vez y se reutiliza. */
    sprite(clave, w, h, fn, res) {
      let s = this.sprites.get(clave);
      if (!s) this.sprites.set(clave, s = this.lienzo(w, h, fn, res));
      return s;
    }
    /** Un dibujo de ARTE a cierto ancho (en unidades del mundo). */
    arte(nombre, ancho) {
      const i = this.img[nombre];
      const alto = (ancho * (i.naturalHeight || 1)) / (i.naturalWidth || 1);
      return this.sprite(`arte-${nombre}-${ancho}`, ancho, alto, (x) => x.drawImage(i, -ancho / 2, -alto / 2, ancho, alto));
    }
    poner(s, x, y, ang = 0, sx = 1, sy = sx, alfa = 1) {
      if (alfa <= 0 || !sx || !sy) return;
      const c = this.ctx;
      c.save();
      c.translate(x, y);
      if (ang) c.rotate(ang);
      c.scale(sx, sy);
      if (alfa < 1) c.globalAlpha *= alfa;
      c.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h);
      c.restore();
    }

    // ---------- Partida nueva y sucesos ----------
    nueva(partida) {
      this.g = partida;
      this.particulas = [];
      this.ondas = [];
      this.manchas = [];
      this.fantasmas = [];
      this.sombraGlobal = 0;
      this.temblor = 0;
      this.encuadrar();
    }
    ver(p) { // datos solo visuales de cada país
      if (!p.v) p.v = { apl: 0, vapl: 0, mx: 0, my: 0, ang: 0, parpadeo: Math.random() * 4, salto: 0, globo: null };
      return p.v;
    }
    aplastar(p, f) { this.ver(p).vapl += f; }
    agitar(f) { if (!this.quieto) this.temblor = Math.min(16, Math.max(this.temblor, f)); }
    onda(x, y, fuerza = 9, alcance = 260, vel = 330) { this.ondas.push({ x, y, fuerza, alcance, vel, t: 0 }); }

    particula(o) {
      if (this.particulas.length > 420 * this.calidad) this.particulas.shift();
      this.particulas.push({ forma: 'circulo', vx: 0, vy: 0, g: 0, roce: 0, t: 0, vida: 0.6, r: 3, ang: 0, vang: 0, color: '#fff', capa: 1, alfa: 1, ...o });
    }
    lluvia(n, fn) { for (let i = 0; i < n; i++) this.particula(fn(i, n)); }
    texto(txt, x, y, color = '#fff', tam = 15, extra = {}) {
      this.particula({ forma: 'texto', txt, x, y, vy: -34, roce: 1.4, vida: 1.25, color, tam, capa: 2, ...extra });
    }
    polvo(x, y, n = 8, color = '#f8ecd0') {
      this.lluvia(n, () => {
        const a = Math.random() * PI2;
        const v = 30 + Math.random() * 60;
        return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 10, r: 2.5 + Math.random() * 3.5, crece: 5, roce: 3, vida: 0.45 + Math.random() * 0.2, color, alfa: 0.8, capa: 0 };
      });
    }
    chispas(x, y, n, color, v = 130) {
      this.lluvia(n, () => {
        const a = Math.random() * PI2;
        const q = v * (0.4 + Math.random() * 0.8);
        return { forma: 'raya', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, roce: 4, vida: 0.3 + Math.random() * 0.2, r: 2, color };
      });
    }

    // ---------- Cuadro ----------
    cuadro(dt) {
      const { ctx: c, g } = this;
      this.dt = dt;
      this.t += dt;
      const t = g.t;
      this.dirigirCamara();
      this.temblor *= Math.exp(-dt * 6);
      const tx = this.temblor > 0.2 ? (Math.random() - 0.5) * this.temblor : 0;
      const ty = this.temblor > 0.2 ? (Math.random() - 0.5) * this.temblor : 0;
      this.zoom.k += ((this.quieto ? 0 : this.zoom.meta) - this.zoom.k) * Math.min(1, dt * 5);

      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.drawImage(this.mar, 0, 0);
      const z = 1 + this.zoom.k;
      const e = this.res;
      c.setTransform(e * z, 0, 0, e * z,
        this.dpr * this.ox + (tx + this.zoom.x * (1 - z)) * e, this.dpr * this.oy + (ty + this.zoom.y * (1 - z)) * e);
      c.lineJoin = 'round';
      c.lineCap = 'round';

      this.pintarOleaje();
      this.pintarEspuma();
      this.pintarTiburones(dt);
      this.pintarIsla(t);
      this.pintarManchas();
      if (this.sombraGlobal > 0.01) { // noche repentina: el mapa se oscurece, las bolas no
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalAlpha = this.sombraGlobal;
        c.fillStyle = '#0d0a33';
        c.fillRect(0, 0, this.canvas.width, this.canvas.height);
        c.restore();
      }
      for (const a of g.acciones) GP.efectos[a.id].suelo?.(this, a);
      this.pintarParticulas(0, dt);

      const vivos = g.vivos.sort((a, b) => a.y - b.y);
      for (const p of vivos) this.pintarSombra(p, t);
      for (const p of vivos) this.pintarTropa(p, t);
      for (const p of vivos) this.pintarPais(p, t, dt);
      for (const f of this.fantasmas) this.pintarFantasma(f, dt);
      this.fantasmas = this.fantasmas.filter((f) => f.t < 1.7);
      for (const a of g.acciones) GP.efectos[a.id].aire?.(this, a);
      this.pintarBilletes();
      this.pintarParticulas(1, dt);
      for (const p of vivos) this.pintarEtiqueta(p, t);
      this.pintarParticulas(2, dt);
      for (const a of g.acciones) GP.efectos[a.id].encima?.(this, a);
      this.particulas = this.particulas.filter((q) => q.t < q.vida);
      this.ondas = this.ondas.filter((o) => (o.t += dt) * o.vel < o.alcance);
    }

    /** Oscurece y acerca la escena durante los regalos grandes. */
    dirigirCamara() {
      this.sombraGlobal = 0;
      this.zoom.meta = 0;
      for (const a of this.g.acciones) {
        const e = GP.efectos[a.id];
        if (e.sombra) this.sombraGlobal = Math.max(this.sombraGlobal, e.sombra(a));
        if (!e.zoom || a.x === undefined) continue;
        const z = e.zoom(a);
        if (z > this.zoom.meta) Object.assign(this.zoom, { meta: z, x: a.x, y: a.y });
      }
    }

    // ---------- Mar ----------
    pintarMar() {
      const { width: w, height: h } = this.canvas;
      this.mar = document.createElement('canvas');
      this.mar.width = w;
      this.mar.height = h;
      const c = this.mar.getContext('2d', { alpha: false });
      const cx = w / 2;
      const cy = (this.oy + (this.g.alto * this.s) / 2) * this.dpr;
      const m = c.createRadialGradient(cx, cy, w * 0.2, cx, cy, Math.max(w, h) * 0.72);
      m.addColorStop(0, '#3fd0cf');
      m.addColorStop(0.45, '#1fb0c4');
      m.addColorStop(1, '#0b7aa8');
      c.fillStyle = m;
      c.fillRect(0, 0, w, h);
      // Manchas de profundidad
      const azar = GP.azarCon(7);
      for (let i = 0; i < 34; i++) {
        c.fillStyle = i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(4,70,120,.07)';
        c.beginPath();
        c.ellipse(azar() * w, azar() * h, w * (0.06 + azar() * 0.13), w * (0.02 + azar() * 0.03), azar() - 0.5, 0, PI2);
        c.fill();
      }
    }
    pintarOleaje() {
      const c = this.ctx;
      const { ancho, alto } = this.css;
      c.lineWidth = 1.7;
      for (let grupo = 0; grupo < 2; grupo++) {
        c.strokeStyle = `rgba(255,255,255,${grupo ? 0.38 : 0.2})`;
        c.beginPath();
        for (const b of this.brillos) {
          const k = Math.sin(this.t * 0.7 + b.f);
          if (grupo ? k < 0.45 : k < -0.1 || k >= 0.45) continue;
          const { x, y } = this.aMundo(b.x * ancho, b.y * alto);
          const q = x + Math.sin(this.t * 0.4 + b.f) * 6;
          c.moveTo(q - b.l, y);
          c.quadraticCurveTo(q - b.l / 2, y - 3.4, q, y);
          c.quadraticCurveTo(q + b.l / 2, y + 3.4, q + b.l, y);
        }
        c.stroke();
      }
    }
    pintarEspuma() {
      const g = this.g;
      const tierra = g.losetas.filter((l) => l.e < 2);
      // La costa se vuelve a dibujar cuando se hunden o salen losetas
      if (this.espumaDe !== g || ((this.espumaVieja || this.espumaN !== tierra.length) && this.t - this.espumaT > 0.2)) {
        this.espumaVieja = false;
        this.espumaT = this.t;
        this.espumaDe = g;
        this.espumaN = tierra.length;
        // Todas las capas en un solo dibujo: agua clara, espuma y arena bajo las losetas
        this.espuma = this.lienzo(g.ancho + 90, g.alto + 90, (c) => {
          for (const [extra, color, alfa] of [[24, '#7fe9e0', 0.42], [9, '#fff', 0.36], [3.5, '#fff', 0.92], [-1.5, '#dcbf87', 1]]) {
            c.fillStyle = color;
            c.globalAlpha = alfa;
            c.beginPath();
            for (const l of tierra) {
              const x = l.x - g.cx;
              const y = l.y - g.cy + 4;
              c.moveTo(x + g.hex + extra, y);
              c.arc(x, y, g.hex + extra, 0, PI2);
            }
            c.fill();
          }
        }, this.res * 0.6);
      }
      if (this.espuma) this.poner(this.espuma, g.cx, g.cy, 0, 1 + Math.sin(this.t * 1.3) * 0.005); // respira con las olas
    }
    pintarTiburones(dt) {
      const g = this.g;
      const c = this.ctx;
      const lejos = Math.min(1, g.limite) + 0.1;
      for (const s of this.tiburones) {
        s.ang += s.v * dt * (g.fase === 'pelea' ? 1 : 1.8);
        const punto = (a) => [g.cx + Math.cos(a) * (g.a + 6) * lejos, g.cy + Math.sin(a) * (g.b + 6) * lejos * 1.03];
        const [x, y] = punto(s.ang);
        const [x2] = punto(s.ang + 0.05);
        const lado = x2 > x ? 1 : -1;
        c.strokeStyle = 'rgba(255,255,255,.6)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x + 13 * lado, y + 8);
        c.quadraticCurveTo(x - 6 * lado, y + 12, x - 27 * lado, y + 7 + Math.sin(this.t * 6) * 1.5);
        c.stroke();
        this.poner(this.arte('aleta', 25), x, y + Math.sin(this.t * 2.4 + s.v * 60) * 1.5, 0, -lado, 1);
      }
    }

    // ---------- Isla ----------
    loseta(color, variante) {
      const { hex, hw } = this.g;
      const HONDO = 6.5;
      return this.sprite(`loseta-${color}-${variante}`, hw + 3, hex * 2 + HONDO + 3, (c) => {
        const arena = color === 'arena';
        const base = arena ? ['#f7e3b4', '#f2d9a2', '#eecf92'][variante] : tono(color, variante === 1 ? '#ffffff' : '#000000', variante === 2 ? 0.07 : variante === 1 ? 0.07 : 0);
        const borde = arena ? '#b98a4e' : tono(color, '#10202c', 0.5);
        const camino = (dy, r) => {
          c.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i - Math.PI / 2;
            c.lineTo(Math.cos(a) * r, Math.sin(a) * r + dy);
          }
          c.closePath();
        };
        const y0 = -HONDO / 2;
        c.fillStyle = borde;
        for (let d = HONDO; d >= 0; d -= 0.5) { camino(y0 + d, hex - 0.1); c.fill(); }
        camino(y0, hex - 0.9);
        const luz = c.createLinearGradient(-hw / 2, y0 - hex, hw / 2, y0 + hex);
        luz.addColorStop(0, arena ? '#fff3d3' : tono(color, '#ffffff', 0.34));
        luz.addColorStop(0.5, base);
        luz.addColorStop(1, arena ? '#e7c485' : tono(color, '#000000', 0.12));
        c.fillStyle = luz;
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,.42)';
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(-hw / 2 + 1.5, y0 + hex / 2 - 1);
        c.lineTo(-hw / 2 + 1.5, y0 - hex / 2 + 1);
        c.lineTo(0, y0 - hex + 1.9);
        c.stroke();
        if (arena) {
          c.fillStyle = 'rgba(160,110,50,.3)';
          for (const [x, y] of [[-3, 1], [3, -4], [1, 5]].slice(0, variante + 1)) { c.beginPath(); c.arc(x, y0 + y, 0.8, 0, PI2); c.fill(); }
        }
      });
    }
    /** Cuánto sube el piso en un punto por las ondas activas. */
    altura(x, y) {
      let s = 0;
      for (const o of this.ondas) {
        const radio = o.t * o.vel;
        const k = (Math.hypot(x - o.x, y - o.y) - radio) / 34;
        if (k > -1 && k < 1) s += o.fuerza * Math.cos((k * Math.PI) / 2) ** 2 * (1 - radio / o.alcance);
      }
      return s;
    }
    pintarIsla(t) {
      const { ctx: c, g } = this;
      const hayOndas = this.ondas.length > 0;
      const hoyo = g.acciones.find((a) => a.id === 'galaxia');
      const succion = hoyo ? GP.efectos.galaxia.fuerza(hoyo) : 0;
      const de = (i) => (i < 0 ? 'arena' : g.paises[i].color);
      const mojada = this.sprite('mojada', g.hw + 3, g.hex * 2 + 9.5, (x) => {
        x.fillStyle = '#1b9fc0';
        x.beginPath();
        for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 2; x.lineTo(Math.cos(a) * g.hex, Math.sin(a) * g.hex - 3.2); }
        x.fill();
      });
      for (const l of g.losetas) {
        let { x, y } = l;
        let ancho = 1;
        let alto = 1;
        let alfa = 1;
        let duenio = l.d;
        const v = l.azar < 0.34 ? 0 : l.azar < 0.67 ? 1 : 2;
        if (l.e === 2) {
          const k = (t - l.te) / 0.5;
          if (k >= 1) continue;
          alfa = 1 - k;
          y += k * 9;
          ancho = alto = 1 - k * 0.35;
        } else {
          if (g.fase === 'fin' && l.te > 0) { // la isla vuelve a salir
            const k = tramo(t, l.te + l.dn * 0.5, l.te + l.dn * 0.5 + 0.45);
            if (k <= 0) continue;
            ancho = alto = suave.rebasa(k);
          }
          const f = (t - l.tv) / 0.3;
          if (f < 1) {
            alto *= Math.max(0.06, Math.abs(Math.cos(f * Math.PI)));
            y -= Math.sin(f * Math.PI) * 5;
            if (f < 0.5) duenio = l.antes;
          }
          if (l.e === 1) { x += Math.sin(t * 38 + l.azar * 20) * 0.9; y += 1.5; }
        }
        if (hayOndas) y -= this.altura(l.x, l.y);
        if (succion) {
          const dx = hoyo.x - l.x;
          const dy = hoyo.y - l.y;
          const d = Math.hypot(dx, dy) || 1;
          const f = succion * Math.max(0, 1 - d / 165) ** 1.6;
          x += dx * f * 0.62 - dy * f * 0.75;
          y += dy * f * 0.62 + dx * f * 0.75;
          ancho *= 1 - f * 0.55;
          alto *= 1 - f * 0.55;
        }
        const s = this.loseta(de(duenio), v);
        if (alfa < 1) c.globalAlpha = alfa;
        c.drawImage(s.c, x - (s.w * ancho) / 2, y + 3.2 - (s.h * alto) / 2, s.w * ancho, s.h * alto);
        if (l.e === 1) {
          c.globalAlpha = 0.28 + 0.2 * Math.sin(t * 9 + l.azar * 6);
          c.drawImage(mojada.c, x - mojada.w / 2, y + 3.2 - mojada.h / 2, mojada.w, mojada.h);
          c.globalAlpha = 1;
        } else if (alfa < 1) c.globalAlpha = 1;
      }
    }
    pintarManchas() { // quemaduras del cohete
      for (const m of this.manchas) {
        m.t += this.dt;
        const s = this.sprite('quemadura', 150, 120, (c) => {
          const q = c.createRadialGradient(0, 0, 6, 0, 0, 58);
          q.addColorStop(0, 'rgba(20,14,16,.85)');
          q.addColorStop(0.6, 'rgba(40,26,24,.45)');
          q.addColorStop(1, 'rgba(40,26,24,0)');
          c.fillStyle = q;
          c.scale(1.2, 0.95);
          c.beginPath();
          c.arc(0, 0, 60, 0, PI2);
          c.fill();
        });
        this.poner(s, m.x, m.y, 0, 1, 1, 1 - m.t / 5);
      }
      this.manchas = this.manchas.filter((m) => m.t < 5);
    }

    // ---------- Soldados y bolas ----------
    soldado(p) {
      return this.sprite(`soldado-${p.id}`, 16, 17, (c) => {
        c.fillStyle = 'rgba(10,30,45,.28)';
        c.beginPath();
        c.ellipse(1, 6.6, 5, 1.8, 0, 0, PI2);
        c.fill();
        c.save();
        c.beginPath();
        c.arc(0, 1.6, 4.9, 0, PI2);
        c.clip();
        c.drawImage(this.img[`pais-${p.id}`], -4.9, -3.3, 9.8, 9.8);
        c.fillStyle = 'rgba(10,25,45,.22)';
        c.fillRect(0.8, -4, 6, 12);
        c.restore();
        c.strokeStyle = T;
        c.lineWidth = 1.15;
        c.beginPath();
        c.arc(0, 1.6, 4.9, 0, PI2);
        c.stroke();
        c.fillStyle = '#fff';
        for (const x of [-1.8, 1.8]) { c.beginPath(); c.ellipse(x, 1.9, 1.15, 1.5, 0, 0, PI2); c.fill(); c.lineWidth = 0.6; c.stroke(); }
        c.drawImage(this.img.casco, -6.4, -6.6, 12.8, 8.1);
      }, this.res * 1.25);
    }
    pintarTropa(p, t) {
      if (!p.enSuelo) return;
      const c = this.ctx;
      const s = this.soldado(p);
      for (const u of p.u) {
        const k = Math.min(1, (t - u.nace) / 0.28);
        const z = k < 1 ? suave.rebasa(Math.max(0, k)) : 1;
        if (z <= 0) continue;
        const paso = u.ataca >= 0 ? 15 : 7;
        const y = u.y - Math.abs(Math.sin(t * paso + u.fase)) * (u.ataca >= 0 ? 4.5 : 2) - (k < 1 ? Math.sin(k * Math.PI) * 9 : 0);
        c.drawImage(s.c, u.x - (s.w * z) / 2, y - (s.h * z) / 2, s.w * z, s.h * z);
      }
    }

    bola(id, r) {
      return this.sprite(`bola-${id}-${r}`, r * 2 + 6, r * 2 + 6, (c) => {
        c.save();
        c.beginPath();
        c.arc(0, 0, r, 0, PI2);
        c.clip();
        c.drawImage(this.img[`pais-${id}`], -r, -r, r * 2, r * 2);
        const g = c.createRadialGradient(-r * 0.34, -r * 0.44, r * 0.08, 0, 0, r * 1.04);
        g.addColorStop(0, 'rgba(255,255,255,.5)');
        g.addColorStop(0.36, 'rgba(255,255,255,.08)');
        g.addColorStop(0.6, 'rgba(10,25,45,.02)');
        g.addColorStop(1, 'rgba(8,20,42,.6)');
        c.fillStyle = g;
        c.fillRect(-r, -r, r * 2, r * 2);
        c.restore();
        c.strokeStyle = T;
        c.lineWidth = r * 0.1;
        c.beginPath();
        c.arc(0, 0, r, 0, PI2);
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,.8)';
        c.beginPath();
        c.ellipse(-r * 0.46, -r * 0.6, r * 0.2, r * 0.1, -0.72, 0, PI2);
        c.fill();
      });
    }
    pintarSombra(p, t) {
      const k = p.enSuelo ? 1 : tramo(t, p.tEntra, p.tEntra + 0.62) ** 2;
      if (k <= 0) return;
      const s = this.sprite('sombra', 80, 44, (c) => {
        const g = c.createRadialGradient(0, 0, 4, 0, 0, 36);
        g.addColorStop(0, 'rgba(8,32,50,.5)');
        g.addColorStop(0.7, 'rgba(8,32,50,.3)');
        g.addColorStop(1, 'rgba(8,32,50,0)');
        c.fillStyle = g;
        c.scale(1, 0.52);
        c.beginPath();
        c.arc(0, 0, 38, 0, PI2);
        c.fill();
      });
      const e = (p.r / 28) * (0.4 + 0.6 * k);
      this.poner(s, p.x + 3, p.y + p.r * 0.72, 0, e, e, k);
    }

    humor(p) {
      const g = this.g;
      if (g.fase === 'fin') return 'feliz';
      if (p.mareo > 0) return 'mareado';
      if (p.dolor > 0.2) return 'dolor';
      if (g.acciones.some((a) => a.id === 'cohete' && a.o === p && a.t > 0.9 && a.t < 2.4)) return 'asombro';
      if (p.enAgua || !p.enSuelo) return 'asombro';
      if (p.alegria > 0 || p.fresco > 0) return 'feliz';
      if (p.gigante > 0 || (p.modo === 'ataca' && p.hueco < 80)) return 'enojado';
      if (p.vida < 28) return 'triste';
      return 'normal';
    }
    ojos(r, humor, mx, my, cerrado) {
      const c = this.ctx;
      const gx = mx * r * 0.17;
      const gy = my * r * 0.13 - r * 0.1;
      const grande = humor === 'asombro' ? 1.28 : 1;
      c.lineWidth = r * 0.085;
      c.strokeStyle = T;
      for (const l of [-1, 1]) {
        const x = gx + l * r * 0.34;
        const rx = r * 0.21 * grande;
        const ry = r * 0.28 * grande;
        if (humor === 'feliz' || humor === 'dolor') {
          c.beginPath();
          if (humor === 'feliz') c.arc(x, gy + r * 0.12, r * 0.21, Math.PI * 1.08, Math.PI * 1.92);
          else { c.moveTo(x - l * -0.17 * r, gy - r * 0.18); c.lineTo(x + l * -0.17 * r, gy); c.lineTo(x - l * -0.17 * r, gy + r * 0.18); }
          c.lineWidth = r * 0.3;
          c.strokeStyle = '#fff';
          c.stroke();
          c.lineWidth = r * 0.13;
          c.strokeStyle = T;
          c.stroke();
          continue;
        }
        c.beginPath();
        c.ellipse(x, gy, rx, cerrado ? r * 0.04 : ry, 0, 0, PI2);
        c.fillStyle = '#fff';
        c.fill();
        c.stroke();
        if (cerrado) continue;
        if (humor === 'mareado') {
          c.beginPath();
          for (let a = 0; a < 11; a += 0.6) {
            const q = (a / 11) * rx * 0.95;
            c.lineTo(x + Math.cos(a + this.t * 7) * q, gy + Math.sin(a + this.t * 7) * q);
          }
          c.lineWidth = r * 0.06;
          c.stroke();
          c.lineWidth = r * 0.085;
        } else if (humor === 'enojado' || humor === 'triste') { // párpado inclinado
          const s = humor === 'enojado' ? 1 : -1;
          c.lineWidth = r * 0.17;
          c.beginPath();
          c.moveTo(x - l * rx * 1.25 * s, gy - ry * (s > 0 ? 0.35 : 0.3));
          c.lineTo(x + l * rx * 1.25 * s, gy - ry * 1.05);
          c.stroke();
          c.lineWidth = r * 0.085;
        }
      }
    }

    pintarPais(p, t, dt) {
      if (t < p.tEntra) return;
      const c = this.ctx;
      const v = this.ver(p);
      // Resorte de aplastar y estirar
      v.vapl += (-v.apl * 320 - v.vapl * 15) * dt;
      v.apl = lim(v.apl + v.vapl * dt, -0.32, 0.36);
      v.ang += (lim(p.vx * 0.0042, -0.4, 0.4) - v.ang) * Math.min(1, dt * 8);
      const o = p.modo === 'ataca' && p.objetivo ? p.objetivo : { x: p.x + p.vx, y: p.y + p.vy };
      const d = Math.hypot(o.x - p.x, o.y - p.y) || 1;
      const mira = Math.min(1, dt * 6);
      v.mx += ((o.x - p.x) / d - v.mx) * mira;
      v.my += ((o.y - p.y) / d - v.my) * mira;

      let y = p.y - this.altura(p.x, p.y) * 1.3;
      let sx = 1 + v.apl;
      let sy = 1 - v.apl;
      const caida = tramo(t, p.tEntra, p.tEntra + 0.62);
      if (!p.enSuelo) {
        y -= 380 * (1 - caida * caida);
        sx = 0.88;
        sy = 1.16;
      } else if (this.g.fase === 'fin') {
        const b = Math.abs(Math.sin(t * 5.4));
        y -= b * 24;
        sx = 1 + (1 - b) * 0.09;
        sy = 1 - (1 - b) * 0.09;
      } else sy *= 1 + Math.sin(t * 5 + p.i * 2) * 0.02;
      const r = p.r;
      const jalon = this.g.acciones.find((a) => a.id === 'galaxia' && a.p !== p && a.t > 0.8 && a.t < 4.7 && !p.escudo && Math.hypot(a.x - p.x, a.y - p.y) < 190);

      c.save();
      c.translate(p.x, y + r * v.apl * 0.8);
      if (p.gigante > 0) GP.efectos.leon.melena(this, p, r);
      if (jalon) { // se estira hacia el agujero
        const a = Math.atan2(jalon.y - p.y, jalon.x - p.x);
        c.rotate(a);
        c.scale(1.17, 0.88);
        c.rotate(-a);
      }
      c.scale(sx, sy);
      c.rotate(v.ang);
      const s = this.bola(p.id, r > 27 ? 44 : 24);
      const e = r / (r > 27 ? 44 : 24);
      c.drawImage(s.c, (-s.w * e) / 2, (-s.h * e) / 2, s.w * e, s.h * e);
      if (p.dolor > 0.3) { // destello del golpe
        c.globalAlpha = (p.dolor - 0.3) * 4;
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(0, 0, r, 0, PI2);
        c.fill();
        c.globalAlpha = 1;
      }
      if (p.lentes > 0) GP.efectos.dinero.lentes(this, p, r);
      else this.ojos(r, this.humor(p), v.mx, v.my, (t + v.parpadeo) % 3.6 < 0.12);
      GP.efectos.helado.derretido(this, p, r);
      if (p.escudo > 0) GP.efectos.gorra.puesta(this, p, r);
      else if (p.gigante > 0) GP.efectos.leon.orejas(this, r);
      else if (this.g.lider === p || this.g.ganador === p) this.poner(this.arte('corona', 26), 0, -r * 1.12, 0, r / 20, (r / 20) * (1 + Math.sin(t * 6) * 0.04));
      c.restore();

      // Aro de vida
      if (p.enSuelo && this.g.fase !== 'fin') {
        const vida = lim(p.vida / 100);
        const rr = r + 3.4;
        c.lineWidth = 3.2;
        c.strokeStyle = 'rgba(16,32,44,.62)';
        c.beginPath();
        c.arc(p.x, y, rr, 0, PI2);
        c.stroke();
        c.strokeStyle = vida > 0.5 ? '#46e07a' : vida > 0.25 ? '#ffc62e' : '#ff4f5e';
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(p.x, y, rr, -Math.PI / 2, -Math.PI / 2 + PI2 * vida);
        c.stroke();
      }
      if (p.escudo > 0) GP.efectos.gorra.domo(this, p, y);
      if (p.mareo > 0) { // estrellitas
        for (let i = 0; i < 3; i++) {
          const a = t * 5 + (i * PI2) / 3;
          this.poner(this.estrella('#ffe15a'), p.x + Math.cos(a) * r * 0.95, y - r * 1.02 + Math.sin(a) * r * 0.26, a, 0.62);
        }
      }
      v.y = y;
      if (this.yo && this.yo.pais === p.id && p.enSuelo) this.pintarCapitan(p, y, t);
    }
    estrella(color) {
      return this.sprite(`estrella-${color}`, 16, 16, (c) => {
        c.beginPath();
        for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2; const q = i % 2 ? 2.9 : 6.6; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
        c.closePath();
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = T;
        c.lineWidth = 1.1;
        c.stroke();
      });
    }

    /** Tu ficha: tu foto o inicial, con bandera, marchando junto a tu país. */
    ficha(u, r = 9) {
      return this.sprite(`ficha-${u.id || u.nombre}-${u.version || 0}-${r}`, r * 2 + 5, r * 2 + 5, (c) => {
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(0, 0, r + 1.4, 0, PI2);
        c.fill();
        c.save();
        c.beginPath();
        c.arc(0, 0, r, 0, PI2);
        c.clip();
        c.fillStyle = u.tinte || '#ff3f5e';
        c.fillRect(-r, -r, 2 * r, 2 * r);
        if (u.imagen) c.drawImage(u.imagen, -r, -r, 2 * r, 2 * r);
        else {
          c.fillStyle = '#fff';
          c.font = `${r * 1.25}px ${FUENTE}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText((u.nombre || 'Tú')[0].toUpperCase(), 0, r * 0.08);
        }
        c.restore();
        c.strokeStyle = T;
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(0, 0, r + 1.4, 0, PI2);
        c.stroke();
      }, this.res * 1.3);
    }
    pintarCapitan(p, y, t) {
      const c = this.ctx;
      const a = t * 0.85;
      const x = p.x + Math.cos(a) * (p.r + 19);
      const yy = y + Math.sin(a) * (p.r + 17) - Math.abs(Math.sin(t * 7)) * 3;
      // Banderita ondeando
      c.strokeStyle = T;
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(x + 8, yy + 6);
      c.lineTo(x + 8, yy - 20);
      c.stroke();
      const o = Math.sin(t * 8) * 1.6;
      c.fillStyle = '#ff3f5e';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x + 8, yy - 20);
      c.quadraticCurveTo(x + 14, yy - 23 + o, x + 21, yy - 19 + o);
      c.lineTo(x + 21, yy - 10 + o);
      c.quadraticCurveTo(x + 14, yy - 14 + o, x + 8, yy - 10);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#fff';
      c.font = `7px ${FUENTE}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('TÚ', x + 14.6, yy - 15.6 + o);
      this.poner(this.ficha(this.yo), x, yy);
    }

    letra(txt, tam, color, borde = T, gordo = 0.28) {
      return this.sprite(`txt-${txt}-${tam}-${color}`, Math.max(20, txt.length * tam * 0.66 + tam), tam * 1.7, (c) => {
        c.font = `${tam}px ${FUENTE}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = tam * gordo;
        c.strokeStyle = borde;
        c.strokeText(txt, 0, tam * 0.04);
        c.fillStyle = color;
        c.fillText(txt, 0, tam * 0.04);
      });
    }
    pintarEtiqueta(p, t) {
      if (!p.enSuelo || this.g.fase === 'fin') return;
      const c = this.ctx;
      const mio = this.yo && this.yo.pais === p.id;
      // El nombre se quita mientras un regalo le ocupa la cabeza
      const tapa = this.g.acciones.some((a) => a.p === p && a.t < (GP.efectos[a.id].cabeza || 0));
      p.v.nombre = lim((p.v.nombre ?? 1) + (tapa ? -1 : 1) * this.dt * 7);
      const y = p.v.y - p.r - (this.g.lider === p && !p.escudo && !p.gigante ? 23 : p.escudo > 0 ? 27 : p.gigante > 0 ? 30 : 14);
      const tam = mio ? 14 : 12;
      this.poner(this.letra(p.nombre, tam, mio ? '#ffe15a' : '#ffffff'), p.x, y, 0, 1, 1, p.v.nombre);
      // Contador de soldados
      const n = String(this.g.tropas(p));
      const yy = p.v.y + p.r + 11;
      const ancho = 17 + n.length * 6.6;
      c.fillStyle = 'rgba(16,32,44,.82)';
      c.beginPath();
      c.roundRect(p.x - ancho / 2, yy - 7, ancho, 14, 7);
      c.fill();
      c.drawImage(this.arte('casco', 12).c, p.x - ancho / 2 + 2.5, yy - 4.4, 12, 7.6);
      c.fillStyle = '#fff';
      c.font = `11.5px ${FUENTE}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(n, p.x - ancho / 2 + 16, yy + 0.7);
      const globo = p.v.globo;
      if (globo) this.pintarGlobo(p, globo, y - 12, t);
    }
    /** Lo que escribe la gente sale en un globo sobre su bola. */
    hablar(p, txt) { this.ver(p).globo = { txt: txt.length > 26 ? `${txt.slice(0, 25)}…` : txt, t: 0 }; }
    pintarGlobo(p, g, y) {
      const c = this.ctx;
      g.t += this.dt;
      if (g.t > 2.8) { p.v.globo = null; return; }
      const k = suave.rebasa(tramo(g.t, 0, 0.22)) * (1 - tramo(g.t, 2.6, 2.8));
      c.font = '500 11px Rubik, system-ui, sans-serif';
      const w = c.measureText(g.txt).width + 16;
      const x = lim(p.x, w / 2 + 4, this.g.ancho - w / 2 - 4);
      c.save();
      c.translate(p.x, y);
      c.scale(k, k);
      c.translate(x - p.x, -13);
      c.fillStyle = '#fff';
      c.strokeStyle = T;
      c.lineWidth = 1.6;
      c.beginPath();
      c.roundRect(-w / 2, -10, w, 20, 9);
      c.moveTo(p.x - x - 4, 9.5);
      c.lineTo(p.x - x, 15.5);
      c.lineTo(p.x - x + 4, 9.5);
      c.stroke();
      c.fill();
      c.fillStyle = T;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(g.txt, 0, 0.8);
      c.restore();
    }

    /** País eliminado: la bola se rompe en gajos y sube su fantasmita. */
    romper(p) {
      this.fantasmas.push({ p, x: p.x, y: p.y, r: p.r, t: 0 });
      const c = this.ctx;
      const radio = 24;
      for (let i = 0; i < 9; i++) {
        const a0 = (i / 9) * PI2;
        const s = this.lienzo(radio * 2, radio * 2, (q) => {
          q.beginPath();
          q.moveTo(0, 0);
          q.arc(0, 0, radio - 2, a0, a0 + PI2 / 9);
          q.closePath();
          q.save();
          q.clip();
          const b = this.bola(p.id, 24);
          q.drawImage(b.c, -b.w / 2, -b.h / 2, b.w, b.h);
          q.restore();
          q.strokeStyle = T;
          q.lineWidth = 1.6;
          q.stroke();
        });
        const a = a0 + PI2 / 18;
        const v = 90 + Math.random() * 110;
        this.particula({ forma: 'sprite', s, x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 330, vang: (Math.random() - 0.5) * 12, vida: 0.95, r: p.r / 24 });
      }
      this.lluvia(16, () => {
        const a = Math.random() * PI2;
        const v = 60 + Math.random() * 150;
        return { forma: 'papel', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 180, roce: 1.2, vang: 9, ang: a, r: 4, vida: 1 + Math.random() * 0.4, color: p.color };
      });
      c.globalAlpha = 1;
    }
    pintarFantasma(f, dt) {
      const c = this.ctx;
      f.t += dt;
      const k = f.t / 1.7;
      const y = f.y - 12 - suave.sale(k) * 70;
      const x = f.x + Math.sin(f.t * 5) * 6;
      c.save();
      c.translate(x, y);
      c.globalAlpha = 0.85 * (1 - suave.entra(k));
      c.scale(0.8, 0.8);
      // Cuerpo de fantasma con los colores del país
      const r = 17;
      c.save();
      c.beginPath();
      c.arc(0, 0, r, Math.PI, 0);
      c.lineTo(r, r);
      for (let i = 1; i <= 3; i++) c.quadraticCurveTo(r - (i - 0.5) * (r * 2 / 3), r + (i % 2 ? 9 : 9) * 0.9, r - i * (r * 2 / 3), r);
      c.closePath();
      c.clip();
      c.drawImage(this.img[`pais-${f.p.id}`], -r, -r, r * 2, r * 2.4);
      c.fillStyle = 'rgba(255,255,255,.62)';
      c.fillRect(-r, -r, r * 2, r * 2.6);
      c.restore();
      c.strokeStyle = T;
      c.lineWidth = 2.4;
      c.beginPath();
      for (const l of [-1, 1]) { c.moveTo(l * 6 - 2.6, -4.6); c.lineTo(l * 6 + 2.6, 0.6); c.moveTo(l * 6 + 2.6, -4.6); c.lineTo(l * 6 - 2.6, 0.6); }
      c.stroke();
      c.strokeStyle = '#ffd23f';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(0, -r - 7, 10, 3.4, 0, 0, PI2);
      c.stroke();
      c.restore();
    }

    pintarBilletes() {
      if (!this.g.balas.length) return;
      const s = this.arte('billete', 17);
      for (const b of this.g.balas) this.poner(s, b.x, b.y, Math.atan2(b.vy, b.vx), 1, 0.45 + 0.55 * Math.abs(Math.sin(b.t * 24 + b.fase)));
    }

    // ---------- Partículas ----------
    pintarParticulas(capa, dt) {
      const c = this.ctx;
      for (const q of this.particulas) {
        if (q.capa !== capa) continue;
        q.t += dt;
        if (q.t < 0 || q.t >= q.vida) continue; // t negativo = todavía no sale
        const f = Math.exp(-q.roce * dt);
        q.vx *= f;
        q.vy = q.vy * f + q.g * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.ang += q.vang * dt;
        if (q.crece) q.r += q.crece * dt;
        const k = q.t / q.vida;
        const alfa = q.alfa * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1);
        switch (q.forma) {
          case 'circulo':
            c.globalAlpha = alfa;
            c.fillStyle = q.color;
            c.beginPath();
            c.arc(q.x, q.y, Math.max(0.1, q.r), 0, PI2);
            c.fill();
            break;
          case 'anillo':
            c.globalAlpha = alfa * (1 - k);
            c.strokeStyle = q.color;
            c.lineWidth = q.grosor * (1 - k) + 0.5;
            c.beginPath();
            c.ellipse(q.x, q.y, mezcla(q.r, q.r2, suave.sale(k)), mezcla(q.r, q.r2, suave.sale(k)) * (q.chato || 1), 0, 0, PI2);
            c.stroke();
            break;
          case 'raya':
            c.globalAlpha = alfa;
            c.strokeStyle = q.color;
            c.lineWidth = q.r;
            c.beginPath();
            c.moveTo(q.x, q.y);
            c.lineTo(q.x - q.vx * 0.05, q.y - q.vy * 0.05);
            c.stroke();
            break;
          case 'papel':
            c.save();
            c.translate(q.x, q.y);
            c.rotate(q.ang);
            c.scale(1, Math.cos(q.t * 11 + q.vang));
            c.globalAlpha = alfa;
            c.fillStyle = q.color;
            c.fillRect(-q.r, -q.r * 0.6, q.r * 2, q.r * 1.2);
            c.restore();
            break;
          case 'sprite':
            this.poner(q.s, q.x, q.y, q.ang, q.r, q.r, alfa);
            break;
          case 'texto': {
            const z = suave.rebasa(tramo(q.t, 0, 0.2));
            this.poner(this.letra(q.txt, q.tam, q.color), q.x, q.y, 0, z, z, alfa);
            break;
          }
          default:
        }
        c.globalAlpha = 1;
      }
    }
  }

  GP.Vista = Vista;
  GP.util = { lim, mezcla, tramo, suave, tono, PI2, FUENTE };
})(globalThis.GP = globalThis.GP || {});
