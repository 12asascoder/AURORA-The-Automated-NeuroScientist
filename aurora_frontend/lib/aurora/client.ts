// Page-side entry points: run an analysis in a worker, and keep results in this browser.
import type { Analysis, Experiment, LogEntry, ModelSpec } from './types';

export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

let spec: Promise<ModelSpec> | undefined;
export const loadSpec = () =>
  (spec ??= fetch(`${BASE}/model/model.json`).then((r) => {
    if (!r.ok) throw new Error('The trained model could not be loaded.');
    return r.json();
  }).catch((e) => {
    spec = undefined;
    throw e;
  }));

export interface Progress {
  log: LogEntry[];
  now: string;
  done: number;
}

export interface CheckUpdate {
  id: string;
  outcome?: { pass: boolean; got: string; ms: number };
}

function work<P, R>(job: { buffer?: ArrayBuffer; checks?: string[] }, onProgress: (p: P) => void): Promise<R> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url));
    const stop = (f: () => void) => (worker.terminate(), f());
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') onProgress(data);
      else if (data.type === 'done') stop(() => resolve(data.result));
      else stop(() => reject(new Error(data.message)));
    };
    worker.onerror = (e) => stop(() => reject(new Error(e.message || 'The analysis stopped unexpectedly.')));
    worker.postMessage({ base: `${location.origin}${BASE}`, ...job }, job.buffer ? [job.buffer] : []);
  });
}

export const runAnalysis = (buffer: ArrayBuffer, onProgress: (p: Progress) => void) => work<Progress, Analysis>({ buffer }, onProgress);
export const runChecks = (checks: string[], onProgress: (u: CheckUpdate) => void) => work<CheckUpdate, void>({ checks }, onProgress);

function store<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('aurora', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('experiments', { keyPath: 'id' });
    open.onerror = () => reject(new Error('This browser is blocking local storage, so analyses cannot be saved.'));
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('experiments', mode);
      const req = act(tx.objectStore('experiments'));
      tx.oncomplete = () => (db.close(), resolve(req.result));
      tx.onerror = tx.onabort = () => (db.close(), reject(tx.error ?? new Error('Could not save the analysis.')));
    };
  });
}

export const listExperiments = () =>
  store<Experiment[]>('readonly', (s) => s.getAll()).then((all) => all.sort((a, b) => b.created - a.created));
export const getExperiment = (id: string) => store<Experiment | undefined>('readonly', (s) => s.get(id));
export const saveExperiment = (e: Experiment) => store('readwrite', (s) => s.put(e));
export const deleteExperiment = (id: string) => store('readwrite', (s) => s.delete(id));
