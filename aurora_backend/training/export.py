"""Fit the remaining models, evaluate everything on unseen people, and export one bundle.

The website and the server both load the exported bundle, so they always agree.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import torch
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.preprocessing import StandardScaler

from aurora_backend import dsp
from aurora_backend.edf import Recording, write_edf
from aurora_backend.engine import HOP, POSTERIOR, smooth, softmax
from aurora_backend.manifold.hierarchy import HierarchicalManifold
from aurora_backend.network import AuroraNet
from training.data import POS, STATES, load_raw, subjects
from training.train import CHECKPOINT, DEVICE, Pool, balanced, predict

SITE = Path(__file__).parents[2] / "aurora_frontend/public"
C3, C4 = dsp.CHANNELS.index("C3"), dsp.CHANNELS.index("C4")


def fit_quality(people: dict[str, list[int]]) -> tuple[dict, float]:
    """Channel-quality model: real channels against the same channels with injected faults."""
    rng = np.random.default_rng(0)

    def build(ids: list[int]) -> tuple[np.ndarray, np.ndarray]:
        X, Y = [], []
        for s in ids:
            for r in (1, 3):
                x = load_raw(s, r).data[:, :9600].astype(float)
                t, bad = np.arange(x.shape[1]) / 160, rng.random(64) < 0.15
                for c in np.flatnonzero(bad):
                    kind, sd = rng.integers(4), x[c].std()
                    if kind == 0:    # disconnected: almost no signal
                        x[c] = rng.normal(0, rng.uniform(0.1, 1), x.shape[1])
                    elif kind == 1:  # loose contact: broadband noise
                        x[c] += rng.normal(0, sd * rng.uniform(2, 6), x.shape[1])
                    elif kind == 2:  # mains interference
                        x[c] += sd * rng.uniform(3, 8) * np.sin(2 * np.pi * rng.choice([50, 60]) * t)
                    else:            # electrode pops
                        for p in rng.integers(0, x.shape[1] - 200, rng.integers(5, 15)):
                            x[c, p:p + 200] += sd * rng.uniform(8, 20) * np.exp(-np.arange(200) / 40)
                X.append(dsp.quality_features(x)), Y.append(bad)
        return np.concatenate(X), np.concatenate(Y)

    X, Y = build(people["train"][:40])
    sc = StandardScaler().fit(X)
    lr = LogisticRegression(C=1.0, max_iter=1000).fit(sc.transform(X), Y)
    w = lr.coef_[0] / sc.scale_
    Xt, Yt = build(people["test"])
    return ({"w": w.tolist(), "b": float(lr.intercept_[0] - (sc.mean_ * w).sum())},
            float(roc_auc_score(Yt, lr.predict_proba(sc.transform(Xt))[:, 1])))


def timelines(pool: Pool, net: AuroraNet) -> list[tuple[np.ndarray, np.ndarray, np.ndarray, int]]:
    """Sliding-window predictions for each run: logits, labels at window centres, embeddings, person."""
    out, runs = [], {}
    for a, b, y, s, r in pool.ev:
        runs.setdefault((s, r), []).append((a, b + dsp.WINDOW, y))
    for (s, _), evs in runs.items():
        lo, hi = evs[0][0], evs[-1][1]
        starts = np.arange(lo, hi - dsp.WINDOW + 1, HOP)
        mid = starts + dsp.WINDOW // 2
        lab = np.full(len(mid), -1)
        for a, b, y in evs:
            lab[(mid >= a) & (mid < b)] = y
        z, logit = predict(net, pool, starts)
        out.append((logit, lab, z, s))
    return out


def fit_transitions(lines: list) -> np.ndarray:
    counts = np.ones((4, 4))
    for _, lab, _, _ in lines:
        ok = lab[lab >= 0]
        np.add.at(counts, (ok[:-1], ok[1:]), 1)
    p = counts / counts.sum(1, keepdims=True)
    p = np.maximum(p, 0.004)  # any state can follow any other, even if this protocol never did it
    return p / p.sum(1, keepdims=True)


def soften(trans: np.ndarray, power: float) -> np.ndarray:
    t = trans ** power
    return t / t.sum(1, keepdims=True)


def person_stats(people: list[int]) -> dict[str, np.ndarray]:
    """Population norms for the measurements the neuroscientist agent makes."""
    from training.train import CACHE
    post, out = [dsp.CHANNELS.index(c) for c in POSTERIOR], {"reactivity": [], "peak": [], "lateral": [], "desync": []}
    for s in people:
        def spec(run: int) -> tuple[np.ndarray, np.ndarray]:
            f = np.load(CACHE / f"S{s:03d}R{run:02d}.npz")
            x = f["x"].astype(np.float32)
            st = [(int(o * 160) + (k * 480 if run <= 2 else 80), y) for o, d, y in zip(f["on"], f["du"], f["y"])
                  for k in range(int(d * 160) // 480 if run <= 2 else 1)]
            st = [(a, y) for a, y in st if a + 480 <= x.shape[1]]
            return dsp.spectrum(np.stack([x[:, a:a + 480] for a, _ in st])), np.array([y for _, y in st])
        eo, ec = spec(1)[0], spec(2)[0]
        out["reactivity"].append(dsp.band_power(ec[:, post], "alpha").mean() - dsp.band_power(eo[:, post], "alpha").mean())
        out["peak"].append((np.argmax(ec[:, post].mean((0, 1))[18:36]) + 21) / 3)
        parts = [spec(r) for r in (3, 4, 7, 8, 11, 12)]
        sp, y = np.concatenate([p[0] for p in parts]), np.concatenate([p[1] for p in parts])
        a = dsp.band_power(sp, "alpha")
        side = a[:, C3] - a[:, C4]
        out["lateral"].append(side[y == 2].mean() - side[y == 3].mean())
        m = a[:, [C3, C4]].mean(1)
        out["desync"].append(m[y >= 2].mean() - m[y == 0].mean())
    return {k: np.array(v) for k, v in out.items()}


def main() -> None:
    people = subjects()
    net = AuroraNet().to(DEVICE)
    net.load_state_dict(torch.load(CHECKPOINT, map_location=DEVICE))
    pools = {k: Pool(v) for k, v in people.items()}
    grids = {k: p.grid() for k, p in pools.items()}
    emb = {k: predict(net, pools[k], grids[k][0]) for k in pools}

    # Decoder: calibrate confidence and smoothing on validation people.
    y = grids["val"][1]
    T = min(np.arange(0.5, 3, 0.05), key=lambda t: -np.log(softmax(emb["val"][1] / t)[np.arange(len(y)), y]).mean())
    trans, val_lines = fit_transitions(timelines(pools["train"], net)), timelines(pools["val"], net)

    def stream(lines: list, trans: np.ndarray, power: float) -> tuple[np.ndarray, np.ndarray]:
        P = np.concatenate([smooth(softmax(g / T), trans, power) for g, *_ in lines])
        L = np.concatenate([lab for _, lab, *_ in lines])
        return P[L >= 0], L[L >= 0]

    # Overlapping windows share evidence, so taking the raw transition matrix at face value makes the decoder far too sure
    # of itself. Pick how much to trust it by the likelihood of the true states on validation people.
    def surprise(choice: tuple[float, float]) -> float:
        p, lab = stream(val_lines, soften(trans, choice[0]), choice[1])
        return -np.log(p[np.arange(len(lab)), lab] + 1e-9).mean()

    stick, power = min(((a, b) for a in (0.1, 0.2, 0.3, 0.4, 0.5, 0.7, 1.0) for b in (0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.7, 1.0)), key=surprise)
    trans = soften(trans, stick)

    # Manifold: a cluster tree and a 3-D view, both learned from training people.
    Z, yz = emb["train"][0], grids["train"][1]
    pick = np.random.default_rng(0).permutation(len(Z))
    pick = np.concatenate([pick[yz[pick] == c][:1500] for c in range(4)])
    tree = HierarchicalManifold(Z.shape[1])
    tree.build_from_dataset(Z[pick], depth=3, k_per_level=4)
    lda = LinearDiscriminantAnalysis(n_components=3).fit(Z[pick], yz[pick])
    # Centre each axis on the bulk of the data and scale it separately, so one distant group cannot flatten the rest.
    lo, hi = np.percentile(lda.transform(Z[pick]), [2, 98], axis=0)
    axes = lda.scalings_[:, :3] / ((hi - lo) / 2)
    origin = lda.xbar_ + np.linalg.pinv(lda.scalings_[:, :3]).T @ ((lo + hi) / 2)
    nodes = [{"id": n.node_id, "level": n.level, "parent": n.parent_id, "children": n.children,
              "centroid": n.centroid.round(4).tolist(), "xyz": ((n.centroid - origin) @ axes).round(4).tolist(),
              "count": len(n.point_indices),
              "mix": (np.bincount(yz[pick][n.point_indices], minlength=4) / len(n.point_indices)).round(3).tolist()}
             for n in tree.nodes.values()]
    leaves = np.array([n["centroid"] for n in nodes if not n["children"]])
    dist = lambda z: np.sqrt(((z[:, None] - leaves) ** 2).sum(-1)).min(1)
    novelty = float(np.quantile(dist(emb["val"][0]), 0.99))

    quality, quality_auc = fit_quality(people)
    norms = person_stats(people["train"])

    # Evaluation on 20 people no model has seen.
    yt, who, pt = grids["test"][1], grids["test"][2], emb["test"][1].argmax(1)
    conf = np.array([[((yt == a) & (pt == b)).sum() for b in range(4)] for a in range(4)])
    pw, ls = stream(timelines(pools["test"], net), trans, power)
    ps = pw.argmax(1)
    hands = (yt >= 2)
    lr = emb["test"][1][:, 2:].argmax(1) + 2
    top = pw.max(1)  # the confidence shown to the user
    bins = np.clip((top * 10).astype(int), 0, 9)
    ece = sum(abs((ps == ls)[bins == b].mean() - top[bins == b].mean()) * (bins == b).mean() for b in range(10) if (bins == b).any())
    few = np.array([c in "Fp1 Fp2 F7 F3 Fz F4 F8 T7 C3 Cz C4 T8 P7 P3 Pz P4 P8 O1 O2".split() for c in dsp.CHANNELS])
    mix = torch.from_numpy(dsp.fill(np.eye(64), few, POS)).float().to(DEVICE)
    with torch.no_grad():
        p19 = np.concatenate([net(torch.einsum("ij,bjt->bit", mix, pools["test"].windows(grids["test"][0][i:i + 512])))[1]
                              .argmax(1).cpu().numpy() for i in range(0, len(yt), 512)])
    metrics = {
        "people": {k: len(v) for k, v in people.items()}, "test_people": people["test"], "windows": len(yt), "chance": 0.25,
        "balanced_accuracy": balanced(yt, pt), "streaming_accuracy": balanced(ls, ps),
        "recall": {s: float((pt[yt == i] == i).mean()) for i, s in enumerate(STATES)},
        "left_vs_right": balanced2(yt[hands], lr[hands]), "eyes": eyes(yt, emb["test"][1], grids["test"], pools["test"]),
        "accuracy_19_channels": balanced(yt, p19), "calibration_error": float(ece), "quality_auc": quality_auc,
        "confusion": conf.tolist(),
        "per_person": {str(s): balanced(yt[who == s], pt[who == s]) for s in people["test"]},
        "parameters": sum(p.numel() for p in net.parameters()),
    }

    sd = {k: v.cpu().numpy() for k, v in net.state_dict().items() if "num_batches" not in k}
    out = SITE / "model"
    out.mkdir(parents=True, exist_ok=True)
    layout, blob, off = {}, [], 0
    for k, v in sd.items():
        layout[k] = {"shape": list(v.shape), "offset": off}
        blob.append(v.astype("<f4").tobytes())
        off += v.size
    (out / "weights.bin").write_bytes(b"".join(blob))
    bundle = {
        "states": list(STATES), "channels": list(dsp.CHANNELS), "positions": POS.tolist(), "sos": dsp.SOS.tolist(),
        "tensors": layout, "temperature": float(T), "transitions": trans.tolist(), "smoothing": power, "quality": quality,
        "tree": nodes, "novelty": novelty, "view": {"origin": origin.tolist(), "axes": axes.tolist()},
        "norms": {k: {"mean": float(v.mean()), "sd": float(v.std())} for k, v in norms.items()}, "metrics": metrics,
    }
    (out / "model.json").write_text(json.dumps(bundle, separators=(",", ":")))

    # Points for the 3-D map: real windows from unseen people.
    idx = np.random.default_rng(1).permutation(len(yt))
    idx = np.concatenate([idx[yt[idx] == c][:450] for c in range(4)])
    pts = (emb["test"][0][idx] - origin) @ axes
    (out / "map.json").write_text(json.dumps({"xyz": pts.round(3).tolist(), "state": yt[idx].tolist(), "decoded": pt[idx].tolist()},
                                             separators=(",", ":")))
    export_samples(people["test"][:3])
    export_demo(people["test"][0])
    print(json.dumps({k: v for k, v in metrics.items() if k != "test_people"}, indent=1))
    print("T", T, "power", power, "novelty", novelty, "norms", bundle["norms"], "nodes", len(nodes))


def balanced2(y: np.ndarray, p: np.ndarray) -> float:
    return float(((p[y == 2] == 2).mean() + (p[y == 3] == 3).mean()) / 2)


def eyes(y: np.ndarray, logit: np.ndarray, grid: tuple, pool: Pool) -> float:
    """Eyes open against closed, on the two resting runs only."""
    first = np.array([run for *_, run in pool.ev])[np.searchsorted(pool.ev[:, 0], grid[0], side="right") - 1] <= 2
    p = logit[:, :2].argmax(1)
    return float(np.mean([(p[first & (y == c)] == c).mean() for c in (0, 1)]))


def export_samples(ids: list[int]) -> None:
    """Three short sessions, each three real runs of one unseen person joined together."""
    out = SITE / "samples"
    out.mkdir(parents=True, exist_ok=True)
    for s in ids:
        parts, events, at = [], [], 0.0
        for run, seconds in ((1, 30), (2, 30), (4, 84)):
            r = load_raw(s, run)
            parts.append(r.data[:, : seconds * 160])
            events += [(at + o, min(d, seconds - o), lab) for o, d, lab in r.events if o < seconds]
            at += seconds
        rec = Recording(list(dsp.CHANNELS), 160, np.concatenate(parts, 1), events)
        (out / f"S{s:03d}.edf").write_bytes(write_edf(rec, info="Startdate X X X PhysioNet_eegmmidb_R01_R02_R04"))
    (out / "index.json").write_text(json.dumps([f"S{s:03d}" for s in ids]))


def export_demo(subject: int) -> None:
    """The first sample, analysed by the agents, for the product page's 3-D scenes."""
    from aurora_backend.agents import Context, acquisition, decoder, manifold, neuroscientist
    from aurora_backend.edf import read_edf
    from aurora_backend.engine import Model
    c = Context(Model(SITE / "model"), read_edf((SITE / f"samples/S{subject:03d}.edf").read_bytes()))
    for agent in (acquisition, manifold, decoder, neuroscientist):
        agent(c)
    r, topo = c.result, c.result["topography"]["alpha"]
    alpha = np.stack([dsp.band_power(dsp.spectrum(c.x[:, s:s + dsp.WINDOW]), "alpha") for s in c.starts])
    demo = {"subject": f"S{subject:03d}", "positions": POS.tolist(), "scalp": (alpha - alpha.mean(0)).round(2).tolist(),
            "raw": c.x[:, 4800:5440:2].round(2).tolist(), "contrast": np.subtract(topo[1], topo[0]).round(3).tolist(),
            "tree": c.model.spec["tree"], **{k: r[k] for k in ("t", "state", "truth", "p", "xyz")}}
    (SITE / "model/demo.json").write_text(json.dumps(demo, separators=(",", ":")))


if __name__ == "__main__":
    main()
