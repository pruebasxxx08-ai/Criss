// Original pixel-art sprites (ASCII grids). '.' = empty. Palette entries may carry glow.

export const C = {
  ink: '#1b0a2a', pink: '#ff3d7f', pinkL: '#ff9cc2', red: '#ff2e4c', redD: '#a3123a', white: '#fff6f0',
  yellow: '#ffd23f', orange: '#ff8a1f', orangeD: '#d9480f', purple: '#8b5cf6', purpleL: '#c4a7ff', purpleD: '#4c1d95',
  cyan: '#38e8ff', blue: '#3b82f6', blueD: '#1e3a8a', green: '#3ddc84', greenD: '#1f8a4c', gray: '#b8bdd1', grayD: '#5b6275',
  black: '#17111f', brown: '#8b5a2b', brownD: '#5c3a1a', cream: '#ffe9c7',
};

export const HEART = {
  rows: [
    '..PPP.....PPP..',
    '.PWWPP...PPPPP.',
    'PWWPPPP.PPPPPPP',
    'PWPPPPPPPPPPPPP',
    'PPPPPPPPPPPPPPP',
    'PPPPPPPPPPPPPPd',
    '.PPPPPPPPPPPPd.',
    '..PPPPPPPPPPd..',
    '...PPPPPPPPd...',
    '....PPPPPPd....',
    '.....PPPPd.....',
    '......PPd......',
    '.......d.......',
  ],
  pal: { P: { c: '#ff2e6e', g: 0.18 }, W: { c: '#ffd6e4', g: 0.5 }, d: { c: '#c2185b', g: 0.1 } },
};
export const heartColored = (main, shade, hi = '#ffffff') => ({ rows: HEART.rows, pal: { P: { c: main, g: 0.15 }, W: { c: hi, g: 0.45 }, d: { c: shade, g: 0.08 } } });

export const BOMB = {
  rows: [
    '...........Y.....',
    '..........YWY....',
    '...........Y.....',
    '..........n......',
    '.........nN......',
    '........NN.......',
    '.......SSSS......',
    '......SssssS.....',
    '....KKKKKKKKK....',
    '...KKKKKKKKKKK...',
    '..KKvvKKKKKKKKK..',
    '.KKvvKKKKKKKKKKK.',
    '.KKvKKKKPKPKKKKK.',
    '.KKKKKKKPPPKKKKK.',
    '.KKKKKKKKPKKKKKK.',
    '.KKKKKKKKKKKKKKK.',
    '..KKKKKKKKKKKKK..',
    '...KKKKKKKKKKK...',
    '....KKKKKKKKK....',
    '......KKKKK......',
  ],
  pal: {
    K: '#2c2245', v: { c: '#9d8cff', g: 0.2 }, S: '#a0a7b8', s: '#6b7280', n: '#e0b977', N: '#9c7342',
    Y: { c: '#ffd23f', g: 1.6 }, W: { c: '#ffffff', g: 2.2 }, P: { c: '#ff3d7f', g: 0.9 },
  },
};

export const PIN = {
  rows: [
    '...SSSSS...',
    '..SS...SS..',
    '.SS.....SS.',
    '.S.......S.',
    '.S.......S.',
    '.SS.....SS.',
    '..SS...SS..',
    '...SSSSS...',
    '.....S.....',
    '.....S.....',
    '....SSS....',
    '....S.S....',
    '....S.S....',
    '....S.S....',
  ],
  pal: { S: { c: '#e6e9f2', g: 0.25 } },
};

export const LIPS = {
  rows: [
    '...RRR....RRR...',
    '..RRRRR..RRRRR..',
    '.RRWRRRRRRRRRRR.',
    'RRRRRRRRRRRRRRRR',
    '.rrrrrrrrrrrrrr.',
    '..RRRRRRRRRRRR..',
    '...RRWRRRRRRR...',
    '.....RRRRRR.....',
  ],
  pal: { R: { c: '#ff2e63', g: 0.15 }, r: '#6e0a2a', W: { c: '#ffc2d4', g: 0.5 } },
};

export const SUN = {
  rows: [
    '.....YYYYYYY.....',
    '...YYYYYYYYYYY...',
    '..YYYYYYYYYYYYY..',
    '.YYYYYYYYYYYYYYY.',
    '.YYYKKYYYYYKKYYY.',
    'YYYYKKYYYYYKKYYYY',
    'YYYYYYYYYYYYYYYYY',
    'YYYYYYYYYYYYYYYYY',
    'YYPPYYYYYYYYYPPYY',
    'YYYYKYYYYYYYKYYYY',
    '.YYYYKKKKKKKYYYY.',
    '.YYYYYKKKKKYYYYY.',
    '..YYYYYYYYYYYYY..',
    '...YYYYYYYYYYY...',
    '.....YYYYYYY.....',
  ],
  pal: { Y: { c: '#ffd23f', g: 0.55 }, K: '#4a2410', P: { c: '#ff7aa8', g: 0.3 } },
};

export const CLOUD = {
  rows: [
    '......WWWW..........',
    '....WWWWWWWW..WWW...',
    '..WWWWWWWWWWWWWWWW..',
    '.WWWWWWWWWWWWWWWWWW.',
    'WWWWWWWWWWWWWWWWWWWW',
    'wwwwwwwwwwwwwwwwwwww',
    '.wwwwwwwwwwwwwwwwww.',
  ],
  pal: { W: '#ffffff', w: '#e3dcff' },
};

export const MOUSE = {
  rows: [
    '..SSS.........SSS..',
    '.SpppS..KKK..SpppS.',
    '.SpppS.KKKKK.SpppS.',
    '.SpppSKKKKKKKSpppS.',
    '..SSSSRRRRRRRSSSS..',
    '...SSSSSSSSSSSSS...',
    '..SSSSSSSSSSSSSSS..',
    '..SSSKWSSSSSKWSSS..',
    '..SSSKKSSSSSKKSSS..',
    '.wSSSSSSSSSSSSSSSw.',
    'w.SSSSSSSpSSSSSSS.w',
    '.wSSSSSSpppSSSSSSw.',
    '...SSSSSSSSSSSSS...',
    '....SSSSSSSSSSS....',
    '......SSSSSSS......',
    '.......KKKKK.......',
    '......KRRRRRK......',
    '.......KKKKK.......',
  ],
  pal: { S: '#c3c8dc', p: '#ff9cc2', K: '#1c1424', R: { c: '#ff2e4c', g: 0.3 }, W: { c: '#ffffff', g: 0.6 }, w: '#ffffff' },
};

export const LANTERN = {
  rows: [
    '...YYY...',
    '..KKKKK..',
    '.RRRRRRR.',
    'RRrRRRrRR',
    'RRRRRRRRR',
    'RRrRRRrRR',
    'RRRRRRRRR',
    'RRrRRRrRR',
    '.RRRRRRR.',
    '..KKKKK..',
    '...YYY...',
    '....Y....',
    '....Y....',
  ],
  pal: { R: { c: '#ff4a3b', g: 0.9 }, r: { c: '#c1121f', g: 0.5 }, K: '#2b1a1a', Y: { c: '#ffcf40', g: 0.6 } },
};

export const GOOFY = {
  rows: [
    '.......YYYYYYY.......',
    '.....YYYYYYYYYYY.....',
    '....YYYYYYYYYYYYY....',
    '...YYYYYYYYYYYYYYY...',
    '..YYYKKKKYYYYKKKKYY..',
    '.YYYKWWWKYYYKWWWWKYY.',
    '.YYYKWKWKYYYKWWKWKYY.',
    'YYYYKWWWKYYYKWWWWKYYY',
    'YYYYYKKKYYYYYKKKKYYYY',
    'YYYYYYYYYYYYYYYYYYYYY',
    'YPPPYYYYYYYYYYYYYPPPY',
    'YPPPYYYYYYYYYYYYYPPPY',
    'YYYYYKYYYYYYYYYKYYYYY',
    '.YYYYYKKKKKKKKKYYYYY.',
    '.YYYYYYKKKKKKKYYYYYY.',
    '..YYYYYYKRRRKYYYYYY..',
    '...YYYYYYRRRYYYYYY...',
    '....YYYYYYRYYYYYY....',
    '.....YYYYYYYYYYY.....',
    '.......YYYYYYY.......',
  ],
  pal: { Y: { c: '#ffd23f', g: 0.25 }, K: '#3b1d0f', W: '#ffffff', P: { c: '#ff6fa3', g: 0.35 }, R: { c: '#ff3d6e', g: 0.3 } },
};

export const APPLE = {
  rows: [
    '.....n.....',
    '....nG.....',
    '...GG......',
    '..RRR.RRR..',
    '.RWRRRRRRR.',
    'RWRRRRRRRRR',
    'RRRRRRRRRRR',
    'RRRRRRRRRRR',
    'RRRRRRRRRRr',
    '.RRRRRRRRr.',
    '..RRR.RRr..',
  ],
  pal: { R: { c: '#ff2e4c', g: 0.15 }, r: '#a3123a', W: { c: '#ffd0d8', g: 0.4 }, G: '#3ddc84', n: '#5c3a1a' },
};

export const STAR = {
  rows: [
    '....Y....',
    '....Y....',
    '...YYY...',
    'YYYYYYYYY',
    '.YYYYYYY.',
    '..YYYYY..',
    '..YY.YY..',
    '.YY...YY.',
  ],
  pal: { Y: { c: '#ffd23f', g: 0.8 } },
};

export const SPARKLE = {
  rows: [
    '...W...',
    '...W...',
    '..WWW..',
    'WWWWWWW',
    '..WWW..',
    '...W...',
    '...W...',
  ],
  pal: { W: { c: '#ffffff', g: 1.4 } },
};

export const FLOWER = {
  rows: [
    '....PPP....',
    '...PPPPP...',
    '.PP.PPP.PP.',
    'PPPPYYYPPPP',
    'PPPYYYYYPPP',
    '.PPYYYYYPP.',
    'PPPYYYYYPPP',
    'PPPPYYYPPPP',
    '.PP.PPP.PP.',
    '...PPPPP...',
    '....PPP....',
    '.....G.....',
    '....GG.....',
    '.....G.GG..',
    '.....GG....',
    '.....G.....',
  ],
  pal: { P: { c: '#ff7ab6', g: 0.35 }, Y: { c: '#ffd23f', g: 0.7 }, G: '#3ddc84' },
};

export const SNOWFLAKE = {
  rows: [
    '....W....',
    '.W..W..W.',
    '..W.W.W..',
    '...WWW...',
    'WWWWWWWWW',
    '...WWW...',
    '..W.W.W..',
    '.W..W..W.',
    '....W....',
  ],
  pal: { W: { c: '#e8f6ff', g: 0.7 } },
};

export const PINE = {
  rows: [
    '......W......',
    '.....WGW.....',
    '....GGGGG....',
    '...WWGGGWW...',
    '....GGGGG....',
    '...GGGGGGG...',
    '..WWWGGGWWW..',
    '...GGGGGGG...',
    '..GGGGGGGGG..',
    '.WWWWGGGWWWW.',
    '..GGGGGGGGG..',
    '.GGGGGGGGGGG.',
    'GGGGGGGGGGGGG',
    '.....nnn.....',
    '.....nnn.....',
  ],
  pal: { G: '#1f8a6a', W: { c: '#f2fbff', g: 0.15 }, n: '#5c3a1a' },
};

export const CHAINSAW = {
  rows: [
    '..........SSSSSSSSSSSSSS..',
    '.OOOOOO..SKSKSKSKSKSKSKSS.',
    'OOOOOOOOOSSSSSSSSSSSSSSSSS',
    'OOWWOOOOOSSSSSSSSSSSSSSSSS',
    'OOOOOOOOOSKSKSKSKSKSKSKSS.',
    '.OOOOOO..SSSSSSSSSSSSSS...',
    '..K..K....................',
    '.KKKKKK...................',
  ],
  pal: { O: { c: '#ff8a1f', g: 0.25 }, W: { c: '#ffd9a8', g: 0.4 }, S: { c: '#d5dae6', g: 0.15 }, K: '#3a3f4b' },
};

export const DROP = { // sweat / rain drop
  rows: ['..W..', '.WWW.', 'WWWWW', 'WWWWW', '.WWW.'],
  pal: { W: { c: '#9fdcff', g: 0.4 } },
};

export const MUSIC = {
  rows: [
    '...WWWWW',
    '...W...W',
    '...W...W',
    '...W...W',
    '.WWW.WWW',
    'WWWWWWWW',
    '.WW..WW.',
  ],
  pal: { W: { c: '#ffffff', g: 0.8 } },
};

// ---------------------------------------------------------------- procedural sprites
export function circleSprite(r, fill, opts = {}) {
  const rows = [];
  const pal = { F: fill, H: opts.hi || fill, D: opts.shade || fill, B: opts.border || fill, c: opts.crater || fill };
  for (let y = -r; y <= r; y++) {
    let s = '';
    for (let x = -r; x <= r; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d > r + 0.3) { s += '.'; continue; }
      if (opts.border && d > r - 0.9) { s += 'B'; continue; }
      if (opts.craters && opts.craters.some(([cx, cy, cr]) => (x - cx) ** 2 + (y - cy) ** 2 <= cr * cr)) { s += 'c'; continue; }
      if (opts.hi && x + y < -r * 0.9 && d < r * 0.85) { s += 'H'; continue; }
      if (opts.shade && x + y > r * 0.8) { s += 'D'; continue; }
      s += 'F';
    }
    rows.push(s);
  }
  return { rows, pal };
}

export function octagonSprite(r, fill, border) {
  const rows = [];
  for (let y = -r; y <= r; y++) {
    let s = '';
    for (let x = -r; x <= r; x++) {
      const inside = Math.abs(x) <= r && Math.abs(y) <= r && Math.abs(x) + Math.abs(y) <= r * 1.42;
      const inner = Math.abs(x) <= r - 1.5 && Math.abs(y) <= r - 1.5 && Math.abs(x) + Math.abs(y) <= r * 1.42 - 2.1;
      s += !inside ? '.' : inner ? 'F' : 'B';
    }
    rows.push(s);
  }
  return { rows, pal: { F: fill, B: border } };
}

export function rectSprite(w, h, fill, border) {
  const rows = [];
  for (let y = 0; y < h; y++) {
    let s = '';
    for (let x = 0; x < w; x++) s += border && (x === 0 || y === 0 || x === w - 1 || y === h - 1) ? 'B' : 'F';
    rows.push(s);
  }
  return { rows, pal: { F: fill, B: border || fill } };
}

/** split a sprite in two along a zig-zag crack (for the broken heart) */
export function splitSprite(sprite, crackX) {
  const L = [], R = [];
  sprite.rows.forEach((row, y) => {
    const cx = crackX + ((y % 4) < 2 ? (y % 2) : -(y % 2));
    let l = '', r = '';
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (x < cx) { l += ch; r += '.'; } else if (x > cx) { l += '.'; r += ch; } else { l += '.'; r += '.'; }
    }
    L.push(l); R.push(r);
  });
  return [{ rows: L, pal: sprite.pal }, { rows: R, pal: sprite.pal }];
}
