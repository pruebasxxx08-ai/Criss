/* Une todo: rondas, lo que escribe y manda la gente, y lo que se ve en pantalla.
   GP.directo es la puerta de entrada: tu teléfono y el público simulado pasan por
   ahí, y ahí mismo se conectarían los mensajes de TikTok de verdad. */
(function (GP) {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const { lim } = GP.util;
  const PASO = 1 / 60;
  const ESPERA = 12; // segundos entre una ronda y la siguiente
  const PRIMEROS = ['mexico', 'colombia', 'argentina', 'peru', 'chile', 'venezuela', 'brasil', 'espana'];

  // ---------- Lo que se recuerda en este teléfono ----------
  const memoria = {
    leer(k, sino) { try { return JSON.parse(localStorage.getItem(`guerra-${k}`)) ?? sino; } catch { return sino; } },
    poner(k, v) { try { localStorage.setItem(`guerra-${k}`, JSON.stringify(v)); } catch { /* sin permiso para guardar */ } },
  };
  /* pais: con quién peleo en esta ronda · favorito: con quién entro en la siguiente */
  const yo = { id: 'yo', nombre: '', tinte: '#e8234a', foto: null, imagen: null, pais: null, favorito: null, version: 0 };
  const miNombre = (u) => u.nombre || 'Tú';

  let vista;
  let partida;
  let publico;
  let ronda = 0;
  let filas = new Map();
  let tabla = { t: 0, vivos: 0, orden: [] };
  let lento = 0;      // cámara lenta cuando cae un país
  let resto = 0;      // cuenta regresiva para la siguiente ronda
  let regaloEnviado = false;
  let listo = false;

  // ---------- Piezas de interfaz ----------
  const uri = {};
  const imagen = (clave, svg) => (uri[clave] ||= GP.uriSVG(svg));
  const bandera = (id) => imagen(`p-${id}`, GP.pais(id).svg);
  const dibujo = (id) => imagen(`r-${id}`, GP.ARTE[id]);
  const nodo = (tipo, clase, texto) => {
    const e = document.createElement(tipo);
    if (clase) e.className = clase;
    if (texto !== undefined) e.textContent = texto;
    return e;
  };
  const foto = (src, clase = '') => { const i = nodo('img', clase); i.src = src; i.alt = ''; return i; };
  function cara(u) {
    const c = nodo('span', 'cara', u.foto ? '' : miNombre(u)[0].toUpperCase());
    c.style.setProperty('--t', u.tinte);
    if (u.foto) c.style.backgroundImage = `url("${u.foto}")`;
    return c;
  }
  /** Quita el elemento después de un rato, con su animación de salida. */
  function despedir(e, ms) {
    clearTimeout(e.reloj);
    e.reloj = setTimeout(() => { e.classList.add('sale'); e.reloj = setTimeout(() => e.remove(), 320); }, ms);
  }

  function chatear(u, texto, { pais, regalo } = {}) {
    const li = nodo('li', u === yo ? 'yo' : '');
    if (pais) li.append(foto(bandera(pais)));
    const p = nodo('p');
    p.append(nodo('b', '', miNombre(u)), texto);
    li.append(p);
    if (regalo) li.append(foto(dibujo(regalo), 'r'));
    $('chat').append(li);
    while ($('chat').children.length > ($('arena').clientHeight > 560 ? 4 : 3)) $('chat').firstChild.remove();
  }
  function anunciar(titulo, sub = '', ms = 1900, clase = '') {
    const d = nodo('div', clase);
    if (titulo) d.append(nodo('b', '', titulo));
    if (sub) d.append(nodo('span', '', sub));
    $('anuncio').replaceChildren(d);
    despedir(d, ms);
  }
  function celebrarRegalo(u, p, g) {
    const lista = $('banderola');
    let li = [...lista.children].find((x) => x.u === u && x.g === g && !x.classList.contains('sale'));
    if (!li) {
      li = nodo('li');
      Object.assign(li, { u, g, n: 0 });
      li.append(cara(u), nodo('b', '', miNombre(u)), foto(bandera(p.id), 'b'), foto(dibujo(g.id)), nodo('strong'));
      lista.append(li);
      const sobra = [...lista.children].find((x) => x.u !== yo) || lista.firstChild;
      if (lista.children.length > 2) sobra.remove();
    }
    li.n++;
    const x = li.lastChild;
    if (li.n > 1) x.textContent = `x${li.n}`;
    x.classList.remove('crece');
    void x.offsetWidth; // reinicia la animación
    x.classList.add('crece');
    despedir(li, 2600);
  }
  /** Los regalos grandes cruzan la pantalla con el nombre y la foto de quien los manda. */
  function celebrarGrande(u, p, g) {
    const d = nodo('div');
    d.style.setProperty('--f', g.fondo);
    const m = nodo('div');
    m.append(nodo('b', '', miNombre(u)), nodo('span', '', `${g.nombre} para ${p.nombre}`));
    d.append(cara(u), m, foto(dibujo(g.id)));
    $('grande').replaceChildren(d);
    d.addEventListener('animationend', () => d.remove());
  }

  // ---------- La puerta de entrada ----------
  function unir(u, id, texto) {
    const r = partida.unir(u, id);
    const dentro = r.estado === 'unido' || r.estado === 'entra';
    const nombre = GP.pais(id).nombre;
    if (dentro) {
      u.pais = id;
      chatear(u, texto || `se unió a ${nombre}`, { pais: id });
      if (texto && (u === yo || !r.p.v?.globo)) vista.hablar(r.p, texto);
    }
    if (u !== yo) return r;
    yo.favorito = id;
    memoria.poner('pais', id);
    if (dentro) {
      GP.sonido.tocar('une');
      $('elige').hidden = true;
      $('texto').blur();
      if (r.estado === 'entra') anunciar(`¡Entra ${nombre}!`, 'Tu país acaba de caer en la isla');
      else anunciar(`¡Vas con ${nombre}!`, 'Tu ficha marcha junto a tu país');
      sugerirRosa(!regaloEnviado);
    } else {
      if (texto) chatear(yo, texto);
      GP.sonido.tocar('no');
      const razon = { caido: `${nombre} ya cayó en esta ronda`, lleno: 'Ya no caben más países en la isla', espera: 'Esta ronda ya terminó' }[r.estado];
      anunciar('', `${razon}. Entras con ${nombre} en la siguiente.`, 3600);
      if (r.estado !== 'espera' && !miPais()) mostrarPaises();
    }
    pintarBarra();
    return r;
  }

  const directo = {
    /** Alguien escribió en el chat. Si menciona un país y no tiene, se une. */
    comentario(u, texto) {
      const visto = GP.buscarPais(texto);
      const suyo = u.pais && partida.buscar(u.pais);
      const pelea = suyo && suyo.vivo;
      if (visto && (!pelea || (visto.solo && visto.pais.id !== u.pais))) {
        const r = unir(u, visto.pais.id, texto);
        if (u === yo || u.pais === visto.pais.id) return r;
      }
      chatear(u, texto, { pais: u.pais });
      if (pelea) { if (u === yo || !suyo.v?.globo) vista.hablar(suyo, texto); }
      if (u === yo && !visto && !pelea && partida.fase !== 'fin') {
        GP.sonido.tocar('no');
        anunciar('', 'No encontré ese país. Prueba con México, Perú, Chile…', 3200);
      }
      return null;
    },
    like(u, n = 1) {
      const p = u.pais && partida.buscar(u.pais);
      if (p) partida.like(p, n);
    },
    regalo(u, id) {
      const p = u.pais && partida.buscar(u.pais);
      if (!p || !partida.regalar(u, p, id)) return false;
      const g = GP.regalo(id);
      if (g.grande) celebrarGrande(u, p, g);
      else if (u === yo || g.monedas >= 20) celebrarRegalo(u, p, g);
      else chatear(u, `mandó ${g.nombre}`, { pais: p.id, regalo: id });
      return true;
    },
  };
  GP.directo = directo;

  function delPublico(e) {
    if (e.tipo === 'like') directo.like(e.usuario);
    else if (e.tipo === 'regalo') directo.regalo(e.usuario, e.id);
    else if (e.une) unir(e.usuario, e.pais.id, e.texto);
    else directo.comentario(e.usuario, e.texto);
  }

  // ---------- Lo que haces tú ----------
  const miPais = () => { const p = yo.pais && partida.buscar(yo.pais); return p && p.vivo ? p : null; };

  function pideRegalo(id) {
    GP.sonido.activar();
    if (partida.fase === 'fin') { anunciar('', 'Espera a que empiece la siguiente ronda', 2200); GP.sonido.tocar('no'); return; }
    if (!miPais()) {
      mostrarPaises();
      GP.sonido.tocar('no');
      const e = $('elige');
      e.classList.remove('sacude');
      void e.offsetWidth;
      e.classList.add('sacude');
      return;
    }
    directo.regalo(yo, id);
    regaloEnviado = true;
    sugerirRosa(false);
  }
  function daLike(x, y) {
    GP.sonido.activar();
    GP.sonido.tocar('like');
    directo.like(yo);
    if (x === undefined) return;
    const m = vista.aMundo(x, y);
    vista.particula({ forma: 'sprite', s: vista.arte('corazon', 34), x: m.x, y: m.y, vx: (Math.random() - 0.5) * 30, vy: -95, roce: 0.8, vang: (Math.random() - 0.5) * 1.6, r: 0.8 + Math.random() * 0.4, vida: 1, capa: 2 });
  }
  function sugerirRosa(si) {
    $('pista').hidden = !si;
    $('regalos').firstElementChild.classList.toggle('toca', si);
  }
  function mostrarPaises() {
    const caso = yo.pais && !miPais();
    $('elige-t').textContent = caso ? `${GP.pais(yo.pais).nombre} cayó. ¿Con quién sigues?` : '¿Con qué país vas?';
    const vivos = partida.vivos.map((p) => p.id);
    const otros = partida.fase === 'pelea' ? GP.PAISES.map((p) => p.id).filter((id) => !partida.buscar(id)) : [];
    $('banderas').replaceChildren(...[...vivos, ...otros].map((id) => {
      const b = nodo('button');
      b.type = 'button';
      b.append(foto(bandera(id)), GP.pais(id).nombre);
      b.onclick = () => { GP.sonido.activar(); unir(yo, id); };
      return b;
    }));
    $('elige').hidden = false;
  }

  function pintarBarra() {
    $('cara').replaceChildren(cara(yo));
    $('cara-grande').replaceChildren(cara(yo));
    $('b-sinfoto').hidden = !yo.foto;
    const p = yo.pais && partida?.buscar(yo.pais);
    if (p) $('b-perfil').style.setProperty('--b', p.color); else $('b-perfil').style.removeProperty('--b');
    $('texto').placeholder = miPais() ? 'Comenta algo' : 'Escribe tu país';
  }
  function ponerFoto(src) {
    yo.foto = src;
    yo.imagen = null;
    yo.version++;
    if (src) {
      const i = new Image();
      i.onload = () => { yo.imagen = i; yo.version++; };
      i.src = src;
    }
    memoria.poner('foto', src);
    pintarBarra();
  }
  /** Recorta la foto al centro y la hace chica; nunca sale del teléfono. */
  async function leerFoto(archivo) {
    const enlace = URL.createObjectURL(archivo);
    try {
      const i = new Image();
      i.src = enlace;
      await i.decode();
      const c = document.createElement('canvas');
      c.width = c.height = 192;
      const lado = Math.min(i.naturalWidth, i.naturalHeight);
      c.getContext('2d').drawImage(i, (i.naturalWidth - lado) / 2, (i.naturalHeight - lado) / 2, lado, lado, 0, 0, 192, 192);
      ponerFoto(c.toDataURL('image/jpeg', 0.86));
    } catch {
      anunciar('', 'No pude abrir esa foto. Prueba con otra.', 3000);
    } finally { URL.revokeObjectURL(enlace); }
  }

  // ---------- Rondas ----------
  function barajar(l) {
    const a = [...l];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function alineacion() {
    const ids = ronda === 1 ? [...PRIMEROS] : barajar(GP.PAISES.map((p) => p.id)).slice(0, 8);
    if (yo.favorito && !ids.includes(yo.favorito)) ids[Math.floor(Math.random() * ids.length)] = yo.favorito;
    return barajar(ids);
  }
  function medir() {
    const { clientWidth: ancho, clientHeight: alto } = $('arena');
    if (!ancho || !alto) return null;
    const arriba = $('tabla').offsetTop + $('tabla').offsetHeight + 16; // deja lugar a los nombres
    vista.medir(ancho, alto, arriba, 24);
    return { ancho, libre: alto - arriba - 24 };
  }
  function empezar() {
    ronda++;
    const m = medir() || { ancho: 390, libre: 440 };
    const alto = lim((GP.REGLAS.ANCHO * m.libre) / m.ancho, 340, 640);
    partida = new GP.Partida({ alto, paises: alineacion(), semilla: Math.floor(Math.random() * 1e9) });
    GP.partida = partida; // a la mano para revisar desde la consola
    vista.nueva(partida);
    publico.nuevaRonda();
    $('final').hidden = true;
    $('anuncio').replaceChildren();
    $('banderola').replaceChildren();
    $('tabla').replaceChildren();
    filas = new Map();
    tabla = { t: 0, vivos: 0, orden: [] };
    lento = 0;
    yo.pais = null;
    if (yo.favorito) unir(yo, yo.favorito); else mostrarPaises();
    pintarBarra();
    pintarTabla();
  }
  function terminar(p) {
    resto = ESPERA;
    $('elige').hidden = true;
    sugerirRosa(false);
    $('f-titulo').textContent = `¡Ganó ${p.nombre}!`;
    $('f-sub').textContent = yo.pais === p.id ? 'Tu país fue el último en pie' : 'Fue el último país en pie';
    const mejores = partida.mejoresDonadores(3);
    if (mejores.length) $('f-sub').textContent += '. Quienes más donaron:';
    $('f-podio').replaceChildren(...mejores.map((d, k) => {
      const li = nodo('li');
      const base = nodo('span');
      base.style.setProperty('--h', ['46px', '36px', '28px'][k]);
      base.style.setProperty('--p', ['#ffc62e', '#c9d8dc', '#eab07c'][k]);
      base.append(foto(dibujo('moneda')), d.monedas.toLocaleString('es-MX'));
      li.append(cara(d.usuario), nodo('b', '', miNombre(d.usuario)), base);
      return li;
    }));
    setTimeout(() => { if (partida.ganador === p) $('final').hidden = false; }, 2600);
  }

  // ---------- Reacción de la interfaz a la batalla ----------
  const sucesos = {
    marea: () => anunciar('¡Sube la marea!', 'La isla se hunde por las orillas', 2400),
    final: () => anunciar('¡Muerte súbita!', 'Todos pierden vida hasta que quede uno', 2600),
    cae({ p, por, agua }) {
      lento = 0.5;
      const mio = p.id === yo.pais;
      if (partida.fase === 'fin') return; // el último aviso es el del ganador
      anunciar(mio ? 'Cayó tu país' : `Cayó ${p.nombre}`, por ? `${por.nombre} se queda con su territorio` : agua ? 'Se lo llevó el mar' : '', mio ? 2600 : 1700);
      if (mio) sugerirRosa(false);
      if (mio) setTimeout(() => { if (!miPais() && partida.fase !== 'fin') mostrarPaises(); }, 1500);
      pintarBarra();
    },
    gana({ p }) { lento = 1.1; anunciar(`¡Ganó ${p.nombre}!`, '', 2300, 'bajo'); terminar(p); },
  };

  /** Ordena por territorio cada par de segundos, para que las banderas no brinquen sin parar. */
  function ordenarTabla(parte) {
    const vivos = partida.vivos.length;
    if (tabla.t <= partida.t && partida.t < tabla.t + 2 && tabla.vivos === vivos && tabla.orden.length === partida.paises.length) return tabla.orden;
    const antes = new Map(tabla.orden.map((p, k) => [p, k])); // los empatados se quedan donde estaban
    const orden = [...partida.paises].sort((a, b) => (b.vivo - a.vivo) || (a.vivo ? parte(b) - parte(a) : a.puesto - b.puesto) || (antes.get(a) ?? 99) - (antes.get(b) ?? 99));
    tabla = { t: partida.t, vivos, orden };
    return orden;
  }
  function pintarTabla() {
    const tierra = partida.losetas.reduce((n, l) => n + (l.e < 2), 0) || 1;
    const porciento = (p) => Math.round((100 * p.losetas) / tierra);
    const orden = ordenarTabla(porciento).slice(0, 10);
    $('tabla').style.setProperty('--n', Math.max(8, orden.length));
    for (const [p, li] of filas) if (!orden.includes(p)) { li.remove(); filas.delete(p); }
    orden.forEach((p, k) => {
      let li = filas.get(p);
      if (!li) {
        li = nodo('li');
        li.append(foto(bandera(p.id)), nodo('b'));
        li.style.setProperty('--c', p.color);
        filas.set(p, li);
        $('tabla').append(li);
      }
      const parte = p.vivo ? `${porciento(p)}%` : '';
      li.style.setProperty('--k', k);
      li.classList.toggle('caido', !p.vivo);
      li.classList.toggle('mio', yo.pais === p.id);
      if (li.lastChild.textContent !== parte) { li.lastChild.textContent = parte; li.setAttribute('aria-label', `${p.nombre} ${p.vivo ? parte : 'eliminado'}`); }
    });
    const falta = Math.max(0, Math.ceil(GP.REGLAS.DURACION - partida.t));
    $('reloj').textContent = `${Math.floor(falta / 60)}:${String(falta % 60).padStart(2, '0')}`;
    $('reloj').className = partida.fase === 'fin' ? '' : partida.fase;
  }

  // ---------- Reloj del juego ----------
  let antes = 0;
  let sobra = 0;
  let tTabla = 0;
  let pesado = 0;
  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    const real = (ahora - antes) / 1000;
    antes = ahora;
    if ($('ajustes').open) return; // en pausa mientras cambias ajustes
    const dt = Math.min(0.05, real);
    // Si el teléfono no alcanza, se baja la resolución antes que la fluidez
    pesado = real > 0.027 && real < 0.2 ? pesado + 1 : Math.max(0, pesado - 0.6);
    if (pesado > 70 && vista.calidad > 0.55) { vista.calidad -= 0.22; pesado = 0; medir(); }

    lento = Math.max(0, lento - dt);
    const dtJuego = dt * (lento > 0 && !vista.quieto ? 0.35 : 1);
    sobra += dtJuego;
    while (sobra >= PASO) {
      partida.paso(PASO);
      publico.paso(PASO, partida, delPublico);
      sobra -= PASO;
    }
    for (const e of partida.eventos) { GP.reaccionar(vista, e); sucesos[e.tipo]?.(e); }
    partida.eventos.length = 0;
    GP.ambiente(vista, dtJuego);
    vista.cuadro(dtJuego);
    if ((tTabla -= dt) <= 0) { tTabla = 0.25; pintarTabla(); }
    if (partida.fase === 'fin') {
      resto -= dt;
      $('f-cuenta').textContent = `(${Math.max(0, Math.ceil(resto))})`;
      if (resto <= 0) empezar();
    }
  }

  // ---------- Botones y teclado ----------
  function conectar() {
    for (const t of ['click', 'touchend', 'keydown']) addEventListener(t, () => GP.sonido.activar(), { passive: true, once: true });
    document.addEventListener('visibilitychange', () => GP.sonido.dormir(document.hidden));

    $('regalos').replaceChildren(...GP.REGALOS.map((g) => {
      const b = nodo('button');
      b.type = 'button';
      b.id = `regalo-${g.id}`;
      b.style.setProperty('--f', g.fondo);
      b.style.setProperty('--o', GP.util.tono(g.fondo, GP.TINTA, 0.3));
      const precio = nodo('i');
      precio.append(foto(dibujo('moneda')), g.monedas.toLocaleString('es-MX'));
      b.append(precio, foto(dibujo(g.id === 'cohete' ? 'cohete' : g.id)), nodo('b', '', g.corto || g.nombre), nodo('span', '', g.efecto));
      b.setAttribute('aria-label', `${g.nombre}: ${g.efecto}. ${g.monedas} monedas de prueba`);
      b.onclick = () => pideRegalo(g.id);
      return b;
    }));
    $('regalos').addEventListener('wheel', (e) => { // con ratón también se recorre
      const r = e.currentTarget;
      if (r.scrollWidth <= r.clientWidth || !e.deltaY) return;
      r.scrollLeft += e.deltaY;
      e.preventDefault();
    }, { passive: false });

    $('barra').onsubmit = (e) => {
      e.preventDefault();
      const t = $('texto').value.trim();
      if (!t) return;
      $('texto').value = '';
      directo.comentario(yo, t);
    };
    $('b-like').onclick = () => {
      daLike();
      $('b-like').classList.remove('late');
      void $('b-like').offsetWidth;
      $('b-like').classList.add('late');
    };
    $('mapa').addEventListener('pointerdown', (e) => {
      const r = $('mapa').getBoundingClientRect();
      daLike(e.clientX - r.left, e.clientY - r.top);
    });
    $('b-mirar').onclick = () => { $('elige').hidden = true; };
    $('f-otra').onclick = () => { GP.sonido.activar(); empezar(); };

    const ponerSonido = (si) => {
      GP.sonido.poner(si);
      $('b-sonido').setAttribute('aria-pressed', si);
      memoria.poner('sonido', si);
    };
    $('b-sonido').onclick = () => { GP.sonido.activar(); ponerSonido(!GP.sonido.activo); };
    ponerSonido(memoria.leer('sonido', true));

    $('b-perfil').onclick = () => { $('nombre').value = yo.nombre; $(`publico-${publico.nivel}`).checked = true; $('ajustes').showModal(); };
    $('ajustes').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
    $('nombre').oninput = () => { yo.nombre = $('nombre').value.trim(); yo.version++; memoria.poner('nombre', yo.nombre); pintarBarra(); };
    $('archivo').onchange = () => { const f = $('archivo').files[0]; $('archivo').value = ''; if (f) leerFoto(f); };
    $('b-sinfoto').onclick = () => ponerFoto(null);
    $('publico').onchange = (e) => { publico.nivel = Number(e.target.value); memoria.poner('publico', publico.nivel); };
    $('b-reinicia').onclick = () => { $('ajustes').close(); empezar(); };
    new ResizeObserver(() => { if (listo) medir(); }).observe($('arena'));
  }

  // ---------- Arranque ----------
  async function arrancar(previo) {
    yo.nombre = previo?.nombre ?? memoria.leer('nombre', '');
    const suyo = previo?.pais ?? memoria.leer('pais', null);
    yo.favorito = GP.pais(suyo) ? suyo : null;
    publico = new GP.Publico({ nivel: lim(Number(memoria.leer('publico', 1)) || 0, 0, 2) });
    vista = new GP.Vista($('mapa'));
    vista.yo = yo;
    conectar();
    ponerFoto(memoria.leer('foto', null));
    $('texto').value = previo?.texto || '';
    window.claude?.hot?.snapshot(() => ({ nombre: yo.nombre, pais: yo.favorito, texto: $('texto').value }));

    const letras = document.fonts?.load('20px "Lilita One"').catch(() => {});
    await Promise.all([vista.cargar(), Promise.race([letras, new Promise((ok) => { setTimeout(ok, 1500); })])]);
    letras?.then(() => vista.sprites.clear()); // si la letra llegó tarde, se repintan los nombres
    empezar();
    GP.vista = vista;
    listo = true;
    antes = performance.now();
    requestAnimationFrame(cuadro);
  }
  if (window.claude?.hot?.ready) window.claude.hot.ready(arrancar); else arrancar(window.claude?.hot?.data);
})(globalThis.GP = globalThis.GP || {});
