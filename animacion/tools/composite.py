#!/usr/bin/env python3
"""Compone el video final 1080x1080: cabecera del meme + escena 3D (1080x656) + subtítulos palabra a palabra + audio.

Uso:
  python3 tools/composite.py --scene out/film.mkv --audio ref_audio.wav --out salida.mp4 [--fps 60] [--end 28.8] [--crf 16]
  python3 tools/composite.py --scene out/film.mkv --frame 15.3 --png prueba.png   (un solo cuadro, para revisar)
"""
import argparse, json, re, subprocess, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1080, 1080
HEADER_H = 424
SCENE_H = 656
FONT_SANS = '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'
FONT_SANS_B = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
FONT_SERIF = '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf'
ORANGE = (223, 125, 33)
YELLOW = (227, 202, 57)
RED = (226, 12, 12)

HERE = os.path.dirname(os.path.abspath(__file__))


def load_lyrics():
    """Lee la letra (tiempos de cada palabra) directamente de src/face.js para no duplicarla."""
    src = open(os.path.join(HERE, '..', 'src', 'face.js'), encoding='utf-8').read()
    block = src[src.index('export const LYRICS = ['):]
    block = block[:block.index('];') + 1]
    lines = []
    for m in re.finditer(r"\{ c: '([OY])', end: ([0-9.]+), w: \[(.*?)\] \}", block):
        words = [(float(a), b) for a, b, _ in re.findall(r"\[([0-9.]+), '([^']*)', ([0-9]+)\]", m.group(3))]
        lines.append({'c': ORANGE if m.group(1) == 'O' else YELLOW, 'end': float(m.group(2)), 'w': words})
    return lines


def make_header():
    im = Image.new('RGB', (W, HEADER_H))
    # gris claro con un degradado muy suave (como la cabecera del meme)
    top, bot = np.array([239, 240, 242]), np.array([221, 222, 225])
    ys = np.linspace(0, 1, HEADER_H)[:, None]
    xs = np.linspace(0, 1, W)[None, :]
    base = top[None, None, :] * (1 - ys[..., None]) + bot[None, None, :] * ys[..., None]
    base = base + (xs[..., None] - 0.5) * 6  # leve viñeta horizontal
    im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    f1 = ImageFont.truetype(FONT_SANS_B, 84)
    f2 = ImageFont.truetype(FONT_SANS, 58)
    d.text((36, 24), 'Nadie:', font=f1, fill=(12, 12, 12))
    t2 = 'Yo al ver el precio de los psicologos:'
    w2 = d.textlength(t2, font=f2)
    if w2 > W - 24:
        f2 = ImageFont.truetype(FONT_SANS, int(58 * (W - 24) / w2))
        w2 = d.textlength(t2, font=f2)
    d.text(((W - w2) / 2, 184), t2, font=f2, fill=(12, 12, 12))
    t3 = '(absolute autoestima)'
    w3 = d.textlength(t3, font=f2)
    d.text(((W - w3) / 2 + 20, 290), t3, font=f2, fill=RED)
    return im


class Subs:
    def __init__(self):
        self.lines = load_lyrics()
        self.cache = {}

    def state(self, t):
        for li, L in enumerate(self.lines):
            start = L['w'][0][0]
            if start <= t < L['end']:
                n = sum(1 for w in L['w'] if w[0] <= t + 1e-6)
                return li, n
        return None

    def layer(self, li, n):
        key = (li, n)
        if key in self.cache:
            return self.cache[key]
        L = self.lines[li]
        text = ' '.join(w[1] for w in L['w'][:n])
        full = ' '.join(w[1] for w in L['w'])
        size = 100
        font = ImageFont.truetype(FONT_SERIF, size)
        tmp = ImageDraw.Draw(Image.new('L', (10, 10)))
        wfull = tmp.textlength(full, font=font)
        if wfull > W - 30:
            size = int(size * (W - 30) / wfull)
            font = ImageFont.truetype(FONT_SERIF, size)
        wt = tmp.textlength(text, font=font)
        lay = Image.new('RGBA', (W, SCENE_H), (0, 0, 0, 0))
        # sombra suave para que se lea sobre fondos claros
        sh = Image.new('L', (W, SCENE_H), 0)
        x = (W - wt) / 2
        y = SCENE_H * 0.5 - size * 0.62
        ImageDraw.Draw(sh).text((x + 3, y + 4), text, font=font, fill=150)
        sh = sh.filter(ImageFilter.GaussianBlur(4))
        shadow = Image.new('RGBA', (W, SCENE_H), (0, 0, 0, 0))
        shadow.putalpha(sh)
        lay = Image.alpha_composite(lay, shadow)
        ImageDraw.Draw(lay).text((x, y), text, font=font, fill=L['c'] + (255,))
        self.cache[key] = lay
        return lay


def compose(scene_rgb, t, header, subs):
    frame = Image.new('RGB', (W, H))
    frame.paste(header, (0, 0))
    sc = Image.fromarray(scene_rgb)
    st = subs.state(t)
    if st and st[1] > 0:
        sc = sc.convert('RGBA')
        sc = Image.alpha_composite(sc, subs.layer(*st)).convert('RGB')
    frame.paste(sc, (0, HEADER_H))
    return frame


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--scene', required=True)
    ap.add_argument('--audio')
    ap.add_argument('--out')
    ap.add_argument('--fps', type=float, default=60)
    ap.add_argument('--end', type=float, default=28.8)
    ap.add_argument('--crf', type=int, default=16)
    ap.add_argument('--frame', type=float)
    ap.add_argument('--png')
    a = ap.parse_args()
    header = make_header()
    subs = Subs()
    if a.frame is not None:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a.frame), '-i', a.scene, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
        arr = np.frombuffer(raw, np.uint8).reshape(SCENE_H, W, 3)
        compose(arr, a.frame, header, subs).save(a.png)
        return
    nframes = int(round(a.end * a.fps))
    dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', a.scene, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    enc_cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(a.fps), '-i', '-']
    if a.audio:
        fade_st = a.end - 0.5
        enc_cmd += ['-i', a.audio, '-filter:a', f'atrim=0:{a.end},afade=t=out:st={fade_st}:d=0.5', '-c:a', 'aac', '-b:a', '256k']
    enc_cmd += ['-c:v', 'libx264', '-preset', 'slow', '-crf', str(a.crf), '-pix_fmt', 'yuv420p', '-profile:v', 'high',
                '-movflags', '+faststart', '-t', str(a.end), a.out]
    enc = subprocess.Popen(enc_cmd, stdin=subprocess.PIPE)
    fsz = W * SCENE_H * 3
    for i in range(nframes):
        buf = dec.stdout.read(fsz)
        if len(buf) < fsz:
            print('escena más corta de lo esperado en el cuadro', i, file=sys.stderr)
            break
        t = i / a.fps
        arr = np.frombuffer(buf, np.uint8).reshape(SCENE_H, W, 3)
        enc.stdin.write(compose(arr, t, header, subs).tobytes())
        if i % 120 == 0:
            print(f'cuadro {i}/{nframes}', flush=True)
    enc.stdin.close(); enc.wait(); dec.terminate()
    print('listo', a.out)


if __name__ == '__main__':
    main()
