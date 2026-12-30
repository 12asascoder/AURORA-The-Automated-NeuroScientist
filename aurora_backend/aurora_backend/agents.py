"""AURORA's four agents. Each one uses models trained for its job and logs what it did and why.

No agent calls a language model or any outside service. Mirrored by aurora_frontend/lib/aurora/agents.ts.
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any, Callable

import numpy as np

from . import dsp
from .edf import Recording
from .engine import HOP, POSTERIOR, Model, smooth

MAX_SECONDS = 1800
MIN_CHANNELS = 8
MIN_WINDOWS = 5
NAMES = {"eyes_open": "eyes open", "eyes_closed": "eyes closed", "left_hand": "left hand", "right_hand": "right hand"}


@dataclass
class Context:
    model: Model
    recording: Recording
    x: np.ndarray | None = None
    starts: np.ndarray | None = None
    z: np.ndarray | None = None
    p: np.ndarray | None = None
    result: dict[str, Any] = field(default_factory=dict)
    log: list[dict[str, Any]] = field(default_factory=list)

    def run(self, agent: str, action: str, step: Callable[[], str]) -> None:
        t = time.perf_counter()
        detail = step()
        self.log.append({"agent": agent, "action": action, "detail": detail, "ms": round((time.perf_counter() - t) * 1000, 1)})


def acquisition(c: Context) -> None:
    rec, res = c.recording, c.result

    def match() -> str:
        idx = [dsp.channel_index(n) for n in rec.channels]
        found = {i: row for row, i in reversed(list(enumerate(idx))) if i is not None}
        if len(found) < MIN_CHANNELS:
            raise ValueError(f"Only {len(found)} channels have standard 10-10 names (C3, Oz and so on). AURORA needs at least {MIN_CHANNELS}.")
        raw = rec.data[:, : int(MAX_SECONDS * rec.fs)]
        x = np.zeros((64, raw.shape[1]))
        for i, row in found.items():
            x[i] = raw[row]
        c.x = dsp.resample(x, rec.fs)
        if c.x.shape[1] < dsp.WINDOW:
            raise ValueError("The recording is shorter than 3 seconds.")
        res["present"] = [i in found for i in range(64)]
        res["seconds"], res["fs"] = c.x.shape[1] / dsp.FS, rec.fs
        return (f"Matched {len(found)} of 64 scalp positions at {rec.fs:g} Hz"
                + (", using the first 30 minutes" if rec.seconds > MAX_SECONDS else "") + ".")

    def check() -> str:
        there = np.array(res["present"])
        prob = np.ones(64)
        prob[there] = c.model.bad_channel_probability(dsp.quality_features(c.x[there]))
        bad = there & (prob > 0.5)
        if (there & ~bad).sum() < MIN_CHANNELS:
            raise ValueError("Too many channels are noisy or disconnected to analyse this recording.")
        res["bad"] = [dsp.CHANNELS[i] for i in np.flatnonzero(bad)]
        res["quality"] = np.round(1 - prob, 3).tolist()
        c.x = dsp.fill(c.x, there & ~bad, c.model.pos)
        listed = ", ".join(res["bad"][:6]) + (" and others" if len(res["bad"]) > 6 else "")
        filled = 64 - int((there & ~bad).sum())
        return (f"Rejected {len(res['bad'])} noisy channels ({listed})" if res["bad"] else "Every channel passed") + \
            (f" and estimated {filled} from their neighbours." if filled else ".")

    def prepare() -> str:
        c.x = dsp.clean(c.x)
        c.starts = np.arange(0, c.x.shape[1] - dsp.WINDOW + 1, HOP)
        return f"Filtered to 1-45 Hz and cut {len(c.starts)} windows of 3 seconds."

    c.run("acquisition", "Match channels", match)
    c.run("acquisition", "Check signal quality", check)
    c.run("acquisition", "Clean and window", prepare)


def manifold(c: Context) -> None:
    aligned = np.empty(0)

    def align() -> str:
        nonlocal aligned
        aligned = dsp.align(c.x)
        return "Removed what is particular to this person's head and cap, without using any labels."

    def encode() -> str:
        c.z, c.p = c.model.encode(aligned, c.starts)
        return f"Encoded each window as {c.z.shape[1]} numbers."

    def place() -> str:
        leaf, novel, xyz = c.model.place(c.z)
        c.result.update(leaf=leaf.tolist(), novel=novel.tolist(), xyz=np.round(xyz, 3).tolist())
        return (f"Visited {len(set(leaf.tolist()))} of {len(c.model.leaves)} known clusters; "
                f"{int(novel.sum())} windows look unlike the training data.")

    c.run("manifold", "Align to this person", align)
    c.run("manifold", "Encode windows", encode)
    c.run("manifold", "Place on the map", place)


def decoder(c: Context) -> None:
    def decode() -> str:
        p = smooth(c.p, c.model.trans, c.model.spec["smoothing"])
        t = (c.starts + dsp.WINDOW / 2) / dsp.FS
        states = p.argmax(1)
        c.result.update(t=t.tolist(), state=states.tolist(), p=np.round(p, 3).tolist())
        cuts = np.flatnonzero(np.diff(states)) + 1
        segs = [{"state": int(states[a]), "start": float(t[a] - HOP / dsp.FS / 2), "end": float(t[b - 1] + HOP / dsp.FS / 2),
                 "confidence": round(float(p[a:b].max(1).mean()), 3)} for a, b in zip([0, *cuts], [*cuts, len(states)])]
        counts = np.zeros((4, 4), int)
        np.add.at(counts, (states[cuts - 1], states[cuts]), 1)
        c.result.update(segments=segs, transitions=counts.tolist())
        return f"Decoded {len(segs)} segments with {p.max(1).mean():.0%} average confidence."

    def compare() -> str:
        truth = np.full(len(c.starts), -1)
        t = np.array(c.result["t"])
        for onset, dur, label in c.recording.events:
            key = label.strip().lower().replace(" ", "_")
            if key in c.model.states:
                truth[(t >= onset) & (t < onset + dur)] = c.model.states.index(key)
        c.result["truth"] = truth.tolist()
        known = truth >= 0
        c.result["agreement"] = round(float((np.array(c.result["state"])[known] == truth[known]).mean()), 3) if known.any() else None
        return (f"Agrees with the recording's own labels {c.result['agreement']:.0%} of the time." if known.any()
                else "The file has no state labels to compare with.")

    c.run("decoder", "Decode states", decode)
    c.run("decoder", "Check against labels", compare)


def permutation_p(a: np.ndarray, b: np.ndarray, rounds: int = 2000) -> float:
    """Two-sided permutation test with a fixed random stream (mulberry32), so results repeat exactly."""
    x, seed = np.concatenate([a, b]), 1
    target, hits = abs(a.mean() - b.mean()) - 1e-12, 0

    def rand() -> float:
        nonlocal seed
        seed = (seed + 0x6D2B79F5) & 0xFFFFFFFF
        t = ((seed ^ (seed >> 15)) * (1 | seed)) & 0xFFFFFFFF
        t = ((t + (((t ^ (t >> 7)) * (61 | t)) & 0xFFFFFFFF)) & 0xFFFFFFFF) ^ t
        return (t ^ (t >> 14)) / 4294967296

    x = x.tolist()
    total, n, na = sum(x), len(x), len(a)
    for _ in range(rounds):
        s = 0.0
        for i in range(na):
            j = i + int(rand() * (n - i))
            x[i], x[j] = x[j], x[i]
            s += x[i]
        hits += abs(s / na - (total - s) / (n - na)) >= target
    return (hits + 1) / (rounds + 1)


def _test(key: str, a: np.ndarray, b: np.ndarray, sign: int, norm: dict[str, float]) -> dict[str, Any]:
    out: dict[str, Any] = {"key": key, "n": [len(a), len(b)], "norm": norm}
    if min(len(a), len(b)) < MIN_WINDOWS:
        return {**out, "verdict": "insufficient"}
    diff = float(a.mean() - b.mean())
    sd = float(np.sqrt((a.var(ddof=1) + b.var(ddof=1)) / 2)) or 1e-9
    d, p = diff / sd, permutation_p(a, b)
    verdict = "unclear" if p >= 0.05 else "supported" if diff * sign > 0 else "opposite"
    need = int(np.ceil(2 * (2.8 / max(abs(d), 0.05)) ** 2))  # windows per group for 80% power
    return {**out, "verdict": verdict, "effect": round(diff, 4), "d": round(d, 3), "p": round(p, 4),
            "z": round((diff - norm["mean"]) / norm["sd"], 2), "need": need}


def neuroscientist(c: Context) -> None:
    ch = dsp.CHANNELS.index
    spec = dsp.spectrum(np.stack([c.x[:, s:s + dsp.WINDOW] for s in c.starts[::6]]))  # non-overlapping windows
    norms = c.model.spec["norms"]
    truth, states = np.array(c.result["truth"])[::6], np.array(c.result["state"])[::6]
    labelled = bool((truth >= 0).any())
    group = truth if labelled else states
    alpha, beta = dsp.band_power(spec, "alpha"), dsp.band_power(spec, "beta")
    post = alpha[:, [ch(n) for n in POSTERIOR]].mean(1)
    side, mu = alpha[:, ch("C3")] - alpha[:, ch("C4")], alpha[:, [ch("C3"), ch("C4")]].mean(1)

    def scalp() -> str:
        maps = lambda b: [np.round(b[group == s].mean(0) - b.mean(0), 3).tolist() if (group == s).any() else None for s in range(4)]
        c.result.update(topography={"alpha": maps(alpha), "beta": maps(beta)},
                        scalp=np.round(alpha - alpha.mean(0), 2).tolist(), grouping="labels" if labelled else "decoded")
        return "Mapped alpha and beta power across the scalp for each state."

    def test() -> str:
        found = [
            _test("reactivity", post[group == 1], post[group == 0], 1, norms["reactivity"]),
            _test("lateral", side[group == 2], side[group == 3], 1, norms["lateral"]),
            _test("desync", mu[group >= 2], mu[group == 0], -1, norms["desync"]),
        ]
        closed = group == 1
        if closed.sum() >= MIN_WINDOWS:
            curve = spec[closed][:, [ch(n) for n in POSTERIOR]].mean((0, 1))[18:36]
            hz = (int(np.argmax(curve)) + 21) / 3
            found.append({"key": "peak", "verdict": "measured", "n": [int(closed.sum()), 0], "norm": norms["peak"], "effect": round(hz, 2),
                          "z": round((hz - norms["peak"]["mean"]) / norms["peak"]["sd"], 2)})
        else:
            found.append({"key": "peak", "verdict": "insufficient", "n": [int(closed.sum()), 0], "norm": norms["peak"]})
        c.result["findings"] = found
        count = lambda v: sum(f["verdict"] == v for f in found)
        return (f"Tested 3 hypotheses using {'the recording labels' if labelled else 'decoded states'}: {count('supported')} supported, "
                f"{count('unclear')} unclear, {count('opposite')} opposite to expectation.")

    c.run("neuroscientist", "Map the scalp", scalp)
    c.run("neuroscientist", "Test hypotheses", test)


def analyse(recording: Recording, model: Model) -> dict[str, Any]:
    c = Context(model, recording)
    for agent in (acquisition, manifold, decoder, neuroscientist):
        agent(c)
    return {**c.result, "log": c.log}
