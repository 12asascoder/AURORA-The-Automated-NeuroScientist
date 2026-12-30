"""Signal preparation. aurora_frontend/lib/aurora/dsp.ts mirrors this file; tests compare the two."""
from __future__ import annotations

import re

import numpy as np
from scipy.signal import butter, sosfilt

FS = 160
WINDOW = 480  # 3 s
SOS = butter(4, [1, 45], "bandpass", fs=FS, output="sos")
BANDS = {"theta": (4, 8), "alpha": (8, 13), "beta": (13, 30)}
CHANNELS = ("FC5 FC3 FC1 FCz FC2 FC4 FC6 C5 C3 C1 Cz C2 C4 C6 CP5 CP3 CP1 CPz CP2 CP4 CP6 Fp1 Fpz Fp2 AF7 AF3 AFz AF4 "
            "AF8 F7 F5 F3 F1 Fz F2 F4 F6 F8 FT7 FT8 T7 T8 T9 T10 TP7 TP8 P7 P5 P3 P1 Pz P2 P4 P6 P8 PO7 PO3 POz PO4 PO8 "
            "O1 Oz O2 Iz").split()
_ALIASES = {"t3": "t7", "t4": "t8", "t5": "p7", "t6": "p8"}
_INDEX = {c.lower(): i for i, c in enumerate(CHANNELS)}


def channel_index(label: str) -> int | None:
    """Map labels like 'Fc5.', 'EEG C3-REF' or 'T3' to one of the 64 scalp positions."""
    name = re.sub(r"^eeg[\s_-]*", "", label.strip().lower())
    name = re.split(r"[-\s]", name)[0].rstrip(".")
    return _INDEX.get(_ALIASES.get(name, name))


def resample(x: np.ndarray, fs: float) -> np.ndarray:
    """Windowed-sinc resampling to FS."""
    if fs == FS:
        return x
    n = int(x.shape[1] * FS / fs)
    cut = 0.45 * min(1.0, FS / fs)  # cycles per input sample
    half = int(np.ceil(8 / cut))
    t = np.arange(n) * fs / FS
    base = np.floor(t).astype(int)
    out, norm = np.zeros((x.shape[0], n)), np.zeros(n)
    for k in range(-half, half + 1):
        i = base + k
        d = t - i
        w = 2 * cut * np.sinc(2 * cut * d) * (0.5 + 0.5 * np.cos(np.pi * np.clip(d / (half + 1), -1, 1)))
        w = np.where((i >= 0) & (i < x.shape[1]), w, 0)
        out += x[:, np.clip(i, 0, x.shape[1] - 1)] * w
        norm += w
    return out / norm


def fill(x: np.ndarray, good: np.ndarray, pos: np.ndarray) -> np.ndarray:
    """Replace channels that are missing or bad with a distance-weighted mean of the 4 nearest good ones."""
    out, idx = x.copy(), np.flatnonzero(good)
    for c in np.flatnonzero(~good):
        d2 = ((pos[idx] - pos[c]) ** 2).sum(1)
        near = np.argsort(d2, kind="stable")[:4]
        w = 1 / d2[near]
        out[c] = (w / w.sum()) @ x[idx[near]]
    return out


def clean(x: np.ndarray) -> np.ndarray:
    """Average reference, zero-phase 1-45 Hz band-pass, scale by the median channel deviation."""
    x = x - x.mean(1, keepdims=True)
    x = x - x.mean(0)
    x = sosfilt(SOS, x, axis=1)
    x = sosfilt(SOS, x[:, ::-1], axis=1)[:, ::-1]
    scale = np.median(x.std(1))
    if not scale > 0:
        raise ValueError("The recording is flat: no brain signal was found.")
    return np.clip(x / scale, -10, 10).astype(np.float32)


def whitener(cov: np.ndarray) -> np.ndarray:
    """Matrix that makes channels uncorrelated and equally strong, so different heads and caps look alike."""
    w, v = np.linalg.eigh(cov)
    return (v / np.sqrt(np.maximum(w, 0) + 0.02)) @ v.T


def align(x: np.ndarray) -> np.ndarray:
    """Remove what is particular to this person, using the whole recording and no labels."""
    x = x.astype(float)
    return np.clip(whitener(x @ x.T / x.shape[1]) @ x, -10, 10).astype(np.float32)


def quality_features(x: np.ndarray) -> np.ndarray:
    """Per-channel features at FS, before cleaning, for the trained channel-quality model."""
    x = x - x.mean(1, keepdims=True)
    sd = x.std(1) + 1e-6
    d = np.diff(x, axis=1)
    med = np.median(sd)
    rough = d.std(1) / sd
    peak = np.abs(d).max(1) / (d.std(1) + 1e-6)
    t = np.median(x, axis=0)
    corr = (x * t).mean(1) / (sd * (t.std() + 1e-6))
    return np.stack([np.log(sd / med), np.log(sd / med) ** 2, np.log(rough + 1e-6), np.log(peak + 1e-6), corr], 1)


def _taper() -> np.ndarray:
    return 0.5 - 0.5 * np.cos(2 * np.pi * np.arange(WINDOW) / WINDOW)


def spectrum(windows: np.ndarray) -> np.ndarray:
    """Hann power spectrum, (..., 480) to (..., 1-40 Hz in 1/3 Hz steps)."""
    return np.abs(np.fft.rfft(windows * _taper(), axis=-1))[..., 3:121] ** 2 / WINDOW


def band_power(spec: np.ndarray, band: str) -> np.ndarray:
    lo, hi = BANDS[band]
    return np.log10(spec[..., lo * 3 - 3: hi * 3 - 3].mean(-1) + 1e-9)
