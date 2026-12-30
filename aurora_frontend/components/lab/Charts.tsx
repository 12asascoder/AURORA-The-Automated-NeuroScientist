import { stateSeconds } from '@/lib/aurora/xlsx';
import { TEMPLATES } from '@/lib/aurora/report';
import { STATE_NAMES, type Analysis, type Finding, type ModelSpec } from '@/lib/aurora/types';
import { STATE_COLORS } from '../three/StateMap';

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** The head from above: distance from the crown becomes distance from the centre. */
export function flatten([x, y, z]: number[]): [number, number] {
  const k = (Math.acos(z / Math.hypot(x, y, z)) / (Math.hypot(x, y) || 1)) * 98;
  return [x * k, -y * k];
}

export function TimePie({ a }: { a: Analysis }) {
  const share = stateSeconds(a).map((v) => v / a.seconds);
  let at = 0;
  return (
    <figure className="chart pie">
      <figcaption>Time in each state</figcaption>
      <svg viewBox="-105 -105 210 210" role="img" aria-label={share.map((v, i) => `${STATE_NAMES[i]} ${pct(v)}`).join(', ')}>
        {share.map((v, i) => {
          const [from, to] = [at, (at += v)];
          if (v === 0) return null;
          const p = (f: number) => `${100 * Math.sin(2 * Math.PI * f)} ${-100 * Math.cos(2 * Math.PI * f)}`;
          const d = v > 0.9999 ? 'M0-100A100 100 0 1 1 0 100A100 100 0 1 1 0-100' : `M0 0L${p(from)}A100 100 0 ${v > 0.5 ? 1 : 0} 1 ${p(to)}Z`;
          return <path key={i} d={d} fill={STATE_COLORS[i]} stroke="var(--haze)" strokeWidth="2"><title>{`${STATE_NAMES[i]}: ${pct(v)}`}</title></path>;
        })}
      </svg>
      <dl>
        {share.map((v, i) => <div key={i}><dt className="key" style={{ '--c': STATE_COLORS[i] } as React.CSSProperties}>{STATE_NAMES[i]}</dt><dd>{pct(v)}</dd></div>)}
      </dl>
    </figure>
  );
}

/** Stacked probability of each state over time. */
export function ProbabilityChart({ a }: { a: Analysis }) {
  const step = Math.max(1, Math.floor(a.t.length / 400));
  const at = a.t.flatMap((_, i) => (i % step === 0 ? [i] : []));
  const x = (i: number) => (i / Math.max(1, a.t.length - 1)) * 1000;
  const top = (i: number, s: number) => a.p[i].slice(0, s).reduce((u, v) => u + v, 0) * 220;
  const line = (s: number, order: number[]) => order.map((i) => `${x(i).toFixed(1)} ${top(i, s).toFixed(1)}`).join('L');
  const minutes = a.seconds > 180;
  return (
    <figure className="chart">
      <figcaption>Probability of each state over time</figcaption>
      <svg className="wide" viewBox="-76 -14 1084 282" role="img" aria-label="Stacked probability of the four states over the recording">
        {STATE_COLORS.map((c, s) => <path key={c} d={`M${line(s, at)}L${line(s + 1, [...at].reverse())}Z`} fill={c} stroke="var(--haze)" strokeWidth="1"><title>{STATE_NAMES[s]}</title></path>)}
        {[0, 0.5, 1].map((v) => <text key={v} x="-8" y={(1 - v) * 220 + 8} textAnchor="end">{pct(v)}</text>)}
        {[0, 0.25, 0.5, 0.75, 1].map((v) => <text key={v} x={v * 1000} y="256" textAnchor={v === 1 ? 'end' : v ? 'middle' : 'start'}>{minutes ? `${((v * a.seconds) / 60).toFixed(1)} min` : `${Math.round(v * a.seconds)} s`}</text>)}
      </svg>
      <p className="row legend">{STATE_NAMES.map((n, i) => <span key={n} className="key" style={{ '--c': STATE_COLORS[i] } as React.CSSProperties}>{n}</span>)}</p>
    </figure>
  );
}

/** Alpha power over the scalp for each state that occurred. */
export function ScalpMaps({ a, spec }: { a: Analysis; spec: ModelSpec }) {
  const at = spec.positions.map(flatten);
  const maps = a.topography.alpha.flatMap((m, s) => (m ? [{ m, s }] : []));
  const most = Math.max(0.05, ...maps.flatMap(({ m }) => m.map(Math.abs)));
  const cells: [number, number, [number, number][]][] = [];
  for (let gx = -200; gx <= 200; gx += 10)
    for (let gy = -200; gy <= 200; gy += 10) {
      if (Math.hypot(gx, gy) > 206) continue;
      const near = at.map(([x, y], i): [number, number] => [i, Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) / 900)]).sort((p, q) => q[1] - p[1]).slice(0, 5);
      const sum = near.reduce((u, [, w]) => u + w, 1e-9);
      cells.push([gx, gy, near.map(([i, w]) => [i, w / sum])]);
    }
  const shade = (v: number) => `color-mix(in srgb, ${v > 0 ? '#e07b00' : '#5a4fc4'} ${Math.round((Math.abs(v) / most) * 100)}%, #ece7ea)`;
  return (
    <figure className="chart">
      <figcaption>Alpha power across the scalp, seen from above</figcaption>
      <div className="scalps">
        {maps.map(({ m, s }) => (
          <div key={s}>
            <svg viewBox="-232 -235 464 450" role="img" aria-label={`Alpha power by position, ${STATE_NAMES[s].toLowerCase()}`}>
              <path d="M-22-196 0-226 22-196" fill="none" stroke="var(--muted)" strokeWidth="3" />
              <clipPath id={`head-${s}`}><circle r="196" /></clipPath>
              <g clipPath={`url(#head-${s})`} shapeRendering="crispEdges">{cells.map(([x, y, w]) => <rect key={`${x},${y}`} x={x - 5.5} y={y - 5.5} width="11" height="11" fill={shade(w.reduce((u, [i, k]) => u + m[i] * k, 0))} />)}</g>
              <circle r="196" fill="none" stroke="var(--muted)" strokeWidth="3" />
              {at.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#1e1a2e"><title>{`${spec.channels[i]}: ${(10 ** m[i]).toFixed(2)} times average`}</title></circle>)}
            </svg>
            <p>{STATE_NAMES[s]}</p>
          </div>
        ))}
      </div>
      <p className="muted">Orange is above this recording&rsquo;s average and indigo below. The deepest orange means {(10 ** most).toFixed(1)} times the average, and the deepest indigo means the average divided by {(10 ** most).toFixed(1)}.</p>
    </figure>
  );
}

/** Where this person sits among the people AURORA learned from. */
export function Comparison({ findings, people }: { findings: Finding[]; people: number }) {
  const rows = findings.filter((f) => f.z !== undefined);
  if (!rows.length) return null;
  const x = (z: number) => 500 + Math.max(-4, Math.min(4, z)) * 60;
  return (
    <figure className="chart">
      <figcaption>Compared with the {people} people AURORA learned from</figcaption>
      <svg style={{ maxWidth: 800 }} viewBox={`0 0 800 ${rows.length * 46 + 40}`} role="img" aria-label={rows.map((f) => `${TEMPLATES[f.key].title}: z ${f.z}`).join('; ')}>
        <rect x={x(-2)} y="4" width={x(2) - x(-2)} height={rows.length * 46} fill="var(--line)" opacity="0.5" />
        <line x1={x(0)} x2={x(0)} y1="4" y2={rows.length * 46 + 4} stroke="var(--muted)" />
        {rows.map((f, i) => (
          <g key={f.key}>
            <text x="0" y={i * 46 + 32}>{TEMPLATES[f.key].title}</text>
            <circle cx={x(f.z!)} cy={i * 46 + 27} r="8" fill="var(--marigold)" stroke="var(--ink)"><title>{`z = ${f.z}`}</title></circle>
            <text x={x(f.z!) + 15} y={i * 46 + 32} fontWeight="600">{f.z!.toFixed(1).replace('-', '−')}</text>
          </g>
        ))}
        <text x={x(0)} y={rows.length * 46 + 28} textAnchor="middle">Average person. The band covers about 95% of people.</text>
      </svg>
    </figure>
  );
}
