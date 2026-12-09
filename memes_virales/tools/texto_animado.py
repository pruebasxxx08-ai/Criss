#!/usr/bin/env python3
"""Texto animado para el compositor (estilo "navidad" y rótulos de cómic).

Lo usa tools/composite.py cuando el meme.json trae:
  "subtitulos": {"estilo": "navidad", ...}   -> letra palabra por palabra con animación por estilo de línea:
        "lento"  : las palabras aparecen suaves (fundido + subida), serif cursiva con brillo
        "grande" : una palabra enorme dorada con brillo, entra rebotando y tiembla (p. ej. "YOU")
        "pop"    : palabras en mayúsculas que revientan (escala 1.6 -> 1) y la palabra activa resalta
  "rotulos": [ {"t0","t1","texto","estilo": "comic"|"ola", "y", "tam", "rot"} ]   -> letreros sobre la escena
  "cabecera": {"deco": "navidad", ...}   -> gorro de Santa en la primera línea y foquitos que parpadean
Cada palabra de "letra" es [tiempo, texto, sílabas, (fin_sostenido), ([tiempos de sílabas])].
"""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FONT_FILES = {
    'sans': '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
    'sans_b': '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
    'serif_b': '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',
    'serif_bi': '/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf',
    'display': '/usr/share/fonts/opentype/inter/InterDisplay-Black.otf',
    'display_i': '/usr/share/fonts/opentype/inter/InterDisplay-BlackItalic.otf',
}
_fcache = {}


def fnt(kind, size):
    k = (kind, int(round(size)))
    if k not in _fcache:
        _fcache[k] = ImageFont.truetype(FONT_FILES[kind], k[1])
    return _fcache[k]


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def smooth(a, b, x):
    if b == a:
        return 1.0 if x >= b else 0.0
    u = clamp((x - a) / (b - a))
    return u * u * (3 - 2 * u)


def out_back(x, s=1.9):
    x = clamp(x) - 1
    return 1 + (s + 1) * x ** 3 + s * x ** 2


def out_cubic(x):
    x = clamp(x)
    return 1 - (1 - x) ** 3


def lerp(a, b, k):
    return a + (b - a) * k


def _alpha_lut(a):
    a = clamp(a)
    return [int(v * a) for v in range(256)]


def with_alpha(im, a):
    """Copia de un sprite RGBA con su alfa multiplicado por a (0..1)."""
    if a >= 0.999:
        return im
    out = im.copy()
    out.putalpha(im.getchannel('A').point(_alpha_lut(a)))
    return out


def paste(base, spr, x, y):
    """alpha_composite en (x, y) recortando lo que se salga del cuadro."""
    x, y = int(round(x)), int(round(y))
    W, H = base.size
    w, h = spr.size
    sx0, sy0 = max(0, -x), max(0, -y)
    dx0, dy0 = max(0, x), max(0, y)
    sx1, sy1 = min(w, W - x), min(h, H - y)
    if sx1 <= sx0 or sy1 <= sy0:
        return
    if (sx0, sy0, sx1, sy1) != (0, 0, w, h):
        spr = spr.crop((sx0, sy0, sx1, sy1))
    base.alpha_composite(spr, dest=(dx0, dy0))


def place(base, spr, anchor, cx, cy, scale=1.0, alpha=1.0, rot=0.0):
    """Dibuja spr con su punto anchor (en px del sprite) en (cx, cy), escalado y rotado alrededor del ancla."""
    if alpha <= 0.003 or scale <= 0.01:
        return
    ax, ay = anchor
    if abs(scale - 1) > 0.004:
        w, h = spr.size
        nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
        spr = spr.resize((nw, nh), Image.BICUBIC)
        ax, ay = ax * nw / w, ay * nh / h
    if abs(rot) > 0.05:
        w, h = spr.size
        # rota alrededor del ancla: centra el ancla en un lienzo, rota y vuelve a calcular el ancla
        side = int(2 * max(ax, w - ax, ay, h - ay)) + 4
        can = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        can.paste(spr, (int(side / 2 - ax), int(side / 2 - ay)))
        spr = can.rotate(rot, resample=Image.BICUBIC)
        ax = ay = side / 2
    paste(base, with_alpha(spr, alpha), cx - ax, cy - ay)


def text_sprite(text, font, fill, stroke=0, stroke_fill=(20, 12, 8), shadow=(0, 0, 0, 170), shadow_off=(0, 6),
                shadow_blur=6, glow=None):
    """Sprite RGBA de un texto con contorno, sombra y brillo. Devuelve (sprite, ancla, avance).
    El ancla es el centro horizontal del avance y la mitad de la altura de las mayúsculas (sobre la línea base)."""
    tmp = ImageDraw.Draw(Image.new('L', (4, 4)))
    adv = tmp.textlength(text, font=font)
    asc, desc = font.getmetrics()
    pad = int(max(stroke + 4, shadow_blur * 3 + max(abs(shadow_off[0]), abs(shadow_off[1])), (glow[1] * 2.5 if glow else 0)) + 8)
    w, h = int(adv + 2 * pad + stroke * 2), int(asc + desc + 2 * pad)
    org = (pad + stroke, pad + asc)  # punto de la línea base donde empieza el texto
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))

    def mask(dx=0, dy=0):
        m = Image.new('L', (w, h), 0)
        ImageDraw.Draw(m).text((org[0] + dx, org[1] + dy), text, font=font, fill=255, anchor='ls', stroke_width=stroke)
        return m

    if glow:
        col, rad, strength = glow
        g = mask().filter(ImageFilter.GaussianBlur(rad))
        gl = Image.new('RGBA', (w, h), tuple(col) + (0,))
        gl.putalpha(g.point([min(255, int(v * strength)) for v in range(256)]))
        layer = Image.alpha_composite(layer, gl)
    if shadow:
        s = mask(*shadow_off).filter(ImageFilter.GaussianBlur(shadow_blur))
        sh = Image.new('RGBA', (w, h), tuple(shadow[:3]) + (0,))
        sh.putalpha(s.point([int(v * shadow[3] / 255) for v in range(256)]))
        layer = Image.alpha_composite(layer, sh)
    ImageDraw.Draw(layer).text(org, text, font=font, fill=tuple(fill) + (255,), anchor='ls', stroke_width=stroke,
                               stroke_fill=tuple(stroke_fill) + (255,))
    cap = font.getbbox('H', anchor='ls')  # (x0, y0<0, x1, 0)
    anchor = (org[0] + adv / 2, org[1] + cap[1] * 0.5)
    return layer, anchor, adv


# ------------------------------------------------------------------------------------------ letra
STYLE = {
    'lento': dict(font='serif_bi', size=88, stroke=3, y=0.63, upper=False, glow=(10, 0.55)),
    'grande': dict(font='serif_b', size=250, stroke=6, y=0.70, upper=True, glow=(24, 1.35)),
    'pop': dict(font='display', size=104, stroke=9, y=0.69, upper=True, glow=(9, 0.5)),
}


def star_sprite(r=34, color=(255, 236, 170)):
    """Destello de 4 puntas con halo (RGBA)."""
    S = r * 4
    m = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(m)
    c = S / 2
    d.polygon([(c, c - r), (c + r * 0.16, c), (c, c + r), (c - r * 0.16, c)], fill=255)
    d.polygon([(c - r, c), (c, c - r * 0.16), (c + r, c), (c, c + r * 0.16)], fill=255)
    halo = Image.new('L', (S, S), 0)
    ImageDraw.Draw(halo).ellipse((c - r * 0.45, c - r * 0.45, c + r * 0.45, c + r * 0.45), fill=255)
    halo = halo.filter(ImageFilter.GaussianBlur(r * 0.35))
    a = Image.fromarray(np.maximum(np.asarray(m), (np.asarray(halo) * 0.8).astype(np.uint8)))
    im = Image.new('RGBA', (S, S), tuple(color) + (0,))
    im.putalpha(a)
    return im, (c, c)


class SubsNavidad:
    def __init__(self, cfg, W, H):
        sc = cfg.get('subtitulos', {})
        self.colors = {k: tuple(v) for k, v in sc.get('colores', {}).items()}
        self.lines = cfg.get('letra', [])
        self.W, self.H = W, H
        self.margin = sc.get('margen', 64)
        # "posiciones": tramos de tiempo donde la letra se mueve a otra altura (p. ej. para no tapar un pizarrón):
        # {"t0", "t1", "dy" (fracción de la escena, + = abajo), "fi"/"fo" (fundido de entrada/salida en s),
        #  "desde"/"hasta" (desplazamiento extra al entrar/salir, para acompañar un paneo)}
        self.tramos = sc.get('posiciones', [])
        self.star, self.star_anc = star_sprite()
        self.lay = []
        for L in self.lines:
            if L.get('estilo', 'pop') == 'pop':
                # en trozos cortos (como los subtítulos de TikTok): "trozos": [3, 4] = palabras por trozo
                n = len(L['palabras'])
                sizes = L.get('trozos') or [3] * ((n + 2) // 3)
                i = 0
                for k, m in enumerate(sizes):
                    part = L['palabras'][i:i + m]
                    if not part:
                        break
                    i += m
                    fin = L['palabras'][i][0] if i < n else L['fin']
                    self.lay.append(self._layout(dict(L, palabras=part, fin=fin), last_chunk=(i >= n)))
            else:
                self.lay.append(self._layout(L))

    def _layout(self, L, last_chunk=True):
        st = STYLE[L.get('estilo', 'pop')]
        color = self.colors.get(L.get('color'), (255, 255, 255))
        words = [(w[1].upper() if st['upper'] else w[1]) for w in L['palabras']]
        size = L.get('tam', st['size'])
        maxw = self.W - 2 * self.margin
        for _ in range(6):
            f = fnt(st['font'], size)
            tmp = ImageDraw.Draw(Image.new('L', (4, 4)))
            advs = [tmp.textlength(t, font=f) for t in words]
            sp = tmp.textlength(' ', font=f) * 1.05 + st['stroke'] * 2 + size * 0.2
            rows = [list(range(len(words)))]
            rw = lambda r: sum(advs[i] for i in r) + sp * (len(r) - 1)
            if rw(rows[0]) > maxw and len(words) > 1:
                best = None
                for k in range(1, len(words)):
                    a, b = list(range(k)), list(range(k, len(words)))
                    m = max(rw(a), rw(b))
                    if best is None or m < best[0]:
                        best = (m, [a, b])
                rows = best[1]
            widest = max(rw(r) for r in rows)
            if widest <= maxw:
                break
            size *= maxw / widest * 0.98
        f = fnt(st['font'], size)
        lh = size * 1.12
        cy0 = self.H * L.get('y', st['y']) - (len(rows) - 1) * lh / 2
        out = []
        for ri, r in enumerate(rows):
            x = (self.W - rw(r)) / 2
            for i in r:
                gl = st['glow']
                spr, anc, adv = text_sprite(words[i], f, color, stroke=st['stroke'],
                                            stroke_fill=(70, 30, 0) if L.get('estilo') == 'grande' else (22, 12, 10),
                                            shadow=(0, 0, 0, 175), shadow_off=(0, int(size * 0.06)), shadow_blur=max(4, int(size * 0.05)),
                                            glow=(color, gl[0], gl[1]) if gl else None)
                out.append(dict(spr=spr, anc=anc, cx=x + adv / 2, cy=cy0 + ri * lh, w=L['palabras'][i]))
                x += adv + sp
        return dict(style=L.get('estilo', 'pop'), words=out, fin=L['fin'], t0=L['palabras'][0][0], last=last_chunk)

    def placements(self, t):
        """Lista de (alpha, desplazamiento_y_en_px) con que se dibuja la letra en el tiempo t."""
        for P in self.tramos:
            if P['t0'] <= t < P['t1']:
                fi, fo = P.get('fi', 0), P.get('fo', 0)
                ui = smooth(P['t0'], P['t0'] + fi, t) if fi else 1.0
                uo = smooth(P['t1'] - fo, P['t1'], t) if fo else 0.0
                dy = P.get('dy', 0) + P.get('desde', 0) * (1 - out_cubic(ui)) + P.get('hasta', 0) * uo * uo
                return [(ui * (1 - uo), dy * self.H)]
        return [(1.0, 0.0)]

    def draw(self, img, t):
        for ga, gy in self.placements(t):
            if ga > 0.004:
                self._draw(img, t, ga, gy)

    def _draw(self, img, t, ga=1.0, gy=0.0):
        for li, D in enumerate(self.lay):
            if not (D['t0'] - 0.01 <= t < D['fin']):
                continue
            # salida: al final de la línea se desvanece; entre trozos el cambio es seco (corte al siguiente trozo)
            ex = smooth(D['fin'] - (0.28 if D['style'] == 'grande' else 0.16), D['fin'], t) if D['last'] else smooth(D['fin'] - 0.04, D['fin'], t)
            shown = [w for w in D['words'] if w['w'][0] <= t]
            for k, W in enumerate(shown):
                wd = W['w']
                age = t - wd[0]
                last = (k == len(shown) - 1)
                hold_end = wd[3] if len(wd) > 3 else None
                s, a, dx, dy, rot = 1.0, 1.0, 0.0, 0.0, 0.0
                if D['style'] == 'lento':
                    u = out_cubic(age / 0.5)
                    a = smooth(0, 0.38, age)
                    dy = 22 * (1 - u)
                    s = 0.93 + 0.07 * u
                    if hold_end and t < hold_end:  # nota sostenida: respira
                        s *= 1 + 0.018 * math.sin(age * 4.2)
                elif D['style'] == 'grande':
                    s = 0.3 + 0.7 * out_back(age / 0.3, 2.4)
                    a = smooth(0, 0.06, age)
                    sh = max(0.0, 1 - age / 1.25)
                    dx = 9 * sh * math.sin(age * 93)
                    dy = 6 * sh * math.cos(age * 71)
                    rot = 2.5 * sh * math.sin(age * 57)
                    s *= 1 + 0.035 * math.sin(age * 5.0) * smooth(0.3, 0.8, age)
                else:  # pop
                    s = lerp(1.32, 1.0, out_back(age / 0.2, 2.2))
                    a = smooth(0, 0.05, age)
                    dy = -12 * (1 - out_cubic(age / 0.2))
                    nxt = shown[k + 1]['w'][0] if k + 1 < len(shown) else None
                    act = 1.0 if last else max(0.0, 1 - (t - nxt) / 0.15)
                    s *= 1 + 0.07 * act
                    a *= 0.86 + 0.14 * act
                    if len(wd) > 4:  # golpecito en cada sílaba
                        for ts in wd[4]:
                            if t >= ts:
                                s *= 1 + 0.08 * math.exp(-(t - ts) * 14)
                s *= 1 - 0.1 * ex
                a *= (1 - ex) * ga
                dy += gy
                place(img, W['spr'], W['anc'], W['cx'] + dx, W['cy'] + dy, s, a, rot)
                if D['style'] == 'grande':  # destellos que titilan alrededor de la palabra
                    hw = W['spr'].width * 0.36
                    for j in range(12):
                        ph = j * 2.399
                        ang = ph * 1.7
                        rx, ry = hw + 30 + 40 * ((j * 37) % 7) / 7, 120 + 50 * ((j * 53) % 5) / 5
                        tw = max(0.0, math.sin(age * 4.4 + ph)) ** 2
                        if tw < 0.03:
                            continue
                        sx = W['cx'] + math.cos(ang + age * 0.25) * rx
                        sy = W['cy'] + gy + math.sin(ang + age * 0.25) * ry * 0.75
                        place(img, self.star, self.star_anc, sx, sy, (0.45 + 0.6 * tw) * (0.6 + 0.4 * ((j * 31) % 3) / 2),
                              a * tw * smooth(0.15, 0.5, age), age * 40 * (1 if j % 2 else -1))


# ------------------------------------------------------------------------------------------ rótulos
def starburst(w, h, n=18, inner=0.68, seed=3, fill=(255, 76, 48), outline=(15, 8, 8), ow=8):
    rng = np.random.default_rng(seed)
    pts = []
    for i in range(n * 2):
        a = math.pi * i / n
        r = 1.0 if i % 2 == 0 else inner * (0.9 + 0.2 * rng.random())
        r *= 0.92 + 0.08 * rng.random()
        pts.append((w / 2 + math.cos(a) * r * (w / 2 - ow), h / 2 + math.sin(a) * r * (h / 2 - ow)))
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon(pts, fill=tuple(fill) + (255,), outline=tuple(outline) + (255,), width=ow)
    return im


class Rotulos:
    def __init__(self, cfg, W, H):
        self.W, self.H = W, H
        self.items = []
        for R in cfg.get('rotulos', []):
            est = R.get('estilo', 'comic')
            size = R.get('tam', 140)
            if est == 'comic':
                f = fnt('display_i', size)
                spr, anc, adv = text_sprite(R['texto'], f, R.get('color', (255, 228, 60)), stroke=int(size * 0.075),
                                            stroke_fill=(20, 10, 10), shadow=(0, 0, 0, 200), shadow_off=(6, 10), shadow_blur=5)
                bw, bh = int(adv * 1.6), int(size * 2.7)
                burst = starburst(bw, bh, seed=R.get('semilla', 3), fill=tuple(R.get('fondo', (255, 76, 48))))
                can = Image.new('RGBA', (max(bw, spr.width), max(bh, spr.height)), (0, 0, 0, 0))
                cx, cy = can.width / 2, can.height / 2
                can.alpha_composite(burst, dest=(int(cx - bw / 2), int(cy - bh / 2)))
                paste(can, spr, cx - anc[0], cy - anc[1] - size * 0.02)
                self.items.append(dict(R=R, kind='comic', spr=can, anc=(cx, cy)))
            else:  # 'ola': letras que rebotan una por una, colores alternados
                f = fnt('display', size)
                cols = [tuple(c) for c in R.get('colores', [(235, 40, 45), (40, 175, 75), (255, 210, 60)])]
                tmp = ImageDraw.Draw(Image.new('L', (4, 4)))
                total = tmp.textlength(R['texto'], font=f)
                maxw = W - 2 * 50
                if total > maxw:
                    f = fnt('display', size * maxw / total)
                    total = tmp.textlength(R['texto'], font=f)
                x = (W - total) / 2
                letters = []
                ci = 0
                for i, ch in enumerate(R['texto']):
                    adv = tmp.textlength(ch, font=f)
                    if ch.strip():
                        spr, anc, _ = text_sprite(ch, f, cols[ci % len(cols)], stroke=int(f.size * 0.08), stroke_fill=(255, 255, 255),
                                                  shadow=(40, 0, 0, 200), shadow_off=(0, 8), shadow_blur=5)
                        letters.append(dict(spr=spr, anc=anc, cx=x + adv / 2, i=len(letters)))
                        ci += 1
                    x += adv
                self.items.append(dict(R=R, kind='ola', letters=letters))

    def draw(self, img, t):
        for it in self.items:
            R = it['R']
            t0, t1 = R['t0'], R['t1']
            if not (t0 <= t < t1):
                continue
            age = t - t0
            ex = smooth(t1 - 0.18, t1, t)
            cy = self.H * R.get('y', 0.15)
            if it['kind'] == 'comic':
                s = 0.2 + 0.8 * out_back(age / 0.16, 2.6)
                sh = max(0.0, 1 - age / 0.9)
                dx, dy = 10 * sh * math.sin(age * 88), 8 * sh * math.cos(age * 67)
                rot = R.get('rot', -6) + 3 * math.sin(age * 9)
                s *= (1 + 0.04 * math.sin(age * 22) * sh) * (1 + 0.15 * ex)
                place(img, it['spr'], it['anc'], self.W / 2 + dx, cy + dy, s, 1 - ex, rot)
            else:
                for L in it['letters']:
                    la = age - L['i'] * 0.04
                    if la <= 0:
                        continue
                    s = out_back(la / 0.22, 2.4) * (1 - 0.2 * ex)
                    bounce = -abs(math.sin(t * 7.85 - L['i'] * 0.55)) * 16 * smooth(0.2, 0.5, la)
                    place(img, L['spr'], L['anc'], L['cx'], cy + bounce, s, (1 - ex) * smooth(0, 0.05, la), 4 * math.sin(t * 6 + L['i']) * smooth(0.2, 0.5, la))


# ------------------------------------------------------------------------------------------ cabecera
def santa_hat(w):
    """Gorrito de Santa (RGBA), w de ancho; la base (borde blanco) abajo."""
    h = int(w * 1.05)
    im = Image.new('RGBA', (w * 2, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    base_y = h * 0.78
    # cuerpo rojo doblado hacia la derecha
    body = [(w * 0.06, base_y), (w * 0.34, h * 0.2), (w * 0.62, h * 0.08), (w * 1.02, h * 0.18), (w * 1.24, h * 0.42),
            (w * 1.1, h * 0.38), (w * 0.86, h * 0.3), (w * 0.8, h * 0.5), (w * 0.94, base_y)]
    d.polygon(body, fill=(206, 24, 36, 255), outline=(120, 10, 18, 255), width=3)
    d.polygon([(w * 0.62, h * 0.1), (w * 1.0, h * 0.2), (w * 0.84, h * 0.3), (w * 0.7, h * 0.36)], fill=(160, 14, 26, 255))
    d.rounded_rectangle((0, base_y - h * 0.08, w, base_y + h * 0.16), radius=int(h * 0.11), fill=(250, 250, 248, 255),
                        outline=(200, 200, 205, 255), width=2)
    r = w * 0.13
    d.ellipse((w * 1.22 - r, h * 0.42 - r, w * 1.22 + r, h * 0.42 + r), fill=(252, 252, 250, 255), outline=(200, 200, 205, 255), width=2)
    return im


class HeaderNavidad:
    """Cabecera con gorrito de Santa en la primera palabra y una tira de foquitos que parpadean con la música."""

    def __init__(self, base, cfg):
        self.base = base.convert('RGBA')
        hc = cfg['cabecera']
        W, H = self.base.size
        g = cfg.get('golpes', {})
        self.bell = g.get('timbre')
        self.sil = g.get('silencio')
        self.beat0 = g.get('primer_tiempo_fuerte', 0)
        self.beat = 60.0 / g.get('bpm', 120)
        self.drums = g.get('bateria')
        self.end = g.get('remate')
        # gorro sobre la primera letra
        ln = hc['lineas'][0]
        f = fnt('sans_b' if ln.get('negrita') else 'sans', ln.get('tam', 58))
        nb = f.getbbox(ln['texto'][0])
        x0 = ln.get('x', 36)
        nw = nb[2] - nb[0]
        go = hc.get('gorro', {})  # ajustes opcionales: tam (× ancho de la letra), giro, dx, alto (fracción del gorro sobre la letra)
        hat = santa_hat(int(nw * go.get('tam', 1.55))).rotate(go.get('giro', 17), resample=Image.BICUBIC, expand=True)
        paste(self.base, hat, x0 + nb[0] - nw * go.get('dx', 0.62), max(0, ln['y'] + nb[1] - hat.height * go.get('alto', 0.62)))
        # cable de foquitos
        d = ImageDraw.Draw(self.base)
        self.wy = H - 60
        n = 15
        xs = np.linspace(-10, W + 10, n + 1)
        self.bulbs = []
        pts = []
        cols = [(255, 60, 60), (60, 220, 90), (255, 205, 60), (70, 140, 255), (255, 140, 40)]
        for i in range(n):
            xa, xb = xs[i], xs[i + 1]
            for k in range(13):
                u = k / 12
                pts.append((xa + (xb - xa) * u, self.wy + 16 * math.sin(math.pi * u)))
            xm = (xa + xb) / 2
            self.bulbs.append(dict(x=xm, y=self.wy + 16 + 3, c=cols[i % len(cols)], i=i))
        d.line(pts, fill=(28, 60, 34, 255), width=4)
        self.glows = {}
        for b in self.bulbs:
            c = b['c']
            # foco: casquillo + vidrio (versión apagada en la base)
            d.rectangle((b['x'] - 5, b['y'] - 3, b['x'] + 5, b['y'] + 6), fill=(40, 46, 40, 255))
            d.ellipse((b['x'] - 9, b['y'] + 3, b['x'] + 9, b['y'] + 31), fill=tuple(int(v * 0.45) for v in c) + (255,))
            if c not in self.glows:
                gs = 120
                gl = Image.new('RGBA', (gs, gs), (0, 0, 0, 0))
                m = Image.new('L', (gs, gs), 0)
                ImageDraw.Draw(m).ellipse((gs / 2 - 14, gs / 2 - 18, gs / 2 + 14, gs / 2 + 18), fill=255)
                m = m.filter(ImageFilter.GaussianBlur(13))
                gl = Image.new('RGBA', (gs, gs), tuple(min(255, int(v * 0.6 + 100)) for v in c) + (0,))
                gl.putalpha(m.point([min(255, int(v * 1.6)) for v in range(256)]))
                core = Image.new('RGBA', (gs, gs), (0, 0, 0, 0))
                ImageDraw.Draw(core).ellipse((gs / 2 - 9, gs / 2 - 14, gs / 2 + 9, gs / 2 + 14),
                                             fill=tuple(min(255, int(v * 0.5 + 128)) for v in c) + (255,))
                self.glows[c] = Image.alpha_composite(gl, core)
        self.cache = {}

    def level(self, b, t):
        i = b['i']
        lv = 0.55 + 0.3 * math.sin(t * 2.6 + i * 1.7)  # brillo suave
        if self.drums and t >= self.drums:
            ph = ((t - self.beat0) / self.beat) % 2.0
            grp = 0 if i % 2 == 0 else 1
            lv = 0.35 + 0.65 * math.exp(-((ph - grp) % 2.0) * 3.2)  # alternan al ritmo
        elif self.beat0 and t >= self.beat0 - 0.4:
            lv = 0.5 + 0.5 * math.exp(-(((t - self.beat0) / self.beat) % 1.0) * 4)
        if self.sil and self.sil[0] <= t < self.sil[1]:
            lv *= 0.15  # silencio: todo se apaga
        if self.bell and self.bell <= t < self.bell + 1.1:
            lv = max(lv, 1.0 if int((t - self.bell) * 16) % 2 == 0 else 0.4)
        if self.end and t >= self.end:
            lv = 1.0
        return clamp(lv)

    def frame(self, t):
        im = self.base.copy()
        for b in self.bulbs:
            lv = round(self.level(b, t) * 20) / 20
            if lv <= 0.02:
                continue
            key = (b['c'], lv)
            if key not in self.cache:
                self.cache[key] = with_alpha(self.glows[b['c']], lv)
            g = self.cache[key]
            paste(im, g, b['x'] - g.width / 2, b['y'] + 17 - g.height / 2)
        return im.convert('RGB')
