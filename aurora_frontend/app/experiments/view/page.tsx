'use client';

import { Download, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Findings from '@/components/lab/Findings';
import Player from '@/components/lab/Player';
import Trace from '@/components/lab/Trace';
import Nav from '@/components/site/Nav';
import { deleteExperiment, getExperiment, loadSpec } from '@/lib/aurora/client';
import { markdown } from '@/lib/aurora/report';
import { STATE_NAMES, type Experiment, type ModelSpec } from '@/lib/aurora/types';

export default function View() {
  const router = useRouter();
  const [e, setE] = useState<Experiment | null>();
  const [spec, setSpec] = useState<ModelSpec>();
  const [error, setError] = useState('');

  useEffect(() => {
    const id = new URLSearchParams(location.search).get('id') ?? '';
    Promise.all([getExperiment(id), loadSpec()]).then(([x, s]) => (setSpec(s), setE(x ?? null)), (err) => setError(err.message));
  }, []);

  function download() {
    const url = URL.createObjectURL(new Blob([markdown(e!, spec!.metrics.people.train)], { type: 'text/markdown' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${e!.name.replace(/[^\w-]+/g, '-')}-report.md` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function remove() {
    if (!confirm(`Delete "${e!.name}"? This cannot be undone.`)) return;
    try {
      await deleteExperiment(e!.id);
      router.push('/experiments/');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <Nav lab />
      <main id="main" className="lab wrap">
        {error && <p className="notice" role="alert">{error}</p>}
        {e === null && (
          <div className="lab-head">
            <div>
              <h1>This analysis isn&rsquo;t in this browser</h1>
              <p>Analyses are saved only where they were made. <Link href="/experiments/new/">Run a new one</Link> or see <Link href="/experiments/">your analyses</Link>.</p>
            </div>
          </div>
        )}
        {e && spec && <Result e={e} spec={spec} download={download} remove={remove} />}
      </main>
    </>
  );
}

function Result({ e, spec, download, remove }: { e: Experiment; spec: ModelSpec; download: () => void; remove: () => void }) {
  const a = e.analysis;
  const there = a.present.filter(Boolean).length;
  const novel = a.novel.filter(Boolean).length / a.novel.length;
  return (
    <>
      <div className="lab-head">
        <div>
          <h1>{e.name}</h1>
          <p>{Math.round(a.seconds)} seconds, {there} electrodes{a.bad.length > 0 && `, ${a.bad.length} rejected (${a.bad.join(', ')})`}. {a.agreement !== null && `Decoding matches the recording’s labels ${Math.round(a.agreement * 100)}% of the time.`}</p>
        </div>
        <div className="row">
          <button className="btn" onClick={download}><Download size={18} aria-hidden /> Download report</button>
          <button className="btn quiet" onClick={remove}><Trash2 size={18} aria-hidden /> Delete</button>
        </div>
      </div>
      {novel > 0.2 && <p className="notice">{Math.round(novel * 100)}% of this recording looks unlike anything AURORA was trained on. Treat the decoded states as a guess.</p>}

      <Player a={a} spec={spec} />

      <h2 className="sub">Findings</h2>
      <p className="muted" style={{ marginBottom: 24, maxWidth: '44em' }}>
        {a.grouping === 'labels'
          ? 'Moments were grouped using the labels in the recording, then compared.'
          : 'The file has no labels, so moments were grouped by the states AURORA decoded from this same signal. That makes the p-values optimistic.'}
      </p>
      <Findings findings={a.findings} people={spec.metrics.people.train} />

      <h2 className="sub">What the agents did</h2>
      <Trace log={a.log} />

      <h2 className="sub">Changes between states</h2>
      <table className="matrix" style={{ maxWidth: 720 }}>
        <thead><tr><th scope="col">From</th>{STATE_NAMES.map((n) => <th key={n} scope="col" style={{ textAlign: 'center' }}>{n}</th>)}</tr></thead>
        <tbody>
          {a.transitions.map((row, i) => (
            <tr key={i}>
              <th scope="row">{STATE_NAMES[i]}</th>
              {row.map((v, k) => {
                const share = v / Math.max(1, ...a.transitions.flat());
                return <td key={k} style={{ background: i === k ? undefined : `color-mix(in srgb, var(--marigold) ${Math.round(share * 85)}%, var(--raised))`, color: share > 0.45 ? '#1e1a2e' : undefined }}>{i === k ? '' : v}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
