#!/usr/bin/env python3
"""Compone el video final: cabecera de meme + escena 3D + subtítulos palabra a palabra + audio.

Todo el texto (cabecera, letra con tiempos, colores) sale de un archivo JSON de proyecto,
así sirve para cualquier meme. Ver proyectos/gordolfo/meme.json como ejemplo.

Uso:
  python3 tools/composite.py --config proyectos/X/meme.json --scene out/film.mkv --out videos/X.mp4
  python3 tools/composite.py --config proyectos/X/meme.json --scene out/film.mkv --frame 15.3 --png prueba.png
  (--scene también acepta un PNG de la escena para probar un solo cuadro)
Opciones: --fps 60  --crf 17  --sin-cabecera (video sin franja de texto, la escena ocupa todo)
"""
import argparse, json, subprocess, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from texto_animado import SubsNavidad, Rotulos, HeaderNavidad

FONTS = {
    'sans': '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
    'sans_b': '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
    'serif': '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf',
    'serif_b': '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',
}


def font(kind, size, bold=False):
    return ImageFont.truetype(FONTS[kind + ('_b' if bold else '')], int(size))


def make_header(cfg, W):
    hc = cfg['cabecera']
    Hh = hc['alto']
    top, bot = np.array(hc.get('color_arriba', [239, 240, 242])), np.array(hc.get('color_abajo', [221, 222, 225]))
    ys = np.linspace(0, 1, Hh)[:, None, None]
    xs = np.linspace(0, 1, W)[None, :, None]
    base = top * (1 - ys) + bot * ys + (xs - 0.5) * 6
    im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    for ln in hc['lineas']:
        f = font(ln.get('fuente', 'sans'), ln.get('tam', 58), ln.get('negrita', False))
        w = d.textlength(ln['texto'], font=f)
        if w > W - 24:  # achica si no cabe
            f = font(ln.get('fuente', 'sans'), ln.get('tam', 58) * (W - 24) / w, ln.get('negrita', False))
            w = d.textlength(ln['texto'], font=f)
        x = (W - w) / 2 if ln.get('centrar') else ln.get('x', 36)
        d.text((x, ln['y']), ln['texto'], font=f, fill=tuple(ln.get('color', [12, 12, 12])))
    return im


class Subs:
    def __init__(self, cfg, W, H):
        sc = cfg.get('subtitulos', {})
        self.colors = {k: tuple(v) for k, v in sc.get('colores', {'naranja': [223, 125, 33], 'amarillo': [227, 202, 57]}).items()}
        self.kind, self.size0 = sc.get('fuente', 'serif'), sc.get('tam', 100)
        self.ypos = sc.get('y', 0.5)  # centro vertical relativo a la escena
        self.lines = cfg.get('letra', [])
        self.W, self.H = W, H
        self.cache = {}

    def state(self, t):
        for li, L in enumerate(self.lines):
            if L['palabras'][0][0] <= t < L['fin']:
                return li, sum(1 for w in L['palabras'] if w[0] <= t + 1e-6)
        return None

    def layer(self, li, n):
        if (li, n) in self.cache:
            return self.cache[(li, n)]
        L = self.lines[li]
        text = ' '.join(w[1] for w in L['palabras'][:n])
        full = ' '.join(w[1] for w in L['palabras'])
        tmp = ImageDraw.Draw(Image.new('L', (8, 8)))
        size = self.size0
        f = font(self.kind, size)
        if tmp.textlength(full, font=f) > self.W - 30:
            size = size * (self.W - 30) / tmp.textlength(full, font=f)
            f = font(self.kind, size)
        x = (self.W - tmp.textlength(text, font=f)) / 2
        y = self.H * self.ypos - size * 0.62
        sh = Image.new('L', (self.W, self.H), 0)
        ImageDraw.Draw(sh).text((x + 3, y + 4), text, font=f, fill=150)
        lay = Image.new('RGBA', (self.W, self.H), (0, 0, 0, 0))
        lay.putalpha(sh.filter(ImageFilter.GaussianBlur(4)))
        ImageDraw.Draw(lay).text((x, y), text, font=f, fill=self.colors.get(L.get('color'), (255, 255, 255)) + (255,))
        self.cache[(li, n)] = lay
        return lay


def compose(scene, t, header, subs, rotulos=None):
    sc = Image.fromarray(scene)
    if isinstance(subs, SubsNavidad) or rotulos:
        sc = sc.convert('RGBA')
        if rotulos:
            rotulos.draw(sc, t)
        if isinstance(subs, SubsNavidad):
            subs.draw(sc, t)
        sc = sc.convert('RGB')
    if not isinstance(subs, SubsNavidad):
        st = subs.state(t)
        if st and st[1] > 0:
            sc = Image.alpha_composite(sc.convert('RGBA'), subs.layer(*st)).convert('RGB')
    if isinstance(header, HeaderNavidad):
        header = header.frame(t)
    if header is None:
        return sc
    fr = Image.new('RGB', (sc.width, header.height + sc.height))
    fr.paste(header, (0, 0)); fr.paste(sc, (0, header.height))
    return fr


def probe(path):
    if path.lower().endswith('.png'):
        return Image.open(path).size
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                          '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip().split(',')
    return int(out[0]), int(out[1])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--config', required=True)
    ap.add_argument('--scene', required=True)
    ap.add_argument('--out')
    ap.add_argument('--fps', type=float, default=60)
    ap.add_argument('--crf', type=int, default=17)
    ap.add_argument('--frame', type=float)
    ap.add_argument('--png')
    ap.add_argument('--sin-cabecera', action='store_true')
    a = ap.parse_args()
    cfg = json.load(open(a.config, encoding='utf-8'))
    base = os.path.dirname(os.path.abspath(a.config))
    W, Hs = probe(a.scene)
    header = None if (a.sin_cabecera or 'cabecera' not in cfg) else make_header(cfg, W)
    if header is not None and cfg['cabecera'].get('deco') == 'navidad':
        header = HeaderNavidad(header, cfg)  # gorrito + foquitos animados
    navidad = cfg.get('subtitulos', {}).get('estilo') == 'navidad'
    subs = SubsNavidad(cfg, W, Hs) if navidad else Subs(cfg, W, Hs)
    rotulos = Rotulos(cfg, W, Hs) if cfg.get('rotulos') else None
    if a.frame is not None:
        if a.scene.lower().endswith('.png'):  # prueba con un cuadro suelto de la escena
            arr = np.asarray(Image.open(a.scene).convert('RGB'))
        else:
            raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a.frame), '-i', a.scene, '-frames:v', '1',
                                  '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
            arr = np.frombuffer(raw, np.uint8).reshape(Hs, W, 3)
        compose(arr, a.frame, header, subs, rotulos).save(a.png)
        return
    end = cfg.get('duracion', 30)
    Ht = Hs + ((header.base.height if isinstance(header, HeaderNavidad) else header.height) if header else 0)
    nframes = int(round(end * a.fps))
    dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', a.scene, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{Ht}', '-r', str(a.fps), '-i', '-']
    if cfg.get('audio'):
        fd = cfg.get('fade_audio', 0.5)
        g = cfg.get('ganancia_db', 0)  # sube o baja el volumen (dB); TikTok/Reels suenan bien cerca de -14 LUFS
        af = (f'volume={g}dB,' if g else '') + f'atrim=0:{end},afade=t=out:st={end - fd}:d={fd}'
        cmd += ['-i', os.path.join(base, cfg['audio']), '-filter:a', af,
                '-c:a', 'aac', '-b:a', '256k']
    cmd += ['-c:v', 'libx264', '-preset', 'slow', '-crf', str(a.crf), '-pix_fmt', 'yuv420p', '-profile:v', 'high',
            '-movflags', '+faststart', '-t', str(end), a.out]
    enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    fsz = W * Hs * 3
    for i in range(nframes):
        buf = dec.stdout.read(fsz)
        if len(buf) < fsz:
            print('la escena terminó antes, en el cuadro', i, file=sys.stderr)
            break
        enc.stdin.write(compose(np.frombuffer(buf, np.uint8).reshape(Hs, W, 3), i / a.fps, header, subs, rotulos).tobytes())
        if i % 240 == 0:
            print(f'cuadro {i}/{nframes}', flush=True)
    enc.stdin.close(); enc.wait(); dec.terminate()
    print('listo', a.out)


if __name__ == '__main__':
    main()
