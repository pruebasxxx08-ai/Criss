"""Mezcla voces + música + efectos, crea los subtítulos (estilo del canal) y arma el video final.

python3 montar.py short|largo   (necesita build/<fmt>_video.mp4 de render.js)
"""
import json, os, subprocess, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(HERE, "build")
SR = 44100
fmt = sys.argv[1] if len(sys.argv) > 1 else "short"
story = json.load(open(os.path.join(HERE, "story.json")))
tl = json.load(open(os.path.join(B, f"timeline_{fmt}.json")))
LINES = {l["id"]: l for l in story["lineas"]}
DUR = tl["duracion"]
N = int(DUR * SR) + SR

def load(p):
    with wave.open(p) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        if w.getnchannels() == 2: a = a.reshape(-1, 2).mean(1)
    return a

def put(buf, a, t, g=1.0):
    i = int(t * SR); j = min(len(buf), i + len(a))
    if j > i: buf[i:j] += a[: j - i] * g

rng = np.random.default_rng(3)
def env(n, a=0.005, r=0.3):
    t = np.arange(n) / SR; e = np.minimum(1, t / a) * np.exp(-t / r); return e

def boom(d=2.6):
    n = int(d * SR); x = rng.standard_normal(n)
    from scipy.signal import lfilter
    y = lfilter([0.035], [1, -0.965], x)  # pasabajos simple
    t = np.arange(n) / SR
    y = y * 14 * np.exp(-t / 0.7) + np.sin(2 * np.pi * (55 - 25 * t) * t) * np.exp(-t / 0.5) * 0.9
    return np.tanh(y * 1.4) * 0.9

def hit(f=55, d=2.2):
    t = np.arange(int(d * SR)) / SR
    y = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.5 * t) + 0.3 * np.sin(2 * np.pi * f * 2.02 * t)) * np.exp(-t / 0.8)
    y += rng.standard_normal(len(t)) * np.exp(-t / 0.05) * 0.3
    return np.tanh(y * 1.2) * 0.8

def pop():
    t = np.arange(int(0.09 * SR)) / SR
    return np.sin(2 * np.pi * (900 + 1800 * t / 0.09) * t) * np.exp(-t / 0.025) * 0.35

def creak(d=1.0):
    t = np.arange(int(d * SR)) / SR
    f = 180 + 60 * np.sin(2 * np.pi * 3 * t)
    y = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.12 * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * t))
    return y * np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.2)

def whoosh(d=0.5):
    n = int(d * SR); x = rng.standard_normal(n); t = np.arange(n) / SR
    return x * np.sin(np.pi * t / d) ** 2 * 0.12

def note(f, d, v=0.2):
    t = np.arange(int(d * SR)) / SR
    y = (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)) * np.exp(-t / 0.9)
    return y * np.minimum(1, t / 0.004) * v

def pad(fs, d, v=0.05):
    t = np.arange(int(d * SR)) / SR
    y = sum(np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * 0.2 * t)) for f in fs)
    return y * np.minimum(1, t / 1.0) * np.minimum(1, (d - t) / 1.0) * v

MOODS = {  # escena -> (acordes, tempo de arpegio, tono)
    "granja1": "calma", "escuela": "tension", "noche": "misterio", "cuarto": "misterio", "sotano": "misterio",
    "mansion": "tension", "granja2": "tension", "final": "calma", "mina": "misterio",
}
CHORDS = {
    "calma":    [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]],
    "misterio": [[220, 261.6, 329.6], [207.7, 261.6, 311.1], [174.6, 220, 261.6], [164.8, 207.7, 246.9]],
    "tension":  [[146.8, 174.6, 220], [155.6, 185, 233.1], [146.8, 174.6, 220], [138.6, 164.8, 207.7]],
}

def music():
    m = np.zeros(N)
    segs = tl["segmentos"]
    # bloques por escena
    blocks = []
    for s in segs:
        if blocks and blocks[-1][0] == s["escena"]: blocks[-1][2] = s["t1"]
        else: blocks.append([s["escena"], s["t0"], s["t1"]])
    for esc, a, b in blocks:
        mood = MOODS.get(esc, "calma"); ch = CHORDS[mood]
        bar = 2.4 if mood == "calma" else 3.0
        t = a; k = 0
        while t < b - 0.2:
            c = ch[k % 4]; d = min(bar, b - t)
            put(m, pad([f / 2 for f in c], d + 0.6, 0.035 if mood != "tension" else 0.045), t)
            step = bar / (6 if mood == "calma" else 4)
            for j in range(int(d / step)):
                f = c[[0, 1, 2, 1, 2, 1][j % 6]] * (2 if mood == "calma" else 1)
                put(m, note(f, 1.4, 0.07 if mood == "calma" else 0.06), t + j * step)
            if mood == "tension":
                put(m, note(c[0] / 2, 0.6, 0.12), t); put(m, note(c[0] / 2, 0.6, 0.1), t + bar * 0.5)
            t += bar; k += 1
    return m

def mix():
    voz = np.zeros(N); fx = np.zeros(N)
    for s in tl["segmentos"]:
        if s["tipo"] != "linea": continue
        l = LINES[s["id"]]
        if l["emoji"]: put(fx, pop(), s["t0"] + 0.06, 0.5)
        if l["quien"] == "fx":
            put(fx, boom(), s["t0"], 1.0); continue
        put(voz, load(os.path.join(B, "voz", f"{s['id']:03d}.wav")), s["audio"], 0.95)
        acts = [a.split(":")[0] for a in l["act"]]
        if "trapdoor_open" in acts: put(fx, creak(0.9), s["t0"] + 0.2, 0.8); put(fx, hit(55), s["t0"] + 0.9, 0.7)
        if "bed_move" in acts: put(fx, creak(1.1) * 0.6, s["t0"] + (s["t1"] - s["t0"]) * 0.35, 0.6)
        if "run" in acts or "push" in acts: put(fx, whoosh(0.45), s["t0"], 0.6)
        if l["id"] in (17, 36, 58, 70): put(fx, hit(49, 2.4), s["t0"], 0.6)
    if tl["segmentos"][0]["tipo"] == "intro": put(fx, hit(55, 2.6), 0.15, 0.7)
    mus = music()
    # baja la música cuando hablan
    duck = np.ones(N)
    v = np.abs(voz); win = int(0.25 * SR)
    cs = np.concatenate([[0], np.cumsum(v)]); idx = np.arange(N)
    lo = np.clip(idx - win // 2, 0, N); hi = np.clip(idx + win // 2, 0, N)
    lvl = (cs[hi] - cs[lo]) / win
    duck = 1 - 0.55 * np.clip(lvl / 0.05, 0, 1)
    out = voz + fx + mus * duck * 0.9
    out = out[: int(DUR * SR)]
    out = out / max(1e-6, np.abs(out).max()) * 0.89
    p = os.path.join(B, f"{fmt}_audio.wav")
    with wave.open(p, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
    return p

def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"

def subs():
    vertical = fmt == "short"
    W, H = (1080, 1920) if vertical else (1920, 1080)
    big = 92 if vertical else 76; lab = 46 if vertical else 40
    y_main = int(H * (0.70 if vertical else 0.86)); y_lab = y_main - int(big * 1.05)
    hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Main,Inter ExtraBold,{big},&H00FFFFFF,&H0000FFFF,&H00100A05,&H96000000,-1,0,0,0,100,100,1,0,1,{8 if vertical else 6},4,5,40,40,0,1
Style: Label,Inter ExtraBold,{lab},&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,2,0,1,5,2,5,40,40,0,1
Style: Top,Inter ExtraBold,{72 if vertical else 64},&H0033E0FF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,1,0,1,7,3,8,40,40,{150 if vertical else 60},1
Style: Card,Inter ExtraBold,{110 if vertical else 104},&H0033E0FF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,2,0,1,9,4,5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []
    CYAN = r"{\1c&HFFF8C8&}"   # acento celeste como en el canal
    maxw = 3 if vertical else 6
    for s in tl["segmentos"]:
        if s["tipo"] != "linea": continue
        l = LINES[s["id"]]
        if not l["texto"]: continue
        words = l["texto"].upper().split()
        chunks, cur = [], []
        for w in words:
            cur.append(w)
            if len(cur) >= maxw or w[-1] in ".!?…," and len(cur) >= 2:
                chunks.append(cur); cur = []
        if cur:
            if chunks and len(cur) == 1 and len(chunks[-1]) < maxw + 1: chunks[-1] += cur
            else: chunks.append(cur)
        total = sum(len(" ".join(c)) for c in chunks)
        t = s["audio"]; end_line = s["audio"] + s["dur"]
        name = story["personajes"][l["quien"]]["nombre"]
        ev.append(f"Dialogue: 1,{ts(s['audio'])},{ts(end_line + 0.25)},Label,,0,0,0,,{{\\pos({W // 2},{y_lab})\\fad(80,80)}}{name}")
        for i, c in enumerate(chunks):
            d = s["dur"] * len(" ".join(c)) / total
            e = t + d if i < len(chunks) - 1 else end_line + 0.25
            txt = " ".join(c)
            # la última palabra con acento de color
            if len(c) > 1: txt = " ".join(c[:-1]) + " " + CYAN + c[-1]
            pop = r"{\fscx80\fscy80\t(0,90,\fscx106\fscy106)\t(90,160,\fscx100\fscy100)}"
            ev.append(f"Dialogue: 2,{ts(t)},{ts(e)},Main,,0,0,0,,{{\\pos({W // 2},{y_main})}}{pop}{txt}")
            t = e
    if vertical:
        ev.append(f"Dialogue: 3,{ts(0)},{ts(DUR - 2.6)},Top,,0,0,0,,¿QUÉ ESCONDE\\NEL BISABUELO?")
        ev.append(f"Dialogue: 4,{ts(DUR - 2.6)},{ts(DUR)},Card,,0,0,0,,{{\\pos({W // 2},{H // 2 - 120})\\fad(150,0)}}¿QUÉ HABÍA\\NABAJO?\\N{{\\fs70\\1c&HFFFFFF&}}MIRA LA HISTORIA\\NCOMPLETA EN EL CANAL")
    else:
        ev.append(f"Dialogue: 4,{ts(0.2)},{ts(3.3)},Card,,0,0,0,,{{\\pos({W // 2},{H // 2 - 60})\\fad(300,300)}}EL SECRETO\\NDEL BISABUELO")
        ev.append(f"Dialogue: 4,{ts(DUR - 2.4)},{ts(DUR)},Card,,0,0,0,,{{\\pos({W // 2},{H // 2})\\fad(200,0)}}¿PARTE 2?\\N{{\\fs64\\1c&HFFFFFF&}}SUSCRÍBETE Y VEN CONMIGO AL BOSQUE")
    p = os.path.join(B, f"{fmt}.ass")
    open(p, "w").write(hdr + "\n".join(ev) + "\n")
    return p

if __name__ == "__main__":
    a = mix(); s = subs()
    video = os.path.join(B, f"{fmt}_video.mp4")
    out = os.path.join(HERE, f"{'short_el_secreto_del_bisabuelo' if fmt == 'short' else 'el_secreto_del_bisabuelo_completo'}.mp4")
    if os.path.exists(video):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-i", a, "-vf", f"ass={s}",
                        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                        "-af", "loudnorm=I=-14:TP=-1.0:LRA=11", "-ar", "44100", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], check=True)
        print("listo:", out)
    else:
        print("audio y subtítulos listos (falta el video):", a, s)
