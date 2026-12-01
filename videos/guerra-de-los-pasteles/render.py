"""Renderiza 'La Guerra de los Pasteles' (historias absurdas, en la historia).

Uso:  python3 render.py   ->  build/escenas/*.png  y  guerra_de_los_pasteles.mp4
Necesita: build/voz.wav, build/words.txt, ffmpeg, Pillow, numpy.
"""
import math, os, random, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(HERE, "build")
os.makedirs(os.path.join(B, "escenas"), exist_ok=True)
W, H = 1920, 1080
SW, SH = 2112, 1188          # lienzo un 10% más grande para el zoom lento
FPS = 30
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FS = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"

def font(size, serif=False):
    return ImageFont.truetype(FS if serif else FB, size)

INK = (40, 28, 22)
CREAM = (250, 238, 214)

# ---------------------------------------------------------------- helpers
def canvas(top, bottom):
    img = Image.new("RGB", (SW, SH))
    d = ImageDraw.Draw(img)
    for y in range(SH):
        t = y / SH
        d.line([(0, y), (SW, y)], fill=tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3)))
    return img, d

def sunburst(d, cx, cy, c1, c2, n=24):
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 0.5) / n
        d.polygon([(cx, cy), (cx + 3000 * math.cos(a0), cy + 3000 * math.sin(a0)),
                   (cx + 3000 * math.cos(a1), cy + 3000 * math.sin(a1))], fill=c1 if i % 2 else c2)

def text_c(d, xy, s, f, fill, stroke=8, sc=INK, anchor="mm"):
    d.text(xy, s, font=f, fill=fill, stroke_width=stroke, stroke_fill=sc, anchor=anchor)

def label(d, x, y, s, size=56, bg=(255, 214, 92)):
    f = font(size)
    l, t, r, b = d.textbbox((x, y), s, font=f, anchor="mm")
    d.rounded_rectangle([l - 30, t - 18, r + 30, b + 18], 18, fill=bg, outline=INK, width=6)
    d.text((x, y), s, font=f, fill=INK, anchor="mm")

def cake(d, x, y, s=1.0):
    # pastel de tres pisos con velas
    def r(a): return int(a * s)
    tiers = [(r(170), r(80), (246, 170, 190)), (r(130), r(70), (255, 236, 200)), (r(90), r(60), (246, 170, 190))]
    cy = y
    for w, h, c in tiers:
        d.rounded_rectangle([x - w, cy - h, x + w, cy], r(16), fill=c, outline=INK, width=max(3, r(6)))
        # glaseado
        for k in range(-w + r(20), w - r(10), r(40)):
            d.ellipse([x + k - r(16), cy - h - r(10), x + k + r(16), cy - h + r(22)], fill=(255, 255, 255), outline=INK, width=max(2, r(3)))
        cy -= h
    d.ellipse([x - r(22), cy - r(48), x + r(22), cy - r(4)], fill=(220, 30, 60), outline=INK, width=max(3, r(5)))  # cereza

def chef(d, x, y, s=1.0, mood="happy"):
    def r(a): return int(a * s)
    # cuerpo
    d.rounded_rectangle([x - r(110), y + r(90), x + r(110), y + r(380)], r(50), fill=(255, 255, 255), outline=INK, width=r(7))
    for k in (150, 220, 290):
        d.ellipse([x - r(10), y + r(k), x + r(10), y + r(k + 20)], fill=INK)
    # cabeza
    d.ellipse([x - r(95), y - r(80), x + r(95), y + r(110)], fill=(247, 205, 170), outline=INK, width=r(7))
    # gorro
    d.rectangle([x - r(75), y - r(120), x + r(75), y - r(60)], fill=(255, 255, 255), outline=INK, width=r(6))
    for dx in (-60, 0, 60):
        d.ellipse([x + r(dx) - r(60), y - r(210), x + r(dx) + r(60), y - r(100)], fill=(255, 255, 255), outline=INK, width=r(6))
    d.rectangle([x - r(70), y - r(140), x + r(70), y - r(64)], fill=(255, 255, 255))
    # bigote
    d.chord([x - r(70), y + r(25), x, y + r(75)], 180, 360, fill=INK)
    d.chord([x, y + r(25), x + r(70), y + r(75)], 180, 360, fill=INK)
    # ojos / cejas
    if mood == "angry":
        d.line([x - r(60), y - r(30), x - r(15), y - r(5)], fill=INK, width=r(10))
        d.line([x + r(60), y - r(30), x + r(15), y - r(5)], fill=INK, width=r(10))
        d.arc([x - r(35), y + r(70), x + r(35), y + r(100)], 200, 340, fill=INK, width=r(7))
        d.ellipse([x - r(110), y + r(10), x - r(70), y + r(50)], fill=(240, 120, 110))
        d.ellipse([x + r(70), y + r(10), x + r(110), y + r(50)], fill=(240, 120, 110))
    else:
        d.arc([x - r(35), y + r(55), x + r(35), y + r(95)], 20, 160, fill=INK, width=r(7))
    d.ellipse([x - r(45), y - r(5), x - r(25), y + r(20)], fill=INK)
    d.ellipse([x + r(25), y - r(5), x + r(45), y + r(20)], fill=INK)

def flag_fr(d, x, y, w=180, h=120):
    for i, c in enumerate([(0, 85, 164), (255, 255, 255), (239, 65, 53)]):
        d.rectangle([x + i * w // 3, y, x + (i + 1) * w // 3, y + h], fill=c)
    d.rectangle([x, y, x + w, y + h], outline=INK, width=5)

def flag_mx(d, x, y, w=180, h=120):
    for i, c in enumerate([(0, 104, 71), (255, 255, 255), (206, 17, 38)]):
        d.rectangle([x + i * w // 3, y, x + (i + 1) * w // 3, y + h], fill=c)
    d.ellipse([x + w // 2 - h // 7, y + h // 2 - h // 7, x + w // 2 + h // 7, y + h // 2 + h // 7], fill=(140, 90, 40))
    d.rectangle([x, y, x + w, y + h], outline=INK, width=5)

def flag_uk(d, x, y, w=180, h=120):
    d.rectangle([x, y, x + w, y + h], fill=(1, 33, 105))
    d.line([x, y, x + w, y + h], fill=(255, 255, 255), width=h // 5)
    d.line([x, y + h, x + w, y], fill=(255, 255, 255), width=h // 5)
    d.line([x, y, x + w, y + h], fill=(200, 16, 46), width=h // 12)
    d.line([x, y + h, x + w, y], fill=(200, 16, 46), width=h // 12)
    d.rectangle([x + w // 2 - h // 6, y, x + w // 2 + h // 6, y + h], fill=(255, 255, 255))
    d.rectangle([x, y + h // 2 - h // 6, x + w, y + h // 2 + h // 6], fill=(255, 255, 255))
    d.rectangle([x + w // 2 - h // 10, y, x + w // 2 + h // 10, y + h], fill=(200, 16, 46))
    d.rectangle([x, y + h // 2 - h // 10, x + w, y + h // 2 + h // 10], fill=(200, 16, 46))
    d.rectangle([x, y, x + w, y + h], outline=INK, width=5)

def pole_flag(d, x, y, kind, h=300):
    d.rectangle([x - 6, y, x + 6, y + h], fill=(110, 80, 50), outline=INK, width=3)
    {"fr": flag_fr, "mx": flag_mx, "uk": flag_uk}[kind](d, x + 6, y, 150, 100)

def cannon(d, x, y, s=1.0, flip=False):
    def r(a): return int(a * s)
    sg = -1 if flip else 1
    pts = [(x, y - r(45)), (x + sg * r(300), y - r(30)), (x + sg * r(300), y + r(30)), (x, y + r(45))]
    d.polygon(pts, fill=(70, 70, 80), outline=INK, width=r(6))
    d.ellipse([x + sg * r(280) - r(25), y - r(38), x + sg * r(280) + r(25), y + r(38)], fill=(50, 50, 58), outline=INK, width=r(5))
    d.ellipse([x - r(90), y - r(20), x + r(90), y + r(160)], fill=(140, 90, 50), outline=INK, width=r(7))
    d.ellipse([x - r(20), y + r(50), x + r(20), y + r(90)], fill=INK)

def ship(d, x, y, s=1.0):
    def r(a): return int(a * s)
    d.polygon([(x - r(260), y), (x + r(260), y), (x + r(200), y + r(110)), (x - r(200), y + r(110))], fill=(120, 70, 40), outline=INK)
    d.line([(x - r(250), y + r(10)), (x + r(250), y + r(10))], fill=INK, width=r(6))
    for k in (-120, -40, 40, 120):
        d.rectangle([x + r(k) - r(14), y + r(35), x + r(k) + r(14), y + r(60)], fill=INK)
    for mx, mh in ((-110, 330), (40, 400), (170, 280)):
        d.rectangle([x + r(mx) - r(7), y - r(mh), x + r(mx) + r(7), y], fill=(90, 60, 35))
        for j, sw in enumerate((95, 80)):
            top = y - r(mh) + r(40) + j * r(mh // 2 - 20)
            d.polygon([(x + r(mx) - r(sw), top), (x + r(mx) + r(sw), top),
                       (x + r(mx) + r(sw) + r(15), top + r(mh // 2 - 40)), (x + r(mx) - r(sw) - r(15), top + r(mh // 2 - 40))],
                      fill=(250, 244, 228), outline=INK)
        flag_fr(d, x + r(mx), y - r(mh) - r(5), r(70), r(45))

def fortress(d, x, y):
    d.rectangle([x, y, x + 520, y + 260], fill=(196, 172, 128), outline=INK, width=7)
    for k in range(0, 520, 80):
        d.rectangle([x + k, y - 50, x + k + 45, y], fill=(196, 172, 128), outline=INK, width=6)
    for k in range(40, 500, 140):
        d.rectangle([x + k, y + 90, x + k + 50, y + 160], fill=INK)
    for cx, cy in ((x + 90, y + 40), (x + 350, y + 150), (x + 230, y - 10)):
        d.ellipse([cx - 60, cy - 60, cx + 60, cy + 60], fill=(255, 150, 40))
        d.ellipse([cx - 32, cy - 32, cx + 32, cy + 32], fill=(255, 240, 140))
    pole_flag(d, x + 440, y - 260, "mx", 220)

def boom(d, cx, cy, r=90):
    pts = []
    for i in range(16):
        a = 2 * math.pi * i / 16
        rr = r if i % 2 == 0 else r * 0.5
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=(255, 200, 40), outline=INK)

def general(d, x, y, s=1.0, one_leg=False):
    def r(a): return int(a * s)
    # piernas
    d.rectangle([x - r(70), y + r(330), x - r(15), y + r(560)], fill=(240, 240, 240), outline=INK, width=r(6))
    d.rounded_rectangle([x - r(85), y + r(530), x - r(5), y + r(590)], r(15), fill=INK)
    if not one_leg:
        d.rectangle([x + r(15), y + r(330), x + r(70), y + r(560)], fill=(240, 240, 240), outline=INK, width=r(6))
        d.rounded_rectangle([x + r(5), y + r(530), x + r(85), y + r(590)], r(15), fill=INK)
    else:  # pata de palo
        d.rectangle([x + r(30), y + r(330), x + r(52), y + r(590)], fill=(150, 100, 55), outline=INK, width=r(4))
    # casaca
    d.rounded_rectangle([x - r(120), y + r(90), x + r(120), y + r(360)], r(40), fill=(20, 50, 110), outline=INK, width=r(7))
    d.rectangle([x - r(18), y + r(90), x + r(18), y + r(360)], fill=(200, 30, 40))
    for k in (140, 200, 260, 320):
        d.ellipse([x - r(40), y + r(k), x - r(24), y + r(k + 16)], fill=(255, 210, 60))
        d.ellipse([x + r(24), y + r(k), x + r(40), y + r(k + 16)], fill=(255, 210, 60))
    for sx in (-1, 1):  # charreteras
        d.ellipse([x + sx * r(120) - r(55), y + r(80), x + sx * r(120) + r(55), y + r(130)], fill=(255, 205, 60), outline=INK, width=r(5))
    # cabeza
    d.ellipse([x - r(80), y - r(70), x + r(80), y + r(100)], fill=(225, 180, 140), outline=INK, width=r(7))
    d.ellipse([x - r(40), y - r(5), x - r(22), y + r(15)], fill=INK)
    d.ellipse([x + r(22), y - r(5), x + r(40), y + r(15)], fill=INK)
    d.line([x - r(30), y + r(60), x + r(30), y + r(60)], fill=INK, width=r(7))
    # bicornio
    d.chord([x - r(170), y - r(170), x + r(170), y + r(10)], 180, 360, fill=INK)
    d.ellipse([x - r(25), y - r(120), x + r(25), y - r(70)], fill=(206, 17, 38))
    d.polygon([(x - r(5), y - r(150)), (x + r(30), y - r(260)), (x + r(45), y - r(150))], fill=(255, 255, 255), outline=INK)

def leg(d, x, y, s=1.0, angle_tag=False):
    def r(a): return int(a * s)
    d.rounded_rectangle([x - r(40), y - r(220), x + r(40), y], r(30), fill=(240, 240, 240), outline=INK, width=r(6))
    d.rounded_rectangle([x - r(50), y - r(30), x + r(110), y + r(40)], r(20), fill=INK)

def stars(d, cx, cy, n=5, rad=140):
    for i in range(n):
        a = 2 * math.pi * i / n
        sx, sy = cx + rad * math.cos(a), cy + rad * 0.4 * math.sin(a)
        pts = [(sx + 30 * math.cos(2 * math.pi * k / 10) * (1 if k % 2 == 0 else 0.45),
                sy + 30 * math.sin(2 * math.pi * k / 10) * (1 if k % 2 == 0 else 0.45)) for k in range(10)]
        d.polygon(pts, fill=(255, 220, 60), outline=INK)

def finish(img):
    # viñeta + grano de papel
    v = Image.new("L", (SW, SH), 0)
    ImageDraw.Draw(v).ellipse([-SW * 0.15, -SH * 0.2, SW * 1.15, SH * 1.2], fill=255)
    v = v.filter(ImageFilter.GaussianBlur(160))
    dark = Image.new("RGB", (SW, SH), (30, 18, 10))
    img = Image.composite(img, dark, v)
    rng = np.random.default_rng(7)
    a = np.asarray(img).astype(np.int16) + rng.integers(-8, 9, (SH, SW, 1))
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

# ---------------------------------------------------------------- escenas
def s1():
    img, d = canvas((255, 190, 80), (240, 120, 50))
    sunburst(d, SW // 2, SH // 2 + 80, (255, 200, 95), (245, 160, 70))
    cake(d, 470, 860, 1.5)
    cannon(d, 1700, 760, 1.4, flip=True)
    text_c(d, (SW // 2, 790), "VS", font(170), (255, 255, 255), 12)
    text_c(d, (SW // 2, 230), "LA GUERRA DE", font(130, True), CREAM, 12)
    text_c(d, (SW // 2, 400), "LOS PASTELES", font(175, True), (255, 230, 120), 14)
    label(d, SW // 2, 560, "MÉXICO vs FRANCIA · 1838", 50)
    return img

def s2():
    img, d = canvas((150, 205, 235), (230, 240, 245))
    d.rectangle([0, 930, SW, SH], fill=(196, 160, 110))
    # edificio
    d.rectangle([330, 250, 1780, 940], fill=(240, 205, 160), outline=INK, width=8)
    d.polygon([(290, 260), (1820, 260), (1700, 160), (410, 160)], fill=(170, 80, 60), outline=INK)
    d.rounded_rectangle([600, 190, 1510, 330], 20, fill=CREAM, outline=INK, width=7)
    d.text((1055, 262), "PÂTISSERIE REMONTEL", font=font(62, True), fill=(150, 40, 50), anchor="mm")
    # toldo a rayas
    for i, xx in enumerate(range(380, 1740, 90)):
        d.polygon([(xx, 360), (xx + 90, 360), (xx + 90, 450), (xx, 450)], fill=(220, 50, 70) if i % 2 == 0 else (255, 250, 240), outline=INK)
        d.chord([xx, 410, xx + 90, 490], 0, 180, fill=(220, 50, 70) if i % 2 == 0 else (255, 250, 240), outline=INK)
    # vitrina
    d.rectangle([420, 520, 1120, 880], fill=(200, 230, 240), outline=INK, width=8)
    cake(d, 600, 860, 0.7); cake(d, 940, 860, 0.6)
    # puerta
    d.rectangle([1250, 520, 1520, 935], fill=(130, 80, 45), outline=INK, width=8)
    d.ellipse([1470, 720, 1500, 750], fill=(255, 210, 60))
    chef(d, 1740, 560, 0.95)
    label(d, 330, 90, "TACUBAYA, 1828", 60)
    return img

def s3():
    img, d = canvas((90, 50, 60), (50, 25, 35))
    sunburst(d, 700, 560, (110, 60, 70), (85, 45, 55))
    # cuenta (papel)
    d.polygon([(260, 120), (1060, 140), (1040, 1080), (240, 1060)], fill=CREAM, outline=INK)
    d.text((650, 230), "CUENTA", font=font(90, True), fill=INK, anchor="mm")
    d.line([(330, 300), (980, 310)], fill=INK, width=5)
    rows = [("Pasteles comidos", "✔"), ("Vitrina rota", "✔"), ("Orgullo herido", "✔")]
    for i, (a, b) in enumerate(rows):
        d.text((330, 390 + i * 95), a, font=font(54), fill=INK)
        d.text((960, 390 + i * 95), b, font=font(54), fill=(30, 140, 60), anchor="ra")
    d.line([(330, 700), (980, 710)], fill=INK, width=5)
    d.text((330, 740), "TOTAL:", font=font(64, True), fill=INK)
    d.text((650, 900), "$60,000", font=font(150, True), fill=(200, 30, 40), anchor="mm")
    chef(d, 1560, 420, 1.15, mood="angry")
    label(d, 1560, 930, "Valor real: ¿~$1,000?", 54, bg=(255, 255, 255))
    return img

def s4():
    img, d = canvas((40, 70, 140), (20, 35, 80))
    sunburst(d, SW // 2, 500, (50, 85, 160), (35, 60, 125))
    # pergamino
    d.rounded_rectangle([430, 140, 1680, 900], 40, fill=CREAM, outline=INK, width=8)
    d.ellipse([380, 110, 500, 230], fill=(230, 210, 170), outline=INK, width=7)
    d.ellipse([1610, 110, 1730, 230], fill=(230, 210, 170), outline=INK, width=7)
    flag_fr(d, 520, 200, 160, 105)
    d.text((1150, 255), "RECLAMOS DE FRANCIA", font=font(64, True), fill=INK, anchor="mm")
    for i, t in enumerate(["Pastelero de Tacubaya", "Otros franceses", "Más franceses…"]):
        d.text((560, 380 + i * 80), "• " + t, font=font(52), fill=INK)
    text_c(d, (930, 760), "$600,000", font(160, True), (200, 30, 40), 10, CREAM)
    # sello NO
    st = Image.new("RGBA", (560, 300), (0, 0, 0, 0))
    sd = ImageDraw.Draw(st)
    sd.rounded_rectangle([10, 10, 550, 290], 30, outline=(0, 120, 70, 235), width=22)
    sd.text((280, 150), "¡NO!", font=font(190, True), fill=(0, 120, 70, 235), anchor="mm")
    st = st.rotate(14, expand=True)
    img.paste(st, (1420, 560), st)
    flag_mx(d, 1760, 180, 220, 150)
    return img

def s5():
    img, d = canvas((255, 170, 110), (120, 170, 210))
    d.ellipse([1700, 90, 1900, 290], fill=(255, 230, 150))
    d.rectangle([0, 720, SW, SH], fill=(40, 100, 160))
    for k in range(0, SW, 120):
        for yy in (760, 860, 980, 1100):
            d.arc([k, yy, k + 120, yy + 40], 200, 340, fill=(160, 210, 240), width=5)
    fortress(d, 1450, 520)
    d.rectangle([1380, 770, SW, 830], fill=(210, 190, 140), outline=INK, width=5)
    ship(d, 520, 760, 1.0)
    ship(d, 1060, 820, 0.75)
    for bx, by in ((830, 690), (1290, 640)):
        boom(d, bx, by, 70)
    d.line([(820, 690), (1450, 600)], fill=(80, 80, 80), width=6)
    d.ellipse([1420, 575, 1460, 615], fill=INK)
    label(d, 680, 110, "VERACRUZ, 1838 · San Juan de Ulúa", 54)
    return img

def s6():
    img, d = canvas((230, 220, 200), (190, 170, 140))
    sunburst(d, 1100, 520, (238, 228, 205), (222, 205, 175))
    general(d, 750, 330, 1.05, one_leg=True)
    # pierna saliendo volando
    lg = Image.new("RGBA", (500, 500), (0, 0, 0, 0))
    leg(ImageDraw.Draw(lg), 230, 360, 1.3)
    lg = lg.rotate(-35, expand=True)
    img.paste(lg, (1250, 330), lg)
    d = ImageDraw.Draw(img)
    for k in range(4):  # líneas de movimiento
        d.line([(1100 - k * 30, 560 + k * 45), (1250 - k * 30, 520 + k * 45)], fill=INK, width=8)
    d.ellipse([1820, 380, 1940, 500], fill=(50, 50, 58), outline=INK, width=6)  # bala
    stars(d, 1500, 560)
    text_c(d, (1450, 260), "¡PUM!", font(140, True), (255, 210, 60), 12)
    label(d, 1480, 90, "Antonio López de Santa Anna", 52)
    return img

def s7():
    img, d = canvas((60, 60, 80), (110, 100, 110))
    # cortejo
    for i, x in enumerate(range(120, SW, 210)):
        yy = 520 + (i % 2) * 20
        d.ellipse([x - 35, yy, x + 35, yy + 70], fill=(30, 30, 40))
        d.rectangle([x - 45, yy + 70, x + 45, yy + 230], fill=(30, 30, 40))
        d.chord([x - 70, yy - 30, x + 70, yy + 40], 180, 360, fill=(15, 15, 22))
    for x in (200, 1900):
        pole_flag(d, x, 210, "mx", 400)
    # ataúd
    d.polygon([(560, 640), (1560, 640), (1640, 760), (1560, 900), (560, 900), (480, 760)], fill=(120, 70, 35), outline=INK)
    d.line([(560, 700), (1560, 700)], fill=(160, 110, 60), width=8)
    leg(d, 1000, 820, 0.8)
    d.ellipse([1140, 690, 1260, 810], fill=(255, 210, 60), outline=INK, width=5)  # medalla
    d.text((1200, 750), "★", font=font(70), fill=(200, 30, 40), anchor="mm")
    for x in range(560, 1600, 130):  # flores
        d.ellipse([x, 600, x + 60, 650], fill=(250, 120, 160), outline=INK, width=3)
    text_c(d, (SW // 2, 180), "FUNERAL DE ESTADO", font(120, True), CREAM, 12)
    text_c(d, (SW // 2, 320), "…para una pierna", font(80, True), (255, 210, 60), 10)
    label(d, SW // 2, 430, "1842 · con desfile y honores militares", 44)
    return img

def s8():
    img, d = canvas((170, 225, 190), (90, 170, 140))
    sunburst(d, SW // 2, 560, (185, 235, 200), (150, 215, 180))
    # apretón de manos
    d.rounded_rectangle([200, 540, 900, 680], 60, fill=(0, 104, 71), outline=INK, width=8)
    d.rounded_rectangle([1210, 540, 1910, 680], 60, fill=(0, 85, 164), outline=INK, width=8)
    d.ellipse([820, 500, 1120, 720], fill=(240, 195, 160), outline=INK, width=8)
    d.ellipse([990, 500, 1290, 720], fill=(225, 175, 140), outline=INK, width=8)
    for k in range(4):
        d.arc([960 + k * 40, 560, 1060 + k * 40, 660], 270, 90, fill=INK, width=6)
    flag_mx(d, 260, 360, 210, 140); flag_fr(d, 1640, 360, 210, 140)
    flag_uk(d, SW // 2 - 105, 140, 210, 140)
    d.text((SW // 2, 320), "mediador", font=font(44, True), fill=INK, anchor="mm")
    cake(d, 1800, 1010, 0.8)
    text_c(d, (SW // 2, 820), "PAZ · 1839", font(110, True), CREAM, 10)
    label(d, 470, 150, "México paga $600,000", 50)
    return img

def s9():
    img, d = canvas((255, 200, 90), (240, 110, 70))
    sunburst(d, SW // 2, 500, (255, 210, 110), (248, 170, 80))
    cake(d, 360, 900, 1.2)
    chef(d, 1880, 640, 0.8)
    text_c(d, (SW // 2, 260), "MORALEJA:", font(90, True), CREAM, 10)
    text_c(d, (SW // 2, 430), "¡PAGA LA CUENTA!", font(128, True), (255, 255, 255), 14)
    d.rounded_rectangle([SW // 2 - 400, 620, SW // 2 + 400, 780], 40, fill=(230, 20, 30), outline=INK, width=8)
    d.polygon([(SW // 2 - 340, 650), (SW // 2 - 340, 750), (SW // 2 - 260, 700)], fill=(255, 255, 255))
    d.text((SW // 2 + 50, 702), "SUSCRÍBETE", font=font(84, True), fill=(255, 255, 255), anchor="mm")
    label(d, SW // 2, 870, "historias absurdas, en la historia", 50, bg=(255, 255, 255))
    return img

SCENES = [s1, s2, s3, s4, s5, s6, s7, s8, s9]
# límites de escena (s), alineados con la narración
CUTS = [0.0, 6.4, 22.45, 32.5, 40.85, 50.7, 59.2, 69.25, 79.0, 87.5]

# ---------------------------------------------------------------- subtítulos
def load_captions():
    lines = open(os.path.join(B, "words.txt"), encoding="utf-8").read().strip().splitlines()
    words = []
    for ln in lines:
        for tok in ln.split("|"):
            w, ms = tok.rsplit(" ", 1)
            words.append((w, int(ms) / 1000))
    chunks, cur = [], []
    for i, (w, t) in enumerate(words):
        cur.append((w, t))
        nxt = words[i + 1][1] if i + 1 < len(words) else None
        brk = len(cur) >= 4 or w[-1] in ".,?:…!" and len(cur) >= 2 or (nxt and nxt - t > 0.9)
        if brk or nxt is None:
            end = (nxt if nxt and nxt - t < 0.9 else t + 0.7)
            chunks.append((cur[0][1], end, cur))
            cur = []
    return chunks

CAP_F = font(76)

def draw_caption(frame, t, chunks):
    for (a, b, ws) in chunks:
        if a <= t < b:
            d = ImageDraw.Draw(frame)
            txt = [w for w, _ in ws]
            full = " ".join(txt)
            tw = d.textlength(full, font=CAP_F)
            x = (W - tw) / 2
            y = 905
            pop = min(1.0, (t - a) / 0.12)
            for w, wt in ws:
                active = wt <= t
                col = (255, 226, 60) if active and (ws.index((w, wt)) == len([1 for _, s in ws if s <= t]) - 1) else (255, 255, 255)
                d.text((x, y + (1 - pop) * 14), w, font=CAP_F, fill=col, stroke_width=9, stroke_fill=(15, 10, 8))
                x += d.textlength(w + " ", font=CAP_F)
            return

# ---------------------------------------------------------------- música
def make_music(dur, path):
    sr = 44100
    n = int(dur * sr)
    out = np.zeros(n)
    bpm = 112
    beat = 60 / bpm
    # progresión alegre tipo vals-polka (I - V - vi - IV) en Do
    prog = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]]
    melody = [72, 76, 79, 76, 74, 71, 74, 79, 72, 76, 81, 79, 77, 76, 74, 72]
    def tone(f, length, amp, decay):
        tt = np.arange(int(length * sr)) / sr
        env = np.exp(-tt * decay) * np.minimum(1, tt * 200)
        return amp * env * (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(4 * np.pi * f * tt) + 0.12 * np.sin(6 * np.pi * f * tt))
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    k = 0
    t = 0.0
    while t < dur:
        chord = prog[(k // 4) % 4]
        i = int(t * sr)
        bass = tone(hz(chord[0] - 12), beat, 0.22, 5)
        out[i:i + len(bass)] += bass[: n - i]
        if k % 2 == 1:
            for m in chord:
                c = tone(hz(m), beat * 0.5, 0.07, 9)
                out[i:i + len(c)] += c[: n - i]
        mel = tone(hz(melody[k % len(melody)]), beat * 0.9, 0.09, 6)
        out[i:i + len(mel)] += mel[: n - i]
        k += 1
        t += beat
    fade = int(2.5 * sr)
    out[-fade:] *= np.linspace(1, 0, fade)
    out[: int(0.5 * sr)] *= np.linspace(0, 1, int(0.5 * sr))
    out = out / np.max(np.abs(out)) * 0.9
    with wave.open(path, "wb") as wv:
        wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(sr)
        wv.writeframes((out * 32767).astype(np.int16).tobytes())

# ---------------------------------------------------------------- render
def main():
    imgs = []
    for i, fn in enumerate(SCENES, 1):
        im = finish(fn())
        im.save(os.path.join(B, "escenas", f"escena_{i:02d}.png"))
        imgs.append(im)
    chunks = load_captions()
    total = CUTS[-1]
    make_music(total, os.path.join(B, "musica.wav"))
    silent = os.path.join(B, "video_sin_audio.mp4")
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                          "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium",
                          "-crf", "20", "-pix_fmt", "yuv420p", silent], stdin=subprocess.PIPE)
    nframes = int(total * FPS)
    random.seed(3)
    moves = [(random.choice([-1, 1]), random.choice([-1, 1])) for _ in SCENES]
    for f in range(nframes):
        t = f / FPS
        si = max(i for i in range(len(SCENES)) if CUTS[i] <= t)
        a, b = CUTS[si], CUTS[si + 1]
        u = (t - a) / (b - a)
        z = 1.0 + 0.09 * u if si % 2 == 0 else 1.09 - 0.09 * u
        cw, ch = SW / z / 1.1 * 1.0, SH / z / 1.1
        cw, ch = W * (1.1 / z) , H * (1.1 / z)
        mx, my = moves[si]
        cx = SW / 2 + mx * (SW - cw) / 2 * (u - 0.5)
        cy = SH / 2 + my * (SH - ch) / 2 * (u - 0.5)
        box = (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)
        frame = imgs[si].resize((W, H), Image.BILINEAR, box=box)
        # fundido corto entre escenas
        if si > 0 and t - a < 0.35:
            prev = imgs[si - 1].resize((W, H), Image.BILINEAR, box=(SW/2 - W/2*1.0, SH/2 - H/2*1.0, SW/2 + W/2, SH/2 + H/2))
            frame = Image.blend(prev, frame, (t - a) / 0.35)
        draw_caption(frame, t, chunks)
        p.stdin.write(frame.tobytes())
    p.stdin.close(); p.wait()
    out = os.path.join(HERE, "guerra_de_los_pasteles.mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", silent, "-i", os.path.join(B, "voz.wav"),
                    "-i", os.path.join(B, "musica.wav"), "-filter_complex",
                    "[1:a]aresample=44100,loudnorm=I=-16:TP=-1.5[v];[2:a]volume=0.10[m];"
                    "[v][m]amix=inputs=2:duration=longest:normalize=0[a]",
                    "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                    "-t", str(total), out], check=True)
    print("OK", out)

if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1 and sys.argv[1] == "preview":
        for i, fn in enumerate(SCENES, 1):
            finish(fn()).resize((W // 2, H // 2)).save(os.path.join(B, "escenas", f"prev_{i:02d}.png"))
    else:
        main()
