import { STATE_COLORS } from '../three/StateMap';

/** States over time as one coloured strip; -1 means unlabelled. */
export default function StateBar({ states, label }: { states: number[]; label: string }) {
  const runs: { s: number; a: number; n: number }[] = [];
  states.forEach((s, i) => {
    const last = runs[runs.length - 1];
    if (last?.s === s) last.n++;
    else runs.push({ s, a: i, n: 1 });
  });
  return (
    <svg className="bar" viewBox={`0 0 ${states.length} 1`} preserveAspectRatio="none" role="img" aria-label={label}>
      {runs.map((r) => <rect key={r.a} x={r.a} width={r.n + 0.02} height="1" fill={r.s < 0 ? 'var(--line)' : STATE_COLORS[r.s]} />)}
    </svg>
  );
}
