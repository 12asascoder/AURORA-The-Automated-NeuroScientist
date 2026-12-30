"""Load PhysioNet eegmmidb recordings, clean them and cache the result."""
from __future__ import annotations

import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from aurora_backend import dsp
from aurora_backend.edf import Recording, read_edf

ROOT = Path.home() / ".cache/aurora"
RAW, CACHE = ROOT / "eegmmidb", ROOT / "clean"
RUNS = (1, 2, 3, 4, 7, 8, 11, 12)
STATES = ("eyes_open", "eyes_closed", "left_hand", "right_hand")
POS = np.array(json.loads((Path(__file__).parent / "electrodes.json").read_text()))


def load_raw(subject: int, run: int) -> Recording:
    """Recording with channels in dsp.CHANNELS order and events renamed to STATES."""
    rec = read_edf((RAW / f"S{subject:03d}R{run:02d}.edf").read_bytes())
    order = [dsp.channel_index(c) for c in rec.channels]
    data = np.empty_like(rec.data)
    data[order] = rec.data
    names = {"T0": "eyes_closed" if run == 2 else "eyes_open", "T1": "left_hand", "T2": "right_hand"}
    events = [(o, d, names[lab]) for o, d, lab in rec.events if lab in names]
    if run <= 2:
        events = [(0.0, data.shape[1] / rec.fs, names["T0"])]
    return Recording(list(dsp.CHANNELS), rec.fs, data, events)


def _prepare(job: tuple[int, int]) -> str | None:
    subject, run = job
    out = CACHE / f"S{subject:03d}R{run:02d}.npz"
    if not out.exists():
        rec = load_raw(subject, run)
        if rec.fs != dsp.FS:
            return f"S{subject:03d}R{run:02d}: {rec.fs} Hz"
        np.savez(out, x=dsp.clean(rec.data).astype(np.float16),
                 on=[e[0] for e in rec.events], du=[e[1] for e in rec.events], y=[STATES.index(e[2]) for e in rec.events])
    return None


def prepare() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    jobs = [(s, r) for s in range(1, 110) for r in RUNS]
    with ProcessPoolExecutor(6) as pool:
        skipped = [m for m in pool.map(_prepare, jobs, chunksize=8) if m]
    print("skipped (different sampling rate):", skipped)


def subjects() -> dict[str, list[int]]:
    """People are split, never windows, so test people are entirely unseen."""
    ok = [s for s in range(1, 110) if all((CACHE / f"S{s:03d}R{r:02d}.npz").exists() for r in RUNS)]
    order = np.random.default_rng(7).permutation(ok).tolist()
    return {"test": sorted(order[:20]), "val": sorted(order[20:35]), "train": sorted(order[35:])}


if __name__ == "__main__":
    prepare()
    print({k: len(v) for k, v in subjects().items()}, "test:", subjects()["test"])
