#!/usr/bin/env python3
"""Analiza un video/audio de referencia para sincronizar una animación nueva (solo numpy + ffmpeg).

  python3 tools/analizar_audio.py referencia.mp4 proyectos/NUEVO

Genera en la carpeta del proyecto:
  audio.wav          audio extraído (48 kHz estéreo), listo para el compositor
  cortes.txt         cambios de plano detectados en el video (si es video)
  golpes.txt         ataques/golpes fuertes del audio (inicio de sílabas y beats), en segundos
  onda.png           forma de onda con los golpes marcados y una regla de segundos
  tomas/             un cuadro de referencia por cada plano
  meme.json          plantilla para llenar (cabecera + letra con tiempos)
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

src, proj = sys.argv[1], sys.argv[2]
os.makedirs(os.path.join(proj, 'tomas'), exist_ok=True)
wav = os.path.join(proj, 'audio.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vn', '-ac', '2', '-ar', '48000', wav], check=True)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
dur = len(x) / 16000

# --- golpes: flujo espectral positivo en ventanas de 1024 / salto 160 (10 ms)
hop, win = 160, 1024
n = (len(x) - win) // hop
frames = np.lib.stride_tricks.as_strided(x, (n, win), (x.strides[0] * hop, x.strides[0]))
spec = np.log1p(np.abs(np.fft.rfft(frames * np.hanning(win), axis=1)) * 10)
flux = np.maximum(spec[1:] - spec[:-1], 0).sum(1)
flux = (flux - np.convolve(flux, np.ones(50) / 50, 'same')).clip(0)
thr = flux.mean() + 1.5 * flux.std()
peaks = [i for i in range(3, len(flux) - 3) if flux[i] > thr and flux[i] == flux[i - 3:i + 4].max()]
times = []
for p in peaks:
    t = (p + 1) * hop / 16000
    if not times or t - times[-1] > 0.08:
        times.append(round(t, 3))
open(os.path.join(proj, 'golpes.txt'), 'w').write('\n'.join(f'{t:.3f}' for t in times) + '\n')

# --- cortes de plano (diferencia entre cuadros consecutivos a 30 fps, 64x64 gris)
cuts = []
has_video = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=index', '-of', 'csv=p=0', src],
                           capture_output=True, text=True).stdout.strip() != ''
if has_video:
    v = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', 'fps=30,scale=64:64,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
    fr = np.frombuffer(v, np.uint8).reshape(-1, 64, 64).astype(np.float32)
    d = np.abs(np.diff(fr, axis=0)).mean((1, 2))
    med = np.median(d) + 1e-3
    cuts = [round((i + 1) / 30, 3) for i in range(len(d)) if d[i] > max(25, 6 * med) and (i == 0 or d[i] >= d[i - 1])]
    open(os.path.join(proj, 'cortes.txt'), 'w').write('\n'.join(f'{t:.3f}' for t in cuts) + '\n')
    marks = [0] + cuts + [dur]
    for k in range(len(marks) - 1):
        tm = (marks[k] + marks[k + 1]) / 2
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{tm:.3f}', '-i', src, '-frames:v', '1', '-vf', 'scale=320:-2',
                        os.path.join(proj, 'tomas', f'toma_{k + 1:02d}_{marks[k]:.2f}-{marks[k + 1]:.2f}.png')])

# --- imagen de la onda
Wd, Hd = max(1200, int(dur * 100)), 220
im = Image.new('RGB', (Wd, Hd), (18, 18, 24))
dr = ImageDraw.Draw(im)
env = np.abs(x)
for px in range(Wd):
    a = env[int(px / Wd * len(env)):int((px + 1) / Wd * len(env)) + 1].max()
    dr.line([(px, Hd / 2 - a * 90), (px, Hd / 2 + a * 90)], fill=(90, 150, 220))
for t in times:
    dr.line([(t / dur * Wd, 0), (t / dur * Wd, 30)], fill=(255, 200, 60))
for t in cuts:
    dr.line([(t / dur * Wd, 0), (t / dur * Wd, Hd)], fill=(255, 60, 60))
for s in range(int(dur) + 1):
    dr.line([(s / dur * Wd, Hd - 14), (s / dur * Wd, Hd)], fill=(200, 200, 200))
    dr.text((s / dur * Wd + 2, Hd - 14), str(s), fill=(200, 200, 200))
im.save(os.path.join(proj, 'onda.png'))

cfg_path = os.path.join(proj, 'meme.json')
if not os.path.exists(cfg_path):
    json.dump({'titulo': 'NUEVO', 'duracion': round(dur, 2), 'audio': 'audio.wav', 'fade_audio': 0.5,
               'cabecera': {'alto': 424, 'lineas': [{'texto': 'Nadie:', 'negrita': True, 'tam': 84, 'x': 36, 'y': 24},
                                                    {'texto': 'Yo cuando ...:', 'tam': 58, 'y': 184, 'centrar': True}]},
               'subtitulos': {'fuente': 'serif', 'tam': 100, 'colores': {'naranja': [223, 125, 33], 'amarillo': [227, 202, 57]}},
               'cortes': cuts,
               'letra': [{'color': 'naranja', 'fin': 1.0, 'palabras': [[0.0, 'Palabra'], [0.4, 'otra']]}]},
              open(cfg_path, 'w'), ensure_ascii=False, indent=1)
print(f'duración {dur:.2f}s, {len(times)} golpes, {len(cuts)} cortes -> {proj}')
