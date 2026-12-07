"""Cut the chosen excerpt of the song, add the final 'boom', and build data/timeline.json.

usage: python3 tools/prepare_audio.py <song_full.wav> <instrumental.wav> <out_dir>
(song_full.wav = audio of the reference edit; instrumental.wav = UVR-separated instrumental of it)
"""
import sys, json, os
import numpy as np, soundfile as sf, librosa, scipy.signal as ss

song_path, inst_path, out_dir = sys.argv[1:4]
here = os.path.dirname(os.path.abspath(__file__))
lyr = json.load(open(os.path.join(here, "..", "data", "lyrics.json")))

S, E_MIX, DUR, FPS = 42.345, 86.200, 45.0, 30
END = S + DUR
song, sr = sf.read(song_path, dtype="float32", always_2d=True)
inst, sr2 = sf.read(inst_path, dtype="float32", always_2d=True)
assert sr == sr2
n = lambda t: int(round(t * sr))

out = np.zeros((n(DUR), 2), np.float32)
a = song[n(S):n(E_MIX)]
out[: len(a)] = a
# tail: instrumental only (so the next verse's vocal never starts), crossfaded
xf = n(0.015)
b = inst[n(E_MIX) - xf : n(END)]
pos = len(a) - xf
seg = out[pos : pos + len(b)]
ramp = np.linspace(0, 1, xf)[:, None]
b = b[: len(seg)].copy()
seg[:xf] = seg[:xf] * (1 - ramp) + b[:xf] * ramp
seg[xf:] = b[xf:]
# fade the tail: hold until 86.40 then exponential decay
tt = np.arange(len(out)) / sr + S
g = np.ones(len(out), np.float32)
m = tt > 86.40
g[m] = np.exp(-(tt[m] - 86.40) * 5.2)
out *= g[:, None]
# fade in
fi = n(0.008)
out[:fi] *= np.linspace(0, 1, fi)[:, None]

# synthesized explosion at the final downbeat (song 86.216)
def boom(length=2.6, seed=7):
    rng = np.random.default_rng(seed)
    N = n(length)
    t = np.arange(N) / sr
    f = 32 + 95 * np.exp(-t * 7)                     # pitch drop
    sub = np.sin(2 * np.pi * np.cumsum(f) / sr) * np.exp(-t * 2.3)
    noise = rng.standard_normal(N).astype(np.float32)
    bl, al = ss.butter(2, 900 / (sr / 2), "low")
    rumble = ss.lfilter(bl, al, noise) * np.exp(-t * 3.0) * 2.2
    bh, ah = ss.butter(2, [1800 / (sr / 2), 9000 / (sr / 2)], "band")
    crack = ss.lfilter(bh, ah, noise) * np.exp(-t * 18) * 0.9
    x = sub * 0.9 + rumble + crack
    x[: n(0.004)] *= np.linspace(0, 1, n(0.004))
    x /= np.max(np.abs(x)) + 1e-9
    stereo = np.stack([x, np.roll(x, n(0.0007))], 1)
    return stereo.astype(np.float32)

bm = boom()
p = n(86.216 - S)
L = min(len(bm), len(out) - p)
out[p : p + L] += bm[:L] * 0.42
# gentle limiter to -1 dBFS
peak = np.max(np.abs(out))
lim = 10 ** (-1 / 20)
if peak > lim:
    out = np.tanh(out / peak * 1.15) / np.tanh(1.15) * lim
os.makedirs(out_dir, exist_ok=True)
sf.write(os.path.join(out_dir, "audio.wav"), out, sr, subtype="PCM_16")

# ---------- timeline ----------
y, ysr = librosa.load(song_path, sr=22050, mono=True)
yi, _ = librosa.load(inst_path, sr=22050, mono=True)
hop = 256
_, beats = librosa.beat.beat_track(y=y[: int(153.9 * ysr)], sr=ysr, hop_length=hop, units="time", tightness=200, start_bpm=89)
beats = np.asarray(beats)
k0 = int(np.argmin(np.abs(beats - 43.073)))
downs = beats[k0 % 4 :: 4]
sel = lambda arr: [round(float(x - S), 4) for x in arr if S - 0.01 <= x <= END]

def peaks(sig, lo, hi, thr_pct, min_gap):
    bb, aa = ss.butter(4, [lo / (ysr / 2), hi / (ysr / 2)], "band") if lo > 0 else ss.butter(4, hi / (ysr / 2), "low")
    env = librosa.onset.onset_strength(y=ss.filtfilt(bb, aa, sig), sr=ysr, hop_length=hop)
    ft = librosa.frames_to_time(np.arange(len(env)), sr=ysr, hop_length=hop)
    mm = (ft >= S) & (ft <= END)
    thr = np.percentile(env[mm], thr_pct)
    idx, _ = ss.find_peaks(env, height=thr, distance=int(min_gap * ysr / hop))
    return ft[idx], env[idx] / env[mm].max()

kt, kv = peaks(yi, 0, 140, 90, 0.18)
st_, sv = peaks(yi, 1500, 6000, 88, 0.18)
# per-frame loudness envelope (mix) for audio-reactive visuals
rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=int(ysr / FPS))[0]
rt = np.arange(len(rms)) / FPS
env = np.interp(S + np.arange(int(DUR * FPS)) / FPS, rt, rms)
env = (env / np.percentile(env, 98)).clip(0, 1.2)

lines = []
for ln in lyr["lines"]:
    lines.append({"id": ln["id"], "who": ln["who"], "words": [{"w": w, "t": round(t - S, 4)} for w, t in ln["words"]]})
tl = {
    "song": "Amor Explosivo - MegaR ft. Nyako",
    "songStart": S, "duration": DUR, "fps": FPS,
    "beats": sel(beats), "bars": sel(downs),
    "kicks": [[round(float(t - S), 4), round(float(v), 3)] for t, v in zip(kt, kv) if S <= t <= END],
    "snares": [[round(float(t - S), 4), round(float(v), 3)] for t, v in zip(st_, sv) if S <= t <= END],
    "env": [round(float(x), 3) for x in env],
    "lines": lines,
}
json.dump(tl, open(os.path.join(here, "..", "data", "timeline.json"), "w"), ensure_ascii=False)
print("audio", len(out) / sr, "s  beats", len(tl["beats"]), "bars", tl["bars"][:6], "...", "kicks", len(tl["kicks"]), "snares", len(tl["snares"]))
