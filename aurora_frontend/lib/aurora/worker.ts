import { analyse } from './agents';
import { CHECKS } from './checks';
import { readEdf } from './edf';
import { Model } from './engine';
import type { ModelSpec } from './types';

self.onmessage = async ({ data }: MessageEvent<{ base: string; buffer?: ArrayBuffer; checks?: string[] }>) => {
  try {
    const get = async (f: string) => {
      const r = await fetch(`${data.base}/${f}`);
      if (!r.ok) throw new Error('The trained model could not be loaded. Check your connection and try again.');
      return r;
    };
    const [spec, weights] = await Promise.all([get('model/model.json').then((r) => r.json()), get('model/weights.bin').then((r) => r.arrayBuffer())]);
    const model = new Model(spec as ModelSpec, weights);
    if (data.checks) {
      const ids: string[] = await get('samples/index.json').then((r) => r.json());
      const files = await Promise.all(ids.map((id) => get(`samples/${id}.edf`).then((r) => r.arrayBuffer())));
      const bench = { model, samples: new Map(ids.map((id, i) => [id, files[i]])), cache: new Map() };
      for (const c of CHECKS.filter((x) => data.checks!.includes(x.id))) {
        self.postMessage({ type: 'progress', id: c.id });
        const t = performance.now();
        let outcome;
        try {
          outcome = c.run(bench);
        } catch (e) {
          outcome = { pass: false, got: `Stopped with an error: ${(e as Error).message}` };
        }
        self.postMessage({ type: 'progress', id: c.id, outcome: { ...outcome, ms: performance.now() - t } });
      }
      return self.postMessage({ type: 'done' });
    }
    const result = analyse(readEdf(data.buffer!), model, (log, now, done) => self.postMessage({ type: 'progress', log, now, done }));
    self.postMessage({ type: 'done', result });
  } catch (e) {
    self.postMessage({ type: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
