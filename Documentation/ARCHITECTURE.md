# How AURORA is built

The website and the optional server load the same exported models from `aurora_frontend/public/model`. The website runs them in TypeScript in a Web Worker, and the server runs them in PyTorch. Tests require both to give the same answers.

```
EDF file -> acquisition -> manifold -> decoder -> neuroscientist -> result, report, exports
```

## The agents

| Agent | What it does | What was trained |
|---|---|---|
| Acquisition | Matches electrode names, resamples to 160 Hz, rejects bad electrodes, estimates missing ones, filters to 1-45 Hz | A logistic regression that spots faulty channels, trained on real channels with faults added |
| Manifold | Aligns the signal to the person (whitening over the whole recording, without labels), then turns each 3-second window into 32 numbers and places it on a cluster tree | A 34,340-parameter convolutional network trained from scratch, a 3-level K-means tree, a 3-D view and a novelty threshold |
| Decoder | Names the state and smooths it over time | The network's output layer, a temperature that keeps confidence honest, and state-to-state probabilities |
| Neuroscientist | Runs permutation tests with a fixed random stream and compares the person with the training group | Group averages. The wording comes from `findings.json`, so it cannot invent a result |

No agent calls a language model or an outside service.

## Evaluation

People, not windows, were split: 71 for training, 15 for choosing settings and 20 for the final test. Confidence differs from accuracy by 2 percentage points on average on the test people. Three subjects (S088, S092, S100) were left out because they were recorded at a different rate.

If a file has no state labels, the tests group windows by the decoded states. The same signal is then used twice, which makes the p-values optimistic. The app and the reports say so.

## Where things are

| Path | Contents |
|---|---|
| `aurora_frontend/app` | Product page and lab pages |
| `aurora_frontend/lib/aurora` | Browser engine: file reader, signal processing, network, agents, checks, exports |
| `aurora_frontend/components/three` | 3-D brain and state map |
| `aurora_frontend/public/model` | Trained models, wording and use cases |
| `aurora_backend/aurora_backend` | The same engine in Python |
| `aurora_backend/app` | REST API and live updates |
| `aurora_backend/training` | Data download, training and export |
