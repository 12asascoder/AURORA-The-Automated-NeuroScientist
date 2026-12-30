import { readFileSync } from 'node:fs';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import Hero from '@/components/site/Hero';
import MapExplorer from '@/components/site/MapExplorer';
import Nav from '@/components/site/Nav';
import Story, { type Step } from '@/components/site/Story';
import { STATE_NAMES, type Metrics, type ModelSpec } from '@/lib/aurora/types';

const { metrics: m, tree } = JSON.parse(readFileSync('public/model/model.json', 'utf8')) as ModelSpec;
const pct = (v: number) => `${Math.round(v * 100)}%`;

const DILEMMA = [
  ['Time to an answer', 'An expert reads every minute of signal', 'Seconds', 'Seconds, on an ordinary laptop'],
  ['Reasons you can check', 'Yes, in the expert’s notes', 'A label and a score', 'A statistical test, an effect size and a paper for each finding'],
  ['Same answer twice', 'Two readers can disagree', 'Yes, until the vendor changes the model', 'Yes, the models are fixed and published with the code'],
  ['Where the recording goes', 'Stays in the lab', 'Usually to someone else’s server', 'Stays in your browser tab'],
];

const STEPS: Step[] = [
  {
    agent: 'Acquisition agent', title: 'Decides which electrodes to trust',
    body: 'It matches your channels to the standard scalp positions, rejects loose or noisy ones, and rebuilds them from their neighbours. Caps with fewer than 64 electrodes work too.',
    trained: `Learned from real channels with faults added on purpose. It ranks a faulty channel above a good one ${(m.quality_auc * 100).toFixed(1)}% of the time.`,
  },
  {
    agent: 'Manifold agent', title: 'Finds where each moment belongs',
    body: `A small neural network turns every three seconds into a position in a learned space. The agent places it on a tree of ${tree.filter((n) => !n.children.length).length} clusters and flags moments unlike anything it was trained on.`,
    trained: `${m.parameters.toLocaleString('en')} parameters, trained from scratch on ${m.people.train} people.`,
  },
  {
    agent: 'Decoder agent', title: 'Names the state, second by second',
    body: 'It weighs four possibilities: eyes open, eyes closed, left hand or right hand, whether the hand is moving or only imagined. Then it uses how states tend to follow each other to steady the reading.',
    trained: 'Confidence was tuned on a separate group of people, so 80% should mean right about 80% of the time.',
  },
  {
    agent: 'Neuroscientist agent', title: 'Tests the finding before reporting it',
    body: 'It checks the recording against known brain rhythms, such as alpha waves rising at the back of the head when the eyes close, shown here. Each result comes with a test, a hypothesis and a next experiment.',
    trained: `Compares each person with the ${m.people.train} it learned from. Its wording is written in advance, so it cannot make up a result.`,
  },
];

function PerPerson({ m }: { m: Metrics }) {
  const x = (v: number) => 20 + v * 560;
  const rows: number[] = [];
  const dots = Object.entries(m.per_person).sort((a, b) => a[1] - b[1]).map(([id, v]) => {
    let row = 0;
    while (rows[row] !== undefined && x(v) - rows[row] < 17) row++;
    rows[row] = x(v);
    return { id, v, row };
  });
  return (
    <svg className="strip" viewBox="0 0 600 190" role="img" aria-label={`Accuracy for each of ${m.people.test} unseen volunteers, from ${pct(dots[0].v)} to ${pct(dots[dots.length - 1].v)}`}>
      <line x1={x(0)} x2={x(1)} y1="140" y2="140" stroke="var(--line)" strokeWidth="2" />
      {[0, 0.25, 0.5, 0.75, 1].map((v) => <text key={v} x={x(v)} y="164" textAnchor="middle">{pct(v)}</text>)}
      <line x1={x(m.chance)} x2={x(m.chance)} y1="50" y2="140" stroke="var(--muted)" strokeDasharray="4 5" />
      <text x={x(m.chance)} y="40" textAnchor="middle">Guessing</text>
      {dots.map((d) => (
        <circle key={d.id} cx={x(d.v)} cy={128 - d.row * 18} r="8" fill="var(--marigold)" stroke="var(--ink)" strokeWidth="1.2">
          <title>{`Volunteer S${d.id.padStart(3, '0')}: ${pct(d.v)}`}</title>
        </circle>
      ))}
    </svg>
  );
}

function Confusion({ m }: { m: Metrics }) {
  return (
    <table className="matrix">
      <caption className="skip">Share of windows decoded as each state</caption>
      <thead>
        <tr><th scope="col">Actual</th>{STATE_NAMES.map((n) => <th key={n} scope="col" style={{ textAlign: 'center' }}>{n}</th>)}</tr>
      </thead>
      <tbody>
        {m.confusion.map((row, i) => (
          <tr key={i}>
            <th scope="row">{STATE_NAMES[i]}</th>
            {row.map((v, k) => {
              const share = v / row.reduce((a, b) => a + b, 0);
              return <td key={k} style={{ background: `color-mix(in srgb, var(--marigold) ${Math.round(share * 85)}%, var(--raised))`, color: share > 0.7 ? '#1e1a2e' : undefined }}>{pct(share)}</td>;
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Home() {
  return (
    <>
      <Nav />
      <main id="main">
        <Hero />

        <section className="block wrap" id="dilemma">
          <div className="split-head">
            <h2>Every EEG study meets the same dilemma</h2>
            <p className="lede">Read the recording by hand and you can defend the result, but it is slow. Hand it to a black box and it is fast, but you cannot say why. AURORA is built so you don&rsquo;t have to choose.</p>
          </div>
          <table className="dilemma">
            <colgroup><col className="q" /><col /><col /><col /></colgroup>
            <thead>
              <tr><td /><th scope="col">Read it by hand</th><th scope="col">Trust a black box</th><th scope="col" className="us">Use AURORA</th></tr>
            </thead>
            <tbody>
              {DILEMMA.map(([q, hand, box, us]) => (
                <tr key={q}>
                  <th scope="row">{q}</th>
                  <td data-col="By hand">{hand}</td>
                  <td data-col="Black box">{box}</td>
                  <td data-col="AURORA" className="us">{us}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="wrap" id="how">
          <div className="split-head">
            <h2>Four agents, each trained for one job</h2>
            <p className="lede">They pass the recording along in order, and log what they did. None of them calls a chatbot or an outside service.</p>
          </div>
          <Story steps={STEPS} />
        </section>

        <section className="block wrap" id="map">
          <div className="split-head">
            <h2>What the network learned to tell apart</h2>
            <p className="lede">Each dot is three seconds from one of {m.people.test} volunteers the network never trained on. It places similar brain activity close together. Drag to look around.</p>
          </div>
          <MapExplorer />
        </section>

        <section className="block wrap" id="results">
          <div className="split-head">
            <h2>Right {pct(m.streaming_accuracy)} of the time on people it has never met</h2>
            <p className="lede">Guessing between four states would be right 25% of the time. We held back {m.people.test} volunteers from training, tested on them once, and counted each state equally.</p>
          </div>
          <div className="results">
            <div>
              <h3>Accuracy for each volunteer</h3>
              <p className="muted">Single 3-second windows. Some brains are much easier to read than others.</p>
              <PerPerson m={m} />
            </div>
            <div>
              <h3>What gets mixed up</h3>
              <p className="muted">How often each real state (rows) was decoded as each option (columns).</p>
              <Confusion m={m} />
            </div>
          </div>
          <dl className="scores">
            <div><dt>Four states, following a whole recording</dt><dd>{pct(m.streaming_accuracy)}</dd></div>
            <div><dt>Four states, one 3-second window on its own</dt><dd>{pct(m.balanced_accuracy)}</dd></div>
            <div><dt>The same, using only 19 standard electrodes</dt><dd>{pct(m.accuracy_19_channels)}</dd></div>
            <div><dt>Eyes open or closed, resting (guessing is 50%)</dt><dd>{pct(m.eyes)}</dd></div>
            <div><dt>Left or right hand (guessing is 50%)</dt><dd>{pct(m.left_vs_right)}</dd></div>
          </dl>
        </section>

        <section className="block wrap limits" id="limits">
          <h2>What it can&rsquo;t do</h2>
          <ul>
            <li>It is a research tool. It does not diagnose anything and should not guide care.</li>
            <li>It knows four states. Anything else, such as sleep or a seizure, gets forced into the closest one, though AURORA flags windows that look unfamiliar.</li>
            <li>It learned from healthy adults on one type of equipment. Expect lower accuracy on other groups and headsets.</li>
            <li>It tells left from right hand far less reliably than open from closed eyes, and can&rsquo;t say if a movement was real or imagined.</li>
          </ul>
        </section>

        <section className="block wrap closing">
          <h2>Try it on a real recording</h2>
          <p className="lede">Bring an EDF file, or start with one of three volunteers. Ask everything at once or pick a single question.</p>
          <div className="row">
            <Link className="btn" href="/experiments/new/">Analyse a recording <ArrowRight size={18} aria-hidden /></Link>
            <Link className="btn quiet" href="/experiments/tests/">Run the functionality tests</Link>
          </div>
        </section>
      </main>
    </>
  );
}
