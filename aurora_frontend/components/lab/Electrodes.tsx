import { flatten } from './Charts';
import type { Analysis, ModelSpec } from '@/lib/aurora/types';

/** The head from above, with each electrode marked good, rejected or estimated. */
export default function Electrodes({ a, spec }: { a: Analysis; spec: ModelSpec }) {
  const present = a.present.filter(Boolean).length;
  const good = present - a.bad.length;
  const kind = (i: number) => (!a.present[i] ? 'estimated' : a.bad.includes(spec.channels[i]) ? 'rejected' : 'good');
  return (
    <section className="electrodes">
      <svg viewBox="-232 -235 464 450" role="img" aria-label={`${good} of ${present} electrodes are clean`}>
        <path d="M-22-196 0-226 22-196" fill="none" stroke="var(--muted)" strokeWidth="2" />
        <circle r="198" fill="none" strokeWidth="2" />
        {spec.positions.map((p, i) => {
          const [x, y] = flatten(p);
          return (
            <g key={spec.channels[i]} transform={`translate(${x} ${y})`}>
              <circle r="15" className={kind(i)}><title>{`${spec.channels[i]}: ${kind(i)}`}</title></circle>
              <text y="3.5" className={kind(i) === 'rejected' ? 'on' : ''}>{spec.channels[i]}</text>
            </g>
          );
        })}
      </svg>
      <div>
        <h2>{good} of {present} electrodes are clean</h2>
        <p style={{ marginTop: 20 }}>
          {a.bad.length ? `AURORA rejected ${a.bad.join(', ')} as noisy or disconnected, and rebuilt the signal there from nearby electrodes.` : 'No electrode looked noisy or disconnected.'}
        </p>
        {present < 64 && <p className="muted" style={{ marginTop: 12 }}>{64 - present} positions were not in your file. They have dashed outlines and were estimated from their neighbours.</p>}
      </div>
    </section>
  );
}
