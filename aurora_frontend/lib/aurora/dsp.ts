// Signal preparation. Mirrors aurora_backend/dsp.py; tests compare the two.
import { BANDS } from './types';

export const FS = 160;
export const WINDOW = 480; // 3 s
export type Signal = Float64Array[];

const ALIASES: Record<string, string> = { t3: 't7', t4: 't8', t5: 'p7', t6: 'p8' };

/** Map labels like 'Fc5.', 'EEG C3-REF' or 'T3' to one of the 64 scalp positions, or -1. */
export function channelIndex(label: string, channels: string[]): number {
  const name = label.trim().toLowerCase().replace(/^eeg[\s_-]*/, '').split(/[-\s]/)[0].replace(/\.+$/, '');
  const key = ALIASES[name] ?? name;
  return channels.findIndex((c) => c.toLowerCase() === key);
}

const mean = (x: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i];
  return s / x.length;
};
const std = (x: ArrayLike<number>) => {
  const m = mean(x);
  let s = 0;
  for (let i = 0; i < x.length; i++) s += (x[i] - m) ** 2;
  return Math.sqrt(s / x.length);
};
const median = (x: ArrayLike<number>) => {
  const s = Float64Array.from(x).sort();
  const h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};

export function resample(x: Signal, fs: number): Signal {
  if (fs === FS) return x;
  const len = x[0].length;
  const n = Math.floor((len * FS) / fs);
  const cut = 0.45 * Math.min(1, FS / fs);
  const half = Math.ceil(8 / cut);
  const out = x.map(() => new Float64Array(n));
  for (let j = 0; j < n; j++) {
    const t = (j * fs) / FS;
    const base = Math.floor(t);
    let norm = 0;
    for (let i = Math.max(0, base - half); i <= Math.min(len - 1, base + half); i++) {
      const d = t - i;
      const a = Math.PI * 2 * cut * d;
      const sinc = a === 0 ? 1 : Math.sin(a) / a;
      const w = 2 * cut * sinc * (0.5 + 0.5 * Math.cos(Math.PI * Math.max(-1, Math.min(1, d / (half + 1)))));
      for (let c = 0; c < x.length; c++) out[c][j] += x[c][i] * w;
      norm += w;
    }
    for (let c = 0; c < x.length; c++) out[c][j] /= norm;
  }
  return out;
}

/** Replace missing or bad channels with a distance-weighted mean of the 4 nearest good ones. */
export function fill(x: Signal, good: boolean[], pos: number[][]): Signal {
  const idx = good.flatMap((g, i) => (g ? [i] : []));
  return x.map((ch, c) => {
    if (good[c]) return ch;
    const near = idx
      .map((i) => ({ i, d: pos[i].reduce((s, v, k) => s + (v - pos[c][k]) ** 2, 0) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    const total = near.reduce((s, v) => s + 1 / v.d, 0);
    const out = new Float64Array(ch.length);
    for (const { i, d } of near) for (let t = 0; t < out.length; t++) out[t] += (x[i][t] / d) / total;
    return out;
  });
}

function filter(x: Float64Array, sos: number[][]) {
  for (const [b0, b1, b2, , a1, a2] of sos) {
    let z1 = 0;
    let z2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      const y = b0 * v + z1;
      z1 = b1 * v - a1 * y + z2;
      z2 = b2 * v - a2 * y;
      x[i] = y;
    }
  }
}

/** Average reference, zero-phase 1-45 Hz band-pass, scale by the median channel deviation. */
export function clean(x: Signal, sos: number[][]): Signal {
  const out = x.map((ch) => {
    const m = mean(ch);
    return ch.map((v) => v - m);
  });
  for (let t = 0; t < out[0].length; t++) {
    let m = 0;
    for (const ch of out) m += ch[t];
    m /= out.length;
    for (const ch of out) ch[t] -= m;
  }
  for (const ch of out) {
    filter(ch, sos);
    ch.reverse();
    filter(ch, sos);
    ch.reverse();
  }
  const scale = median(out.map(std));
  if (!(scale > 0)) throw new Error('The recording is flat: no brain signal was found.');
  for (const ch of out) for (let t = 0; t < ch.length; t++) ch[t] = Math.max(-10, Math.min(10, ch[t] / scale));
  return out;
}

/** Eigenvalues and eigenvectors (columns) of a symmetric matrix, by cyclic Jacobi rotations. */
function eigen(a: Float64Array[]): { w: number[]; v: Float64Array[] } {
  const n = a.length;
  const v = a.map((_, i) => Float64Array.from({ length: n }, (__, j) => Number(i === j)));
  for (let sweep = 0; sweep < 30; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] ** 2;
    if (off < 1e-20) break;
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-15) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.hypot(theta, 1));
        const c = 1 / Math.hypot(t, 1);
        const s = t * c;
        for (let k = 0; k < n; k++) [a[k][p], a[k][q]] = [c * a[k][p] - s * a[k][q], s * a[k][p] + c * a[k][q]];
        for (let k = 0; k < n; k++) [a[p][k], a[q][k]] = [c * a[p][k] - s * a[q][k], s * a[p][k] + c * a[q][k]];
        for (let k = 0; k < n; k++) [v[k][p], v[k][q]] = [c * v[k][p] - s * v[k][q], s * v[k][p] + c * v[k][q]];
      }
  }
  return { w: a.map((row, i) => row[i]), v };
}

/** Make channels uncorrelated and equally strong over the whole recording, so different heads and caps look alike. */
export function align(x: Signal): Signal {
  const len = x[0].length;
  const cov = x.map(() => new Float64Array(x.length));
  for (let i = 0; i < x.length; i++)
    for (let j = i; j < x.length; j++) {
      let s = 0;
      for (let t = 0; t < len; t++) s += x[i][t] * x[j][t];
      cov[i][j] = cov[j][i] = s / len;
    }
  const { w, v } = eigen(cov);
  const gain = w.map((e) => 1 / Math.sqrt(Math.max(e, 0) + 0.02));
  return x.map((_, i) => {
    const out = new Float64Array(len);
    x.forEach((ch, j) => {
      const m = gain.reduce((s, g, k) => s + v[i][k] * g * v[j][k], 0);
      for (let t = 0; t < len; t++) out[t] += m * ch[t];
    });
    return out.map((e) => Math.max(-10, Math.min(10, e)));
  });
}

/** Per-channel features, before cleaning, for the trained channel-quality model. */
export function qualityFeatures(x: Signal): number[][] {
  const c = x.map((ch) => {
    const m = mean(ch);
    return ch.map((v) => v - m);
  });
  const sd = c.map((ch) => std(ch) + 1e-6);
  const med = median(sd);
  const mid = new Float64Array(c[0].length);
  const col = new Float64Array(c.length);
  for (let t = 0; t < mid.length; t++) {
    for (let i = 0; i < c.length; i++) col[i] = c[i][t];
    mid[t] = median(col);
  }
  const midSd = std(mid) + 1e-6;
  return c.map((ch, i) => {
    const d = new Float64Array(ch.length - 1);
    let peak = 0;
    let dot = 0;
    for (let t = 0; t < d.length; t++) {
      d[t] = ch[t + 1] - ch[t];
      peak = Math.max(peak, Math.abs(d[t]));
    }
    for (let t = 0; t < ch.length; t++) dot += ch[t] * mid[t];
    const dsd = std(d);
    const amp = Math.log(sd[i] / med);
    return [amp, amp ** 2, Math.log(dsd / sd[i] + 1e-6), Math.log(peak / (dsd + 1e-6) + 1e-6), dot / ch.length / (sd[i] * midSd)];
  });
}

const BINS = 118; // 1-40 Hz in 1/3 Hz steps
const COS = new Float64Array(WINDOW);
const SIN = new Float64Array(WINDOW);
const HANN = new Float64Array(WINDOW);
for (let i = 0; i < WINDOW; i++) {
  COS[i] = Math.cos((2 * Math.PI * i) / WINDOW);
  SIN[i] = Math.sin((2 * Math.PI * i) / WINDOW);
  HANN[i] = 0.5 - 0.5 * COS[i];
}

/** Hann power spectrum of one 3-second window. */
export function spectrum(x: Float64Array, start: number): Float64Array {
  const out = new Float64Array(BINS);
  const w = new Float64Array(WINDOW);
  for (let i = 0; i < WINDOW; i++) w[i] = x[start + i] * HANN[i];
  for (let k = 0; k < BINS; k++) {
    let re = 0;
    let im = 0;
    for (let i = 0, j = 0; i < WINDOW; i++) {
      re += w[i] * COS[j];
      im += w[i] * SIN[j];
      j += k + 3;
      if (j >= WINDOW) j -= WINDOW;
    }
    out[k] = (re * re + im * im) / WINDOW;
  }
  return out;
}

export function bandPower(spec: Float64Array, band: keyof typeof BANDS): number {
  const [lo, hi] = BANDS[band];
  return Math.log10(mean(spec.subarray(lo * 3 - 3, hi * 3 - 3)) + 1e-9);
}
