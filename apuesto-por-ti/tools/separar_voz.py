"""Separate vocals / instrumental with an MDX-Net ONNX model (UVR models), CPU only, no torch.

usage: python3 tools/separar_voz.py <model.onnx> <song.wav> <out_dir> [--no-denoise]
  -> out_dir/vocals.wav + out_dir/instrumental.wav  (44.1 kHz stereo)

Models (GitHub releases are reachable from this environment; HuggingFace is not):
  https://github.com/TRvlvr/model_repo/releases/download/all_public_uvr_models/Kim_Vocal_2.onnx
  https://github.com/TRvlvr/model_repo/releases/download/all_public_uvr_models/UVR-MDX-NET-Voc_FT.onnx
Both take [batch, 4, 3072, 256] spectrogram chunks (n_fft 7680, hop 1024). ~2-4 min for a 3 min song.
"""
import sys, os, time
import numpy as np, soundfile as sf, onnxruntime as ort

N_FFT, HOP, DIM_F, DIM_T = 7680, 1024, 3072, 256
CHUNK = HOP * (DIM_T - 1)
N_BINS = N_FFT // 2 + 1
WIN = (0.5 - 0.5 * np.cos(2 * np.pi * np.arange(N_FFT) / N_FFT)).astype(np.float32)  # periodic hann


def stft(x):  # x [M, CHUNK] -> [M, N_BINS, DIM_T] complex (torch.stft center=True, reflect pad)
    xp = np.pad(x, ((0, 0), (N_FFT // 2, N_FFT // 2)), mode="reflect")
    idx = np.arange(DIM_T)[:, None] * HOP + np.arange(N_FFT)[None, :]
    fr = xp[:, idx] * WIN  # [M, DIM_T, N_FFT]
    return np.fft.rfft(fr, axis=-1).transpose(0, 2, 1)


def istft(X):  # X [M, N_BINS, DIM_T] -> [M, CHUNK]
    fr = np.fft.irfft(X.transpose(0, 2, 1), n=N_FFT, axis=-1) * WIN  # [M, DIM_T, N_FFT]
    L = N_FFT + HOP * (DIM_T - 1)
    out = np.zeros((X.shape[0], L), np.float64)
    env = np.zeros(L, np.float64)
    for i in range(DIM_T):
        out[:, i * HOP:i * HOP + N_FFT] += fr[:, i]
        env[i * HOP:i * HOP + N_FFT] += WIN ** 2
    out /= np.maximum(env, 1e-11)
    return out[:, N_FFT // 2:N_FFT // 2 + CHUNK]


def to_spec(waves):  # [B, 2, CHUNK] -> [B, 4, DIM_F, DIM_T]
    B = waves.shape[0]
    S = stft(waves.reshape(B * 2, CHUNK))  # [B*2, bins, T]
    S = np.stack([S.real, S.imag], 1).reshape(B, 2, 2, N_BINS, DIM_T).reshape(B, 4, N_BINS, DIM_T)
    return S[:, :, :DIM_F].astype(np.float32)


def from_spec(S):  # [B, 4, DIM_F, DIM_T] -> [B, 2, CHUNK]
    B = S.shape[0]
    full = np.zeros((B, 4, N_BINS, DIM_T), np.float32)
    full[:, :, :DIM_F] = S
    full = full.reshape(B, 2, 2, N_BINS, DIM_T).reshape(B * 2, 2, N_BINS, DIM_T)
    X = full[:, 0] + 1j * full[:, 1]
    return istft(X).reshape(B, 2, CHUNK)


def main():
    model, song, out_dir = sys.argv[1:4]
    denoise = "--no-denoise" not in sys.argv
    mix, sr = sf.read(song, dtype="float32", always_2d=True)
    assert sr == 44100, "resample to 44.1 kHz first"
    mix = mix.T.copy()
    if mix.shape[0] == 1: mix = np.repeat(mix, 2, 0)
    n = mix.shape[1]
    trim = N_FFT // 2
    gen = CHUNK - 2 * trim
    pad = gen - n % gen
    mp = np.concatenate([np.zeros((2, trim), np.float32), mix, np.zeros((2, pad), np.float32), np.zeros((2, trim), np.float32)], 1)
    opts = ort.SessionOptions(); opts.intra_op_num_threads = os.cpu_count() or 4
    sess = ort.InferenceSession(model, opts, providers=["CPUExecutionProvider"])
    starts = list(range(0, n + pad, gen))
    outs = []
    t0 = time.time()
    for k, i in enumerate(starts):
        w = mp[:, i:i + CHUNK][None]
        spec = to_spec(w)
        pred = sess.run(None, {"input": spec})[0]
        if denoise: pred = 0.5 * pred - 0.5 * sess.run(None, {"input": -spec})[0]
        outs.append(from_spec(pred)[0, :, trim:-trim])
        print(f"chunk {k + 1}/{len(starts)}  {time.time() - t0:.0f}s", flush=True)
    voc = np.concatenate(outs, 1)[:, :n].astype(np.float32)
    inst = mix - voc
    os.makedirs(out_dir, exist_ok=True)
    sf.write(os.path.join(out_dir, "vocals.wav"), voc.T, sr, subtype="PCM_16")
    sf.write(os.path.join(out_dir, "instrumental.wav"), inst.T, sr, subtype="PCM_16")
    print("done", out_dir)


if __name__ == "__main__":
    main()
