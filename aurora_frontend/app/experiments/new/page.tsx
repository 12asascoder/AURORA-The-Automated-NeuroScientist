'use client';

import { FileUp, Play } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Trace from '@/components/lab/Trace';
import Nav from '@/components/site/Nav';
import { USE_CASES, findUseCase } from '@/lib/aurora/report';
import { BASE, runAnalysis, saveExperiment, type Progress } from '@/lib/aurora/client';

const MAX_MB = 200;

export default function NewAnalysis() {
  const router = useRouter();
  const [samples, setSamples] = useState<string[]>([]);
  const [progress, setProgress] = useState<Progress>();
  const [error, setError] = useState('');
  const [asked, setAsked] = useState('full');
  const [over, setOver] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    fetch(`${BASE}/samples/index.json`).then((r) => r.json()).then(setSamples, () => setError('The sample list could not be loaded. You can still use your own file.'));
  }, []);

  async function run(name: string, source: string, load: () => Promise<ArrayBuffer>) {
    if (busy.current) return;
    busy.current = true;
    setError('');
    setProgress({ log: [], now: 'Load the recording', done: 0 });
    try {
      const analysis = await runAnalysis(await load(), setProgress);
      const id = crypto.randomUUID();
      await saveExperiment({ id, name, source, created: Date.now(), useCase: asked, analysis });
      router.push(`/experiments/view/?id=${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setProgress(undefined);
    } finally {
      busy.current = false;
    }
  }

  const sample = (id: string) =>
    run(`Volunteer ${id}`, 'PhysioNet eegmmidb', async () => {
      const r = await fetch(`${BASE}/samples/${id}.edf`);
      if (!r.ok) throw new Error('The sample could not be downloaded. Check your connection and try again.');
      return r.arrayBuffer();
    });

  function upload(file?: File) {
    if (!file) return;
    if (file.size > MAX_MB * 1e6) return setError(`This file is larger than ${MAX_MB} MB. Export a shorter section and try again.`);
    run(file.name.replace(/\.edf$/i, ''), file.name, () => file.arrayBuffer());
  }

  return (
    <>
      <Nav lab />
      <main id="main" className="lab wrap">
        <div className="lab-head">
          <div>
            <h1>New analysis</h1>
            <p>The recording is read inside this browser tab and is not uploaded.</p>
          </div>
        </div>
        {error && <p className="notice" role="alert">{error}</p>}
        {progress ? (
          <section aria-live="polite">
            <h2 className="sub" style={{ marginTop: 0 }}>{progress.now ? `${progress.now}…` : 'Saving…'}</h2>
            <div className="progress"><i style={{ width: `${Math.round(((progress.log.length + progress.done) / 10) * 100)}%` }} /></div>
            <Trace log={progress.log} />
          </section>
        ) : (
          <>
          <fieldset className="cases">
            <legend>What do you want to find out?</legend>
            {USE_CASES.map((u) => (
              <label key={u.id}><input type="radio" name="case" value={u.id} checked={asked === u.id} onChange={() => setAsked(u.id)} /><span>{u.name}</span></label>
            ))}
            <p className="muted" aria-live="polite">{findUseCase(asked).about}</p>
          </fieldset>
          <div className="new">
            <label className={`drop ${over ? 'over' : ''}`}
              onDragOver={(e) => (e.preventDefault(), setOver(true))}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => (e.preventDefault(), setOver(false), upload(e.dataTransfer.files[0]))}>
              <FileUp size={34} aria-hidden />
              <h3>Choose an EDF file, or drop it here</h3>
              <span className="muted">EDF or EDF+, up to {MAX_MB} MB. It needs at least 8 electrodes with standard names such as C3 or Oz. The first 30 minutes are analysed.</span>
              <span className="muted">To check the decoding, include annotations named eyes_open, eyes_closed, left_hand or right_hand.</span>
              <input type="file" accept=".edf" onChange={(e) => (upload(e.target.files?.[0]), (e.target.value = ''))} />
            </label>
            <div className="samples">
              <h3>Or start with a volunteer</h3>
              <p className="muted" style={{ margin: '6px 0 18px' }}>Real recordings from people AURORA was not trained on: 30 seconds with eyes open, 30 with eyes closed, then 84 imagining left and right hand movements.</p>
              {samples.map((id) => (
                <button key={id} onClick={() => sample(id)}>
                  <span><strong>Volunteer {id}</strong><span className="muted">64 electrodes, 2 min 24 s</span></span>
                  <Play size={20} aria-hidden />
                </button>
              ))}
              <p className="muted" style={{ marginTop: 18, fontSize: 15 }}>From the <a href="https://physionet.org/content/eegmmidb/1.0.0/">EEG Motor Movement/Imagery Dataset</a> on PhysioNet (Schalk et al. 2004, Goldberger et al. 2000), shared under ODC-BY.</p>
            </div>
          </div>
          </>
        )}
      </main>
    </>
  );
}
