// Runs the trained models. Mirrors aurora_backend/engine.py and network.py.
import { WINDOW, type Signal } from './dsp';
import type { ModelSpec, TreeNode } from './types';

export const HOP = 80; // 0.5 s between windows
export const POSTERIOR = ['PO7', 'PO3', 'POz', 'PO4', 'PO8', 'O1', 'Oz', 'O2'];

const elu = (v: number) => (v > 0 ? v : Math.exp(v) - 1);

export function softmax(x: number[]): number[] {
  const m = Math.max(...x);
  const e = x.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}

const normalise = (v: number[]) => {
  const s = v.reduce((a, b) => a + b, 0);
  return v.map((x) => x / s);
};

/** Forward-backward smoothing of window probabilities with the learned transition matrix. */
export function smooth(p: number[][], trans: number[][], power: number): number[][] {
  const lik = p.map((row) => row.map((v) => (v + 1e-6) ** power));
  const f: number[][] = [normalise(lik[0])];
  for (let i = 1; i < lik.length; i++) f.push(normalise(lik[i].map((l, s) => l * f[i - 1].reduce((a, v, r) => a + v * trans[r][s], 0))));
  let b = lik[0].map(() => 1);
  const out: number[][] = new Array(lik.length);
  for (let i = lik.length - 1; i >= 0; i--) {
    out[i] = normalise(f[i].map((v, s) => v * b[s]));
    const next = b;
    b = normalise(trans.map((row) => row.reduce((a, t, s) => a + t * lik[i][s] * next[s], 0)));
  }
  return out;
}

export class Model {
  readonly leaves: TreeNode[];
  private w: Record<string, Float32Array> = {};

  constructor(readonly spec: ModelSpec, weights: ArrayBuffer) {
    const all = new Float32Array(weights);
    for (const [k, t] of Object.entries(spec.tensors)) this.w[k] = all.subarray(t.offset, t.offset + t.shape.reduce((a, b) => a * b, 1));
    this.leaves = spec.tree.filter((n) => !n.children.length);
  }

  /** Embedding and calibrated state probabilities for one window of cleaned EEG. */
  encode(x: Signal, start: number): { z: number[]; p: number[] } {
    const { w } = this;
    const [maps, channels] = this.spec.tensors['spatial.weight'].shape;
    const [features] = this.spec.tensors['point.weight'].shape;
    const [dim, inputs] = this.spec.tensors['embed.weight'].shape;
    const norm = (name: string, i: number, v: number) =>
      ((v - w[`${name}.running_mean`][i]) / Math.sqrt(w[`${name}.running_var`][i] + 1e-5)) * w[`${name}.weight`][i] + w[`${name}.bias`][i];

    const flat = new Float64Array(inputs);
    const line = new Float64Array(WINDOW + 64); // padded by 32 on both sides
    const pooled = new Float64Array(120 + 16);
    const mixed = Array.from({ length: features }, () => new Float64Array(120));
    for (let m = 0; m < maps; m++) {
      line.fill(0);
      for (let c = 0; c < channels; c++) {
        const k = w['spatial.weight'][m * channels + c];
        const ch = x[c];
        for (let t = 0; t < WINDOW; t++) line[t + 32] += k * ch[start + t];
      }
      const taps = w['temporal.weight'].subarray(m * 65, m * 65 + 65);
      let power = 0;
      pooled.fill(0);
      for (let t = 0; t < WINDOW; t++) {
        let v = 0;
        for (let k = 0; k < 65; k++) v += taps[k] * line[t + k];
        v = norm('bn1', m, v);
        power += v * v;
        pooled[(t >> 2) + 8] += elu(v) / 4;
      }
      flat[features * 15 + m] = norm('bn3', m, Math.log(power / WINDOW + 1e-6));
      const deep = w['depth.weight'].subarray(m * 17, m * 17 + 17);
      for (let t = 0; t < 120; t++) {
        let v = 0;
        for (let k = 0; k < 17; k++) v += deep[k] * pooled[t + k];
        for (let f = 0; f < features; f++) mixed[f][t] += w['point.weight'][f * maps + m] * v;
      }
    }
    for (let f = 0; f < features; f++) for (let t = 0; t < 120; t++) flat[f * 15 + (t >> 3)] += elu(norm('bn2', f, mixed[f][t])) / 8;

    const linear = (name: string, input: ArrayLike<number>, n: number) =>
      Array.from({ length: n }, (_, i) => {
        let v = w[`${name}.bias`][i];
        for (let k = 0; k < input.length; k++) v += w[`${name}.weight`][i * input.length + k] * input[k];
        return v;
      });
    const z = linear('embed', flat, dim).map(Math.tanh);
    return { z, p: softmax(linear('head', z, 4).map((v) => v / this.spec.temperature)) };
  }

  badChannelProbability(features: number[]): number {
    const { w, b } = this.spec.quality;
    return 1 / (1 + Math.exp(-(features.reduce((s, v, i) => s + v * w[i], 0) + b)));
  }

  /** Nearest cluster, whether the window is unlike the training data, and 3-D position. */
  place(z: number[]): { leaf: number; novel: boolean; xyz: number[] } {
    let leaf = 0;
    let best = Infinity;
    this.leaves.forEach((n, i) => {
      const d = Math.sqrt(n.centroid.reduce((s, v, k) => s + (v - z[k]) ** 2, 0));
      if (d < best) [best, leaf] = [d, i];
    });
    const { origin, axes } = this.spec.view;
    return { leaf, novel: best > this.spec.novelty, xyz: [0, 1, 2].map((a) => z.reduce((s, v, k) => s + (v - origin[k]) * axes[k][a], 0)) };
  }
}
