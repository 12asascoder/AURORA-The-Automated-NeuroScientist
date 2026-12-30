// Known-answer checks of the engine. The lab's test page and `pnpm test` run this same list.
import { analyse, permutationP } from './agents';
import { bandPower, clean, FS, resample, spectrum } from './dsp';
import { readEdf } from './edf';
import type { Model } from './engine';
import type { Analysis, Recording } from './types';

export interface Bench {
  model: Model;
  samples: Map<string, ArrayBuffer>;
  cache: Map<string, Analysis>;
}
export interface Outcome {
  pass: boolean;
  got: string;
}
export interface Check {
  id: string;
  group: string;
  name: string;
  expected: string;
  run: (b: Bench) => Outcome;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const first = (b: Bench): Recording => readEdf(Array.from(b.samples.values())[0]);
const wave = (hz: number, fs: number, seconds: number, phase = 0) =>
  Float64Array.from({ length: fs * seconds }, (_, i) => Math.sin((2 * Math.PI * hz * i) / fs + phase));

function analysed(b: Bench, id: string): Analysis {
  if (!b.cache.has(id)) b.cache.set(id, analyse(readEdf(b.samples.get(id)!), b.model));
  return b.cache.get(id)!;
}

function refusal(act: () => unknown): Outcome {
  try {
    act();
    return { pass: false, got: 'It was accepted' };
  } catch (e) {
    return { pass: true, got: (e as Error).message };
  }
}

export const CHECKS: Check[] = [
  {
    id: 'read', group: 'Reading files', name: 'Read an EDF recording', expected: '64 channels, 160 Hz, 144 seconds, with labels',
    run(b) {
      const r = first(b);
      const seconds = Math.round(r.data[0].length / r.fs);
      return { pass: r.channels.length === 64 && r.fs === 160 && seconds === 144 && r.events.length > 0, got: `${r.channels.length} channels, ${r.fs} Hz, ${seconds} seconds, ${r.events.length} labels` };
    },
  },
  {
    id: 'junk', group: 'Reading files', name: 'Refuse a file that is not EDF', expected: 'A clear error',
    run: () => refusal(() => readEdf(new TextEncoder().encode('This is a text file. '.repeat(50)).buffer as ArrayBuffer)),
  },
  {
    id: 'names', group: 'Reading files', name: 'Refuse unknown electrode names', expected: 'A clear error',
    run(b) {
      const r = first(b);
      return refusal(() => analyse({ ...r, channels: r.channels.map((_, i) => `Sensor ${i}`) }, b.model));
    },
  },
  {
    id: 'resample', group: 'Cleaning the signal', name: 'Convert 256 Hz to 160 Hz without distortion', expected: 'A 10 Hz wave changes by less than 1%',
    run() {
      const y = resample([wave(10, 256, 10)], 256)[0];
      const want = wave(10, FS, 10);
      let worst = 0;
      for (let i = 80; i < y.length - 80; i++) worst = Math.max(worst, Math.abs(y[i] - want[i]));
      return { pass: worst < 0.01, got: `Largest change ${(worst * 100).toFixed(2)}%` };
    },
  },
  {
    id: 'mains', group: 'Cleaning the signal', name: 'Remove 60 Hz mains hum', expected: 'At least 90% of the hum removed, 10 Hz kept',
    run(b) {
      const ten = Array.from({ length: 64 }, (_, c) => wave(10, FS, 10, c));
      const hum = Array.from({ length: 64 }, (_, c) => wave(60, FS, 10, c * 2.1));
      const x = clean(ten.map((ch, c) => ch.map((v, i) => v + hum[c][i])), b.model.spec.sos);
      const power = (hz: number) => {
        let [re, im] = [0, 0];
        for (let i = 480; i < 960; i++) [re, im] = [re + x[5][i] * Math.cos((2 * Math.PI * hz * i) / FS), im + x[5][i] * Math.sin((2 * Math.PI * hz * i) / FS)];
        return Math.hypot(re, im);
      };
      const left = power(60) / power(10);
      return { pass: left < 0.1, got: `${(100 - left * 100).toFixed(1)}% of the hum removed` };
    },
  },
  {
    id: 'fault', group: 'Cleaning the signal', name: 'Reject a noisy electrode', expected: 'C3 is rejected after noise is added to it',
    run(b) {
      const r = first(b);
      const i = r.channels.findIndex((c) => c.replace(/\./g, '').toUpperCase() === 'C3');
      let seed = 7;
      const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 1200;
      r.data[i] = r.data[i].map((v) => v + noise());
      const { bad } = analyse(r, b.model);
      return { pass: bad.includes('C3'), got: bad.length ? `Rejected ${bad.join(', ')}` : 'Nothing was rejected' };
    },
  },
  {
    id: 'bands', group: 'Measuring', name: 'Put a 10 Hz rhythm in the alpha band', expected: 'Alpha at least 100 times stronger than beta',
    run() {
      const s = spectrum(wave(10, FS, 3), 0);
      const ratio = 10 ** (bandPower(s, 'alpha') - bandPower(s, 'beta'));
      return { pass: ratio > 100, got: `Alpha is ${ratio > 1e4 ? 'over 10,000' : Math.round(ratio)} times stronger` };
    },
  },
  {
    id: 'chance', group: 'Measuring', name: 'Tell a real difference from none', expected: 'p = 1 for identical groups, below 0.001 for separate ones',
    run() {
      const a = Array.from({ length: 20 }, (_, i) => i);
      const [same, apart] = [permutationP(a, a), permutationP(a, a.map((v) => v + 100))];
      return { pass: same === 1 && apart < 0.001, got: `p = ${same} and ${apart.toFixed(4)}` };
    },
  },
  {
    id: 'decode', group: 'Decoding real people', name: 'Decode three volunteers it never trained on', expected: 'More than 40% right on average, where guessing gives 25%',
    run(b) {
      const scores = Array.from(b.samples.keys()).map((id) => analysed(b, id).agreement ?? 0);
      return { pass: scores.reduce((x, y) => x + y, 0) / scores.length > 0.4, got: scores.map(pct).join(', ') };
    },
  },
  {
    id: 'small-cap', group: 'Decoding real people', name: 'Work with 19 electrodes', expected: '19 used, 45 estimated, and an answer for every moment',
    run(b) {
      const r = first(b);
      const names = 'FP1 FP2 F7 F3 FZ F4 F8 T7 C3 CZ C4 T8 P7 P3 PZ P4 P8 O1 O2'.split(' ');
      const keep = r.channels.flatMap((c, i) => (names.includes(c.replace(/\./g, '').toUpperCase()) ? [i] : []));
      const a = analyse({ ...r, channels: keep.map((i) => r.channels[i]), data: keep.map((i) => r.data[i]) }, b.model);
      const used = a.present.filter(Boolean).length;
      return { pass: used === 19 && a.p.flat().every(Number.isFinite), got: `${used} used, ${64 - used} estimated, ${pct(a.agreement ?? 0)} right` };
    },
  },
  {
    id: 'repeat', group: 'Decoding real people', name: 'Give the same answer twice', expected: 'Two runs match exactly',
    run(b) {
      const id = Array.from(b.samples.keys())[0];
      const strip = (a: Analysis) => JSON.stringify({ ...a, log: [] });
      const same = strip(analysed(b, id)) === strip(analyse(readEdf(b.samples.get(id)!), b.model));
      return { pass: same, got: same ? 'Identical' : 'The runs differ' };
    },
  },
];
