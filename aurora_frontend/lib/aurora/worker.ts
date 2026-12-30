import { analyse } from './agents';
import { readEdf } from './edf';
import { Model } from './engine';
import type { ModelSpec } from './types';

self.onmessage = async ({ data }: MessageEvent<{ base: string; buffer: ArrayBuffer }>) => {
  try {
    const get = async (f: string) => {
      const r = await fetch(`${data.base}/model/${f}`);
      if (!r.ok) throw new Error('The trained model could not be loaded. Check your connection and try again.');
      return r;
    };
    const [spec, weights] = await Promise.all([get('model.json').then((r) => r.json()), get('weights.bin').then((r) => r.arrayBuffer())]);
    const model = new Model(spec as ModelSpec, weights);
    const result = analyse(readEdf(data.buffer), model, (log, now, done) => self.postMessage({ type: 'progress', log, now, done }));
    self.postMessage({ type: 'done', result });
  } catch (e) {
    self.postMessage({ type: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
