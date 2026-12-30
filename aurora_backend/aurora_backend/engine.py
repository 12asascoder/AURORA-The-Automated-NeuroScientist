"""Loads the trained bundle and turns cleaned EEG into states. Mirrored by aurora_frontend/lib/aurora/engine.ts."""
from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
import torch

from .dsp import WINDOW
from .network import AuroraNet

HOP = 80  # 0.5 s between windows
POSTERIOR = ("PO7", "PO3", "POz", "PO4", "PO8", "O1", "Oz", "O2")
BUNDLE = Path(os.getenv("AURORA_MODEL_DIR", Path(__file__).parents[2] / "aurora_frontend/public/model"))


def softmax(x: np.ndarray) -> np.ndarray:
    e = np.exp(x - x.max(-1, keepdims=True))
    return e / e.sum(-1, keepdims=True)


def smooth(p: np.ndarray, trans: np.ndarray, power: float) -> np.ndarray:
    """Forward-backward smoothing of window probabilities with the learned transition matrix."""
    lik = (p + 1e-6) ** power
    f, b = np.empty_like(lik), np.ones_like(lik)
    f[0] = lik[0] / lik[0].sum()
    for i in range(1, len(lik)):
        f[i] = lik[i] * (f[i - 1] @ trans)
        f[i] /= f[i].sum()
    for i in range(len(lik) - 2, -1, -1):
        b[i] = trans @ (lik[i + 1] * b[i + 1])
        b[i] /= b[i].sum()
    out = f * b
    return out / out.sum(1, keepdims=True)


class Model:
    def __init__(self, folder: Path = BUNDLE):
        spec = json.loads((folder / "model.json").read_text())
        weights = np.fromfile(folder / "weights.bin", "<f4")
        self.spec, self.states = spec, spec["states"]
        self.pos = np.array(spec["positions"])
        self.trans = np.array(spec["transitions"])
        self.origin, self.axes = np.array(spec["view"]["origin"]), np.array(spec["view"]["axes"])
        self.leaves = [n for n in spec["tree"] if not n["children"]]
        self.centroids = np.array([n["centroid"] for n in self.leaves])
        state = {k: torch.from_numpy(weights[t["offset"]: t["offset"] + int(np.prod(t["shape"]))].reshape(t["shape"]).copy())
                 for k, t in spec["tensors"].items()}
        self.net = AuroraNet()
        self.net.load_state_dict(state, strict=False)
        self.net.eval()

    def encode(self, x: np.ndarray, starts: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Embeddings and calibrated state probabilities for windows of cleaned EEG."""
        zs, ps = [], []
        with torch.inference_mode():
            for i in range(0, len(starts), 128):
                z, logit = self.net(torch.from_numpy(np.stack([x[:, s:s + WINDOW] for s in starts[i:i + 128]])))
                zs.append(z.numpy()), ps.append(softmax(logit.numpy() / self.spec["temperature"]))
        return np.concatenate(zs), np.concatenate(ps)

    def bad_channel_probability(self, features: np.ndarray) -> np.ndarray:
        q = self.spec["quality"]
        return 1 / (1 + np.exp(-(features @ np.array(q["w"]) + q["b"])))

    def place(self, z: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Nearest cluster, whether the window is unlike the training data, and 3-D position."""
        d = np.sqrt(((z[:, None] - self.centroids) ** 2).sum(-1))
        return d.argmin(1), d.min(1) > self.spec["novelty"], (z - self.origin) @ self.axes


@lru_cache(maxsize=1)
def get_model() -> Model:
    return Model()
