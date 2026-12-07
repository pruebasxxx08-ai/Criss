# Apertura de boca (0..1) a 60 Hz para cada personaje, sacada de la CANCIÓN (audio/cancion/original.wav).
# La envolvente de la banda de voz (300-3000 Hz) se activa sólo mientras "canta" cada personaje,
# según la lista de palabras de src/timeline.json. Escribe src/lipsync.json.
import json, os, subprocess
import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), '..')
TL = json.load(open(os.path.join(ROOT, 'src', 'timeline.json')))
RATE = 60
SR = 16000


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


x = decode(os.path.join(ROOT, 'audio', 'cancion', 'original.wav'))
n = int(TL['end'] * RATE) + 1
hop = SR // RATE
win = 1024
w = np.hanning(win)
f = np.fft.rfftfreq(win, 1 / SR)
band = (f >= 300) & (f <= 3000)
env = np.zeros(n)
for i in range(n):
    s = i * hop - win // 2
    seg = x[max(0, s):max(0, s) + win]
    if len(seg) < win:
        seg = np.pad(seg, (0, win - len(seg)))
    sp = np.abs(np.fft.rfft(seg * w))
    env[i] = np.sqrt((sp[band] ** 2).sum() + 1e-9)
db = 20 * np.log10(env + 1e-9)

# compuerta por hablante a partir de las palabras
words = sorted(TL['words'], key=lambda q: q[1])
ends = sorted(TL['phraseEnds'])
gates = {}
for i, (wd, t, who) in enumerate(words):
    ns = words[i + 1][1] if i + 1 < len(words) else t + 0.8
    pe = next((e for e in ends if e > t), t + 0.8)
    e = min(ns, pe, t + 1.2)
    g = gates.setdefault(who, np.zeros(n))
    a, b = int((t - 0.03) * RATE), int(e * RATE)
    g[max(0, a):min(n, b)] = 1
ramp = np.ones(3) / 3
active = np.zeros(n, bool)
for g in gates.values():
    active |= g > 0
peak = np.percentile(db[active], 95)
v = np.clip((db - (peak - 9.5)) / 8.5, 0, 1)
# acentuar ataques (sílabas)
d = np.maximum(np.diff(db, prepend=db[0]), 0)
v = np.clip(v * 0.9 + np.clip(d / 12, 0, 0.25), 0, 1)
out = np.zeros_like(v)
for i in range(len(v)):
    prev = out[i - 1] if i else 0
    out[i] = v[i] if v[i] > prev else prev * 0.62 + v[i] * 0.38

res = {'rate': RATE}
for who, g in gates.items():
    g = np.convolve(g, ramp, mode='same')
    res[who] = [round(float(q), 2) for q in out * g]
json.dump(res, open(os.path.join(ROOT, 'src', 'lipsync.json'), 'w'), separators=(',', ':'))
print('ok', {k: (len(q), round(float(np.mean(q)), 3)) for k, q in res.items() if k != 'rate'})
