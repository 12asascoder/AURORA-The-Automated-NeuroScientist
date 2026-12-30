"""Minimal EDF/EDF+ reader and writer (https://www.edfplus.info/specs/edf.html)."""
from __future__ import annotations

import re
from dataclasses import dataclass, field

import numpy as np

_FIELDS = (16, 80, 8, 8, 8, 8, 8, 80, 8, 32)  # per-signal header widths
_TAL = re.compile(rb"([+-]\d+(?:\.\d*)?)(?:\x15(\d+(?:\.\d*)?))?\x14([^\x00]*)\x14\x00")


@dataclass
class Recording:
    channels: list[str]
    fs: float
    data: np.ndarray  # (channels, samples), microvolts
    events: list[tuple[float, float, str]] = field(default_factory=list)  # onset s, duration s, label

    @property
    def seconds(self) -> float:
        return self.data.shape[1] / self.fs


def read_edf(buf: bytes) -> Recording:
    if len(buf) < 256 or buf[:8].strip() != b"0":
        raise ValueError("This is not an EDF file.")
    if buf[192:197] == b"EDF+D":
        raise ValueError("Discontinuous EDF+ files (EDF+D) are not supported. Export the recording as continuous.")
    try:
        header, n_rec, rec_s, n_sig = (int(buf[184:192]), int(buf[236:244]), float(buf[244:252]), int(buf[252:256]))
        pos, cols = 256, []
        for width in _FIELDS:
            cols.append([buf[pos + i * width: pos + (i + 1) * width].decode("latin-1").strip() for i in range(n_sig)])
            pos += width * n_sig
        spr = [int(v) for v in cols[8]]
        pmin, pmax, dmin, dmax = ([float(v) for v in cols[i]] for i in (3, 4, 5, 6))
    except ValueError as exc:
        raise ValueError("The EDF header is damaged and could not be read.") from exc
    size = sum(spr)
    available = (len(buf) - header) // (2 * size) if size > 0 else 0
    n_rec = available if n_rec < 0 else min(n_rec, available)
    if n_rec < 1:
        raise ValueError("The EDF file contains no data.")
    raw = np.frombuffer(buf, "<i2", n_rec * size, header).reshape(n_rec, size)
    offs = np.concatenate([[0], np.cumsum(spr)])
    is_ann = [lab.startswith("EDF Annotations") for lab in cols[0]]

    events = []
    for i in (i for i in range(n_sig) if is_ann[i]):
        for rec in raw[:, offs[i]:offs[i + 1]]:
            for onset, dur, text in _TAL.findall(rec.tobytes()):
                for label in text.split(b"\x14"):
                    if label:
                        events.append((float(onset), float(dur or 0), label.decode("utf-8", "replace")))

    signals = [i for i in range(n_sig) if not is_ann[i]]
    if not signals or rec_s <= 0:
        raise ValueError("The EDF file contains no signals.")
    top = max(spr[i] for i in signals)
    signals = [i for i in signals if spr[i] == top]  # EEG channels share the highest rate
    data = np.empty((len(signals), n_rec * top), np.float32)
    for row, i in enumerate(signals):
        if dmax[i] == dmin[i]:
            raise ValueError(f"Channel {cols[0][i]} has an invalid digital range.")
        unit = cols[2][i].lower()
        to_uv = 1e6 if unit == "v" else 1e3 if unit == "mv" else 1.0
        gain = (pmax[i] - pmin[i]) / (dmax[i] - dmin[i])
        data[row] = ((raw[:, offs[i]:offs[i + 1]].reshape(-1) - dmin[i]) * gain + pmin[i]) * to_uv
    return Recording([cols[0][i] for i in signals], top / rec_s, data, sorted(events))


def write_edf(rec: Recording, patient: str = "X X X X", info: str = "Startdate X X X X") -> bytes:
    """Write 1-second records at 1 microvolt per bit, with annotations."""
    fs, n_sig = int(rec.fs), len(rec.channels)
    n_rec = rec.data.shape[1] // fs
    tals = [b"+%d\x14\x14\x00" % r for r in range(n_rec)]
    for onset, dur, label in rec.events:
        if int(onset) < n_rec:
            tals[int(onset)] += b"+%.3f\x15%.3f\x14%s\x14\x00" % (onset, dur, label.encode())
    ann = (max(map(len, tals)) + 1) // 2
    pad = lambda v, w: str(v)[:w].ljust(w).encode("ascii")
    head = (pad(0, 8) + pad(patient, 80) + pad(info, 80) + b"01.01.0100.00.00" + pad(256 * (n_sig + 2), 8)
            + pad("EDF+C", 44) + pad(n_rec, 8) + pad(1, 8) + pad(n_sig + 1, 4))
    for width, sig, last in ((16, None, "EDF Annotations"), (80, "", ""), (8, "uV", ""), (8, -32768, -1), (8, 32767, 1),
                             (8, -32768, -32768), (8, 32767, 32767), (80, "", ""), (8, fs, ann), (32, "", "")):
        head += b"".join(pad(c if sig is None else sig, width) for c in rec.channels) + pad(last, width)
    body = np.clip(np.round(rec.data[:, : n_rec * fs]), -32768, 32767).astype("<i2").reshape(n_sig, n_rec, fs)
    return head + b"".join(body[:, r].tobytes() + tals[r].ljust(ann * 2, b"\x00") for r in range(n_rec))
