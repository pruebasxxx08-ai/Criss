/* Países: bandera (SVG de 60x60 pensado para verse en una bola), colores de
   territorio y todas las formas en que la gente los escribe en el chat. */
(function (GP) {
  'use strict';

  // ---------- Piezas para dibujar banderas ----------
  const tiras = (texto, horizontal) => {
    const lista = texto.trim().split(/\s+/).map((x) => {
      const [color, peso] = x.split('*');
      return { color, peso: Number(peso || 1) };
    });
    const total = lista.reduce((s, x) => s + x.peso, 0);
    let pos = 0;
    return lista.map(({ color, peso }) => {
      const largo = (60 * peso) / total;
      const r = horizontal
        ? `<rect x="0" y="${pos}" width="60" height="${largo + 0.4}" fill="${color}"/>`
        : `<rect x="${pos}" y="0" width="${largo + 0.4}" height="60" fill="${color}"/>`;
      pos += largo;
      return r;
    }).join('');
  };
  const h = (t) => tiras(t, true);
  const v = (t) => tiras(t, false);
  const caja = (x, y, w, a, c) => `<rect x="${x}" y="${y}" width="${w}" height="${a}" fill="${c}"/>`;
  const circulo = (x, y, r, c, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${extra}/>`;
  const trazo = (d, c, g, extra = '') =>
    `<path d="${d}" fill="none" stroke="${c}" stroke-width="${g}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const forma = (d, c, extra = '') => `<path d="${d}" fill="${c}" ${extra}/>`;
  const estrella = (x, y, r, c, giro = 0) => {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = ((-90 + giro + i * 36) * Math.PI) / 180;
      const q = i % 2 ? r * 0.4 : r;
      d += `${i ? 'L' : 'M'}${(x + q * Math.cos(a)).toFixed(2)} ${(y + q * Math.sin(a)).toFixed(2)}`;
    }
    return forma(`${d}Z`, c);
  };
  const sol = (x, y, r, c, borde) => {
    let d = '';
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      d += `M${(x + Math.cos(a) * r * 1.2).toFixed(2)} ${(y + Math.sin(a) * r * 1.2).toFixed(2)}`
        + `L${(x + Math.cos(a) * r * 1.95).toFixed(2)} ${(y + Math.sin(a) * r * 1.95).toFixed(2)}`;
    }
    return trazo(d, c, r * 0.36) + circulo(x, y, r, c, `stroke="${borde}" stroke-width="${r * 0.18}"`);
  };
  const corona = (x, y, r, c) => trazo(`M${x - r} ${y}a${r} ${r} 0 0 0 ${2 * r} 0`, c, 2.2);

  const HOJA = 'M30 15l2.8 5.8 4.8-2.4-1.5 8.2 5.8-1.6-1.9 4 4.8 3.9-8.7 4.4 1 3.9-6.3-1V47h-1.6v-6.8l-6.3 1 1-3.9-8.7-4.4 4.8-3.9-1.9-4 5.8 1.6-1.5-8.2 4.8 2.4z';

  /* id | nombre | código | colores de territorio (por orden de preferencia) | cómo lo escriben | bandera */
  const PAISES = [
    ['mexico', 'México', 'MX', '#12a150 #c92a3a', 'mexico,mejico,mexicano,mexicana,mexicanos,mex',
      v('#006847 #fff #ce1126') + corona(30, 39, 6.4, '#3f7d3a')
      + forma('M26.6 40.5c-1.4-5.6 1.8-9 5.2-9 2.2 0 3.4 1.2 3.8 2.6l-2 .2c.9 3.2-.8 5.9-3 6.8z', '#8a5a2b')],
    ['colombia', 'Colombia', 'CO', '#ffd11a #1d4fb5', 'colombia,colombiano,colombiana,colombianos',
      h('#fcd116*2 #003893 #ce1126')],
    ['argentina', 'Argentina', 'AR', '#78c2f2 #f3b61f', 'argentina,argentino,argentinos,arg',
      h('#74acdf #fff #74acdf') + sol(30, 34.5, 3.6, '#f6b40e', '#a86a10')],
    ['peru', 'Perú', 'PE', '#e3263a #ff7a7a', 'peru,peruano,peruana,peruanos',
      v('#d91023 #fff #d91023')],
    ['chile', 'Chile', 'CL', '#2749b8 #d62839', 'chile,chileno,chilena,chilenos',
      caja(0, 0, 60, 30.3, '#fff') + caja(0, 30, 60, 30, '#d52b1e') + caja(0, 0, 27, 30, '#0039a6') + estrella(15.5, 17, 7, '#fff')],
    ['venezuela', 'Venezuela', 'VE', '#8e1b46 #f2c200', 'venezuela,venezolano,venezolana,venezolanos,vzla',
      h('#ffcc00 #00247d #cf142b')
      + Array.from({ length: 8 }, (_, i) => {
        const a = ((200 + i * 20) * Math.PI) / 180;
        return estrella(30 + 17 * Math.cos(a), 44 + 17 * Math.sin(a), 2.2, '#fff');
      }).join('')],
    ['brasil', 'Brasil', 'BR', '#9bd11f #0aa35a #ffe23d', 'brasil,brazil,brasileno,brasilena,brasileiro',
      caja(0, 0, 60, 60, '#009c3b') + forma('M30 7L55 30 30 53 5 30Z', '#ffdf00') + circulo(30, 31, 11.5, '#002776')
      + trazo('M19.6 29.6C26 27 35 29 40.4 35.4', '#fff', 2.4)],
    ['espana', 'España', 'ES', '#ff8a1f #c8102e', 'espana,espanol,espanola,espanoles',
      h('#aa151b #f1bf00*2 #aa151b')
      + forma('M14 28.5h10v7.4a5 5 0 0 1-10 0z', '#ad1519', 'stroke="#7a4a10" stroke-width="1"')
      + forma('M15 27.4l.6-3.4 1.8 1.7L19 23l1.6 2.7 1.8-1.7.6 3.4z', '#c98a12') + caja(18.4, 29, 1.2, 11, '#f1bf00')],
    ['ecuador', 'Ecuador', 'EC', '#f4a300 #2a6fd6', 'ecuador,ecuatoriano,ecuatoriana,ecuatorianos',
      h('#ffdd00*2 #034ea2 #ed1c24')
      + '<ellipse cx="30" cy="37" rx="5" ry="6.4" fill="#9fd3f0" stroke="#8a6d1b" stroke-width="1.4"/>'
      + forma('M26 40l3.6-5.4 4.4 5.4z', '#fff') + forma('M21 29.4c4-3 7-1 9 .2 2-1.2 5-3.2 9-.2-3.4.4-5.6 2.6-9 2.6s-5.6-2.2-9-2.6z', '#3b2a1a')],
    ['bolivia', 'Bolivia', 'BO', '#6cbf3a #e0b400 #c0392b', 'bolivia,boliviano,boliviana,bolivianos',
      h('#d52b1e #f9e300 #007934') + circulo(30, 35, 4.6, '#cfe6f5', 'stroke="#8a5a1b" stroke-width="1.5"') + forma('M26.5 37l3-4.5 4 4.5z', '#7d8a4a')],
    ['paraguay', 'Paraguay', 'PY', '#c4303b #3157c9', 'paraguay,paraguayo,paraguaya,paraguayos',
      h('#d52b1e #fff #0038a8') + circulo(30, 34, 4.8, '#fff', 'stroke="#2f7d3a" stroke-width="1.6"') + estrella(30, 34, 3, '#f0b323')],
    ['uruguay', 'Uruguay', 'UY', '#4aa3df #f7c948', 'uruguay,uruguayo,uruguaya,uruguayos',
      h('#fff #0038a8 #fff #0038a8 #fff #0038a8 #fff #0038a8 #fff') + caja(0, 0, 27, 33.3, '#fff') + sol(15.5, 18, 4.6, '#fcd116', '#8a5a10')],
    ['guatemala', 'Guatemala', 'GT', '#5fb0e8 #2f7fc4', 'guatemala,guatemalteco,guatemalteca,chapin',
      v('#4997d0 #fff #4997d0') + corona(30, 37, 5.6, '#4f8f3a') + caja(26.5, 34.5, 7, 4.6, '#f2e2b0') + trazo('M28 33.6c0-3 3-4.4 4.6-3', '#2f8f4a', 1.8)],
    ['honduras', 'Honduras', 'HN', '#17b9d6 #0e7fa3', 'honduras,hondureno,hondurena,catracho,catracha',
      h('#18c3df #fff #18c3df') + [[30, 34], [22, 31], [38, 31], [22, 37.5], [38, 37.5]].map(([x, y]) => estrella(x, y, 2.6, '#0fa6c2')).join('')],
    ['elsalvador', 'El Salvador', 'SV', '#2f62d0 #7fa6f0', 'el salvador,salvador,salvadoreno,salvadorena',
      h('#0f47af #fff #0f47af') + corona(30, 34, 5, '#3f8f3a') + forma('M30 28.5l4.4 7.5h-8.8z', '#f3c332', 'stroke="#a6761b" stroke-width=".8"')],
    ['nicaragua', 'Nicaragua', 'NI', '#4a8fe0 #1f5fb0', 'nicaragua,nicaraguense,nica',
      h('#0067c6 #fff #0067c6') + circulo(30, 34, 5.4, '#fff', 'stroke="#d3a529" stroke-width="1.3"') + forma('M30 30.4l3.6 6h-7.2z', '#4fb7d8', 'stroke="#b8322a" stroke-width=".7"')],
    ['costarica', 'Costa Rica', 'CR', '#d1335b #2b4aa8', 'costa rica,costarica,costarricense,tico,ticos',
      h('#002b7f #fff #ce1126*2 #fff #002b7f')],
    ['panama', 'Panamá', 'PA', '#e0455a #2f5fd0', 'panama,panameno,panamena,panamenos',
      caja(0, 0, 30.3, 30.3, '#fff') + caja(30, 0, 30, 30.3, '#d21034') + caja(0, 30, 30.3, 30, '#005293') + caja(30, 30, 30, 30, '#fff')
      + estrella(18, 18, 6, '#005293') + estrella(42, 43, 6, '#d21034')],
    ['cuba', 'Cuba', 'CU', '#2b5fc7 #cf2a3d', 'cuba,cubano,cubana,cubanos',
      h('#002a8f #fff #002a8f #fff #002a8f') + forma('M0 0L35 30 0 60Z', '#cf142b') + estrella(13, 30, 7, '#fff')],
    ['dominicana', 'Rep. Dominicana', 'DO', '#3a55c4 #d93a48', 'republica dominicana,rep dominicana,rd,dominicana,dominicano,dominicanos,quisqueya',
      caja(0, 0, 30, 30, '#002d62') + caja(30, 0, 30, 30, '#ce1126') + caja(0, 30, 30, 30, '#ce1126') + caja(30, 30, 30, 30, '#002d62')
      + caja(25, 0, 10, 60, '#fff') + caja(0, 27, 60, 10, '#fff') + corona(30, 32.5, 3.8, '#2f8f4a') + caja(28.2, 29.5, 3.6, 4.2, '#ce1126')],
    ['puertorico', 'Puerto Rico', 'PR', '#e2465a #4f8ff0', 'puerto rico,puertorico,puertorriqueno,puertorriquena,boricua',
      h('#ed0000 #fff #ed0000 #fff #ed0000') + forma('M0 0L35 30 0 60Z', '#0a4fc0') + estrella(13, 30, 7, '#fff')],
    ['haiti', 'Haití', 'HT', '#2a45b0 #d63a50', 'haiti,haitiano,haitiana,haitianos',
      h('#00209f #d21034') + caja(21, 29, 18, 13, '#fff') + trazo('M30 40v-6', '#7a4a1b', 1.5) + forma('M24.5 34.5c2-3.2 4-3.4 5.5-2 1.5-1.4 3.5-1.2 5.5 2-2-.8-4-.8-5.5 0-1.5-.8-3.5-.8-5.5 0z', '#2f8f3a')],
    ['eeuu', 'Estados Unidos', 'US', '#3b4fa0 #b22234', 'estados unidos,eeuu,ee uu,usa,eua,estadounidense,united states',
      h('#b22234 #fff #b22234 #fff #b22234 #fff #b22234 #fff #b22234') + caja(0, 0, 31, 26.7, '#3c3b6e')
      + [[9, 8], [17, 8], [25, 8], [13, 14], [21, 14], [9, 20], [17, 20], [25, 20]].map(([x, y]) => estrella(x, y, 2.5, '#fff')).join('')],
    ['canada', 'Canadá', 'CA', '#f0524a #a3202a', 'canada,canadiense,canadienses',
      v('#ff0000 #fff*2 #ff0000') + forma(HOJA, '#ff0000', 'transform="translate(0 4)"')],
    ['francia', 'Francia', 'FR', '#4666d8 #e8505a', 'francia,frances,francesa,france',
      v('#0055a4 #fff #ef4135')],
    ['italia', 'Italia', 'IT', '#1fa35c #d63a47', 'italia,italiano,italiana,italy',
      v('#009246 #fff #ce2b37')],
    ['alemania', 'Alemania', 'DE', '#3b4650 #e0b000', 'alemania,aleman,alemana,germany',
      h('#111 #dd0000 #ffce00')],
    ['portugal', 'Portugal', 'PT', '#167a4a #d4343f', 'portugal,portugues,portuguesa',
      v('#006600*2 #e42518*3') + circulo(24, 36, 7, '#ffe000', 'stroke="#b58a00" stroke-width="1.2"') + forma('M20.5 32.5h7v4.5a3.5 3.5 0 0 1-7 0z', '#fff', 'stroke="#d8000f" stroke-width="1.6"')],
    ['reinounido', 'Reino Unido', 'GB', '#31408f #c8324a', 'reino unido,inglaterra,ingles,inglesa,united kingdom,uk',
      caja(0, 0, 60, 60, '#012169') + trazo('M0 0L60 60M60 0L0 60', '#fff', 12) + trazo('M0 0L60 60M60 0L0 60', '#c8102e', 5)
      + caja(20, 0, 20, 60, '#fff') + caja(0, 20, 60, 20, '#fff') + caja(24, 0, 12, 60, '#c8102e') + caja(0, 24, 60, 12, '#c8102e')],
    ['japon', 'Japón', 'JP', '#f4f4f1 #d8304a', 'japon,japones,japonesa,japan',
      caja(0, 0, 60, 60, '#fff') + circulo(30, 33, 14, '#bc002d')],
    ['corea', 'Corea del Sur', 'KR', '#e8edf3 #cf3550', 'corea del sur,corea,coreano,coreana,korea',
      caja(0, 0, 60, 60, '#fff') + '<g transform="rotate(33 30 34)">' + circulo(30, 34, 12, '#0047a0')
      + forma('M18 34a12 12 0 0 1 24 0a6 6 0 0 1-12 0a6 6 0 0 0-12 0z', '#cd2e3a') + '</g>'
      + [[13, 17, -56], [47, 17, 56], [13, 50, 56], [47, 50, -56]].map(([x, y, g]) => `<g transform="translate(${x} ${y}) rotate(${g})">${caja(-4.5, -3.6, 9, 1.7, '#111')}${caja(-4.5, -0.9, 9, 1.7, '#111')}${caja(-4.5, 1.8, 9, 1.7, '#111')}</g>`).join('')],
    ['china', 'China', 'CN', '#e5352b #ffcf33', 'china,chino,chinos',
      caja(0, 0, 60, 60, '#de2910') + estrella(17, 20, 8, '#ffde00') + [[30, 11, 20], [35, 17, 45], [35, 25, 0], [30, 31, 20]].map(([x, y, g]) => estrella(x, y, 2.8, '#ffde00', g)).join('')],
    ['india', 'India', 'IN', '#ff9b3d #2a9d54', 'india,indio,hindu',
      h('#ff9933 #fff #138808') + circulo(30, 34, 5, 'none', 'stroke="#000080" stroke-width="1.3"') + trazo('M30 29v10M25 34h10M26.5 30.5l7 7M33.5 30.5l-7 7', '#000080', 0.7)],
    ['marruecos', 'Marruecos', 'MA', '#b4303a #1c7a4a', 'marruecos,marroqui,marroquies,morocco',
      caja(0, 0, 60, 60, '#c1272d') + trazo('M30 25.5l6.5 20-17-12.4h21l-17 12.4z', '#006233', 2.2)],
    ['guinea', 'Guinea Ecuatorial', 'GQ', '#3f9b55 #2f8fd6', 'guinea ecuatorial,guinea,ecuatoguineano,ecuatoguineana',
      h('#3e9a00 #fff #e32118') + forma('M0 0L17 30 0 60Z', '#0073ce') + corona(31, 33, 3.8, '#3f7d3a') + trazo('M31 37v-4', '#7a4a1b', 1.5)],
  ].map(([id, nombre, codigo, colores, alias, dibujo]) => ({
    id, nombre, codigo, colores: colores.split(' '), alias: alias.split(','),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 60 60">${dibujo}</svg>`,
  }));

  const PORID = Object.fromEntries(PAISES.map((p) => [p.id, p]));
  const PORCODIGO = Object.fromEntries(PAISES.map((p) => [p.codigo, p]));

  // ---------- Entender lo que escribe la gente ----------
  const limpiar = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();

  // Distancia de edición con letras cambiadas de lugar (para "mexcio", "argetina"...)
  function distancia(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 9;
    let ante = null;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const fila = [i];
      for (let j = 1; j <= b.length; j++) {
        const igual = a[i - 1] === b[j - 1] ? 0 : 1;
        fila[j] = Math.min(prev[j] + 1, fila[j - 1] + 1, prev[j - 1] + igual);
        if (ante && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          fila[j] = Math.min(fila[j], ante[j - 2] + 1);
        }
      }
      ante = prev;
      prev = fila;
    }
    return prev[b.length];
  }

  const ALIAS = PAISES.flatMap((p) => p.alias.map((a) => ({ a, p })))
    .sort((x, y) => y.a.length - x.a.length); // primero los más largos: "guinea ecuatorial" antes que "guinea"
  const NOCONFUNDIR = new Set(['espada', 'espalda', 'jabon', 'chiste', 'panal', 'pana', 'pero', 'perro', 'chica', 'chile verde']);

  /** Devuelve { pais, solo } o null. `solo` = el mensaje era únicamente el país. */
  function buscarPais(texto) {
    // Emoji de bandera: dos letras "regional indicator"
    const letras = [...String(texto)].map((c) => c.codePointAt(0) - 0x1f1e6);
    for (let i = 0; i < letras.length - 1; i++) {
      if (letras[i] >= 0 && letras[i] < 26 && letras[i + 1] >= 0 && letras[i + 1] < 26) {
        const p = PORCODIGO[String.fromCharCode(65 + letras[i], 65 + letras[i + 1])];
        if (p) return { pais: p, solo: limpiar(texto).split(' ').length < 3 };
      }
    }
    const t = limpiar(texto);
    if (!t) return null;
    const rodeado = ` ${t} `;
    for (const { a, p } of ALIAS) {
      if (rodeado.includes(` ${a} `)) {
        return { pais: p, solo: t === a || /^(me uno a|voy con|soy de|soy|cambio a|quiero|yo|viva|arriba|vamos) /.test(t) && t.endsWith(a) };
      }
    }
    if (PORCODIGO[t.toUpperCase()]) return { pais: PORCODIGO[t.toUpperCase()], solo: true };
    for (const palabra of t.split(' ')) {
      if (palabra.length < 5 || NOCONFUNDIR.has(palabra)) continue;
      const cerca = ALIAS.find(({ a }) => a.length >= 5 && !a.includes(' ') && distancia(palabra, a) <= 1);
      if (cerca) return { pais: cerca.p, solo: t === palabra };
    }
    return null;
  }

  // ---------- Color de territorio sin repetir ----------
  const RESERVA = ['#7c4dff', '#ff6fa8', '#14b8a6', '#8a5a33', '#d14fd6', '#3b4650', '#ff8a1f', '#9bd11f', '#e3263a', '#2749b8', '#ffd11a', '#12a150', '#78c2f2', '#8e1b46'];
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  function lejania(a, b) {
    const [r1, g1, b1] = rgb(a);
    const [r2, g2, b2] = rgb(b);
    const m = (r1 + r2) / 2;
    return Math.sqrt((2 + m / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - m) / 256) * (b1 - b2) ** 2);
  }
  /** Elige para un país el primer color que se distinga bien de los ya usados. */
  function colorLibre(pais, usados) {
    const ocupados = [...usados, '#f3dca8'];
    const separacion = (c) => Math.min(...ocupados.map((u) => lejania(c, u)));
    const opciones = [...pais.colores, ...RESERVA];
    return opciones.find((c) => separacion(c) > 118)
      || opciones.reduce((m, c) => (separacion(c) > separacion(m) ? c : m));
  }

  GP.PAISES = PAISES;
  GP.pais = (id) => PORID[id];
  GP.buscarPais = buscarPais;
  GP.colorLibre = colorLibre;
  GP.rgb = rgb;
})(globalThis.GP = globalThis.GP || {});
