"""Genera skins de 64x64 (formato estándar) para los personajes que solo
llegaron como imagen renderizada: alcalde, abuelo, vecino, más extras."""
from PIL import Image

SKIN = (232, 190, 152)

# (origen_x, origen_y, ancho, alto, fondo) de cada parte en la textura
HEAD, HAT = (0, 0, 8, 8, 8), (32, 0, 8, 8, 8)
BODY, BODY2 = (16, 16, 8, 12, 4), (16, 32, 8, 12, 4)
RARM, LARM = (40, 16, 4, 12, 4), (32, 48, 4, 12, 4)
RLEG, LLEG = (0, 16, 4, 12, 4), (16, 48, 4, 12, 4)


def part(img, p, color):
    ox, oy, w, h, d = p
    for x in range(ox, ox + 2 * d + 2 * w):
        for y in range(oy, oy + d + h):
            img.putpixel((x, y), color)


def front(p):
    ox, oy, w, h, d = p
    return ox + d, oy + d


def px(img, p, x, y, color):
    fx, fy = front(p)
    img.putpixel((fx + x, fy + y), color)


def rect(img, p, x, y, w, h, color):
    for i in range(w):
        for j in range(h):
            px(img, p, x + i, y + j, color)


def sides_rows(img, p, y0, y1, color):
    """Pinta filas y0..y1 en las 4 caras laterales de una parte."""
    ox, oy, w, h, d = p
    for x in range(ox, ox + 2 * d + 2 * w):
        for y in range(oy + d + y0, oy + d + y1):
            img.putpixel((x, y), color)


def base():
    return Image.new("RGBA", (64, 64), (0, 0, 0, 0))


def hands(img, arm_color):
    for a in (RARM, LARM):
        part(img, a, arm_color)
        sides_rows(img, a, 9, 12, SKIN)


def alcalde():
    img = base()
    part(img, HEAD, SKIN)
    # pelo castaño a los lados y atrás
    sides_rows(img, HEAD, 0, 2, (90, 60, 35))
    rect(img, HEAD, 0, 2, 8, 6, SKIN)
    rect(img, HEAD, 1, 3, 2, 1, (40, 30, 20))  # ceja
    rect(img, HEAD, 5, 3, 2, 1, (40, 30, 20))
    px(img, HEAD, 2, 4, (30, 30, 40)); px(img, HEAD, 1, 4, (255, 255, 255))
    px(img, HEAD, 5, 4, (30, 30, 40)); px(img, HEAD, 6, 4, (255, 255, 255))
    # monóculo dorado alrededor del ojo derecho
    for x, y in [(4, 3), (5, 2), (6, 2), (7, 3), (7, 4), (7, 5), (6, 5), (4, 5), (4, 4)]:
        px(img, HEAD, x, y, (230, 180, 40))
    rect(img, HEAD, 1, 6, 6, 1, (120, 70, 30))  # bigote grande
    px(img, HEAD, 0, 7, (120, 70, 30)); px(img, HEAD, 7, 7, (120, 70, 30))
    rect(img, HEAD, 3, 7, 2, 1, (140, 60, 50))
    # traje negro con camisa y corbata blanca
    part(img, BODY, (28, 24, 26))
    rect(img, BODY, 3, 0, 2, 12, (230, 240, 235))
    rect(img, BODY, 3, 1, 2, 5, (210, 230, 225))
    hands(img, (28, 24, 26))
    sides_rows(img, RARM, 8, 9, (230, 240, 235))
    sides_rows(img, LARM, 8, 9, (230, 240, 235))
    part(img, RLEG, (38, 34, 36)); part(img, LLEG, (38, 34, 36))
    sides_rows(img, RLEG, 10, 12, (15, 15, 15)); sides_rows(img, LLEG, 10, 12, (15, 15, 15))
    return img


def abuelo():
    img = base()
    part(img, HEAD, SKIN)
    sides_rows(img, HEAD, 0, 3, (70, 65, 60))
    part(img, HAT, (0, 0, 0, 0))
    ox, oy, w, h, d = HEAD
    for x in range(ox + d, ox + d + w):  # pelo arriba
        for y in range(oy, oy + d):
            img.putpixel((x, y), (70, 65, 60))
    rect(img, HEAD, 0, 0, 8, 2, (70, 65, 60))
    rect(img, HEAD, 1, 2, 2, 1, (170, 170, 170)); rect(img, HEAD, 5, 2, 2, 1, (170, 170, 170))
    px(img, HEAD, 2, 3, (90, 45, 20)); px(img, HEAD, 1, 3, (250, 250, 250))
    px(img, HEAD, 5, 3, (90, 45, 20)); px(img, HEAD, 6, 3, (250, 250, 250))
    rect(img, HEAD, 0, 5, 8, 3, (200, 200, 200))  # barba gris
    rect(img, HEAD, 1, 4, 6, 1, (215, 215, 215))
    rect(img, HEAD, 3, 5, 2, 1, (160, 100, 90))
    part(img, BODY, (100, 116, 124))
    rect(img, BODY, 3, 0, 2, 4, (150, 130, 90))
    rect(img, BODY, 1, 0, 1, 10, (110, 60, 30)); rect(img, BODY, 6, 0, 1, 10, (110, 60, 30))
    rect(img, BODY, 0, 10, 8, 1, (90, 50, 25)); rect(img, BODY, 1, 10, 2, 1, (220, 210, 170))
    rect(img, BODY, 5, 10, 2, 1, (220, 210, 170))
    hands(img, (100, 116, 124))
    part(img, RLEG, (60, 45, 35)); part(img, LLEG, (60, 45, 35))
    sides_rows(img, RLEG, 10, 12, (25, 20, 15)); sides_rows(img, LLEG, 10, 12, (25, 20, 15))
    return img


def vecino():
    img = base()
    part(img, HEAD, SKIN)
    sides_rows(img, HEAD, 0, 3, (200, 200, 200))
    rect(img, HEAD, 0, 0, 8, 2, (185, 170, 140))  # gorra de cuadros
    for i in range(0, 8, 2):
        px(img, HEAD, i, 0, (140, 120, 95))
    rect(img, HEAD, 1, 3, 2, 1, (60, 40, 30)); rect(img, HEAD, 5, 3, 2, 1, (60, 40, 30))
    px(img, HEAD, 1, 4, (240, 150, 150)); px(img, HEAD, 6, 4, (240, 150, 150))
    rect(img, HEAD, 2, 5, 4, 1, (160, 160, 160)); rect(img, HEAD, 3, 6, 2, 1, (130, 130, 130))
    part(img, BODY, (85, 60, 40))
    rect(img, BODY, 3, 0, 2, 3, (240, 240, 240)); rect(img, BODY, 3, 1, 2, 2, (30, 30, 30))
    hands(img, (225, 225, 220))
    for leg in (RLEG, LLEG):
        part(img, leg, (175, 160, 135))
        sides_rows(img, leg, 2, 3, (120, 100, 80)); sides_rows(img, leg, 6, 7, (120, 100, 80))
        sides_rows(img, leg, 10, 12, (60, 45, 30))
    return img


def ladron():
    img = base()
    part(img, HEAD, SKIN)
    sides_rows(img, HEAD, 0, 2, (30, 30, 30))
    rect(img, HEAD, 0, 0, 8, 2, (30, 30, 30))
    rect(img, HEAD, 0, 3, 8, 2, (20, 20, 20))  # antifaz
    px(img, HEAD, 2, 3, (255, 255, 255)); px(img, HEAD, 5, 3, (255, 255, 255))
    rect(img, HEAD, 2, 6, 4, 1, (150, 80, 70))
    part(img, BODY, (240, 240, 240))
    for y in range(0, 12, 2):
        sides_rows(img, BODY, y, y + 1, (25, 25, 25))
    hands(img, (240, 240, 240))
    part(img, RLEG, (40, 40, 60)); part(img, LLEG, (40, 40, 60))
    return img


def oso():
    img = base()
    fur = (110, 70, 40)
    for p in (HEAD, BODY, RARM, LARM, RLEG, LLEG):
        part(img, p, fur)
    rect(img, HEAD, 2, 5, 4, 3, (175, 130, 90))
    rect(img, HEAD, 3, 5, 2, 1, (20, 15, 10))
    px(img, HEAD, 1, 3, (15, 10, 5)); px(img, HEAD, 6, 3, (15, 10, 5))
    rect(img, BODY, 2, 2, 4, 8, (150, 105, 70))
    return img


def aldeano(shirt, pants, hair):
    img = base()
    part(img, HEAD, SKIN)
    sides_rows(img, HEAD, 0, 2, hair)
    rect(img, HEAD, 0, 0, 8, 2, hair)
    px(img, HEAD, 2, 4, (30, 30, 40)); px(img, HEAD, 5, 4, (30, 30, 40))
    rect(img, HEAD, 3, 6, 2, 1, (170, 90, 80))
    part(img, BODY, shirt)
    hands(img, shirt)
    part(img, RLEG, pants); part(img, LLEG, pants)
    return img


if __name__ == "__main__":
    out = "skins/"
    alcalde().save(out + "alcalde.png")
    abuelo().save(out + "abuelo.png")
    vecino().save(out + "vecino.png")
    ladron().save(out + "ladron.png")
    oso().save(out + "oso.png")
    aldeano((200, 60, 60), (50, 50, 90), (60, 40, 20)).save(out + "aldeano1.png")
    aldeano((60, 140, 80), (80, 60, 40), (20, 20, 20)).save(out + "aldeano2.png")
    aldeano((230, 180, 60), (40, 70, 120), (180, 120, 60)).save(out + "aldeano3.png")
    aldeano((30, 30, 30), (30, 30, 30), (90, 90, 90)).save(out + "luto.png")
    print("ok")
