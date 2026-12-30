'use client';

import { Printer } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Comparison, ProbabilityChart, ScalpMaps, TimePie } from '@/components/lab/Charts';
import Nav from '@/components/site/Nav';
import { getExperiment, loadSpec } from '@/lib/aurora/client';
import { comparison, findUseCase, nextStep, statement, TEMPLATES, VERDICTS } from '@/lib/aurora/report';
import type { Experiment, ModelSpec } from '@/lib/aurora/types';

/** A printable report: the browser's own print dialog saves it as a PDF. */
export default function Report() {
  const [e, setE] = useState<Experiment | null>();
  const [spec, setSpec] = useState<ModelSpec>();
  const [error, setError] = useState('');
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('id') ?? '';
    Promise.all([getExperiment(id), loadSpec()]).then(([x, s]) => (setSpec(s), setE(x ?? null)), (err) => setError(err.message));
  }, []);
  useEffect(() => {
    if (e) document.title = `${e.name}, AURORA report`; // becomes the PDF's file name
  }, [e]);

  const a = e?.analysis;
  const asked = findUseCase(e?.useCase);
  const findings = a?.findings.filter((f) => asked.findings.includes(f.key)) ?? [];
  const people = spec?.metrics.people.train ?? 0;
  return (
    <>
      <Nav lab />
      <main id="main" className="report">
        {error && <p className="notice" role="alert">{error}</p>}
        {e === null && <p className="lede">This analysis isn&rsquo;t in this browser. <Link href="/experiments/">See your analyses</Link>.</p>}
        {e && a && spec && (
          <>
            <p className="row no-print" style={{ marginBottom: 36 }}>
              <button className="btn" onClick={() => print()}><Printer size={18} aria-hidden /> Save as PDF</button>
              <Link className="btn quiet" href={`/experiments/view/?id=${e.id}`}>Back to the analysis</Link>
            </p>
            <h1>{e.name}</h1>
            <dl className="facts">
              <dt>Question</dt><dd>{asked.name}</dd>
              <dt>Source</dt><dd>{e.source}</dd>
              <dt>Analysed</dt><dd>{new Date(e.created).toLocaleString()}</dd>
              <dt>Recording</dt><dd>{Math.round(a.seconds)} seconds, {a.present.filter(Boolean).length} electrodes at {a.fs} Hz</dd>
              <dt>Rejected electrodes</dt><dd>{a.bad.join(', ') || 'None'}</dd>
              <dt>Match with labels</dt><dd>{a.agreement === null ? 'The file has no labels' : `${Math.round(a.agreement * 100)}% (guessing gives about 25%)`}</dd>
            </dl>

            <h2>What the brain was doing</h2>
            <div className="charts"><TimePie a={a} /><ProbabilityChart a={a} /></div>

            {asked.id !== 'decode' && asked.id !== 'quality' && <><h2>Where the rhythm was strongest</h2><ScalpMaps a={a} spec={spec} /></>}

            {findings.length > 0 && <h2>What was found</h2>}
            {findings.map((f) => (
              <section key={f.key} className="finding" style={{ display: 'block' }}>
                <h3>{TEMPLATES[f.key].title}: {VERDICTS[f.verdict].toLowerCase()}</h3>
                <p>{statement(f)} {f.p !== undefined && `Permutation test, p ${f.p < 0.001 ? '< 0.001' : `= ${f.p.toFixed(3)}`}, Cohen’s d = ${f.d!.toFixed(2)}, ${f.n[0]} and ${f.n[1]} windows.`} {comparison(f, people)}</p>
                <p style={{ marginTop: 8 }}>{TEMPLATES[f.key].hypothesis}</p>
                <p style={{ marginTop: 8 }}>{nextStep(f)}</p>
                <p className="muted" style={{ marginTop: 8 }}>{TEMPLATES[f.key].reference} https://doi.org/{TEMPLATES[f.key].doi}</p>
              </section>
            ))}
            <Comparison findings={findings} people={people} />

            <h2>How to read this</h2>
            <p>{findings.length > 0 && (a.grouping === 'labels' ? 'Windows were grouped by the labels in the recording. ' : 'The file has no labels, so windows were grouped by the states AURORA decoded from the same signal. That makes the p-values optimistic. ')}
              On people it never trained on, AURORA picks the right state out of four {Math.round(spec.metrics.streaming_accuracy * 100)}% of the time. This report is for research and is not a medical device.</p>
          </>
        )}
      </main>
    </>
  );
}
