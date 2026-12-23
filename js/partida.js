/* Motor del juego. No sabe nada de pantallas: recibe quién se une, los likes y
   los regalos, avanza el tiempo con paso(dt) y deja en `eventos` lo que pasó.
   Así se puede probar sin navegador (ver pruebas/). */
(function (GP) {
  'use strict';

  const REGLAS = {
    ANCHO: 400,        // medida del mundo; el alto se adapta a la pantalla
    DURACION: 180,     // segundos hasta la muerte súbita
    MAREA: 110,        // cuándo empieza a subir el mar
    VIDA: 100,
    RADIO: 19,
    TROPA_MAX: 120,    // tope de soldados por país
    VISIBLES: 36,      // soldados dibujados; el resto espera en reserva
    MAX_PAISES: 10,
  };
  const { ANCHO, DURACION, MAREA, VIDA, RADIO, TROPA_MAX, VISIBLES, MAX_PAISES } = REGLAS;
  const DOSPI = Math.PI * 2;

  const limitar = (x, a, b) => (x < a ? a : x > b ? b : x);

  /** Azar con semilla: la misma semilla repite la misma partida. */
  function azarCon(semilla) {
    let a = semilla >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class Partida {
    constructor({ alto = 480, paises, semilla = Date.now() }) {
      this.azar = azarCon(semilla);
      this.ancho = ANCHO;
      this.alto = alto;
      this.cx = ANCHO / 2;
      this.cy = alto / 2;
      this.t = 0;
      this.fase = 'pelea'; // pelea -> marea -> final -> fin
      this.limite = 1.05;  // hasta dónde queda tierra (1 = orilla original)
      this.paises = [];
      this.acciones = [];
      this.cola = [];      // regalos esperando su turno
      this.grandeLibre = 0;
      this.balas = [];
      this.pendientes = []; // losetas que cambian de dueño con retraso (ondas)
      this.eventos = [];
      this.donadores = new Map();
      this.ganador = null;
      this.crearIsla();
      paises.forEach((id, i) => this.entrar(id, 0.4 + i * 0.14, (i / paises.length) * DOSPI - Math.PI / 2));
    }

    avisar(tipo, datos) { this.eventos.push({ tipo, ...datos }); }
    entre(a, b) { return a + (b - a) * this.azar(); }

    // ---------- Isla de losetas hexagonales ----------
    crearIsla() {
      this.a = ANCHO / 2 - 9;
      this.b = this.alto / 2 - 9;
      this.onda1 = this.azar() * DOSPI;
      this.onda2 = this.azar() * DOSPI;
      this.hex = Math.sqrt((3.5 * this.a * this.b) / (440 * 2.598));
      this.hw = Math.sqrt(3) * this.hex;
      this.hf = 1.5 * this.hex;
      this.losetas = [];
      this.mapa = new Map();
      const filas = Math.ceil(this.b / this.hf);
      const cols = Math.ceil(this.a / this.hw) + 1;
      for (let f = -filas; f <= filas; f++) {
        for (let c = -cols; c <= cols; c++) {
          const x = this.cx + c * this.hw + (f & 1 ? this.hw / 2 : 0);
          const y = this.cy + f * this.hf;
          const dn = this.lejos(x, y);
          if (dn > 0.99) continue;
          const l = { x, y, f, c, dn, d: -1, antes: -1, tv: -9, e: 0, te: 0, azar: this.azar() };
          this.mapa.set(f * 1000 + c, l);
          this.losetas.push(l);
        }
      }
    }

    /** Distancia al centro: 0 = centro, 1 = orilla de la isla. */
    lejos(x, y) {
      const dx = (x - this.cx) / this.a;
      const dy = (y - this.cy) / this.b;
      const q = (Math.abs(dx) ** 2.6 + Math.abs(dy) ** 2.6) ** (1 / 2.6);
      const ang = Math.atan2(dy, dx);
      return q / (1 + 0.03 * Math.sin(3 * ang + this.onda1) + 0.025 * Math.sin(5 * ang + this.onda2) - 0.02);
    }

    losetaEn(x, y) {
      const f = Math.round((y - this.cy) / this.hf);
      const c = Math.round((x - this.cx - (f & 1 ? this.hw / 2 : 0)) / this.hw);
      return this.mapa.get(f * 1000 + c);
    }
    hayTierra(x, y) {
      const l = this.losetaEn(x, y);
      return !!l && l.e < 2;
    }

    cadaLoseta(x, y, r, fn) {
      const f0 = Math.floor((y - r - this.cy) / this.hf);
      const f1 = Math.ceil((y + r - this.cy) / this.hf);
      for (let f = f0; f <= f1; f++) {
        const corr = f & 1 ? this.hw / 2 : 0;
        const c0 = Math.floor((x - r - this.cx - corr) / this.hw);
        const c1 = Math.ceil((x + r - this.cx - corr) / this.hw);
        for (let c = c0; c <= c1; c++) {
          const l = this.mapa.get(f * 1000 + c);
          if (!l || l.e === 2) continue;
          const d = Math.hypot(l.x - x, l.y - y);
          if (d <= r) fn(l, d);
        }
      }
    }
    reclamar(l, i) {
      if (l.e === 2 || l.d === i) return;
      if (l.d >= 0) this.paises[l.d].losetas--;
      l.antes = l.d;
      l.d = i;
      l.tv = this.t;
      if (i >= 0) this.paises[i].losetas++;
    }
    pintar(p, x, y, r) { this.cadaLoseta(x, y, r, (l) => this.reclamar(l, p.i)); }
    /** Pinta como una ola que sale del centro. */
    pintarOla(p, x, y, r, velocidad = 220) {
      this.cadaLoseta(x, y, r, (l, d) => this.pendientes.push({ l, i: p ? p.i : -1, t: this.t + d / velocidad }));
    }

    // ---------- Países ----------
    get vivos() { return this.paises.filter((p) => p.vivo); }
    buscar(id) { return this.paises.find((p) => p.id === id); }
    tropas(p) { return p.u.length + p.reserva; }
    poder(p) { return p.vida + this.tropas(p) * 1.5 + p.losetas * 0.25; }

    entrar(id, retraso = 0.2, angulo = this.azar() * DOSPI) {
      const datos = GP.pais(id);
      const lugar = Math.min(0.62, this.limite - 0.3);
      const p = {
        i: this.paises.length, id, nombre: datos.nombre,
        color: GP.colorLibre(datos, this.paises.filter((q) => q.vivo).map((q) => q.color)),
        x: this.cx + Math.cos(angulo) * this.a * lugar, y: this.cy + Math.sin(angulo) * this.b * lugar,
        vx: 0, vy: 0, r: RADIO, vida: VIDA, u: [], reserva: 0, losetas: 0, vivo: true,
        tEntra: this.t + retraso, enSuelo: false, giro: this.azar() * DOSPI,
        escudo: 0, gigante: 0, mareo: 0, fresco: 0, lentes: 0, dolor: 0, alegria: 0, enAgua: false,
        modo: 'pinta', tx: this.cx, ty: this.cy, objetivo: null, cerca: null, hueco: 999,
        piensaEn: 0, cadencia: 0, fraccion: 0, curaLike: 0, golpe: { por: -1, t: -99 }, choques: {},
        fans: 0, monedas: 0, puesto: 0,
      };
      this.paises.push(p);
      this.avisar('entra', { p });
      return p;
    }

    agregarSoldados(p, n, x = p.x, y = p.y) {
      let puestos = 0;
      for (let k = 0; k < n && this.tropas(p) < TROPA_MAX; k++, puestos++) {
        if (p.u.length < VISIBLES) {
          p.u.push({ x: x + (k ? this.entre(-6, 6) : 0), y: y + (k ? this.entre(-6, 6) : 0), nace: this.t, ataca: -1, fase: this.azar() * DOSPI });
        } else p.reserva++;
      }
      return puestos;
    }
    quitarSoldado(p, aviso = 'baja') {
      if (!p.u.length) return false;
      const k = Math.floor(this.azar() * p.u.length);
      const u = p.u[k];
      p.u[k] = p.u[p.u.length - 1];
      p.u.pop();
      this.avisar(aviso, { p, x: u.x, y: u.y });
      return true;
    }

    herir(p, dano, por, tipo = 'golpe') {
      if (!p.vivo || !p.enSuelo || this.fase === 'fin') return 0;
      if (p.escudo > 0 && tipo !== 'agua') {
        this.avisar('bloqueo', { p, ang: por ? Math.atan2(por.y - p.y, por.x - p.x) : -Math.PI / 2 });
        return 0;
      }
      if (p.gigante > 0) dano *= 0.22;
      p.vida -= dano;
      p.dolor = Math.max(p.dolor, dano > 3 ? 0.45 : 0.18);
      if (por && por !== p) p.golpe = { por: por.i, t: this.t };
      if (p.vida <= 0) this.caer(p);
      return dano;
    }

    caer(p) {
      const vivos = this.vivos;
      if (vivos.length <= 1) { p.vida = 1; return; } // el último nunca cae
      p.vivo = false;
      p.vida = 0;
      p.puesto = vivos.length;
      const por = this.t - p.golpe.t < 7 ? this.paises[p.golpe.por] : null;
      const verdugo = por && por.vivo ? por : null;
      // El territorio y parte de la tropa pasan a quien lo eliminó
      for (const l of this.losetas) {
        if (l.d === p.i) this.pendientes.push({ l, i: verdugo ? verdugo.i : -1, t: this.t + 0.15 + Math.hypot(l.x - p.x, l.y - p.y) / 260 });
      }
      const botin = verdugo ? this.agregarSoldados(verdugo, 5 + Math.floor(this.tropas(p) * 0.3), p.x, p.y) : 0;
      if (verdugo) verdugo.vida = Math.min(VIDA, verdugo.vida + 12);
      p.u = [];
      p.reserva = 0;
      this.avisar('cae', { p, por: verdugo, botin, agua: p.enAgua });
      if (vivos.length === 2) this.terminar(vivos.find((q) => q !== p));
    }

    terminar(p) {
      this.ganador = p;
      p.puesto = 1;
      this.fase = 'fin';
      this.tFin = this.t;
      this.cola = [];
      this.balas = [];
      for (const l of this.losetas) if (l.e) { l.e = 0; l.te = this.t; } // la isla vuelve a salir del mar
      this.pintarOla(p, p.x, p.y, 900, 300);
      this.avisar('gana', { p });
    }

    // ---------- Lo que hace el público ----------
    /** Alguien escribió un país. */
    unir(usuario, id) {
      let p = this.buscar(id);
      if (this.fase === 'fin') return { estado: 'espera' };
      if (p && !p.vivo) return { estado: 'caido', p };
      let nuevo = false;
      if (!p) {
        if (this.vivos.length >= MAX_PAISES || this.fase !== 'pelea') return { estado: 'lleno' };
        p = this.entrar(id);
        nuevo = true;
      }
      p.fans++;
      this.agregarSoldados(p, 1);
      this.avisar('une', { p, usuario, nuevo });
      return { estado: nuevo ? 'entra' : 'unido', p };
    }

    /** Los likes curan poco a poco, con tope para que nadie sea inmortal a base de dedo. */
    like(p, n = 1) {
      if (!p.vivo) return;
      p.curaLike = Math.min(3, p.curaLike + n * 0.25);
      this.avisar('like', { p, n });
    }

    regalar(usuario, p, id) {
      const g = GP.regalo(id);
      if (!p || !p.vivo || this.fase === 'fin') return false;
      p.monedas += g.monedas;
      const d = this.donadores.get(usuario.id) || { usuario, monedas: 0, regalos: 0, pais: p.id };
      d.monedas += g.monedas;
      d.regalos++;
      d.pais = p.id;
      this.donadores.set(usuario.id, d);
      this.avisar('regalo', { usuario, p, g });
      this.cola.push({ id, p, usuario, g });
      this.despacharCola();
      return true;
    }
    mejoresDonadores(n = 3) {
      return [...this.donadores.values()].sort((a, b) => b.monedas - a.monedas).slice(0, n);
    }

    despacharCola() {
      for (let k = 0; k < this.cola.length; k++) {
        const c = this.cola[k];
        if (!c.p.vivo) { this.cola.splice(k--, 1); continue; }
        if (!c.p.enSuelo) continue;
        const def = ACCIONES[c.id];
        if (c.g.grande && this.t < this.grandeLibre) continue;             // de uno en uno
        if (def.unica && this.acciones.some((a) => a.id === c.id && a.p === c.p)) continue;
        if (def.maximo && this.acciones.filter((a) => a.id === c.id).length >= def.maximo) continue;
        this.cola.splice(k--, 1);
        const a = { id: c.id, p: c.p, usuario: c.usuario, t: 0, dura: def.dura };
        if (c.g.grande) this.grandeLibre = this.t + def.ocupa;
        def.inicia?.(this, a);
        this.acciones.push(a);
        this.avisar('accion', { a, g: c.g });
      }
    }

    // ---------- Avance del tiempo ----------
    paso(dt) {
      this.t += dt;
      for (let k = this.pendientes.length - 1; k >= 0; k--) {
        const x = this.pendientes[k];
        if (this.t < x.t) continue;
        if (x.i < 0 || this.paises[x.i].vivo) this.reclamar(x.l, x.i);
        this.pendientes[k] = this.pendientes[this.pendientes.length - 1];
        this.pendientes.pop();
      }
      if (this.fase !== 'fin') this.subirMarea(dt);
      const vivos = this.vivos;
      this.medirCercania(vivos);
      for (const p of vivos) this.moverPais(p, dt);
      if (this.fase !== 'fin') this.chocar(vivos);
      for (const p of vivos) if (p.vivo) this.moverTropa(p, dt);
      this.despacharCola();
      for (let k = 0; k < this.acciones.length; k++) {
        const a = this.acciones[k];
        a.t += dt;
        if (a.p.vivo || ACCIONES[a.id].suelta) ACCIONES[a.id].paso?.(this, a, dt);
        else a.fin = true;
        if (a.t >= a.dura) a.fin = true;
      }
      this.acciones = this.acciones.filter((a) => !a.fin);
      this.moverBalas(dt);
    }

    subirMarea(dt) {
      if (this.t >= MAREA && this.fase === 'pelea') { this.fase = 'marea'; this.avisar('marea', {}); }
      if (this.t >= DURACION && this.fase === 'marea') { this.fase = 'final'; this.avisar('final', {}); }
      if (this.fase === 'marea') this.limite = 1.02 - 0.6 * ((this.t - MAREA) / (DURACION - MAREA));
      else if (this.fase === 'final') this.limite = Math.max(0.16, this.limite - dt * 0.012);
      if (this.fase === 'pelea') return;
      for (const l of this.losetas) {
        if (l.e === 0 && l.dn + l.azar * 0.05 > this.limite + 0.05) { l.e = 1; l.te = this.t; }
        else if (l.e === 1 && this.t - l.te > 1.3 + l.azar * 0.5) {
          this.reclamar(l, -1);
          l.e = 2;
          l.te = this.t;
          this.avisar('hunde', { x: l.x, y: l.y });
        }
      }
      if (this.fase === 'final') for (const p of this.vivos) this.herir(p, dt * 2.6, null, 'agua');
    }

    medirCercania(vivos) {
      let suma = 0;
      let mayor = 0;
      this.lider = null;
      for (const p of vivos) {
        p.cerca = null;
        p.hueco = 999;
        const q = this.poder(p);
        suma += q;
        if (q > mayor) { mayor = q; this.lider = p; }
      }
      if (vivos.length < 3 || mayor < (1.35 * suma) / vivos.length) this.lider = null; // va parejo
      for (let i = 0; i < vivos.length; i++) {
        for (let j = i + 1; j < vivos.length; j++) {
          const a = vivos[i];
          const b = vivos[j];
          if (!a.enSuelo || !b.enSuelo) continue;
          const d = Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
          if (d < a.hueco) { a.hueco = d; a.cerca = b; }
          if (d < b.hueco) { b.hueco = d; b.cerca = a; }
        }
      }
    }

    pensar(p) {
      p.piensaEn = this.t + this.entre(0.6, 1.5);
      const dn = this.lejos(p.x, p.y);
      if (dn > this.limite - 0.12) {
        p.modo = 'centro';
        p.tx = this.cx + this.entre(-50, 50);
        p.ty = this.cy + this.entre(-50, 50);
        return;
      }
      const e = p.cerca;
      const mio = this.poder(p);
      let presa = e;
      let nota = 1e9;
      for (const o of this.rivales(p)) {
        const n = this.poder(o) + Math.hypot(o.x - p.x, o.y - p.y) * 0.55 + this.azar() * 40 + (o.escudo > 0 ? 120 : 0);
        if (n < nota) { nota = n; presa = o; }
      }
      // A veces todos se ponen de acuerdo contra el que va ganando
      const lider = this.lider;
      const contraLider = lider && lider !== p && lider.vivo && this.azar() < 0.4;
      if (contraLider) presa = lider;
      if (e && p.vida < 35 && p.hueco < 90 && !p.gigante && this.poder(e) > mio * 1.2 && this.azar() < 0.65) {
        const d = Math.hypot(p.x - e.x, p.y - e.y) || 1;
        p.modo = 'huye';
        p.tx = limitar(p.x + ((p.x - e.x) / d) * 130, 50, ANCHO - 50);
        p.ty = limitar(p.y + ((p.y - e.y) / d) * 130, 50, this.alto - 50);
        return;
      }
      const ganas = 0.28 + 0.55 * Math.min(1, this.t / DURACION);
      if (presa && (p.gigante || this.azar() < ganas * (contraLider || this.poder(presa) < mio * 1.3 ? 1 : 0.5))) {
        p.modo = 'ataca';
        p.objetivo = presa;
        return;
      }
      p.modo = 'pinta';
      let mejor = null;
      let puntaje = 1e9;
      for (let k = 0; k < 14; k++) {
        const l = this.losetas[Math.floor(this.azar() * this.losetas.length)];
        if (l.d === p.i || l.e || l.dn > this.limite - 0.08) continue;
        const s = Math.hypot(l.x - p.x, l.y - p.y) + this.azar() * 70 - (l.d >= 0 ? 25 : 0);
        if (s < puntaje) { puntaje = s; mejor = l; }
      }
      if (mejor) { p.tx = mejor.x; p.ty = mejor.y; }
    }

    moverPais(p, dt) {
      if (!p.vivo) return;
      if (!p.enSuelo) {
        if (this.t < p.tEntra + 0.62) return;
        p.enSuelo = true;
        this.pintarOla(p, p.x, p.y, 40, 190);
        this.agregarSoldados(p, 10);
        this.avisar('aterriza', { p });
      }
      for (const k of ['escudo', 'gigante', 'mareo', 'fresco', 'lentes', 'dolor', 'alegria']) {
        if (p[k] > 0) {
          p[k] = Math.max(0, p[k] - dt);
          if (p[k] === 0 && (k === 'escudo' || k === 'gigante')) this.avisar(`fin-${k}`, { p });
        }
      }
      const meta = this.fase === 'fin' ? 34 : p.gigante > 0 ? 44 : RADIO + 5 * Math.min(1, this.tropas(p) / 70);
      p.r += (meta - p.r) * Math.min(1, dt * 7);
      if (p.curaLike > 0) {
        const c = Math.min(p.curaLike, dt * 0.16);
        p.curaLike -= c;
        p.vida = Math.min(VIDA, p.vida + c);
      }

      if (this.fase === 'pelea' && this.t - p.golpe.t > 4 && p.vida < VIDA) p.vida = Math.min(VIDA, p.vida + dt * 1.1); // respira lejos de la pelea

      if (this.fase === 'fin') { // el campeón sube a celebrar donde no lo tape el podio
        p.vx += (this.cx - p.x) * dt * 7 - p.vx * dt * 4;
        p.vy += (this.cy - this.b * 0.6 - p.y) * dt * 7 - p.vy * dt * 4;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        return;
      }

      if (this.t >= p.piensaEn) this.pensar(p);
      if (p.modo === 'ataca') {
        if (p.objetivo && p.objetivo.vivo) { p.tx = p.objetivo.x; p.ty = p.objetivo.y; } else p.piensaEn = 0;
      }
      let dx = p.tx - p.x;
      let dy = p.ty - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (p.modo === 'pinta' && d < 14) p.piensaEn = 0;
      dx /= d;
      dy /= d;
      let empuje = p.modo === 'ataca' ? 235 : 185;
      let tope = p.modo === 'ataca' ? 104 : 80;
      if (p.gigante > 0) { empuje = 330; tope = 135; }
      if (p.mareo > 0) {
        const g = Math.sin(this.t * 4.3 + p.i * 2) * 2.4;
        [dx, dy] = [dx * Math.cos(g) - dy * Math.sin(g), dx * Math.sin(g) + dy * Math.cos(g)];
        empuje *= 0.55;
      }
      p.enAgua = !this.hayTierra(p.x, p.y);
      if (p.enAgua) { // nada de regreso a la isla y se lastima
        const c = Math.hypot(this.cx - p.x, this.cy - p.y) || 1;
        dx = (this.cx - p.x) / c;
        dy = (this.cy - p.y) / c;
        empuje = 260;
        this.herir(p, dt * 7, null, 'agua');
        if (!p.vivo) return;
      }
      p.vx += dx * empuje * dt;
      p.vy += dy * empuje * dt;
      const vel = Math.hypot(p.vx, p.vy);
      const freno = vel > tope ? 3.4 : 1.1; // los empujones se pasan del tope y se frenan solos
      p.vx *= Math.exp(-freno * dt);
      p.vy *= Math.exp(-freno * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.giro += dt * 0.55;

      // Pared invisible en el mar
      if (this.lejos(p.x, p.y) > 1.02) {
        const nx = p.x - this.cx;
        const ny = p.y - this.cy;
        const n = Math.hypot(nx, ny) || 1;
        const vn = (p.vx * nx + p.vy * ny) / n;
        if (vn > 0) { p.vx -= (1.7 * vn * nx) / n; p.vy -= (1.7 * vn * ny) / n; }
        p.x -= (nx / n) * 60 * dt;
        p.y -= (ny / n) * 60 * dt;
      }
      p.x = limitar(p.x, 8, ANCHO - 8);
      p.y = limitar(p.y, 8, this.alto - 8);

      this.pintar(p, p.x, p.y, p.r * 0.95);
      // El territorio recluta soldados
      p.fraccion += dt * (0.12 + p.losetas * 0.0062);
      if (p.fraccion >= 1) {
        p.fraccion--;
        const l = this.losetas[Math.floor(this.azar() * this.losetas.length)];
        if (l.d === p.i) this.agregarSoldados(p, 1, l.x, l.y);
        else this.agregarSoldados(p, 1);
      }
    }

    chocar(vivos) {
      const furia = 1 + 1.2 * Math.min(1, this.t / DURACION) + (this.fase === 'final' ? 1.5 : 0);
      for (let i = 0; i < vivos.length; i++) {
        for (let j = i + 1; j < vivos.length; j++) {
          const a = vivos[i];
          const b = vivos[j];
          if (!a.vivo || !b.vivo || !a.enSuelo || !b.enSuelo) continue;
          let nx = b.x - a.x;
          let ny = b.y - a.y;
          const d = Math.hypot(nx, ny) || 0.01;
          const junto = a.r + b.r - d;
          if (junto <= 0) continue;
          nx /= d;
          ny /= d;
          const ma = a.r ** 2;
          const mb = b.r ** 2;
          const pa = mb / (ma + mb);
          const pb = 1 - pa;
          a.x -= nx * junto * pa;
          a.y -= ny * junto * pa;
          b.x += nx * junto * pb;
          b.y += ny * junto * pb;
          const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          const rebote = Math.max(130, vn * 1.9);
          if (vn > -rebote) {
            const imp = vn > 0 ? rebote : rebote * 0.5;
            a.vx -= nx * imp * pa * 1.5;
            a.vy -= ny * imp * pa * 1.5;
            b.vx += nx * imp * pb * 1.5;
            b.vy += ny * imp * pb * 1.5;
          }
          if (this.t - (a.choques[b.i] || -9) < 0.4) continue;
          a.choques[b.i] = this.t;
          // De vez en cuando sale un golpe crítico: así nadie está a salvo
          const critico = this.azar() < 0.1;
          const base = (0.14 + limitar(vn, 0, 240) * 0.0008) * furia * (critico ? 7 : 1);
          if (critico) { a.vx -= nx * 170 * pa; a.vy -= ny * 170 * pa; b.vx += nx * 170 * pb; b.vy += ny * 170 * pb; }
          this.avisar('choque', { a, b, x: a.x + nx * a.r, y: a.y + ny * a.r, nx, ny, fuerza: base, critico });
          // Pega más quien trae más tropa, quien va al ataque y quien es gigante
          const ventaja = limitar((this.tropas(a) - this.tropas(b)) / 160, -0.35, 0.35)
            + (a.modo === 'ataca' && a.objetivo === b ? 0.25 : 0) - (b.modo === 'ataca' && b.objetivo === a ? 0.25 : 0);
          this.herir(b, base * (1 + ventaja) * (a.gigante > 0 ? 8 : 1), a);
          if (a.vivo) this.herir(a, base * (1 - ventaja) * (b.gigante > 0 ? 8 : 1), b);
        }
      }
    }

    moverTropa(p, dt) {
      if (p.reserva > 0 && p.u.length < VISIBLES) {
        p.reserva--;
        p.u.push({ x: p.x, y: p.y, nace: this.t, ataca: -1, fase: this.azar() * DOSPI });
      }
      // Mandar soldados al rival más cercano
      const e = p.cerca;
      if (e && this.fase !== 'fin' && p.hueco < 62 && this.t > p.cadencia && p.u.length > 3 && !p.mareo) {
        p.cadencia = this.t + 0.75 + 28 / this.tropas(p); // con más tropa, más ataque
        let mejor = null;
        let dist = 1e9;
        for (let k = 0; k < 5; k++) {
          const u = p.u[Math.floor(this.azar() * p.u.length)];
          if (u.ataca >= 0 || this.t - u.nace < 0.5) continue;
          const d = Math.hypot(u.x - e.x, u.y - e.y);
          if (d < dist) { dist = d; mejor = u; }
        }
        if (mejor) mejor.ataca = e.i;
      }
      let anillo = 0;
      let lugar = 0;
      let radio = p.r + 10;
      let caben = Math.floor((DOSPI * radio) / 10.5);
      const seguir = Math.min(1, dt * 7);
      for (let k = 0; k < p.u.length; k++) {
        const u = p.u[k];
        if (u.ataca >= 0) {
          const o = this.paises[u.ataca];
          if (!o.vivo) { u.ataca = -1; continue; }
          const dx = o.x - u.x;
          const dy = o.y - u.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < o.r + 5) {
            p.u[k] = p.u[p.u.length - 1];
            p.u.pop();
            k--;
            this.avisar('baja', { p, x: u.x, y: u.y, pega: true });
            if (o.escudo > 0) this.avisar('bloqueo', { p: o, ang: Math.atan2(u.y - o.y, u.x - o.x) });
            else if (o.u.length && this.azar() < 0.62) this.quitarSoldado(o);
            else this.herir(o, 1, p);
            if (!p.vivo) return;
            continue;
          }
          u.x += (dx / d) * 190 * dt;
          u.y += (dy / d) * 190 * dt;
          continue;
        }
        if (lugar >= caben) {
          anillo++;
          lugar = 0;
          radio += 10;
          caben = Math.floor((DOSPI * radio) / 10.5);
        }
        const ang = (anillo % 2 ? -p.giro : p.giro) + (lugar / caben) * DOSPI;
        lugar++;
        u.x += (p.x + Math.cos(ang) * radio - u.x) * seguir;
        u.y += (p.y + Math.sin(ang) * radio * 0.94 - u.y) * seguir;
      }
    }

    moverBalas(dt) {
      const siguen = [];
      for (const b of this.balas) {
        b.t += dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        let fuera = b.t > 1.15;
        for (const o of this.paises) {
          if (fuera || !o.vivo || !o.enSuelo || o === b.p) continue;
          if (Math.hypot(o.x - b.x, o.y - b.y) > o.r + 5) continue;
          fuera = true;
          this.avisar('billetazo', { p: o, x: b.x, y: b.y });
          o.vx += b.vx * 0.05;
          o.vy += b.vy * 0.05;
          if (o.u.length && this.azar() < 0.3) this.quitarSoldado(o);
          this.herir(o, 2.4, b.p);
        }
        if (!fuera) siguen.push(b);
      }
      this.balas = this.fase === 'fin' ? [] : siguen; // un billete pudo decidir la ronda
    }

    rivales(p) { return this.paises.filter((q) => q.vivo && q.enSuelo && q !== p); }
    empujar(o, x, y, fuerza) {
      if (o.gigante > 0) fuerza *= 0.3;
      const d = Math.hypot(o.x - x, o.y - y) || 1;
      o.vx += ((o.x - x) / d) * fuerza;
      o.vy += ((o.y - y) / d) * fuerza;
    }
  }

  /* ---------- Efecto de cada regalo ----------
     dura: segundos de la animación completa   unica: una a la vez por país
     ocupa: segundos que un regalo grande deja en espera a los otros grandes
     suelta: sigue aunque su país caiga */
  const ACCIONES = {
    rosa: {
      dura: 1.7,
      inicia(g, a) {
        const antes = g.acciones.filter((q) => q.id === 'rosa' && q.p === a.p).length;
        a.dx = [0, -24, 24, -46, 46][antes % 5]; // varias seguidas caen una al lado de la otra
        a.petalos = Array.from({ length: 10 }, (_, i) => ({
          ang: (i / 10) * DOSPI + g.entre(-0.2, 0.2), dist: g.entre(34, 58), ts: 0.68 + i * 0.05, listo: false,
        }));
      },
      paso(g, a) {
        for (const q of a.petalos) {
          if (q.listo || a.t < q.ts) continue;
          q.listo = true;
          const x = a.p.x + Math.cos(q.ang) * q.dist;
          const y = a.p.y + Math.sin(q.ang) * q.dist * 0.85;
          if (!g.agregarSoldados(a.p, 1, x, y)) { a.llena = true; a.p.vida = Math.min(VIDA, a.p.vida + 0.6); } // ya no caben: curan
          g.avisar('soldado', { p: a.p, x, y });
        }
      },
    },

    helado: {
      dura: 3.4,
      paso(g, a, dt) {
        if (a.t < 0.42) return;
        if (!a.toco) { a.toco = true; a.p.fresco = 2.6; a.p.alegria = 2.6; g.avisar('helado', { p: a.p }); }
        if (a.t < 2.42) a.p.vida = Math.min(VIDA, a.p.vida + dt * 7.5);
      },
    },

    perfume: {
      dura: 6.2, suelta: true, maximo: 3,
      inicia(g, a) {
        const e = a.p.cerca;
        a.ang = e ? Math.atan2(e.y - a.p.y, e.x - a.p.x) : -Math.PI / 2;
        a.r = 0;
      },
      paso(g, a, dt) {
        if (a.t < 0.5) return;
        if (!a.nube) {
          a.nube = true;
          a.x = limitar(a.p.x + Math.cos(a.ang) * (a.p.r + 58), 60, ANCHO - 60);
          a.y = limitar(a.p.y + Math.sin(a.ang) * (a.p.r + 58), 60, g.alto - 60);
        }
        a.r = 82 * Math.min(1, (a.t - 0.5) / 0.8) * (a.t > 5.6 ? 1 - (a.t - 5.6) / 0.6 : 1);
        for (const o of g.rivales(a.p)) {
          if (Math.hypot(o.x - a.x, o.y - a.y) > a.r + o.r * 0.4 || o.escudo > 0) continue;
          if (!o.mareo) g.avisar('mareado', { p: o });
          o.mareo = Math.max(o.mareo, 1.1);
          g.herir(o, dt * 4, a.p);
          if (g.azar() < dt * 2.4 && o.u.length) { // se enamoran y se cambian de bando
            const u = o.u[o.u.length - 1];
            o.u.pop();
            g.avisar('enamora', { p: o, x: u.x, y: u.y });
            if (a.p.vivo) g.agregarSoldados(a.p, 1, u.x, u.y);
          }
        }
      },
    },

    dona: {
      dura: 5.4, suelta: true, maximo: 4,
      inicia(g, a) {
        const e = a.p.cerca;
        const ang = e ? Math.atan2(e.y - a.p.y, e.x - a.p.x) + g.entre(-0.5, 0.5) : g.azar() * DOSPI;
        Object.assign(a, { x: a.p.x, y: a.p.y, vx: Math.cos(ang) * 205, vy: Math.sin(ang) * 205, r: 18, giro: 0, golpes: {}, bota: 0 });
      },
      paso(g, a, dt) {
        a.bota = Math.max(0, a.bota - dt);
        if (a.t < 0.35) { a.x = a.p.x; a.y = a.p.y - 26 * Math.sin((a.t / 0.35) * Math.PI); return; }
        if (a.t > 4.6) return; // se la comen
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.giro += (a.vx >= 0 ? 1 : -1) * dt * 9;
        if (g.lejos(a.x, a.y) > Math.min(0.95, g.limite - 0.04)) { // rebota en la orilla
          const n = Math.hypot(a.x - g.cx, a.y - g.cy) || 1;
          const nx = (a.x - g.cx) / n;
          const ny = (a.y - g.cy) / n;
          const vn = a.vx * nx + a.vy * ny;
          if (vn > 0) {
            a.vx -= 2 * vn * nx;
            a.vy -= 2 * vn * ny;
            const g2 = g.entre(-0.55, 0.55);
            [a.vx, a.vy] = [a.vx * Math.cos(g2) - a.vy * Math.sin(g2), a.vx * Math.sin(g2) + a.vy * Math.cos(g2)];
            a.bota = 0.25;
            g.avisar('rebote-dona', { x: a.x, y: a.y });
          }
        }
        if (a.p.vivo) g.pintar(a.p, a.x, a.y, 20);
        for (const o of g.rivales(a.p)) {
          if (Math.hypot(o.x - a.x, o.y - a.y) > a.r + o.r || a.t - (a.golpes[o.i] || -9) < 0.6) continue;
          a.golpes[o.i] = a.t;
          a.bota = 0.25;
          g.empujar(o, a.x, a.y, 230);
          g.herir(o, 10, a.p);
          for (let k = 0; k < 3; k++) g.quitarSoldado(o);
          g.avisar('atropella', { p: o, x: a.x, y: a.y });
        }
      },
    },

    gorra: {
      dura: 1.2, unica: true,
      paso(g, a) {
        if (a.t < 0.45 || a.puesta) return;
        a.puesta = true;
        a.p.escudo = Math.min(45, a.p.escudo + 15);
        a.p.alegria = 1;
        g.avisar('escudo', { p: a.p });
      },
    },

    confeti: {
      dura: 2.6, suelta: true,
      inicia(g, a) {
        const libres = g.losetas.filter((l) => l.d !== a.p.i && !l.e && l.dn < g.limite - 0.08);
        a.papeles = [];
        for (let k = 0; k < 90 && a.papeles.length < 13 && libres.length; k++) {
          const l = libres[Math.floor(g.azar() * libres.length)];
          if (a.papeles.some((q) => Math.hypot(q.x - l.x, q.y - l.y) < 44)) continue;
          a.papeles.push({ x: l.x, y: l.y, sale: 0.4 + a.papeles.length * 0.03, ts: 0.95 + Math.hypot(l.x - a.p.x, l.y - a.p.y) / 520 + g.azar() * 0.35, listo: false });
        }
      },
      paso(g, a) {
        for (const q of a.papeles) {
          if (q.listo || a.t < q.ts) continue;
          q.listo = true;
          if (!a.p.vivo) continue;
          g.pintarOla(a.p, q.x, q.y, 28, 160);
          g.avisar('mancha', { p: a.p, x: q.x, y: q.y });
          for (const o of g.rivales(a.p)) {
            if (Math.hypot(o.x - q.x, o.y - q.y) < 32) { g.empujar(o, q.x, q.y, 120); g.herir(o, 4, a.p); }
          }
        }
      },
    },

    dinero: {
      dura: 3.9, unica: true,
      inicia(g, a) {
        const e = a.p.cerca;
        a.ang = e ? Math.atan2(e.y - a.p.y, e.x - a.p.x) : 0;
        a.sig = 0.45;
        a.p.lentes = 3.9;
      },
      paso(g, a, dt) {
        const e = a.p.cerca;
        if (e) {
          const meta = Math.atan2(e.y - a.p.y, e.x - a.p.x);
          a.ang += Math.atan2(Math.sin(meta - a.ang), Math.cos(meta - a.ang)) * Math.min(1, dt * 7);
        }
        while (a.t >= a.sig && a.sig < 3.45) {
          a.sig += 0.075;
          const ang = a.ang + g.entre(-0.2, 0.2);
          const v = g.entre(300, 380);
          g.balas.push({ p: a.p, x: a.p.x + Math.cos(a.ang) * (a.p.r + 24), y: a.p.y + Math.sin(a.ang) * (a.p.r + 24), vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, t: 0, fase: g.azar() * DOSPI });
          g.avisar('dispara', { p: a.p, ang: a.ang });
        }
      },
    },

    galaxia: {
      dura: 5.8, ocupa: 5.6, suelta: true,
      inicia(g, a) { // se abre donde hay más rivales
        const rivales = g.rivales(a.p);
        let mejor = -1;
        for (let k = 0; k < 40; k++) {
          const l = g.losetas[Math.floor(g.azar() * g.losetas.length)];
          if (l.e || l.dn > Math.min(0.6, g.limite - 0.1)) continue;
          const s = rivales.reduce((q, o) => q + Math.max(0, 200 - Math.hypot(o.x - l.x, o.y - l.y)), 0);
          if (s > mejor) { mejor = s; a.x = l.x; a.y = l.y; }
        }
        if (a.x === undefined) { a.x = g.cx; a.y = g.cy; }
        a.traga = 0;
      },
      paso(g, a, dt) {
        if (a.t < 0.8) return;
        const rivales = g.rivales(a.p);
        if (a.t < 4.7) {
          for (const o of rivales) {
            const dx = a.x - o.x;
            const dy = a.y - o.y;
            const d = Math.hypot(dx, dy) || 1;
            if (d > 215 || o.escudo > 0) continue;
            const f = (1 - d / 240) * (o.gigante > 0 ? 0.3 : 1);
            o.vx += ((dx / d) * 560 * f - (dy / d) * 250 * f) * dt;
            o.vy += ((dy / d) * 560 * f + (dx / d) * 250 * f) * dt;
            g.herir(o, dt * 6.5 * f, a.p);
          }
          a.traga -= dt;
          if (a.traga <= 0) {
            a.traga = 0.07;
            const o = rivales[Math.floor(g.azar() * rivales.length)];
            if (o && !o.escudo && Math.hypot(o.x - a.x, o.y - a.y) < 190) a.comidos = (a.comidos || 0) + g.quitarSoldado(o, 'tragado');
          }
        } else if (!a.revento) {
          a.revento = true;
          for (const o of rivales) {
            const d = Math.hypot(o.x - a.x, o.y - a.y);
            if (d > 200) continue;
            g.empujar(o, a.x, a.y, 330 * (1 - d / 260));
            g.herir(o, 9, a.p);
          }
          let ganados = 0;
          if (a.p.vivo) { // la mitad de lo que se tragó sale peleando para quien mandó el regalo
            g.pintarOla(a.p, a.x, a.y, 62, 170);
            ganados = g.agregarSoldados(a.p, Math.ceil((a.comidos || 0) / 2), a.x, a.y);
          }
          g.avisar('revienta-galaxia', { x: a.x, y: a.y, ganados });
        }
      },
    },

    cohete: {
      dura: 4.6, ocupa: 3.4, suelta: true,
      paso(g, a) {
        if (a.t < 1.95) { // sigue al rival más fuerte hasta fijar el blanco
          if (!a.o || !a.o.vivo) a.o = g.rivales(a.p).sort((x, y) => g.poder(y) - g.poder(x))[0];
          if (a.o) { a.x = a.o.x; a.y = a.o.y; }
          return;
        }
        if (a.exploto || a.t < 2.3) return;
        a.exploto = true;
        if (a.x === undefined) { a.x = g.cx; a.y = g.cy; }
        for (const o of g.rivales(a.p)) {
          const d = Math.hypot(o.x - a.x, o.y - a.y);
          if (d > 135) continue;
          g.empujar(o, a.x + 0.1, a.y + 0.1, 420 * (1 - d / 170));
          const n = Math.ceil(o.u.length * (1 - d / 150));
          if (!o.escudo) for (let k = 0; k < n; k++) g.quitarSoldado(o);
          g.herir(o, 92 * (1 - d / 170), a.p);
        }
        let ganados = 0;
        if (a.p.vivo) { // sobre el cráter aterriza tropa de quien mandó el cohete
          g.pintarOla(a.p, a.x, a.y, 96, 210);
          ganados = g.agregarSoldados(a.p, 30, a.x, a.y);
        }
        g.avisar('explota', { p: a.p, x: a.x, y: a.y, ganados });
      },
    },

    leon: {
      dura: 2.1, ocupa: 3, unica: true,
      paso(g, a) {
        if (a.t >= 0.8 && !a.rugio) {
          a.rugio = true;
          for (const o of g.rivales(a.p)) {
            g.empujar(o, a.p.x, a.p.y, 250);
            if (o.escudo > 0) continue;
            o.mareo = Math.max(o.mareo, 0.9);
            const n = Math.ceil(o.u.length * 0.5);
            for (let k = 0; k < n; k++) g.quitarSoldado(o, 'vuela');
          }
          g.avisar('ruge', { p: a.p });
        }
        if (a.t >= 1.6 && !a.crecio) {
          a.crecio = true;
          a.p.gigante = Math.min(36, a.p.gigante + 18);
          a.p.vida = Math.min(VIDA, a.p.vida + 50);
          g.avisar('gigante', { p: a.p });
        }
      },
    },
  };

  GP.REGLAS = REGLAS;
  GP.Partida = Partida;
  GP.azarCon = azarCon;
})(globalThis.GP = globalThis.GP || {});
