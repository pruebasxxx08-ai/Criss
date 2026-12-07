# Genera las skins 64x64 que el usuario solo dio como imagen renderizada:
# Kaiser (prota) + su chaqueta (capa aparte para quitársela), Luffy, dos guardias de traje
# y el malo de "Karasu". Formato estándar de Minecraft (brazos de 4 px).
# Uso: python3 tools/make_skins.py   (escribe en assets/skins/)
import os, random
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'skins')


def hexc(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def mix(c1, c2, t):
    return tuple(int(round(c1[i] + (c2[i] - c1[i]) * t)) for i in range(4))


def jit(c, rng, amt=10):
    d = rng.randint(-amt, amt)
    return (max(0, min(255, c[0] + d)), max(0, min(255, c[1] + d)), max(0, min(255, c[2] + d)), c[3])


T = (0, 0, 0, 0)

# Partes: (u, v, w, h, d) de la capa base y de la capa exterior
PARTS = {
    'head': ((0, 0), (32, 0), (8, 8, 8)),
    'body': ((16, 16), (16, 32), (8, 12, 4)),
    'armR': ((40, 16), (40, 32), (4, 12, 4)),
    'armL': ((32, 48), (48, 48), (4, 12, 4)),
    'legR': ((0, 16), (0, 32), (4, 12, 4)),
    'legL': ((16, 48), (0, 48), (4, 12, 4)),
}


def faces(u, v, w, h, d):
    # nombre -> (x0, y0, ancho, alto)
    return {
        'top': (u + d, v, w, d),
        'bottom': (u + d + w, v, w, d),
        'right': (u, v + d, d, h),
        'front': (u + d, v + d, w, h),
        'left': (u + d + w, v + d, d, h),
        'back': (u + 2 * d + w, v + d, w, h),
    }


def paint(im, part, fn, layer=0):
    """fn(face, x, y, W, H) -> color o None. x,y dentro de la cara (y=0 arriba)."""
    base, over, (w, h, d) = PARTS[part]
    u, v = base if layer == 0 else over
    for name, (x0, y0, W, H) in faces(u, v, w, h, d).items():
        for y in range(H):
            for x in range(W):
                c = fn(name, x, y, W, H)
                if c is not None:
                    im.putpixel((x0 + x, y0 + y), c)


def new():
    return Image.new('RGBA', (64, 64), T)


# ---------------------------------------------------------------- KAISER
def kaiser():
    rng = random.Random(4)
    im = new()
    skin = hexc('#f6dccb'); skin_d = hexc('#e8c3ad')
    cream = hexc('#f4eedf'); lav = hexc('#e9e2f6')
    cyan = hexc('#8fe6ff'); blue = hexc('#2f9bff'); deep = hexc('#1a4fd6')
    eye_w = hexc('#ffffff'); eye_b = hexc('#1f7bff'); eye_d = hexc('#0b2f8a')

    def hair_grad(t):  # t: 0 arriba (crema) -> 1 abajo (azul profundo)
        if t < 0.45: return jit(mix(cream, lav, t / 0.45), rng, 6)
        if t < 0.65: return jit(mix(lav, cyan, (t - 0.45) / 0.2), rng, 6)
        if t < 0.85: return jit(mix(cyan, blue, (t - 0.65) / 0.2), rng, 6)
        return jit(mix(blue, deep, (t - 0.85) / 0.15), rng, 6)

    def head(face, x, y, W, H):
        if face == 'top': return jit(mix(cream, lav, 0.25 * rng.random()), rng, 5)
        if face == 'bottom': return skin_d
        if face == 'front':
            if y <= 1: return hair_grad(y / 8)
            if y == 2:  # flequillo irregular
                return hair_grad(0.3) if x in (0, 1, 3, 4, 6, 7) else skin
            if x in (0, 7) and y <= 6: return hair_grad(0.35 + y * 0.09)  # mechones laterales
            if y == 3: return skin if x not in (2, 5) else hair_grad(0.62)
            if y == 4:
                if x == 1: return eye_w
                if x == 2: return eye_b
                if x == 5: return eye_b
                if x == 6: return eye_w
                return skin
            if y == 5:
                if x in (2, 5): return eye_d
                return skin
            return skin if y < 7 else skin_d
        # lados y espalda: pelo con degradado hacia las puntas azules
        if face in ('right', 'left'):
            if face == 'right' and y >= 4 and x <= 1: return skin  # oreja
            if face == 'left' and y >= 4 and x >= 6: return skin
        return hair_grad(y / 7.5)

    paint(im, 'head', head)

    # capa exterior de la cabeza: puntas de pelo que sobresalen
    def head_o(face, x, y, W, H):
        if face == 'top':
            return hair_grad(0.05) if (x + y) % 3 != 0 else None
        if face == 'bottom': return None
        if face == 'front':
            if y == 0: return hair_grad(0.1)
            if y == 1 and x in (0, 2, 3, 5, 7): return hair_grad(0.25)
            if y == 2 and x in (0, 4, 7): return hair_grad(0.5)
            if y == 3 and x in (0, 7): return hair_grad(0.7)
            if y == 4 and x == 7: return hair_grad(0.85)
            return None
        if face == 'back':
            return hair_grad(min(1, y / 7 + 0.05)) if not (y == 7 and x % 2) else None
        # lados
        return hair_grad(min(1, y / 7 + 0.05)) if not (y >= 6 and (x + y) % 2) else None

    paint(im, 'head', head_o, layer=1)

    black = hexc('#15131a'); black2 = hexc('#221f2a'); gold = hexc('#e0ad3a'); gold_d = hexc('#a8761e')
    white = hexc('#efeaf7'); lav2 = hexc('#d9cff0'); maroon = hexc('#6e1220'); red_d = hexc('#8c1a24')

    # cuerpo base (lo que queda al quitarse la chaqueta): camisa negra ajustada con detalles dorados
    def body(face, x, y, W, H):
        if face in ('top', 'bottom'): return black
        if face == 'front':
            if y == 0 and x in (2, 3, 4, 5): return gold
            if y == 1 and x in (3, 4): return gold_d
            if x in (3, 4) and 2 <= y <= 9 and y % 2 == 0: return gold  # botones / cadena
            if y == 10: return gold if x % 3 else gold_d  # cinturón
            if y == 11: return black
            return jit(black2 if (x in (1, 6)) else black, rng, 4)
        if face == 'back':
            if y == 10: return gold_d
            return jit(black, rng, 4)
        if y == 10: return gold_d
        return jit(black, rng, 4)

    paint(im, 'body', body)

    def arm(face, x, y, W, H):
        if face == 'top': return black
        if face == 'bottom': return black2
        if y >= 10: return black2 if y == 11 else gold  # guante con puño dorado
        return jit(black, rng, 4)

    paint(im, 'armR', arm)
    paint(im, 'armL', arm)

    def leg(face, x, y, W, H):
        if face == 'top': return white
        if face == 'bottom': return maroon
        if y <= 3: return jit(white if face != 'back' else lav2, rng, 5)  # muslo claro
        if y == 4: return gold
        if y == 5: return black
        if y == 6: return gold_d if face in ('front', 'back') else black
        if y in (7, 8): return jit(black, rng, 4)
        if y == 9: return gold
        if y == 10: return red_d
        return maroon

    paint(im, 'legR', leg)
    paint(im, 'legL', leg)
    im.save(os.path.join(OUT, 'kaiser.png'))

    # ------- chaqueta (capa "armadura" aparte para poder quitársela)
    co = new()
    red = hexc('#a8202c'); red2 = hexc('#c23a2c'); orange = hexc('#e2602a'); flame = hexc('#f08a36')

    def coat_body(face, x, y, W, H):
        if face in ('top', 'bottom'): return red_d
        if face == 'front':
            if y <= 1:  # cuello alto negro con borde dorado
                if x in (3, 4): return None
                return gold if y == 0 else black
            if x in (3, 4): return None  # abierta en el centro
            if x in (2, 5): return gold  # ribete dorado
            # dibujo de llamas en el pecho
            if (x, y) in ((1, 3), (6, 3), (1, 4), (6, 4), (0, 5), (7, 5)): return flame
            if (x, y) in ((1, 5), (6, 5), (0, 6), (7, 6), (1, 6), (6, 6)): return orange
            if y >= 10: return black if y == 11 else gold_d
            return jit(red if (x + y) % 4 else red2, rng, 6)
        if face == 'back':
            if y <= 1: return gold if y == 0 else black
            if x in (3, 4) and 3 <= y <= 9: return black
            if (x, y) in ((2, 4), (5, 4), (3, 3), (4, 3)): return gold  # emblema
            if y >= 10: return black if y == 11 else gold_d
            return jit(red, rng, 6)
        if y <= 1: return black
        if y >= 10: return black if y == 11 else gold_d
        return jit(red_d if face == 'right' else red, rng, 6)

    paint(co, 'body', coat_body)

    def coat_arm(face, x, y, W, H):
        if face == 'top': return black
        if face == 'bottom': return None
        if y <= 1: return black  # hombrera negra
        if y == 2: return gold
        if y in (6,): return gold_d
        if y == 7: return black
        if y >= 9: return None  # deja ver el guante
        if y == 8: return gold
        return jit(red2 if (x + y) % 3 == 0 else (orange if (face == 'front' and x == 1 and y in (3, 4)) else red), rng, 6)

    paint(co, 'armR', coat_arm)
    paint(co, 'armL', coat_arm)
    co.save(os.path.join(OUT, 'kaiser_chaqueta.png'))


# ---------------------------------------------------------------- LUFFY
def luffy():
    rng = random.Random(7)
    im = new()
    skin = hexc('#f2c9a2'); skin_d = hexc('#dcae86'); hair = hexc('#17151a'); hair2 = hexc('#2a2630')
    red = hexc('#d0272a'); red_d = hexc('#9e1b20'); yellow = hexc('#f4c430'); blue = hexc('#3d6fd0'); blue_d = hexc('#2d559f')
    cuff = hexc('#e9edf5'); sandal = hexc('#7a4a22'); scar = hexc('#b4423c')

    def head(face, x, y, W, H):
        if face == 'top': return jit(hair, rng, 6)
        if face == 'bottom': return skin_d
        if face == 'front':
            if y <= 1: return jit(hair, rng, 6)
            if y == 2: return hair if x in (0, 1, 2, 5, 6, 7) else skin
            if y == 3: return hair if x in (0, 7) else skin
            if y == 4:
                if x in (1, 2, 5, 6): return hexc('#111111') if x in (2, 5) else hexc('#ffffff')
                return hair if x in (0, 7) else skin
            if y == 5:
                if x == 2: return scar
                return skin
            if y == 6:
                if 2 <= x <= 5: return hexc('#7a2a2a') if x in (3, 4) else hexc('#ffffff')  # sonrisa
                return skin
            return skin
        if face in ('right', 'left'):
            if y >= 5: return skin if (face == 'right' and x <= 2) or (face == 'left' and x >= 5) else hair
        return jit(hair if (x + y) % 5 else hair2, rng, 5)

    paint(im, 'head', head)

    def head_o(face, x, y, W, H):
        if face == 'front':
            if y == 2 and x in (0, 3, 6): return hair
            if y == 3 and x in (0, 7): return hair
            return None
        if face in ('left', 'right', 'back'):
            return hair if y <= 5 and (x + y) % 3 else None
        return None

    paint(im, 'head', head_o, layer=1)

    def body(face, x, y, W, H):
        if face in ('top', 'bottom'): return red
        if face == 'front':
            if y >= 11: return blue
            if y in (9, 10): return yellow if (x + y) % 5 else hexc('#d9a81e')
            if x in (0, 1, 6, 7): return jit(red if x in (0, 7) else red_d, rng, 6)
            if (x, y) in ((3, 2), (4, 3), (3, 4), (4, 2)): return scar  # cicatriz en X
            return jit(skin, rng, 4)
        if y >= 11: return blue
        if y in (9, 10): return yellow
        return jit(red, rng, 6)

    paint(im, 'body', body)

    def arm(face, x, y, W, H):
        if face == 'top': return red
        if face == 'bottom': return skin_d
        if y <= 5: return jit(red, rng, 6)
        if y == 6: return red_d
        return jit(skin, rng, 4)

    paint(im, 'armR', arm)
    paint(im, 'armL', arm)

    def leg(face, x, y, W, H):
        if face == 'top': return blue
        if face == 'bottom': return sandal
        if y <= 3: return jit(blue if (x + y) % 4 else blue_d, rng, 6)
        if y == 4: return cuff
        if y == 11: return sandal
        if y == 10 and face == 'front' and x in (1, 2): return sandal
        return jit(skin, rng, 4)

    paint(im, 'legR', leg)
    paint(im, 'legL', leg)
    im.save(os.path.join(OUT, 'luffy.png'))


# ---------------------------------------------------------------- GUARDIAS
def guardia(name, hair_c, tie_c, shoe_c, seed):
    rng = random.Random(seed)
    im = new()
    skin = hexc('#f0d2bc'); skin_d = hexc('#dcb59b'); suit = hexc('#17171d'); suit2 = hexc('#22222a')
    shirt = hexc('#f2f2f4'); glass = hexc('#0b0b0f'); glass_hi = hexc('#4a4a5a')
    hair = hexc(hair_c); hair_d = mix(hair, hexc('#000000'), 0.25)

    def head(face, x, y, W, H):
        if face == 'top': return jit(hair, rng, 6)
        if face == 'bottom': return skin_d
        if face == 'front':
            if y <= 1: return jit(hair, rng, 6)
            if y == 2: return hair if x in (0, 7) or (x + y) % 3 == 0 else skin
            if y == 3: return skin
            if y == 4:  # gafas oscuras
                if 1 <= x <= 6: return glass_hi if x in (1, 5) else glass
                return skin
            if y == 6 and x in (3, 4): return hexc('#a07060')
            return skin
        if face in ('right', 'left') and y >= 3:
            if y == 4: return glass  # patilla de las gafas
            return skin if y >= 5 else hair
        return jit(hair if y < 6 else hair_d, rng, 5)

    paint(im, 'head', head)

    def head_o(face, x, y, W, H):
        if face == 'front': return hair if y == 0 or (y == 1 and x % 2 == 0) else None
        if face in ('back', 'left', 'right'): return hair_d if y <= 2 and (x + y) % 2 else None
        if face == 'top': return hair
        return None

    paint(im, 'head', head_o, layer=1)
    tie = hexc(tie_c)

    def body(face, x, y, W, H):
        if face in ('top', 'bottom'): return suit
        if face == 'front':
            if x in (3, 4) and y <= 5:
                if y == 0: return shirt
                return tie if (y >= 1 and (x == 3 or y <= 4)) else shirt
            if x in (2, 5) and y <= 3: return shirt
            if (x, y) in ((1, 5), (6, 5)): return hexc('#d8d8e0')  # pañuelo / insignia
            if y == 11: return hexc('#0d0d10')
            return jit(suit if x in (0, 7) or y > 4 else suit2, rng, 3)
        return jit(suit, rng, 3)

    paint(im, 'body', body)

    def arm(face, x, y, W, H):
        if face == 'top': return suit
        if face == 'bottom': return skin_d
        if y == 10: return shirt
        if y == 11: return skin
        return jit(suit, rng, 3)

    paint(im, 'armR', arm)
    paint(im, 'armL', arm)

    def leg(face, x, y, W, H):
        if face == 'top': return suit
        if face == 'bottom': return hexc(shoe_c)
        if y >= 10: return hexc(shoe_c)
        return jit(suit, rng, 3)

    paint(im, 'legR', leg)
    paint(im, 'legL', leg)
    im.save(os.path.join(OUT, name + '.png'))


# ---------------------------------------------------------------- MALO "KARASU"
def karasu():
    rng = random.Random(21)
    im = new()
    skin = hexc('#f1d6c6'); skin_d = hexc('#dbb8a4')
    hair = hexc('#1c1a30'); hair2 = hexc('#3b2f6e'); hair3 = hexc('#5b47a8')
    eye = hexc('#7a4cff'); white = hexc('#f3f3f8'); navy = hexc('#1b2442'); navy2 = hexc('#2a3768'); purple = hexc('#6b4fd8')

    def head(face, x, y, W, H):
        if face == 'top': return jit(hair if (x + y) % 3 else hair2, rng, 6)
        if face == 'bottom': return skin_d
        if face == 'front':
            if y <= 1: return jit(hair, rng, 6)
            if y == 2: return hair2 if x in (0, 1, 6, 7) else (hair if x in (2, 5) else skin)
            if y == 3: return hair if x in (0, 7) else skin
            if y == 4:
                if x in (1, 6): return white
                if x in (2, 5): return eye
                return hair if x in (0, 7) else skin
            if y == 6 and x in (3, 4): return hexc('#9a6a62')
            return skin
        if face in ('right', 'left') and y >= 4:
            return skin if (face == 'right' and x <= 1) or (face == 'left' and x >= 6) else hair
        return jit(hair if (x * y) % 4 else hair3, rng, 6)

    paint(im, 'head', head)

    def head_o(face, x, y, W, H):
        if face == 'front':
            if y in (0, 1): return hair2 if x % 2 == 0 else hair
            if y == 2 and x in (0, 3, 7): return hair3
            return None
        if face == 'top': return hair
        return hair if y <= 4 and (x + y) % 2 == 0 else None

    paint(im, 'head', head_o, layer=1)

    six = {(2, 2), (3, 2), (4, 2), (2, 3), (2, 4), (3, 4), (4, 4), (2, 5), (4, 5), (2, 6), (3, 6), (4, 6)}

    def body(face, x, y, W, H):
        if face in ('top', 'bottom'): return white
        if face == 'front':
            if y == 0 and x in (3, 4): return navy
            if x in (0, 7): return navy2
            if (x, y) in ((2, 2), (5, 2)): return purple  # escudo
            if y >= 10: return navy
            return jit(white, rng, 4)
        if face == 'back':
            if (x + 1, y) in {(a, b) for a, b in six}: return navy  # número 6 a la espalda
            if y >= 10: return navy
            return jit(white, rng, 4)
        if y >= 10: return navy
        return jit(navy2, rng, 5)

    paint(im, 'body', body)

    def arm(face, x, y, W, H):
        if face == 'top': return white
        if face == 'bottom': return skin_d
        if y <= 3: return jit(white if face != 'right' else navy2, rng, 4)
        if y == 4: return purple
        return jit(skin, rng, 4)

    paint(im, 'armR', arm)
    paint(im, 'armL', arm)

    def leg(face, x, y, W, H):
        if face == 'top': return navy
        if face == 'bottom': return hexc('#111114')
        if y <= 4: return jit(navy, rng, 5)
        if y == 5: return skin
        if y <= 9: return white
        return hexc('#111114')

    paint(im, 'legR', leg)
    paint(im, 'legL', leg)
    im.save(os.path.join(OUT, 'malo_karasu.png'))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    kaiser()
    luffy()
    guardia('guardia_blanco', '#e9e9ee', '#9a1426', '#121216', 31)
    guardia('guardia_negro', '#141318', '#111114', '#f2f2f4', 37)
    karasu()
    print('ok')
