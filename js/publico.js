/* Público simulado: gente inventada que comenta, da likes y manda regalos.
   Cuando se conecte TikTok, esto se cambia por los mensajes de verdad: solo hay
   que llamar a las mismas funciones (unir, like, regalar) con cada evento. */
(function (GP) {
  'use strict';

  const NOMBRES = ['lupita_22', 'mateo.gg', 'elprofe.dan', 'sofi_ok', 'juancho77', 'cami.luna', 'nando_xd', 'la.vale', 'tavo_mx', 'pipe.co',
    'karlita09', 'don.beto', 'rochi_ar', 'el_chino_pe', 'mili.uy', 'andresito', 'yuli.ve', 'tomi_cl', 'gaby.ec', 'el.compa', 'dani_rd', 'nico.bo',
    'flor_py', 'memo.gt', 'chucho_sv', 'lola.es', 'raffa_br', 'kevin.hn', 'majo_cr', 'el_pana', 'ximena.k', 'ricky_pr', 'abuelo.gamer', 'luz.marina',
    'santi_10', 'briss.t', 'elmero.z', 'pau_live', 'gordo.play', 'emi_ta'];
  const TINTES = ['#ff4f6d', '#ff8a1f', '#e0a800', '#2fa84f', '#12a3a8', '#3b7cf0', '#7c4dff', '#c84fd0', '#8a5a33', '#4a6572'];

  const ENTRA = ['{p}', '{p}', '{p}!!', 'vamos {p}', 'arriba {p}', '{p} presente', 'soy de {p}', '{p} {b}', '{b}{b}{b}'];
  const ANIMA = ['vamos {p} que se puede', 'manden rosas!!', 'jajaja qué buena', 'quién más de {p}?', 'dale dale dale', 'cuidado con {r}', 'todos contra {r}',
    'esto está buenísimo', 'aguanta {p}', 'no se rindan', 'ahí viene {r}', 'otra ronda!!', 'soldados soldados', 'uff casi', '{p} {b} {b}', 'qué miedo {r}'];
  const LLORA = ['noo {p} 😭', 'revancha!!', 'nos robaron', 'la próxima es nuestra', 'ay {p}…'];

  /* Qué tan seguido manda la gente cada regalo (sobre 100, aprox.) */
  const PESOS = { rosa: 60, helado: 12, perfume: 6, dona: 7, gorra: 5, confeti: 5, dinero: 2.4, galaxia: 1, cohete: 0.8, leon: 0.8 };
  /* Por segundo, según el nivel: apagado, normal, lleno */
  const RITMO = [
    { comentario: 0, like: 0, regalo: 0 },
    { comentario: 0.6, like: 0.9, regalo: 0.28 },
    { comentario: 1.5, like: 2.6, regalo: 0.75 },
  ];

  const bandera = (codigo) => String.fromCodePoint(...[...codigo].map((c) => c.charCodeAt(0) - 65 + 0x1f1e6));

  class Publico {
    constructor({ azar = Math.random, nivel = 1 } = {}) {
      this.azar = azar;
      this.nivel = nivel;
      this.gente = NOMBRES.map((nombre, i) => ({ id: `bot-${i}`, nombre, tinte: TINTES[i % TINTES.length], pais: null }));
    }
    uno(lista) { return lista[Math.floor(this.azar() * lista.length)]; }
    /** ¿Toca que pase algo con este ritmo por segundo? */
    toca(ritmo, dt) { return this.azar() < ritmo * dt; }

    nuevaRonda() { for (const g of this.gente) if (this.azar() < 0.5) g.pais = null; }

    regaloAlAzar() {
      let x = this.azar() * Object.values(PESOS).reduce((a, b) => a + b, 0);
      for (const [id, peso] of Object.entries(PESOS)) { x -= peso; if (x < 0) return id; }
      return 'rosa';
    }

    /** Llama a emitir({ tipo, usuario, pais, texto, id }) con lo que hace la gente. */
    paso(dt, partida, emitir) {
      const r = RITMO[this.nivel];
      if (!r.comentario || partida.fase === 'fin') return;
      const vivos = partida.vivos;
      if (this.toca(r.comentario, dt)) {
        const g = this.uno(this.gente);
        const suyo = g.pais && partida.buscar(g.pais);
        const escribe = (frases, p) => {
          const rival = this.uno(vivos.filter((q) => q !== p)) || p;
          return this.uno(frases).replaceAll('{p}', p.nombre).replaceAll('{r}', rival.nombre).replaceAll('{b}', bandera(GP.pais(p.id).codigo));
        };
        if (!suyo) {
          const p = this.uno(vivos);
          g.pais = p.id;
          emitir({ tipo: 'comentario', usuario: g, pais: p, une: true, texto: escribe(ENTRA, p) });
        } else if (!suyo.vivo) {
          emitir({ tipo: 'comentario', usuario: g, pais: suyo, texto: escribe(LLORA, suyo) });
          g.pais = null;
        } else emitir({ tipo: 'comentario', usuario: g, pais: suyo, texto: escribe(ANIMA, suyo) });
      }
      const fans = () => this.gente.filter((g) => partida.buscar(g.pais)?.vivo);
      if (this.toca(r.like, dt)) {
        const g = this.uno(fans());
        if (g) emitir({ tipo: 'like', usuario: g, pais: partida.buscar(g.pais) });
      }
      if (partida.t > 6 && this.toca(r.regalo, dt)) {
        const g = this.uno(fans());
        if (g) emitir({ tipo: 'regalo', usuario: g, pais: partida.buscar(g.pais), id: this.regaloAlAzar() });
      }
    }
  }

  GP.Publico = Publico;
})(globalThis.GP = globalThis.GP || {});
