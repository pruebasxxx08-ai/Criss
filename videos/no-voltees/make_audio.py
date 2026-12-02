# Música y efectos de sonido sintetizados (numpy), alineados con la voz mediante src/timemap.js.
# Uso: python3 make_audio.py  ->  out/fondo.wav (música + efectos, con la música bajando cuando habla la voz)
import json, re, subprocess, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)
TM = json.loads(re.search(r'=\s*(\[.*\])', open('src/timemap.js').read(), re.S).group(1))
DUR = TM[-1][1]
N = int(DUR * SR) + SR


def V(t):
    """tiempo del guion -> segundo del video"""
    for A, B, a, b in TM:
        if a <= t < b:
            return A + (t - a) / (b - a) * (B - A)
    return TM[-1][1]


mus = np.zeros((N, 2)); sfx = np.zeros((N, 2))


def add(buf, t, x, gain=1.0, pan=0.0):
    i = int(t * SR)
    if x.ndim == 1:
        x = np.stack([x * (1 - max(0, pan)), x * (1 + min(0, pan))], 1)
    n = len(buf); j = min(n, i + len(x))
    if i < n and j > i:
        buf[i:j] += x[: j - i] * gain


def env(n, a=0.005, r=None):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    if r:
        nr = min(n, int(r * SR)); e[-nr:] *= np.linspace(1, 0, nr)
    return e


def tt(d):
    return np.arange(int(d * SR)) / SR


def hz(note):
    names = {'C': -9, 'D': -7, 'E': -5, 'F': -4, 'G': -2, 'A': 0, 'B': 2}
    m = re.match(r'([A-G])([#b]?)(\d)', note); k = names[m[1]] + (1 if m[2] == '#' else -1 if m[2] == 'b' else 0)
    return 440 * 2 ** ((k + (int(m[3]) - 4) * 12) / 12)


def bandnoise(d, lo, hi, tilt=0.0):
    n = int(d * SR); X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X *= ((f > lo) & (f < hi)) * (1 / np.maximum(f, 20)) ** tilt
    y = np.fft.irfft(X, n); return y / (np.abs(y).max() + 1e-9)


def lowpass(x, fc):
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR)
    g = 1 / np.sqrt(1 + (f / fc) ** 4)
    return np.fft.irfft(X * (g[:, None] if x.ndim == 2 else g), len(x), axis=0)

# ---------------- instrumentos ----------------
def marimba(f, d=0.6):
    t = tt(d); return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 30)) * np.exp(-t * 7) * env(len(t))


def pizz(f, d=0.5):
    t = tt(d); return (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(4 * np.pi * f * t) + 0.2 * np.sin(6 * np.pi * f * t)) * np.exp(-t * 9) * env(len(t))


def musicbox(f, d=1.6):
    t = tt(d); return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t * 6) + 0.15 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 12)) * np.exp(-t * 3.2) * env(len(t), 0.002)


def piano(f, d=2.5):
    t = tt(d); h = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (1.6 + k * 0.9)) for k, a in [(1, 1), (2, 0.45), (3, 0.2), (4, 0.1)])
    return h * env(len(t), 0.004, 0.3)


def pad(f, d, att=0.6):
    t = tt(d); x = sum(np.sin(2 * np.pi * f * dt * t + ph) for dt, ph in [(1, 0), (1.004, 1), (0.996, 2), (2.002, 0.5)])
    x += 0.3 * np.sin(2 * np.pi * f * 3 * t)
    return x / 4 * env(len(t), att, min(d * 0.5, 1.2))


def bell(f, d=2.0):
    t = tt(d); return sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * dk) for k, a, dk in [(1, 1, 2.5), (2.76, 0.5, 4), (5.4, 0.25, 7), (8.9, 0.1, 10)]) * env(len(t), 0.002)

# ---------------- efectos ----------------
def boom(d=1.6, f0=90, f1=38):
    t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 6); ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) * np.exp(-t * 2.4) + 0.5 * bandnoise(d, 30, 1500, 0.5) * np.exp(-t * 9)) * env(len(t), 0.002)


def hit(d=1.2):  # golpe de orquesta: grave + acorde disonante
    t = tt(d); x = boom(d, 120, 45) * 0.9
    for f in [hz('D3'), hz('A3'), hz('D#4'), hz('A4')]:
        x += 0.18 * np.sign(np.sin(2 * np.pi * f * t)) * np.exp(-t * 5)
    return lowpass(x, 2500) * env(len(t), 0.002)


def whoosh(d=0.6, up=True):
    n = bandnoise(d, 300, 6000, 0.3); t = tt(d); k = t / d
    e = np.sin(np.pi * (k ** (0.6 if up else 1.6))) ** 2
    return n * e


def pop(f=600):
    t = tt(0.12); fr = f * (1 + 2.5 * t / 0.12); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 30)


def boing(f=180):
    t = tt(0.45); fr = f * (1 + 1.2 * t / 0.45) * (1 + 0.12 * np.sin(2 * np.pi * 18 * t)); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 6)


def bonk():
    t = tt(0.35); return (np.sin(2 * np.pi * 520 * t) * np.exp(-t * 30) + 0.7 * np.sin(2 * np.pi * 180 * t) * np.exp(-t * 14) + 0.4 * bandnoise(0.35, 500, 4000) * np.exp(-t * 60))


def twinkle(n=5):
    x = np.zeros(int(0.9 * SR))
    for i in range(n):
        b = bell(hz('C6') * 2 ** ([0, 4, 7, 12, 16][i % 5] / 12), 0.6) * 0.5; i0 = int(i * 0.08 * SR); x[i0:i0 + len(b)] += b[: len(x) - i0]
    return x


def thud():
    t = tt(0.4); return np.sin(2 * np.pi * 70 * t) * np.exp(-t * 12) + 0.4 * bandnoise(0.4, 40, 400) * np.exp(-t * 20)


def splash():
    t = tt(0.7); return bandnoise(0.7, 800, 9000, 0.2) * np.exp(-t * 6) * env(len(t), 0.005)


def rustle(d=0.8):
    t = tt(d); g = (rng.random(len(t)) < 0.004).astype(float); g = np.convolve(g, np.exp(-np.arange(400) / 60), 'same')
    return bandnoise(d, 1500, 8000) * (0.3 + g) * np.sin(np.pi * t / d)


def heartbeat():
    return np.concatenate([thud() * 1.0, np.zeros(int(0.03 * SR))])[: int(0.25 * SR)]


def honk():
    t = tt(0.32); x = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in [370, 466]) * 0.3; return lowpass(x, 1800) * env(len(t), 0.01, 0.05)


def brakes():
    t = tt(0.5); return np.sin(2 * np.pi * (2600 + 300 * np.sin(t * 40)) * t) * 0.25 * env(len(t), 0.03, 0.2)


def click():
    t = tt(0.05); return bandnoise(0.05, 1000, 8000) * np.exp(-t * 150)


def scratch():
    t = tt(0.5); f = 800 + 600 * np.sin(2 * np.pi * 3 * t); return bandnoise(0.5, 400, 5000) * 0.4 * np.abs(np.sin(2 * np.pi * np.cumsum(f) / SR / 60)) * env(len(t), 0.01, 0.1)


def whisper(d=1.5):
    t = tt(d); return bandnoise(d, 2500, 9000, 0.2) * (0.5 + 0.5 * np.sin(2 * np.pi * 3.5 * t) ** 2) * np.sin(np.pi * t / d) ** 2

# ---------------- ambientes ----------------
def crickets(t0, t1, g=0.05):
    for c in np.arange(t0, t1, 0.9):
        t = tt(0.25); x = np.sin(2 * np.pi * 4700 * t) * (np.sin(2 * np.pi * 30 * t) > 0) * np.sin(np.pi * t / 0.25)
        add(mus, c + rng.random() * 0.3, x, g, pan=rng.uniform(-0.7, 0.7))


def wind(t0, t1, g=0.12):
    d = t1 - t0; t = tt(d); x = bandnoise(d, 80, 900, 0.8) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.23 * t)) * env(len(t), 0.8, 0.8)
    add(mus, t0, x, g)


def drone(t0, t1, notes=('D2', 'A2'), g=0.16):
    d = t1 - t0
    for nn in notes:
        add(mus, t0, pad(hz(nn), d, 1.0), g / len(notes) * 2)

# ---------------- música por secciones ----------------
def village_tune(t0, t1, g=0.16, bpm=112):
    e = 60 / bpm / 2  # corchea
    mel = ['E5', 'G5', 'C6', 'G5', 'A5', 'G5', 'E5', 'D5', 'C5', 'E5', 'G5', 'E5', 'F5', 'E5', 'D5', None,
           'E5', 'G5', 'C6', 'D6', 'E6', 'D6', 'C6', 'A5', 'G5', 'E5', 'F5', 'D5', 'C5', None, None, None]
    chords = [('C3', 'G3'), ('A2', 'E3'), ('F2', 'C3'), ('G2', 'D3')]
    t = t0; i = 0
    while t < t1 - 0.1:
        if mel[i % 32]:
            add(mus, t, marimba(hz(mel[i % 32])), g, pan=0.15)
        if i % 4 == 0:
            r, f5 = chords[(i // 8) % 4]
            add(mus, t, pizz(hz(r if i % 8 == 0 else f5)), g * 1.1, pan=-0.2)
        if i % 2 == 1:
            add(mus, t, bandnoise(0.06, 5000, 12000) * np.exp(-tt(0.06) * 60), g * 0.25, pan=0.3)
        t += e; i += 1


def lullaby(t0, t1, g=0.13, bpm=76, dark=False):
    e = 60 / bpm / 2
    mel = ['A5', 'C6', 'E6', 'C6', 'B5', 'E5', 'G#5', 'B5', 'A5', 'C6', 'E6', 'A6', 'G#6', 'E6', 'B5', None]
    t = t0; i = 0
    while t < t1 - 0.2:
        if mel[i % 16]:
            add(mus, t, musicbox(hz(mel[i % 16]) * (0.5 if dark else 1)), g, pan=0.25)
        if i % 8 == 0:
            add(mus, t, pad(hz('A2' if (i // 8) % 2 == 0 else 'E2'), min(8 * e, t1 - t), 0.4), g * 0.9)
        t += e; i += 1


def sad_piano(t0, t1, g=0.17, bpm=66):
    b = 60 / bpm
    prog = [('A2', ['A3', 'C4', 'E4']), ('F2', ['F3', 'A3', 'C4']), ('C3', ['C4', 'E4', 'G4']), ('G2', ['G3', 'B3', 'D4'])]
    mel = ['E5', 'C5', 'G5', 'D5']
    t = t0; k = 0
    while t < t1 - 0.5:
        root, ch = prog[k % 4]
        add(mus, t, piano(hz(root), 4 * b), g * 1.1)
        for j, n in enumerate(ch + [ch[1]]):
            add(mus, t + j * b, piano(hz(n), 2.5), g * 0.7, pan=-0.2 + j * 0.12)
        add(mus, t + 2 * b, piano(hz(mel[k % 4]), 2.5), g * 0.6, pan=0.2)
        add(mus, t, pad(hz(ch[0]), min(4 * b, t1 - t), 0.8), g * 0.5)
        t += 4 * b; k += 1


def hopeful(t0, t1, g=0.17, bpm=84):
    b = 60 / bpm
    prog = [('C3', ['C4', 'E4', 'G4']), ('G2', ['G3', 'B3', 'D4']), ('A2', ['A3', 'C4', 'E4']), ('F2', ['F3', 'A3', 'C4'])]
    mel = ['G5', 'D5', 'E5', 'C5', 'E5', 'G5', 'A5', 'F5']
    t = t0; k = 0
    while t < t1 - 0.5:
        root, ch = prog[k % 4]; cres = 0.8 + 0.25 * min(1, (t - t0) / (t1 - t0 + 1e-9))
        add(mus, t, piano(hz(root), 4 * b), g * 1.1 * cres)
        for j in range(8):
            add(mus, t + j * b / 2, piano(hz(ch[j % 3]) * (2 if j >= 4 else 1), 1.8), g * 0.45 * cres, pan=-0.3 + (j % 4) * 0.2)
        add(mus, t, bell(hz(mel[(2 * k) % 8]), 2.0), g * 0.35 * cres, pan=0.3)
        add(mus, t + 2 * b, bell(hz(mel[(2 * k + 1) % 8]), 2.0), g * 0.35 * cres, pan=0.3)
        add(mus, t, pad(hz(ch[0]), min(4 * b, t1 - t), 0.6), g * 0.6 * cres)
        t += 4 * b; k += 1


# ========== PARTITURA (tiempos del guion convertidos con V) ==========
# gancho
drone(V(0), V(3.4) + 0.4, ('D2', 'G#2'), 0.2)
wind(0, V(3.4), 0.10)
add(sfx, V(0.2), whisper(1.4), 0.10, pan=0.5); add(sfx, V(0.8), whisper(1.2), 0.09, pan=-0.5)
for k, s in enumerate(np.arange(V(0.9), V(2.0), 0.45)):
    add(sfx, s, heartbeat(), 0.35)
add(sfx, V(2.1) - 0.25, whoosh(0.3), 0.35); add(sfx, V(2.1), boom(), 0.75); add(sfx, V(2.1), pop(300), 0.3)
add(sfx, V(2.6), hit(), 0.6)
# pueblo (presentación de personajes)
village_tune(V(3.4) - 0.05, V(12), 0.15)
for s in [3.65, 4.17, 4.7, 5.2]:
    add(sfx, V(s), boing(200), 0.18, pan=0.1)
add(sfx, V(4.0), bell(hz('E6'), 0.8), 0.12)  # brillo del espejo
add(sfx, V(7.0), pop(500), 0.3); add(sfx, V(7.0), bell(hz('B4'), 0.6), 0.15)
add(sfx, V(7.6 + 1.78), bonk(), 0.55); add(sfx, V(7.6 + 1.85), twinkle(), 0.18)
for s in np.arange(V(10.2), V(11.9), 0.32):
    add(sfx, s, click() * 0.6, 0.12, pan=-0.3)  # patitas del perro
# leyenda
add(sfx, V(12) - 0.3, whoosh(0.6, up=False), 0.25)
drone(V(12), V(18), ('A1', 'E2', 'F2'), 0.22); lullaby(V(12) + 0.3, V(18), 0.09, dark=True)
wind(V(12), V(18), 0.10); crickets(V(12), V(18), 0.025)
add(sfx, V(13.6), whisper(1.6), 0.12, pan=-0.4)
add(sfx, V(17.2), boom(2.0, 70, 32), 0.6); add(sfx, V(17.2), hit(), 0.35)
# mudanza
village_tune(V(18), V(29.6), 0.15)
tr0, tr1 = V(18), V(18) + 3.2
d = tr1 - tr0; t = tt(d)
add(sfx, tr0, (bandnoise(d, 30, 300, 0.6) * 0.7 + 0.4 * np.sin(2 * np.pi * (42 + 6 * np.sin(t * 3)) * t)) * env(len(t), 0.8, 0.6), 0.22)
add(sfx, V(18.5), pop(700), 0.25)
add(sfx, V(18) + 2.4, honk(), 0.3); add(sfx, V(18) + 2.85, honk(), 0.3)
add(sfx, V(18) + 3.0, brakes(), 0.2)
add(sfx, V(21.5 + 2.25) - 0.35, whoosh(0.4), 0.35); add(sfx, V(21.5 + 2.25), hit(0.8), 0.4)
add(sfx, V(25.35), bell(hz('E6'), 0.3), 0.12); add(sfx, V(25.72), splash(), 0.35)
add(sfx, V(26.6 + 0.3), whoosh(0.3, up=False), 0.2); add(sfx, V(27.2), thud(), 0.6); add(sfx, V(27.25), boing(120), 0.15)
add(sfx, V(28.0), whoosh(0.35), 0.25); add(sfx, V(28.55), rustle(0.9), 0.35)
# noche en la casa
add(sfx, V(29.6) - 0.2, whoosh(0.5, up=False), 0.2)
lullaby(V(29.6), V(36.6), 0.13)
crickets(V(29.6), V(36.6), 0.03)
add(sfx, V(30.0), whisper(1.8), 0.14, pan=0.6); add(sfx, V(31.0), whisper(1.8), 0.13, pan=-0.6)
add(sfx, V(32.6 + 3.05), hit(), 0.45)
# el alcalde
drone(V(36.6), V(43.6), ('D2', 'A2', 'D#3'), 0.18)
for s in np.arange(V(36.6), V(43.6), 60 / 100):
    add(mus, s, pizz(hz('D2')), 0.13)
add(sfx, V(37.6), hit(), 0.5)
add(sfx, V(42.7), hit(), 0.45); add(sfx, V(42.7), bell(hz('D3'), 3.0), 0.25)
# el bosque
drone(V(43.6), V(52.2), ('C2', 'F#2', 'C3'), 0.2)
crickets(V(43.6), V(47.4), 0.035)
for s in np.arange(V(43.6) + 0.2, V(46.2), 0.5):
    add(sfx, s, bandnoise(0.12, 300, 3000) * np.exp(-tt(0.12) * 25), 0.12, pan=-0.2)  # pasos en el pasto
hb = V(45.2)
while hb < V(52.2):
    add(sfx, hb, heartbeat(), 0.35); add(sfx, hb + 0.22, heartbeat() * 0.7, 0.3)
    hb += max(0.45, 1.0 - (hb - V(45.2)) * 0.06)
add(sfx, V(47.4), whisper(3.0), 0.16, pan=0.3)
tr = tt(4.0); add(mus, V(47.4), np.sin(2 * np.pi * np.cumsum(600 + 500 * tr / 4) / SR) * 0.3 * np.sin(np.pi * tr / 4), 0.12)
add(sfx, V(50.6), boom(1.2, 140, 50), 0.5); add(sfx, V(51.35), hit(), 0.5)
add(sfx, V(52.5), whoosh(1.0, up=True), 0.3); add(sfx, V(53.45), boom(), 0.6); add(sfx, V(53.45), bell(hz('A5'), 2.5), 0.2)
# el fantasmita (emoción)
sad_piano(V(53.8), V(68.3), 0.17)
for s, f in [(58.6, 520), (59.4, 600), (60.3, 680)]:
    add(sfx, V(s), pop(f), 0.2)
add(sfx, V(61.1), piano(hz('A2'), 3), 0.25)
for s in np.arange(V(61.8), V(65), 0.7):
    add(sfx, s + rng.random() * 0.2, bell(hz(['C6', 'E6', 'G6', 'A6'][int(s * 3) % 4]), 0.8), 0.07, pan=rng.uniform(-0.6, 0.6))
add(sfx, V(66.15) - 0.2, scratch(), 0.4); add(sfx, V(66.15), hit(), 0.45)
# recuerdo sepia: música de cajita "vieja" + proyector
d = V(71.4) - V(68.3)
old = np.zeros((int(d * SR) + SR, 2)); tmp_mus = mus; mus = old
lullaby(0, d, 0.16, bpm=60)
mus = tmp_mus
old = lowpass(old, 1500)
add(mus, V(68.3), old, 1.0)
for s in np.arange(V(68.3), V(71.4), 1 / 16):
    add(sfx, s, click(), 0.035)
# regreso y final feliz
hopeful(V(71.4), V(80.8), 0.17)
add(sfx, V(71.4), whoosh(0.8), 0.15)
add(sfx, V(74.1 + 1.5), pop(650), 0.25); add(sfx, V(74.1 + 1.6), twinkle(), 0.2)
add(sfx, V(77.6 + 2.55), bonk(), 0.55); add(sfx, V(77.6 + 2.6), boing(150), 0.2); add(sfx, V(77.6 + 2.62), twinkle(), 0.15)
# llamada a suscribirse y vuelta al inicio
drone(V(80.8), DUR, ('D2', 'G#2'), 0.18)
lullaby(V(80.8), V(85), 0.09, dark=True)
add(sfx, V(80.8) + 0.2, pop(500), 0.25)
add(sfx, V(80.8) + 1.42, click(), 0.4); add(sfx, V(80.8) + 1.5, bell(hz('E6'), 1.5), 0.25)
wind(V(85), DUR, 0.12)
add(sfx, V(86), whisper(2.5), 0.16, pan=-0.4)

# ---------------- mezcla ----------------
# reverberación sencilla para la música
ir = rng.standard_normal((int(1.6 * SR), 2)) * np.exp(-np.arange(int(1.6 * SR)) / SR * 4.0)[:, None]
L = 1 << int(np.ceil(np.log2(N + len(ir))))
wet = np.stack([np.fft.irfft(np.fft.rfft(mus[:, c], L) * np.fft.rfft(ir[:, c], L), L)[:N] for c in range(2)], 1)
wet *= np.abs(mus).max() / (np.abs(wet).max() + 1e-9) * 0.35
mus = mus + wet
# la música baja cuando habla la voz
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'out/voz.wav', '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
voz = np.frombuffer(raw, np.int16).astype(float) / 32768
voz = np.pad(voz, (0, max(0, N - len(voz))))[:N]
win = int(0.05 * SR); e = np.sqrt(np.convolve(voz ** 2, np.ones(win) / win, 'same'))
active = (e > 0.02).astype(float)
k = int(0.25 * SR); active = np.convolve(active, np.ones(k) / k, 'same')
duck = 1 - 0.45 * np.clip(active, 0, 1)
mix = mus * duck[:, None] + sfx * (1 - 0.2 * np.clip(active, 0, 1))[:, None]
fade = int(0.25 * SR); mix[: int(0.15 * SR)] *= np.linspace(0, 1, int(0.15 * SR))[:, None]
end = int(DUR * SR); mix[end - fade:end] *= np.linspace(1, 0.3, fade)[:, None]; mix = mix[:end]
mix *= 0.6 / (np.abs(mix).max() + 1e-9)
with wave.open('out/fondo.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes())
print('fondo.wav', round(len(mix) / SR, 2), 's')
