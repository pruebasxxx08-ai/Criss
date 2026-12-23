/* La animación propia de cada regalo y la reacción visual a cada suceso.
   suelo(): debajo de las bolas · aire(): encima · encima(): sobre todo lo demás */
(function (GP) {
  'use strict';

  const { lim, mezcla, tramo, suave, PI2 } = GP.util;
  const T = GP.TINTA;
  const FIESTA = ['#ff4f6d', '#ffd23f', '#43c6e8', '#8be04e', '#7c4dff', '#ff9a2e'];
  const azar = (a, b) => a + Math.random() * (b - a);
  const cual = (l) => l[Math.floor(Math.random() * l.length)];
  const S = (nombre, ...x) => GP.sonido?.tocar(nombre, ...x);

  /** true una sola vez, cuando la animación llega a ese momento. */
  function una(a, clave, momento) {
    a.hechas = a.hechas || {};
    if (a.t < momento || a.hechas[clave]) return false;
    a.hechas[clave] = true;
    return true;
  }
  /** true cada `paso` segundos entre desde y hasta. */
  function cada(a, clave, paso, desde, hasta) {
    a.relojes = a.relojes || {};
    if (a.t < desde || a.t > hasta || a.t < (a.relojes[clave] || 0)) return false;
    a.relojes[clave] = a.t + paso;
    return true;
  }
  const cima = (p) => (p.v?.y ?? p.y) - p.r;

  const efectos = {
    // 🌹 Cae la rosa, florece y cada pétalo se vuelve soldado
    rosa: {
      cabeza: 1.3, // segundos en que tapa la cabeza de la bola
      aire(v, a) {
        const { p, t } = a;
        const y0 = cima(p);
        const x0 = p.x + a.dx;
        if (una(a, 'son', 0)) S('rosa');
        const adios = tramo(t, 1.05, 1.4);
        if (adios < 1) {
          const cae = tramo(t, 0, 0.34);
          const flor = tramo(t, 0.34, 0.66);
          const z = (0.7 + 0.3 * cae + 0.42 * Math.sin(flor * Math.PI)) * (1 - suave.entra(adios));
          v.poner(v.arte('rosa', 46), x0, mezcla(y0 - 210, y0 - 22, suave.entra(cae)), mezcla(-1.1, 0.1, cae) + Math.sin(t * 10) * 0.06, z);
        }
        if (una(a, 'florece', 0.36)) {
          v.particula({ forma: 'anillo', x: x0, y: y0 - 30, r: 6, r2: 46, grosor: 7, color: '#ff8fa3', vida: 0.45 });
          v.lluvia(12, () => ({ forma: 'sprite', s: v.arte('petalo', 7), x: x0, y: y0 - 32, vx: azar(-90, 90), vy: azar(-110, 0), g: 120, roce: 1.6, vang: azar(-8, 8), ang: azar(0, 6), r: azar(0.6, 1), vida: 0.9 }));
        }
        a.petalos.forEach((q, i) => {
          const k = tramo(t, 0.38 + i * 0.02, q.ts);
          if (k <= 0 || q.listo) return;
          const e = suave.ida(k);
          const x = mezcla(x0, p.x + Math.cos(q.ang) * q.dist, e) + Math.sin(k * 7 + i) * 16 * (1 - k);
          const y = mezcla(y0 - 34, p.y + Math.sin(q.ang) * q.dist * 0.85, e) - Math.sin(k * Math.PI) * 40;
          v.poner(v.arte('petalo', 14), x, y, k * 8 + i, 0.45 + 0.55 * Math.abs(Math.cos(k * 9 + i)), 1);
        });
        if (una(a, 'texto', 0.95)) v.texto(a.llena ? 'Tropa llena: +vida' : '+10 soldados', x0, y0 - 34, '#ffb3c0', 15);
      },
    },

    // 🍦 El cono cae de cabeza, queda de gorrito y se derrite curando
    helado: {
      cabeza: 3.1,
      aire(v, a) {
        const { p, t } = a;
        const y0 = cima(p);
        if (t < 0.42) {
          const k = tramo(t, 0, 0.42);
          v.poner(v.arte('helado', 44), p.x, mezcla(y0 - 230, y0 - 8, suave.entra(k)), Math.PI * (1 + 2 * (1 - k)), 1);
          return;
        }
        if (una(a, 'plaf', 0.42)) {
          S('helado');
          v.aplastar(p, 8);
          v.lluvia(20, () => ({ x: p.x + azar(-10, 10), y: y0, vx: azar(-130, 130), vy: azar(-170, -30), g: 420, r: azar(1.6, 4), vida: 0.65, color: cual(['#ff9cc2', '#ffd1e3', '#fff3df']) }));
          v.texto('+15 de vida', p.x, y0 - 40, '#8dffb0', 15);
        }
        if (cada(a, 'frio', 0.08, 0.5, 2.7)) {
          const ang = azar(0, PI2);
          v.particula({ forma: 'sprite', s: copo(v), x: p.x + Math.cos(ang) * p.r * 1.3, y: p.y + Math.sin(ang) * p.r, vx: azar(-8, 8), vy: azar(-34, -14), vang: azar(-3, 3), r: azar(0.6, 1.2), vida: 0.9 });
        }
        if (cada(a, 'cruz', 0.26, 0.6, 2.6)) v.texto('+', p.x + azar(-p.r, p.r), p.y - azar(0, p.r), '#5cf08c', 15, { vida: 0.8 });
      },
      /** Se dibuja pegado a la bola (gira y se aplasta con ella). */
      derretido(v, p, r) {
        const a = v.g.acciones.find((q) => q.id === 'helado' && q.p === p && q.t >= 0.42);
        if (!a) return;
        const c = v.ctx;
        const R = r * 1.07;
        const baja = suave.sale(tramo(a.t, 0.42, 1.9));
        const fuera = tramo(a.t, 2.75, 3.3);
        const y = -r * 0.44;
        c.save();
        c.globalAlpha = 1 - fuera;
        v.poner(v.arte('cono', 40), 0, -r * 1.5 + fuera * 6, Math.sin(a.t * 5) * 0.06 + fuera * 0.7, (r / 20) * 0.98);
        c.beginPath();
        c.arc(0, 0, R, Math.PI + 0.43, -0.43);
        const largos = [1.05, 0.1, 0.32, 0.08, 0.72];
        const ancho = (2 * R * Math.cos(0.43)) / largos.length;
        let x = R * Math.cos(0.43);
        for (const l of largos) {
          const fondo = y + r * (0.1 + l * baja);
          c.bezierCurveTo(x, fondo + r * 0.12, x - ancho, fondo + r * 0.12, x - ancho, y);
          x -= ancho;
        }
        c.closePath();
        c.fillStyle = '#ff9cc2';
        c.fill();
        c.strokeStyle = T;
        c.lineWidth = r * 0.085;
        c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.8)';
        c.lineWidth = r * 0.1;
        c.beginPath();
        c.arc(0, 0, R * 0.8, Math.PI * 1.14, Math.PI * 1.34);
        c.stroke();
        for (const [qx, qy, ang, col] of [[0.1, -0.82, 0.5, '#7c4dff'], [0.46, -0.62, -0.7, '#fff'], [-0.14, -0.6, -0.4, '#43c6e8'], [0.3, -0.9, 1.4, '#ffd23f']]) {
          c.strokeStyle = col;
          c.lineWidth = r * 0.08;
          c.beginPath();
          c.moveTo(qx * r, qy * r);
          c.lineTo(qx * r + Math.cos(ang) * r * 0.14, qy * r + Math.sin(ang) * r * 0.14);
          c.stroke();
        }
        c.restore();
      },
    },

    // 🌸 El frasco rocía dos veces y deja una nube que marea
    perfume: {
      suelo(v, a) { if (a.nube) nube(v, a, 0); },
      aire(v, a) {
        const { p, t } = a;
        if (a.nube) nube(v, a, 1);
        if (t < 1.35) {
          const lado = Math.cos(a.ang) < 0 ? -1 : 1;
          const x = p.x + lado * (p.r + 17);
          const y = (p.v?.y ?? p.y) - 8;
          const bombeo = Math.max(Math.sin(tramo(t, 0.38, 0.56) * Math.PI), Math.sin(tramo(t, 0.76, 0.94) * Math.PI));
          const z = suave.rebasa(tramo(t, 0, 0.26)) * (1 - suave.entra(tramo(t, 1.12, 1.35)));
          v.poner(v.arte('perfume', 42), x, y + bombeo * 3, lado * (-0.1 - bombeo * 0.12), lado * z * (1 + bombeo * 0.1), z * (1 - bombeo * 0.14));
          for (const [clave, cuando] of [['psst', 0.45], ['psst2', 0.83]]) {
            if (!una(a, clave, cuando)) continue;
            S('spray');
            const nx = x + lado * 11;
            const ny = y - 15;
            v.lluvia(16, () => {
              const ang = Math.atan2(p.y + Math.sin(a.ang) * 60 - ny, p.x + Math.cos(a.ang) * (p.r + 58) - nx) + azar(-0.5, 0.5);
              const q = azar(60, 210);
              return { x: nx, y: ny, vx: Math.cos(ang) * q, vy: Math.sin(ang) * q, roce: 2.6, r: azar(2, 5), crece: 13, vida: azar(0.5, 0.9), color: cual(['#f5c6ff', '#ffd3ec', '#e2b3ff']), alfa: 0.6 };
            });
          }
        }
        if (una(a, 'texto', 1.05)) v.texto('¡Mareados!', a.x, a.y - 30, '#f3c6ff', 17);
        if (a.nube && cada(a, 'flor', 0.13, 0.9, 5.4)) {
          const ang = azar(0, PI2);
          const q = Math.sqrt(Math.random()) * a.r * 0.85;
          v.particula({ forma: 'sprite', s: Math.random() < 0.5 ? v.arte('corazon', 8) : v.estrella('#ffc4f2'), x: a.x + Math.cos(ang) * q, y: a.y + Math.sin(ang) * q, vx: azar(-10, 10), vy: azar(-38, -16), vang: azar(-2, 2), r: azar(0.5, 0.95), vida: 1.1 });
        }
      },
    },

    // 🍩 Rueda por toda la isla dejando chispas y al final se la comen
    dona: {
      cabeza: 0.4,
      aire(v, a) {
        const { t, x, y } = a;
        if (una(a, 'sale', 0)) S('dona');
        const mordidas = t < 4.6 ? 0 : 1 + Math.floor((t - 4.6) / 0.2);
        if (mordidas > 3) return;
        for (let n = 1; n <= 3; n++) {
          if (!una(a, `ñam${n}`, 4.6 + (n - 1) * 0.2)) continue;
          S('mordida');
          if (n !== 2) v.texto('ñam', x + (n - 2) * 20, y - 18, '#ffd1e3', 14, { vida: 0.7 });
          v.lluvia(7, () => ({ x: x + azar(-9, 9), y: y + azar(-9, 9), vx: azar(-90, 90), vy: azar(-110, -10), g: 320, r: azar(1.2, 3), vida: 0.55, color: cual(['#d98f45', '#ff6fae', '#f0b878']) }));
        }
        const sombra = v.sprite('sombra-chica', 50, 22, (c) => { c.fillStyle = 'rgba(8,32,50,.35)'; c.beginPath(); c.ellipse(0, 0, 21, 8, 0, 0, PI2); c.fill(); });
        const z = suave.rebasa(tramo(t, 0, 0.32));
        v.poner(sombra, x + 2, y + 18, 0, z);
        if (t > 0.35 && t < 4.6) {
          const vel = Math.hypot(a.vx, a.vy) || 1;
          const c = v.ctx;
          c.strokeStyle = 'rgba(255,255,255,.65)';
          c.lineWidth = 2.4;
          c.beginPath();
          for (const d of [-10, 0, 10]) { // rayas de velocidad
            const ox = x - (a.vx / vel) * 24 - (a.vy / vel) * d;
            const oy = y - (a.vy / vel) * 24 + (a.vx / vel) * d;
            c.moveTo(ox, oy);
            c.lineTo(ox - (a.vx / vel) * (12 + Math.abs(Math.sin(t * 20 + d)) * 10), oy - (a.vy / vel) * (12 + Math.abs(Math.sin(t * 20 + d)) * 10));
          }
          c.stroke();
          if (cada(a, 'chispa', 0.045, 0, 9)) {
            v.particula({ forma: 'papel', x: x + azar(-10, 10), y: y + azar(-4, 14), vx: azar(-20, 20), vy: azar(-20, 20), roce: 5, r: 3, ang: azar(0, 6), color: cual(FIESTA), vida: 1.5, capa: 0 });
          }
        }
        const s = mordidas
          ? v.sprite(`dona-${mordidas}`, 40, 40, (c) => {
            c.drawImage(v.img.dona, -20, -20, 40, 40);
            c.globalCompositeOperation = 'destination-out';
            for (const [mx, my] of [[17, -9], [-12, -14], [4, 17]].slice(0, mordidas)) {
              for (const [ox, oy, r] of [[0, 0, 9], [-6, 6, 6], [6, 5, 6]]) { c.beginPath(); c.arc(mx + ox, my + oy, r, 0, PI2); c.fill(); }
            }
          })
          : v.arte('dona', 40);
        const b = a.bota > 0 ? Math.sin((a.bota / 0.25) * Math.PI) * 0.28 : 0;
        v.poner(s, x, y, a.giro, z * (1 + b), z * (1 - b));
      },
    },

    // 🧢 La gorra cae en su cabeza y arma un domo de hexágonos
    gorra: {
      cabeza: 0.5,
      aire(v, a) {
        const { p, t } = a;
        if (una(a, 'son', 0)) S('gorra');
        if (t < 0.45) {
          const k = tramo(t, 0, 0.45);
          const w = p.r * 2.3;
          v.poner(v.arte('gorra', 46), p.x, mezcla(cima(p) - 220, (p.v?.y ?? p.y) - p.r, suave.entra(k)), (1 - k) * 9, w / 46);
        }
      },
      puesta(v, p, r) { v.poner(v.arte('gorra', 46), 0, -r * 1.0, -0.06, (r * 2.3) / 46); },
      domo(v, p, y) {
        const c = v.ctx;
        const a = v.g.acciones.find((q) => q.id === 'gorra' && q.p === p);
        const arma = a ? tramo(a.t, 0.45, 1.05) : 1;
        const R = p.r + 13;
        const parpadea = p.escudo < 2.5 ? 0.45 + 0.55 * Math.abs(Math.sin(v.g.t * 11)) : 1;
        const s = v.sprite('domo', 120, 120, (q) => {
          q.beginPath();
          q.arc(0, 0, 57, 0, PI2);
          q.clip();
          const g = q.createRadialGradient(-16, -20, 8, 0, 0, 57);
          g.addColorStop(0, 'rgba(255,255,255,.5)');
          g.addColorStop(0.5, 'rgba(120,220,255,.16)');
          g.addColorStop(1, 'rgba(60,170,255,.55)');
          q.fillStyle = g;
          q.fillRect(-60, -60, 120, 120);
          q.strokeStyle = 'rgba(255,255,255,.75)';
          q.lineWidth = 1.7;
          q.beginPath();
          const h = 13;
          for (let f = -4; f <= 4; f++) {
            for (let col = -4; col <= 4; col++) {
              const x = col * h * 1.732 + (f & 1 ? h * 0.866 : 0);
              const yy = f * h * 1.5;
              for (let i = 0; i <= 6; i++) { const q2 = (Math.PI / 3) * i - Math.PI / 2; q[i ? 'lineTo' : 'moveTo'](x + Math.cos(q2) * h, yy + Math.sin(q2) * h); }
            }
          }
          q.stroke();
          q.lineWidth = 5;
          q.strokeStyle = '#d8f6ff';
          q.beginPath();
          q.arc(0, 0, 55, 0, PI2);
          q.stroke();
        });
        c.save();
        if (arma < 1) { // se arma de arriba hacia abajo
          c.beginPath();
          c.rect(p.x - R - 4, y - R - 4, R * 2 + 8, (R * 2 + 8) * arma);
          c.clip();
        }
        v.poner(s, p.x, y, Math.sin(v.g.t * 0.8) * 0.12, R / 57, R / 57, 0.86 * parpadea);
        c.restore();
        if (arma < 1) {
          const yy = y - R + 2 * R * arma;
          const media = Math.sqrt(Math.max(0, R * R - (yy - y) ** 2));
          c.strokeStyle = '#fff';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(p.x - media, yy);
          c.lineTo(p.x + media, yy);
          c.stroke();
        }
        c.strokeStyle = '#ffd23f'; // lo que le queda
        c.lineWidth = 3;
        c.globalAlpha = parpadea;
        c.beginPath();
        c.arc(p.x, y, R + 3.5, -Math.PI / 2, -Math.PI / 2 + PI2 * lim(p.escudo / 15));
        c.stroke();
        c.globalAlpha = 1;
        const golpes = v.ver(p).bloqueos || [];
        for (const g of golpes) {
          g.t += v.dt;
          c.strokeStyle = `rgba(255,255,255,${1 - g.t / 0.3})`;
          c.lineWidth = 5;
          c.beginPath();
          c.arc(p.x, y, R + g.t * 30, g.ang - 0.5, g.ang + 0.5);
          c.stroke();
        }
        v.ver(p).bloqueos = golpes.filter((g) => g.t < 0.3);
      },
    },

    // 🎉 Truena el cañón, salen serpentinas y cada papel mancha territorio
    confeti: {
      cabeza: 1.3,
      suelo(v, a) { // marca dónde va a caer cada papel
        const c = v.ctx;
        c.strokeStyle = a.p.color;
        c.lineWidth = 2.6;
        for (const q of a.papeles) {
          if (q.listo || a.t < q.sale) continue;
          const k = tramo(a.t, q.sale, q.ts);
          c.globalAlpha = 0.9 * k;
          c.beginPath();
          c.ellipse(q.x, q.y, mezcla(22, 7, k), mezcla(15, 5, k), 0, 0, PI2);
          c.stroke();
        }
        c.globalAlpha = 1;
      },
      aire(v, a) {
        const { p, t } = a;
        const c = v.ctx;
        const x0 = p.x - p.r * 0.2;
        const y0 = cima(p) - 14;
        if (una(a, 'bang', 0.38)) {
          S('confeti');
          v.agitar(5);
          v.aplastar(p, 6);
          v.lluvia(46, () => {
            const ang = azar(-2.4, -0.4);
            const q = azar(90, 330);
            return { forma: 'papel', x: x0 + 12, y: y0 - 12, vx: Math.cos(ang) * q, vy: Math.sin(ang) * q, g: 210, roce: 1.7, ang: azar(0, 6), vang: azar(-9, 9), r: azar(2.4, 4.4), vida: azar(1, 1.7), color: cual(FIESTA) };
          });
          v.particula({ forma: 'anillo', x: x0 + 12, y: y0 - 12, r: 5, r2: 60, grosor: 9, color: '#fff', vida: 0.35 });
        }
        for (let i = 0; i < 6; i++) { // serpentinas
          const k = tramo(t, 0.38, 1.05);
          const fin = tramo(t, 1.2, 1.9);
          if (k <= 0 || fin >= 1) break;
          const ang = -Math.PI / 2 + (i - 2.5) * 0.38;
          const largo = 118 * suave.sale(k);
          c.strokeStyle = FIESTA[i];
          c.lineWidth = 3.4;
          c.globalAlpha = 1 - fin;
          c.beginPath();
          for (let d = fin * 0.7; d <= 1; d += 0.06) {
            const o = Math.sin(d * 13 - t * 9 + i) * 8 * d;
            const px = x0 + 12 + Math.cos(ang) * largo * d - Math.sin(ang) * o;
            const py = y0 - 12 + Math.sin(ang) * largo * d + Math.cos(ang) * o + 60 * d * d * (k * k + fin);
            c[d === fin * 0.7 ? 'moveTo' : 'lineTo'](px, py);
          }
          c.stroke();
          c.globalAlpha = 1;
        }
        a.papeles.forEach((q, i) => {
          const k = tramo(t, q.sale, q.ts);
          if (k <= 0 || q.listo) return;
          const x = mezcla(x0 + 12, q.x, k) + Math.sin(k * 11 + i) * 9 * (1 - k);
          const y = mezcla(y0 - 12, q.y, k) - Math.sin(k * Math.PI) * 130;
          c.save();
          c.translate(x, y);
          c.rotate(k * 9 + i);
          c.scale(1, Math.cos(k * 17 + i));
          c.fillStyle = FIESTA[i % FIESTA.length];
          c.strokeStyle = T;
          c.lineWidth = 1.6;
          c.beginPath();
          c.roundRect(-8, -5.5, 16, 11, 2);
          c.fill();
          c.stroke();
          c.restore();
        });
        const adios = tramo(t, 1.1, 1.35);
        if (adios < 1) {
          const jala = Math.sin(tramo(t, 0.18, 0.38) * Math.PI * 0.5) * (t < 0.38 ? 1 : 0);
          const truena = Math.sin(tramo(t, 0.38, 0.6) * Math.PI);
          v.poner(v.arte('confeti', 44), x0 - truena * 7, y0 + truena * 6 + jala * 3, -0.25 + jala * 0.35 - truena * 0.3, suave.rebasa(tramo(t, 0, 0.2)) * (1 + truena * 0.3) * (1 - adios));
        }
      },
    },

    // 💸 Lentes oscuros puestos y a disparar billetes
    dinero: {
      cabeza: 3.7,
      aire(v, a) {
        const { p, t } = a;
        if (una(a, 'son', 0)) S('gorra');
        const z = suave.rebasa(tramo(t, 0.05, 0.35)) * (1 - suave.entra(tramo(t, 3.5, 3.85)));
        if (z <= 0) return;
        const tira = t > 0.45 && t < 3.5;
        const patada = tira ? Math.abs(Math.sin(t * 42)) * 4 : 0;
        const d = p.r + 13 - patada;
        const y = p.v?.y ?? p.y;
        const izq = Math.abs(a.ang) > Math.PI / 2;
        const giro = tramo(t, 3.5, 3.85) * 9;
        const x1 = p.x + Math.cos(a.ang) * d;
        const y1 = y + Math.sin(a.ang) * d;
        v.poner(v.arte('dinero', 44), x1, y1, a.ang + giro, z, izq ? -z : z);
        if (tira && Math.sin(t * 42) > 0.2) {
          v.poner(v.sprite('fogonazo', 30, 30, (c) => {
            c.beginPath();
            for (let i = 0; i < 16; i++) { const q = (i * PI2) / 16; const r = i % 2 ? 5.5 : 13; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
            c.closePath();
            c.fillStyle = '#fff6c4';
            c.fill();
            c.strokeStyle = '#ffb700';
            c.lineWidth = 2.4;
            c.stroke();
          }), x1 + Math.cos(a.ang) * 26, y1 + Math.sin(a.ang) * 26, t * 30, 0.9);
        }
      },
      lentes(v, p, r) { // caen sobre los ojos, con brillo
        const t = 3.9 - p.lentes;
        const k = suave.bota(tramo(t, 0, 0.4));
        const y = mezcla(-r * 3.4, -r * 0.08, k);
        v.poner(v.arte('lentes', 40), 0, y, tramo(t, 3.6, 3.9) * 0.6, (r * 1.62) / 40, (r * 1.62) / 40, 1 - tramo(t, 3.7, 3.9));
        const b = (t * 0.9) % 1.4;
        if (k >= 1 && b < 0.3) v.poner(v.estrella('#ffffff'), -r * 0.52 + b * r * 3.4, y - r * 0.12, b * 12, 0.5 + Math.sin((b / 0.3) * Math.PI) * 0.5);
      },
    },

    // 🌌 Se hace de noche, el piso se dobla y el agujero se traga todo
    galaxia: {
      zoom: (a) => (a.t > 0.9 && a.t < 4.6 ? 0.1 : 0),
      sombra: (a) => 0.62 * tramo(a.t, 0, 0.6) * (1 - tramo(a.t, 4.9, 5.6)),
      fuerza: (a) => suave.ida(tramo(a.t, 0.4, 1.5)) * (1 - suave.entra(tramo(a.t, 4.5, 4.75))) * (1 + Math.sin(a.t * 7) * 0.05),
      suelo(v, a) {
        const { t } = a;
        const c = v.ctx;
        if (una(a, 'son', 0)) S('galaxia');
        const noche = this.sombra(a) / 0.62;
        c.fillStyle = '#fff'; // estrellas en el cielo
        for (let i = 0; i < 46; i++) {
          const b = Math.abs(Math.sin(t * 2.2 + i * 1.7));
          c.globalAlpha = noche * (0.2 + 0.8 * b);
          const x = (i * 61.7) % v.g.ancho;
          const y = (i * 137.9) % v.g.alto;
          c.beginPath();
          c.arc(x, y, 0.6 + (i % 3) * 0.5, 0, PI2);
          c.fill();
        }
        c.globalAlpha = 1;
        const z = suave.rebasa(tramo(t, 0.25, 1.1)) * (1 - suave.entra(tramo(t, 4.45, 4.72)));
        if (z <= 0) return;
        v.poner(espiral(v), a.x, a.y, -t * 2.3, z * 1.02, z * 0.98);
        v.poner(espiral(v), a.x, a.y, -t * 3.9 + 1, z * 0.55, z * 0.55, 0.9);
        // Polvo que cae en espiral
        c.lineWidth = 2;
        for (let i = 0; i < 34; i++) {
          const f = (t * 0.62 + i / 34) % 1;
          const q = (r) => [a.x + Math.cos(i * 2.4 - r * 5.4) * 175 * (1 - r) ** 1.3 * z, a.y + Math.sin(i * 2.4 - r * 5.4) * 175 * (1 - r) ** 1.3 * z];
          const [x1, y1] = q(f);
          const [x2, y2] = q(Math.max(0, f - 0.035));
          c.globalAlpha = Math.sin(f * Math.PI);
          c.strokeStyle = ['#ff8ad8', '#7fe3ff', '#fff6c9', '#b78bff'][i % 4];
          c.beginPath();
          c.moveTo(x1, y1);
          c.lineTo(x2, y2);
          c.stroke();
        }
        c.globalAlpha = 1;
        const late = 1 + Math.sin(t * 13) * 0.05;
        c.fillStyle = '#07031c'; // horizonte
        c.strokeStyle = '#fff3bd';
        c.lineWidth = 4.5 * z;
        c.beginPath();
        c.arc(a.x, a.y, 15 * z * late, 0, PI2);
        c.fill();
        c.stroke();
        c.strokeStyle = 'rgba(255,160,230,.75)';
        c.lineWidth = 3 * z;
        c.beginPath();
        c.ellipse(a.x, a.y, 31 * z * late, 8 * z, -0.35, 0, PI2);
        c.stroke();
      },
      aire(v, a) { if (una(a, 'texto', 1)) v.texto('¡Se los traga!', a.x, a.y - 52, '#d9c8ff', 18, { vida: 1.7 }); },
    },

    // 🚀 Despega, la mira busca al líder y cae la bomba
    cohete: {
      cabeza: 0.8,
      zoom: (a) => (a.t > 1.5 && a.t < 2.9 ? 0.16 : 0),
      suelo(v, a) {
        const { t } = a;
        if (t < 1.75 || t > 2.3 || a.x === undefined) return;
        const k = tramo(t, 1.75, 2.3);
        const c = v.ctx;
        c.fillStyle = `rgba(8,20,34,${0.5 * k})`;
        c.beginPath();
        c.ellipse(a.x, a.y + 6, 34 * k, 15 * k, 0, 0, PI2);
        c.fill();
      },
      aire(v, a) {
        const { p, t } = a;
        const c = v.ctx;
        if (una(a, 'son', 0)) S('cohete');
        if (t < 1.25 && p.vivo) { // despegue
          const sube = Math.max(0, t - 0.5);
          const x = p.x + (t < 0.5 ? Math.sin(t * 90) * 1.6 : 0);
          const y = cima(p) - 26 - sube * sube * 1500;
          llama(v, x, y + 25, 0, tramo(t, 0.15, 0.5) * 1.15);
          v.poner(v.arte('nave', 50), x, y, 0, suave.rebasa(tramo(t, 0, 0.24)));
          if (cada(a, 'humo', 0.025, 0.15, 0.95)) {
            v.lluvia(2, () => ({ x: x + azar(-7, 7), y: Math.min(y + 32, cima(p) + 6), vx: azar(-75, 75), vy: azar(-8, 26), roce: 2.4, r: azar(4, 8), crece: 15, vida: azar(0.5, 0.95), color: cual(['#fff', '#e6edf2', '#d3dde4']), alfa: 0.8 }));
          }
          if (una(a, 'sale', 0.5)) { v.agitar(6); v.aplastar(p, 9); }
        }
        if (t > 0.85 && t < 2.32 && a.x !== undefined) { // mira
          const k = suave.sale(tramo(t, 0.85, 1.35));
          const R = mezcla(120, 34, k);
          const fijo = t > 1.95;
          const giro = fijo ? 0.785 : t * 2.6;
          c.globalAlpha = tramo(t, 0.85, 1) * (fijo && Math.sin(t * 60) < -0.2 ? 0.35 : 1);
          for (const [color, grosor] of [[T, 6.5], [fijo ? '#ff2742' : '#ff6a3d', 3.6]]) {
            c.strokeStyle = color;
            c.lineWidth = grosor;
            c.beginPath();
            c.arc(a.x, a.y, R, 0, PI2);
            c.moveTo(a.x + R * 0.3, a.y);
            c.arc(a.x, a.y, R * 0.3, 0, PI2);
            for (let i = 0; i < 4; i++) {
              const q = giro + (i * Math.PI) / 2;
              c.moveTo(a.x + Math.cos(q) * R * 0.72, a.y + Math.sin(q) * R * 0.72);
              c.lineTo(a.x + Math.cos(q) * R * 1.32, a.y + Math.sin(q) * R * 1.32);
            }
            c.stroke();
          }
          c.globalAlpha = 1;
          if (cada(a, 'bip', fijo ? 0.09 : 0.2, 0.95, 2.25)) S('bip', fijo);
        }
        if (t > 1.7 && t < 2.3 && a.x !== undefined) { // caída
          const k = tramo(t, 1.7, 2.3) ** 1.5;
          const y = mezcla(a.y - 440, a.y - 26, k);
          llama(v, a.x, y - 30, Math.PI, 1.5);
          v.poner(v.arte('nave', 62), a.x, y, Math.PI);
          v.particula({ x: a.x + azar(-5, 5), y: y - 42, vy: -40, roce: 2, r: azar(4, 7), crece: 12, vida: 0.5, color: cual(['#ffb347', '#fff', '#ff7a3d']), alfa: 0.75 });
        }
        if (a.exploto && t < 3.2) { // bola de fuego
          const k = tramo(t, 2.3, 3.1);
          const capas = [['#4a3a44', 1.12, 0], ['#ff7a2d', 1, 0.1], ['#ffc63d', 0.78, 0.18], ['#fffbe0', 0.5, 0.28]];
          for (const [color, tam, antes] of capas) {
            const q = lim(k * 1.5 + 0.05 - antes * 0.2);
            const r = 88 * tam * suave.sale(q);
            c.globalAlpha = lim(1.25 - k * (1.1 + antes * 3.4));
            c.fillStyle = color;
            c.beginPath();
            for (let i = 0; i < 9; i++) { // nube con lóbulos
              const ang = (i / 9) * PI2 + antes * 4;
              const x = a.x + Math.cos(ang) * r * 0.62;
              const y = a.y - 24 * k + Math.sin(ang) * r * 0.55;
              c.moveTo(x + r * 0.46, y);
              c.arc(x, y, r * 0.46, 0, PI2);
            }
            c.moveTo(a.x + r * 0.62, a.y - 24 * k);
            c.arc(a.x, a.y - 24 * k, r * 0.62, 0, PI2);
            c.fill();
          }
          c.globalAlpha = 1;
        }
      },
    },

    // 🦁 El león sale enorme, ruge y la bola crece con melena
    leon: {
      sombra: (a) => 0.42 * tramo(a.t, 0, 0.3) * (1 - tramo(a.t, 1.4, 1.8)),
      encima(v, a) {
        const { p, t } = a;
        const g = v.g;
        const c = v.ctx;
        if (t > 1.8) return;
        if (una(a, 'son', 0)) S('leon');
        const ida = suave.ida(tramo(t, 0, 0.5));
        const vuelta = suave.entra(tramo(t, 1.42, 1.75));
        const k = ida * (1 - vuelta);
        const x = mezcla(p.x, g.cx, k);
        const y = mezcla(p.v?.y ?? p.y, g.cy - 14, k);
        const ruge = t > 0.8 && t < 1.42;
        const toma = Math.sin(tramo(t, 0.55, 0.8) * Math.PI) * 0.1;
        if (ruge) { // ondas del rugido
          for (let i = 0; i < 6; i++) {
            const q = ((t - 0.8) * 2.3 + i / 6) % 1;
            c.strokeStyle = i % 2 ? '#ffe9b0' : '#ffb347';
            c.globalAlpha = (1 - q) * 0.95;
            c.lineWidth = 9 * (1 - q) + 2;
            c.beginPath();
            c.arc(g.cx, g.cy + 28, 60 + q * 260, 0, PI2);
            c.stroke();
          }
          c.globalAlpha = 1;
        }
        const tiembla = ruge && !v.quieto ? 3.4 : 0;
        const z = mezcla(0.16, 1, k) * (1 - toma + (ruge ? 0.12 + Math.sin(t * 60) * 0.02 : 0));
        v.poner(v.arte(ruge ? 'rugido' : 'leon', 262), x + azar(-tiembla, tiembla), y + azar(-tiembla, tiembla), (ruge ? 0 : Math.sin(t * 9) * 0.05) + vuelta * 5, z);
      },
      melena(v, p, r) {
        const t = v.g.t;
        const s = v.arte('melena', 150);
        const z = (r * 3.16) / 150;
        v.poner(s, 0, 0, Math.sin(t * 2.6) * 0.09, z * (1 + Math.sin(t * 7) * 0.02));
      },
      orejas(v, r) {
        const c = v.ctx;
        v.poner(v.arte('oreja', 30), -r * 0.72, -r * 0.84, -0.42, (r * 0.62) / 30);
        v.poner(v.arte('oreja', 30), r * 0.72, -r * 0.84, 0.42, (-r * 0.62) / 30, (r * 0.62) / 30);
        c.strokeStyle = T;
        c.lineWidth = r * 0.055;
        c.beginPath(); // bigotes y hocico
        for (const l of [-1, 1]) {
          for (const y of [0.32, 0.46]) { c.moveTo(l * r * 0.34, r * y); c.lineTo(l * r * 0.78, r * (y - 0.06 + (y - 0.32))); }
          c.moveTo(0, r * 0.42);
          c.quadraticCurveTo(l * r * 0.06, r * 0.56, l * r * 0.2, r * 0.5);
        }
        c.stroke();
        c.fillStyle = '#6b2413';
        c.beginPath();
        c.moveTo(-r * 0.14, r * 0.26);
        c.lineTo(r * 0.14, r * 0.26);
        c.quadraticCurveTo(r * 0.08, r * 0.42, 0, r * 0.43);
        c.quadraticCurveTo(-r * 0.08, r * 0.42, -r * 0.14, r * 0.26);
        c.fill();
        c.stroke();
      },
    },
  };

  // ---------- Piezas compartidas ----------
  function copo(v) {
    return v.sprite('copo', 11, 11, (c) => {
      c.strokeStyle = '#fff';
      c.lineWidth = 1.5;
      c.beginPath();
      for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; c.moveTo(Math.cos(a) * 4.4, Math.sin(a) * 4.4); c.lineTo(-Math.cos(a) * 4.4, -Math.sin(a) * 4.4); }
      c.stroke();
    });
  }
  function nube(v, a, arriba) {
    const s = v.sprite('niebla', 90, 90, (c) => {
      const g = c.createRadialGradient(0, 0, 3, 0, 0, 44);
      g.addColorStop(0, 'rgba(240,178,255,.95)');
      g.addColorStop(0.55, 'rgba(255,190,232,.6)');
      g.addColorStop(1, 'rgba(255,205,240,0)');
      c.fillStyle = g;
      c.fillRect(-45, -45, 90, 90);
    }, v.res * 0.5);
    const n = arriba ? 7 : 9;
    for (let i = 0; i < n; i++) {
      const f = (i * 0.618 + arriba * 0.3) % 1;
      const ang = i * 2.4 + a.t * 0.55 * (i % 2 ? 1 : -1);
      const q = a.r * (0.15 + 0.62 * f);
      const z = (a.r / 82) * (1.05 + Math.sin(a.t * 2 + i) * 0.12);
      v.poner(s, a.x + Math.cos(ang) * q, a.y + Math.sin(ang) * q * 0.85, 0, z, z, arriba ? 0.34 : 0.62);
    }
  }
  function espiral(v) {
    return v.sprite('espiral', 230, 230, (c) => {
      const g = c.createRadialGradient(0, 0, 6, 0, 0, 112);
      g.addColorStop(0, 'rgba(255,240,200,.95)');
      g.addColorStop(0.16, 'rgba(255,120,210,.75)');
      g.addColorStop(0.45, 'rgba(116,70,240,.5)');
      g.addColorStop(1, 'rgba(60,30,160,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 113, 0, PI2);
      c.fill();
      const dado = GP.azarCon(5);
      for (let brazo = 0; brazo < 3; brazo++) {
        for (let i = 0; i < 330; i++) {
          const k = i / 330;
          const ang = brazo * (PI2 / 3) + k * 5.4 + (dado() - 0.5) * 0.42;
          const r = 10 + k * 98 + (dado() - 0.5) * 13;
          c.globalAlpha = (1 - k * 0.75) * (0.45 + dado() * 0.55);
          c.fillStyle = k < 0.2 ? '#fff7d6' : k < 0.5 ? (dado() < 0.5 ? '#ffa3e4' : '#fff') : dado() < 0.5 ? '#86dcff' : '#b99bff';
          c.beginPath();
          c.arc(Math.cos(ang) * r, Math.sin(ang) * r, 0.8 + dado() * 2.1 * (1 - k * 0.4), 0, PI2);
          c.fill();
        }
      }
      c.globalAlpha = 1;
    });
  }
  function llama(v, x, y, ang, z) {
    if (z <= 0) return;
    const c = v.ctx;
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    for (const [color, w, l] of [['#ff6a2b', 9, 32], ['#ffc63d', 6, 22], ['#fffbe0', 3, 12]]) {
      const q = l * z * (0.8 + Math.random() * 0.4);
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-w * z, 0);
      c.quadraticCurveTo(-w * z * 1.2, q * 0.5, 0, q);
      c.quadraticCurveTo(w * z * 1.2, q * 0.5, w * z, 0);
      c.fill();
    }
    c.restore();
  }

  // ---------- Reacción a cada suceso de la partida ----------
  const sucesos = {
    aterriza(v, { p }) {
      v.aplastar(p, 9);
      v.onda(p.x, p.y, 8, 130);
      v.polvo(p.x, p.y + p.r * 0.7, 10);
      S('aterriza');
    },
    choque(v, e) {
      const f = Math.min(1, e.fuerza / 5);
      v.aplastar(e.a, 3 + 4 * f);
      v.aplastar(e.b, 3 + 4 * f);
      if (e.critico) {
        v.chispas(e.x, e.y, 12, '#fff1a8', 210);
        v.particula({ forma: 'sprite', s: estallido(v), x: e.x, y: e.y, r: 1, vang: 1.5, vida: 0.42, capa: 1 });
        if ([e.a.id, e.b.id].includes(v.yo?.pais) || Math.random() < 0.3) v.texto('¡PUM!', e.x, e.y - 8, '#ffe15a', 19, { vida: 0.8 });
        v.agitar(6);
        S('pum');
      } else {
        v.chispas(e.x, e.y, 4 + Math.round(3 * f), '#fff', 130);
        S('choque', f);
      }
    },
    baja(v, e) {
      v.particula({ x: e.x, y: e.y, r: 2.5, crece: 13, vida: 0.26, color: '#fff', alfa: 0.75 });
      if (e.pega) v.chispas(e.x, e.y, 3, e.p.color, 90);
    },
    vuela(v, e) { // soldados que salen volando con el rugido
      v.particula({ forma: 'sprite', s: v.soldado(e.p), x: e.x, y: e.y, vx: (e.x - v.g.cx) * 2.2 + azar(-60, 60), vy: (e.y - v.g.cy) * 1.4 - 190, g: 330, vang: azar(-14, 14), r: 1, vida: 0.95 });
    },
    tragado(v, e) {
      const a = v.g.acciones.find((q) => q.id === 'galaxia');
      if (!a) return;
      const d = Math.hypot(a.x - e.x, a.y - e.y) || 1;
      const w = d / 0.42;
      v.particula({ forma: 'sprite', s: v.soldado(e.p), x: e.x, y: e.y, vx: ((a.x - e.x) / d) * w, vy: ((a.y - e.y) / d) * w, vang: 16, r: 1, crece: -2, vida: 0.42 });
    },
    bloqueo(v, e) {
      const w = v.ver(e.p);
      w.bloqueos = w.bloqueos || [];
      if (w.bloqueos.length < 5) w.bloqueos.push({ ang: e.ang, t: 0 });
      S('bloqueo');
    },
    soldado(v, e) {
      v.particula({ forma: 'anillo', x: e.x, y: e.y + 4, r: 2, r2: 15, grosor: 4, chato: 0.6, color: '#ff8fa3', vida: 0.35, capa: 0 });
      S('soldado');
    },
    escudo(v, { p }) {
      v.aplastar(p, 8);
      v.particula({ forma: 'anillo', x: p.x, y: p.y, r: p.r, r2: p.r + 46, grosor: 8, color: '#bdf0ff', vida: 0.5 });
      v.texto('¡Escudo!', p.x, cima(p) - 34, '#bdf0ff', 17);
      S('escudo');
    },
    'fin-escudo': (v, { p }) => {
      v.lluvia(16, (i) => {
        const a = (i / 16) * PI2;
        return { forma: 'papel', x: p.x + Math.cos(a) * (p.r + 12), y: p.y + Math.sin(a) * (p.r + 12), vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 - 30, g: 260, vang: 8, ang: a, r: 4, vida: 0.7, color: '#c9f3ff' };
      });
      v.particula({ forma: 'sprite', s: v.arte('gorra', 46), x: p.x, y: cima(p), vx: azar(-90, 90), vy: -190, g: 480, vang: 9, r: 1, vida: 0.9 });
      S('rompe');
    },
    mareado(v, { p }) { v.aplastar(p, 4); },
    enamora(v, e) {
      v.particula({ forma: 'sprite', s: v.arte('corazon', 13), x: e.x, y: e.y - 8, vy: -46, roce: 1, vang: azar(-1, 1), r: 1, vida: 0.9 });
      S('like');
    },
    'rebote-dona': (v, e) => {
      v.lluvia(8, () => ({ forma: 'papel', x: e.x, y: e.y, vx: azar(-120, 120), vy: azar(-130, 20), g: 260, vang: 8, r: 2.8, vida: 0.7, color: cual(FIESTA) }));
      S('rebote');
    },
    atropella(v, e) {
      v.aplastar(e.p, 9);
      v.chispas(e.x, e.y, 9, '#ffb3d4', 190);
      v.texto('¡Zas!', e.p.x, cima(e.p) - 22, '#ff9cc2', 16, { vida: 0.8 });
      v.agitar(4);
      S('rebote');
    },
    mancha(v, e) {
      v.lluvia(9, () => {
        const a = azar(0, PI2);
        const q = azar(40, 130);
        return { x: e.x, y: e.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q * 0.7 - 40, g: 260, r: azar(1.6, 4), vida: 0.5, color: e.p.color };
      });
      v.onda(e.x, e.y, 5, 60, 200);
      S('mancha');
    },
    dispara() { S('dinero'); },
    billetazo(v, e) {
      v.aplastar(e.p, 1.4);
      v.particula({ forma: 'sprite', s: Math.random() < 0.6 ? v.arte('moneda', 10) : v.arte('billete', 14), x: e.x, y: e.y, vx: azar(-70, 70), vy: azar(-170, -70), g: 430, vang: azar(-9, 9), r: 1, vida: 0.75 });
      S('moneda');
    },
    'revienta-galaxia': (v, e) => {
      v.particula({ forma: 'anillo', x: e.x, y: e.y, r: 8, r2: 230, grosor: 22, color: '#fff', vida: 0.7 });
      v.particula({ forma: 'anillo', x: e.x, y: e.y, r: 4, r2: 170, grosor: 14, color: '#ff8ad8', vida: 0.85 });
      v.lluvia(44, () => {
        const a = azar(0, PI2);
        const q = azar(80, 380);
        return { forma: 'sprite', s: v.estrella(cual(['#fff6c9', '#ff9fe3', '#8fe6ff', '#c3a6ff'])), x: e.x, y: e.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, roce: 1.9, vang: azar(-8, 8), r: azar(0.4, 1.1), vida: azar(0.7, 1.3) };
      });
      if (e.ganados) v.texto(`+${e.ganados} soldados`, e.x, e.y - 30, '#d9c8ff', 18, { vida: 1.5 });
      v.onda(e.x, e.y, 13, 330);
      v.agitar(12);
      S('revienta');
    },
    explota(v, e) {
      v.manchas.push({ x: e.x, y: e.y, t: 0 });
      v.agitar(16);
      v.onda(e.x, e.y, 22, 420, 380);
      v.particula({ forma: 'anillo', x: e.x, y: e.y, r: 10, r2: 200, grosor: 24, chato: 0.75, color: '#fff3c4', vida: 0.55 });
      v.lluvia(26, () => {
        const a = azar(0, PI2);
        const q = azar(120, 420);
        return { forma: 'papel', x: e.x, y: e.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 160, g: 620, vang: azar(-12, 12), r: azar(3, 7), vida: azar(0.7, 1.2), color: cual(['#f2d9a2', '#b98a4e', e.p.color, '#5b4a44']) };
      });
      v.lluvia(18, () => {
        const a = azar(0, PI2);
        return { x: e.x + Math.cos(a) * 24, y: e.y + Math.sin(a) * 16, vx: Math.cos(a) * azar(30, 120), vy: Math.sin(a) * azar(20, 70) - 55, roce: 1.7, r: azar(7, 13), crece: 14, vida: azar(0.9, 1.6), color: cual(['#6d6670', '#8b8590', '#54505a']), alfa: 0.6 };
      });
      v.texto('¡BOOM!', e.x, e.y - 46, '#ffe15a', 30, { vida: 1.3, vy: -26 });
      if (e.ganados) v.texto(`+${e.ganados} soldados`, e.x, e.y - 14, '#fff', 17, { vida: 1.7, vy: -16 });
      S('explota');
      globalThis.navigator?.vibrate?.(180);
    },
    ruge(v, { p }) {
      v.agitar(15);
      v.onda(p.x, p.y, 15, 460, 420);
      S('ruge');
      globalThis.navigator?.vibrate?.([90, 40, 160]);
    },
    gigante(v, { p }) {
      v.aplastar(p, 11);
      v.onda(p.x, p.y, 14, 220);
      v.polvo(p.x, p.y + 20, 16);
      v.texto('¡GIGANTE!', p.x, cima(p) - 60, '#ffc65c', 26, { vida: 1.5 });
      S('gigante');
    },
    'fin-gigante': (v, { p }) => {
      v.lluvia(22, () => {
        const a = azar(0, PI2);
        return { x: p.x + Math.cos(a) * 40, y: p.y + Math.sin(a) * 40, vx: Math.cos(a) * azar(30, 120), vy: Math.sin(a) * azar(30, 120), roce: 2, r: azar(3, 7), vida: azar(0.4, 0.9), color: cual(['#e27a1d', '#a8480f', '#fbc150']) };
      });
      S('rompe');
    },
    like(v, { p }) {
      v.particula({ forma: 'sprite', s: v.arte('corazon', 11), x: p.x + azar(-12, 12), y: cima(p) - 2, vx: azar(-16, 16), vy: azar(-58, -36), vang: azar(-1.4, 1.4), r: azar(0.7, 1.1), vida: 0.95 });
    },
    hunde(v, e) {
      if (Math.random() < 0.55) v.particula({ forma: 'anillo', x: e.x, y: e.y + 6, r: 3, r2: 19, grosor: 3, chato: 0.5, color: '#fff', vida: 0.6, capa: 0 });
    },
    marea() { S('marea'); },
    final() { S('marea'); },
    cae(v, { p, por, botin }) {
      v.romper(p);
      v.onda(p.x, p.y, 13, 300);
      v.agitar(9);
      if (por && botin) v.texto(`+${botin} soldados`, por.x, cima(por) - 32, '#ffe15a', 14);
      S('cae');
    },
    gana(v, { p }) {
      v.onda(p.x, p.y, 16, 500);
      S('gana');
    },
  };
  function estallido(v) {
    return v.sprite('estallido', 66, 66, (c) => {
      const pico = (a, b, color) => {
        c.beginPath();
        for (let i = 0; i < 22; i++) { const q = (i * PI2) / 22; const r = i % 2 ? a : b; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
        c.closePath();
        c.fillStyle = color;
        c.fill();
      };
      pico(18, 31, '#ff5a3c');
      c.strokeStyle = T;
      c.lineWidth = 2.4;
      c.stroke();
      pico(11, 21, '#ffe15a');
    });
  }

  /** Lo que se hace solo mientras hay una bola gigante o un campeón. */
  function ambiente(v, dt) {
    for (const p of v.g.vivos) {
      const w = v.ver(p);
      if (p.gigante > 0) {
        w.paso = (w.paso || 0) - dt;
        if (w.paso <= 0) { w.paso = 0.42; v.onda(p.x, p.y, 5, 120); v.polvo(p.x, p.y + p.r * 0.8, 5); S('pisada'); }
      }
      if (v.g.fase === 'fin' && Math.random() < dt * 26) {
        v.particula({ forma: 'papel', x: azar(0, v.g.ancho), y: -20, vx: azar(-20, 20), vy: azar(50, 110), g: 26, vang: azar(-6, 6), ang: azar(0, 6), r: azar(3, 5.5), vida: 4, color: cual([...FIESTA, p.color]), capa: 2 });
      }
    }
  }

  GP.efectos = efectos;
  GP.ambiente = ambiente;
  GP.reaccionar = (v, e) => sucesos[e.tipo]?.(v, e);
})(globalThis.GP = globalThis.GP || {});
