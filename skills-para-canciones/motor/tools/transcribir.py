"""Transcribe the (separated) vocals of a song with Whisper (sherpa-onnx, CPU, no torch).

usage: python3 tools/transcribir.py <model_dir> <vocals.wav> <out.json> [--from S] [--to E] [--lang es]
  model_dir = sherpa-onnx-whisper-turbo (GitHub: k2-fsa/sherpa-onnx releases, tag asr-models)
Splits the vocals at silences into phrases (<= 12 s), transcribes each one and also returns the
syllable onsets inside it, so words can be placed on the beat grid afterwards (see alinear.py).
"""
import sys, json, os, glob
import numpy as np, soundfile as sf, librosa, sherpa_onnx

arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
model_dir, voc_path, out_path = sys.argv[1:4]
T0, T1 = float(arg('--from', 0)), float(arg('--to', 1e9))
lang = arg('--lang', 'es')

enc = sorted(glob.glob(os.path.join(model_dir, '*encoder.int8.onnx')) or glob.glob(os.path.join(model_dir, '*encoder.onnx')))[0]
dec = sorted(glob.glob(os.path.join(model_dir, '*decoder.int8.onnx')) or glob.glob(os.path.join(model_dir, '*decoder.onnx')))[0]
tok = glob.glob(os.path.join(model_dir, '*tokens.txt'))[0]
rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=enc, decoder=dec, tokens=tok, language=lang, task='transcribe',
                                                 num_threads=os.cpu_count() or 4, tail_paddings=-1)

y, sr = librosa.load(voc_path, sr=16000, mono=True)
y = y[int(T0 * sr):int(min(T1, len(y) / sr) * sr)]
hop = 160  # 10 ms
rms = librosa.feature.rms(y=y, frame_length=640, hop_length=hop)[0]
db = 20 * np.log10(rms + 1e-6)
thr = np.percentile(db, 92) - 30
voiced = db > thr
# phrases: voiced runs separated by >= 0.22 s of silence, max 12 s
segs, s, last = [], None, -100
for i, v in enumerate(voiced):
    if v:
        if s is None: s = i
        elif i - last > 22 or (i - s) > 1200: segs.append((s, last + 1)); s = i
        last = i
if s is not None: segs.append((s, last + 1))
segs = [(a, b) for a, b in segs if b - a > 12]

out = []
for a, b in segs:
    ta, tb = max(0, a * hop / sr - 0.12), min(len(y) / sr, b * hop / sr + 0.12)
    clip = y[int(ta * sr):int(tb * sr)]
    st = rec.create_stream(); st.accept_waveform(sr, clip.astype(np.float32)); rec.decode_stream(st)
    txt = st.result.text.strip()
    on = librosa.onset.onset_detect(y=clip, sr=sr, hop_length=hop, units='time', backtrack=False, delta=0.08)
    item = {'t0': round(T0 + ta, 3), 't1': round(T0 + tb, 3), 'text': txt, 'onsets': [round(T0 + ta + float(o), 3) for o in on]}
    ts = getattr(st.result, 'timestamps', None)
    if ts: item['token_t'] = [round(T0 + ta + float(x), 3) for x in ts]; item['tokens'] = list(st.result.tokens)
    out.append(item)
    print(f"{item['t0']:7.2f}-{item['t1']:7.2f}  {txt}", flush=True)
json.dump(out, open(out_path, 'w'), ensure_ascii=False, indent=1)
