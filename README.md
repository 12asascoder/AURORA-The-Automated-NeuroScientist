# AURORA

<a href="https://12asascoder.github.io/AURORA-The-Automated-NeuroScientist/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="Documentation/images/banner-still.webp">
    <img src="Documentation/images/banner.webp" width="100%" alt="A 3D brain whose colours follow a volunteer's real alpha rhythm. Read a brain recording in seconds, and see why.">
  </picture>
</a>

Automated Unified Research & Observation for Robust Analysis.

AURORA reads an EEG recording, decodes what the person was doing moment by moment, tests what it finds against known brain rhythms, and writes up the evidence. It runs entirely in your browser: no account, no API keys, and the recording never leaves your computer.

**Site:** https://12asascoder.github.io/AURORA-The-Automated-NeuroScientist/

> For research and teaching. AURORA is not a medical device and does not diagnose anything.

## What it does

<img src="Documentation/images/decoding.svg" width="100%" alt="AURORA decoding a real 144-second recording, with its decoded states above the recording's own labels">

- Decodes four states: eyes open, eyes closed, left hand, right hand (moved or imagined).
- Runs four agents in order. Acquisition checks and repairs electrodes, manifold places each moment on a learned map, decoder names the state, and neuroscientist tests hypotheses.
- Answers one question or all of them: what the person was doing, whether closed eyes raise alpha, the peak alpha frequency, whether hand activity quiets the motor rhythm, whether left and right hands differ, and whether the recording is clean enough.
- Exports an illustrated report (PDF), an Excel workbook with charts, JSON, and plain text.
- Checks itself: the Tests page runs known-answer tests in your browser.

<img src="Documentation/images/agents.svg" width="100%" alt="The four agents in order: acquisition, manifold, decoder, neuroscientist">

## How well it works

Measured once on 20 people who were not used for training or tuning. Each state counts equally.

| Task | Accuracy | Guessing |
|---|---|---|
| Four states, one 3-second window | 67% | 25% |
| Four states, following a whole recording | 58% | 25% |
| Four states, with only 19 electrodes | 64% | 25% |
| Eyes open or closed, resting | 88% | 50% |
| Left or right hand | 71% | 50% |

It learned from healthy adults on one type of equipment, so expect less on other groups and headsets.

## Run the site

Needs Node.js 22 or later and [pnpm](https://pnpm.io).

```bash
cd aurora_frontend
pnpm install
pnpm dev
```

Open http://localhost:3000. `pnpm test` checks the browser engine against the Python one, and `pnpm build` writes the static site to `out/`.

## Run the local server (optional)

The site does not need it. It offers the same models as a REST API with live updates, for scripts and other programs. Needs Python 3.10 or later.

```bash
cd aurora_backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python main.py
```

Interactive documentation is at http://localhost:8000/docs. It listens only on your own computer and has no sign-in, so do not expose it to a network.

## Learn more

- [How it is built](Documentation/ARCHITECTURE.md)
- [Deploying to GitHub Pages, and retraining](Documentation/DEPLOYMENT_GUIDE.md)

## Data

The models were trained on the [EEG Motor Movement/Imagery Dataset](https://physionet.org/content/eegmmidb/1.0.0/), used under the [Open Data Commons Attribution License 1.0](https://physionet.org/content/eegmmidb/view-license/1.0.0/). The three sample recordings in `aurora_frontend/public/samples` are excerpts from it.

- Schalk G, McFarland DJ, Hinterberger T, Birbaumer N, Wolpaw JR. BCI2000: a general-purpose brain-computer interface (BCI) system. IEEE Transactions on Biomedical Engineering 51(6):1034-1043, 2004.
- Goldberger A, et al. PhysioBank, PhysioToolkit, and PhysioNet. Circulation 101(23):e215-e220, 2000.
