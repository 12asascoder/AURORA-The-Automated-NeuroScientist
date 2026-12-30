'use client';

import { useState } from 'react';
import Nav from '@/components/site/Nav';
import { CHECKS } from '@/lib/aurora/checks';
import { runChecks, type CheckUpdate } from '@/lib/aurora/client';

const GROUPS = Array.from(new Set(CHECKS.map((c) => c.group)));

export default function Tests() {
  const [results, setResults] = useState<Record<string, CheckUpdate['outcome']>>({});
  const [now, setNow] = useState<string>();
  const [error, setError] = useState('');
  const done = Object.values(results).filter(Boolean);
  const passed = done.filter((r) => r!.pass).length;

  async function run(ids: string[]) {
    setError('');
    setNow('start');
    setResults((r) => ({ ...r, ...Object.fromEntries(ids.map((id) => [id, undefined])) }));
    try {
      await runChecks(ids, ({ id, outcome }) => (setNow(id), outcome && setResults((r) => ({ ...r, [id]: outcome }))));
    } catch (e) {
      setError((e as Error).message);
    }
    setNow(undefined);
  }

  return (
    <>
      <Nav lab />
      <main id="main" className="lab wrap">
        <div className="lab-head">
          <div>
            <h1>Functionality tests</h1>
            <p aria-live="polite">{now ? 'Running in your browser…' : done.length ? `${passed} of ${done.length} passed.` : 'Each test has a known answer. Run one, or all of them, on this device.'}</p>
          </div>
          <button className="btn" disabled={!!now} onClick={() => run(CHECKS.map((c) => c.id))}>Run all {CHECKS.length} tests</button>
        </div>
        {error && <p className="notice" role="alert">{error}</p>}
        {GROUPS.map((g) => (
          <section key={g} className="checks">
            <h2 className="sub" style={{ marginTop: 0 }}>{g}</h2>
            <ul>
              {CHECKS.filter((c) => c.group === g).map((c) => {
                const r = results[c.id];
                return (
                  <li key={c.id}>
                    <span className={`verdict ${r ? (r.pass ? 'pass' : 'fail') : ''}`}>{now === c.id && !r ? 'Running…' : r ? (r.pass ? 'Passed' : 'Failed') : 'Not run'}</span>
                    <h3>{c.name}</h3>
                    <div>
                      <p className="muted">Expected: {c.expected}</p>
                      {r && <p>Result: {r.got} <span className="muted num">({r.ms < 1000 ? `${Math.max(1, Math.round(r.ms))} ms` : `${(r.ms / 1000).toFixed(1)} s`})</span></p>}
                    </div>
                    <button className="btn quiet" disabled={!!now} onClick={() => run([c.id])} aria-label={`Run test: ${c.name}`}>Run</button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}
