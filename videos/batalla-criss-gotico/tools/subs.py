# Subtítulos estilo TikTok sincronizados palabra a palabra con la canción.
# Genera una franja RGBA (1080 x STRIP_H) por fotograma y la codifica con alfa (qtrle .mov)
# para superponerla en y = STRIP_Y sobre el render 3D.
# Uso: python3 tools/subs.py out/final/subs.mov
import math, os, random, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), '..')
FPS, END = 30, 33.0
W, STRIP_Y, STRIP_H = 1080, 820, 840
BOTTOM = 1470 - STRIP_Y          # base del bloque de texto (coordenadas de la franja)
CX, MAXW = 520, 800              # centro horizontal algo a la izquierda (botones de TikTok a la derecha)
BASE, BIG = 124, 172
FONT = os.path.join(ROOT, 'assets', 'fonts', 'Bangers.ttf')
PIXEL = os.path.join(ROOT, 'assets', 'fonts', 'PressStart2P.ttf')

SPK = {'K': (47, 168, 255), 'L': (255, 59, 59), 'N': (255, 212, 0)}
WHITE = (255, 255, 255)
GOLD, GREEN, ORANGE, PINK, RED, CYAN = (255, 200, 58), (57, 255, 106), (255, 138, 31), (255, 107, 213), (255, 36, 64), (90, 235, 255)

# páginas: (hablante, fin, [(texto, t, estilo)]) — estilo: None | color | ('big', color) | ('pixel', color)
P = [
    ('K', 1.0, [('¡OH,', 0.15, None), ('VENGA', 0.333, None), ('YA!', 0.6, None)]),
    ('K', 2.233, [('¿NO PENSABAIS', 1.067, None), ('INVITAR', 1.733, None)]),
    ('K', 3.8, [('AL', 2.233, None), ('PILOTO', 2.467, None), ('MÁS LOCO', 2.8, GOLD)]),
    ('K', 4.75, [('A UN', 3.833, None), ('DUELO', 3.933, None), ('DE', 4.2, None), ('RAP?', 4.433, None)]),
    ('K', 6.0, [('PUES', 4.8, None), ('ATENTAS,', 5.033, None), ('SEÑORITAS', 5.567, PINK)]),
    ('K', 7.1, [('VINE', 6.0, None), ('A ANIMAR', 6.267, None)]),
    ('K', 8.267, [('Y DEMOSTRAR', 7.167, None), ('QUE', 7.5, None), ('NADA', 7.8, None)]),
    ('K', 9.2, [('GANA', 8.267, None), ('A', 8.467, None), ('ESTE PANA DE', 8.733, None)]),
    ('K', 9.5, [('USA', 9.2, ('big', WHITE))]),
    ('K', 10.7, [('VOSOTROS', 9.533, None), ('DOS', 10.433, None)]),
    ('K', 11.42, [('SOIS', 10.7, None), ('COPIAS', 11.067, RED), ('BARATAS', 11.2, RED)]),
    ('K', 12.7, [('VOSOTROS', 11.45, None), ('SOLO', 11.7, None), ('COPIÁIS', 11.933, None)]),
    ('K', 13.15, [('IGUALADAS', 12.7, None)]),
    ('K', 14.6, [('CON MEJOR', 13.2, None), ('CALIDAD', 13.433, CYAN)]),
    ('K', 16.15, [('PERO', 14.667, None), ('POCA', 15.2, None), ('JUGABILIDAD', 15.633, None)]),
    ('K', 17.45, [('Y', 16.2, None), ('NO SOIS', 16.467, None), ('NADA', 17.1, ('big', WHITE))]),
    ('K', 18.333, [('CON EL', 17.5, None), ('BRILLO', 17.967, GOLD)]),
    ('K', 19.25, [('QUE GENERÓ', 18.333, None), ('LA ÉPOCA', 18.533, None), ('PASADA', 18.71, ORANGE)]),
    ('L', 20.0, [('¡MUY', 19.3, None), ('BIEN', 19.5, None), ('DICHO, SÍ SEÑOR!', 19.8, None)]),
    ('N', 21.8, [('CUENTA', 20.067, None), ('CON', 20.333, None), ('NOSOTROS,', 20.5, None), ('CRISS', 20.833, GOLD)]),
    ('K', 23.033, [('AH,', 21.867, None), ('NO...', 22.233, None), ('USTEDES', 22.433, None)]),
    ('K', 23.9, [('NO', 23.033, None), ('TIENEN', 23.367, None), ('OPINIÓN', 23.533, WHITE)]),
    ('K', 24.433, [('TUS', 23.95, None), ('BUGS', 24.2, ('pixel', GREEN))]),
    ('K', 25.3, [('HACEN', 24.433, None), ('TU JUEGO', 24.8, None)]),
    ('K', 26.25, [('UN', 25.3, None), ('BODRIO', 25.733, GREEN)]),
    ('K', 26.9, [('Y', 26.3, None), ('BUENO,', 26.6, None)]),
    ('K', 28.42, [('TÚ', 26.9, None), ('ERES', 27.133, None), ('PURO', 27.767, None), ('FARMEO', 28.133, GOLD)]),
    ('K', 28.8, [('¡FARMEO!', 28.45, ('big', GOLD))]),
    ('K', 30.2, [('VOSOTROS', 28.833, None), ('CUATRO...', 29.3, None)]),
    ('K', 31.3, [('Y YA', 30.2, None), ('SABÉIS', 30.433, None)]),
]

_fonts = {}
def font(path, size):
    k = (path, size)
    if k not in _fonts:
        _fonts[k] = ImageFont.truetype(path, size)
    return _fonts[k]

_cache = {}
def word_img(text, color, size, pixel):
    """Palabra con contorno negro y sombra, a tamaño final (sin escala de animación)."""
    k = (text, color, size, pixel)
    if k in _cache:
        return _cache[k]
    f = font(PIXEL if pixel else FONT, size)
    sw = max(6, round(size * 0.085))
    l, t, r, b = f.getbbox(text, stroke_width=sw)
    pad = sw + 18
    w, h = r - l + pad * 2, b - t + pad * 2
    txt = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(txt)
    d.text((pad - l, pad - t), text, font=f, fill=color + (255,), stroke_width=sw, stroke_fill=(0, 0, 0, 255))
    sh = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((pad - l + 5, pad - t + 8), text, font=f, fill=(0, 0, 0, 150), stroke_width=sw, stroke_fill=(0, 0, 0, 150))
    sh = sh.filter(ImageFilter.GaussianBlur(7))
    out = Image.alpha_composite(sh, txt)
    # métrica de la caja de tinta (sin relleno) para maquetar
    ink = (r - l, f.getbbox('HÁ', stroke_width=sw)[3] - f.getbbox('HÁ', stroke_width=sw)[1])
    _cache[k] = (out, pad, ink)
    return _cache[k]

def out_back(u, s=1.9):
    u -= 1
    return u * u * ((s + 1) * u + s) + 1

def layout(page):
    """Reparte las palabras en líneas (máx. MAXW) y devuelve posiciones de centro por palabra."""
    spk, _, words = page
    toks = []
    for text, t, st in words:
        tagged = isinstance(st, tuple) and isinstance(st[0], str)
        big = tagged and st[0] == 'big'
        pixel = tagged and st[0] == 'pixel'
        col = st[1] if tagged else st
        size = BIG if big else (int(BASE * 0.78) if pixel else BASE)
        for part in text.split(' '):
            toks.append(dict(text=part, t=t, col=col, size=size, pixel=pixel, big=big))
    for tk in toks:
        tk['w'] = word_img(tk['text'], WHITE, tk['size'], tk['pixel'])[2][0]
    space = 26
    lines, cur, cw = [], [], 0
    for tk in toks:
        add = tk['w'] + (space if cur else 0)
        if cur and cw + add > MAXW:
            lines.append(cur); cur, cw = [], 0; add = tk['w']
        cur.append(tk); cw += add
    if cur:
        lines.append(cur)
    # escala si una línea no cabe
    for ln in lines:
        lw = sum(tk['w'] for tk in ln) + space * (len(ln) - 1)
        if lw > MAXW:
            k = MAXW / lw
            for tk in ln:
                tk['size'] = int(tk['size'] * k)
                tk['w'] = word_img(tk['text'], WHITE, tk['size'], tk['pixel'])[2][0]
    heights = [max(word_img(tk['text'], WHITE, tk['size'], tk['pixel'])[2][1] for tk in ln) for ln in lines]
    gap = 4
    total = sum(heights) + gap * (len(lines) - 1)
    y = BOTTOM - total
    for ln, lh in zip(lines, heights):
        lw = sum(tk['w'] for tk in ln) + space * (len(ln) - 1)
        x = CX - lw / 2
        for tk in ln:
            tk['cx'] = x + tk['w'] / 2
            tk['cy'] = y + lh / 2
            x += tk['w'] + space
        y += lh + gap
    return spk, toks

PAGES = []
for i, pg in enumerate(P):
    start = pg[2][0][1]
    end = pg[1]
    if i + 1 < len(P):
        end = min(end, P[i + 1][2][0][1])
    spk, toks = layout(pg)
    PAGES.append((start, end, spk, toks))

def frame(t):
    M = 240
    im = Image.new('RGBA', (W + 2 * M, STRIP_H + 2 * M), (0, 0, 0, 0))
    for start, end, spk, toks in PAGES:
        if not (start <= t < end):
            continue
        shown = [tk for tk in toks if t >= tk['t']]
        if not shown:
            continue
        last_t = max(tk['t'] for tk in shown)
        for tk in shown:
            col = tk['col'] if tk['col'] else (SPK[spk] if tk['t'] == last_t else WHITE)
            img, pad, _ = word_img(tk['text'], col, tk['size'], tk['pixel'])
            dt = t - tk['t']
            u = min(1.0, dt / 0.14)
            s = 1.38 - 0.38 * out_back(u)
            if tk['big']:
                s = 1.7 - 0.7 * out_back(min(1.0, dt / 0.18))
            a = min(1.0, dt / 0.045)
            ox = oy = 0.0
            if tk['big'] or tk['pixel']:
                amp = (14 if tk['big'] else 9) * math.exp(-dt * 7)
                rnd = random.Random(int(t * FPS) * 31 + len(tk['text']))
                ox, oy = rnd.uniform(-amp, amp), rnd.uniform(-amp, amp)
                if tk['pixel'] and dt < 0.5 and rnd.random() < 0.35:
                    ox += rnd.choice([-1, 1]) * 12
            if abs(s - 1) > 1e-3:
                img = img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS)
            if a < 1:
                al = img.getchannel('A').point(lambda v: int(v * a))
                img = img.copy(); img.putalpha(al)
            x = round(tk['cx'] - img.width / 2 + ox)
            y = round(tk['cy'] - img.height / 2 + oy)
            im.alpha_composite(img, (x + M, y + M))
    return im.crop((M, M, M + W, M + STRIP_H))

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'out', 'final', 'subs.mov')
    if len(sys.argv) > 2 and sys.argv[2] == '--preview':
        ts = [float(v) for v in sys.argv[3].split(',')]
        for t in ts:
            frame(t).save(f'{out}_{t:.3f}.png')
        sys.exit(0)
    n = round(END * FPS)
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{STRIP_H}', '-r', str(FPS), '-i', '-',
                           '-c:v', 'qtrle', '-pix_fmt', 'argb', out], stdin=subprocess.PIPE)
    for i in range(n):
        ff.stdin.write(frame(i / FPS).tobytes())
    ff.stdin.close(); ff.wait()
    print('ok', out, n, 'frames; overlay at y =', STRIP_Y)
