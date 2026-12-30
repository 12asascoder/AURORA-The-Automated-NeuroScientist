// EDF/EDF+ reader. Mirrors aurora_backend/edf.py.
import type { Recording } from './types';

const FIELDS = [16, 80, 8, 8, 8, 8, 8, 80, 8, 32];
const TAL = /([+-]\d+(?:\.\d*)?)(?:\x15(\d+(?:\.\d*)?))?\x14([^\x00]*)\x14\x00/g;

export function readEdf(buffer: ArrayBuffer): Recording {
  const bytes = new Uint8Array(buffer);
  const text = (a: number, b: number) => {
    let s = '';
    for (let i = a; i < b; i++) s += String.fromCharCode(bytes[i]);
    return s;
  };
  if (bytes.length < 256 || text(0, 8).trim() !== '0') throw new Error('This is not an EDF file.');
  if (text(192, 197) === 'EDF+D')
    throw new Error('Discontinuous EDF+ files (EDF+D) are not supported. Export the recording as continuous.');

  const damaged = 'The EDF header is damaged and could not be read.';
  const num = (s: string) => {
    const v = Number(s.trim());
    if (!s.trim() || !Number.isFinite(v)) throw new Error(damaged);
    return v;
  };
  const header = num(text(184, 192));
  let records = num(text(236, 244));
  const recordSeconds = num(text(244, 252));
  const n = num(text(252, 256));
  if (n < 1 || bytes.length < 256 * (n + 1)) throw new Error(damaged);
  let pos = 256;
  const cols = FIELDS.map((w) => {
    const col = Array.from({ length: n }, (_, i) => text(pos + i * w, pos + (i + 1) * w).trim());
    pos += w * n;
    return col;
  });
  const [labels, , units] = cols;
  const [pmin, pmax, dmin, dmax] = [3, 4, 5, 6].map((c) => cols[c].map(num));
  const spr = cols[8].map(num);
  const size = spr.reduce((a, b) => a + b, 0);
  const available = size > 0 ? Math.floor((bytes.length - header) / (2 * size)) : 0;
  records = records < 0 ? available : Math.min(records, available);
  if (records < 1) throw new Error('The EDF file contains no data.');

  const offsets: number[] = [];
  spr.reduce((a, b, i) => ((offsets[i] = a), a + b), 0);
  const isNote = labels.map((l) => l.startsWith('EDF Annotations'));
  const utf8 = new TextDecoder();
  const events: Recording['events'] = [];
  for (let i = 0; i < n; i++) {
    if (!isNote[i]) continue;
    for (let r = 0; r < records; r++) {
      const at = header + 2 * (r * size + offsets[i]);
      const tal = utf8.decode(bytes.subarray(at, at + 2 * spr[i]));
      for (const m of Array.from(tal.matchAll(TAL)))
        for (const label of m[3].split('\x14'))
          if (label) events.push({ onset: Number(m[1]), duration: Number(m[2] ?? 0), label });
    }
  }
  events.sort((a, b) => a.onset - b.onset);

  let signals = labels.map((_, i) => i).filter((i) => !isNote[i]);
  if (!signals.length || recordSeconds <= 0) throw new Error('The EDF file contains no signals.');
  const top = Math.max(...signals.map((i) => spr[i]));
  signals = signals.filter((i) => spr[i] === top); // EEG channels share the highest rate
  const view = new DataView(buffer);
  const data = signals.map((i) => {
    if (dmax[i] === dmin[i]) throw new Error(`Channel ${labels[i]} has an invalid digital range.`);
    const unit = units[i].toLowerCase();
    const toMicrovolts = unit === 'v' ? 1e6 : unit === 'mv' ? 1e3 : 1;
    const gain = (pmax[i] - pmin[i]) / (dmax[i] - dmin[i]);
    const out = new Float32Array(records * top);
    for (let r = 0; r < records; r++) {
      const at = header + 2 * (r * size + offsets[i]);
      for (let k = 0; k < top; k++) out[r * top + k] = ((view.getInt16(at + 2 * k, true) - dmin[i]) * gain + pmin[i]) * toMicrovolts;
    }
    return out;
  });
  return { channels: signals.map((i) => labels[i]), fs: top / recordSeconds, data, events };
}
