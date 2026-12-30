// AURORA's four agents. Each one uses models trained for its job and logs what it did.
// Nothing here calls a language model or any outside service. Mirrors aurora_backend/agents.py.
import { align, bandPower, channelIndex, clean, fill, FS, qualityFeatures, resample, spectrum, WINDOW, type Signal } from './dsp';
import { HOP, POSTERIOR, smooth, type Model } from './engine';
import type { AgentName, Analysis, Finding, LogEntry, Norm, Recording } from './types';

const MAX_SECONDS = 1800;
const MIN_CHANNELS = 8;
const MIN_WINDOWS = 5;
const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
const percent = (v: number) => `${Math.round(v * 100)}%`;

interface Context {
  model: Model;
  recording: Recording;
  x: Signal;
  starts: number[];
  z: number[][];
  p: number[][];
  result: Analysis;
  run: (agent: AgentName, action: string, step: () => string) => void;
  progress: (done: number) => void;
}

function acquisition(c: Context) {
  const { recording: rec, result: res, model } = c;
  const { channels, positions, sos } = model.spec;
  const seconds = rec.data[0].length / rec.fs;

  c.run('acquisition', 'Match channels', () => {
    const rows = new Map<number, number>();
    rec.channels.forEach((name, row) => {
      const i = channelIndex(name, channels);
      if (i >= 0 && !rows.has(i)) rows.set(i, row);
    });
    if (rows.size < MIN_CHANNELS)
      throw new Error(`Only ${rows.size} channels have standard 10-10 names (C3, Oz and so on). AURORA needs at least ${MIN_CHANNELS}.`);
    const keep = Math.min(rec.data[0].length, Math.floor(MAX_SECONDS * rec.fs));
    const raw = channels.map((_, i) => (rows.has(i) ? Float64Array.from(rec.data[rows.get(i)!].subarray(0, keep)) : new Float64Array(keep)));
    c.x = resample(raw, rec.fs);
    if (c.x[0].length < WINDOW) throw new Error('The recording is shorter than 3 seconds.');
    res.present = channels.map((_, i) => rows.has(i));
    res.seconds = c.x[0].length / FS;
    res.fs = rec.fs;
    return `Matched ${rows.size} of 64 scalp positions at ${rec.fs} Hz${seconds > MAX_SECONDS ? ', using the first 30 minutes' : ''}.`;
  });

  c.run('acquisition', 'Check signal quality', () => {
    const there = res.present.flatMap((v, i) => (v ? [i] : []));
    const prob = channels.map(() => 1);
    qualityFeatures(there.map((i) => c.x[i])).forEach((f, k) => (prob[there[k]] = model.badChannelProbability(f)));
    const good = channels.map((_, i) => res.present[i] && prob[i] <= 0.5);
    const kept = good.filter(Boolean).length;
    if (kept < MIN_CHANNELS) throw new Error('Too many channels are noisy or disconnected to analyse this recording.');
    res.bad = channels.filter((_, i) => res.present[i] && !good[i]);
    res.quality = prob.map((v) => round(1 - v, 3));
    c.x = fill(c.x, good, positions);
    const listed = res.bad.slice(0, 6).join(', ') + (res.bad.length > 6 ? ' and others' : '');
    return (
      (res.bad.length ? `Rejected ${res.bad.length} noisy channels (${listed})` : 'Every channel passed') +
      (kept < 64 ? ` and estimated ${64 - kept} from their neighbours.` : '.')
    );
  });

  c.run('acquisition', 'Clean and window', () => {
    c.x = clean(c.x, sos);
    for (let s = 0; s + WINDOW <= c.x[0].length; s += HOP) c.starts.push(s);
    return `Filtered to 1-45 Hz and cut ${c.starts.length} windows of 3 seconds.`;
  });
}

function manifold(c: Context) {
  let aligned: Signal = [];
  c.run('manifold', 'Align to this person', () => {
    aligned = align(c.x);
    return "Removed what is particular to this person's head and cap, without using any labels.";
  });
  c.run('manifold', 'Encode windows', () => {
    c.starts.forEach((s, i) => {
      const { z, p } = c.model.encode(aligned, s);
      c.z.push(z);
      c.p.push(p);
      if (i % 20 === 0) c.progress(i / c.starts.length);
    });
    return `Encoded each window as ${c.z[0].length} numbers.`;
  });
  c.run('manifold', 'Place on the map', () => {
    const at = c.z.map((z) => c.model.place(z));
    c.result.leaf = at.map((a) => a.leaf);
    c.result.novel = at.map((a) => a.novel);
    c.result.xyz = at.map((a) => a.xyz.map((v) => round(v, 3)));
    return `Visited ${new Set(c.result.leaf).size} of ${c.model.leaves.length} known clusters; ${at.filter((a) => a.novel).length} windows look unlike the training data.`;
  });
}

function decoder(c: Context) {
  const res = c.result;
  c.run('decoder', 'Decode states', () => {
    const p = smooth(c.p, c.model.spec.transitions, c.model.spec.smoothing);
    res.t = c.starts.map((s) => (s + WINDOW / 2) / FS);
    res.state = p.map((row) => row.indexOf(Math.max(...row)));
    res.p = p.map((row) => row.map((v) => round(v, 3)));
    res.transitions = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
    res.segments = [];
    const half = HOP / FS / 2;
    for (let a = 0, i = 1; i <= p.length; i++) {
      if (i < p.length && res.state[i] === res.state[a]) continue;
      const confidence = mean(p.slice(a, i).map((row) => Math.max(...row)));
      res.segments.push({ state: res.state[a], start: res.t[a] - half, end: res.t[i - 1] + half, confidence: round(confidence, 3) });
      if (i < p.length) res.transitions[res.state[a]][res.state[i]] += 1;
      a = i;
    }
    return `Decoded ${res.segments.length} segments with ${percent(mean(p.map((row) => Math.max(...row))))} average confidence.`;
  });
  c.run('decoder', 'Check against labels', () => {
    res.truth = c.starts.map(() => -1);
    for (const { onset, duration, label } of c.recording.events) {
      const state = c.model.spec.states.indexOf(label.trim().toLowerCase().replaceAll(' ', '_'));
      if (state >= 0) res.t.forEach((t, i) => t >= onset && t < onset + duration && (res.truth[i] = state));
    }
    const known = res.truth.flatMap((s, i) => (s >= 0 ? [Number(res.state[i] === s)] : []));
    res.agreement = known.length ? round(mean(known), 3) : null;
    return known.length
      ? `Agrees with the recording's own labels ${percent(mean(known))} of the time.`
      : 'The file has no state labels to compare with.';
  });
}

/** Two-sided permutation test with a fixed random stream (mulberry32), so results repeat exactly. */
export function permutationP(a: number[], b: number[], rounds = 2000): number {
  let seed = 1;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const x = [...a, ...b];
  const n = x.length;
  const total = x.reduce((s, v) => s + v, 0);
  const target = Math.abs(mean(a) - mean(b)) - 1e-12;
  let hits = 0;
  for (let r = 0; r < rounds; r++) {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      const j = i + Math.floor(rand() * (n - i));
      [x[i], x[j]] = [x[j], x[i]];
      s += x[i];
    }
    if (Math.abs(s / a.length - (total - s) / (n - a.length)) >= target) hits++;
  }
  return (hits + 1) / (rounds + 1);
}

const variance = (x: number[]) => {
  const m = mean(x);
  return x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1);
};

function testDifference(key: Finding['key'], a: number[], b: number[], sign: number, norm: Norm): Finding {
  const base = { key, n: [a.length, b.length] as [number, number], norm };
  if (Math.min(a.length, b.length) < MIN_WINDOWS) return { ...base, verdict: 'insufficient' };
  const diff = mean(a) - mean(b);
  const d = diff / (Math.sqrt((variance(a) + variance(b)) / 2) || 1e-9);
  const p = permutationP(a, b);
  return {
    ...base,
    verdict: p >= 0.05 ? 'unclear' : diff * sign > 0 ? 'supported' : 'opposite',
    effect: round(diff, 4),
    d: round(d, 3),
    p: round(p, 4),
    z: round((diff - norm.mean) / norm.sd, 2),
    need: Math.ceil(2 * (2.8 / Math.max(Math.abs(d), 0.05)) ** 2), // windows per group for 80% power
  };
}

function neuroscientist(c: Context) {
  const { result: res, model } = c;
  const { norms, channels } = model.spec;
  const ch = (n: string) => channels.indexOf(n);
  const every = <T,>(x: T[]) => x.filter((_, i) => i % 6 === 0); // non-overlapping windows
  const labelled = every(res.truth).some((s) => s >= 0);
  const group = every(labelled ? res.truth : res.state);
  const back = POSTERIOR.map(ch);
  const alpha: number[][] = [];
  const beta: number[][] = [];
  const curve = new Float64Array(118);

  c.run('neuroscientist', 'Map the scalp', () => {
    every(c.starts).forEach((s, w) => {
      const spec = c.x.map((x) => spectrum(x, s));
      alpha.push(spec.map((v) => bandPower(v, 'alpha')));
      beta.push(spec.map((v) => bandPower(v, 'beta')));
      if (group[w] === 1) for (const i of back) for (let k = 0; k < 118; k++) curve[k] += spec[i][k];
    });
    const average = (rows: number[][]) => channels.map((_, i) => mean(rows.map((r) => r[i])));
    const maps = (rows: number[][]) => {
      const all = average(rows);
      return [0, 1, 2, 3].map((s) => {
        const own = rows.filter((_, i) => group[i] === s);
        return own.length ? average(own).map((v, i) => round(v - all[i], 3)) : null;
      });
    };
    const base = average(alpha);
    res.topography = { alpha: maps(alpha), beta: maps(beta) };
    res.scalp = alpha.map((row) => row.map((v, i) => round(v - base[i], 2)));
    res.grouping = labelled ? 'labels' : 'decoded';
    return 'Mapped alpha and beta power across the scalp for each state.';
  });

  c.run('neuroscientist', 'Test hypotheses', () => {
    const [C3, C4] = [ch('C3'), ch('C4')];
    const post = alpha.map((row) => mean(back.map((i) => row[i])));
    const side = alpha.map((row) => row[C3] - row[C4]);
    const mu = alpha.map((row) => (row[C3] + row[C4]) / 2);
    const pick = (x: number[], ok: (s: number) => boolean) => x.filter((_, i) => ok(group[i]));
    res.findings = [
      testDifference('reactivity', pick(post, (s) => s === 1), pick(post, (s) => s === 0), 1, norms.reactivity),
      testDifference('lateral', pick(side, (s) => s === 2), pick(side, (s) => s === 3), 1, norms.lateral),
      testDifference('desync', pick(mu, (s) => s >= 2), pick(mu, (s) => s === 0), -1, norms.desync),
    ];
    const closed = group.filter((s) => s === 1).length;
    if (closed >= MIN_WINDOWS) {
      const alphaPart = Array.from(curve.subarray(18, 36));
      const hz = (alphaPart.indexOf(Math.max(...alphaPart)) + 21) / 3;
      res.findings.push({ key: 'peak', verdict: 'measured', n: [closed, 0], norm: norms.peak, effect: round(hz, 2), z: round((hz - norms.peak.mean) / norms.peak.sd, 2) });
    } else res.findings.push({ key: 'peak', verdict: 'insufficient', n: [closed, 0], norm: norms.peak });
    const count = (v: string) => res.findings.filter((f) => f.verdict === v).length;
    return `Tested 3 hypotheses using ${labelled ? 'the recording labels' : 'decoded states'}: ${count('supported')} supported, ${count('unclear')} unclear, ${count('opposite')} opposite to expectation.`;
  });
}

export function analyse(recording: Recording, model: Model, onProgress?: (log: LogEntry[], now: string, done: number) => void): Analysis {
  const log: LogEntry[] = [];
  let current = '';
  const c: Context = {
    model, recording, x: [], starts: [], z: [], p: [],
    result: {} as Analysis,
    run(agent, action, step) {
      current = action;
      onProgress?.(log, action, 0);
      const t = performance.now();
      const detail = step();
      log.push({ agent, action, detail, ms: round(performance.now() - t, 1) });
    },
    progress: (done) => onProgress?.(log, current, done),
  };
  for (const agent of [acquisition, manifold, decoder, neuroscientist]) agent(c);
  onProgress?.(log, '', 1);
  return { ...c.result, log };
}
