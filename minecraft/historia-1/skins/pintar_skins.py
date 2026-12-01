"""Pinta las skins 64x64 del bisabuelo, Don Federico y Ramón (basadas en las imágenes de referencia)."""
import random
from PIL import Image
random.seed(7)
BOX = {  # u, v, w, h, d
    "head": (0, 0, 8, 8, 8), "hat": (32, 0, 8, 8, 8),
    "body": (16, 16, 8, 12, 4), "jacket": (16, 32, 8, 12, 4),
    "rarm": (40, 16, 4, 12, 4), "rarm2": (40, 32, 4, 12, 4),
    "larm": (32, 48, 4, 12, 4), "larm2": (48, 48, 4, 12, 4),
    "rleg": (0, 16, 4, 12, 4), "rleg2": (0, 32, 4, 12, 4),
    "lleg": (16, 48, 4, 12, 4), "lleg2": (0, 48, 4, 12, 4),
}
def faces(name):
    u, v, w, h, d = BOX[name]
    return {"top": (u + d, v, w, d), "bottom": (u + d + w, v, w, d), "right": (u, v + d, d, h),
            "front": (u + d, v + d, w, h), "left": (u + d + w, v + d, d, h), "back": (u + 2 * d + w, v + d, w, h)}
def jit(c, a=10):
    k = random.randint(-a, a)
    return tuple(max(0, min(255, x + k)) for x in c[:3]) + (255,)
class Skin:
    def __init__(s): s.im = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    def fill(s, name, col, sides=("top", "bottom", "right", "front", "left", "back"), a=8):
        for f in sides:
            x, y, w, h = faces(name)[f]
            for i in range(w):
                for j in range(h):
                    s.im.putpixel((x + i, y + j), jit(col, a))
    def px(s, name, face, x, y, col, a=6):
        fx, fy, w, h = faces(name)[face]
        if 0 <= x < w and 0 <= y < h:
            s.im.putpixel((fx + x, fy + y), jit(col, a))
    def rows(s, name, y0, y1, col, sides=("right", "front", "left", "back"), a=8):
        for f in sides:
            fx, fy, w, h = faces(name)[f]
            for j in range(y0, min(y1, h)):
                for i in range(w):
                    s.im.putpixel((fx + i, fy + j), jit(col, a))
    def save(s, p): s.im.save(p)

SKIN = (226, 190, 156); SKIN_D = (205, 165, 130)

def common_limbs(s, sleeve, hand, pants, boots, sleeve_rows=9):
    for arm in ("rarm", "larm"):
        s.fill(arm, sleeve)
        s.rows(arm, sleeve_rows, 12, hand)
        s.fill(arm, hand, sides=("bottom",))
    for leg in ("rleg", "lleg"):
        s.fill(leg, pants)
        s.rows(leg, 10, 12, boots)
        s.fill(leg, boots, sides=("bottom",))

# ---------------- BISABUELO (camisa gris, tirantes, barba blanca)
s = Skin()
HAIR = (70, 66, 62); BEARD = (205, 205, 205); BEARD_D = (170, 170, 170)
s.fill("head", SKIN); s.fill("head", HAIR, sides=("top", "back"))
s.rows("head", 0, 2, HAIR); s.rows("head", 2, 4, HAIR, sides=("right", "left", "back"))
for x in range(8):
    for y in range(5, 8): s.px("head", "front", x, y, BEARD if (x + y) % 3 else BEARD_D)
s.rows("head", 4, 8, BEARD, sides=("right", "left")); 
for x in range(1, 7): s.px("head", "front", x, 2, (150, 150, 150))           # cejas
for x in (1, 6): s.px("head", "front", x, 3, (255, 255, 255), 0)
for x in (2, 5): s.px("head", "front", x, 3, (90, 50, 20), 0)               # ojos
s.px("head", "front", 3, 4, SKIN_D); s.px("head", "front", 4, 4, SKIN_D)   # nariz
s.px("head", "front", 3, 6, (120, 80, 70), 0); s.px("head", "front", 4, 6, (120, 80, 70), 0)
SHIRT = (104, 118, 122)
s.fill("body", SHIRT)
for y in range(0, 6):
    for x in (3, 4): s.px("body", "front", x, y, (150, 130, 95))           # camiseta interior
for x in (1, 6):
    for y in range(0, 10): s.px("body", "front", x, y, (112, 62, 30))       # tirantes
    for y in range(0, 10): s.px("body", "back", x, y, (112, 62, 30))
s.rows("body", 10, 11, (70, 45, 30)); s.px("body", "front", 3, 10, (225, 215, 170), 0); s.px("body", "front", 4, 10, (225, 215, 170), 0)
s.rows("body", 11, 12, (55, 42, 34))
common_limbs(s, SHIRT, SKIN, (58, 44, 34), (30, 24, 20))
s.save("bisabuelo.png")

# ---------------- DON FEDERICO (frac negro, monóculo, bigote)
s = Skin()
HAIR = (110, 70, 35)
s.fill("head", SKIN); s.fill("head", HAIR, sides=("top", "back"))
s.rows("head", 0, 1, HAIR); s.rows("head", 1, 5, HAIR, sides=("right", "left", "back"))
for x in (1, 2, 5, 6): s.px("head", "front", x, 2, (90, 55, 30))
s.px("head", "front", 1, 3, (255, 255, 255), 0); s.px("head", "front", 2, 3, (40, 30, 30), 0)
s.px("head", "front", 5, 3, (230, 250, 255), 0); s.px("head", "front", 6, 3, (40, 30, 30), 0)
for (x, y) in ((4, 2), (7, 2), (4, 4), (7, 4), (4, 3), (7, 3)): s.px("head", "front", x, y, (230, 180, 40), 0)  # monóculo
s.px("head", "front", 7, 5, (230, 180, 40), 0); s.px("head", "front", 7, 6, (230, 180, 40), 0)
for x in range(1, 7): s.px("head", "front", x, 5, (120, 75, 35))            # bigote
s.px("head", "front", 0, 6, (120, 75, 35)); s.px("head", "front", 7, 6, (120, 75, 35))
s.px("head", "front", 3, 6, (150, 90, 80), 0); s.px("head", "front", 4, 6, (150, 90, 80), 0)
TUX = (34, 30, 32)
s.fill("body", TUX, a=5)
for y in range(0, 9):
    for x in (3, 4): s.px("body", "front", x, y, (225, 240, 232), 4)
s.px("body", "front", 2, 0, (225, 240, 232)); s.px("body", "front", 5, 0, (225, 240, 232))
s.px("body", "front", 3, 1, (200, 215, 210)); s.px("body", "front", 4, 1, (200, 215, 210))
common_limbs(s, TUX, SKIN, TUX, (15, 15, 15), sleeve_rows=10)
for arm in ("rarm", "larm"): s.rows(arm, 9, 10, (225, 240, 232))
s.save("federico.png")

# ---------------- RAMÓN (gorra a cuadros, chaleco, pantalón a cuadros)
s = Skin()
HAIR = (190, 190, 190)
s.fill("head", SKIN); s.fill("head", HAIR, sides=("top", "back"))
s.rows("head", 0, 2, HAIR); s.rows("head", 2, 5, HAIR, sides=("right", "left", "back"))
def plaid(x, y): return (150, 130, 105) if (x // 2 + y // 2) % 2 else (120, 100, 80)
for f in ("top", "right", "front", "left", "back"):
    fx, fy, w, h = faces("hat")[f]
    rows_ = range(h) if f == "top" else range(0, 2)
    for j in rows_:
        for i in range(w): s.im.putpixel((fx + i, fy + j), plaid(i, j) + (255,))
for x in range(1, 7): s.px("head", "front", x, 2, (160, 160, 160))
s.px("head", "front", 2, 3, (40, 30, 30), 0); s.px("head", "front", 5, 3, (40, 30, 30), 0)
s.px("head", "front", 1, 4, (235, 150, 150), 0); s.px("head", "front", 6, 4, (235, 150, 150), 0)
for x in range(1, 7):
    for y in (5, 6, 7): s.px("head", "front", x, y, (200, 200, 200))
s.px("head", "front", 3, 6, (110, 70, 60), 0); s.px("head", "front", 4, 6, (110, 70, 60), 0)
s.fill("body", (215, 212, 205))
for f in ("front", "back", "right", "left"):
    fx, fy, w, h = faces("body")[f]
    for j in range(0, 12):
        for i in range(w):
            if f != "front" or i in (0, 1, 2, 5, 6, 7): s.im.putpixel((fx + i, fy + j), jit((80, 55, 35), 6))
s.px("body", "front", 3, 0, (25, 25, 25), 0); s.px("body", "front", 4, 0, (25, 25, 25), 0)
for arm in ("rarm", "larm"):
    s.fill(arm, (215, 212, 205)); s.rows(arm, 10, 12, SKIN); s.fill(arm, SKIN, sides=("bottom",))
for leg in ("rleg", "lleg"):
    for f in ("front", "back", "right", "left", "top"):
        fx, fy, w, h = faces(leg)[f]
        for j in range(h):
            for i in range(w): s.im.putpixel((fx + i, fy + j), plaid(i, j) + (255,))
    s.rows(leg, 10, 12, (70, 45, 30)); s.fill(leg, (70, 45, 30), sides=("bottom",))
s.save("ramon.png")
print("ok")
