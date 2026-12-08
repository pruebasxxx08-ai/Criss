"""Cut the chosen excerpt of the song and build data/timeline.json (beats, bars, kicks, snares, env, lyrics).

usage: python3 tools/prepare_audio.py out/song.wav out/instrumental.wav out/
  -> out/audio.wav (excerpt, faded, limited) + data/timeline.json
Times in data/lyrics.json are in seconds of the ORIGINAL song; the timeline stores them relative to S.
"""
import sys, json, os
import numpy as np, soundfile as sf, librosa, scipy.signal as ss

song_path, inst_path, out_dir = sys.argv[1:4]
here = os.path.dirname(os.path.abspath(__file__))
lyr = json.load(open(os.path.join(here, '..', 'data', 'lyrics.json'), encoding='utf-8'))

S, DUR, FPS = 107.22, 58.2, 30          # excerpt: "soy experto en otra materia" -> end of the last chorus
FADE0, FADE1 = 164.05, 165.42            # fade-out of the soft outro
BPM, DOWN_PHASE = 112.35, 3              # beats with index % 4 == DOWN_PHASE are bar starts
END = S + DUR

song, sr = sf.read(song_path, dtype='float32', always_2d=True)
n = lambda t: int(round(t * sr))
out = song[n(S):n(END)].copy()
tt = np.arange(len(out)) / sr + S
g = np.ones(len(out), np.float32)
m = tt > FADE0
g[m] = np.clip(1 - (tt[m] - FADE0) / (FADE1 - FADE0), 0, 1) ** 2
out *= g[:, None]
fi = n(0.012)
out[:fi] *= np.linspace(0, 1, fi)[:, None]
peak = np.max(np.abs(out)); lim = 10 ** (-1 / 20)
if peak > lim: out = np.tanh(out / peak * 1.15) / np.tanh(1.15) * lim
os.makedirs(out_dir, exist_ok=True)
sf.write(os.path.join(out_dir, 'audio.wav'), out, sr, subtype='PCM_16')

# ---------- timeline ----------
y, ysr = librosa.load(song_path, sr=22050, mono=True)
yi, _ = librosa.load(inst_path, sr=22050, mono=True)
hop = 256
_, beats = librosa.beat.beat_track(y=yi, sr=ysr, hop_length=hop, units='time', tightness=300, start_bpm=BPM)
beats = np.asarray(beats)
downs = np.array([b for i, b in enumerate(beats) if i % 4 == DOWN_PHASE])
sel = lambda arr: [round(float(x - S), 4) for x in arr if S - 0.01 <= x <= END]


def peaks(sig, lo, hi, thr_pct, min_gap):
    bb, aa = ss.butter(4, [lo / (ysr / 2), hi / (ysr / 2)], 'band') if lo > 0 else ss.butter(4, hi / (ysr / 2), 'low')
    env = librosa.onset.onset_strength(y=ss.filtfilt(bb, aa, sig), sr=ysr, hop_length=hop)
    ft = librosa.frames_to_time(np.arange(len(env)), sr=ysr, hop_length=hop)
    mm = (ft >= S) & (ft <= END)
    thr = np.percentile(env[mm], thr_pct)
    idx, _ = ss.find_peaks(env, height=thr, distance=int(min_gap * ysr / hop))
    return ft[idx], env[idx] / env[mm].max()


kt, kv = peaks(yi, 0, 140, 85, 0.18)
st_, sv = peaks(yi, 1500, 6000, 85, 0.18)
rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=int(ysr / FPS))[0]
rt = np.arange(len(rms)) / FPS
env = np.interp(S + np.arange(int(DUR * FPS)) / FPS, rt, rms)
env = (env / np.percentile(env, 98)).clip(0, 1.2)

lines = [{'id': ln['id'], 'who': ln['who'], 'words': [{'w': w, 't': round(t - S, 4)} for w, t in ln['words']]} for ln in lyr['lines']]
tl = {
    'song': 'Hakari x Kirara - Apuesto por ti', 'songStart': S, 'duration': DUR, 'fps': FPS,
    'beats': sel(beats), 'bars': sel(downs),
    'kicks': [[round(float(t - S), 4), round(float(v), 3)] for t, v in zip(kt, kv) if S <= t <= END],
    'snares': [[round(float(t - S), 4), round(float(v), 3)] for t, v in zip(st_, sv) if S <= t <= END],
    'env': [round(float(x), 3) for x in env],
    'lines': lines,
}
json.dump(tl, open(os.path.join(here, '..', 'data', 'timeline.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('audio', len(out) / sr, 's  beats', len(tl['beats']), 'bars', tl['bars'][:5], '... kicks', len(tl['kicks']), 'snares', len(tl['snares']))
