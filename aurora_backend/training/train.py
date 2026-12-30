"""Train AURORA's models and export them for the website and the server.

    python -m training.data    # clean and cache the recordings
    python -m training.train   # train the network
    python -m training.export  # fit the other models, evaluate on unseen people, export
"""
from __future__ import annotations

import sys
import time

import numpy as np
import torch
import torch.nn.functional as F

from aurora_backend.dsp import CHANNELS, WINDOW, fill
from aurora_backend.network import AuroraNet
from training.data import CACHE, POS, ROOT, RUNS, STATES, subjects

CHECKPOINT = ROOT / "aurora.pt"
DEVICE = "mps" if torch.backends.mps.is_available() else "cuda" if torch.cuda.is_available() else "cpu"


def mirror() -> list[int]:
    """Channel order after swapping left and right hemispheres (odd and even electrode numbers)."""
    def swap(c: str) -> str:
        head, num = c.rstrip("0123456789"), c[len(c.rstrip("0123456789")):]
        return head + str(int(num) + (1 if int(num) % 2 else -1)) if num else c
    return [CHANNELS.index(swap(c)) for c in CHANNELS]


class Pool:
    """All recordings of some people in one array, with a list of labelled events."""

    def __init__(self, people: list[int]):
        xs, ev, base = [], [], 0
        for s in people:
            for r in RUNS:
                f = np.load(CACHE / f"S{s:03d}R{r:02d}.npz")
                n = f["x"].shape[1]
                for on, du, y in zip(f["on"], f["du"], f["y"]):
                    a, b = int(on * 160), min(int((on + du) * 160), n)
                    if b - a >= WINDOW:
                        ev.append((base + a, base + b - WINDOW, y, s, r))
                xs.append(f["x"])
                base += n
        self.x = torch.from_numpy(np.concatenate(xs, 1)).to(DEVICE)
        self.ev = np.array(ev)

    def windows(self, starts: np.ndarray) -> torch.Tensor:
        idx = torch.from_numpy(starts[:, None] + np.arange(WINDOW)).to(DEVICE)
        return self.x[:, idx.reshape(-1)].reshape(64, len(starts), WINDOW).transpose(0, 1).float()

    def grid(self) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Fixed, non-overlapping evaluation windows: starts, labels, people."""
        s, y, p = [], [], []
        for a, b, lab, who, run in self.ev:
            for st in (range(a, b + 1, WINDOW) if run <= 2 else [min(a + 80, b)]):
                s.append(st), y.append(lab), p.append(who)
        return np.array(s), np.array(y), np.array(p)


@torch.no_grad()
def predict(net: AuroraNet, pool: Pool, starts: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    net.eval()
    out = [net(pool.windows(starts[i:i + 512])) for i in range(0, len(starts), 512)]
    return torch.cat([o[0] for o in out]).cpu().numpy(), torch.cat([o[1] for o in out]).cpu().numpy()


def balanced(y: np.ndarray, pred: np.ndarray) -> float:
    return float(np.mean([(pred[y == c] == c).mean() for c in range(len(STATES))]))


def main(steps: int = 9000, batch: int = 192, seed: int = 0) -> None:
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    people = subjects()
    t0 = time.time()
    train, val = Pool(people["train"]), Pool(people["val"])
    print(f"loaded in {time.time() - t0:.0f}s: {len(train.ev)} events, {tuple(train.x.shape)}", flush=True)
    vs, vy, _ = val.grid()
    ev = train.ev
    # Rest comes from both the baseline run and the pauses between movements.
    groups = [np.flatnonzero((ev[:, 2] == 0) & (ev[:, 4] == 1)), np.flatnonzero((ev[:, 2] == 0) & (ev[:, 4] > 2))]
    groups += [np.flatnonzero(ev[:, 2] == c) for c in (1, 2, 3)]
    odds = np.array([0.08, 0.2, 0.18, 0.27, 0.27])
    flip, swap = torch.tensor(mirror(), device=DEVICE), torch.tensor([0, 1, 3, 2], device=DEVICE)

    net = AuroraNet().to(DEVICE)
    opt = torch.optim.AdamW(net.parameters(), lr=3e-3, weight_decay=0.02)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, 3e-3, total_steps=steps, pct_start=0.15)
    best = 0.0
    for step in range(1, steps + 1):
        net.train()
        g = rng.choice(5, batch, p=odds)
        pick = np.array([rng.choice(groups[i]) for i in g])
        a, b, lab = ev[pick, 0], ev[pick, 1], ev[pick, 2]
        x = train.windows(a + (rng.random(batch) * (b - a + 1)).astype(int))
        y = torch.from_numpy(lab).to(DEVICE)
        half = batch // 2
        x = torch.cat([x[:half][:, flip], x[half:]])
        y = torch.cat([swap[y[:half]], y[half:]])
        if rng.random() < 0.5:  # imitate caps with fewer or broken electrodes
            good = rng.random(64) > rng.uniform(0, 0.7)
            if good.sum() >= 8:
                mix = torch.from_numpy(fill(np.eye(64), good, POS)).float().to(DEVICE)
                x = torch.einsum("ij,bjt->bit", mix, x)
        x = x * torch.empty(batch, 1, 1, device=DEVICE).uniform_(0.7, 1.4)
        loss = F.cross_entropy(net(x)[1], y, label_smoothing=0.05)
        opt.zero_grad()
        loss.backward()
        opt.step()
        sched.step()
        with torch.no_grad():  # max-norm keeps spatial filters from fitting single electrodes
            net.spatial.weight.copy_(torch.renorm(net.spatial.weight, 2, 0, 1.0))
        if step % 500 == 0 or step == steps:
            acc = balanced(vy, predict(net, val, vs)[1].argmax(1))
            if acc > best:
                best = acc
                torch.save(net.state_dict(), CHECKPOINT)
            print(f"step {step} loss {loss.item():.3f} val balanced {acc:.3f} best {best:.3f} ({time.time() - t0:.0f}s)", flush=True)


if __name__ == "__main__":
    main(*map(int, sys.argv[1:]))
