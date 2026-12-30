// The browser engine must give the same answers as the Python engine that was evaluated.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { analyse } from '../lib/aurora/agents';
import { readEdf } from '../lib/aurora/edf';
import { Model } from '../lib/aurora/engine';
import { markdown } from '../lib/aurora/report';

const bytes = (f: string) => new Uint8Array(readFileSync(f)).buffer as ArrayBuffer;
const spec = JSON.parse(readFileSync('public/model/model.json', 'utf8'));
const model = new Model(spec, bytes('public/model/weights.bin'));
const sample = readdirSync('public/samples').filter((f) => f.endsWith('.edf')).sort()[0];
const got = analyse(readEdf(bytes(`public/samples/${sample}`)), model);
const want = JSON.parse(readFileSync('test/expected.json', 'utf8'));

function close(a: unknown, b: unknown, tolerance: number, path: string) {
  if (typeof a === 'number' && typeof b === 'number') assert.ok(Math.abs(a - b) <= tolerance, `${path}: ${a} vs ${b}`);
  else if (a && b && typeof a === 'object') {
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b as object).sort(), path);
    for (const k of Object.keys(a)) close((a as never)[k], (b as never)[k], tolerance, `${path}.${k}`);
  } else assert.equal(a, b, path);
}

test('decodes the same states as Python', () => {
  assert.deepEqual(got.state, want.state);
  assert.deepEqual(got.leaf, want.leaf);
  assert.deepEqual(got.bad, want.bad);
  assert.deepEqual(got.transitions, want.transitions);
  for (const k of ['p', 'xyz', 'scalp', 'quality', 'topography', 'segments', 'agreement'] as const) close(got[k], want[k], 0.0021, k);
});

test('reaches the same findings as Python', () => close(got.findings, want.findings, 0.011, 'findings'));

test('writes a report with every finding', () => {
  const text = markdown({ id: 'x', name: 'Test', source: sample, created: 0, analysis: got }, 71);
  assert.equal(text.match(/^### /gm)?.length, 4);
  assert.doesNotMatch(text, /undefined|NaN|\{ratio\}|\{hz\}/);
});

test('explains files it cannot read', () => {
  assert.throws(() => readEdf(new ArrayBuffer(10)), /not an EDF/);
  const cut = bytes(`public/samples/${sample}`).slice(0, 5000);
  assert.throws(() => readEdf(cut), /EDF/);
});
