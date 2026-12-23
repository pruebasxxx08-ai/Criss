/* Regalos: qué hace cada uno y sus dibujos (SVG propios, 120x120).
   `monedas` son precios aproximados para la prueba: TikTok los cambia por región. */
(function (GP) {
  'use strict';

  const T = '#1b2430'; // tinta de todos los contornos
  const svg = (dibujo, w = 120, a = 120, vista = `0 0 ${w} ${a}`) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 3}" height="${a * 3}" viewBox="${vista}">`
    + `<g stroke-linejoin="round" stroke-linecap="round">${dibujo}</g></svg>`;
  const linea = (d, c, g) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${g}"/>`;
  const plano = (d, c) => `<path d="${d}" fill="${c}"/>`;
  const tinta = (d, c, g = 4) => `<path d="${d}" fill="${c}" stroke="${T}" stroke-width="${g}"/>`;

  /** Contorno ondulado (melena, glaseado): n lóbulos entre radio a y b. */
  function lobulos(cx, cy, n, a, b, giro = 0) {
    let d = '';
    for (let i = 0; i <= n; i++) {
      const ang = giro + (i / n) * Math.PI * 2;
      const med = giro + ((i - 0.5) / n) * Math.PI * 2;
      const x = cx + Math.cos(ang) * a;
      const y = cy + Math.sin(ang) * a;
      if (!i) d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      else d += `Q${(cx + Math.cos(med) * b).toFixed(1)} ${(cy + Math.sin(med) * b).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return `${d}Z`;
  }

  // ---------- Dibujos ----------
  const ARTE = {};

  ARTE.petalo = svg(
    tinta('M60 108C22 86 14 48 34 22c10-8 20-6 26 4 6-10 16-12 26-4 20 26 12 64-26 86z', '#f0304c', 5)
    + plano('M60 100C36 82 26 52 38 30c6-6 14-4 19 6 4 20 5 42 3 64z', '#ff6b80')
    + linea('M60 44c2 16 2 30 0 46', '#a90f2c', 4));

  ARTE.rosa = svg(
    linea('M60 66c2 16 0 34-5 48', T, 11) + linea('M60 66c2 16 0 34-5 48', '#2f9a4b', 5)
    + tinta('M59 94c8-16 24-20 36-14-4 16-20 24-37 18z', '#43b862') + linea('M62 95c8-6 16-9 25-11', '#1f7a39', 2.5)
    + tinta('M57 104c-6-15-20-20-32-15 3 15 17 23 32 19z', '#36a554') + linea('M54 104c-7-6-13-9-21-11', '#1f7a39', 2.5)
    + tinta('M40 62c2 12 10 18 20 18s18-6 20-18l-20 8z', '#2f9a4b')
    + tinta('M60 72C32 72 18 50 24 26c9 1 15 5 18 10C44 20 52 10 60 6c9 5 16 14 18 28 4-5 10-8 18-9 6 26-8 47-36 47z', '#e2203f')
    + plano('M60 69C38 68 25 52 27 31c6 2 10 6 13 11 2 11 8 21 20 27z', '#b8102f')
    + tinta('M60 70C42 64 38 46 42 35c8 8 27 9 36-1 5 15-1 30-18 36z', '#ff4560', 3.5)
    + tinta('M45 30c0-10 8-17 16-17 9 0 15 7 14 15-1 10-13 14-21 11-6-2-9-5-9-9z', '#f22e4c', 3.5)
    + linea('M53 30c0-6 5-9 9-9 5 0 8 4 7 8-1 5-7 6-10 3-2-2-1-5 2-5', '#8f0b25', 3)
    + linea('M31 38c1 10 5 17 11 22', '#ff8b9c', 3));

  ARTE.cono = svg( // cono boca abajo, para que caiga como gorrito
    '<clipPath id="k"><path d="M60 6L30 76c18 9 42 9 60 0z"/></clipPath>' + plano('M60 6L30 76c18 9 42 9 60 0z', '#e8a24a')
    + `<g clip-path="url(#k)">${linea('M52 26l28 34M44 44l30 34M70 24L38 60M79 44L48 78M36 62l14 17M86 66L72 80', '#b8701f', 3)}</g>`
    + plano('M60 10L76 78c5-1 9-2 12-3z', 'rgba(110,50,0,.22)')
    + linea('M60 6L30 76c18 9 42 9 60 0z', T, 4));

  ARTE.helado = svg(
    '<clipPath id="k"><path d="M60 116L32 62h56z"/></clipPath>' + plano('M60 116L32 62h56z', '#e8a24a')
    + `<g clip-path="url(#k)">${linea('M30 62l46 46M50 58l46 46M88 60L42 106M70 58L24 104', '#b8701f', 2.6)}</g>`
    + linea('M60 116L32 62h56z', T, 4)
    + tinta('M26 58c-6-14 6-26 16-24 0-16 38-16 38 0 12-2 22 12 14 24 2 8-8 11-12 5-3 8-13 8-16 1-3 9-14 9-16-1-3 7-12 7-14 0-4 4-10 1-10-5z', '#ff9cc2')
    + plano('M30 56c-3-9 4-18 13-17 2-6 7-10 13-11-8 8-12 19-11 30-5 5-12 4-15-2z', '#ffc4db')
    + tinta('M42 33c-2-14 8-22 18-22s21 8 18 22c-6 7-10 1-14 4-4 4-8 3-11 0-4-2-7 2-11-4z', '#fff3df')
    + tinta('M52 13a9 9 0 1 1 17 0c-2 7-15 7-17 0z', '#e2203f', 3.5) + linea('M61 5c2-4 6-5 10-4', T, 3)
    + `<circle cx="57" cy="9" r="2.4" fill="#fff"/>`
    + linea('M46 45l5 3M70 48l5-3M60 54l1 5M84 50l-3 5', '#6b3fd1', 3.4), 120, 120, '-3 -5 126 126');

  ARTE.perfume = svg(
    tinta('M30 58c0-7 5-12 12-12h36c7 0 12 5 12 12v44c0 6-5 10-11 10H41c-6 0-11-4-11-10z', '#f3e6ff')
    + plano('M34 70c9-5 17 4 26 0s18-5 26 0v31c0 4-3 7-7 7H41c-4 0-7-3-7-7z', '#c07bf0')
    + plano('M34 70c9-5 17 4 26 0s18-5 26 0v6c-9-5-17 4-26 0s-17-4-26 0z', '#dba6ff')
    + `<rect x="44" y="76" width="32" height="20" rx="4" fill="#fff" stroke="${T}" stroke-width="3"/>`
    + plano('M60 92c-8-5-9-12-4-13 2 0 3 1 4 3 1-2 2-3 4-3 5 1 4 8-4 13z', '#ff4d7d')
    + linea('M38 56v12', '#fff', 5)
    + tinta('M48 34h24v12H48z', '#f2c14b') + tinta('M52 20h16v14H52z', '#ffd978')
    + tinta('M50 10h22a4 4 0 0 1 4 4v6H46v-6a4 4 0 0 1 4-4z', '#ff6f9f')
    + tinta('M76 15h8v6h-8z', '#f2c14b', 3));

  const CHISPAS = [[60, 22, 20], [82, 28, -40], [97, 46, 60], [98, 68, 10], [86, 88, -30], [66, 98, 70], [44, 96, 15], [26, 82, -50], [21, 60, 35], [26, 38, -10], [42, 26, 60], [74, 40, 80], [40, 74, 30], [78, 78, 0], [38, 50, -70]];
  const COLORES = ['#fff', '#ffd23f', '#43c6e8', '#8be04e', '#7c4dff'];
  ARTE.dona = svg(
    '<g fill-rule="evenodd">'
    + tinta('M60 5a55 55 0 1 1 0 110A55 55 0 1 1 60 5zM60 45a15 15 0 1 0 0 30 15 15 0 1 0 0-30z', '#d98f45')
    + plano('M60 9a51 51 0 0 1 50 60C98 98 82 108 60 111a51 51 0 0 0 0-102z', 'rgba(120,55,0,.18)')
    + `<path d="${lobulos(60, 60, 11, 44, 54)}${lobulos(60, 60, 8, 20, 15)}" fill="#ff6fae" stroke="#c93a7c" stroke-width="3"/>`
    + '</g>'
    + linea('M26 42c6-13 17-20 31-21', '#ffc1dc', 6)
    + CHISPAS.map(([x, y, g], i) => `<rect x="${x - 5.5}" y="${y - 2.4}" width="11" height="4.8" rx="2.4" fill="${COLORES[i % 5]}" transform="rotate(${g} ${x} ${y})"/>`).join(''));

  ARTE.gorra = svg(
    tinta('M20 74c-4-32 14-52 42-52s44 18 42 48z', '#e8322f')
    + plano('M62 25c24 0 39 16 39 43l-22 3c2-20-4-36-17-46z', '#b81d22')
    + linea('M62 24c-14 12-19 28-18 49M62 24c13 11 18 26 17 47', T, 2.6)
    + tinta('M16 78c12-12 60-16 90-8 9 3 13 11 10 19-24-9-66-8-92-1-7 1-11-5-8-10z', '#2b4fc9')
    + linea('M27 80c24-6 52-7 78-2', '#7fa0ff', 3.5)
    + `<circle cx="62" cy="22" r="5" fill="#ffd23f" stroke="${T}" stroke-width="3"/>`
    + `<circle cx="61" cy="52" r="13" fill="#fff" stroke="${T}" stroke-width="3"/>`
    + plano('M61 42.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z', '#ffb700')
    + linea('M27 62c1-12 6-20 14-26', '#ff8f85', 4));

  ARTE.confeti = svg(
    tinta('M12 108l24-62c14 4 32 22 38 38z', '#ffd23f')
    + '<g>' + plano('M29 64c9 5 21 17 26 27l-15 6c-5-7-11-13-18-18z', '#ff4f6d') + plano('M18 92c4 3 8 7 11 11l-17 5z', '#ff4f6d') + '</g>'
    + linea('M12 108l24-62c14 4 32 22 38 38z', T, 4)
    + `<ellipse cx="55" cy="65" rx="27" ry="9" transform="rotate(45 55 65)" fill="#7c4dff" stroke="${T}" stroke-width="4"/>`
    + linea('M58 58c0-14 14-14 12-28s10-16 14-20', '#43c6e8', 5) + linea('M66 66c14-2 12-16 26-12s16-6 22-6', '#8be04e', 5)
    + '<rect x="42" y="18" width="11" height="11" fill="#ff4f6d" transform="rotate(20 47 23)"/>'
    + '<rect x="92" y="20" width="12" height="12" fill="#ffd23f" transform="rotate(40 98 26)"/>'
    + '<rect x="84" y="76" width="11" height="11" fill="#ff4f6d" transform="rotate(-20 89 81)"/>'
    + '<circle cx="104" cy="66" r="5.5" fill="#7c4dff"/><circle cx="60" cy="16" r="5" fill="#ff9a2e"/><circle cx="80" cy="44" r="4.5" fill="#ff9a2e"/>');

  ARTE.billete = svg(
    `<rect x="4" y="4" width="92" height="46" rx="5" fill="#58c776" stroke="${T}" stroke-width="5"/>`
    + `<rect x="12" y="12" width="76" height="30" rx="3" fill="#a9ecb7"/><circle cx="50" cy="27" r="13" fill="#2f9a52"/>`
    + linea('M55 21c-3-3-10-2-10 2 0 5 10 3 10 8 0 4-8 4-11 1M50 17v20', '#eafff0', 3.2), 100, 54);

  ARTE.dinero = svg(
    tinta('M92 40l24-8 3 22-26 4z', '#58c776') + linea('M100 44l12-3', '#dfffe6', 4)
    + tinta('M30 74l22-2-4 36c-1 5-6 8-11 7l-9-1c-5-1-7-5-6-10z', '#e2333f') + plano('M43 74l8-1-4 35c-1 3-3 5-6 5z', '#ab1b2b')
    + linea('M56 74c0 12 14 12 15 1', T, 9) + linea('M56 74c0 12 14 12 15 1', '#ffc62e', 3.5)
    + tinta('M14 42c0-6 4-10 10-10h62c6 0 10 4 10 10v22c0 6-4 10-10 10H24c-6 0-10-4-10-10z', '#ff4f5e')
    + plano('M17 60h76v4c0 4-3 7-7 7H24c-4 0-7-3-7-7z', '#c92c40') + linea('M24 40h40', '#ffb3b3', 5)
    + tinta('M28 14h42v18H28z', '#58c776') + linea('M28 20h42M28 26h42', T, 2.5)
    + `<circle cx="52" cy="53" r="14" fill="#ffd23f" stroke="${T}" stroke-width="3.5"/>`
    + linea('M58 46c-3-4-12-3-12 3 0 5 12 3 12 9 0 5-9 6-12 2M52 41v24', '#8a5200', 3.5));

  ARTE.galaxia = svg(
    `<circle cx="60" cy="60" r="54" fill="#23125c" stroke="${T}" stroke-width="4"/>`
    + plano('M60 9a51 51 0 0 1 36 87C108 60 92 26 60 9z', '#3a1f8c')
    + '<g transform="rotate(-24 60 60)">'
    + '<ellipse cx="60" cy="60" rx="43" ry="19" fill="#5a35c9"/><ellipse cx="60" cy="60" rx="32" ry="13" fill="#9d5cf0"/>'
    + linea('M22 66c6 14 50 17 66 1 8-10-6-19-26-18', '#ff8ad8', 5.5) + linea('M98 54C92 40 48 37 32 53c-8 10 6 19 26 18', '#7fe3ff', 5.5)
    + '<ellipse cx="60" cy="60" rx="15" ry="8" fill="#fff6c9"/></g>'
    + [[28, 30, 3], [90, 28, 2.6], [96, 84, 3], [30, 92, 2.4], [60, 18, 2], [18, 60, 2], [74, 100, 2.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`).join('')
    + plano('M84 40l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', '#fff'));

  const COHETE = tinta('M40 70L20 92v18l24-10z', '#e8322f') + tinta('M80 70l20 22v18l-24-10z', '#b81d22')
    + tinta('M48 100h24l4 11H44z', '#5b6675')
    + tinta('M60 4c20 18 27 48 21 97H39C33 52 40 22 60 4z', '#f7f9fb')
    + plano('M62 8c16 18 22 46 17 91H66c6-40 5-68-4-91z', '#c9d4df')
    + tinta('M60 4c9 8 15 19 18 32H42C45 23 51 12 60 4z', '#e8322f') + plano('M62 8c6 7 11 16 14 26h-9c0-10-2-18-5-26z', '#b81d22')
    + `<circle cx="60" cy="56" r="12" fill="#43c6e8" stroke="${T}" stroke-width="4"/><path d="M52 55a8 8 0 0 1 8-7" fill="none" stroke="#fff" stroke-width="3.5"/>`
    + linea('M43 84h34', '#e8322f', 5) + linea('M48 26c2-5 4-8 7-11', '#ff9b8f', 3.5);
  ARTE.nave = svg(COHETE, 120, 116);
  ARTE.cohete = svg(
    `<g transform="translate(18 -6) rotate(28 60 60) scale(.86)">${tinta('M46 112c-4 14 6 20 14 32 8-12 18-18 14-32z', '#ff9a2e')}${plano('M53 112c-2 8 3 13 7 20 4-7 9-12 7-20z', '#fff1a8')}${COHETE}</g>`, 120, 120, '2 -10 122 132');

  const MELENA = (g) => `<path d="${lobulos(60, 62, 15, 46, 66)}" fill="#a8480f" stroke="${T}" stroke-width="${g}"/>`
    + `<path d="${lobulos(60, 62, 13, 38, 54, 0.2)}" fill="#e27a1d"/>`;
  const CARA = `<circle cx="33" cy="33" r="11" fill="#f5b041" stroke="${T}" stroke-width="4"/><circle cx="33" cy="34" r="5" fill="#8a3d12"/>`
    + `<circle cx="87" cy="33" r="11" fill="#f5b041" stroke="${T}" stroke-width="4"/><circle cx="87" cy="34" r="5" fill="#8a3d12"/>`;
  ARTE.leon = svg(MELENA(4) + CARA
    + tinta('M60 26c22 0 34 14 33 34-1 22-16 36-33 36S28 82 27 60c-1-20 11-34 33-34z', '#fbc150')
    + plano('M62 28c19 1 29 14 28 32-1 20-14 33-28 34 12-14 16-44 0-66z', '#eda22f')
    + linea('M39 47l14 5M81 47l-14 5', T, 5)
    + `<ellipse cx="46" cy="59" rx="6" ry="7" fill="#fff" stroke="${T}" stroke-width="3"/><circle cx="47.5" cy="60" r="3.4" fill="${T}"/>`
    + `<ellipse cx="74" cy="59" rx="6" ry="7" fill="#fff" stroke="${T}" stroke-width="3"/><circle cx="72.5" cy="60" r="3.4" fill="${T}"/>`
    + tinta('M60 74c-6-6-20-1-19 9 1 9 13 11 19 4 6 7 18 5 19-4 1-10-13-15-19-9z', '#fff3d6', 3.5)
    + tinta('M52 67h16c1 5-4 10-8 10s-9-5-8-10z', '#6b2413', 3) + linea('M60 77v9', T, 3.5)
    + linea('M36 79l-12-2M36 85l-11 3M84 79l12-2M84 85l11 3', T, 2.4), 120, 120, '-6 -4 132 132');

  ARTE.rugido = svg(MELENA(4) + CARA
    + tinta('M60 24c23 0 35 14 34 36-1 28-16 48-34 48S27 88 26 60c-1-22 11-36 34-36z', '#fbc150')
    + plano('M62 26c20 1 30 14 29 34-1 25-14 44-28 46 12-18 16-56-1-80z', '#eda22f')
    + linea('M35 39l18 10M85 39l-18 10', T, 6)
    + linea('M38 54c5-4 11-3 15 1M82 54c-5-4-11-3-15 1', T, 5)
    + tinta('M60 64c14 0 27 5 26 16-1 15-12 24-26 24S35 95 34 80c-1-11 12-16 26-16z', '#fff3d6')
    + tinta('M60 72c12 0 20 3 20 11 0 11-9 18-20 18s-20-7-20-18c0-8 8-11 20-11z', '#7a0f1f')
    + plano('M46 95c3-8 25-8 28 0-4 4-9 5-14 5s-10-1-14-5z', '#ff6b80')
    + plano('M43 76l6 13 5-15zM77 76l-6 13-5-15z', '#fff') + plano('M49 98l4-8 4 9zM71 98l-4-8-4 9z', '#fff')
    + tinta('M50 60h20c1 6-5 12-10 12s-11-6-10-12z', '#6b2413', 3.5), 120, 120, '-6 -4 132 132');

  ARTE.melena = svg( // aro para la bola gigante (hueco al centro)
    `<g fill-rule="evenodd"><path d="${lobulos(100, 100, 17, 78, 108)}M100 42a58 58 0 1 0 0 116 58 58 0 1 0 0-116z" fill="#a8480f" stroke="${T}" stroke-width="5"/>`
    + `<path d="${lobulos(100, 100, 15, 70, 90, 0.2)}M100 42a58 58 0 1 0 0 116 58 58 0 1 0 0-116z" fill="#e27a1d"/></g>`
    + linea('M100 30v-14M135 40l8-12M65 40l-8-12M160 65l12-8M40 65l-12-8M170 100h14M30 100H16M160 135l12 8M40 135l-12 8M135 160l8 12M65 160l-8 12M100 170v14', '#8a380a', 4), 200, 200);
  ARTE.oreja = svg(tinta('M8 34C4 12 18 4 28 6s20 12 16 30z', '#f5b041', 4) + plano('M16 32c-2-12 6-17 11-16s12 7 10 16z', '#8a3d12'), 52, 42);

  ARTE.lentes = svg(
    tinta('M4 12h112v8l-6 2c-1 18-10 26-24 26S64 40 62 24h-4c-2 16-10 24-24 24S11 40 10 22l-6-2z', '#10151c', 4)
    + plano('M18 20l16 0-14 18c-3-5-3-11-2-18zM70 20h16L72 38c-3-5-3-11-2-18z', 'rgba(255,255,255,.38)'), 120, 54);

  ARTE.casco = svg(
    tinta('M10 60C8 26 30 10 60 10s52 16 50 50z', '#66783f', 6) + plano('M66 14c26 2 40 18 40 42H84c0-18-6-32-18-42z', '#4c5b2d')
    + tinta('M4 58h112c3 0 4 3 3 6-1 4-4 6-8 6H9c-4 0-7-2-8-6-1-3 0-6 3-6z', '#7d9150', 6) + linea('M28 40c3-9 9-14 18-17', '#a9bd78', 6), 120, 76);

  ARTE.moneda = svg(
    `<circle cx="60" cy="60" r="52" fill="#ffc62e" stroke="#9a6100" stroke-width="8"/><circle cx="60" cy="60" r="36" fill="#ffdb6b" stroke="#e09a00" stroke-width="5"/>`
    + plano('M60 34l8 17.2 18.8 2.3-13.8 13 3.5 18.6L60 76l-16.5 9.1L47 66.5l-13.8-13L52 51.2z', '#9a6100'));

  ARTE.corona = svg(
    tinta('M8 62L4 18l26 20L50 6l20 32 26-20-4 44z', '#ffcf2e', 5) + plano('M52 12l18 30 22-17-3 34H58z', '#f2a900')
    + `<circle cx="4" cy="18" r="5" fill="#ff4f6d" stroke="${T}" stroke-width="3"/><circle cx="50" cy="6" r="5" fill="#ff4f6d" stroke="${T}" stroke-width="3"/><circle cx="96" cy="18" r="5" fill="#ff4f6d" stroke="${T}" stroke-width="3"/>`
    + linea('M12 54h76', '#fff2b0', 4), 104, 70, '-3 -2 106 70');

  ARTE.corazon = svg(
    tinta('M60 106C18 78 6 54 14 34 22 14 48 14 60 36c12-22 38-22 46-2 8 20-4 44-46 72z', '#ff3f5e', 6)
    + linea('M27 50c-2-11 4-20 14-22', '#ffb3c0', 8));

  ARTE.aleta = svg(
    tinta('M6 56C22 50 34 26 62 6c-2 18 2 36 22 50z', '#54708a', 5) + plano('M60 12c-2 16 2 30 18 42H50C54 40 56 26 60 12z', '#3d566d'), 90, 60);

  // ---------- Qué hace cada regalo ----------
  /* grande: pide el centro de la pantalla (nombre y foto), van de uno en uno. */
  const REGALOS = [
    { id: 'rosa', nombre: 'Rosa', monedas: 1, efecto: '+10 soldados', fondo: '#ffd3da' },
    { id: 'helado', nombre: 'Helado', monedas: 5, efecto: '+15 de vida', fondo: '#ffe3c2' },
    { id: 'perfume', nombre: 'Perfume', monedas: 20, efecto: 'Roba soldados', fondo: '#ecd6ff' },
    { id: 'dona', nombre: 'Dona', monedas: 30, efecto: 'Rueda y pinta', fondo: '#ffcfe5' },
    { id: 'gorra', nombre: 'Gorra', monedas: 99, efecto: 'Escudo 15 s', fondo: '#cfe0ff' },
    { id: 'confeti', nombre: 'Confeti', monedas: 100, efecto: 'Roba terreno', fondo: '#fff0a8' },
    { id: 'dinero', nombre: 'Pistola de dinero', corto: 'Pistola', monedas: 500, efecto: '40 billetazos', fondo: '#c5f2cf' },
    { id: 'galaxia', nombre: 'Galaxia', monedas: 1000, efecto: 'Traga rivales', fondo: '#d6ccff', grande: true },
    { id: 'cohete', nombre: 'Cohete', monedas: 20000, efecto: 'Bomba al rival', fondo: '#ffd8c4', grande: true },
    { id: 'leon', nombre: 'León', monedas: 29999, efecto: 'Bola gigante', fondo: '#ffdf9c', grande: true },
  ];

  GP.ARTE = ARTE;
  GP.REGALOS = REGALOS;
  GP.regalo = (id) => REGALOS.find((r) => r.id === id);
  GP.TINTA = T;
  GP.uriSVG = (s) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
})(globalThis.GP = globalThis.GP || {});
