"""La Gran Guerra del Queso (1742) - video 2D vertical, sin voz.
Historia inventada. Genera guerra_del_queso.mp4 (1080x1920, 30 fps)."""
import math, random, subprocess, wave, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 30
HERE = os.path.dirname(os.path.abspath(__file__))
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
OUT = (35, 22, 18)
BLUE, RED = (50, 110, 220), (220, 60, 50)
SKIN = (255, 214, 170)
YEL = (255, 214, 40)
_fc = {}

def F(s):
    s = max(8, int(s))
    if s not in _fc:
        _fc[s] = ImageFont.truetype(FONT, s)
    return _fc[s]

def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def back(t):
    t = clamp(t); c1 = 1.9; c3 = c1 + 1
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2
def smooth(t): t = clamp(t); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- helpers
def caption(d, text, lt, y, size=66, fill=(255, 255, 255), delay=0.0, stroke=(0, 0, 0)):
    if lt < delay: return
    s = back((lt - delay) / 0.35)
    fs = size * max(0.2, s)
    d.multiline_text((W / 2, y), text, font=F(fs), anchor="ma", align="center", fill=fill,
                     stroke_width=max(3, int(fs / 8)), stroke_fill=stroke, spacing=int(fs * 0.18))

def gradient(top, bot):
    a = np.linspace(0, 1, H)[:, None, None]
    arr = (np.array(top)[None, None, :] * (1 - a) + np.array(bot)[None, None, :] * a)
    arr = np.repeat(arr, W, axis=1).astype(np.uint8)
    return Image.fromarray(arr, "RGB")

def hill_y(x): return 1450 - 520 * math.exp(-((x - 540) / 220) ** 2)

def cheese(d, x, y, r, rot=0.0):
    w = max(4, int(r / 11))
    d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 196, 45), outline=OUT, width=w)
    d.ellipse([x - r * .8, y - r * .8, x + r * .8, y + r * .8], outline=(240, 170, 30), width=max(2, w // 2))
    for ang, dist, sz in [(0.3, .5, .17), (2.2, .55, .13), (4.0, .38, .2), (5.2, .68, .1), (1.2, .74, .09), (3.2, .78, .08)]:
        a = ang + rot; hx, hy = x + math.cos(a) * dist * r, y + math.sin(a) * dist * r
        hr = sz * r
        d.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=(225, 150, 25), outline=(190, 120, 20), width=max(1, w // 3))
    d.arc([x - r * .7, y - r * .7, x + r * .7, y + r * .7], 200, 250, fill=(255, 240, 170), width=max(3, w))

def house(d, x, y, wall, roof):
    d.rectangle([x - 50, y - 90, x + 50, y], fill=wall, outline=OUT, width=4)
    d.polygon([(x - 65, y - 88), (x, y - 150), (x + 65, y - 88)], fill=roof, outline=OUT)
    d.rectangle([x - 14, y - 45, x + 14, y], fill=(120, 70, 40), outline=OUT, width=3)
    d.rectangle([x - 40, y - 75, x - 22, y - 57], fill=(180, 220, 255), outline=OUT, width=3)

def person(d, x, y, col, s=1.0, face=1, fork=True, jump=0.0, angry=False, sweat=False):
    y = y - jump
    lw = max(3, int(5 * s))
    for dx in (-12, 12):
        d.line([(x + dx * s, y - 60 * s), (x + dx * s, y)], fill=OUT, width=int(9 * s))
    d.rounded_rectangle([x - 32 * s, y - 145 * s, x + 32 * s, y - 55 * s], radius=int(14 * s), fill=col, outline=OUT, width=lw)
    hx, hy, hr = x, y - 180 * s, 36 * s
    d.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=SKIN, outline=OUT, width=lw)
    ex = hx + face * 12 * s
    for k in (-1, 1):
        d.ellipse([ex + k * 9 * s - 4 * s, hy - 8 * s, ex + k * 9 * s + 4 * s, hy + 2 * s], fill=OUT)
    if angry:
        d.line([(ex - 18 * s, hy - 20 * s), (ex - 3 * s, hy - 12 * s)], fill=OUT, width=lw)
        d.line([(ex + 18 * s, hy - 20 * s), (ex + 3 * s, hy - 12 * s)], fill=OUT, width=lw)
    d.line([(ex - 8 * s, hy + 16 * s), (ex + 8 * s, hy + 16 * s)], fill=OUT, width=lw)
    if sweat:
        d.ellipse([hx - face * 40 * s - 7 * s, hy - 25 * s, hx - face * 40 * s + 7 * s, hy - 5 * s], fill=(120, 200, 255), outline=OUT, width=2)
    if fork:
        fx = x + face * 45 * s
        d.line([(x + face * 25 * s, y - 115 * s), (fx, y - 125 * s)], fill=OUT, width=int(8 * s))
        d.line([(fx, y - 90 * s), (fx, y - 230 * s)], fill=(150, 150, 160), width=int(7 * s))
        for k in (-1, 0, 1):
            d.line([(fx + k * 10 * s, y - 230 * s), (fx + k * 10 * s, y - 265 * s)], fill=(150, 150, 160), width=int(5 * s))
        d.line([(fx - 12 * s, y - 230 * s), (fx + 12 * s, y - 230 * s)], fill=(150, 150, 160), width=int(5 * s))

def goat(d, x, y, s=1.0, face=1, hat=False, chew=0.0, step=0.0):
    lw = max(3, int(5 * s))
    for i, dx in enumerate((-60, -35, 35, 60)):
        off = math.sin(step + i * 1.7) * 8 * s
        d.line([(x + dx * s, y - 80 * s), (x + dx * s + off, y)], fill=OUT, width=int(12 * s))
    d.ellipse([x - 95 * s, y - 165 * s, x + 95 * s, y - 70 * s], fill=(248, 248, 240), outline=OUT, width=lw)
    tx = x - face * 95 * s
    d.polygon([(tx, y - 140 * s), (tx - face * 25 * s, y - 165 * s), (tx - face * 5 * s, y - 125 * s)], fill=(248, 248, 240), outline=OUT)
    hx, hy = x + face * 105 * s, y - 185 * s
    d.line([(x + face * 70 * s, y - 140 * s), (hx, hy)], fill=OUT, width=int(40 * s) + 2 * lw)
    d.line([(x + face * 70 * s, y - 140 * s), (hx, hy)], fill=(248, 248, 240), width=int(40 * s))
    d.ellipse([hx - 45 * s, hy - 40 * s, hx + 45 * s, hy + 40 * s], fill=(248, 248, 240), outline=OUT, width=lw)
    d.ellipse([hx + face * 15 * s, hy - 5 * s + chew * 6 * s, hx + face * 70 * s, hy + 38 * s + chew * 6 * s], fill=(248, 248, 240), outline=OUT, width=lw)
    d.ellipse([hx + face * 50 * s - 5 * s, hy + 8 * s, hx + face * 50 * s + 5 * s, hy + 16 * s], fill=OUT)
    for k in (-1, 1):
        d.arc([hx - 30 * s + k * 12 * s, hy - 95 * s, hx + 30 * s + k * 12 * s, hy - 15 * s], 190 if face > 0 else 270, 270 if face > 0 else 350, fill=(130, 120, 110), width=int(10 * s))
    d.ellipse([hx - face * 60 * s - 22 * s, hy - 20 * s, hx - face * 60 * s + 22 * s, hy + 2 * s], fill=(235, 225, 215), outline=OUT, width=lw)
    d.ellipse([hx + face * 5 * s - 11 * s, hy - 18 * s, hx + face * 5 * s + 11 * s, hy + 4 * s], fill="white", outline=OUT, width=3)
    d.ellipse([hx + face * 9 * s - 5 * s, hy - 12 * s, hx + face * 9 * s + 5 * s, hy - 2 * s], fill=OUT)
    bx = hx + face * 35 * s; by = hy + 38 * s + chew * 6 * s
    d.polygon([(bx - 12 * s, by), (bx + 12 * s, by), (bx, by + 40 * s)], fill=(200, 190, 180), outline=OUT)
    if hat:
        d.polygon([(hx - 80 * s, hy - 45 * s), (hx, hy - 110 * s), (hx + 80 * s, hy - 45 * s), (hx, hy - 60 * s)], fill=(30, 30, 50), outline=OUT)
        d.line([(hx - 70 * s, hy - 50 * s), (hx + 70 * s, hy - 50 * s)], fill=YEL, width=int(6 * s))
        star(d, hx, hy - 78 * s, 16 * s, YEL)
        mx, my = x + face * 40 * s, y - 115 * s
        d.polygon([(mx - 12 * s, my - 40 * s), (mx + 12 * s, my - 40 * s), (mx + 6 * s, my), (mx - 6 * s, my)], fill=RED, outline=OUT)
        d.ellipse([mx - 18 * s, my - 6 * s, mx + 18 * s, my + 30 * s], fill=YEL, outline=OUT, width=3)

def star(d, x, y, r, col):
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * .45
        pts.append((x + math.cos(a) * rr, y + math.sin(a) * rr))
    d.polygon(pts, fill=col, outline=OUT)

def bubble(d, x, y, text, size=46, tail=0):
    f = F(size)
    b = d.multiline_textbbox((x, y), text, font=f, anchor="mm", align="center")
    p = 22
    d.rounded_rectangle([b[0] - p, b[1] - p, b[2] + p, b[3] + p], radius=26, fill="white", outline=OUT, width=5)
    d.polygon([(x + tail - 18, b[3] + p - 3), (x + tail + 18, b[3] + p - 3), (x + tail, b[3] + p + 40)], fill="white")
    d.line([(x + tail - 18, b[3] + p), (x + tail, b[3] + p + 40), (x + tail + 18, b[3] + p)], fill=OUT, width=5)
    d.multiline_text((x, y), text, font=f, anchor="mm", align="center", fill=OUT)

def sunburst(c1, c2):
    cache = {}
    def draw(lt):
        img = Image.new("RGB", (W, H), c1)
        d = ImageDraw.Draw(img)
        cx, cy, R = W / 2, H / 2, 2000
        for i in range(0, 20, 2):
            a0 = lt * .25 + i * math.pi / 10; a1 = a0 + math.pi / 10
            d.polygon([(cx, cy), (cx + R * math.cos(a0), cy + R * math.sin(a0)), (cx + R * math.cos(a1), cy + R * math.sin(a1))], fill=c2)
        return img
    return draw

# ---------------------------------------------------------------- backgrounds
def make_valley_bg():
    img = gradient((110, 190, 255), (205, 235, 255))
    d = ImageDraw.Draw(img)
    d.ellipse([820, 140, 980, 300], fill=(255, 230, 90), outline=(255, 200, 60), width=6)
    pts = [(x, hill_y(x)) for x in range(-10, W + 11, 6)] + [(W + 10, H), (-10, H)]
    d.polygon(pts, fill=(110, 200, 90))
    d.line(pts[:-2], fill=OUT, width=6)
    d.rectangle([0, 1600, W, H], fill=(90, 170, 75))
    for x in (80, 210): house(d, x, hill_y(x), (190, 215, 255), BLUE)
    for x in (870, 1000): house(d, x, hill_y(x), (255, 210, 200), RED)
    d.text((180, 1530), "SAN GRUYÈRE", font=F(36), anchor="mm", fill="white", stroke_width=5, stroke_fill=OUT)
    d.text((900, 1530), "SANTA RICOTA", font=F(36), anchor="mm", fill="white", stroke_width=5, stroke_fill=OUT)
    return img

VALLEY = make_valley_bg()
WAR_BG = gradient((255, 120, 70), (255, 215, 140))
_d = ImageDraw.Draw(WAR_BG)
_d.ellipse([390, 900, 690, 1200], fill=(255, 90, 60))
_d.rectangle([0, 1450, W, H], fill=(130, 160, 70)); _d.line([(0, 1450), (W, 1450)], fill=OUT, width=6)
RIVER_BG = gradient((120, 190, 255), (210, 240, 255))
_d = ImageDraw.Draw(RIVER_BG)
_d.rectangle([0, 1380, W, H], fill=(110, 200, 90)); _d.line([(0, 1380), (W, 1380)], fill=OUT, width=6)
PARCH = Image.new("RGB", (W, H), (60, 40, 25))
_d = ImageDraw.Draw(PARCH)
_d.rounded_rectangle([50, 120, W - 50, H - 120], radius=40, fill=(245, 225, 180), outline=OUT, width=8)
_d.rounded_rectangle([80, 150, W - 80, H - 150], radius=30, outline=(190, 150, 90), width=4)
HOOK = sunburst((40, 25, 60), (70, 40, 95))
END = sunburst((20, 40, 80), (35, 65, 120))
clouds = [(100, 330, .9), (600, 420, 1.2), (350, 560, .7)]

def draw_clouds(d, t):
    for cx, cy, s in clouds:
        x = (cx + t * 25 * s) % (W + 300) - 150
        for dx, dy, r in ((0, 0, 50), (45, -20, 60), (95, 0, 48)):
            d.ellipse([x + dx * s - r * s, cy + dy * s - r * s, x + dx * s + r * s, cy + dy * s + r * s], fill="white")

# ---------------------------------------------------------------- scenes
def s_hook(lt, t):
    img = HOOK(lt); d = ImageDraw.Draw(img)
    caption(d, "AÑO 1742", lt, 300, 120, YEL)
    caption(d, "LA GUERRA MÁS\nABSURDA DE LA\nHISTORIA", lt, 520, 92, delay=0.5)
    cy = 1300 - abs(math.sin(lt * 4.2)) * 170
    sc = back(lt / 0.6)
    cheese(d, W / 2, cy, 170 * sc, lt * 3)
    caption(d, "...y la ganó\nUN QUESO", lt, 1560, 84, YEL, delay=2.0)
    return img

def villagers(d, lt, cheer=False):
    for i, x in enumerate((150, 285)):
        j = abs(math.sin(lt * 5 + i)) * 30 if cheer else abs(math.sin(lt * 2 + i)) * 8
        person(d, x, hill_y(x) + 5, BLUE, .62, 1, fork=False, jump=j)
    for i, x in enumerate((795, 940)):
        j = abs(math.sin(lt * 5 + i + 1)) * 30 if cheer else abs(math.sin(lt * 2 + i + 1)) * 8
        person(d, x, hill_y(x) + 5, RED, .62, -1, fork=False, jump=j)

def s_villages(lt, t):
    img = VALLEY.copy(); d = ImageDraw.Draw(img)
    draw_clouds(d, t); villagers(d, lt)
    caption(d, "Dos pueblos vivían\nseparados por\nuna colina", lt, 250, 66)
    caption(d, "Y se llevaban... BIEN", lt, 560, 52, YEL, delay=2.4)
    return img

def s_cheese(lt, t):
    img = VALLEY.copy(); d = ImageDraw.Draw(img)
    draw_clouds(d, t); villagers(d, lt, cheer=True)
    r = 150 * back(lt / 0.9)
    cheese(d, 540, hill_y(540) - r, r)
    for i in range(6):
        a = lt * 2 + i * math.pi / 3
        star(d, 540 + math.cos(a) * 220, 780 + math.sin(a) * 200, 18 + 6 * math.sin(lt * 6 + i), (255, 255, 170))
    caption(d, "Juntos hicieron el\nqueso más grande\ndel mundo", lt, 200, 62)
    caption(d, "500 KILOS", lt, 470, 96, YEL, delay=1.8)
    return img

def s_goat(lt, t):
    img = VALLEY.copy(); d = ImageDraw.Draw(img)
    draw_clouds(d, t); villagers(d, lt)
    gx = -200 + 560 * smooth(lt / 2.3)
    if 2.6 < lt < 2.85: gx += 50 * math.sin((lt - 2.6) / .25 * math.pi)
    cx = 540 + 70 * smooth((lt - 3.4) / 1.6)
    goat(d, gx, hill_y(gx + 60) + 5, .9, 1, step=lt * 9 if lt < 2.3 else 0)
    cheese(d, cx, hill_y(cx) - 150, 150, (cx - 540) / 150 + (math.sin(lt * 40) * .05 if 2.7 < lt < 3.4 else 0))
    caption(d, "Hasta que llegó\nErnesto.", lt, 220, 70)
    caption(d, "(una cabra)", lt, 420, 54, YEL, delay=1.0)
    if lt > 2.7:
        caption(d, "¡BONK!", lt, 560, 130, (255, 90, 60), delay=2.7)
    return img

def s_claim(lt, t):
    img = VALLEY.copy(); d = ImageDraw.Draw(img)
    draw_clouds(d, t)
    p = clamp(lt / 2.2) ** 2
    cx = 610 + 160 * p
    if lt > 2.2: cx = 770 - 15 * abs(math.sin((lt - 2.2) * 10)) * math.exp(-(lt - 2.2) * 3)
    cheese(d, cx, hill_y(cx) - 150, 150, (cx - 540) / 150)
    angry = lt > 2.3
    for i, x in enumerate((120, 250)):
        person(d, x, hill_y(x) + 5, BLUE, .7, 1, fork=False, angry=angry, jump=abs(math.sin(lt * 8 + i)) * 20 if angry else 0)
    for i, x in enumerate((960, 1040)):
        person(d, x, hill_y(x) + 5, RED, .7, -1, fork=False, angry=angry, jump=abs(math.sin(lt * 8 + i + 1)) * 20 if angry else 0)
    caption(d, "El queso rodó hasta\nSanta Ricota...", lt, 200, 60)
    if lt > 2.5: bubble(d, 870, 1060, "¡ES NUESTRO!", 44, tail=80)
    if lt > 3.1: bubble(d, 230, 1060, "¡NO! ¡ES\nNUESTRO!", 44, tail=-40)
    caption(d, "Los DOS pueblos\nlo querían", lt, 420, 58, YEL, delay=2.5)
    return img

def s_war(lt, t):
    img = WAR_BG.copy(); d = ImageDraw.Draw(img)
    r = 130; disp = 420 * math.sin(2 * math.pi * lt / 2.1)
    cx = 540 + disp
    cheese(d, cx, 1450 - r, r, disp / r)
    ays = []
    for i, x in enumerate((90, 180, 270, 360, 450, 630, 720, 810, 900, 990)):
        col, face = (BLUE, 1) if i < 5 else (RED, -1)
        x = x + math.sin(lt * 6 + i) * 10
        dist = abs(cx - x)
        jump = 260 * max(0, 1 - (dist / 170) ** 2)
        person(d, x, 1450, col, .75, face, fork=True, jump=jump, angry=True)
        if jump > 150: ays.append((x, 1450 - jump - 230))
    for x, y in ays:
        d.text((x, y), "¡AY!", font=F(40), anchor="mm", fill="white", stroke_width=5, stroke_fill=OUT)
    caption(d, "...y se declararon\nLA GUERRA", lt, 200, 80, (255, 90, 60))
    day = "DÍA 1" if lt < 3.3 else "DÍA 2"
    caption(d, day, lt if lt < 3.3 else lt - 3.3, 480, 74, YEL)
    caption(d, "Arma oficial: el tenedor", lt, 620, 46, delay=1.4)
    return img

def s_river(lt, t):
    img = RIVER_BG.copy(); d = ImageDraw.Draw(img)
    draw_clouds(d, t)
    if lt < 0.6:
        cx, cy = 260, 1150 + 400 * (lt / 0.6) ** 2
    else:
        cx = 260 + 900 * smooth((lt - .6) / 4.4) ** 1.3
        cy = 1560 + math.sin(lt * 4) * 12
    cheese(d, cx, cy, 120, lt * .6)
    wy = 1580
    pts = [(x, wy + 14 * math.sin(x / 60 + lt * 4)) for x in range(-10, W + 11, 10)]
    d.polygon(pts + [(W + 10, H), (-10, H)], fill=(60, 140, 230))
    d.line(pts, fill=(200, 235, 255), width=8)
    for k in range(4):
        yy = 1680 + k * 60
        d.line([(x, yy + 8 * math.sin(x / 45 - lt * 3 + k)) for x in range(-10, W + 11, 15)], fill=(110, 180, 245), width=5)
    if 0.55 < lt < 1.3:
        q = (lt - .55) / .75
        for i in range(10):
            a = math.pi + i * math.pi / 9
            px, py = 260 + math.cos(a) * 200 * q, 1560 + math.sin(a) * 230 * q + 400 * q * q
            d.ellipse([px - 14, py - 14, px + 14, py + 14], fill=(150, 210, 255), outline=OUT, width=3)
    for i, x in enumerate((90, 200, 330, 450)):
        col = BLUE if i % 2 == 0 else RED
        person(d, x, 1385, col, .62, 1, fork=True, sweat=lt > 1.2)
    caption(d, "DÍA 3: el queso\ncayó al río", lt, 200, 70)
    caption(d, "...y se fue flotando\nal mar.", lt, 440, 58, YEL, delay=1.6)
    caption(d, "PARA SIEMPRE", lt, 640, 66, (255, 110, 90), delay=3.0)
    return img

STAMP = Image.new("RGBA", (520, 180), (0, 0, 0, 0))
_sd = ImageDraw.Draw(STAMP)
_sd.rounded_rectangle([8, 8, 512, 172], radius=20, outline=(200, 30, 30), width=12)
_sd.text((260, 92), "APROBADO", font=F(84), anchor="mm", fill=(200, 30, 30))
STAMP = STAMP.rotate(14, expand=True, resample=Image.BICUBIC)

def s_treaty(lt, t):
    img = PARCH.copy(); d = ImageDraw.Draw(img)
    ink, pap = (70, 40, 20), (245, 225, 180)
    caption(d, "TRATADO\nDE PAZ", lt, 220, 96, ink, stroke=pap)
    caption(d, "Art. 1: Nadie se\nqueda con el queso.", lt, 520, 54, ink, delay=0.9, stroke=pap)
    caption(d, "Art. 2: La cabra es\nascendida a GENERAL.", lt, 720, 54, ink, delay=2.0, stroke=pap)
    if lt > 2.0:
        sc = back((lt - 2.0) / .5)
        goat(d, 540, 1600, 1.6 * sc, 1, hat=True, chew=abs(math.sin(lt * 8)))
    if lt > 3.4:
        sc = back((lt - 3.4) / .25)
        st = STAMP.resize((max(1, int(STAMP.width * sc)), max(1, int(STAMP.height * sc))))
        img.paste(st, (int(W / 2 - st.width / 2 + 120), int(1000 - st.height / 2)), st)
    return img

def s_end(lt, t):
    img = END(lt); d = ImageDraw.Draw(img)
    caption(d, "Ernesto vivió\n19 años más.", lt, 240, 70)
    caption(d, "Nunca pidió perdón.", lt, 470, 60, YEL, delay=1.1)
    goat(d, 520, 1300, 1.9, 1, hat=True, chew=abs(math.sin(lt * 9)))
    caption(d, "Historia inventada...\n¿o no?", lt, 1420, 62, delay=2.3)
    if lt > 3.3:
        pulse = 1 + .06 * math.sin(lt * 8)
        caption(d, "Sígueme para la PARTE 2", lt, 1660, 52 * pulse, (120, 255, 140), delay=3.3)
    return img

SCENES = [(4.5, s_hook), (5.0, s_villages), (4.5, s_cheese), (5.0, s_goat), (5.0, s_claim),
          (6.6, s_war), (5.2, s_river), (5.2, s_treaty), (5.5, s_end)]
VOZ_DIR = os.path.join(HERE, "voz")
VOZ_START = 0.25  # segundos tras el inicio de cada escena

def load_voice(i):
    f = os.path.join(VOZ_DIR, f"{i + 1}.mp3")
    if not os.path.exists(f): return None
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", "44100", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)

VOICES = [load_voice(i) for i in range(len(SCENES))]
# cada escena dura lo que su frase (+ respiro); K estira la animación al mismo ritmo
DURS = [max(b, VOZ_START + len(v) / 44100 + 0.45) if v is not None else b for (b, _), v in zip(SCENES, VOICES)]
K = [d / b for d, (b, _) in zip(DURS, SCENES)]
STARTS = np.cumsum([0] + DURS)
TOTAL = float(STARTS[-1])

def frame(t):
    for i, (dur, fn) in enumerate(SCENES):
        if t < STARTS[i + 1] or i == len(SCENES) - 1:
            lt = (t - STARTS[i]) / K[i]
            img = fn(lt, t)
            if i == 3 and 2.7 < lt < 3.1 or i == 5 and lt < .25:  # sacudida
                a = np.array(img)
                img = Image.fromarray(np.roll(a, (random.randint(-25, 25), random.randint(-25, 25)), (0, 1)))
            if lt < .12 and i > 0:
                img = Image.blend(img, Image.new("RGB", (W, H), "white"), 1 - lt / .12)
            return img

# ---------------------------------------------------------------- audio
SR = 44100
def build_audio(path):
    n = int(TOTAL * SR) + SR
    buf = np.zeros(n)
    tt = lambda dur: np.arange(int(dur * SR)) / SR
    def add(start, sig):
        i = int(start * SR); sig = sig[: max(0, n - i)]; buf[i:i + len(sig)] += sig
    def tone(start, dur, f, vol, kind="sq", dec=6):
        x = tt(dur); ph = 2 * np.pi * f * x
        w = {"sq": np.sign(np.sin(ph)) * .6, "sin": np.sin(ph), "tri": 2 / np.pi * np.arcsin(np.sin(ph)),
             "saw": 2 * (x * f % 1) - 1}[kind]
        env = np.exp(-dec * x) * np.minimum(1, x * 200)
        add(start, w * env * vol)
    def noise(start, dur, vol, dec=10):
        x = tt(dur); add(start, np.random.uniform(-1, 1, len(x)) * np.exp(-dec * x) * vol)
    def kick(s):
        x = tt(.25); f = 120 * np.exp(-x * 20) + 45
        add(s, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 12) * .5)
    def snare(s): noise(s, .18, .22, 25)
    def hat(s): noise(s, .05, .06, 80)
    note = lambda m: 440 * 2 ** ((m - 69) / 12)
    beat = 60 / 150
    T = lambda i, x: STARTS[i] + x * K[i]
    war0, war1 = STARTS[5], STARTS[6]
    prog_major = [(48, [60, 64, 67]), (43, [59, 62, 67]), (45, [60, 64, 69]), (41, [60, 65, 69])]
    prog_minor = [(45, [60, 64, 69]), (41, [60, 65, 69]), (43, [59, 62, 67]), (40, [59, 64, 68])]
    mel = [72, 76, 79, 76, 77, 76, 74, 72, 71, 74, 79, 74, 72, 74, 76, 79]
    rng = np.random.default_rng(4)
    b = 0
    while b * beat < TOTAL:
        s = b * beat
        war = war0 <= s < war1
        prog = prog_minor if war else prog_major
        root, chord = prog[(b // 8) % 4]
        bass = root - 12 if b % 2 == 0 else root - 5
        tone(s, beat * .9, note(bass), .22, "tri", 4)
        if b % 2 == 1:
            for c in chord: tone(s, beat * .5, note(c), .05, "sq", 9)
        m = mel[b % 16] - (3 if war and mel[b % 16] % 12 in (4, 11) else 0)
        tone(s, beat * .45, note(m), .07, "sq", 7)
        if rng.random() < .5: tone(s + beat / 2, beat * .4, note(m + 2), .05, "sq", 8)
        kick(s) if (b % 2 == 0 or war) else None
        if b % 4 == 2 or (war and b % 2 == 1): snare(s)
        hat(s + beat / 2)
        b += 1
    def pop(s):
        x = tt(.12); add(s, np.sin(2 * np.pi * np.cumsum(600 + 1400 * x / .12) / SR) * np.exp(-x * 30) * .25)
    def boing(s, f0=220, v=.3):
        x = tt(.6); f = f0 * (1 + .6 * x) + 40 * np.sin(2 * np.pi * 14 * x)
        add(s, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 5) * v)
    def whoosh(s):
        x = tt(.3); add(s, np.random.uniform(-1, 1, len(x)) * np.sin(np.pi * x / .3) * .12)
    pops = {0: [0, .5, 2.0], 1: [0, 2.4], 2: [0, 1.8], 3: [0, 1.0], 4: [0, 2.5, 2.5, 3.1],
            5: [0, 1.4, 3.3], 6: [0, 1.6, 3.0], 7: [0, .9, 2.0], 8: [0, 1.1, 2.3, 3.3]}
    for i, ts in pops.items():
        if i: whoosh(STARTS[i] - .1)
        for x in ts: pop(T(i, x))
    for k in range(int(DURS[0] / .74)): boing(.1 + k * .74 * K[0], 200, .12)
    g = STARTS[3]
    kick(T(3, 2.7)); kick(T(3, 2.7) + .02); boing(T(3, 2.7), 160, .45)
    x = tt(4.0); add(T(3, 3.4), np.random.uniform(-1, 1, len(x)) * .05 * np.convolve(np.ones(len(x)), [1], "same") * np.sin(np.pi * x / 4))
    c = STARTS[4]
    for k in range(6): tone(T(4, 2.5) + k * .1, .1, note(84 - k), .06, "sq", 20)
    w = STARTS[5]
    k = 0
    while k * 1.05 < 6.4:
        boing(T(5, .5 + k * 1.05), 260 + 40 * (k % 2), .22); k += 1
    r = STARTS[6]
    noise(T(6, .55), 1.0, .5, 4)
    for k in range(3): tone(T(6, 3.0) + k * .35, .4, note(67 - k * 2), .12, "saw", 3)
    tr = STARTS[7]
    for k, m in enumerate([60, 64, 67, 72]): tone(tr + .05 + k * .15, .5 if k < 3 else 1.2, note(m), .15, "saw", 3)
    kick(T(7, 3.4)); noise(T(7, 3.4), .2, .3, 20)
    e = STARTS[8]
    for k, m in enumerate([72, 76, 79, 84]): tone(T(8, 3.3) + k * .12, .3, note(m), .1, "sq", 6)
    fade = np.ones(n); fl = int(1.0 * SR); end = int(TOTAL * SR)
    fade[end - fl:end] = np.linspace(1, 0, fl); fade[end:] = 0
    voice = np.zeros(n)
    for i, v in enumerate(VOICES):
        if v is None: continue
        j = int((STARTS[i] + VOZ_START) * SR); v = v[: n - j]; voice[j:j + len(v)] += v
    # la música baja cuando habla el narrador
    env = np.convolve(np.abs(voice), np.ones(SR // 5) / (SR // 5), "same")
    duck = 1 - 0.6 * np.clip(env * 12, 0, 1)
    buf = buf * duck * 0.75 + voice * 1.1
    buf *= fade
    buf = np.tanh(buf * 1.2) * .85
    pcm = (buf * 32767).astype(np.int16)
    st = np.stack([pcm, pcm], 1)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes(st.tobytes())

if __name__ == "__main__":
    import sys
    random.seed(1)
    out = os.path.join(HERE, "guerra_del_queso.mp4")
    wav = os.path.join(HERE, "audio.wav")
    build_audio(wav)
    if len(sys.argv) > 1 and sys.argv[1] == "preview":
        for t in [float(a) for a in sys.argv[2:]]:
            frame(t).save(os.path.join(HERE, f"preview_{t:05.1f}.png"))
        sys.exit()
    nf = int(TOTAL * FPS)
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                          "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", wav,
                          "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    for i in range(nf):
        p.stdin.write(frame(i / FPS).tobytes())
    p.stdin.close(); p.wait()
    os.remove(wav)
    print("OK", out, TOTAL, "s")
