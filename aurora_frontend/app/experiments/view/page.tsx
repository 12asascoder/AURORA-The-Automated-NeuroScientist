'use client';

import { Download, FileText, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Findings from '@/components/lab/Findings';
import { Comparison, ProbabilityChart, ScalpMaps, TimePie } from '@/components/lab/Charts';
import Electrodes from '@/components/lab/Electrodes';
import Player from '@/components/lab/Player';
import Trace from '@/components/lab/Trace';
import Nav from '@/components/site/Nav';
import { deleteExperiment, getExperiment, loadSpec, saveExperiment } from '@/lib/aurora/client';
import { markdown, USE_CASES, findUseCase } from '@/lib/aurora/report';
import { json, workbook } from '@/lib/aurora/xlsx';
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

  function save(kind: 'xlsx' | 'json' | 'md') {
    const file = {
      xlsx: () => new Blob([workbook(e!, spec!) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      json: () => new Blob([json(e!, spec!)], { type: 'application/json' }),
      md: () => new Blob([markdown(e!, spec!.metrics.people.train)], { type: 'text/markdown' }),
    }[kind]();
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement('a'), { href: url, download: `${e!.name.replace(/[^\w-]+/g, '-')}.${kind}` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function ask(id: string) {
    const next = { ...e!, useCase: id };
    setE(next);
    saveExperiment(next).catch((err) => setError(err.message));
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
        {e && spec && <Result e={e} spec={spec} ask={ask} save={save} remove={remove} />}
      </main>
    </>
  );
}

function Result({ e, spec, ask, save, remove }: { e: Experiment; spec: ModelSpec; ask: (id: string) => void; save: (kind: 'xlsx' | 'json' | 'md') => void; remove: () => void }) {
  const a = e.analysis;
  const asked = findUseCase(e.useCase);
  const findings = a.findings.filter((f) => asked.findings.includes(f.key));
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
          <Link className="btn" href={`/experiments/report/?id=${e.id}`}><FileText size={18} aria-hidden /> Illustrated report</Link>
          <button className="btn quiet" onClick={() => save('xlsx')}><Download size={18} aria-hidden /> Excel</button>
          <button className="btn quiet" onClick={() => save('json')}><Download size={18} aria-hidden /> JSON</button>
          <button className="btn quiet" onClick={() => save('md')}><Download size={18} aria-hidden /> Text</button>
          <button className="btn quiet" onClick={remove}><Trash2 size={18} aria-hidden /> Delete</button>
        </div>
      </div>
      {novel > 0.2 && <p className="notice">{Math.round(novel * 100)}% of this recording looks unlike anything AURORA was trained on. Treat the decoded states as a guess.</p>}

      <label className="asked">
        <span>Question</span>
        <select value={asked.id} onChange={(ev) => ask(ev.target.value)}>
          {USE_CASES.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>

      {asked.id === 'quality' ? <Electrodes a={a} spec={spec} /> : <Player a={a} spec={spec} />}

      {findings.length > 0 && <>
      <h2 className="sub">{findings.length > 1 ? 'Findings' : 'Answer'}</h2>
      <p className="muted" style={{ marginBottom: 24, maxWidth: '44em' }}>
        {a.grouping === 'labels'
          ? 'Moments were grouped using the labels in the recording, then compared.'
          : 'The file has no labels, so moments were grouped by the states AURORA decoded from this same signal. That makes the p-values optimistic.'}
      </p>
      <Findings findings={findings} people={spec.metrics.people.train} />
      </>}

      {asked.id !== 'quality' && <>
      <h2 className="sub">Charts</h2>
      <div className="charts">
        <TimePie a={a} />
        <ProbabilityChart a={a} />
        {asked.id !== 'decode' && <ScalpMaps a={a} spec={spec} />}
        <Comparison findings={findings} people={spec.metrics.people.train} />
      </div>
      </>}

      <h2 className="sub">What the agents did</h2>
      <Trace log={a.log} />

      {['full', 'decode'].includes(asked.id) && <>
      <h2 className="sub">Changes between states</h2>
      <table className="matrix" style={{ maxWidth: 720 }}>
        <thead><tr><th scope="col">From</th>{STATE_NAMES.map((n) => <th key={n} scope="col" style={{ textAlign: 'center' }}>{n}</th>)}</tr></thead>
        <tbody>
          {a.transitions.map((row, i) => (
            <tr key={i}>
              <th scope="row">{STATE_NAMES[i]}</th>
              {row.map((v, k) => {
                const share = v / Math.max(1, ...a.transitions.flat());
                return <td key={k} style={{ background: i === k ? undefined : `color-mix(in srgb, var(--marigold) ${Math.round(share * 85)}%, var(--raised))`, color: share > 0.7 ? '#1e1a2e' : undefined }}>{i === k ? '' : v}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      </>}
    </>
  );
}
