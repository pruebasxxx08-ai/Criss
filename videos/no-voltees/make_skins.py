"""Pinta skins de 64x64 (formato Minecraft) para los personajes que el usuario dio como imagen.
Melisa (refs/melisa.png) y los 10 de refs/personajes.png. Uso: python3 make_skins.py
Cada parte se pinta con una función f(cara, u, v) -> color o None (u = columna, v = fila desde arriba).
"""
from PIL import Image

# (x, y, w, h, d) de cada parte: base y capa exterior
PARTS = {
    'head': ((0, 0, 8, 8, 8), (32, 0, 8, 8, 8)),
    'body': ((16, 16, 8, 12, 4), (16, 32, 8, 12, 4)),
    'armR': ((40, 16, 4, 12, 4), (40, 32, 4, 12, 4)),
    'armL': ((32, 48, 4, 12, 4), (48, 48, 4, 12, 4)),
    'legR': ((0, 16, 4, 12, 4), (0, 32, 4, 12, 4)),
    'legL': ((16, 48, 4, 12, 4), (0, 48, 4, 12, 4)),
}


def faces(x, y, w, h, d):
    return {
        'right': (x, y + d, d, h), 'front': (x + d, y + d, w, h), 'left': (x + d + w, y + d, d, h),
        'back': (x + 2 * d + w, y + d, w, h), 'top': (x + d, y, w, d), 'bottom': (x + d + w, y, w, d),
    }


def hexc(c):
    if c is None:
        return None
    c = c.lstrip('#')
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)


class Skin:
    def __init__(self):
        self.im = Image.new('RGBA', (64, 64), (0, 0, 0, 0))

    def paint(self, part, fn, layer=0):
        x, y, w, h, d = PARTS[part][layer]
        for face, (fx, fy, fw, fh) in faces(x, y, w, h, d).items():
            for u in range(fw):
                for v in range(fh):
                    c = fn(face, u, v, fw, fh)
                    if c:
                        self.im.putpixel((fx + u, fy + v), hexc(c))

    def save(self, name):
        self.im.save(f'skins/{name}.png')


def solid(c):
    return lambda f, u, v, w, h: c


def mirror_u(face, u, w):
    # en el brazo/pierna izquierda la cara exterior es la otra
    return u


# ---------------- colores comunes ----------------
SKIN = '#f1d3c2'
PALE = '#f3e2e4'


def face_basic(hair, skin=SKIN, eye='#2a2a33', eye2='#ffffff', bangs=3, mouth='#b5776a', extra=None):
    """Cabeza con pelo arriba, flequillo de `bangs` filas, ojos en fila 4-5."""
    def fn(face, u, v, w, h):
        if face == 'top':
            return hair
        if face == 'bottom':
            return skin
        if face == 'back':
            return hair
        if face in ('left', 'right'):
            return hair if v < 6 or u > 4 else skin
        # frente
        if extra:
            c = extra(u, v)
            if c:
                return c
        if v < bangs:
            return hair
        if v == bangs and u in (0, 7):
            return hair
        if v == 4 and u in (1, 2, 5, 6):
            return eye2 if u in (1, 6) else eye
        if v == 5 and u in (1, 2, 5, 6):
            return eye
        if v == 6 and u in (3, 4):
            return mouth
        return skin
    return fn


def arm(top, stripes=None, hand=SKIN, cuff=None):
    def fn(face, u, v, w, h):
        if face == 'bottom':
            return hand
        if face == 'top':
            return top
        if v >= 11:
            return hand
        if cuff and v == 10:
            return cuff
        if stripes and v >= 3:
            return stripes[(v // 1) % len(stripes)]
        return top
    return fn


def leg(colors, shoe='#1a1a1a', shoe_rows=2, sole=None):
    """colors: lista de 12 colores (uno por fila) o un color."""
    def fn(face, u, v, w, h):
        if face == 'top':
            return colors if isinstance(colors, str) else colors[0]
        if face == 'bottom':
            return sole or shoe
        if v >= 12 - shoe_rows:
            return sole if (sole and v == 11) else shoe
        return colors if isinstance(colors, str) else colors[v]
    return fn


# ================= MELISA (gótica) =================
def melisa():
    s = Skin()
    HAIR, HAIR2, BLK, GRY = '#16121a', '#241e28', '#141216', '#8c8c94'

    def head(face, u, v, w, h):
        if face in ('top', 'back'):
            return HAIR if (u + v) % 3 else HAIR2
        if face == 'bottom':
            return PALE
        if face in ('left', 'right'):
            return HAIR if (v < 7 or u > 3) else PALE
        if v < 3:
            return HAIR if (u + v) % 4 else HAIR2
        if v == 3:
            return HAIR if u in (0, 1, 3, 4, 7) else PALE
        if v == 4 and u in (1, 2, 5, 6):
            return '#3a3a44' if u in (2, 5) else '#a9a9b6'
        if v == 5 and u in (1, 2, 5, 6):
            return '#55556a' if u in (2, 5) else '#2a2a30'
        if v == 4 and u in (0, 7):
            return HAIR
        if v == 6 and u in (3, 4):
            return '#9a6f78'
        return PALE
    s.paint('head', head)

    def hat(face, u, v, w, h):  # volumen de pelo y pasadores de cruz
        if face == 'top':
            return HAIR2 if (u * 3 + v) % 5 == 0 else HAIR
        if face == 'back':
            return HAIR
        if face in ('left', 'right'):
            if face == 'left' and 1 <= u <= 3 and 1 <= v <= 3:
                return GRY if (u == 2 or v == 2) else None
            return HAIR if (v < 8 and (u + v) % 4 != 0) else (HAIR2 if v < 8 else None)
        if face == 'front':
            if v == 0:
                return HAIR
            if v == 1 and u in (0, 1, 2, 4, 5, 6, 7):
                return HAIR
            if v == 1 and u == 3:
                return GRY  # pasador
            if v == 2 and u in (0, 2, 3, 5, 7):
                return HAIR
            if v == 3 and u in (0, 3, 7):
                return HAIR2
            if v >= 4 and u in (0, 7):
                return HAIR
        return None
    s.paint('head', hat, 1)

    def body(face, u, v, w, h):
        if face == 'top':
            return BLK
        if face == 'bottom':
            return '#1c191d'
        if face == 'front':
            if v == 0:
                return PALE
            if v == 1:
                return '#0b0a0c'  # gargantilla
            if u in (3, 4) and v in (2, 3):
                return GRY if v == 3 else '#0b0a0c'
            if v == 4 and 2 <= u <= 5:
                return GRY  # cruz (brazo)
            if u in (3, 4) and 5 <= v <= 6:
                return GRY
            if v == 8:
                return PALE  # cintura
            if v == 9:
                return '#2b282c' if u not in (3, 4) else '#9a9aa2'  # cinturón y hebilla
            if v >= 10:
                return '#1d1a1e' if u % 2 else '#2a262b'  # falda tableada
            return BLK
        if face == 'back':
            return HAIR if v < 7 else ('#2b282c' if v == 9 else ('#1d1a1e' if u % 2 else '#2a262b') if v >= 10 else BLK)
        if v == 9:
            return '#2b282c'
        if v >= 10:
            return '#1d1a1e'
        return BLK
    s.paint('body', body)

    def body2(face, u, v, w, h):  # pelo largo sobre hombros y cadenas
        if face == 'front':
            if u in (0, 7) and v < 8:
                return HAIR
            if u == 1 and v < 5:
                return HAIR2
            if v == 10 and u in (1, 6):
                return GRY
            if v == 11 and u in (0, 2, 5, 7):
                return GRY
        if face == 'back' and v < 9:
            return HAIR if (u + v) % 5 else HAIR2
        if face in ('left', 'right') and v < 6:
            return HAIR
        return None
    s.paint('body', body2, 1)

    sleeve = arm(BLK, stripes=['#5c5c64', '#18161a'], hand=PALE)
    s.paint('armR', sleeve)
    s.paint('armL', sleeve)

    rows = ['#1d1a1e', '#2a262b', '#1d1a1e', PALE, PALE, '#151316', '#151316', '#6c6c72', '#151316',
            '#151316', '#151316', '#151316']

    def legf(face, u, v, w, h):
        if face == 'top':
            return '#1d1a1e'
        if face == 'bottom':
            return '#0d0c0e'
        if v >= 9:
            return '#5a5a60' if v == 10 else '#0f0e10'
        if face == 'front' and v == 5 and u == 1:
            return GRY  # crucecita en la media
        return rows[v]
    s.paint('legR', legf)
    s.paint('legL', legf)
    s.save('melisa')


# ================= RANA (sudadera de rana) =================
def rana():
    s = Skin()
    G, G2, LG, HAIR = '#5f9b4c', '#4d8640', '#c9dfb0', '#141414'

    def head(face, u, v, w, h):
        if face != 'front':
            return G if (u + v) % 5 else G2
        if v == 0 or u in (0, 7):
            return G
        if v < 3:
            return HAIR
        if v == 3:
            return HAIR if u in (1, 3, 4, 6) else SKIN
        if v == 4 and u in (2, 5):
            return '#203a18'
        if v == 4 and u in (1, 6):
            return '#ffffff'
        if v == 6 and u in (3, 4):
            return '#c0685a'
        if v == 7:
            return G
        return SKIN
    s.paint('head', head)

    def body(face, u, v, w, h):
        if face == 'front' and 2 <= u <= 5 and 3 <= v <= 9:
            return LG
        if face == 'front' and v == 0 and u in (3, 4):
            return SKIN
        return G if (u + v) % 6 else G2
    s.paint('body', body)
    s.paint('armR', arm(G, hand=SKIN))
    s.paint('armL', arm(G, hand=SKIN))
    pants = ['#181818'] * 12

    def legf(face, u, v, w, h):
        if face == 'front' and v in (5, 6) and u in (1, 2):
            return G  # parche de rana
        if v >= 10:
            return '#e8e8e8' if v == 11 else G
        return pants[v]
    s.paint('legR', legf)
    s.paint('legL', legf)
    s.save('rana')


# ================= GATITA ROSA =================
def gatita():
    s = Skin()
    P, B, HAIR = '#f2a7c0', '#141114', '#1b1416'
    s.paint('head', face_basic(HAIR, skin=PALE, eye='#3a2a30', mouth='#d67f95'))

    def hat(face, u, v, w, h):
        if face in ('left', 'right') and 2 <= u <= 5 and 2 <= v <= 6:
            return P if (u in (2, 5) or v in (2, 6)) else '#ffd0de'  # audífonos
        if face == 'top' and v in (3, 4):
            return P  # diadema
        if face == 'back' and v < 7:
            return HAIR
        return None
    s.paint('head', hat, 1)

    def body(face, u, v, w, h):
        if face == 'front' and v == 0 and u in (3, 4):
            return PALE
        if v >= 9:
            return B
        return P if v % 2 == 0 else B
    s.paint('body', body)
    s.paint('armR', arm(P, stripes=[P, B], hand=PALE))
    s.paint('armL', arm(P, stripes=[P, B], hand=PALE))

    def legf(face, u, v, w, h):
        if v < 4:
            return B
        if v < 6:
            return PALE
        if v >= 10:
            return '#f5f5f5'
        if face == 'front' and v in (7, 8) and u in (1, 2):
            return '#ffffff'  # conejito
        return '#f8dce6' if v % 2 else '#ffffff'
    s.paint('legR', legf)
    s.paint('legL', legf)
    s.save('gatita')


# ================= ALCALDE (traje negro, sombrero, bigote) =================
def alcalde():
    s = Skin()
    HAIR, SUIT, SUIT2 = '#1a1414', '#17171b', '#222228'

    def extra(u, v):
        if v == 5 and 1 <= u <= 6:
            return '#3a2a22' if u not in (3, 4) else None  # bigote
        if v == 6 and u in (1, 6):
            return '#3a2a22'
        return None
    s.paint('head', face_basic(HAIR, skin='#efcdb6', eye='#1a1a22', bangs=2, mouth='#8c5446', extra=extra))

    def body(face, u, v, w, h):
        if face == 'front':
            if u in (3, 4) and v < 9:
                return '#e8e8ec' if v < 2 else ('#0e0e10' if u == 3 or v < 4 else '#e8e8ec')
            if u in (2, 5) and v < 6:
                return SUIT2
            if v == 9:
                return '#0c0c0e' if u not in (3, 4) else '#b8a070'
            if v == 6 and u in (1, 6):
                return '#d8c060'  # botón dorado
        return SUIT if (u + v) % 7 else SUIT2
    s.paint('body', body)
    s.paint('armR', arm(SUIT, hand='#efcdb6', cuff='#e8e8ec'))
    s.paint('armL', arm(SUIT, hand='#efcdb6', cuff='#e8e8ec'))
    s.paint('legR', leg(SUIT, shoe='#0b0b0b'))
    s.paint('legL', leg(SUIT, shoe='#0b0b0b'))
    s.save('alcalde')


# ================= BISABUELO (recuerdo en sepia) =================
def bisabuelo():
    s = Skin()

    def extra(u, v):
        if v >= 5 and 1 <= u <= 6 and not (v == 5 and u in (3, 4)):
            return '#cfcfcf' if (u + v) % 3 else '#b9b9b9'  # barba
        return None
    s.paint('head', face_basic('#bdbdbd', skin='#e8c4a6', eye='#222222', bangs=2, extra=extra))
    s.paint('body', lambda f, u, v, w, h: '#5a4632' if not (f == 'front' and u in (3, 4)) else '#d8d0c0')
    s.paint('armR', arm('#5a4632', hand='#e8c4a6'))
    s.paint('armL', arm('#5a4632', hand='#e8c4a6'))
    s.paint('legR', leg('#3f3226', shoe='#1d1611'))
    s.paint('legL', leg('#3f3226', shoe='#1d1611'))
    s.save('bisabuelo')


# ================= DIABLITO =================
def diablito():
    s = Skin()
    R, R2, B, HAIR = '#a3192a', '#6e0f1b', '#121012', '#151012'
    s.paint('head', face_basic(HAIR, skin='#f0d0c4', eye='#c01828', eye2='#ff5a5a', mouth='#7a2a2a'))

    def hat(face, u, v, w, h):
        if face == 'front' and v < 3:
            return HAIR
        if face == 'front' and v == 6 and u in (2, 5):
            return '#ffffff'  # colmillitos
        if face == 'back':
            return HAIR
        return None
    s.paint('head', hat, 1)

    def body(face, u, v, w, h):
        if face == 'front' and 2 <= u <= 5 and 4 <= v <= 6:
            return R if (u + v) % 2 else R2  # emblema
        return B
    s.paint('body', body)
    s.paint('armR', arm(B, stripes=[R, B], hand='#f0d0c4'))
    s.paint('armL', arm(B, stripes=[R, B], hand='#f0d0c4'))
    s.paint('legR', leg([B, B, R2, B, R2, B, R2, B, R2, B, R, R], shoe=R2))
    s.paint('legL', leg([B, B, R2, B, R2, B, R2, B, R2, B, R, R], shoe=R2))
    s.save('diablito')


# ================= TELE (cabeza de televisor) =================
def tele():
    s = Skin()
    F, SC, PU, B = '#6c6c76', '#0c0c10', '#8b6de0', '#121216'

    def head(face, u, v, w, h):
        if face != 'front':
            return F if (u + v) % 4 else '#5a5a64'
        if u in (0, 7) or v in (0, 7):
            return F
        if v == 3 and u in (2, 5):
            return '#ffffff'
        if v == 5 and 2 <= u <= 5:
            return '#ffffff' if u in (2, 5) or v == 5 else SC
        return SC
    s.paint('head', head)

    def body(face, u, v, w, h):
        if face == 'front' and u in (3, 4) and v in (4, 5):
            return PU
        if face == 'front' and v == 9:
            return PU if u in (1, 6) else B
        return B
    s.paint('body', body)
    s.paint('armR', arm(B, stripes=[B, B, B, PU], hand='#e8c4b0'))
    s.paint('armL', arm(B, stripes=[B, B, B, PU], hand='#e8c4b0'))
    s.paint('legR', leg([B, B, B, B, B, PU, B, B, B, B, B, B], shoe='#202024'))
    s.paint('legL', leg([B, B, B, B, B, PU, B, B, B, B, B, B], shoe='#202024'))
    s.save('tele')


# ================= AZUL (gatito azul con bufanda) =================
def azul():
    s = Skin()
    BL, BL2, B, NV = '#7c9be0', '#5d7cc8', '#141418', '#232844'
    s.paint('head', face_basic(BL, skin=PALE, eye='#2c3a70', bangs=3, mouth='#c88a9a'))

    def body(face, u, v, w, h):
        if v < 3:
            return BL if (u + v) % 2 else BL2  # bufanda
        if face == 'front' and v == 3 and u in (5, 6):
            return BL2
        if face == 'front' and ((u in (3, 4) and 5 <= v <= 7) or (v == 6 and 2 <= u <= 5)):
            return BL  # estrella
        return B
    s.paint('body', body)
    s.paint('armR', arm(B, stripes=[BL2, B], hand=PALE))
    s.paint('armL', arm(B, stripes=[BL2, B], hand=PALE))

    def legf(face, u, v, w, h):
        if v >= 10:
            return '#0e0e12'
        if (u * 5 + v * 3) % 11 == 0:
            return '#a8b8e8'  # estrellitas
        return NV
    s.paint('legR', legf)
    s.paint('legL', legf)
    s.save('azul')


# ================= AMARILLO (gorra y chamarra amarilla) =================
def amarillo():
    s = Skin()
    Y, Y2, B = '#e8b830', '#c99a1c', '#141414'
    s.paint('head', face_basic('#1c1410', skin=SKIN, eye='#2a1a10', bangs=3))

    def body(face, u, v, w, h):
        if face == 'front' and 2 <= u <= 5:
            return '#ededed' if not (u in (3, 4) and v in (4, 6)) else '#1a1a1a'
        if face == 'front' and v >= 9:
            return Y if (u + v) % 2 else B  # cuadros
        return Y if (u + v) % 6 else Y2
    s.paint('body', body)
    s.paint('armR', arm(Y, stripes=[Y, Y, B, Y], hand=SKIN))
    s.paint('armL', arm(Y, stripes=[Y, Y, B, Y], hand=SKIN))
    s.paint('legR', leg([B, B, B, Y, B, B, B, Y, B, B, B, B], shoe=Y2))
    s.paint('legL', leg([B, B, B, Y, B, B, B, Y, B, B, B, B], shoe=Y2))
    s.save('amarillo')


# ================= BRUJA (sombrero y túnica morada) =================
def bruja():
    s = Skin()
    P, P2, B, HAIR = '#6a3aa8', '#3c2060', '#151018', '#1c1420'
    s.paint('head', face_basic(HAIR, skin=PALE, eye='#5a3a90', bangs=3))

    def body(face, u, v, w, h):
        if (u * 7 + v * 5) % 9 == 0:
            return P  # estrellas
        return B if (u + v) % 5 else P2
    s.paint('body', body)
    s.paint('armR', arm(B, stripes=[B, B, P2], hand=PALE))
    s.paint('armL', arm(B, stripes=[B, B, P2], hand=PALE))
    s.paint('legR', leg([B] * 9 + [P2] * 3, shoe='#0c0a0e'))
    s.paint('legL', leg([B] * 9 + [P2] * 3, shoe='#0c0a0e'))
    s.save('bruja')


if __name__ == '__main__':
    for f in (melisa, rana, gatita, alcalde, bisabuelo, diablito, tele, azul, amarillo, bruja):
        f()
    print('skins listos')
