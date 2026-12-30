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

from aurora_backend.dsp import CHANNELS, WINDOW, fill, whitener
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
        xs, ev, base, self.edges, self.cov, self.size = [], [], 0, [], [], []
        for s in people:
            self.edges.append(base)
            covs, sizes = [], []
            for r in RUNS:
                f = np.load(CACHE / f"S{s:03d}R{r:02d}.npz")
                n = f["x"].shape[1]
                for on, du, y in zip(f["on"], f["du"], f["y"]):
                    a, b = int(on * 160), min(int((on + du) * 160), n)
                    if b - a >= WINDOW:
                        ev.append((base + a, base + b - WINDOW, y, s, r))
                xs.append(f["x"])
                x = f["x"].astype(np.float32)
                covs.append((x @ x.T).astype(float)), sizes.append(n)
                base += n
            self.cov.append(np.array(covs)), self.size.append(np.array(sizes))
        self.x = torch.from_numpy(np.concatenate(xs, 1)).to(DEVICE)
        self.ev = np.array(ev)
        self.whole = self.aligners()

    def aligners(self, good: np.ndarray | None = None, runs: np.ndarray | None = None) -> torch.Tensor:
        """One matrix per person that does what the agents do: estimate missing channels, re-reference, align."""
        mix = np.eye(64) if good is None else fill(np.eye(64), good, POS)
        mix = mix - mix.mean(0)
        out = []
        for cov, size in zip(self.cov, self.size):
            pick = np.arange(len(size)) if runs is None else runs
            c = mix @ (cov[pick].sum(0) / size[pick].sum()) @ mix.T
            scale = np.median(np.sqrt(np.diag(c)))
            out.append(whitener(c / scale ** 2) @ mix / scale)
        return torch.from_numpy(np.array(out)).float().to(DEVICE)

    def windows(self, starts: np.ndarray, aligners: torch.Tensor | None = None, flat: np.ndarray | None = None) -> torch.Tensor:
        """Aligned windows. `flat` picks a matrix for each window; by default each person's own."""
        idx = torch.from_numpy(starts[:, None] + np.arange(WINDOW)).to(DEVICE)
        x = self.x[:, idx.reshape(-1)].reshape(64, len(starts), WINDOW).transpose(0, 1).float()
        m = (self.whole if aligners is None else aligners)[torch.from_numpy(self.person(starts) if flat is None else flat).to(DEVICE)]
        return torch.bmm(m, x).clamp(-10, 10)

    def person(self, starts: np.ndarray) -> np.ndarray:
        return np.searchsorted(self.edges, starts, side="right") - 1

    def grid(self) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Fixed, non-overlapping evaluation windows: starts, labels, people."""
        s, y, p = [], [], []
        for a, b, lab, who, run in self.ev:
            for st in (range(a, b + 1, WINDOW) if run <= 2 else [min(a + 80, b)]):
                s.append(st), y.append(lab), p.append(who)
        return np.array(s), np.array(y), np.array(p)


@torch.no_grad()
def predict(net: AuroraNet, pool: Pool, starts: np.ndarray, aligners: torch.Tensor | None = None) -> tuple[np.ndarray, np.ndarray]:
    net.eval()
    out = [net(pool.windows(starts[i:i + 512], aligners)) for i in range(0, len(starts), 512)]
    return torch.cat([o[0] for o in out]).cpu().numpy(), torch.cat([o[1] for o in out]).cpu().numpy()


def balanced(y: np.ndarray, pred: np.ndarray) -> float:
    return float(np.mean([(pred[y == c] == c).mean() for c in range(len(STATES))]))


def main(steps: int = 5000, batch: int = 128, seed: int = 0) -> None:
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

    # Alignment as it would come out for whole sessions, shorter ones, and caps with fewer or broken electrodes.
    kinds = [(None, None)]
    for k in range(24):
        runs = rng.choice(len(RUNS), rng.integers(2, len(RUNS) + 1), replace=False)
        good = rng.random(64) > rng.uniform(0, 0.7)
        kinds.append((good if k % 2 and good.sum() >= 8 else None, runs))
    variants = torch.cat([train.aligners(*k) for k in kinds])

    net = AuroraNet().to(DEVICE)
    opt = torch.optim.AdamW(net.parameters(), lr=3e-3, weight_decay=0.02)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, 3e-3, total_steps=steps, pct_start=0.15)
    best = 0.0
    for step in range(1, steps + 1):
        net.train()
        g = rng.choice(5, batch, p=odds)
        pick = np.array([rng.choice(groups[i]) for i in g])
        a, b, lab = ev[pick, 0], ev[pick, 1], ev[pick, 2]
        starts = a + (rng.random(batch) * (b - a + 1)).astype(int)
        kind = np.where(rng.random(batch) < 0.5, 0, rng.integers(0, len(kinds), batch))
        x = train.windows(starts, variants, kind * len(train.edges) + train.person(starts))
        y = torch.from_numpy(lab).to(DEVICE)
        half = batch // 2
        x = torch.cat([x[:half][:, flip], x[half:]])
        y = torch.cat([swap[y[:half]], y[half:]])
        x = x * torch.empty(batch, 1, 1, device=DEVICE).uniform_(0.7, 1.4)
        loss = F.cross_entropy(net(x)[1], y, label_smoothing=0.05)
        opt.zero_grad()
        loss.backward()
        opt.step()
        sched.step()
        if step % 500 == 0 or step == steps:
            acc = balanced(vy, predict(net, val, vs)[1].argmax(1))
            if acc > best:
                best = acc
                torch.save(net.state_dict(), CHECKPOINT)
            print(f"step {step} loss {loss.item():.3f} val balanced {acc:.3f} best {best:.3f} ({time.time() - t0:.0f}s)", flush=True)


if __name__ == "__main__":
    main(*map(int, sys.argv[1:]))
