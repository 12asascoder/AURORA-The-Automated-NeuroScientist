'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import StateBar from '@/components/lab/StateBar';
import Nav from '@/components/site/Nav';
import { listExperiments } from '@/lib/aurora/client';
import type { Experiment } from '@/lib/aurora/types';

export default function Experiments() {
  const [all, setAll] = useState<Experiment[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    listExperiments().then(setAll, (e) => setError(e.message));
  }, []);
  return (
    <>
      <Nav lab />
      <main id="main" className="lab wrap">
        <div className="lab-head">
          <div>
            <h1>Your analyses</h1>
            <p>Saved in this browser only.</p>
          </div>
        </div>
        {error && <p className="notice" role="alert">{error}</p>}
        {all?.length === 0 && (
          <p className="lede">Nothing here yet. <Link href="/experiments/new/">Analyse a recording</Link>, or try one of the sample volunteers.</p>
        )}
        <ul className="list">
          {all?.map((e) => (
            <li key={e.id}>
              <Link href={`/experiments/view/?id=${e.id}`}>
                <h2>{e.name}</h2>
                <StateBar states={e.analysis.state} label="Decoded states over time" />
                <span className="num">{e.analysis.agreement === null ? 'No labels to check' : `${Math.round(e.analysis.agreement * 100)}% match with labels`}</span>
                <span className="muted">{new Date(e.created).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
