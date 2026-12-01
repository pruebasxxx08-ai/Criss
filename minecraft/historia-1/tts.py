"""Genera las voces de cada línea con Piper (voces en español, sin internet ni créditos).

python3 tts.py  ->  build/voz/NNN.wav  +  build/timing.json
Modelos en $TTS_DIR (por defecto /tmp/claude-0/tts): vits-piper-<voz>/<voz>.onnx
"""
import glob, json, os, subprocess, wave
from piper import PiperVoice, SynthesisConfig

HERE = os.path.dirname(os.path.abspath(__file__))
TTS = os.environ.get("TTS_DIR", "/tmp/claude-0/tts")
OUT = os.path.join(HERE, "build", "voz")
os.makedirs(OUT, exist_ok=True)

# voz, hablante, velocidad (length_scale: >1 más lento), tono (semitonos)
VOCES = {
    "bis":    ("es_ES-davefx-medium", None, 1.12, -3.0),
    "fed":    ("es_MX-ald-medium", None, 1.0, -1.5),
    "rosa":   ("es_AR-daniela-high", None, 0.95, 2.5),
    "blanca": ("es_ES-sharvard-medium", 1, 0.95, 3.0),
    "leo":    ("es_MX-claude-high", None, 0.95, 3.5),
    "max":    ("es_MX-ald-medium", None, 0.98, 3.0),
    "sombra": ("es_ES-davefx-medium", None, 1.15, -6.0),
    "ramon":  ("es_ES-sharvard-medium", 0, 1.1, -2.0),
    "abog":   ("es_MX-claude-high", None, 1.0, -1.0),
    "nar":    ("es_MX-claude-high", None, 1.12, -4.0),
}
_cache = {}
def voice(name):
    if name not in _cache:
        onnx = glob.glob(f"{TTS}/vits-piper-{name}/*.onnx")[0]
        _cache[name] = PiperVoice.load(onnx, config_path=onnx + ".json")
    return _cache[name]

def dur(p):
    with wave.open(p) as w:
        return w.getnframes() / w.getframerate()

story = json.load(open(os.path.join(HERE, "story.json")))
timing = {}
for ln in story["lineas"]:
    n = f"{ln['id']:03d}"
    final = os.path.join(OUT, n + ".wav")
    if ln["quien"] == "fx" or not ln["texto"]:
        timing[n] = 2.6
        continue
    v, spk, ls, semis = VOCES[ln["quien"]]
    raw = os.path.join(OUT, n + "_raw.wav")
    texto = ln["texto"].replace("¿¡", "¿").replace("!?", "?")
    with wave.open(raw, "wb") as w:
        voice(v).synthesize_wav(texto, w, SynthesisConfig(speaker_id=spk, length_scale=ls, noise_scale=0.7, noise_w_scale=0.85))
    filt = f"rubberband=pitch={2 ** (semis / 12):.4f}:formant=preserved" if semis else "anull"
    if ln["quien"] == "sombra":
        filt += ",aecho=0.8:0.7:60:0.3"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af",
                    filt + ",silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5",
                    "-ar", "44100", "-ac", "1", final], check=True)
    os.remove(raw)
    timing[n] = round(dur(final), 3)
    print(n, ln["quien"], timing[n])
json.dump(timing, open(os.path.join(HERE, "build", "timing.json"), "w"), indent=1)
print("total voz:", round(sum(timing.values()), 1), "s")
